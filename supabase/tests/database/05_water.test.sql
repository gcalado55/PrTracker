-- Water: limits, goal history, and privacy from strangers, trainers and clients.
begin;
\ir 00_helpers.sql.inc
select no_plan();

select tests.create_user('aaaaaaaa-0000-0000-0000-000000000001', 'alice');
select tests.create_user('bbbbbbbb-0000-0000-0000-000000000002', 'bob');
select tests.create_user('cccccccc-0000-0000-0000-000000000003', 'coach');

-- Setup (as the database owner): coach trains alice; bob is a stranger.
update public.profiles set is_trainer = true where id = 'cccccccc-0000-0000-0000-000000000003';
insert into public.trainer_clients (trainer_id, client_id, status, accepted_at) values
  ('cccccccc-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'active', now());
insert into public.water_entries (id, user_id, drunk_at, amount_ml) values
  ('cc000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', now(), 500);
insert into public.water_goals (id, user_id, effective_on, goal_ml) values
  ('cc000000-0000-0000-0000-000000000002', 'cccccccc-0000-0000-0000-000000000003', current_date, 3000);

-- Alice: her own rows and the limits ----------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select lives_ok(
  $$ insert into public.water_entries (id, user_id, drunk_at, amount_ml) values
       ('aa000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', now(), 10),
       ('aa000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', now(), 3000) $$,
  'alice can log the smallest and largest amounts');
select throws_ok(
  $$ insert into public.water_entries (user_id, drunk_at, amount_ml) values ('aaaaaaaa-0000-0000-0000-000000000001', now(), 9.9) $$,
  '23514', null, 'an amount under 10 ml is rejected');
select throws_ok(
  $$ insert into public.water_entries (user_id, drunk_at, amount_ml) values ('aaaaaaaa-0000-0000-0000-000000000001', now(), 3000.1) $$,
  '23514', null, 'an amount over 3,000 ml is rejected');
select lives_ok(
  $$ insert into public.water_entries (id, user_id, drunk_at, amount_ml)
     values ('aa000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', now(), 250)
     on conflict (id) do update set amount_ml = excluded.amount_ml $$,
  'uploading an entry again (an upsert) works');
select is((select amount_ml from public.water_entries where id = 'aa000000-0000-0000-0000-000000000001'), 250::double precision,
  'the upsert changed the amount');
select lives_ok(
  $$ delete from public.water_entries where id = 'aa000000-0000-0000-0000-000000000002' $$, 'alice can delete an entry');

select lives_ok(
  $$ insert into public.water_goals (id, user_id, effective_on, goal_ml) values
       ('aa000000-0000-0000-0000-000000000011', 'aaaaaaaa-0000-0000-0000-000000000001', current_date, 500),
       ('aa000000-0000-0000-0000-000000000012', 'aaaaaaaa-0000-0000-0000-000000000001', current_date, 10000),
       ('aa000000-0000-0000-0000-000000000013', 'aaaaaaaa-0000-0000-0000-000000000001', current_date, null) $$,
  'several goal changes on one day, and removing the goal, are allowed');
select throws_ok(
  $$ insert into public.water_goals (user_id, effective_on, goal_ml) values ('aaaaaaaa-0000-0000-0000-000000000001', current_date, 499) $$,
  '23514', null, 'a goal under 500 ml is rejected');
select throws_ok(
  $$ insert into public.water_goals (user_id, effective_on, goal_ml) values ('aaaaaaaa-0000-0000-0000-000000000001', current_date, 10001) $$,
  '23514', null, 'a goal over 10,000 ml is rejected');
select lives_ok(
  $$ insert into public.water_goals (id, user_id, effective_on, goal_ml)
     values ('aa000000-0000-0000-0000-000000000011', 'aaaaaaaa-0000-0000-0000-000000000001', current_date, 2000)
     on conflict (id) do update set goal_ml = excluded.goal_ml $$,
  'uploading a goal again (an upsert) works');

select lives_ok(
  $$ update public.profiles set volume_unit = 'fl_oz' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'alice can choose fluid ounces');
select lives_ok(
  $$ update public.profiles set volume_unit = null where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'the volume unit can follow the weight unit again');
select throws_ok(
  $$ update public.profiles set volume_unit = 'cups' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'an unknown volume unit is rejected');

-- An active client cannot see the trainer's water ----------------------------
select is((select count(*)::int from public.profiles where id = 'cccccccc-0000-0000-0000-000000000003'), 1,
  'the link is active: alice sees her trainer''s profile');
select is((select count(*)::int from public.water_entries where user_id <> 'aaaaaaaa-0000-0000-0000-000000000001'), 0,
  'a client cannot see the trainer''s entries');
select is((select count(*)::int from public.water_goals where user_id <> 'aaaaaaaa-0000-0000-0000-000000000001'), 0,
  'a client cannot see the trainer''s goal');

-- An active trainer cannot see or change the client's water ------------------
select tests.login('cccccccc-0000-0000-0000-000000000003');
select is((select count(*)::int from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'), 1,
  'the link is active: the trainer sees alice''s profile');
select is((select count(*)::int from public.water_entries where user_id <> 'cccccccc-0000-0000-0000-000000000003'), 0,
  'a trainer cannot see a client''s entries');
select is((select count(*)::int from public.water_goals where user_id <> 'cccccccc-0000-0000-0000-000000000003'), 0,
  'a trainer cannot see a client''s goal');
select results_eq(
  $$ with u as (update public.water_entries set amount_ml = 1000 where user_id = 'aaaaaaaa-0000-0000-0000-000000000001' returning 1)
     select count(*)::int from u $$, $$ values (0) $$, 'a trainer cannot change a client''s entries');
select results_eq(
  $$ with u as (update public.water_goals set goal_ml = 1000 where user_id = 'aaaaaaaa-0000-0000-0000-000000000001' returning 1)
     select count(*)::int from u $$, $$ values (0) $$, 'a trainer cannot change a client''s goal');
select throws_ok(
  $$ insert into public.water_goals (user_id, effective_on, goal_ml) values ('aaaaaaaa-0000-0000-0000-000000000001', current_date, 2000) $$,
  '42501', null, 'a trainer cannot set a client''s goal');

-- A stranger and signed-out requests -----------------------------------------
select tests.login('bbbbbbbb-0000-0000-0000-000000000002');
select is((select count(*)::int from public.water_entries), 0, 'a stranger sees no entries');
select is((select count(*)::int from public.water_goals), 0, 'a stranger sees no goals');
select throws_ok(
  $$ insert into public.water_entries (user_id, drunk_at, amount_ml) values ('aaaaaaaa-0000-0000-0000-000000000001', now(), 250) $$,
  '42501', null, 'a stranger cannot log water for alice');
select results_eq(
  $$ with d as (delete from public.water_entries where user_id = 'aaaaaaaa-0000-0000-0000-000000000001' returning 1)
     select count(*)::int from d $$, $$ values (0) $$, 'a stranger cannot delete alice''s entries');
select tests.logout();
select throws_ok($$ select * from public.water_entries $$, '42501', null, 'signed-out requests cannot read entries');
select throws_ok($$ select * from public.water_goals $$, '42501', null, 'signed-out requests cannot read goals');

-- Deleting the account removes everything ------------------------------------
select set_config('role', 'postgres', true);
delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is((select count(*)::int from public.water_entries where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 0,
  'deleting the account deletes its entries');
select is((select count(*)::int from public.water_goals where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 0,
  'deleting the account deletes its goals');

select * from finish();
rollback;
