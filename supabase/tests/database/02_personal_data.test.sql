-- Personal data: exercises, plans, workouts, sets and body weights stay private.
--
-- IDs used below:
--   e1...  global exercise "Bench Press"
--   e2...  alice's custom exercise          e3...  bob's custom exercise
--   a1...  alice's plan                     b1...  bob's plan
--   a2...  alice's workout                  b2...  bob's workout
begin;
\ir 00_helpers.sql.inc
select no_plan();

select tests.create_user('aaaaaaaa-0000-0000-0000-000000000001', 'alice');
select tests.create_user('bbbbbbbb-0000-0000-0000-000000000002', 'bob');

-- Setup (as the database owner).
insert into public.exercises (id, owner_id, name, body_region, muscle, equipment) values
  ('e1000000-0000-0000-0000-000000000001', null, 'Test Bench Press', 'chest', 'mid_chest', 'barbell'),
  ('e3000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'Bob Secret Lift', 'back', null, 'other');
insert into public.plans (id, owner_id, name) values
  ('b1000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'Bob Monday');
insert into public.plan_exercises (plan_id, owner_id, exercise_id, position) values
  ('b1000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'e3000000-0000-0000-0000-000000000001', 0);
insert into public.workouts (id, user_id, name, started_at) values
  ('b2000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'Bob Monday', now());
insert into public.workout_sets (workout_id, user_id, exercise_id, position, reps, weight_kg) values
  ('b2000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000001', 0, 5, 100);
insert into public.body_weights (user_id, measured_at, weight_kg) values
  ('bbbbbbbb-0000-0000-0000-000000000002', now(), 80);

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');

-- Exercises -----------------------------------------------------------------
select ok(exists (select 1 from public.exercises where id = 'e1000000-0000-0000-0000-000000000001'),
  'alice sees the global exercise library');
select is((select count(*)::int from public.exercises where id = 'e3000000-0000-0000-0000-000000000001'), 0,
  'alice cannot see bob''s custom exercise');

select lives_ok(
  $$ insert into public.exercises (id, owner_id, name, body_region, muscle, equipment)
     values ('e2000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'Alice Curl', 'arms', 'biceps', 'dumbbell') $$,
  'alice can create her own exercise');
select throws_ok(
  $$ insert into public.exercises (owner_id, name, body_region, equipment)
     values (null, 'Fake Global', 'chest', 'barbell') $$,
  '42501', null, 'alice cannot add to the global library');
select throws_ok(
  $$ insert into public.exercises (owner_id, name, body_region, equipment)
     values ('bbbbbbbb-0000-0000-0000-000000000002', 'Planted', 'chest', 'barbell') $$,
  '42501', null, 'alice cannot create an exercise for bob');
select results_eq(
  $$ with u as (update public.exercises set name = 'Renamed'
                where id = 'e1000000-0000-0000-0000-000000000001' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'alice cannot edit the global library');
select throws_ok(
  $$ delete from public.exercises where id = 'e2000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'exercises cannot be deleted (they are archived)');
select lives_ok(
  $$ update public.exercises set archived_at = now() where id = 'e2000000-0000-0000-0000-000000000001' $$,
  'alice can archive her own exercise');

-- Plans ---------------------------------------------------------------------
select is((select count(*)::int from public.plans), 0, 'alice cannot see bob''s plan');
select is((select count(*)::int from public.plan_exercises), 0, 'alice cannot see bob''s plan exercises');

select lives_ok(
  $$ insert into public.plans (id, owner_id, name, weekdays)
     values ('a1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'Monday Chest', 1) $$,
  'alice can create a plan');
select lives_ok(
  $$ insert into public.plan_exercises (plan_id, owner_id, exercise_id, position, target_sets, target_reps_min, target_reps_max)
     values ('a1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 0, 3, 8, 12),
            ('a1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'e2000000-0000-0000-0000-000000000001', 1, 3, 10, 10) $$,
  'alice can add global and own exercises to her plan');
select throws_ok(
  $$ insert into public.plan_exercises (plan_id, owner_id, exercise_id, position)
     values ('a1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'e3000000-0000-0000-0000-000000000001', 2) $$,
  '23503', null, 'alice cannot use bob''s exercise in her plan');
select throws_ok(
  $$ insert into public.plan_exercises (plan_id, owner_id, exercise_id, position)
     values ('b1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 1) $$,
  '23503', null, 'alice cannot add an exercise to bob''s plan (owner mismatch)');
select throws_ok(
  $$ insert into public.plan_exercises (plan_id, owner_id, exercise_id, position)
     values ('b1000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000001', 1) $$,
  '42501', null, 'alice cannot add an exercise to bob''s plan (as bob)');
select results_eq(
  $$ with u as (update public.plans set name = 'Hacked'
                where id = 'b1000000-0000-0000-0000-000000000001' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'alice cannot rename bob''s plan');
select results_eq(
  $$ with d as (delete from public.plans where id = 'b1000000-0000-0000-0000-000000000001' returning 1)
     select count(*)::int from d $$,
  $$ values (0) $$, 'alice cannot delete bob''s plan');
select throws_ok(
  $$ update public.plans set owner_id = 'bbbbbbbb-0000-0000-0000-000000000002'
     where id = 'a1000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'alice cannot give her plan to bob');
select throws_ok(
  $$ insert into public.plans (owner_id, name)
     values ('bbbbbbbb-0000-0000-0000-000000000002', 'Planted') $$,
  '42501', null, 'alice cannot create a plan for bob');

-- Workouts and sets ---------------------------------------------------------
select is((select count(*)::int from public.workouts), 0, 'alice cannot see bob''s workouts');
select is((select count(*)::int from public.workout_sets), 0, 'alice cannot see bob''s sets');

select lives_ok(
  $$ insert into public.workouts (id, user_id, plan_id, name, started_at)
     values ('a2000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001',
             'a1000000-0000-0000-0000-000000000001', 'Monday Chest', now()) $$,
  'alice can start a workout from her plan');
select throws_ok(
  $$ insert into public.workouts (user_id, plan_id, name, started_at)
     values ('aaaaaaaa-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', 'Stolen', now()) $$,
  '23503', null, 'alice cannot start a workout from bob''s plan');
select lives_ok(
  $$ insert into public.workout_sets (workout_id, user_id, exercise_id, position, reps, weight_kg, rpe, completed_at)
     values ('a2000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001',
             'e1000000-0000-0000-0000-000000000001', 0, 8, 60, 7.5, now()) $$,
  'alice can log a set');
select throws_ok(
  $$ insert into public.workout_sets (workout_id, user_id, exercise_id, position, reps)
     values ('b2000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001',
             'e1000000-0000-0000-0000-000000000001', 1, 5) $$,
  '23503', null, 'alice cannot log a set into bob''s workout');
select throws_ok(
  $$ insert into public.workout_sets (workout_id, user_id, exercise_id, position, reps)
     values ('a2000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001',
             'e3000000-0000-0000-0000-000000000001', 1, 5) $$,
  '23503', null, 'alice cannot log a set of bob''s exercise');
select throws_ok(
  $$ insert into public.workout_sets (workout_id, user_id, exercise_id, position, rpe)
     values ('a2000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001',
             'e1000000-0000-0000-0000-000000000001', 1, 7.3) $$,
  '23514', null, 'RPE must be in half steps');

-- Deleting the plan keeps the workout and only clears plan_id.
select lives_ok($$ delete from public.plans where id = 'a1000000-0000-0000-0000-000000000001' $$,
  'alice can delete her plan');
select is(
  (select plan_id from public.workouts where id = 'a2000000-0000-0000-0000-000000000001'), null,
  'deleting a plan keeps its workouts and clears plan_id');
select is((select name from public.workouts where id = 'a2000000-0000-0000-0000-000000000001'), 'Monday Chest',
  'the workout keeps the plan name');

-- Body weights --------------------------------------------------------------
select is((select count(*)::int from public.body_weights), 0, 'alice cannot see bob''s body weight');
select lives_ok(
  $$ insert into public.body_weights (user_id, measured_at, weight_kg)
     values ('aaaaaaaa-0000-0000-0000-000000000001', now(), 64.3) $$,
  'alice can log her body weight');
select throws_ok(
  $$ insert into public.body_weights (user_id, measured_at, weight_kg)
     values ('bbbbbbbb-0000-0000-0000-000000000002', now(), 70) $$,
  '42501', null, 'alice cannot log a body weight for bob');
select results_eq(
  $$ with d as (delete from public.body_weights where user_id = 'bbbbbbbb-0000-0000-0000-000000000002' returning 1)
     select count(*)::int from d $$,
  $$ values (0) $$, 'alice cannot delete bob''s body weight');
select throws_ok(
  $$ insert into public.body_weights (user_id, measured_at, weight_kg)
     values ('aaaaaaaa-0000-0000-0000-000000000001', now(), 5) $$,
  '23514', null, 'implausible body weights are rejected');

-- Bob still sees exactly his own data.
select tests.login('bbbbbbbb-0000-0000-0000-000000000002');
select is((select count(*)::int from public.body_weights), 1, 'bob sees only his own body weight');
select is((select count(*)::int from public.workouts), 1, 'bob sees only his own workout');
select is((select count(*)::int from public.exercises where owner_id is not null), 1,
  'bob sees only his own custom exercise');

select * from finish();
rollback;
