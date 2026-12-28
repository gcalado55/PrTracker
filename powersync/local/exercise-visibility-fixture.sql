-- ISOLATED TEST DATABASE ONLY. This is a classifier prototype, not a hosted migration.
-- The trusted provenance table is not writable by app roles. Unknown/empty
-- workouts stay hidden until an administrator verifies an ordinary workout or
-- an owner-matching set references a verified shared definition.
ALTER TABLE public.workouts ADD COLUMN IF NOT EXISTS exercise_sync_visible boolean NOT NULL DEFAULT false;
ALTER TABLE public.workout_sets ADD COLUMN IF NOT EXISTS parent_sync_visible boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS public.exercise_ordinary_workout_provenance (
  workout_id uuid PRIMARY KEY REFERENCES public.workouts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL
);
REVOKE ALL ON public.exercise_ordinary_workout_provenance FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fixture_workout_is_visible(p_workout uuid, p_owner uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.exercise_ordinary_workout_provenance p WHERE p.workout_id = p_workout AND p.user_id = p_owner)
      OR EXISTS (SELECT 1 FROM public.workout_sets s JOIN public.exercises e ON e.id = s.exercise_id AND e.owner_id IS NULL
                 WHERE s.workout_id = p_workout AND s.user_id = p_owner);
$$;

CREATE OR REPLACE FUNCTION public.fixture_guard_workout_visibility()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  NEW.exercise_sync_visible := public.fixture_workout_is_visible(NEW.id, NEW.user_id);
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS fixture_guard_workout_visibility ON public.workouts;
CREATE TRIGGER fixture_guard_workout_visibility BEFORE INSERT OR UPDATE ON public.workouts
  FOR EACH ROW EXECUTE FUNCTION public.fixture_guard_workout_visibility();

CREATE OR REPLACE FUNCTION public.fixture_guard_set_visibility()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  SELECT coalesce((SELECT w.exercise_sync_visible FROM public.workouts w WHERE w.id = NEW.workout_id AND w.user_id = NEW.user_id), false)
    INTO NEW.parent_sync_visible;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS fixture_guard_set_visibility ON public.workout_sets;
CREATE TRIGGER fixture_guard_set_visibility BEFORE INSERT OR UPDATE ON public.workout_sets
  FOR EACH ROW EXECUTE FUNCTION public.fixture_guard_set_visibility();

CREATE OR REPLACE FUNCTION public.fixture_reclassify_workout(p_workout uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE public.workouts w SET exercise_sync_visible = public.fixture_workout_is_visible(w.id, w.user_id)
    WHERE w.id = p_workout AND w.exercise_sync_visible IS DISTINCT FROM public.fixture_workout_is_visible(w.id, w.user_id);
  UPDATE public.workout_sets s SET parent_sync_visible = (w.exercise_sync_visible AND s.user_id = w.user_id)
    FROM public.workouts w WHERE w.id = p_workout AND s.workout_id = w.id
      AND s.parent_sync_visible IS DISTINCT FROM (w.exercise_sync_visible AND s.user_id = w.user_id);
END $$;

CREATE OR REPLACE FUNCTION public.fixture_reclassify_workout_owner_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM public.fixture_reclassify_workout(NEW.id);
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS fixture_reclassify_workout_owner_change ON public.workouts;
CREATE TRIGGER fixture_reclassify_workout_owner_change AFTER UPDATE OF user_id ON public.workouts
  FOR EACH ROW EXECUTE FUNCTION public.fixture_reclassify_workout_owner_change();

CREATE OR REPLACE FUNCTION public.fixture_reclassify_set_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN PERFORM public.fixture_reclassify_workout(OLD.workout_id); END IF;
  IF TG_OP <> 'DELETE' THEN PERFORM public.fixture_reclassify_workout(NEW.workout_id); END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS fixture_reclassify_set_change ON public.workout_sets;
CREATE TRIGGER fixture_reclassify_set_change AFTER INSERT OR DELETE OR UPDATE OF workout_id, user_id, exercise_id ON public.workout_sets
  FOR EACH ROW EXECUTE FUNCTION public.fixture_reclassify_set_change();

CREATE OR REPLACE FUNCTION public.fixture_reclassify_provenance_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN PERFORM public.fixture_reclassify_workout(OLD.workout_id); END IF;
  IF TG_OP <> 'DELETE' THEN PERFORM public.fixture_reclassify_workout(NEW.workout_id); END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS fixture_reclassify_provenance_change ON public.exercise_ordinary_workout_provenance;
CREATE TRIGGER fixture_reclassify_provenance_change AFTER INSERT OR UPDATE OR DELETE ON public.exercise_ordinary_workout_provenance
  FOR EACH ROW EXECUTE FUNCTION public.fixture_reclassify_provenance_change();

CREATE OR REPLACE FUNCTION public.fixture_reclassify_definition_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE workout uuid;
BEGIN
  FOR workout IN SELECT DISTINCT s.workout_id FROM public.workout_sets s WHERE s.exercise_id = NEW.id LOOP
    PERFORM public.fixture_reclassify_workout(workout);
  END LOOP;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS fixture_reclassify_definition_change ON public.exercises;
CREATE TRIGGER fixture_reclassify_definition_change AFTER UPDATE OF owner_id ON public.exercises
  FOR EACH ROW EXECUTE FUNCTION public.fixture_reclassify_definition_change();

-- Recompute existing rows from verified evidence; never infer visibility from names.
SELECT public.fixture_reclassify_workout(id) FROM public.workouts;
