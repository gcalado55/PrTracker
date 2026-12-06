-- PrTracker core schema.
--
-- Conventions (see docs/database.md):
--  * IDs are UUIDs, normally generated on the device so rows can be created offline.
--  * Weights are kilograms; the app converts to pounds only for display.
--  * Measurements are double precision, not numeric: PowerSync syncs numeric as
--    text, double stays a number on the device.
--  * Child rows carry their owner's id (owner_id / user_id), so security rules and
--    sync can filter without joins. Composite foreign keys keep that copy honest.
--  * No unique constraints on user-written values (e.g. exercise names): two
--    offline phones could create the same value and the second upload would
--    fail forever.

-- Helpers that must not be reachable through the Data API live here.
create schema if not exists private;

create function private.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles: one per auth user (anonymous users included), created by trigger.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(btrim(display_name)) between 1 and 50),
  unit_pref text not null default 'kg' check (unit_pref in ('kg', 'lb')),
  is_trainer boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function private.handle_new_user() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(left(btrim(new.raw_user_meta_data ->> 'full_name'), 50), ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- exercises: owner_id null = the global library (managed by migrations/seed).
-- Users archive their own exercises instead of deleting them, so history keeps
-- pointing at a real row.
-- ---------------------------------------------------------------------------
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  muscle_group text not null check (muscle_group in (
    'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'core',
    'quads', 'hamstrings', 'glutes', 'calves', 'full_body', 'cardio', 'other'
  )),
  equipment text not null check (equipment in (
    'barbell', 'dumbbell', 'machine', 'cable', 'kettlebell', 'bodyweight', 'band', 'other'
  )),
  kind text not null default 'weight_reps' check (kind in ('weight_reps', 'bodyweight', 'time', 'distance')),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Only the global library has unique names: it is written by migrations, never offline.
create unique index exercises_global_name_key on public.exercises (lower(name)) where owner_id is null;
create index exercises_owner_id_idx on public.exercises (owner_id);

-- ---------------------------------------------------------------------------
-- plans ("Monday Chest") and their exercises.
-- weekdays is a bitmask: Monday = 1, Tuesday = 2, ... Sunday = 64 (0 = no fixed day).
-- ---------------------------------------------------------------------------
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  notes text check (char_length(notes) <= 2000),
  weekdays smallint not null default 0 check (weekdays between 0 and 127),
  -- Set when this plan is a client's copy of a plan a trainer sent.
  source_assignment_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);

create index plans_owner_id_idx on public.plans (owner_id);

create table public.plan_exercises (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null,
  owner_id uuid not null,
  exercise_id uuid not null references public.exercises (id),
  position integer not null check (position >= 0),
  target_sets smallint check (target_sets between 1 and 20),
  -- A fixed target is min = max; a range ("8-12") is min < max.
  target_reps_min smallint check (target_reps_min between 1 and 100),
  target_reps_max smallint check (target_reps_max between 1 and 100),
  target_weight_kg double precision check (target_weight_kg between 0 and 1000),
  rest_seconds integer check (rest_seconds between 0 and 3600),
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (plan_id, owner_id) references public.plans (id, owner_id) on delete cascade,
  check (target_reps_max >= target_reps_min)
);

create index plan_exercises_plan_idx on public.plan_exercises (plan_id, owner_id);
create index plan_exercises_owner_id_idx on public.plan_exercises (owner_id);
create index plan_exercises_exercise_id_idx on public.plan_exercises (exercise_id);

-- ---------------------------------------------------------------------------
-- workouts and their sets. A workout keeps the plan's name, so history still
-- reads well after the plan is renamed or deleted.
-- ---------------------------------------------------------------------------
create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  plan_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  started_at timestamptz not null,
  ended_at timestamptz,
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  -- The plan must be the user's own; deleting it only clears plan_id.
  foreign key (plan_id, user_id) references public.plans (id, owner_id) on delete set null (plan_id),
  check (ended_at is null or ended_at >= started_at)
);

create index workouts_user_started_idx on public.workouts (user_id, started_at desc);
create index workouts_plan_idx on public.workouts (plan_id, user_id);

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null,
  user_id uuid not null,
  exercise_id uuid not null references public.exercises (id),
  position integer not null check (position >= 0),
  reps smallint check (reps between 0 and 1000),
  -- For bodyweight exercises this is the added weight.
  weight_kg double precision check (weight_kg between 0 and 1000),
  duration_seconds integer check (duration_seconds between 0 and 86400),
  distance_m double precision check (distance_m between 0 and 1000000),
  -- RPE 1-10 in half steps.
  rpe double precision check (rpe between 1 and 10 and rpe * 2 = floor(rpe * 2)),
  is_warmup boolean not null default false,
  -- null = planned but not done yet.
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade
);

create index workout_sets_workout_idx on public.workout_sets (workout_id, user_id);
create index workout_sets_user_exercise_idx on public.workout_sets (user_id, exercise_id);
create index workout_sets_exercise_id_idx on public.workout_sets (exercise_id);

-- ---------------------------------------------------------------------------
-- body weight log.
-- ---------------------------------------------------------------------------
create table public.body_weights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  measured_at timestamptz not null,
  weight_kg double precision not null check (weight_kg between 20 and 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index body_weights_user_measured_idx on public.body_weights (user_id, measured_at desc);

-- ---------------------------------------------------------------------------
-- trainer <-> client links. A trainer creates an invite (client unknown); an
-- Edge Function accepts it (sets client_id, status = active). Either side can
-- end an active link.
-- ---------------------------------------------------------------------------
create table public.trainer_clients (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid references public.profiles (id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'active', 'ended')),
  invite_code text unique check (char_length(invite_code) between 8 and 64),
  accepted_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (client_id is null or client_id <> trainer_id),
  check (status = 'invited' or client_id is not null),
  check (status <> 'invited' or invite_code is not null)
);

-- At most one open link per trainer/client pair.
create unique index trainer_clients_open_pair_key on public.trainer_clients (trainer_id, client_id)
  where status in ('invited', 'active') and client_id is not null;
create index trainer_clients_client_idx on public.trainer_clients (client_id, status);

-- ---------------------------------------------------------------------------
-- plans a trainer sent to a client. The client copies an accepted plan into
-- their own plans (plans.source_assignment_id), so later trainer edits never
-- change the client's history.
-- ---------------------------------------------------------------------------
create table public.plan_assignments (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null,
  trainer_id uuid not null,
  client_id uuid not null references public.profiles (id) on delete cascade,
  message text check (char_length(message) <= 500),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  sent_at timestamptz not null default now(),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- The plan must belong to the trainer who sends it.
  foreign key (plan_id, trainer_id) references public.plans (id, owner_id) on delete cascade,
  check (client_id <> trainer_id)
);

create index plan_assignments_client_idx on public.plan_assignments (client_id, status);
create index plan_assignments_plan_idx on public.plan_assignments (plan_id, trainer_id);
create index plan_assignments_trainer_idx on public.plan_assignments (trainer_id);

alter table public.plans
  add foreign key (source_assignment_id) references public.plan_assignments (id) on delete set null;
create index plans_source_assignment_idx on public.plans (source_assignment_id);

-- ---------------------------------------------------------------------------
-- A plan or workout may only use global exercises or the owner's own ones.
-- (Security definer: the check must see exercises the caller can't read.)
-- ---------------------------------------------------------------------------
create function private.check_exercise_owner() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_owner uuid := (to_jsonb(new) ->> tg_argv[0])::uuid;
  exercise_owner uuid;
begin
  select e.owner_id into exercise_owner from public.exercises e where e.id = new.exercise_id;
  if found and exercise_owner is not null and exercise_owner <> row_owner then
    raise exception 'exercise % belongs to another user', new.exercise_id
      using errcode = 'foreign_key_violation';
  end if;
  return new;
end;
$$;

create trigger plan_exercises_check_exercise_owner
  before insert or update of exercise_id, owner_id on public.plan_exercises
  for each row execute function private.check_exercise_owner('owner_id');

create trigger workout_sets_check_exercise_owner
  before insert or update of exercise_id, user_id on public.workout_sets
  for each row execute function private.check_exercise_owner('user_id');

-- ---------------------------------------------------------------------------
-- updated_at on every table.
-- ---------------------------------------------------------------------------
create trigger set_updated_at before update on public.profiles for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.exercises for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.plans for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.plan_exercises for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.workouts for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.workout_sets for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.body_weights for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.trainer_clients for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.plan_assignments for each row execute function private.set_updated_at();
