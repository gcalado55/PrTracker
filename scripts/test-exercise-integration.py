"""Exercise privacy against the isolated exercises-fresh stack only.

Set EXERCISE_TEST_LOCAL_KEY from that stack's publishable key. This test
creates and removes its own temporary user and never contacts a hosted URL.
"""
import importlib.util
import json
import subprocess
import time
import urllib.request
import uuid

spec = importlib.util.spec_from_file_location('local_streams', 'scripts/test-sync-streams.py')
streams = importlib.util.module_from_spec(spec)
spec.loader.exec_module(streams)


def main():
    api, key = streams.local_supabase()
    streams.prepare_isolated_service()
    request = urllib.request.Request(api + '/auth/v1/signup', data=b'{"data":{}}',
                                     headers={'Content-Type': 'application/json', 'apikey': key}, method='POST')
    with urllib.request.urlopen(request, timeout=20) as response:
        account = json.load(response)
    owner = str(uuid.UUID(account['user']['id']))
    token = account['access_token']
    exercise, workout, private_set, shared_set = (str(uuid.uuid4()) for _ in range(4))
    try:
        streams.sql(f"""
          INSERT INTO public.exercises (id, owner_id, name, body_region, equipment)
            VALUES ('{exercise}', '{owner}', 'Legacy fixture', 'chest', 'barbell');
          INSERT INTO public.workouts (id, user_id, name, started_at)
            VALUES ('{workout}', '{owner}', 'Mixed fixture', now());
          INSERT INTO public.workout_sets (id, workout_id, user_id, exercise_id, position, reps)
            VALUES ('{private_set}', '{workout}', '{owner}', '{exercise}', 0, 7);
          INSERT INTO public.workout_sets (id, workout_id, user_id, exercise_id, position, reps)
            SELECT '{shared_set}', '{workout}', '{owner}', id, 1, 8 FROM public.exercises WHERE owner_id IS NULL LIMIT 1;
          INSERT INTO public.body_weights (user_id, measured_at, weight_kg) VALUES ('{owner}', now(), 80);
        """)
        # Exercise the connector's actual transaction guard with a local mock
        # transport, including mixed personal/shared operations and retry.
        subprocess.run(['node', 'scripts/test-exercise-sync.mts'], check=True)
        time.sleep(2)
        rows = streams.synced_rows(token)
        assert ('exercises', exercise) not in rows, 'personal definition downloaded'
        assert ('workout_sets', private_set) not in rows, 'personal set downloaded'
        assert ('workout_sets', shared_set) in rows, 'shared set missing'
        assert ('workouts', workout) in rows, 'mixed workout missing'
        assert any(table == 'body_weights' and row.get('user_id') == owner for (table, _), row in rows.items()), 'unrelated account data missing'
        result = subprocess.run(['docker', 'exec', streams.DB_CONTAINER, 'psql', '-U', 'postgres', '-qtA', '-d', 'postgres', '-c',
                                 f"SELECT count(*) FROM public.workout_sets WHERE id = '{private_set}' AND reps = 7"],
                                check=True, capture_output=True, text=True)
        assert result.stdout.strip() == '1', 'legacy server history changed'
        print('PASS: isolated privacy, shared sync and unchanged legacy history')
    finally:
        streams.sql(f"BEGIN; DELETE FROM public.workout_sets WHERE user_id = '{owner}'; DELETE FROM auth.users WHERE id = '{owner}'; COMMIT;")


if __name__ == '__main__':
    main()
