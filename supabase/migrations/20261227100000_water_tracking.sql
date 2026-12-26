-- Water tracking: drinks, the daily goal and the display unit.
--
-- Unlike body weight, water is private to its owner: no trainer or client
-- exception in the rules below. The goal has its own table because linked
-- trainers and clients can read whole profiles rows.

-- One row per drink. Amounts are millilitres; fluid ounces are only for display.
create table public.water_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  drunk_at timestamptz not null,
  amount_ml double precision not null check (amount_ml between 10 and 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index water_entries_user_drunk_idx on public.water_entries (user_id, drunk_at desc);

-- One row per goal change, so past days keep the goal they had. A day's goal is
-- the row with the latest effective_on up to that day, then the latest set_at.
-- effective_on is the user's local calendar date. No unique rule per day: two
-- offline phones could both set a goal, and the second upload would fail forever.
create table public.water_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  effective_on date not null,
  -- null = the goal was removed from this day on.
  goal_ml double precision check (goal_ml between 500 and 10000),
  set_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index water_goals_user_effective_idx on public.water_goals (user_id, effective_on desc, set_at desc);

-- null = follow unit_pref (kg: ml, lb: fl oz).
alter table public.profiles
  add column volume_unit text check (volume_unit in ('ml', 'fl_oz'));

create trigger set_updated_at before update on public.water_entries for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.water_goals for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Security: own rows only. (Update is needed on both: the app uploads new rows
-- as upserts.)
-- ---------------------------------------------------------------------------
revoke all on public.water_entries, public.water_goals from anon;
grant select, insert, update, delete on public.water_entries, public.water_goals to authenticated;

alter table public.water_entries enable row level security;
alter table public.water_goals enable row level security;

create policy "water_entries: read own" on public.water_entries
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "water_entries: create own" on public.water_entries
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "water_entries: update own" on public.water_entries
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "water_entries: delete own" on public.water_entries
  for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "water_goals: read own" on public.water_goals
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "water_goals: create own" on public.water_goals
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "water_goals: update own" on public.water_goals
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "water_goals: delete own" on public.water_goals
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Sync to phones (see powersync/sync-config.yaml, stream my_data).
-- ---------------------------------------------------------------------------
grant select on public.water_entries, public.water_goals to powersync_role;
alter publication powersync add table public.water_entries, public.water_goals;
