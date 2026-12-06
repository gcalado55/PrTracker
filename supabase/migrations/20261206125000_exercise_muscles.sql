-- Two levels for "what does this exercise train":
--   body_region  the broad group shown first (chest, back, shoulders, arms, core, legs, ...)
--   muscle       the specific muscle inside it (upper_chest, lats, rear_delts, biceps, ...),
--                or null when it trains the region as a whole (or the user doesn't say).
-- Replaces the single muscle_group column. A check keeps each muscle in its region.

alter table public.exercises
  add column body_region text,
  add column muscle text;

-- Carry over any existing rows (the old values map one to one).
update public.exercises set
  body_region = case
    when muscle_group in ('biceps', 'triceps', 'forearms') then 'arms'
    when muscle_group in ('quads', 'hamstrings', 'glutes', 'calves') then 'legs'
    else muscle_group
  end,
  muscle = case
    when muscle_group in ('biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves') then muscle_group
  end;

alter table public.exercises
  drop column muscle_group,
  alter column body_region set not null,
  add constraint exercises_body_region_check check (body_region in (
    'chest', 'back', 'shoulders', 'arms', 'core', 'legs', 'full_body', 'cardio', 'other'
  )),
  add constraint exercises_muscle_check check (
    muscle is null
    or (body_region = 'chest' and muscle in ('upper_chest', 'mid_chest', 'lower_chest'))
    or (body_region = 'back' and muscle in ('lats', 'upper_back', 'traps', 'lower_back'))
    or (body_region = 'shoulders' and muscle in ('front_delts', 'side_delts', 'rear_delts'))
    or (body_region = 'arms' and muscle in ('biceps', 'triceps', 'forearms'))
    or (body_region = 'core' and muscle in ('abs', 'obliques'))
    or (body_region = 'legs' and muscle in ('quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors'))
  );

create index exercises_region_muscle_idx on public.exercises (body_region, muscle);
