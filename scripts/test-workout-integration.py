#!/usr/bin/env python3
"""Owner and validation smoke checks against the separate disposable Postgres database.

This does not test PowerSync streams and does not alter the Exercises database.
"""
import subprocess
from pathlib import Path

DB = 'workouts_isolated_fixture'
CONTAINER = 'supabase_db_exercises-fresh'

def sql(text):
    subprocess.run(['docker','exec','-i',CONTAINER,'psql','-X','-v','ON_ERROR_STOP=1','-U','postgres','-d',DB],input=text.encode(),check=True)

sql('GRANT USAGE ON SCHEMA auth TO authenticated;')
sql(Path('powersync/local/workout-visibility-fixture.sql').read_text(encoding='utf-8'))
sql(r"""
INSERT INTO exercises(id,owner_id,kind) VALUES
 ('00000000-0000-4000-8000-000000000001',NULL,'weight_reps'),
 ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000011','weight_reps')
ON CONFLICT(id) DO NOTHING;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',false);
DO $$ DECLARE r bigint; payload jsonb := '{"name":"Public","weekdays":0,"items":[{"id":"00000000-0000-4000-8000-000000000003","exerciseId":"00000000-0000-4000-8000-000000000001","position":0,"setCount":3,"minReps":5,"maxReps":8,"targetKg":null}]}'::jsonb;
BEGIN
 r:=public.fixture_apply_workout_projection('00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000031',0,1,'template','put',payload);
 IF r<>1 THEN RAISE EXCEPTION 'Unexpected initial revision'; END IF;
 r:=public.fixture_apply_workout_projection('00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000031',0,1,'template','put',payload);
 IF r<>1 THEN RAISE EXCEPTION 'Replay not idempotent'; END IF;
 IF (public.fixture_cancel_or_receipt('00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000031')->>'revision')::integer<>1 THEN RAISE EXCEPTION 'Committed receipt missing'; END IF;
 IF public.fixture_cancel_or_receipt('00000000-0000-4000-8000-000000000027','00000000-0000-4000-8000-000000000037') IS NOT NULL THEN RAISE EXCEPTION 'Absent receipt should cancel'; END IF;
 BEGIN
   PERFORM public.fixture_apply_workout_projection('00000000-0000-4000-8000-000000000027','00000000-0000-4000-8000-000000000037',0,1,'template','put',payload);
   RAISE EXCEPTION 'Cancelled operation accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Cancelled operation accepted' THEN RAISE; END IF;
 END;
 BEGIN
   PERFORM public.fixture_apply_workout_projection('00000000-0000-4000-8000-000000000026','00000000-0000-4000-8000-000000000031',0,1,'template','put',payload);
   RAISE EXCEPTION 'Stale revision accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Stale revision accepted' THEN RAISE; END IF;
 END;
 BEGIN
   PERFORM public.fixture_apply_workout_projection('00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000031',0,1,'session','put',payload);
   RAISE EXCEPTION 'Changed replay accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Changed replay accepted' THEN RAISE; END IF;
 END;
 BEGIN
   PERFORM public.fixture_apply_workout_projection('00000000-0000-4000-8000-000000000022','00000000-0000-4000-8000-000000000032',0,1,'template','put',jsonb_set(payload,'{items,0,exerciseId}','"00000000-0000-4000-8000-000000000002"'));
   RAISE EXCEPTION 'Personal exercise accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Personal exercise accepted' THEN RAISE; END IF;
 END;
 BEGIN
   PERFORM public.fixture_apply_workout_projection('00000000-0000-4000-8000-000000000023','00000000-0000-4000-8000-000000000033',0,1,'template','put',payload || '{"private":"secret"}'::jsonb);
   RAISE EXCEPTION 'Private field accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Private field accepted' THEN RAISE; END IF;
 END;
 BEGIN
   PERFORM public.fixture_apply_workout_projection('00000000-0000-4000-8000-000000000024','00000000-0000-4000-8000-000000000034',0,1,'template','put',jsonb_set(payload,'{items,0,reps}','null'));
   RAISE EXCEPTION 'Unexpected field accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Unexpected field accepted' THEN RAISE; END IF;
 END;
 IF (SELECT count(*) FROM public.workout_projection_fixture)<>1 THEN RAISE EXCEPTION 'Owner read failed'; END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000012',false);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.workout_projection_fixture)<>0 THEN RAISE EXCEPTION 'Cross-owner read'; END IF;
 BEGIN
   PERFORM public.fixture_apply_workout_projection('00000000-0000-4000-8000-000000000025','00000000-0000-4000-8000-000000000031',1,2,'template','withdraw',NULL);
   RAISE EXCEPTION 'Cross-owner mutation accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Cross-owner mutation accepted' THEN RAISE; END IF;
 END;
 BEGIN
   INSERT INTO public.workout_projection_fixture(id,owner_id,kind,revision,payload) VALUES ('00000000-0000-4000-8000-000000000035','00000000-0000-4000-8000-000000000012','template',1,'{}');
   RAISE EXCEPTION 'Direct write accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
END $$;
RESET ROLE;
BEGIN;
INSERT INTO public.workouts(id,user_id,ended_at) VALUES ('00000000-0000-4000-8000-000000000040','00000000-0000-4000-8000-000000000011',now());
DO $$ BEGIN IF (SELECT workout_sync_visible FROM public.workouts WHERE id='00000000-0000-4000-8000-000000000040') THEN RAISE EXCEPTION 'Unknown empty graph visible'; END IF; END $$;
INSERT INTO public.workouts(id,user_id,ended_at) VALUES ('00000000-0000-4000-8000-000000000041','00000000-0000-4000-8000-000000000011',now());
INSERT INTO public.workout_sets(id,workout_id,user_id,exercise_id,reps,weight_kg,completed_at) VALUES ('00000000-0000-4000-8000-000000000042','00000000-0000-4000-8000-000000000041','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001',8,20,'2026-01-01T00:00:00Z');
DO $$ BEGIN
 IF (SELECT workout_sync_visible FROM public.workouts WHERE id='00000000-0000-4000-8000-000000000041') THEN RAISE EXCEPTION 'Unattested graph visible'; END IF;
 UPDATE public.workouts SET workout_sync_visible=true WHERE id='00000000-0000-4000-8000-000000000041';
 IF (SELECT workout_sync_visible FROM public.workouts WHERE id='00000000-0000-4000-8000-000000000041') THEN RAISE EXCEPTION 'Forged visibility'; END IF;
END $$;
INSERT INTO public.workout_legacy_evidence_fixture(kind,parent_id,owner_id,child_ids,parent_safe) VALUES ('session','00000000-0000-4000-8000-000000000041','00000000-0000-4000-8000-000000000011',ARRAY['00000000-0000-4000-8000-000000000042'::uuid],true);
DO $$ BEGIN
 IF NOT (SELECT workout_sync_visible FROM public.workouts WHERE id='00000000-0000-4000-8000-000000000041') OR NOT (SELECT workout_parent_visible FROM public.workout_sets WHERE id='00000000-0000-4000-8000-000000000042') THEN RAISE EXCEPTION 'Trusted shared graph hidden'; END IF;
END $$;
GRANT SELECT ON public.workouts,public.workout_sets TO authenticated;
CREATE POLICY fixture_test_broad_workouts ON public.workouts FOR SELECT TO authenticated USING (true);
CREATE POLICY fixture_test_broad_sets ON public.workout_sets FOR SELECT TO authenticated USING (true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
DO $$ BEGIN IF (SELECT count(*) FROM public.workouts WHERE id='00000000-0000-4000-8000-000000000041')<>1 THEN RAISE EXCEPTION 'Owner legacy read missing'; END IF; END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000012',true);
DO $$ BEGIN IF EXISTS (SELECT 1 FROM public.workouts WHERE id='00000000-0000-4000-8000-000000000041') OR EXISTS (SELECT 1 FROM public.workout_sets WHERE id='00000000-0000-4000-8000-000000000042') THEN RAISE EXCEPTION 'Linked user legacy read'; END IF; END $$;
RESET ROLE;
INSERT INTO public.workout_sets(id,workout_id,user_id,exercise_id) VALUES ('00000000-0000-4000-8000-000000000043','00000000-0000-4000-8000-000000000041','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000002');
DO $$ BEGIN
 IF (SELECT workout_sync_visible FROM public.workouts WHERE id='00000000-0000-4000-8000-000000000041') OR EXISTS (SELECT 1 FROM public.workout_sets WHERE workout_id='00000000-0000-4000-8000-000000000041' AND workout_parent_visible) THEN RAISE EXCEPTION 'Mixed graph visible'; END IF;
END $$;
UPDATE public.workout_legacy_evidence_fixture SET child_ids=ARRAY['00000000-0000-4000-8000-000000000042'::uuid,'00000000-0000-4000-8000-000000000043'::uuid] WHERE kind='session' AND parent_id='00000000-0000-4000-8000-000000000041';
DO $$ DECLARE projected public.workout_projection_fixture%ROWTYPE; BEGIN
 SELECT p.* INTO projected FROM public.workout_legacy_mixed_map_fixture m JOIN public.workout_projection_fixture p ON p.id=m.sync_id WHERE m.set_id='00000000-0000-4000-8000-000000000042';
 IF projected.id IS NULL OR projected.id IN ('00000000-0000-4000-8000-000000000041','00000000-0000-4000-8000-000000000042') OR projected.withdrawn OR projected.payload <> '{"exerciseId":"00000000-0000-4000-8000-000000000001","reps":8,"weightKg":20,"completedAt":"2026-01-01T00:00:00+00:00"}'::jsonb THEN RAISE EXCEPTION 'Detached mixed projection invalid'; END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
DO $$ BEGIN
 IF public.fixture_apply_mixed_shared_set('00000000-0000-4000-8000-000000000071','00000000-0000-4000-8000-000000000042','{"reps":8,"weightKg":20,"completedAt":"2026-01-01T00:00:00Z"}','{"reps":9,"weightKg":20,"completedAt":"2026-01-01T00:00:00Z"}',false)<>1 THEN RAISE EXCEPTION 'Shared correction failed'; END IF;
 IF public.fixture_apply_mixed_shared_set('00000000-0000-4000-8000-000000000071','00000000-0000-4000-8000-000000000042','{"reps":8,"weightKg":20,"completedAt":"2026-01-01T00:00:00Z"}','{"reps":9,"weightKg":20,"completedAt":"2026-01-01T00:00:00Z"}',false)<>1 THEN RAISE EXCEPTION 'Mixed replay failed'; END IF;
 IF NOT ((public.fixture_cancel_or_receipt('00000000-0000-4000-8000-000000000071','00000000-0000-4000-8000-000000000042')->'payload') ?& ARRAY['syncId','syncRevision']) THEN RAISE EXCEPTION 'Detached receipt missing'; END IF;
 BEGIN
   PERFORM public.fixture_apply_mixed_shared_set('00000000-0000-4000-8000-000000000075','00000000-0000-4000-8000-000000000042','{"reps":8,"weightKg":20,"completedAt":"2026-01-01T00:00:00Z"}','{"reps":10,"weightKg":20,"completedAt":"2026-01-01T00:00:00Z"}',false);
   RAISE EXCEPTION 'Stale mixed set accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Stale mixed set accepted' THEN RAISE; END IF;
 END;
 BEGIN
   PERFORM public.fixture_apply_mixed_shared_set('00000000-0000-4000-8000-000000000072','00000000-0000-4000-8000-000000000043','{"reps":8,"weightKg":20,"completedAt":"2026-01-01T00:00:00Z"}',NULL,true);
   RAISE EXCEPTION 'Private set accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Private set accepted' THEN RAISE; END IF;
 END;
 BEGIN
   PERFORM public.fixture_apply_mixed_shared_set('00000000-0000-4000-8000-000000000073','00000000-0000-4000-8000-000000000042','{"reps":9,"weightKg":20,"completedAt":"2026-01-01T00:00:00Z"}','{"name":"private"}',false);
   RAISE EXCEPTION 'Private field accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Private field accepted' THEN RAISE; END IF;
 END;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000012',true);
DO $$ BEGIN
 BEGIN
   PERFORM public.fixture_apply_mixed_shared_set('00000000-0000-4000-8000-000000000074','00000000-0000-4000-8000-000000000042','{"reps":9,"weightKg":20,"completedAt":"2026-01-01T00:00:00Z"}',NULL,true);
   RAISE EXCEPTION 'Wrong owner accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Wrong owner accepted' THEN RAISE; END IF;
 END;
END $$;
RESET ROLE;
DO $$ BEGIN IF (SELECT reps FROM public.workout_sets WHERE id='00000000-0000-4000-8000-000000000042')<>9 OR (SELECT workout_sync_visible FROM public.workouts WHERE id='00000000-0000-4000-8000-000000000041') THEN RAISE EXCEPTION 'Mixed correction exposed parent'; END IF; END $$;
UPDATE public.workout_sets SET exercise_id='00000000-0000-4000-8000-000000000001' WHERE id='00000000-0000-4000-8000-000000000043';
DO $$ BEGIN
 IF (SELECT workout_sync_visible FROM public.workouts WHERE id='00000000-0000-4000-8000-000000000041') OR EXISTS(SELECT 1 FROM public.workout_legacy_mixed_map_fixture m JOIN public.workout_projection_fixture p ON p.id=m.sync_id WHERE m.workout_id='00000000-0000-4000-8000-000000000041' AND NOT p.withdrawn) THEN RAISE EXCEPTION 'Mixed provenance leaked after membership change'; END IF;
END $$;
UPDATE public.workout_sets SET exercise_id='00000000-0000-4000-8000-000000000002' WHERE id='00000000-0000-4000-8000-000000000043';
DELETE FROM public.workout_sets WHERE id='00000000-0000-4000-8000-000000000043';
UPDATE public.exercises SET owner_id='00000000-0000-4000-8000-000000000011' WHERE id='00000000-0000-4000-8000-000000000001';
DO $$ BEGIN IF (SELECT workout_sync_visible FROM public.workouts WHERE id='00000000-0000-4000-8000-000000000041') THEN RAISE EXCEPTION 'Changed definition visible'; END IF; END $$;
UPDATE public.exercises SET owner_id=NULL WHERE id='00000000-0000-4000-8000-000000000001';
INSERT INTO public.plans(id,owner_id,name,weekdays) VALUES ('00000000-0000-4000-8000-000000000051','00000000-0000-4000-8000-000000000011','Initial',0);
INSERT INTO public.plan_exercises(id,plan_id,owner_id,exercise_id,position,target_sets,target_reps_min,target_reps_max) VALUES ('00000000-0000-4000-8000-000000000052','00000000-0000-4000-8000-000000000051','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001',0,3,5,8);
INSERT INTO public.workout_legacy_evidence_fixture(kind,parent_id,owner_id,child_ids,parent_safe) VALUES ('plan','00000000-0000-4000-8000-000000000051','00000000-0000-4000-8000-000000000011',ARRAY['00000000-0000-4000-8000-000000000052'::uuid],true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
DO $$ DECLARE base bigint; result bigint; actions jsonb:='[{"table":"plans","id":"00000000-0000-4000-8000-000000000051","changes":{"name":"Updated"}},{"table":"plan_exercises","id":"00000000-0000-4000-8000-000000000052","changes":{"target_sets":4}}]'::jsonb;
BEGIN
 SELECT revision INTO base FROM public.workout_legacy_attestation_fixture WHERE id='plan:00000000-0000-4000-8000-000000000051';
 result:=public.fixture_apply_legacy_graph('00000000-0000-4000-8000-000000000053','00000000-0000-4000-8000-000000000051',base,'plan',actions);
 IF result<=base THEN RAISE EXCEPTION 'Attestation did not advance'; END IF;
 IF public.fixture_apply_legacy_graph('00000000-0000-4000-8000-000000000053','00000000-0000-4000-8000-000000000051',base,'plan',actions)<>result THEN RAISE EXCEPTION 'Legacy replay failed'; END IF;
 BEGIN
   PERFORM public.fixture_apply_legacy_graph('00000000-0000-4000-8000-000000000054','00000000-0000-4000-8000-000000000051',base,'plan',actions);
   RAISE EXCEPTION 'Stale legacy revision accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Stale legacy revision accepted' THEN RAISE; END IF;
 END;
 BEGIN
   PERFORM public.fixture_apply_legacy_graph('00000000-0000-4000-8000-000000000055','00000000-0000-4000-8000-000000000051',result,'plan','[{"table":"plan_exercises","id":"00000000-0000-4000-8000-000000000099","changes":{"target_sets":4}}]');
   RAISE EXCEPTION 'Forged child accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Forged child accepted' THEN RAISE; END IF;
 END;
 result:=public.fixture_apply_legacy_graph('00000000-0000-4000-8000-000000000056','00000000-0000-4000-8000-000000000051',result,'plan','[{"table":"plan_exercises","id":"00000000-0000-4000-8000-000000000052","op":"DELETE","changes":{}},{"table":"plan_exercises","id":"00000000-0000-4000-8000-000000000057","op":"PUT","changes":{"plan_id":"00000000-0000-4000-8000-000000000051","exercise_id":"00000000-0000-4000-8000-000000000001","position":0,"target_sets":4,"target_reps_min":5,"target_reps_max":8,"target_weight_kg":null}}]');
 IF NOT (SELECT child_ids ? '00000000-0000-4000-8000-000000000057' FROM public.workout_legacy_attestation_fixture WHERE id='plan:00000000-0000-4000-8000-000000000051') THEN RAISE EXCEPTION 'Membership was not reattested'; END IF;
 PERFORM public.fixture_apply_legacy_graph('00000000-0000-4000-8000-000000000058','00000000-0000-4000-8000-000000000051',result,'plan','[{"table":"plans","id":"00000000-0000-4000-8000-000000000051","op":"DELETE","changes":{}}]');
END $$;
RESET ROLE;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.plans WHERE id='00000000-0000-4000-8000-000000000051') OR EXISTS(SELECT 1 FROM public.plan_exercises WHERE plan_id='00000000-0000-4000-8000-000000000051') THEN RAISE EXCEPTION 'Atomic legacy graph deletion failed'; END IF; END $$;
INSERT INTO public.workouts(id,user_id,ended_at,name) VALUES ('00000000-0000-4000-8000-000000000061','00000000-0000-4000-8000-000000000011',now(),'Shared history');
INSERT INTO public.workout_sets(id,workout_id,user_id,exercise_id,reps,weight_kg,completed_at) VALUES
 ('00000000-0000-4000-8000-000000000062','00000000-0000-4000-8000-000000000061','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001',8,20,now()),
 ('00000000-0000-4000-8000-000000000063','00000000-0000-4000-8000-000000000061','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001',9,21,now());
INSERT INTO public.workout_legacy_evidence_fixture(kind,parent_id,owner_id,child_ids,parent_safe) VALUES ('session','00000000-0000-4000-8000-000000000061','00000000-0000-4000-8000-000000000011',ARRAY['00000000-0000-4000-8000-000000000062'::uuid,'00000000-0000-4000-8000-000000000063'::uuid],true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
DO $$ DECLARE revision bigint; BEGIN
 SELECT a.revision INTO revision FROM public.workout_legacy_attestation_fixture a WHERE a.id='session:00000000-0000-4000-8000-000000000061';
 revision:=public.fixture_apply_legacy_graph('00000000-0000-4000-8000-000000000064','00000000-0000-4000-8000-000000000061',revision,'session','[{"table":"workout_sets","id":"00000000-0000-4000-8000-000000000062","op":"DELETE","changes":{}}]');
 revision:=public.fixture_apply_legacy_graph('00000000-0000-4000-8000-000000000065','00000000-0000-4000-8000-000000000061',revision,'session','[{"table":"workout_sets","id":"00000000-0000-4000-8000-000000000063","op":"DELETE","changes":{}}]');
 IF NOT EXISTS(SELECT 1 FROM public.workout_legacy_attestation_fixture WHERE id='session:00000000-0000-4000-8000-000000000061' AND visible AND child_ids='[]'::jsonb) THEN RAISE EXCEPTION 'Verified empty session disappeared'; END IF;
 PERFORM public.fixture_apply_legacy_graph('00000000-0000-4000-8000-000000000066','00000000-0000-4000-8000-000000000061',revision,'session','[{"table":"workouts","id":"00000000-0000-4000-8000-000000000061","op":"DELETE","changes":{}}]');
END $$;
RESET ROLE;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.workouts WHERE id='00000000-0000-4000-8000-000000000061') OR EXISTS(SELECT 1 FROM public.workout_sets WHERE workout_id='00000000-0000-4000-8000-000000000061') THEN RAISE EXCEPTION 'Legacy session deletion failed'; END IF; END $$;
INSERT INTO public.workouts(id,user_id,ended_at,name) VALUES ('00000000-0000-4000-8000-000000000081','00000000-0000-4000-8000-000000000011',now(),'Previously public');
INSERT INTO public.workout_sets(id,workout_id,user_id,exercise_id,reps,weight_kg,completed_at) VALUES ('00000000-0000-4000-8000-000000000082','00000000-0000-4000-8000-000000000081','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001',8,20,'2026-01-01T00:00:00Z');
INSERT INTO public.workout_legacy_evidence_fixture(kind,parent_id,owner_id,child_ids,parent_safe) VALUES ('session','00000000-0000-4000-8000-000000000081','00000000-0000-4000-8000-000000000011',ARRAY['00000000-0000-4000-8000-000000000082'::uuid],true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
DO $$ DECLARE revision bigint; BEGIN
 SELECT a.revision INTO revision FROM public.workout_legacy_attestation_fixture a WHERE a.id='session:00000000-0000-4000-8000-000000000081';
 PERFORM public.fixture_withdraw_legacy_graph('00000000-0000-4000-8000-000000000083','00000000-0000-4000-8000-000000000081',revision,'session');
END $$;
RESET ROLE;
DO $$ BEGIN
 IF (SELECT workout_sync_visible FROM public.workouts WHERE id='00000000-0000-4000-8000-000000000081') OR NOT EXISTS(SELECT 1 FROM public.workout_legacy_mixed_map_fixture m JOIN public.workout_projection_fixture p ON p.id=m.sync_id WHERE m.set_id='00000000-0000-4000-8000-000000000082' AND NOT p.withdrawn AND p.payload ?& ARRAY['exerciseId','reps','weightKg','completedAt']) THEN RAISE EXCEPTION 'Verified withdrawal failed'; END IF;
END $$;
ROLLBACK;
""")
print('Isolated SQL owner, replay and allowlist smoke checks passed')

# Optional real stream check. Requires only the local Exercises auth service to
# mint disposable anonymous identities; all test rows live in the separate DB.
if __name__ == '__main__' and '--streams' in __import__('sys').argv:
    import json, os, time, urllib.request, uuid
    api='http://127.0.0.1:56621'
    key=os.environ['WORKOUT_TEST_LOCAL_KEY']
    def post(url, body, headers):
        req=urllib.request.Request(url,data=json.dumps(body).encode(),method='POST',headers={'Content-Type':'application/json',**headers})
        try: return urllib.request.urlopen(req,timeout=30)
        except urllib.error.HTTPError as error:
            raise RuntimeError(f'Local API {error.code}: {error.read().decode()}') from error
    def stream(token):
        body={'raw_data':True,'include_checksum':True,'buckets':[],'client_id':str(uuid.uuid4()),'streams':{'include_defaults':True,'subscriptions':[]}}
        rows={}
        with post('http://127.0.0.1:5683/sync/stream',body,{'Authorization':'Bearer '+token,'Accept':'application/x-ndjson'}) as response:
            for line in response:
                msg=json.loads(line)
                for op in msg.get('data',{}).get('data',[]):
                    k=(op['object_type'],op['object_id'])
                    if op['op']=='PUT': rows[k]=json.loads(op['data']) if isinstance(op['data'],str) else op['data']
                    else: rows.pop(k,None)
                if 'checkpoint_complete' in msg: break
        return rows
    users={}
    try:
        for label in ('trainer','client','former','stranger'):
            with post(api+'/auth/v1/signup',{'data':{}},{'apikey':key}) as response: value=json.load(response)
            users[label]=(value['user']['id'],value['access_token'])
        trainer,client,former,stranger=(users[x][0] for x in ('trainer','client','former','stranger'))
        entity,private_parent,shared_parent,shared_child,trainer_link,former_link,assignment,mixed_parent,mixed_shared,mixed_private,personal_exercise,opaque,template_id,template_item=(str(uuid.uuid4()) for _ in range(14))
        payload=json.dumps({'exerciseId':'00000000-0000-4000-8000-000000000001','reps':8,'weightKg':0,'completedAt':'2026-01-01T00:00:00Z'})
        template_payload={'name':'Shared fixture','weekdays':0,'items':[{'id':template_item,'exerciseId':'00000000-0000-4000-8000-000000000001','position':0,'setCount':3,'minReps':5,'maxReps':8,'targetKg':None}]}
        sql(f"""
        INSERT INTO public.trainer_clients VALUES ('{trainer_link}','{trainer}','{client}','active'),('{former_link}','{trainer}','{former}','ended');
        INSERT INTO public.plan_assignments VALUES ('{assignment}','{trainer}','{client}','{private_parent}');
        INSERT INTO public.workouts(id,user_id,ended_at) VALUES ('{private_parent}','{client}',now()),('{shared_parent}','{client}',now());
        INSERT INTO public.workout_sets(id,workout_id,user_id,exercise_id) VALUES ('{shared_child}','{shared_parent}','{client}','00000000-0000-4000-8000-000000000001');
        INSERT INTO public.workout_legacy_evidence_fixture(kind,parent_id,owner_id,child_ids,parent_safe) VALUES ('session','{shared_parent}','{client}',ARRAY['{shared_child}'::uuid],true);
        INSERT INTO public.exercises(id,owner_id,kind) VALUES ('{personal_exercise}','{client}','weight_reps');
        INSERT INTO public.workouts(id,user_id,ended_at,name) VALUES ('{mixed_parent}','{client}',now(),'Private title');
        INSERT INTO public.workout_sets(id,workout_id,user_id,exercise_id,reps,weight_kg,completed_at) VALUES ('{mixed_shared}','{mixed_parent}','{client}','00000000-0000-4000-8000-000000000001',8,20,'2026-01-01T00:00:00Z'),('{mixed_private}','{mixed_parent}','{client}','{personal_exercise}',9,25,'2026-01-01T00:00:00Z');
        INSERT INTO public.workout_legacy_mixed_map_fixture VALUES ('{mixed_shared}','{mixed_parent}','{client}','{opaque}');
        INSERT INTO public.workout_legacy_evidence_fixture(kind,parent_id,owner_id,child_ids) VALUES ('session','{mixed_parent}','{client}',ARRAY['{mixed_shared}'::uuid,'{mixed_private}'::uuid]);
        INSERT INTO public.workout_projection_fixture(id,owner_id,kind,revision,payload) VALUES ('{entity}','{client}','detached',1,'{payload}'::jsonb);
        INSERT INTO public.workout_projection_fixture(id,owner_id,kind,revision,payload) VALUES ('{template_id}','{client}','template',1,'{json.dumps(template_payload)}'::jsonb);
        """)
        deadline=time.monotonic()+30
        while True:
            rows=stream(users['client'][1])
            if ('workout_projection_fixture',entity) in rows and ('workouts',shared_parent) in rows and ('workout_legacy_attestation_fixture','session:'+shared_parent) in rows and ('workout_projection_fixture',opaque) in rows and ('workout_projection_fixture',template_id) in rows: break
            if time.monotonic()>deadline: raise AssertionError('Owner projection did not reach isolated stream')
            time.sleep(1)
        assert ('workouts',private_parent) not in rows
        assert ('workout_sets',shared_child) in rows
        assert ('workout_legacy_attestation_fixture','session:'+private_parent) not in rows
        assert ('workouts',mixed_parent) not in rows and ('workout_sets',mixed_shared) not in rows and ('workout_sets',mixed_private) not in rows and ('exercises',personal_exercise) not in rows
        detached=rows[('workout_projection_fixture',opaque)]
        body=json.loads(detached['payload']) if isinstance(detached['payload'],str) else detached['payload']
        assert set(body)=={'exerciseId','reps','weightKg','completedAt'} and body['reps']==8
        assert all(value not in json.dumps(detached) for value in (mixed_parent,mixed_shared,mixed_private,personal_exercise,'Private title'))
        for label in ('trainer','former','stranger'):
            rows=stream(users[label][1])
            assert all((table,row_id) not in rows for table,row_id in [('workout_projection_fixture',entity),('workout_projection_fixture',opaque),('workouts',private_parent),('workouts',mixed_parent),('workouts',shared_parent),('workout_sets',shared_child),('workout_legacy_attestation_fixture','session:'+shared_parent)]),label
            assert not any(table in ('plan_assignments','trainer_clients') for table,_ in rows),label
        request=urllib.request.Request('http://127.0.0.1:5691/workout_projection_fixture?id=eq.'+template_id,headers={'Authorization':'Bearer '+users['trainer'][1]})
        with urllib.request.urlopen(request,timeout=30) as response: assert json.load(response)==[]
        try:
            post('http://127.0.0.1:5691/workout_projection_fixture',{'id':str(uuid.uuid4()),'owner_id':client,'kind':'template','revision':1,'payload':{}},{'Authorization':'Bearer '+users['client'][1]})
            raise AssertionError('Direct projection write accepted')
        except RuntimeError as error:
            assert '401' in str(error) or '403' in str(error)
        # A fresh stream client acts as a second replica; verify update, explicit
        # withdrawal tombstone and mixed-set edits without exposing the parent.
        assert ('workout_projection_fixture',template_id) in stream(users['client'][1])
        updated={**template_payload,'name':'Shared updated'}
        update_op,withdraw_op,mixed_op,mixed_delete=(str(uuid.uuid4()) for _ in range(4))
        headers={'Authorization':'Bearer '+users['client'][1]}
        with post('http://127.0.0.1:5691/rpc/fixture_apply_workout_projection',{'p_operation':update_op,'p_entity':template_id,'p_expected':1,'p_revision':2,'p_kind':'template','p_action':'put','p_payload':updated},headers) as response: assert json.load(response)==2
        old_actual={'reps':8,'weightKg':20,'completedAt':'2026-01-01T00:00:00Z'}
        new_actual={'reps':10,'weightKg':22,'completedAt':'2026-01-01T00:00:00Z'}
        with post('http://127.0.0.1:5691/rpc/fixture_apply_mixed_shared_set',{'p_operation':mixed_op,'p_set':mixed_shared,'p_expected':old_actual,'p_changes':new_actual,'p_delete':False},headers) as response: assert json.load(response)==1
        deadline=time.monotonic()+30
        while True:
            second=stream(users['client'][1]); t=second.get(('workout_projection_fixture',template_id)); m=second.get(('workout_projection_fixture',opaque))
            tdata=json.loads(t['payload']) if t and isinstance(t['payload'],str) else t['payload'] if t else None
            mdata=json.loads(m['payload']) if m and isinstance(m['payload'],str) else m['payload'] if m else None
            if tdata and tdata.get('name')=='Shared updated' and mdata and mdata.get('reps')==10: break
            if time.monotonic()>deadline: raise AssertionError('Second replica did not receive updates')
            time.sleep(1)
        assert ('workouts',mixed_parent) not in second and ('workout_sets',mixed_private) not in second
        with post('http://127.0.0.1:5691/rpc/fixture_apply_workout_projection',{'p_operation':withdraw_op,'p_entity':template_id,'p_expected':2,'p_revision':3,'p_kind':'template','p_action':'withdraw','p_payload':None},headers) as response: assert json.load(response)==3
        with post('http://127.0.0.1:5691/rpc/fixture_apply_mixed_shared_set',{'p_operation':mixed_delete,'p_set':mixed_shared,'p_expected':new_actual,'p_changes':None,'p_delete':True},headers) as response: assert json.load(response)==1
        sql(f"DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM public.workouts WHERE id='{mixed_parent}') OR NOT EXISTS(SELECT 1 FROM public.workout_sets WHERE id='{mixed_private}') THEN RAISE EXCEPTION 'Private mixed history changed'; END IF; END $$;")
        deadline=time.monotonic()+30
        while True:
            second=stream(users['client'][1]); t=second.get(('workout_projection_fixture',template_id)); m=second.get(('workout_projection_fixture',opaque))
            if t and m and t.get('withdrawn') in (True,1) and m.get('withdrawn') in (True,1): break
            if time.monotonic()>deadline: raise AssertionError('Second replica did not receive withdrawals')
            time.sleep(1)
        assert (json.loads(t['payload']) if isinstance(t['payload'],str) else t['payload'])=={}
        assert (json.loads(m['payload']) if isinstance(m['payload'],str) else m['payload'])=={}
        print('Isolated owner, trainer, former and stranger stream checks passed')
        print('Independent stream replica update, withdrawal and mixed-history checks passed')
    finally:
        if users:
            ids=','.join("'"+value[0]+"'::uuid" for value in users.values())
            sql(f'DELETE FROM public.workout_legacy_evidence_fixture WHERE owner_id IN ({ids}); DELETE FROM public.workout_sets WHERE user_id IN ({ids}); DELETE FROM public.workouts WHERE user_id IN ({ids}); DELETE FROM public.workout_legacy_mixed_map_fixture WHERE owner_id IN ({ids}); DELETE FROM public.workout_projection_fixture WHERE owner_id IN ({ids}); DELETE FROM public.exercises WHERE owner_id IN ({ids}); DELETE FROM public.plan_assignments WHERE trainer_id IN ({ids}); DELETE FROM public.trainer_clients WHERE trainer_id IN ({ids});')
            subprocess.run(['docker','exec','-i',CONTAINER,'psql','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres'],input=f'DELETE FROM auth.users WHERE id IN ({ids});'.encode(),check=True)
