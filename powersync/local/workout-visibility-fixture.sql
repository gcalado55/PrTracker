-- ISOLATED LOCAL TEST ONLY. Not a hosted migration or a release contract.
-- Projection ownership is derived only from auth.uid(); clients cannot write tables directly.
CREATE TABLE IF NOT EXISTS public.workout_projection_fixture (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('template','session','detached')),
  revision bigint NOT NULL CHECK (revision > 0),
  payload jsonb NOT NULL,
  withdrawn boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS public.workout_projection_receipt_fixture (
  owner_id uuid NOT NULL, operation_id uuid NOT NULL, entity_id uuid NOT NULL,
  expected_revision bigint NOT NULL, revision bigint NOT NULL, kind text NOT NULL, action text NOT NULL,
  payload jsonb, PRIMARY KEY(owner_id,operation_id)
);
ALTER TABLE public.workout_projection_fixture ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_projection_receipt_fixture ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.workout_projection_fixture, public.workout_projection_receipt_fixture FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.workout_projection_fixture TO authenticated;
DROP POLICY IF EXISTS workout_projection_fixture_owner ON public.workout_projection_fixture;
CREATE POLICY workout_projection_fixture_owner ON public.workout_projection_fixture FOR SELECT TO authenticated USING (owner_id = auth.uid());

-- Validate exact public keys; unknown fields never enter the store.
CREATE OR REPLACE FUNCTION public.fixture_public_keys(value jsonb, allowed text[])
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT jsonb_typeof(value)='object' AND NOT EXISTS (SELECT 1 FROM jsonb_object_keys(value) k WHERE NOT (k=ANY(allowed)));
$$;
CREATE OR REPLACE FUNCTION public.fixture_shared_exercise(value text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.exercises WHERE id=value::uuid AND owner_id IS NULL AND kind='weight_reps');
$$;
CREATE OR REPLACE FUNCTION public.fixture_validate_projection(kind text, entity uuid, payload jsonb)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE item jsonb; slot jsonb; seen_ids uuid[] := '{}'; seen_positions integer[] := '{}'; set_ids uuid[] := '{}'; slot_positions integer[]; n integer;
BEGIN
  IF kind='detached' THEN
    IF NOT public.fixture_public_keys(payload,ARRAY['exerciseId','reps','weightKg','completedAt']) OR
       NOT (payload ?& ARRAY['exerciseId','reps','weightKg','completedAt']) OR
       jsonb_typeof(payload->'exerciseId') IS DISTINCT FROM 'string' OR jsonb_typeof(payload->'reps') IS DISTINCT FROM 'number' OR
       jsonb_typeof(payload->'weightKg') IS DISTINCT FROM 'number' OR jsonb_typeof(payload->'completedAt') IS DISTINCT FROM 'string' OR
       NOT public.fixture_shared_exercise(payload->>'exerciseId') OR
       (payload->>'reps')::integer NOT BETWEEN 1 AND 1000 OR (payload->>'weightKg')::numeric NOT BETWEEN 0 AND 1000 OR
       (payload->>'completedAt')::timestamptz IS NULL THEN RETURN false; END IF;
    RETURN true;
  END IF;
  IF kind='template' THEN
    IF NOT public.fixture_public_keys(payload,ARRAY['name','weekdays','items']) OR NOT (payload ?& ARRAY['name','weekdays','items']) OR jsonb_typeof(payload->'weekdays') IS DISTINCT FROM 'number' OR (payload->>'weekdays')::integer NOT BETWEEN 0 AND 127 THEN RETURN false; END IF;
  ELSIF kind='session' THEN
    IF NOT public.fixture_public_keys(payload,ARRAY['name','startedAt','endedAt','items']) OR NOT (payload ?& ARRAY['name','startedAt','endedAt','items']) OR jsonb_typeof(payload->'startedAt') IS DISTINCT FROM 'string' OR jsonb_typeof(payload->'endedAt') IS DISTINCT FROM 'string' OR (payload->>'endedAt')::timestamptz < (payload->>'startedAt')::timestamptz THEN RETURN false; END IF;
  ELSE RETURN false;
  END IF;
  IF jsonb_typeof(payload->'name') IS DISTINCT FROM 'string' OR char_length(btrim(payload->>'name')) NOT BETWEEN 1 AND 80 OR jsonb_typeof(payload->'items') IS DISTINCT FROM 'array' OR jsonb_array_length(payload->'items') NOT BETWEEN 1 AND 200 THEN RETURN false; END IF;
  FOR item IN SELECT * FROM jsonb_array_elements(payload->'items') LOOP
    IF NOT public.fixture_public_keys(item,CASE WHEN kind='session' THEN ARRAY['id','exerciseId','position','setCount','minReps','maxReps','targetKg','sets'] ELSE ARRAY['id','exerciseId','position','setCount','minReps','maxReps','targetKg'] END) OR
       NOT (item ?& ARRAY['id','exerciseId','position','setCount','minReps','maxReps','targetKg']) OR
       jsonb_typeof(item->'id') IS DISTINCT FROM 'string' OR jsonb_typeof(item->'exerciseId') IS DISTINCT FROM 'string' OR
       jsonb_typeof(item->'position') IS DISTINCT FROM 'number' OR jsonb_typeof(item->'setCount') IS DISTINCT FROM 'number' OR
       jsonb_typeof(item->'minReps') IS DISTINCT FROM 'number' OR jsonb_typeof(item->'maxReps') IS DISTINCT FROM 'number' OR
       jsonb_typeof(item->'targetKg') NOT IN ('number','null') OR
       NOT public.fixture_shared_exercise(item->>'exerciseId') OR (item->>'id')::uuid=ANY(seen_ids) OR
       (item->>'position')::integer=ANY(seen_positions) OR (item->>'position')::integer<0 OR
       (item->>'setCount')::integer NOT BETWEEN 1 AND 20 OR (item->>'minReps')::integer NOT BETWEEN 1 AND 100 OR
       (item->>'maxReps')::integer NOT BETWEEN (item->>'minReps')::integer AND 100 OR
       (item->>'targetKg' IS NOT NULL AND (item->>'targetKg')::numeric NOT BETWEEN 0 AND 1000) THEN RETURN false; END IF;
    seen_ids:=array_append(seen_ids,(item->>'id')::uuid); seen_positions:=array_append(seen_positions,(item->>'position')::integer);
    IF kind='session' THEN
      IF jsonb_typeof(item->'sets') IS DISTINCT FROM 'array' OR jsonb_array_length(item->'sets')>200 THEN RETURN false; END IF;
      slot_positions:='{}';
      FOR slot IN SELECT * FROM jsonb_array_elements(item->'sets') LOOP
        IF NOT public.fixture_public_keys(slot,ARRAY['id','position','reps','weightKg','completedAt']) OR NOT (slot ?& ARRAY['id','position','reps','weightKg','completedAt']) OR
           jsonb_typeof(slot->'id') IS DISTINCT FROM 'string' OR jsonb_typeof(slot->'position') IS DISTINCT FROM 'number' OR
           jsonb_typeof(slot->'reps') IS DISTINCT FROM 'number' OR jsonb_typeof(slot->'weightKg') IS DISTINCT FROM 'number' OR jsonb_typeof(slot->'completedAt') IS DISTINCT FROM 'string' OR
           (slot->>'id')::uuid=ANY(set_ids) OR (slot->>'position')::integer=ANY(slot_positions) OR (slot->>'position')::integer<0 OR
           (slot->>'reps')::integer NOT BETWEEN 1 AND 1000 OR (slot->>'weightKg')::numeric NOT BETWEEN 0 AND 1000 OR (slot->>'completedAt')::timestamptz IS NULL THEN RETURN false; END IF;
        set_ids:=array_append(set_ids,(slot->>'id')::uuid); slot_positions:=array_append(slot_positions,(slot->>'position')::integer);
      END LOOP;
    END IF;
  END LOOP;
  RETURN true;
EXCEPTION WHEN OTHERS THEN RETURN false;
END $$;
REVOKE ALL ON FUNCTION public.fixture_validate_projection(text,uuid,jsonb) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.fixture_apply_workout_projection(p_operation uuid,p_entity uuid,p_expected bigint,p_revision bigint,p_kind text,p_action text,p_payload jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE owner uuid:=auth.uid(); prior public.workout_projection_receipt_fixture%ROWTYPE; current_row public.workout_projection_fixture%ROWTYPE;
BEGIN
  IF owner IS NULL OR p_operation IS NULL OR p_entity IS NULL OR p_expected IS NULL OR p_revision IS NULL OR p_expected<0 OR p_revision<>p_expected+1 OR p_action IS NULL OR p_action NOT IN ('put','withdraw') OR p_kind IS NULL OR p_kind NOT IN ('template','session','detached') THEN RAISE EXCEPTION 'Invalid projection request'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(owner::text||':'||p_operation::text,1));
  PERFORM pg_advisory_xact_lock(hashtextextended(p_entity::text,0));
  SELECT * INTO prior FROM public.workout_projection_receipt_fixture WHERE owner_id=owner AND operation_id=p_operation;
  IF FOUND THEN
    IF prior.entity_id<>p_entity OR prior.expected_revision<>p_expected OR prior.revision<>p_revision OR prior.kind<>p_kind OR prior.action<>p_action OR prior.payload IS DISTINCT FROM p_payload THEN RAISE EXCEPTION 'Operation conflict'; END IF;
    RETURN prior.revision;
  END IF;
  SELECT * INTO current_row FROM public.workout_projection_fixture WHERE id=p_entity FOR UPDATE;
  IF FOUND AND (current_row.owner_id<>owner OR current_row.kind<>p_kind OR current_row.revision<>p_expected) THEN RAISE EXCEPTION 'Projection conflict'; END IF;
  IF NOT FOUND AND p_expected<>0 THEN RAISE EXCEPTION 'Projection conflict'; END IF;
  IF p_action='withdraw' AND (current_row.id IS NULL OR p_payload IS NOT NULL) THEN RAISE EXCEPTION 'Invalid withdrawal'; END IF;
  IF p_action='put' AND NOT public.fixture_validate_projection(p_kind,p_entity,p_payload) THEN RAISE EXCEPTION 'Invalid projection'; END IF;
  INSERT INTO public.workout_projection_fixture(id,owner_id,kind,revision,payload,withdrawn)
  VALUES(p_entity,owner,p_kind,p_revision,CASE WHEN p_action='put' THEN p_payload ELSE '{}'::jsonb END,p_action='withdraw')
  ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,payload=excluded.payload,withdrawn=excluded.withdrawn;
  INSERT INTO public.workout_projection_receipt_fixture VALUES(owner,p_operation,p_entity,p_expected,p_revision,p_kind,p_action,p_payload);
  RETURN p_revision;
END $$;
REVOKE ALL ON FUNCTION public.fixture_apply_workout_projection(uuid,uuid,bigint,bigint,text,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fixture_apply_workout_projection(uuid,uuid,bigint,bigint,text,text,jsonb) TO authenticated;

-- Resolve an uncertain request without replaying potentially stale private data.
-- A missing operation is cancelled under the same lock used by apply, so an
-- earlier delayed request cannot commit after this function reports absent.
CREATE OR REPLACE FUNCTION public.fixture_cancel_or_receipt(p_operation uuid,p_entity uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE owner uuid:=auth.uid(); prior public.workout_projection_receipt_fixture%ROWTYPE;
BEGIN
 IF owner IS NULL OR p_operation IS NULL OR p_entity IS NULL THEN RAISE EXCEPTION 'Invalid receipt request'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(owner::text||':'||p_operation::text,1));
 PERFORM pg_advisory_xact_lock(hashtextextended(p_entity::text,0));
 SELECT * INTO prior FROM public.workout_projection_receipt_fixture WHERE owner_id=owner AND operation_id=p_operation;
 IF FOUND THEN
   IF prior.entity_id<>p_entity THEN RAISE EXCEPTION 'Operation conflict'; END IF;
   IF prior.action='cancelled' THEN RETURN NULL; END IF;
   RETURN jsonb_build_object('entityId',prior.entity_id,'revision',prior.revision,'kind',prior.kind,'action',prior.action,'expectedRevision',prior.expected_revision,'payload',prior.payload);
 END IF;
 INSERT INTO public.workout_projection_receipt_fixture VALUES(owner,p_operation,p_entity,0,0,'cancelled','cancelled',NULL);
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.fixture_cancel_or_receipt(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fixture_cancel_or_receipt(uuid,uuid) TO authenticated;

-- Legacy graph visibility requires a trusted completeness attestation. Only a
-- privileged operator/test fixture can establish it. Unknown or empty graphs
-- remain hidden; one shared child alone is never sufficient.
ALTER TABLE public.plans ADD COLUMN IF NOT EXISTS workout_sync_visible boolean NOT NULL DEFAULT false;
ALTER TABLE public.plan_exercises ADD COLUMN IF NOT EXISTS workout_parent_visible boolean NOT NULL DEFAULT false;
ALTER TABLE public.workouts ADD COLUMN IF NOT EXISTS workout_sync_visible boolean NOT NULL DEFAULT false;
ALTER TABLE public.workout_sets ADD COLUMN IF NOT EXISTS workout_parent_visible boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS public.workout_legacy_evidence_fixture (
  kind text NOT NULL CHECK(kind IN ('plan','session')), parent_id uuid NOT NULL, owner_id uuid NOT NULL,
  child_ids uuid[] NOT NULL, ordinary_empty boolean NOT NULL DEFAULT false, parent_safe boolean NOT NULL DEFAULT false, force_detached boolean NOT NULL DEFAULT false, PRIMARY KEY(kind,parent_id), CHECK(cardinality(child_ids)>0 OR (ordinary_empty AND kind='session'))
);
ALTER TABLE public.workout_legacy_evidence_fixture ADD COLUMN IF NOT EXISTS ordinary_empty boolean NOT NULL DEFAULT false;
ALTER TABLE public.workout_legacy_evidence_fixture ADD COLUMN IF NOT EXISTS parent_safe boolean NOT NULL DEFAULT false;
ALTER TABLE public.workout_legacy_evidence_fixture ADD COLUMN IF NOT EXISTS force_detached boolean NOT NULL DEFAULT false;
ALTER TABLE public.workout_legacy_evidence_fixture DROP CONSTRAINT IF EXISTS workout_legacy_evidence_fixture_child_ids_check;
ALTER TABLE public.workout_legacy_evidence_fixture ADD CONSTRAINT workout_legacy_evidence_fixture_child_ids_check CHECK(cardinality(child_ids)>0 OR (ordinary_empty AND kind='session'));
REVOKE ALL ON public.workout_legacy_evidence_fixture FROM PUBLIC,anon,authenticated;
CREATE TABLE IF NOT EXISTS public.workout_legacy_attestation_fixture (
  id text PRIMARY KEY,parent_id uuid NOT NULL,owner_id uuid NOT NULL,kind text NOT NULL,child_ids jsonb NOT NULL,
  revision bigint NOT NULL,visible boolean NOT NULL DEFAULT false
);
ALTER TABLE public.workout_legacy_attestation_fixture ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.workout_legacy_attestation_fixture FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.workout_legacy_attestation_fixture TO authenticated;
DROP POLICY IF EXISTS fixture_workout_attestation_owner ON public.workout_legacy_attestation_fixture;
CREATE POLICY fixture_workout_attestation_owner ON public.workout_legacy_attestation_fixture FOR SELECT TO authenticated USING (owner_id=auth.uid() AND visible);

CREATE OR REPLACE FUNCTION public.fixture_legacy_safe(p_kind text,p_parent uuid,p_owner uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE evidence uuid[]; actual uuid[]; safe boolean; empty_verified boolean; parent_verified boolean;
BEGIN
 SELECT child_ids,ordinary_empty,parent_safe INTO evidence,empty_verified,parent_verified FROM public.workout_legacy_evidence_fixture WHERE kind=p_kind AND parent_id=p_parent AND owner_id=p_owner;
 IF evidence IS NULL OR NOT parent_verified OR cardinality(evidence)<>(SELECT count(DISTINCT id) FROM unnest(evidence) id) THEN RETURN false; END IF;
 IF cardinality(evidence)=0 THEN
   RETURN p_kind='session' AND empty_verified AND EXISTS(SELECT 1 FROM public.workouts WHERE id=p_parent AND user_id=p_owner AND ended_at IS NOT NULL AND plan_id IS NULL) AND NOT EXISTS(SELECT 1 FROM public.workout_sets WHERE workout_id=p_parent);
 END IF;
 IF p_kind='plan' THEN
   IF NOT EXISTS(SELECT 1 FROM public.plans WHERE id=p_parent AND owner_id=p_owner AND source_assignment_id IS NULL) THEN RETURN false; END IF;
   IF EXISTS(SELECT 1 FROM public.plan_exercises WHERE plan_id=p_parent AND owner_id<>p_owner) THEN RETURN false; END IF;
   SELECT array_agg(c.id ORDER BY c.id),bool_and(e.id IS NOT NULL) INTO actual,safe
   FROM public.plan_exercises c LEFT JOIN public.exercises e ON e.id=c.exercise_id AND e.owner_id IS NULL
   WHERE c.plan_id=p_parent AND c.owner_id=p_owner;
 ELSIF p_kind='session' THEN
   IF NOT EXISTS(SELECT 1 FROM public.workouts WHERE id=p_parent AND user_id=p_owner AND ended_at IS NOT NULL AND plan_id IS NULL) THEN RETURN false; END IF;
   IF EXISTS(SELECT 1 FROM public.workout_sets WHERE workout_id=p_parent AND user_id<>p_owner) THEN RETURN false; END IF;
   SELECT array_agg(c.id ORDER BY c.id),bool_and(e.id IS NOT NULL) INTO actual,safe
   FROM public.workout_sets c LEFT JOIN public.exercises e ON e.id=c.exercise_id AND e.owner_id IS NULL
   WHERE c.workout_id=p_parent AND c.user_id=p_owner;
 ELSE RETURN false;
 END IF;
 RETURN coalesce(safe,false) AND actual=(SELECT array_agg(id ORDER BY id) FROM unnest(evidence) id);
END $$;
REVOKE ALL ON FUNCTION public.fixture_legacy_safe(text,uuid,uuid) FROM PUBLIC,anon,authenticated;
CREATE TABLE IF NOT EXISTS public.workout_legacy_mixed_map_fixture (
  set_id uuid PRIMARY KEY,workout_id uuid NOT NULL,owner_id uuid NOT NULL,sync_id uuid UNIQUE NOT NULL
);
REVOKE ALL ON public.workout_legacy_mixed_map_fixture FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.fixture_refresh_legacy_mixed(p_parent uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE owner uuid; expected uuid[]; actual uuid[]; definitions_ok boolean; has_private boolean; forced boolean; eligible boolean:=false; item record; mapping record; payload jsonb; generated uuid;
BEGIN
 SELECT user_id INTO owner FROM public.workouts WHERE id=p_parent AND ended_at IS NOT NULL;
 IF owner IS NOT NULL THEN
   SELECT child_ids,force_detached INTO expected,forced FROM public.workout_legacy_evidence_fixture WHERE kind='session' AND parent_id=p_parent AND owner_id=owner;
   SELECT array_agg(s.id ORDER BY s.id),bool_and(e.id IS NOT NULL AND (e.owner_id IS NULL OR e.owner_id=owner)),bool_or(e.owner_id=owner)
     INTO actual,definitions_ok,has_private FROM public.workout_sets s LEFT JOIN public.exercises e ON e.id=s.exercise_id WHERE s.workout_id=p_parent AND s.user_id=owner;
   eligible:=coalesce(cardinality(expected)>0 AND definitions_ok AND (has_private OR forced) AND actual=(SELECT array_agg(id ORDER BY id) FROM unnest(expected) id) AND NOT EXISTS(SELECT 1 FROM public.workout_sets WHERE workout_id=p_parent AND user_id<>owner),false);
 END IF;
 FOR mapping IN SELECT * FROM public.workout_legacy_mixed_map_fixture WHERE workout_id=p_parent LOOP
   IF NOT eligible OR NOT EXISTS(SELECT 1 FROM public.workout_sets s JOIN public.exercises e ON e.id=s.exercise_id AND e.owner_id IS NULL AND e.kind='weight_reps' WHERE s.id=mapping.set_id AND s.workout_id=p_parent AND s.user_id=owner AND NOT s.is_warmup AND s.reps BETWEEN 1 AND 1000 AND s.weight_kg BETWEEN 0 AND 1000 AND s.completed_at IS NOT NULL) THEN
     UPDATE public.workout_projection_fixture SET withdrawn=true,payload='{}'::jsonb,revision=revision+1 WHERE id=mapping.sync_id AND owner_id=mapping.owner_id AND kind='detached' AND NOT withdrawn;
   END IF;
 END LOOP;
 IF NOT eligible THEN RETURN; END IF;
 FOR item IN SELECT s.* FROM public.workout_sets s JOIN public.exercises e ON e.id=s.exercise_id AND e.owner_id IS NULL AND e.kind='weight_reps' WHERE s.workout_id=p_parent AND s.user_id=owner AND NOT s.is_warmup AND s.reps BETWEEN 1 AND 1000 AND s.weight_kg BETWEEN 0 AND 1000 AND s.completed_at IS NOT NULL LOOP
   SELECT * INTO mapping FROM public.workout_legacy_mixed_map_fixture WHERE set_id=item.id;
   IF FOUND AND (mapping.workout_id<>p_parent OR mapping.owner_id<>owner) THEN
     UPDATE public.workout_projection_fixture SET withdrawn=true,payload='{}'::jsonb,revision=revision+1 WHERE id=mapping.sync_id AND owner_id=mapping.owner_id AND kind='detached' AND NOT withdrawn;
     DELETE FROM public.workout_legacy_mixed_map_fixture WHERE set_id=item.id;
     mapping:=NULL;
   END IF;
   IF mapping.set_id IS NULL THEN
     LOOP generated:=gen_random_uuid(); EXIT WHEN NOT EXISTS(SELECT 1 FROM public.workout_projection_fixture WHERE id=generated) AND NOT EXISTS(SELECT 1 FROM public.workout_legacy_mixed_map_fixture WHERE sync_id=generated); END LOOP;
     INSERT INTO public.workout_legacy_mixed_map_fixture VALUES(item.id,p_parent,owner,generated) RETURNING * INTO mapping;
   END IF;
   payload:=jsonb_build_object('exerciseId',item.exercise_id,'reps',item.reps,'weightKg',item.weight_kg,'completedAt',item.completed_at);
   INSERT INTO public.workout_projection_fixture(id,owner_id,kind,revision,payload,withdrawn) VALUES(mapping.sync_id,owner,'detached',1,payload,false)
   ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,withdrawn=false,revision=public.workout_projection_fixture.revision+1
   WHERE public.workout_projection_fixture.owner_id=owner AND public.workout_projection_fixture.kind='detached' AND (public.workout_projection_fixture.payload IS DISTINCT FROM excluded.payload OR public.workout_projection_fixture.withdrawn);
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.fixture_refresh_legacy_mixed(uuid) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.fixture_reclassify_legacy(p_kind text,p_parent uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE parent_owner uuid; safe boolean; children jsonb;
BEGIN
 IF p_kind='plan' THEN
   IF EXISTS(SELECT 1 FROM public.plan_exercises c LEFT JOIN public.exercises e ON e.id=c.exercise_id WHERE c.plan_id=p_parent AND (e.id IS NULL OR e.owner_id IS NOT NULL)) THEN UPDATE public.workout_legacy_evidence_fixture SET parent_safe=false WHERE kind=p_kind AND parent_id=p_parent AND parent_safe; END IF;
   UPDATE public.plans p SET workout_sync_visible=public.fixture_legacy_safe('plan',p.id,p.owner_id) WHERE p.id=p_parent AND p.workout_sync_visible IS DISTINCT FROM public.fixture_legacy_safe('plan',p.id,p.owner_id);
   UPDATE public.plan_exercises c SET workout_parent_visible=p.workout_sync_visible AND c.owner_id=p.owner_id FROM public.plans p WHERE p.id=p_parent AND c.plan_id=p.id AND c.workout_parent_visible IS DISTINCT FROM (p.workout_sync_visible AND c.owner_id=p.owner_id);
   SELECT owner_id,workout_sync_visible INTO parent_owner,safe FROM public.plans WHERE id=p_parent;
 ELSIF p_kind='session' THEN
   IF EXISTS(SELECT 1 FROM public.workout_sets c LEFT JOIN public.exercises e ON e.id=c.exercise_id WHERE c.workout_id=p_parent AND (e.id IS NULL OR e.owner_id IS NOT NULL)) THEN UPDATE public.workout_legacy_evidence_fixture SET parent_safe=false WHERE kind=p_kind AND parent_id=p_parent AND parent_safe; END IF;
   UPDATE public.workouts p SET workout_sync_visible=public.fixture_legacy_safe('session',p.id,p.user_id) WHERE p.id=p_parent AND p.workout_sync_visible IS DISTINCT FROM public.fixture_legacy_safe('session',p.id,p.user_id);
   UPDATE public.workout_sets c SET workout_parent_visible=p.workout_sync_visible AND c.user_id=p.user_id FROM public.workouts p WHERE p.id=p_parent AND c.workout_id=p.id AND c.workout_parent_visible IS DISTINCT FROM (p.workout_sync_visible AND c.user_id=p.user_id);
   SELECT user_id,workout_sync_visible INTO parent_owner,safe FROM public.workouts WHERE id=p_parent;
 END IF;
 IF parent_owner IS NULL THEN DELETE FROM public.workout_legacy_attestation_fixture WHERE id=p_kind||':'||p_parent::text; IF p_kind='session' THEN PERFORM public.fixture_refresh_legacy_mixed(p_parent); END IF; RETURN; END IF;
 SELECT to_jsonb(child_ids) INTO children FROM public.workout_legacy_evidence_fixture WHERE kind=p_kind AND parent_id=p_parent AND owner_id=parent_owner;
 INSERT INTO public.workout_legacy_attestation_fixture(id,parent_id,owner_id,kind,child_ids,revision,visible)
 VALUES(p_kind||':'||p_parent::text,p_parent,parent_owner,p_kind,CASE WHEN safe THEN children ELSE '[]'::jsonb END,1,coalesce(safe,false))
 ON CONFLICT(id) DO UPDATE SET owner_id=excluded.owner_id,kind=excluded.kind,child_ids=excluded.child_ids,revision=public.workout_legacy_attestation_fixture.revision+1,visible=excluded.visible;
 IF p_kind='session' THEN PERFORM public.fixture_refresh_legacy_mixed(p_parent); END IF;
END $$;
REVOKE ALL ON FUNCTION public.fixture_reclassify_legacy(text,uuid) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.fixture_legacy_child_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE kind text:=TG_ARGV[0]; old_parent uuid; new_parent uuid;
BEGIN
 IF TG_OP<>'INSERT' THEN old_parent:=(to_jsonb(OLD)->>CASE WHEN kind='plan' THEN 'plan_id' ELSE 'workout_id' END)::uuid; PERFORM public.fixture_reclassify_legacy(kind,old_parent); END IF;
 IF TG_OP<>'DELETE' THEN new_parent:=(to_jsonb(NEW)->>CASE WHEN kind='plan' THEN 'plan_id' ELSE 'workout_id' END)::uuid; PERFORM public.fixture_reclassify_legacy(kind,new_parent); END IF;
 RETURN NULL;
END $$;
CREATE OR REPLACE FUNCTION public.fixture_legacy_evidence_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF TG_OP<>'INSERT' THEN PERFORM public.fixture_reclassify_legacy(OLD.kind,OLD.parent_id); END IF;
 IF TG_OP<>'DELETE' THEN PERFORM public.fixture_reclassify_legacy(NEW.kind,NEW.parent_id); END IF;
 RETURN NULL;
END $$;
CREATE OR REPLACE FUNCTION public.fixture_legacy_parent_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN PERFORM public.fixture_reclassify_legacy(TG_ARGV[0],NEW.id); RETURN NULL; END $$;
CREATE OR REPLACE FUNCTION public.fixture_legacy_definition_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE parent record;
BEGIN
 FOR parent IN SELECT DISTINCT plan_id AS id FROM public.plan_exercises WHERE exercise_id=NEW.id LOOP PERFORM public.fixture_reclassify_legacy('plan',parent.id); END LOOP;
 FOR parent IN SELECT DISTINCT workout_id AS id FROM public.workout_sets WHERE exercise_id=NEW.id LOOP PERFORM public.fixture_reclassify_legacy('session',parent.id); END LOOP;
 RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS fixture_workout_plan_child ON public.plan_exercises;
CREATE TRIGGER fixture_workout_plan_child AFTER INSERT OR DELETE OR UPDATE OF plan_id,owner_id,exercise_id ON public.plan_exercises FOR EACH ROW EXECUTE FUNCTION public.fixture_legacy_child_change('plan');
DROP TRIGGER IF EXISTS fixture_workout_session_child ON public.workout_sets;
CREATE TRIGGER fixture_workout_session_child AFTER INSERT OR DELETE OR UPDATE OF workout_id,user_id,exercise_id ON public.workout_sets FOR EACH ROW EXECUTE FUNCTION public.fixture_legacy_child_change('session');
DROP TRIGGER IF EXISTS fixture_workout_evidence ON public.workout_legacy_evidence_fixture;
CREATE TRIGGER fixture_workout_evidence AFTER INSERT OR UPDATE OR DELETE ON public.workout_legacy_evidence_fixture FOR EACH ROW EXECUTE FUNCTION public.fixture_legacy_evidence_change();
DROP TRIGGER IF EXISTS fixture_workout_plan_parent ON public.plans;
CREATE TRIGGER fixture_workout_plan_parent AFTER INSERT OR UPDATE OF owner_id,source_assignment_id ON public.plans FOR EACH ROW EXECUTE FUNCTION public.fixture_legacy_parent_change('plan');
DROP TRIGGER IF EXISTS fixture_workout_session_parent ON public.workouts;
CREATE TRIGGER fixture_workout_session_parent AFTER INSERT OR UPDATE OF user_id,plan_id,ended_at ON public.workouts FOR EACH ROW EXECUTE FUNCTION public.fixture_legacy_parent_change('session');
DROP TRIGGER IF EXISTS fixture_workout_definition ON public.exercises;
CREATE TRIGGER fixture_workout_definition AFTER UPDATE OF owner_id ON public.exercises FOR EACH ROW EXECUTE FUNCTION public.fixture_legacy_definition_change();
-- Fail closed on any existing row; a trusted operator must supply evidence.
UPDATE public.plans SET workout_sync_visible=false WHERE workout_sync_visible;
UPDATE public.plan_exercises SET workout_parent_visible=false WHERE workout_parent_visible;
UPDATE public.workouts SET workout_sync_visible=false WHERE workout_sync_visible;
UPDATE public.workout_sets SET workout_parent_visible=false WHERE workout_parent_visible;
DO $$ DECLARE p record; BEGIN
 FOR p IN SELECT id FROM public.plans LOOP PERFORM public.fixture_reclassify_legacy('plan',p.id); END LOOP;
 FOR p IN SELECT id FROM public.workouts LOOP PERFORM public.fixture_reclassify_legacy('session',p.id); END LOOP;
END $$;

-- Clients cannot set classification columns, including by supplying them in
-- otherwise permitted legacy writes. The AFTER triggers re-evaluate graph changes.
CREATE OR REPLACE FUNCTION public.fixture_guard_legacy_parent()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF TG_OP='INSERT' THEN NEW.workout_sync_visible:=false;
 ELSIF TG_ARGV[0]='plan' THEN
   NEW.workout_sync_visible:=CASE WHEN NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.source_assignment_id IS DISTINCT FROM OLD.source_assignment_id THEN false ELSE public.fixture_legacy_safe('plan',NEW.id,NEW.owner_id) END;
 ELSE
   NEW.workout_sync_visible:=CASE WHEN NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.plan_id IS DISTINCT FROM OLD.plan_id OR NEW.ended_at IS DISTINCT FROM OLD.ended_at THEN false ELSE public.fixture_legacy_safe('session',NEW.id,NEW.user_id) END;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.fixture_guard_legacy_child()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF TG_ARGV[0]='plan' THEN
   SELECT coalesce((SELECT workout_sync_visible FROM public.plans WHERE id=NEW.plan_id AND owner_id=NEW.owner_id),false) INTO NEW.workout_parent_visible;
 ELSE
   SELECT coalesce((SELECT workout_sync_visible FROM public.workouts WHERE id=NEW.workout_id AND user_id=NEW.user_id),false) INTO NEW.workout_parent_visible;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS fixture_guard_workout_plan ON public.plans;
CREATE TRIGGER fixture_guard_workout_plan BEFORE INSERT OR UPDATE ON public.plans FOR EACH ROW EXECUTE FUNCTION public.fixture_guard_legacy_parent('plan');
DROP TRIGGER IF EXISTS fixture_guard_workout_session ON public.workouts;
CREATE TRIGGER fixture_guard_workout_session BEFORE INSERT OR UPDATE ON public.workouts FOR EACH ROW EXECUTE FUNCTION public.fixture_guard_legacy_parent('session');
DROP TRIGGER IF EXISTS fixture_guard_workout_plan_child ON public.plan_exercises;
CREATE TRIGGER fixture_guard_workout_plan_child BEFORE INSERT OR UPDATE ON public.plan_exercises FOR EACH ROW EXECUTE FUNCTION public.fixture_guard_legacy_child('plan');
DROP TRIGGER IF EXISTS fixture_guard_workout_session_child ON public.workout_sets;
CREATE TRIGGER fixture_guard_workout_session_child BEFORE INSERT OR UPDATE ON public.workout_sets FOR EACH ROW EXECUTE FUNCTION public.fixture_guard_legacy_child('session');

-- Restrictive policies also constrain any pre-existing permissive trainer or
-- assignment policy on the legacy tables. PowerSync bypasses RLS and therefore
-- uses the separate owner-filtered stream fixture as well.
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS fixture_workout_plan_owner ON public.plans;
CREATE POLICY fixture_workout_plan_owner ON public.plans AS RESTRICTIVE FOR SELECT TO authenticated USING (owner_id=auth.uid() AND workout_sync_visible);
DROP POLICY IF EXISTS fixture_workout_plan_item_owner ON public.plan_exercises;
CREATE POLICY fixture_workout_plan_item_owner ON public.plan_exercises AS RESTRICTIVE FOR SELECT TO authenticated USING (owner_id=auth.uid() AND workout_parent_visible);
DROP POLICY IF EXISTS fixture_workout_session_owner ON public.workouts;
CREATE POLICY fixture_workout_session_owner ON public.workouts AS RESTRICTIVE FOR SELECT TO authenticated USING (user_id=auth.uid() AND workout_sync_visible);
DROP POLICY IF EXISTS fixture_workout_set_owner ON public.workout_sets;
CREATE POLICY fixture_workout_set_owner ON public.workout_sets AS RESTRICTIVE FOR SELECT TO authenticated USING (user_id=auth.uid() AND workout_parent_visible);

-- Narrow legacy-set operation: never send a mixed parent, private exercise ID,
-- name, template link, or unrelated set fields. The server independently checks
-- ownership and shared provenance immediately before the write.
CREATE OR REPLACE FUNCTION public.fixture_apply_legacy_shared_set(p_set uuid,p_delete boolean,p_changes jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE owner uuid:=auth.uid(); existing public.workout_sets%ROWTYPE; next_reps integer; next_weight numeric; next_completed timestamptz;
BEGIN
 IF owner IS NULL OR p_set IS NULL OR p_delete IS NULL THEN RAISE EXCEPTION 'Legacy set unavailable'; END IF;
 SELECT s.* INTO existing FROM public.workout_sets s JOIN public.exercises e ON e.id=s.exercise_id AND e.owner_id IS NULL AND e.kind='weight_reps'
 WHERE s.id=p_set AND s.user_id=owner FOR UPDATE OF s;
 IF NOT FOUND THEN RAISE EXCEPTION 'Legacy set unavailable'; END IF;
 IF p_delete THEN
   IF p_changes IS NOT NULL THEN RAISE EXCEPTION 'Invalid legacy set change'; END IF;
   DELETE FROM public.workout_sets WHERE id=p_set AND user_id=owner;
   RETURN true;
 END IF;
 IF p_changes IS NULL OR NOT public.fixture_public_keys(p_changes,ARRAY['reps','weight_kg','completed_at']) OR p_changes='{}'::jsonb THEN RAISE EXCEPTION 'Invalid legacy set change'; END IF;
 IF (p_changes ? 'reps' AND jsonb_typeof(p_changes->'reps') IS DISTINCT FROM 'number') OR
    (p_changes ? 'weight_kg' AND jsonb_typeof(p_changes->'weight_kg') IS DISTINCT FROM 'number') OR
    (p_changes ? 'completed_at' AND jsonb_typeof(p_changes->'completed_at') IS DISTINCT FROM 'string') THEN RAISE EXCEPTION 'Invalid legacy set change'; END IF;
 next_reps:=CASE WHEN p_changes ? 'reps' THEN (p_changes->>'reps')::integer ELSE existing.reps END;
 next_weight:=CASE WHEN p_changes ? 'weight_kg' THEN (p_changes->>'weight_kg')::numeric ELSE existing.weight_kg END;
 next_completed:=CASE WHEN p_changes ? 'completed_at' THEN (p_changes->>'completed_at')::timestamptz ELSE existing.completed_at END;
 IF next_reps IS NULL OR next_reps NOT BETWEEN 1 AND 1000 OR next_weight IS NULL OR next_weight NOT BETWEEN 0 AND 1000 OR next_completed IS NULL THEN RAISE EXCEPTION 'Invalid legacy set change'; END IF;
 UPDATE public.workout_sets SET reps=next_reps,weight_kg=next_weight,completed_at=next_completed WHERE id=p_set AND user_id=owner;
 RETURN true;
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range OR datetime_field_overflow THEN RAISE EXCEPTION 'Invalid legacy set change';
END $$;
REVOKE ALL ON FUNCTION public.fixture_apply_legacy_shared_set(uuid,boolean,jsonb) FROM PUBLIC,anon,authenticated;

-- A mixed-parent set travels alone and only after an optimistic comparison;
-- uncertain sends share the cancel-or-receipt protocol used by other writes.
CREATE OR REPLACE FUNCTION public.fixture_apply_mixed_shared_set(p_operation uuid,p_set uuid,p_expected jsonb,p_changes jsonb,p_delete boolean)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE owner uuid:=auth.uid(); prior public.workout_projection_receipt_fixture%ROWTYPE; existing public.workout_sets%ROWTYPE; body jsonb; action text; evidence uuid[]; actual uuid[]; sync_id uuid; sync_revision bigint;
BEGIN
 IF owner IS NULL OR p_operation IS NULL OR p_set IS NULL OR p_delete IS NULL OR NOT public.fixture_public_keys(p_expected,ARRAY['reps','weightKg','completedAt']) OR NOT (p_expected ?& ARRAY['reps','weightKg','completedAt']) OR jsonb_typeof(p_expected->'reps') IS DISTINCT FROM 'number' OR jsonb_typeof(p_expected->'weightKg') IS DISTINCT FROM 'number' OR jsonb_typeof(p_expected->'completedAt') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Legacy set unavailable'; END IF;
 IF p_delete THEN IF p_changes IS NOT NULL THEN RAISE EXCEPTION 'Invalid legacy set change'; END IF;
 ELSE
   IF NOT public.fixture_public_keys(p_changes,ARRAY['reps','weightKg','completedAt']) OR NOT (p_changes ?& ARRAY['reps','weightKg','completedAt']) OR jsonb_typeof(p_changes->'reps') IS DISTINCT FROM 'number' OR jsonb_typeof(p_changes->'weightKg') IS DISTINCT FROM 'number' OR jsonb_typeof(p_changes->'completedAt') IS DISTINCT FROM 'string' OR (p_changes->>'reps')::integer NOT BETWEEN 1 AND 1000 OR (p_changes->>'weightKg')::numeric NOT BETWEEN 0 AND 1000 THEN RAISE EXCEPTION 'Invalid legacy set change'; END IF;
 END IF;
 action:=CASE WHEN p_delete THEN 'legacy-set-delete' ELSE 'legacy-set-patch' END;
 body:=jsonb_build_object('expected',p_expected,'changes',p_changes,'delete',p_delete);
 PERFORM pg_advisory_xact_lock(hashtextextended(owner::text||':'||p_operation::text,1));
 PERFORM pg_advisory_xact_lock(hashtextextended(p_set::text,0));
 SELECT * INTO prior FROM public.workout_projection_receipt_fixture WHERE owner_id=owner AND operation_id=p_operation;
 IF FOUND THEN
   IF prior.entity_id<>p_set OR prior.kind<>'legacy-set' OR prior.action<>action OR (prior.payload-'syncId'-'syncRevision') IS DISTINCT FROM body THEN RAISE EXCEPTION 'Operation conflict'; END IF;
   RETURN prior.revision;
 END IF;
 SELECT s.* INTO existing FROM public.workout_sets s JOIN public.exercises e ON e.id=s.exercise_id AND e.owner_id IS NULL AND e.kind='weight_reps' WHERE s.id=p_set AND s.user_id=owner FOR UPDATE OF s;
 IF NOT FOUND OR existing.is_warmup OR existing.reps IS DISTINCT FROM (p_expected->>'reps')::integer OR existing.weight_kg IS DISTINCT FROM (p_expected->>'weightKg')::numeric OR existing.completed_at IS DISTINCT FROM (p_expected->>'completedAt')::timestamptz THEN RAISE EXCEPTION 'Legacy set conflict'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.workout_legacy_mixed_map_fixture m JOIN public.workout_projection_fixture p ON p.id=m.sync_id AND p.owner_id=owner AND p.kind='detached' AND NOT p.withdrawn WHERE m.set_id=p_set AND m.owner_id=owner AND m.workout_id=existing.workout_id) THEN RAISE EXCEPTION 'Legacy set conflict'; END IF;
 IF p_delete THEN
   SELECT child_ids INTO evidence FROM public.workout_legacy_evidence_fixture WHERE kind='session' AND parent_id=existing.workout_id AND owner_id=owner;
   SELECT array_agg(id ORDER BY id) INTO actual FROM public.workout_sets WHERE workout_id=existing.workout_id AND user_id=owner;
   DELETE FROM public.workout_sets WHERE id=p_set AND user_id=owner;
   IF evidence IS NOT NULL AND actual=(SELECT array_agg(id ORDER BY id) FROM unnest(evidence) id) THEN
     evidence:=array_remove(evidence,p_set);
     IF cardinality(evidence)>0 THEN UPDATE public.workout_legacy_evidence_fixture SET child_ids=evidence WHERE kind='session' AND parent_id=existing.workout_id AND owner_id=owner;
     ELSE DELETE FROM public.workout_legacy_evidence_fixture WHERE kind='session' AND parent_id=existing.workout_id AND owner_id=owner; END IF;
   END IF;
 ELSE UPDATE public.workout_sets SET reps=(p_changes->>'reps')::integer,weight_kg=(p_changes->>'weightKg')::numeric,completed_at=(p_changes->>'completedAt')::timestamptz WHERE id=p_set AND user_id=owner;
 END IF;
 SELECT m.sync_id,p.revision INTO sync_id,sync_revision FROM public.workout_legacy_mixed_map_fixture m JOIN public.workout_projection_fixture p ON p.id=m.sync_id AND p.owner_id=owner WHERE m.set_id=p_set AND m.owner_id=owner;
 IF sync_id IS NULL OR sync_revision IS NULL THEN RAISE EXCEPTION 'Legacy set conflict'; END IF;
 INSERT INTO public.workout_projection_receipt_fixture VALUES(owner,p_operation,p_set,0,1,'legacy-set',action,body||jsonb_build_object('syncId',sync_id,'syncRevision',sync_revision));
 RETURN 1;
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range OR datetime_field_overflow OR check_violation OR not_null_violation THEN RAISE EXCEPTION 'Invalid legacy set change';
END $$;
REVOKE ALL ON FUNCTION public.fixture_apply_mixed_shared_set(uuid,uuid,jsonb,jsonb,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fixture_apply_mixed_shared_set(uuid,uuid,jsonb,jsonb,boolean) TO authenticated;

-- Bump the authoritative attestation on content changes as well as membership
-- changes; visibility-only bookkeeping does not recursively bump it.
CREATE OR REPLACE FUNCTION public.fixture_legacy_content_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE old_data jsonb:=to_jsonb(OLD)-'workout_sync_visible'-'workout_parent_visible'; new_data jsonb:=to_jsonb(NEW)-'workout_sync_visible'-'workout_parent_visible'; parent uuid;
BEGIN
 IF old_data=new_data THEN RETURN NULL; END IF;
 parent:=CASE TG_ARGV[1] WHEN 'self' THEN NEW.id ELSE (new_data->>TG_ARGV[1])::uuid END;
 PERFORM public.fixture_reclassify_legacy(TG_ARGV[0],parent); RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS fixture_legacy_plan_content ON public.plans;
CREATE TRIGGER fixture_legacy_plan_content AFTER UPDATE ON public.plans FOR EACH ROW EXECUTE FUNCTION public.fixture_legacy_content_change('plan','self');
DROP TRIGGER IF EXISTS fixture_legacy_plan_item_content ON public.plan_exercises;
CREATE TRIGGER fixture_legacy_plan_item_content AFTER UPDATE ON public.plan_exercises FOR EACH ROW EXECUTE FUNCTION public.fixture_legacy_content_change('plan','plan_id');
DROP TRIGGER IF EXISTS fixture_legacy_workout_content ON public.workouts;
CREATE TRIGGER fixture_legacy_workout_content AFTER UPDATE ON public.workouts FOR EACH ROW EXECUTE FUNCTION public.fixture_legacy_content_change('session','self');
DROP TRIGGER IF EXISTS fixture_legacy_set_content ON public.workout_sets;
CREATE TRIGGER fixture_legacy_set_content AFTER UPDATE ON public.workout_sets FOR EACH ROW EXECUTE FUNCTION public.fixture_legacy_content_change('session','workout_id');
CREATE OR REPLACE FUNCTION public.fixture_legacy_parent_deleted()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN DELETE FROM public.workout_legacy_attestation_fixture WHERE id=TG_ARGV[0]||':'||OLD.id::text; IF TG_ARGV[0]='session' THEN PERFORM public.fixture_refresh_legacy_mixed(OLD.id); END IF; RETURN NULL; END $$;
DROP TRIGGER IF EXISTS fixture_legacy_plan_deleted ON public.plans;
CREATE TRIGGER fixture_legacy_plan_deleted AFTER DELETE ON public.plans FOR EACH ROW EXECUTE FUNCTION public.fixture_legacy_parent_deleted('plan');
DROP TRIGGER IF EXISTS fixture_legacy_session_deleted ON public.workouts;
CREATE TRIGGER fixture_legacy_session_deleted AFTER DELETE ON public.workouts FOR EACH ROW EXECUTE FUNCTION public.fixture_legacy_parent_deleted('session');

-- Atomic patching of a wholly attested legacy graph. Membership and identity
-- changes remain unresolved until a complete migration protocol is reviewed.
CREATE OR REPLACE FUNCTION public.fixture_apply_legacy_graph(p_operation uuid,p_parent uuid,p_expected bigint,p_kind text,p_actions jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE owner uuid:=auth.uid(); previous public.workout_projection_receipt_fixture%ROWTYPE; att public.workout_legacy_attestation_fixture%ROWTYPE; act jsonb; changes jsonb; target uuid; action text; final_revision bigint; membership_changed boolean:=false; parent_deleted boolean:=false; members uuid[];
BEGIN
 IF owner IS NULL OR p_operation IS NULL OR p_parent IS NULL OR p_expected IS NULL OR p_expected<1 OR p_kind NOT IN ('plan','session') OR jsonb_typeof(p_actions) IS DISTINCT FROM 'array' OR jsonb_array_length(p_actions) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Legacy graph unavailable'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(owner::text||':'||p_operation::text,1));
 PERFORM pg_advisory_xact_lock(hashtextextended(p_parent::text,0));
 SELECT * INTO previous FROM public.workout_projection_receipt_fixture WHERE owner_id=owner AND operation_id=p_operation;
 IF FOUND THEN
   IF previous.entity_id<>p_parent OR previous.expected_revision<>p_expected OR previous.kind<>'legacy-'||p_kind OR previous.action<>'legacy-patch' OR previous.payload IS DISTINCT FROM p_actions THEN RAISE EXCEPTION 'Operation conflict'; END IF;
   RETURN previous.revision;
 END IF;
 SELECT * INTO att FROM public.workout_legacy_attestation_fixture WHERE id=p_kind||':'||p_parent::text FOR UPDATE;
 IF NOT FOUND OR att.owner_id<>owner OR NOT att.visible OR att.revision<>p_expected OR NOT public.fixture_legacy_safe(p_kind,p_parent,owner) THEN RAISE EXCEPTION 'Legacy graph conflict'; END IF;
 FOR act IN SELECT * FROM jsonb_array_elements(p_actions) LOOP
   IF NOT public.fixture_public_keys(act,ARRAY['table','id','changes','op']) OR NOT (act ?& ARRAY['table','id','changes']) OR jsonb_typeof(act->'table') IS DISTINCT FROM 'string' OR jsonb_typeof(act->'id') IS DISTINCT FROM 'string' OR jsonb_typeof(act->'changes') IS DISTINCT FROM 'object' OR (act ? 'op' AND jsonb_typeof(act->'op') IS DISTINCT FROM 'string') THEN RAISE EXCEPTION 'Invalid legacy graph change'; END IF;
   target:=(act->>'id')::uuid; changes:=act->'changes'; action:=coalesce(act->>'op','PATCH');
   IF action NOT IN ('PATCH','PUT','DELETE') OR (action='PATCH' AND changes='{}'::jsonb) OR (action='DELETE' AND changes<>'{}'::jsonb) THEN RAISE EXCEPTION 'Invalid legacy graph change'; END IF;
   IF action='DELETE' AND target=p_parent AND ((p_kind='plan' AND act->>'table'='plans') OR (p_kind='session' AND act->>'table'='workouts')) THEN
     IF jsonb_array_length(p_actions)<>1 THEN RAISE EXCEPTION 'Invalid legacy graph change'; END IF;
     IF p_kind='plan' THEN DELETE FROM public.plans WHERE id=p_parent AND owner_id=owner; ELSE DELETE FROM public.workouts WHERE id=p_parent AND user_id=owner; END IF;
     parent_deleted:=true;
   ELSIF p_kind='plan' AND act->>'table'='plan_exercises' AND action='DELETE' AND att.child_ids ? target::text THEN
     DELETE FROM public.plan_exercises WHERE id=target AND plan_id=p_parent AND owner_id=owner; membership_changed:=true;
   ELSIF p_kind='session' AND act->>'table'='workout_sets' AND action='DELETE' AND att.child_ids ? target::text THEN
     DELETE FROM public.workout_sets WHERE id=target AND workout_id=p_parent AND user_id=owner; membership_changed:=true;
   ELSIF p_kind='plan' AND act->>'table'='plan_exercises' AND action='PUT' AND NOT (att.child_ids ? target::text) THEN
     IF NOT public.fixture_public_keys(changes,ARRAY['plan_id','exercise_id','position','target_sets','target_reps_min','target_reps_max','target_weight_kg']) OR NOT (changes ?& ARRAY['plan_id','exercise_id','position','target_sets','target_reps_min','target_reps_max','target_weight_kg']) OR jsonb_typeof(changes->'plan_id') IS DISTINCT FROM 'string' OR jsonb_typeof(changes->'exercise_id') IS DISTINCT FROM 'string' OR jsonb_typeof(changes->'position') IS DISTINCT FROM 'number' OR jsonb_typeof(changes->'target_sets') IS DISTINCT FROM 'number' OR jsonb_typeof(changes->'target_reps_min') IS DISTINCT FROM 'number' OR jsonb_typeof(changes->'target_reps_max') IS DISTINCT FROM 'number' OR jsonb_typeof(changes->'target_weight_kg') NOT IN ('number','null') OR (changes->>'plan_id')::uuid<>p_parent OR NOT public.fixture_shared_exercise(changes->>'exercise_id') OR (changes->>'position')::integer<0 OR (changes->>'target_sets')::integer NOT BETWEEN 1 AND 20 OR (changes->>'target_reps_min')::integer NOT BETWEEN 1 AND 100 OR (changes->>'target_reps_max')::integer NOT BETWEEN (changes->>'target_reps_min')::integer AND 100 OR (changes->>'target_weight_kg' IS NOT NULL AND (changes->>'target_weight_kg')::numeric NOT BETWEEN 0 AND 1000) THEN RAISE EXCEPTION 'Invalid legacy graph change'; END IF;
     INSERT INTO public.plan_exercises(id,plan_id,owner_id,exercise_id,position,target_sets,target_reps_min,target_reps_max,target_weight_kg) VALUES(target,p_parent,owner,(changes->>'exercise_id')::uuid,(changes->>'position')::integer,(changes->>'target_sets')::integer,(changes->>'target_reps_min')::integer,(changes->>'target_reps_max')::integer,(changes->>'target_weight_kg')::numeric); membership_changed:=true;
   ELSIF action='PATCH' AND p_kind='plan' AND act->>'table'='plans' AND target=p_parent THEN
     IF NOT public.fixture_public_keys(changes,ARRAY['name','weekdays']) OR (changes ? 'name' AND (jsonb_typeof(changes->'name') IS DISTINCT FROM 'string' OR char_length(btrim(changes->>'name')) NOT BETWEEN 1 AND 80)) OR (changes ? 'weekdays' AND (jsonb_typeof(changes->'weekdays') IS DISTINCT FROM 'number' OR (changes->>'weekdays')::integer NOT BETWEEN 0 AND 127)) THEN RAISE EXCEPTION 'Invalid legacy graph change'; END IF;
     UPDATE public.plans SET name=CASE WHEN changes ? 'name' THEN changes->>'name' ELSE name END,weekdays=CASE WHEN changes ? 'weekdays' THEN (changes->>'weekdays')::integer ELSE weekdays END WHERE id=p_parent AND owner_id=owner;
   ELSIF action='PATCH' AND p_kind='plan' AND act->>'table'='plan_exercises' AND att.child_ids ? target::text THEN
     IF NOT public.fixture_public_keys(changes,ARRAY['position','target_sets','target_reps_min','target_reps_max','target_weight_kg']) OR EXISTS(SELECT 1 FROM jsonb_each(changes) x WHERE jsonb_typeof(x.value) NOT IN ('number','null')) THEN RAISE EXCEPTION 'Invalid legacy graph change'; END IF;
     UPDATE public.plan_exercises SET position=CASE WHEN changes ? 'position' THEN (changes->>'position')::integer ELSE position END,target_sets=CASE WHEN changes ? 'target_sets' THEN (changes->>'target_sets')::integer ELSE target_sets END,target_reps_min=CASE WHEN changes ? 'target_reps_min' THEN (changes->>'target_reps_min')::integer ELSE target_reps_min END,target_reps_max=CASE WHEN changes ? 'target_reps_max' THEN (changes->>'target_reps_max')::integer ELSE target_reps_max END,target_weight_kg=CASE WHEN changes ? 'target_weight_kg' THEN (changes->>'target_weight_kg')::numeric ELSE target_weight_kg END WHERE id=target AND plan_id=p_parent AND owner_id=owner;
   ELSIF action='PATCH' AND p_kind='session' AND act->>'table'='workouts' AND target=p_parent THEN
     IF NOT public.fixture_public_keys(changes,ARRAY['name']) OR jsonb_typeof(changes->'name') IS DISTINCT FROM 'string' OR char_length(btrim(changes->>'name')) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'Invalid legacy graph change'; END IF;
     UPDATE public.workouts SET name=changes->>'name' WHERE id=p_parent AND user_id=owner;
   ELSIF action='PATCH' AND p_kind='session' AND act->>'table'='workout_sets' AND att.child_ids ? target::text THEN
     IF NOT public.fixture_public_keys(changes,ARRAY['reps','weight_kg','completed_at']) OR EXISTS(SELECT 1 FROM jsonb_each(changes) x WHERE CASE WHEN x.key='completed_at' THEN jsonb_typeof(x.value) NOT IN ('string','null') ELSE jsonb_typeof(x.value) NOT IN ('number','null') END) THEN RAISE EXCEPTION 'Invalid legacy graph change'; END IF;
     UPDATE public.workout_sets SET reps=CASE WHEN changes ? 'reps' THEN (changes->>'reps')::integer ELSE reps END,weight_kg=CASE WHEN changes ? 'weight_kg' THEN (changes->>'weight_kg')::numeric ELSE weight_kg END,completed_at=CASE WHEN changes ? 'completed_at' THEN (changes->>'completed_at')::timestamptz ELSE completed_at END WHERE id=target AND workout_id=p_parent AND user_id=owner;
   ELSE RAISE EXCEPTION 'Invalid legacy graph change'; END IF;
   IF NOT FOUND THEN RAISE EXCEPTION 'Legacy graph conflict'; END IF;
 END LOOP;
 IF parent_deleted THEN final_revision:=p_expected+1;
 ELSE
   IF membership_changed THEN
     IF p_kind='plan' THEN SELECT array_agg(id ORDER BY id) INTO members FROM public.plan_exercises WHERE plan_id=p_parent AND owner_id=owner;
     ELSE SELECT array_agg(id ORDER BY id) INTO members FROM public.workout_sets WHERE workout_id=p_parent AND user_id=owner; END IF;
     IF members IS NULL OR cardinality(members)=0 THEN
       IF p_kind<>'session' THEN RAISE EXCEPTION 'Legacy graph conflict'; END IF;
       -- Only this verified, owner-authorized transition can establish an
       -- ordinary empty session; unknown empty legacy rows stay hidden.
       UPDATE public.workout_legacy_evidence_fixture SET child_ids='{}'::uuid[],ordinary_empty=true WHERE kind=p_kind AND parent_id=p_parent AND owner_id=owner;
     ELSE UPDATE public.workout_legacy_evidence_fixture SET child_ids=members,ordinary_empty=false WHERE kind=p_kind AND parent_id=p_parent AND owner_id=owner;
     END IF;
   END IF;
   IF NOT public.fixture_legacy_safe(p_kind,p_parent,owner) THEN RAISE EXCEPTION 'Legacy graph conflict'; END IF;
   SELECT revision INTO final_revision FROM public.workout_legacy_attestation_fixture WHERE id=p_kind||':'||p_parent::text AND owner_id=owner AND visible;
   IF final_revision IS NULL THEN RAISE EXCEPTION 'Legacy graph conflict'; END IF;
   IF final_revision<=p_expected THEN
     UPDATE public.workout_legacy_attestation_fixture SET revision=p_expected+1 WHERE id=p_kind||':'||p_parent::text;
     final_revision:=p_expected+1;
   END IF;
 END IF;
 INSERT INTO public.workout_projection_receipt_fixture VALUES(owner,p_operation,p_parent,p_expected,final_revision,'legacy-'||p_kind,'legacy-patch',p_actions);
 RETURN final_revision;
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range OR datetime_field_overflow OR check_violation OR not_null_violation THEN RAISE EXCEPTION 'Invalid legacy graph change';
END $$;
REVOKE ALL ON FUNCTION public.fixture_apply_legacy_graph(uuid,uuid,bigint,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fixture_apply_legacy_graph(uuid,uuid,bigint,text,jsonb) TO authenticated;

-- Withdraw only a previously attested public legacy parent. This takes no
-- private content; shared session actuals become detached owner-only records.
CREATE OR REPLACE FUNCTION public.fixture_withdraw_legacy_graph(p_operation uuid,p_parent uuid,p_expected bigint,p_kind text)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE owner uuid:=auth.uid(); prior public.workout_projection_receipt_fixture%ROWTYPE; att public.workout_legacy_attestation_fixture%ROWTYPE; final_revision bigint;
BEGIN
 IF owner IS NULL OR p_operation IS NULL OR p_parent IS NULL OR p_expected IS NULL OR p_expected<1 OR p_kind NOT IN ('plan','session') THEN RAISE EXCEPTION 'Legacy graph unavailable'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(owner::text||':'||p_operation::text,1));
 PERFORM pg_advisory_xact_lock(hashtextextended(p_parent::text,0));
 SELECT * INTO prior FROM public.workout_projection_receipt_fixture WHERE owner_id=owner AND operation_id=p_operation;
 IF FOUND THEN
   IF prior.entity_id<>p_parent OR prior.expected_revision<>p_expected OR prior.kind<>'legacy-'||p_kind OR prior.action<>'legacy-withdraw' THEN RAISE EXCEPTION 'Operation conflict'; END IF;
   RETURN prior.revision;
 END IF;
 SELECT * INTO att FROM public.workout_legacy_attestation_fixture WHERE id=p_kind||':'||p_parent::text FOR UPDATE;
 IF NOT FOUND OR att.owner_id<>owner OR NOT att.visible OR att.revision<>p_expected OR NOT public.fixture_legacy_safe(p_kind,p_parent,owner) THEN RAISE EXCEPTION 'Legacy graph conflict'; END IF;
 UPDATE public.workout_legacy_evidence_fixture SET parent_safe=false,force_detached=(p_kind='session') WHERE kind=p_kind AND parent_id=p_parent AND owner_id=owner;
 SELECT revision INTO final_revision FROM public.workout_legacy_attestation_fixture WHERE id=p_kind||':'||p_parent::text AND owner_id=owner AND NOT visible;
 IF final_revision IS NULL OR final_revision<=p_expected THEN RAISE EXCEPTION 'Legacy graph conflict'; END IF;
 INSERT INTO public.workout_projection_receipt_fixture VALUES(owner,p_operation,p_parent,p_expected,final_revision,'legacy-'||p_kind,'legacy-withdraw','{"withdraw":true}'::jsonb);
 RETURN final_revision;
END $$;
REVOKE ALL ON FUNCTION public.fixture_withdraw_legacy_graph(uuid,uuid,bigint,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fixture_withdraw_legacy_graph(uuid,uuid,bigint,text) TO authenticated;
