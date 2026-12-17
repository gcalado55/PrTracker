#!/usr/bin/env python3
"""
Adds about two years of realistic body-weight history to ONE user in the
LOCAL Supabase (never the hosted project), so the weight chart has data.
PowerSync then syncs it down to the phone.

    ./scripts/seed-weigh-ins.py 54c96c32          # user id or its first characters
    ./scripts/seed-weigh-ins.py 54c96c32 --remove # take the seeded rows out again

The user's id is shown in the app under Profile -> Account ("Account ID").

The data: a morning weigh-in on about 70% of days, with a slow cut from about
89 kg, a plateau, a small regain, a second cut to about 82 kg, a three-week
gap (a holiday), heavier Mondays, and day-to-day noise. It's the same every
run (fixed seed), and each row has an id derived from the user and the date,
so running it twice adds nothing new. Days that already have a weigh-in and
today are left alone.

Standard library only.
"""
import argparse
import datetime as dt
import math
import random
import subprocess
import sys
import uuid

DB_CONTAINER = "supabase_db_PrTracker"
DAYS = 730
SEED_NAMESPACE = uuid.UUID("6f1c2b1e-5eed-4a11-9e1d-b0d1e5ee0000")


def psql(query: str) -> str:
    return subprocess.run(
        ["docker", "exec", "-i", DB_CONTAINER, "psql", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-qtA", "-d", "postgres"],
        input=query, capture_output=True, text=True, check=True,
    ).stdout.strip()


def trend(day: int) -> float:
    """Smooth weight trend in kg for day 0 (two years ago) .. DAYS-1 (yesterday)."""
    def ease(a: float, b: float, t: float) -> float:
        t = min(max(t, 0.0), 1.0)
        return a + (b - a) * (0.5 - 0.5 * math.cos(math.pi * t))

    if day < 260:  # first cut
        return ease(89.2, 84.0, day / 260)
    if day < 380:  # plateau
        return 84.0 + 0.3 * math.sin(day / 18)
    if day < 520:  # small regain (holidays, a bulk)
        return ease(84.0, 85.6, (day - 380) / 140)
    return ease(85.6, 81.9, (day - 520) / (DAYS - 1 - 520))  # second cut, ends near the real 81.9


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("user", help="user id, or its first characters (Profile -> Account ID)")
    parser.add_argument("--remove", action="store_true", help="delete the rows this script added")
    args = parser.parse_args()

    prefix = args.user.strip().lower()
    if not all(c in "0123456789abcdef-" for c in prefix) or len(prefix) < 6:
        sys.exit("Give the user id or at least its first 6 characters.")
    matches = psql(f"select id from public.profiles where id::text like '{prefix}%';").splitlines()
    if len(matches) != 1:
        sys.exit(f"Expected one local user starting with {prefix}, found {len(matches)}.")
    user_id = matches[0]

    today = dt.date.today()
    rows = []
    rng = random.Random(42)
    for day in range(DAYS):
        date = today - dt.timedelta(days=DAYS - day)
        row_id = uuid.uuid5(SEED_NAMESPACE, f"{user_id}/{date.isoformat()}")
        skipped = rng.random() < 0.3 or 300 <= day < 321  # ~70% of days, plus a 3-week holiday
        noise = rng.gauss(0, 0.35)
        minutes = rng.randint(6 * 60 + 30, 8 * 60 + 30)  # 06:30-08:30 local time
        if skipped:
            continue
        monday = 0.35 if date.weekday() == 0 else 0.0
        weight = round(trend(day) + monday + noise, 1)
        local = f"{date.isoformat()} {minutes // 60:02d}:{minutes % 60:02d}:00"
        rows.append(f"('{row_id}', '{user_id}', timestamp '{local}' at time zone 'America/Sao_Paulo', {weight})")

    ids = ", ".join(f"'{r.split(',')[0][2:-1]}'" for r in rows)
    if args.remove:
        deleted = psql(f"with d as (delete from public.body_weights where id in ({ids}) returning 1) select count(*) from d;")
        print(f"Removed {deleted} seeded weigh-ins from {user_id}.")
        return

    inserted = psql(
        "with v(id, user_id, measured_at, weight_kg) as (values " + ", ".join(rows) + "), "
        "ins as (insert into public.body_weights (id, user_id, measured_at, weight_kg) "
        "select v.id::uuid, v.user_id::uuid, v.measured_at, v.weight_kg from v "
        "where not exists (select 1 from public.body_weights b where b.user_id = v.user_id::uuid "
        "and (b.measured_at at time zone 'America/Sao_Paulo')::date = (v.measured_at at time zone 'America/Sao_Paulo')::date) "
        "on conflict (id) do nothing returning 1) select count(*) from ins;"
    )
    print(f"Added {inserted} weigh-ins to {user_id} (local Supabase). They sync to the phone in a few seconds.")


if __name__ == "__main__":
    main()
