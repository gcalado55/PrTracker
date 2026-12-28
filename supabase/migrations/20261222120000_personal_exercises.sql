-- Preserve the shared library and historical references while allowing optional
-- classifications on personal exercises.
alter table public.exercises
  alter column body_region drop not null,
  alter column equipment drop not null,
  alter column kind drop not null,
  add constraint exercises_shared_classification_check check (
    owner_id is not null or (body_region is not null and equipment is not null and kind is not null)
  ),
  add constraint exercises_muscle_region_required check (muscle is null or body_region is not null),
  add column edited_at timestamptz(3),
  add column edit_id uuid,
  add constraint exercises_edit_version_pair check ((edited_at is null) = (edit_id is null));

alter table public.exercises disable trigger set_updated_at;
update public.exercises
set edited_at = date_trunc('milliseconds', updated_at),
    edit_id = '00000000-0000-0000-0000-000000000000'::uuid;
alter table public.exercises enable trigger set_updated_at;

-- Legacy direct updates must not leave their prior version in place. Audit
-- timestamps remain the responsibility of the existing set_updated_at trigger.
create function private.version_exercise_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.edited_at is null and new.edit_id is null then
      new.edited_at := date_trunc('milliseconds', clock_timestamp());
      new.edit_id := gen_random_uuid();
    end if;
  elsif (new.edited_at, new.edit_id) is not distinct from (old.edited_at, old.edit_id) then
    new.edited_at := greatest(date_trunc('milliseconds', clock_timestamp()), old.edited_at + interval '1 millisecond');
    new.edit_id := gen_random_uuid();
  end if;
  return new;
end;
$$;
create trigger version_exercise_update before insert or update on public.exercises
for each row execute function private.version_exercise_update();

create function public.save_personal_exercise(
  p_owner_id uuid, p_id uuid, p_name text, p_body_region text, p_muscle text,
  p_equipment text, p_kind text, p_archived_at timestamptz,
  p_edited_at timestamptz, p_edit_id uuid
) returns public.exercises
language plpgsql security invoker set search_path = '' as $$
declare result public.exercises;
begin
  if auth.uid() is null or p_owner_id is distinct from auth.uid()
     or p_id is null or p_edit_id is null or p_edited_at is null
     or p_edited_at is distinct from date_trunc('milliseconds', p_edited_at)
     or p_name is null or p_name <> btrim(p_name)
     or char_length(p_name) not between 1 and 80 then
    raise exception 'invalid personal exercise' using errcode = '22023';
  end if;
  insert into public.exercises as e
    (id, owner_id, name, body_region, muscle, equipment, kind, archived_at, edited_at, edit_id)
  values (p_id, auth.uid(), p_name, p_body_region, p_muscle, p_equipment, p_kind, p_archived_at, p_edited_at, p_edit_id)
  on conflict (id) do update set
    name = excluded.name, body_region = excluded.body_region, muscle = excluded.muscle,
    equipment = excluded.equipment, kind = excluded.kind, archived_at = excluded.archived_at,
    edited_at = excluded.edited_at, edit_id = excluded.edit_id
  where e.owner_id = auth.uid() and (excluded.edited_at, excluded.edit_id) > (e.edited_at, e.edit_id)
  returning e.* into result;
  if result.id is null then
    select e.* into result from public.exercises e where e.id = p_id and e.owner_id = auth.uid();
    if result.id is null then
      raise exception 'exercise is not owned by current account' using errcode = '42501';
    end if;
  end if;
  return result;
end;
$$;
revoke all on function public.save_personal_exercise(uuid, uuid, text, text, text, text, text, timestamptz, timestamptz, uuid) from public, anon;
grant execute on function public.save_personal_exercise(uuid, uuid, text, text, text, text, text, timestamptz, timestamptz, uuid) to authenticated;
