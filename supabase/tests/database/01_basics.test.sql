-- Basics: RLS is on everywhere, signed-out requests get nothing, profiles.
begin;
\ir 00_helpers.sql.inc
select no_plan();

select tests.create_user('aaaaaaaa-0000-0000-0000-000000000001', 'alice');
select tests.create_user('bbbbbbbb-0000-0000-0000-000000000002', 'bob');

-- Every table in the API schema has RLS on.
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity $$,
  'RLS is enabled on every public table'
);

-- Every public table has at least one policy (RLS with no policy = silently empty).
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
       and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) $$,
  'every public table has policies'
);

-- The sign-up trigger creates a profile, with the name from the sign-in provider.
select is(
  (select display_name from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'Alice',
  'signing up creates a profile with the provider name'
);
select is(
  (select unit_pref from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'kg',
  'new profiles default to kg'
);

-- Signed out: no access to any table.
select tests.logout();
select throws_ok($$ select * from public.profiles $$, '42501', null, 'signed out: cannot read profiles');
select throws_ok($$ select * from public.exercises $$, '42501', null, 'signed out: cannot read exercises');
select throws_ok($$ select * from public.body_weights $$, '42501', null, 'signed out: cannot read body weights');
select throws_ok($$ select * from public.workouts $$, '42501', null, 'signed out: cannot read workouts');

-- Signed in as Alice.
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');

select is((select count(*)::int from public.profiles), 1, 'alice sees only her own profile');

select results_eq(
  $$ with u as (update public.profiles set unit_pref = 'lb'
                where id = 'aaaaaaaa-0000-0000-0000-000000000001' returning 1)
     select count(*)::int from u $$,
  $$ values (1) $$,
  'alice can update her own profile'
);

select results_eq(
  $$ with u as (update public.profiles set display_name = 'Hacked'
                where id = 'bbbbbbbb-0000-0000-0000-000000000002' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$,
  'alice cannot update bob''s profile'
);

-- Goal weight: set and cleared together, within body weight limits.
select results_eq(
  $$ with u as (update public.profiles set goal_weight_kg = 78, goal_start_kg = 84
                where id = 'aaaaaaaa-0000-0000-0000-000000000001' returning 1)
     select count(*)::int from u $$,
  $$ values (1) $$,
  'alice can set her goal weight'
);
select results_eq(
  $$ with u as (update public.profiles set goal_weight_kg = null, goal_start_kg = null
                where id = 'aaaaaaaa-0000-0000-0000-000000000001' returning 1)
     select count(*)::int from u $$,
  $$ values (1) $$,
  'alice can clear her goal weight'
);
select throws_ok(
  $$ update public.profiles set goal_weight_kg = 78
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null,
  'a goal needs its start weight too'
);
select throws_ok(
  $$ update public.profiles set goal_weight_kg = 5, goal_start_kg = 84
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null,
  'a goal must be a real body weight'
);

select throws_ok(
  $$ update public.profiles set id = 'bbbbbbbb-0000-0000-0000-000000000002'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', null,
  'alice cannot change her profile id'
);

select throws_ok(
  $$ insert into public.profiles (id) values (gen_random_uuid()) $$,
  '42501', null,
  'profiles cannot be created through the API'
);

select throws_ok(
  $$ delete from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', null,
  'profiles cannot be deleted through the API'
);

select * from finish();
rollback;
