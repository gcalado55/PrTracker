-- Shared test helpers, pasted into each test by \ir. Everything here is created
-- inside the test's transaction and rolled back with it.
--
-- Test users (fixed IDs so tests read clearly):
--   alice  aaaaaaaa-0000-0000-0000-000000000001  regular user / client
--   bob    bbbbbbbb-0000-0000-0000-000000000002  regular user, a stranger to everyone
--   coach  cccccccc-0000-0000-0000-000000000003  trainer

create extension if not exists pgtap with schema extensions;

create schema tests;
grant usage on schema tests to authenticated, anon, service_role;

-- Create an auth user (the sign-up trigger creates the profile).
create function tests.create_user(uid uuid, name text) returns uuid
language plpgsql as $$
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data)
  values (uid, name || '@test.local', 'authenticated', 'authenticated',
          jsonb_build_object('full_name', initcap(name)));
  return uid;
end;
$$;

-- Act as a signed-in user, the way PostgREST does for an API request.
create function tests.login(uid uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

-- Act as a request with no signed-in user.
create function tests.logout() returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'anon', true);
end;
$$;
