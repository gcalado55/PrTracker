-- Body weight goal (Progress → Log). Both null = no goal.
-- goal_weight_kg is the target; goal_start_kg is the weight when the goal was
-- set, so the app can show how much of the way is done. Same limits as
-- body_weights.weight_kg. Profiles already sync whole rows (powersync sync
-- streams use SELECT *) and "profiles: update own" already lets the user change
-- them, so no rule changes are needed.
alter table public.profiles
  add column goal_weight_kg double precision check (goal_weight_kg between 20 and 500),
  add column goal_start_kg double precision check (goal_start_kg between 20 and 500),
  add constraint profiles_goal_both_or_neither check ((goal_weight_kg is null) = (goal_start_kg is null));
