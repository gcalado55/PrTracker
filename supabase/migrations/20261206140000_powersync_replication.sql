-- PowerSync replication (Phase 1 step 4)
--
-- PowerSync streams changes out of Postgres through logical replication and
-- sends each phone only the rows its sync streams allow (powersync/sync-config.yaml).
--
-- 1. A role PowerSync connects as. It reads every synced table and bypasses
--    RLS (the sync streams do the per-user filtering instead). It can't log in
--    until a password is set per environment; never commit that password:
--      local:  scripts/powersync-local.sh sets one for the local stack
--      hosted: see docs/sync.md ("Connecting the hosted project")
-- 2. The publication PowerSync reads. It must be called "powersync".
--
-- A new table that should reach phones needs: a GRANT SELECT below, an
-- "alter publication powersync add table ...", and a sync stream.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'powersync_role') then
    create role powersync_role with replication bypassrls nologin;
  end if;
end
$$;

grant usage on schema public to powersync_role;

grant select on
  public.profiles,
  public.exercises,
  public.plans,
  public.plan_exercises,
  public.workouts,
  public.workout_sets,
  public.body_weights,
  public.trainer_clients,
  public.plan_assignments
to powersync_role;

create publication powersync for table
  public.profiles,
  public.exercises,
  public.plans,
  public.plan_exercises,
  public.workouts,
  public.workout_sets,
  public.body_weights,
  public.trainer_clients,
  public.plan_assignments;
