-- Tibialis (the front of the shin) as a legs muscle, and three library exercises for it.
-- IDs follow the rule in 20261206130000_exercise_library.sql.
--
-- Must be on the hosted project before an app version that offers tibialis: a custom
-- exercise with it would otherwise be rejected, which holds up that phone's later uploads.

alter table public.exercises
  drop constraint exercises_muscle_check,
  add constraint exercises_muscle_check check (
    muscle is null
    or (body_region = 'chest' and muscle in ('upper_chest', 'mid_chest', 'lower_chest'))
    or (body_region = 'back' and muscle in ('lats', 'upper_back', 'traps', 'lower_back'))
    or (body_region = 'shoulders' and muscle in ('front_delts', 'side_delts', 'rear_delts'))
    or (body_region = 'arms' and muscle in ('biceps', 'triceps', 'forearms'))
    or (body_region = 'core' and muscle in ('abs', 'obliques'))
    or (body_region = 'legs' and muscle in ('quads', 'hamstrings', 'glutes', 'calves', 'tibialis', 'adductors', 'abductors'))
  );

insert into public.exercises (id, name, body_region, muscle, equipment, kind) values
  ('dcec3f48-9a3e-5845-b49a-db822f97a1b1', 'Tibialis Raise', 'legs', 'tibialis', 'bodyweight', 'bodyweight'),
  ('5b413aa6-463a-5a3b-b741-feaf07871234', 'Tib Bar Raise', 'legs', 'tibialis', 'other', 'weight_reps'),
  ('4762df04-da3b-5700-ade2-590086c38b77', 'Tibialis Raise Machine', 'legs', 'tibialis', 'machine', 'weight_reps');
