-- Trainer <-> client: invites, read access while linked, sending plans.
--
-- IDs used below:
--   c1...  coach's custom exercise      c2...  coach's plan
--   b1...  bob's plan                   a2...  alice's workout
--   f1...  first invite (alice)         f2...  second invite (never accepted)
--   d1...  plan assignment (coach -> alice)
begin;
\ir 00_helpers.sql.inc
select no_plan();

select tests.create_user('aaaaaaaa-0000-0000-0000-000000000001', 'alice');
select tests.create_user('bbbbbbbb-0000-0000-0000-000000000002', 'bob');
select tests.create_user('cccccccc-0000-0000-0000-000000000003', 'coach');

-- Setup (as the database owner).
update public.profiles set is_trainer = true where id = 'cccccccc-0000-0000-0000-000000000003';
insert into public.exercises (id, owner_id, name, body_region, muscle, equipment) values
  ('e1000000-0000-0000-0000-000000000001', null, 'Test Squat', 'legs', 'quads', 'barbell'),
  ('c1000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'Coach Special', 'legs', 'glutes', 'cable');
insert into public.plans (id, owner_id, name) values
  ('c2000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'Leg Day for Alice'),
  ('b1000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'Bob Plan');
insert into public.plan_exercises (plan_id, owner_id, exercise_id, position) values
  ('c2000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000001', 0),
  ('c2000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'c1000000-0000-0000-0000-000000000001', 1);
insert into public.workouts (id, user_id, name, started_at) values
  ('a2000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'Alice Session', now());
insert into public.workout_sets (workout_id, user_id, exercise_id, position, reps, weight_kg) values
  ('a2000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 0, 5, 80);
insert into public.body_weights (user_id, measured_at, weight_kg) values
  ('aaaaaaaa-0000-0000-0000-000000000001', now(), 62);

-- Invites -------------------------------------------------------------------
select tests.login('bbbbbbbb-0000-0000-0000-000000000002');
select throws_ok(
  $$ insert into public.trainer_clients (trainer_id, invite_code) values ('bbbbbbbb-0000-0000-0000-000000000002', 'bob-invite-1') $$,
  '42501', null, 'a non-trainer cannot create an invite');

select tests.login('cccccccc-0000-0000-0000-000000000003');
select lives_ok(
  $$ insert into public.trainer_clients (id, trainer_id, invite_code) values
       ('f1000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'invite-for-alice'),
       ('f2000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'invite-unused') $$,
  'a trainer can create invites');
select throws_ok(
  $$ insert into public.trainer_clients (trainer_id, client_id, status)
     values ('cccccccc-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'active') $$,
  '42501', null, 'a trainer cannot create an active link directly');

-- Not linked yet: the coach sees nothing of alice.
select is((select count(*)::int from public.body_weights), 0, 'before linking: coach cannot see alice''s weight');
select is((select count(*)::int from public.workouts), 0, 'before linking: coach cannot see alice''s workouts');
select throws_ok(
  $$ insert into public.plan_assignments (plan_id, trainer_id, client_id)
     values ('c2000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001') $$,
  '42501', null, 'before linking: coach cannot send alice a plan');

-- Alice cannot claim an invite herself (accepting is server-side).
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select results_eq(
  $$ with u as (update public.trainer_clients
                set client_id = 'aaaaaaaa-0000-0000-0000-000000000001', status = 'active'
                where invite_code = 'invite-for-alice' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'a client cannot claim an invite through the API');

-- The accept-invite Edge Function (service role) links alice.
select set_config('role', 'service_role', true);
update public.trainer_clients
  set client_id = 'aaaaaaaa-0000-0000-0000-000000000001', status = 'active', accepted_at = now(), invite_code = null
  where id = 'f1000000-0000-0000-0000-000000000001';

-- Linked: the coach reads alice's training, read-only.
select tests.login('cccccccc-0000-0000-0000-000000000003');
select is((select count(*)::int from public.body_weights), 1, 'linked: coach sees alice''s body weight');
select is((select count(*)::int from public.workouts), 1, 'linked: coach sees alice''s workouts');
select is((select count(*)::int from public.workout_sets), 1, 'linked: coach sees alice''s sets');
select is((select display_name from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'Alice',
  'linked: coach sees alice''s profile');
select is((select count(*)::int from public.profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002'), 0,
  'coach cannot see a stranger''s profile');
select throws_ok(
  $$ insert into public.body_weights (user_id, measured_at, weight_kg)
     values ('aaaaaaaa-0000-0000-0000-000000000001', now(), 99) $$,
  '42501', null, 'linked: coach cannot write alice''s body weight');
select results_eq(
  $$ with u as (update public.workout_sets set weight_kg = 200 returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'linked: coach cannot edit alice''s sets');
select throws_ok(
  $$ update public.trainer_clients set status = 'invited', invite_code = 'reopen-1234'
     where id = 'f1000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'coach cannot change a link except to end it');

-- Sending a plan -----------------------------------------------------------
select lives_ok(
  $$ insert into public.plan_assignments (id, plan_id, trainer_id, client_id, message)
     values ('d1000000-0000-0000-0000-000000000001', 'c2000000-0000-0000-0000-000000000001',
             'cccccccc-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'Start Monday!') $$,
  'linked: coach can send alice a plan');
select throws_ok(
  $$ insert into public.plan_assignments (plan_id, trainer_id, client_id)
     values ('c2000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000002') $$,
  '42501', null, 'coach cannot send a plan to someone who is not a client');
select throws_ok(
  $$ insert into public.plan_assignments (plan_id, trainer_id, client_id)
     values ('b1000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001') $$,
  '23503', null, 'coach cannot send someone else''s plan');

-- Alice sees the sent plan, its exercises and the coach's custom exercise.
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.plan_assignments), 1, 'alice sees the plan sent to her');
select is((select count(*)::int from public.plans where id = 'c2000000-0000-0000-0000-000000000001'), 1,
  'alice can read the sent plan while it is pending');
select is((select count(*)::int from public.plan_exercises where plan_id = 'c2000000-0000-0000-0000-000000000001'), 2,
  'alice can read the sent plan''s exercises');
select is((select count(*)::int from public.exercises where id = 'c1000000-0000-0000-0000-000000000001'), 1,
  'alice can read her coach''s custom exercise');
select results_eq(
  $$ with u as (update public.plans set name = 'Mine now' where id = 'c2000000-0000-0000-0000-000000000001' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'alice cannot edit the coach''s plan');
select throws_ok(
  $$ update public.plan_assignments set message = 'edited' where id = 'd1000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'alice cannot edit the assignment message');

-- Alice copies the plan into her own plans, then accepts.
select lives_ok(
  $$ insert into public.plans (owner_id, name, source_assignment_id)
     values ('aaaaaaaa-0000-0000-0000-000000000001', 'Leg Day for Alice', 'd1000000-0000-0000-0000-000000000001') $$,
  'alice can copy a sent plan into her plans');
select lives_ok(
  $$ update public.plan_assignments set status = 'accepted' where id = 'd1000000-0000-0000-0000-000000000001' $$,
  'alice can accept the plan');
select isnt((select responded_at from public.plan_assignments where id = 'd1000000-0000-0000-0000-000000000001'), null,
  'accepting records when she responded');
select throws_ok(
  $$ update public.plan_assignments set status = 'pending' where id = 'd1000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'an answered plan cannot be reopened');
select is((select count(*)::int from public.plans where id = 'c2000000-0000-0000-0000-000000000001'), 0,
  'after accepting, the coach''s original is no longer visible (alice has her copy)');

-- Bob sees none of it, and cannot point a plan at alice's assignment.
select tests.login('bbbbbbbb-0000-0000-0000-000000000002');
select is((select count(*)::int from public.plan_assignments), 0, 'bob cannot see the assignment');
select is((select count(*)::int from public.body_weights), 0, 'bob cannot see alice''s body weight');
select is((select count(*)::int from public.trainer_clients), 0, 'bob cannot see the link');
select throws_ok(
  $$ insert into public.plans (owner_id, name, source_assignment_id)
     values ('bbbbbbbb-0000-0000-0000-000000000002', 'Stolen', 'd1000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'bob cannot copy a plan sent to alice');

-- Ending the link --------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select lives_ok(
  $$ update public.trainer_clients set status = 'ended' where id = 'f1000000-0000-0000-0000-000000000001' $$,
  'the client can end the link');

select tests.login('cccccccc-0000-0000-0000-000000000003');
select isnt((select ended_at from public.trainer_clients where id = 'f1000000-0000-0000-0000-000000000001'), null,
  'ending records when it ended');
select is((select count(*)::int from public.body_weights), 0, 'after ending: coach no longer sees alice''s weight');
select is((select count(*)::int from public.workouts), 0, 'after ending: coach no longer sees alice''s workouts');
select is((select count(*)::int from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'), 0,
  'after ending: coach no longer sees alice''s profile');
select throws_ok(
  $$ update public.trainer_clients set status = 'active' where id = 'f1000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'an ended link cannot be reopened from the app');
select throws_ok(
  $$ insert into public.plan_assignments (plan_id, trainer_id, client_id)
     values ('c2000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001') $$,
  '42501', null, 'after ending: coach cannot send alice plans');
select lives_ok(
  $$ delete from public.trainer_clients where id = 'f2000000-0000-0000-0000-000000000001' $$,
  'the trainer can cancel an unused invite');

-- Deleting an account removes everything it owns.
reset role;
delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is((select count(*)::int from public.workouts where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 0,
  'deleting an account deletes its workouts');
select is((select count(*)::int from public.body_weights where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 0,
  'deleting an account deletes its body weights');
select is((select count(*)::int from public.trainer_clients where client_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 0,
  'deleting an account deletes its trainer links');

select * from finish();
rollback;
