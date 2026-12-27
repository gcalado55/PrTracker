-- workouts.origin: where a workout came from.
begin;
\ir 00_helpers.sql.inc
select no_plan();

select tests.create_user('aaaaaaaa-0000-0000-0000-000000000001', 'alice');
select tests.create_user('bbbbbbbb-0000-0000-0000-000000000002', 'bob');

insert into public.workouts (id, user_id, name, started_at) values
  ('b2000000-0000-0000-0000-000000000005', 'bbbbbbbb-0000-0000-0000-000000000002', 'Bob Monday', now());

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');

select lives_ok(
  $$ insert into public.workouts (id, user_id, name, started_at)
     values ('a2000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', 'Monday Chest', now()) $$,
  'a workout can be saved without an origin (older app versions)');
select is((select origin from public.workouts where id = 'a2000000-0000-0000-0000-000000000005'), 'workout',
  'the origin defaults to workout');
select lives_ok(
  $$ insert into public.workouts (id, user_id, name, started_at, origin)
     values ('a2000000-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000001', 'Logged exercises', now(), 'exercise') $$,
  'a workout can come from an exercise');
select throws_ok(
  $$ insert into public.workouts (user_id, name, started_at, origin)
     values ('aaaaaaaa-0000-0000-0000-000000000001', 'Odd', now(), 'import') $$,
  '23514', null, 'other origins are rejected');
select results_eq(
  $$ with u as (update public.workouts set origin = 'exercise'
                where id = 'b2000000-0000-0000-0000-000000000005' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'alice cannot change the origin of bob''s workout');

select * from finish();
rollback;
