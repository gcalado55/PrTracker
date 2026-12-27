-- The global exercise library: present, complete, stable ids, read-only for users.
begin;
\ir 00_helpers.sql.inc
select no_plan();

select tests.create_user('aaaaaaaa-0000-0000-0000-000000000001', 'alice');

-- Content -------------------------------------------------------------------
select cmp_ok((select count(*)::int from public.exercises where owner_id is null), '>=', 100,
  'the library has at least 100 exercises');

select is_empty(
  $$ select r from unnest(array['chest','back','shoulders','arms','core','legs','full_body','cardio']) r
     where not exists (select 1 from public.exercises e where e.owner_id is null and e.body_region = r) $$,
  'every body region has exercises');

select is_empty(
  $$ select m from unnest(array['upper_chest','mid_chest','lower_chest',
                                'lats','upper_back','traps','lower_back',
                                'front_delts','side_delts','rear_delts',
                                'biceps','triceps','forearms',
                                'abs','obliques',
                                'quads','hamstrings','glutes','calves','tibialis','adductors','abductors']) m
     where not exists (select 1 from public.exercises e where e.owner_id is null and e.muscle = m) $$,
  'every muscle has at least one exercise');

select is_empty(
  $$ select name from public.exercises
     where owner_id is null and muscle is null and body_region not in ('full_body', 'cardio') $$,
  'every library exercise outside full body and cardio names its muscle');

select throws_ok(
  $$ insert into public.exercises (name, body_region, muscle, equipment) values ('Wrong Place', 'chest', 'biceps', 'other') $$,
  '23514', null, 'a muscle must belong to its body region');

select lives_ok(
  $$ insert into public.exercises (name, body_region, equipment) values ('Test Region Only', 'back', 'other') $$,
  'an exercise may name only its region');

select is(
  (select body_region || '/' || muscle from public.exercises where owner_id is null and name = 'Incline Bench Press'),
  'chest/upper_chest', 'Incline Bench Press trains the upper chest');
select is(
  (select body_region || '/' || muscle from public.exercises where owner_id is null and name = 'Face Pull'),
  'shoulders/rear_delts', 'Face Pull trains the rear delts');
select is(
  (select body_region || '/' || muscle from public.exercises where owner_id is null and name = 'Hammer Curl'),
  'arms/biceps', 'Hammer Curl is an arms / biceps exercise');

select is(
  (select count(*)::int from public.exercises where owner_id is null and body_region = 'legs' and muscle = 'tibialis'),
  3, 'the library has three tibialis exercises');
select throws_ok(
  $$ insert into public.exercises (name, body_region, muscle, equipment) values ('Wrong Shin', 'arms', 'tibialis', 'other') $$,
  '23514', null, 'tibialis belongs to legs');

select is_empty(
  $$ select k from unnest(array['weight_reps','bodyweight','time','distance']) k
     where not exists (select 1 from public.exercises e where e.owner_id is null and e.kind = k) $$,
  'every exercise kind is used');

select is_empty(
  $$ select name from public.exercises where owner_id is null and archived_at is not null $$,
  'no library exercise starts archived');

select ok(exists (select 1 from public.exercises where owner_id is null and name = 'Bench Press'
                  and body_region = 'chest' and muscle = 'mid_chest' and equipment = 'barbell' and kind = 'weight_reps'),
  'Bench Press is a barbell chest exercise');
select ok(exists (select 1 from public.exercises where owner_id is null and name = 'Plank' and kind = 'time'),
  'Plank is timed');
select ok(exists (select 1 from public.exercises where owner_id is null and name = 'Pull-up' and kind = 'bodyweight'),
  'Pull-up is a bodyweight exercise');
select ok(exists (select 1 from public.exercises where owner_id is null and name = 'Running' and kind = 'distance'),
  'Running is tracked by distance');

-- IDs follow the documented rule, so they're identical in every environment.
select is_empty(
  $$ select name from public.exercises
     where owner_id is null and name not like 'Test %'
       and id <> extensions.uuid_generate_v5(
         '6f1c3a52-6a3e-4c55-9d1e-7b0e5c2f9a10',
         btrim(regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g'), '-')) $$,
  'every library id is uuid5(namespace, slug(name))');
select is(
  (select id from public.exercises where owner_id is null and name = 'Bench Press'),
  '0c676f6f-dbe5-54cb-9ee6-cc31b84f2682'::uuid,
  'Bench Press has its fixed id');

-- Names are unique, case-insensitively.
select throws_ok(
  $$ insert into public.exercises (name, body_region, equipment) values ('bench press', 'chest', 'barbell') $$,
  '23505', null, 'library names are unique (case-insensitive)');

-- Users ---------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');

select is((select count(*)::int from public.exercises where owner_id is null),
          (select count(*)::int from public.exercises),
  'a new user sees the whole library and nothing else');

select lives_ok(
  $$ insert into public.exercises (owner_id, name, body_region, equipment)
     values ('aaaaaaaa-0000-0000-0000-000000000001', 'Bench Press', 'chest', 'barbell') $$,
  'a user can make a custom exercise with a library name');

select * from finish();
rollback;
