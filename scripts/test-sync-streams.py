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
import os
import subprocess
import shutil
from pathlib import Path
import sys
import time
import urllib.request
import uuid

DB_CONTAINER = "supabase_db_exercises-fresh"
POWERSYNC = "http://127.0.0.1:5680"
PLAN_ID = str(uuid.uuid4())


def local_supabase():
    return "http://127.0.0.1:56621", os.environ["EXERCISE_TEST_LOCAL_KEY"]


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


def prepare_isolated_service():
    # The fixture is local only; integration must independently review and
    # provision a trusted classifier before any compatible rollout.
    sql(Path('powersync/local/exercise-visibility-fixture.sql').read_text(encoding='utf8'))
    sql("""DO $$ BEGIN IF has_table_privilege('authenticated', 'public.exercise_ordinary_workout_provenance', 'INSERT') OR has_table_privilege('authenticated', 'public.exercise_ordinary_workout_provenance', 'UPDATE') THEN RAISE EXCEPTION 'untrusted role can modify provenance'; END IF; END $$;""")
    shutil.copyfile('powersync/local/exercise-visibility-test.yaml', '.expo/exercises-fresh/powersync/sync-config.yaml')
    subprocess.run(['docker', 'restart', 'exercises-fresh-powersync-powersync-1'], check=True, capture_output=True)
    deadline = time.monotonic() + 60
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(POWERSYNC + '/probes/liveness', timeout=2):
                # Liveness can precede activation of the newly replicated config.
                time.sleep(10)
                return
        except Exception:
            time.sleep(1)
    raise RuntimeError('Isolated PowerSync service did not become ready')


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
    return {f"{t}:{n}" for t in ("profiles", "workouts", "workout_sets", "body_weights")}


T_PLAN = {"plans:T", "plan_exercises:T"}

EXPECTED_WHILE_LINKED = {
    "T": own("T") | T_PLAN | own("C") | {"trainer_clients:T->C", "trainer_clients:T->D", "plan_assignments:T->C"},
    "C": own("C") | T_PLAN | {"profiles:T", "trainer_clients:T->C", "plan_assignments:T->C"},
    "D": own("D") | {"trainer_clients:T->D"},
    "S": own("S"),
}
EXPECTED_AFTER_UNLINK = {
    "T": own("T") | T_PLAN | {"trainer_clients:T->C", "trainer_clients:T->D", "plan_assignments:T->C"},
    "C": own("C") | {"trainer_clients:T->C", "plan_assignments:T->C"},
    "D": own("D") | {"trainer_clients:T->D"},
    "S": own("S"),
}


def check(label, users, names, expected, library_size, private_ids, private_workouts, ordinary_workouts):
    ok = True
    print(f"\n{label}")
    for n, (_, token) in users.items():
        rows = synced_rows(token)
        got, library = summarize(rows, names)
        private_leak = any((table == "exercises" and row_id in private_ids) or
                           (table == "workouts" and row_id in private_workouts) or
                           (table == "workout_sets" and row.get("exercise_id") in private_ids)
                           for (table, row_id), row in rows.items())
        ordinary_missing = ('workouts', ordinary_workouts[n]) not in rows
        missing, extra = expected[n] - got, got - expected[n]
        good = not missing and not extra and library == library_size and not private_leak and not ordinary_missing
        ok &= good
        print(f"  {n}: {'ok' if good else 'FAIL'}  ({len(got)} kinds of rows, {library} library exercises)")
        if missing:
            print(f"     missing: {sorted(missing)}")
        if extra:
            print(f"     LEAKED:  {sorted(extra)}")
        if private_leak:
            print("     LEAKED: personal definition, set or private workout metadata")
        if ordinary_missing:
            print("     MISSING: verified ordinary workout")
    return ok


def main():
    api, key = local_supabase()
    prepare_isolated_service()
    users = {}
    for n in "TCDS":
        r = json.load(post(f"{api}/auth/v1/signup", {"data": {}}, {"apikey": key}))
        users[n] = (r["user"]["id"], r["access_token"])
    ids = {n: u[0] for n, u in users.items()}
    names = {v: k for k, v in ids.items()}
    T, C, D = ids["T"], ids["C"], ids["D"]
    private_ids = {n: str(uuid.uuid4()) for n in ids}
    private_workouts = {n: str(uuid.uuid4()) for n in ids}
    ordinary_workouts = {n: str(uuid.uuid4()) for n in ids}
    mixed_workouts = {n: str(uuid.uuid4()) for n in ids}
    shared_sets = {n: str(uuid.uuid4()) for n in ids}
    ambiguous_workouts = {n: str(uuid.uuid4()) for n in ids}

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
            insert into public.exercises (id, owner_id, name, body_region, equipment) values ('{private_ids[n]}', '{uid}', '{n} custom', 'chest', 'barbell');
            insert into public.body_weights (user_id, measured_at, weight_kg) values ('{uid}', now(), 80);
            with w as (insert into public.workouts (id, user_id, name, started_at) values ('{mixed_workouts[n]}', '{uid}', '{n} workout', now()) returning id, user_id)
            insert into public.workout_sets (id, workout_id, user_id, exercise_id, position, reps, weight_kg)
              select '{shared_sets[n]}', w.id, w.user_id, e.id, 0, 5, 100 from w, public.exercises e where e.owner_id is null limit 1;
            insert into public.workout_sets (workout_id, user_id, exercise_id, position, reps)
              values ('{mixed_workouts[n]}', '{uid}', '{private_ids[n]}', 1, 5);
            insert into public.workouts (id, user_id, name, started_at) values ('{ordinary_workouts[n]}', '{uid}', 'Verified ordinary workout', now()), ('{ambiguous_workouts[n]}', '{uid}', 'Unclassified workout', now());
            insert into public.exercise_ordinary_workout_provenance (workout_id, user_id) values ('{ordinary_workouts[n]}', '{uid}');
            insert into public.exercise_ordinary_workout_provenance (workout_id, user_id) values ('{ambiguous_workouts[n]}', '{ids['S' if n != 'S' else 'T']}');
            insert into public.workouts (id, user_id, name, started_at) values ('{private_workouts[n]}', '{uid}', 'Private exercise workout', now());
            insert into public.workout_sets (workout_id, user_id, exercise_id, position, reps)
              values ('{private_workouts[n]}', '{uid}', '{private_ids[n]}', 0, 5);
            update public.workouts set exercise_sync_visible = true where id in ('{private_workouts[n]}', '{ambiguous_workouts[n]}');
            update public.workout_sets set parent_sync_visible = true where workout_id = '{private_workouts[n]}';
            do $$ begin if exists (select 1 from public.workouts where id in ('{private_workouts[n]}', '{ambiguous_workouts[n]}') and exercise_sync_visible) or exists (select 1 from public.workout_sets where workout_id = '{private_workouts[n]}' and parent_sync_visible) then raise exception 'unverified visibility accepted'; end if; end $$;
            """
        sql(setup)
        # Simulate stale legacy flags, then run the same idempotent backfill
        # used by the fixture; only disposable rows are touched.
        sql(f"""BEGIN;
          ALTER TABLE public.workouts DISABLE TRIGGER fixture_guard_workout_visibility;
          UPDATE public.workouts SET exercise_sync_visible = true WHERE id = '{private_workouts['T']}';
          ALTER TABLE public.workouts ENABLE TRIGGER fixture_guard_workout_visibility;
          SELECT public.fixture_reclassify_workout('{private_workouts['T']}');
          SELECT public.fixture_reclassify_workout('{mixed_workouts['T']}');
          DO $$ BEGIN IF (SELECT exercise_sync_visible FROM public.workouts WHERE id = '{private_workouts['T']}') OR NOT (SELECT exercise_sync_visible FROM public.workouts WHERE id = '{mixed_workouts['T']}') THEN RAISE EXCEPTION 'backfill classification failed'; END IF; END $$;
          COMMIT;""")
        library_size = int(subprocess.run(
            ["docker", "exec", DB_CONTAINER, "psql", "-U", "postgres", "-qtA", "-c",
             "select count(*) from public.exercises where owner_id is null"],
            capture_output=True, text=True, check=True).stdout.strip())

        time.sleep(2)  # let replication catch up
        hidden = set(private_workouts.values()) | set(ambiguous_workouts.values())
        ok = check("Trainer T linked to C (active) and D (ended):", users, names, EXPECTED_WHILE_LINKED, library_size, set(private_ids.values()), hidden, ordinary_workouts)

        # Removing the only verified shared reference makes a mixed workout
        # private; restoring it reclassifies the parent without renaming rows.
        sql(f"""UPDATE public.workout_sets SET exercise_id = '{private_ids['T']}' WHERE id = '{shared_sets['T']}';
          DO $$ BEGIN IF (SELECT exercise_sync_visible FROM public.workouts WHERE id = '{mixed_workouts['T']}') THEN RAISE EXCEPTION 'private-only workout remained visible'; END IF; END $$;
          UPDATE public.workout_sets SET exercise_id = (SELECT id FROM public.exercises WHERE owner_id IS NULL LIMIT 1) WHERE id = '{shared_sets['T']}';
          DO $$ BEGIN IF NOT (SELECT exercise_sync_visible FROM public.workouts WHERE id = '{mixed_workouts['T']}') THEN RAISE EXCEPTION 'shared workout did not reclassify'; END IF; END $$;""")

        sql(f"update public.trainer_clients set status = 'ended', ended_at = now() where client_id = '{C}';")
        time.sleep(2)
        ok &= check("After T and C end their link:", users, names, EXPECTED_AFTER_UNLINK, library_size, set(private_ids.values()), hidden, ordinary_workouts)
    finally:
        user_ids = ",".join(f"'{u}'" for u in ids.values())
        sql(f"BEGIN; DELETE FROM public.workout_sets WHERE user_id IN ({user_ids}); DELETE FROM auth.users WHERE id IN ({user_ids}); COMMIT;")

    print("\nPASS" if ok else "\nFAIL")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
