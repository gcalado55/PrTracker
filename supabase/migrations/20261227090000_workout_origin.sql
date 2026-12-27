-- Where a workout came from.
--  * workout:  started as a workout (from a plan, or empty).
--  * exercise: made by logging sets from an exercise's own page. The app removes
--    it when its last set is deleted; it must never do that to a real workout.
-- Security rules and sync streams already cover whole workouts rows (SELECT *).
alter table public.workouts
  add column origin text not null default 'workout' check (origin in ('workout', 'exercise'));
