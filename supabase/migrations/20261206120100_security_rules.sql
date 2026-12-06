-- Row Level Security for every table. Summary (details in docs/database.md):
--  * Everyone signed in (anonymous users included) reads and writes only their own rows.
--  * Everyone reads the global exercise library.
--  * A trainer reads an ACTIVE client's profile, exercises, workouts, sets and
--    body weights. Read only, and only while the link is active.
--  * A client reads a plan (and its exercises) a trainer sent them while the
--    assignment is pending and the link is active.
--  * Signed-out requests (the anon role) get nothing.

-- ---------------------------------------------------------------------------
-- Grants: RLS decides rows; grants decide which statements exist at all.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;

grant select, insert, update, delete on all tables in schema public to authenticated;
-- Profiles are created by the sign-up trigger and removed with the account.
revoke insert, delete on public.profiles from authenticated;
-- Exercises are archived (archived_at), never deleted, so history stays valid.
revoke delete on public.exercises from authenticated;

-- Policies call the helpers below as the signed-in user.
grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public;

-- ---------------------------------------------------------------------------
-- Helpers. Security definer so they can read link tables without re-entering
-- RLS (no recursion), stable so Postgres can cache them per statement.
-- ---------------------------------------------------------------------------
create function private.is_trainer() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select p.is_trainer from public.profiles p where p.id = (select auth.uid())), false);
$$;

-- The signed-in user is an active trainer of `client`.
create function private.is_trainer_of(client uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.trainer_clients tc
    where tc.trainer_id = (select auth.uid()) and tc.client_id = client and tc.status = 'active'
  );
$$;

-- The signed-in user and `other` share an active link, in either direction.
create function private.is_linked_with(other uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.trainer_clients tc
    where tc.status = 'active'
      and (
        (tc.trainer_id = (select auth.uid()) and tc.client_id = other)
        or (tc.client_id = (select auth.uid()) and tc.trainer_id = other)
      )
  );
$$;

-- `plan` was sent to the signed-in user, is still pending, and the link is active.
create function private.is_assigned_to_me(plan uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.plan_assignments pa
    join public.trainer_clients tc
      on tc.trainer_id = pa.trainer_id and tc.client_id = pa.client_id and tc.status = 'active'
    where pa.plan_id = plan and pa.client_id = (select auth.uid()) and pa.status = 'pending'
  );
$$;

grant execute on function
  private.is_trainer(),
  private.is_trainer_of(uuid),
  private.is_linked_with(uuid),
  private.is_assigned_to_me(uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.exercises enable row level security;
alter table public.plans enable row level security;
alter table public.plan_exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_sets enable row level security;
alter table public.body_weights enable row level security;
alter table public.trainer_clients enable row level security;
alter table public.plan_assignments enable row level security;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create policy "profiles: read own or linked" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or private.is_linked_with(id));

create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- exercises
-- ---------------------------------------------------------------------------
create policy "exercises: read global, own or linked" on public.exercises
  for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()) or private.is_linked_with(owner_id));

create policy "exercises: create own" on public.exercises
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "exercises: update own" on public.exercises
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- plans
-- ---------------------------------------------------------------------------
create policy "plans: read own or assigned" on public.plans
  for select to authenticated
  using (owner_id = (select auth.uid()) or private.is_assigned_to_me(id));

-- A copied plan may only point at an assignment that was sent to the user.
create policy "plans: create own" on public.plans
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (
      source_assignment_id is null
      or exists (
        select 1 from public.plan_assignments pa
        where pa.id = source_assignment_id and pa.client_id = (select auth.uid())
      )
    )
  );

create policy "plans: update own" on public.plans
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and (
      source_assignment_id is null
      or exists (
        select 1 from public.plan_assignments pa
        where pa.id = source_assignment_id and pa.client_id = (select auth.uid())
      )
    )
  );

create policy "plans: delete own" on public.plans
  for delete to authenticated
  using (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- plan_exercises (the composite FK already ties owner_id to the plan's owner)
-- ---------------------------------------------------------------------------
create policy "plan_exercises: read own or assigned" on public.plan_exercises
  for select to authenticated
  using (owner_id = (select auth.uid()) or private.is_assigned_to_me(plan_id));

create policy "plan_exercises: create own" on public.plan_exercises
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "plan_exercises: update own" on public.plan_exercises
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "plan_exercises: delete own" on public.plan_exercises
  for delete to authenticated
  using (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- workouts, workout_sets, body_weights: own rows; active trainer reads.
-- ---------------------------------------------------------------------------
create policy "workouts: read own or as trainer" on public.workouts
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_trainer_of(user_id));

create policy "workouts: create own" on public.workouts
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "workouts: update own" on public.workouts
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "workouts: delete own" on public.workouts
  for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "workout_sets: read own or as trainer" on public.workout_sets
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_trainer_of(user_id));

create policy "workout_sets: create own" on public.workout_sets
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "workout_sets: update own" on public.workout_sets
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "workout_sets: delete own" on public.workout_sets
  for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "body_weights: read own or as trainer" on public.body_weights
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_trainer_of(user_id));

create policy "body_weights: create own" on public.body_weights
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "body_weights: update own" on public.body_weights
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "body_weights: delete own" on public.body_weights
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- trainer_clients
-- Through the API a trainer can create an invite and cancel it, and either side
-- can end a link. Accepting an invite happens in an Edge Function (service
-- role), so nobody can attach themselves to someone else's invite.
-- ---------------------------------------------------------------------------
create policy "trainer_clients: read own links" on public.trainer_clients
  for select to authenticated
  using (trainer_id = (select auth.uid()) or client_id = (select auth.uid()));

create policy "trainer_clients: trainer creates invite" on public.trainer_clients
  for insert to authenticated
  with check (
    trainer_id = (select auth.uid())
    and private.is_trainer()
    and status = 'invited'
    and client_id is null
    and accepted_at is null
    and ended_at is null
  );

create policy "trainer_clients: either side updates" on public.trainer_clients
  for update to authenticated
  using (trainer_id = (select auth.uid()) or client_id = (select auth.uid()))
  with check (trainer_id = (select auth.uid()) or client_id = (select auth.uid()));

create policy "trainer_clients: trainer cancels invite" on public.trainer_clients
  for delete to authenticated
  using (trainer_id = (select auth.uid()) and status = 'invited');

-- Signed-in users may only END a link; every other change is server-side.
-- (Not security definer: current_user must be the caller's role.)
create function private.guard_trainer_client_update() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if old.status = 'ended'
     or new.status <> 'ended'
     or (new.trainer_id, new.client_id, new.invite_code, new.accepted_at)
        is distinct from (old.trainer_id, old.client_id, old.invite_code, old.accepted_at)
  then
    raise exception 'a link can only be ended from the app'
      using errcode = 'insufficient_privilege';
  end if;
  new.ended_at := now();
  return new;
end;
$$;

create trigger guard_update
  before update on public.trainer_clients
  for each row execute function private.guard_trainer_client_update();

-- ---------------------------------------------------------------------------
-- plan_assignments
-- The trainer sends (only own plan, only to an active client) and can unsend
-- while pending. The client can only accept or decline.
-- ---------------------------------------------------------------------------
create policy "plan_assignments: read own" on public.plan_assignments
  for select to authenticated
  using (trainer_id = (select auth.uid()) or client_id = (select auth.uid()));

create policy "plan_assignments: trainer sends" on public.plan_assignments
  for insert to authenticated
  with check (
    trainer_id = (select auth.uid())
    and private.is_trainer_of(client_id)
    and status = 'pending'
    and responded_at is null
  );

create policy "plan_assignments: client responds" on public.plan_assignments
  for update to authenticated
  using (client_id = (select auth.uid()))
  with check (client_id = (select auth.uid()));

create policy "plan_assignments: trainer unsends pending" on public.plan_assignments
  for delete to authenticated
  using (trainer_id = (select auth.uid()) and status = 'pending');

create function private.guard_plan_assignment_update() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if old.status <> 'pending'
     or new.status not in ('accepted', 'declined')
     or (new.plan_id, new.trainer_id, new.client_id, new.message, new.sent_at)
        is distinct from (old.plan_id, old.trainer_id, old.client_id, old.message, old.sent_at)
  then
    raise exception 'a sent plan can only be accepted or declined'
      using errcode = 'insufficient_privilege';
  end if;
  new.responded_at := now();
  return new;
end;
$$;

create trigger guard_update
  before update on public.plan_assignments
  for each row execute function private.guard_plan_assignment_update();
