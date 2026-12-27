#!/usr/bin/env python3
"""Check that the sync streams send each user exactly what the security rules allow.

PowerSync reads Postgres with a role that bypasses RLS, so powersync/sync-config.yaml
is what keeps one user's data off another user's phone. This test creates four guest
users on the LOCAL stack, links them, and asks the local PowerSync Service what each
one would download:

  T = trainer, C = active client, D = former client (link ended), S = stranger

Needs `supabase start` and ./scripts/powersync-local.sh. Standard library only.
Run: ./scripts/test-sync-streams.py
"""
import json
import subprocess
import sys
import time
import urllib.request

DB_CONTAINER = "supabase_db_PrTracker"
POWERSYNC = "http://127.0.0.1:8080"
PLAN_ID = "00000000-0000-4000-8000-0000000000a1"


def local_supabase():
    out = subprocess.run(["supabase", "status", "-o", "env"], capture_output=True, text=True, check=True).stdout
    env = dict(line.split("=", 1) for line in out.splitlines() if "=" in line)
    return env["API_URL"].strip('"'), env["PUBLISHABLE_KEY"].strip('"')


def post(url, body, headers):
    req = urllib.request.Request(
        url, data=json.dumps(body).encode(), method="POST",
        headers={"Content-Type": "application/json", **headers},
    )
    return urllib.request.urlopen(req, timeout=30)


def sql(query):
    subprocess.run(
        ["docker", "exec", "-i", DB_CONTAINER, "psql", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-qtA", "-d", "postgres"],
        input=query.encode(), check=True,
    )


def synced_rows(token):
    """Every row the service sends for this user's session: {(table, id): row}."""
    body = {"raw_data": True, "include_checksum": True, "buckets": [], "client_id": "stream-test",
            "streams": {"include_defaults": True, "subscriptions": []}}
    resp = post(f"{POWERSYNC}/sync/stream", body, {"Authorization": f"Bearer {token}", "Accept": "application/x-ndjson"})
    rows = {}
    for line in resp:
        msg = json.loads(line)
        for op in msg.get("data", {}).get("data", []):
            key = (op["object_type"], op["object_id"])
            if op["op"] == "PUT":
                rows[key] = json.loads(op["data"]) if isinstance(op["data"], str) else op["data"]
            else:
                rows.pop(key, None)
        if "checkpoint_complete" in msg:
            break
    resp.close()
    return rows


def summarize(rows, names):
    """Turn rows into readable labels like 'workouts:C' or 'trainer_clients:T->D'."""
    labels, library = set(), 0
    for (table, _), row in rows.items():
        if table in ("trainer_clients", "plan_assignments"):
            labels.add(f"{table}:{names.get(row['trainer_id'])}->{names.get(row['client_id'])}")
            continue
        owner = row.get("user_id") or row.get("owner_id") or (row["id"] if table == "profiles" else None)
        if table == "exercises" and owner is None:
            library += 1
            continue
        labels.add(f"{table}:{names.get(owner, 'UNKNOWN')}")
    return labels, library


def own(n):
    return shared(n) | {f"water_entries:{n}", f"water_goals:{n}"}


def shared(n):
    """What an active trainer also gets of a client. Water is private, so it isn't here."""
    return {f"{t}:{n}" for t in ("profiles", "exercises", "workouts", "workout_sets", "body_weights")}


T_PLAN = {"plans:T", "plan_exercises:T"}

EXPECTED_WHILE_LINKED = {
    "T": own("T") | T_PLAN | shared("C") | {"trainer_clients:T->C", "trainer_clients:T->D", "plan_assignments:T->C"},
    "C": own("C") | T_PLAN | {"profiles:T", "exercises:T", "trainer_clients:T->C", "plan_assignments:T->C"},
    "D": own("D") | {"trainer_clients:T->D"},
    "S": own("S"),
}
EXPECTED_AFTER_UNLINK = {
    "T": own("T") | T_PLAN | {"trainer_clients:T->C", "trainer_clients:T->D", "plan_assignments:T->C"},
    "C": own("C") | {"trainer_clients:T->C", "plan_assignments:T->C"},
    "D": own("D") | {"trainer_clients:T->D"},
    "S": own("S"),
}


def check(label, users, names, expected, library_size):
    ok = True
    print(f"\n{label}")
    for n, (_, token) in users.items():
        got, library = summarize(synced_rows(token), names)
        missing, extra = expected[n] - got, got - expected[n]
        good = not missing and not extra and library == library_size
        ok &= good
        print(f"  {n}: {'ok' if good else 'FAIL'}  ({len(got)} kinds of rows, {library} library exercises)")
        if missing:
            print(f"     missing: {sorted(missing)}")
        if extra:
            print(f"     LEAKED:  {sorted(extra)}")
    return ok


def main():
    api, key = local_supabase()
    users = {}
    for n in "TCDS":
        r = json.load(post(f"{api}/auth/v1/signup", {"data": {}}, {"apikey": key}))
        users[n] = (r["user"]["id"], r["access_token"])
    ids = {n: u[0] for n, u in users.items()}
    names = {v: k for k, v in ids.items()}
    T, C, D = ids["T"], ids["C"], ids["D"]

    try:
        setup = f"""
        update public.profiles set is_trainer = true where id = '{T}';
        insert into public.trainer_clients (trainer_id, client_id, status, accepted_at)
          values ('{T}', '{C}', 'active', now()), ('{T}', '{D}', 'active', now());
        update public.trainer_clients set status = 'ended', ended_at = now() where client_id = '{D}';
        insert into public.plans (id, owner_id, name) values ('{PLAN_ID}', '{T}', 'Stream test plan');
        insert into public.plan_exercises (plan_id, owner_id, exercise_id, position)
          select '{PLAN_ID}', '{T}', id, 0 from public.exercises where owner_id is null limit 1;
        insert into public.plan_assignments (plan_id, trainer_id, client_id) values ('{PLAN_ID}', '{T}', '{C}');
        """
        for n, uid in ids.items():
            setup += f"""
            insert into public.exercises (owner_id, name, body_region, equipment) values ('{uid}', '{n} custom', 'chest', 'barbell');
            insert into public.body_weights (user_id, measured_at, weight_kg) values ('{uid}', now(), 80);
            insert into public.water_entries (user_id, drunk_at, amount_ml) values ('{uid}', now(), 250);
            insert into public.water_goals (user_id, effective_on, goal_ml) values ('{uid}', current_date, 2000);
            with w as (insert into public.workouts (user_id, name, started_at) values ('{uid}', '{n} workout', now()) returning id, user_id)
            insert into public.workout_sets (workout_id, user_id, exercise_id, position, reps, weight_kg)
              select w.id, w.user_id, e.id, 0, 5, 100 from w, public.exercises e where e.owner_id is null limit 1;
            """
        sql(setup)
        library_size = int(subprocess.run(
            ["docker", "exec", DB_CONTAINER, "psql", "-U", "postgres", "-qtA", "-c",
             "select count(*) from public.exercises where owner_id is null"],
            capture_output=True, text=True, check=True).stdout.strip())

        time.sleep(2)  # let replication catch up
        ok = check("Trainer T linked to C (active) and D (ended):", users, names, EXPECTED_WHILE_LINKED, library_size)

        sql(f"update public.trainer_clients set status = 'ended', ended_at = now() where client_id = '{C}';")
        time.sleep(2)
        ok &= check("After T and C end their link:", users, names, EXPECTED_AFTER_UNLINK, library_size)
    finally:
        sql("delete from auth.users where id in (" + ",".join(f"'{u}'" for u in ids.values()) + ");")

    print("\nPASS" if ok else "\nFAIL")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
