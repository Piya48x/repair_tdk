-- Employee lifecycle management for the Employee & IT Assets directory.
-- Run after 20261126_employee_asset_directory.sql.

begin;

alter table public.employee_directory
  add column if not exists work_location text;

create table if not exists public.employee_directory_events (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employee_directory(id) on delete restrict,
  event_type text not null,
  effective_date date not null default current_date,
  from_data jsonb not null default '{}'::jsonb,
  to_data jsonb not null default '{}'::jsonb,
  asset_ids uuid[] not null default array[]::uuid[],
  related_employee_id uuid references public.employee_directory(id) on delete set null,
  notes text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default timezone('utc', now()),
  constraint employee_directory_events_type_check
    check (event_type in ('new_hire', 'transfer', 'resignation', 'replacement', 'reactivation'))
);

create index if not exists employee_directory_events_employee_idx
  on public.employee_directory_events (employee_id, effective_date desc, created_at desc);

alter table public.employee_directory_events enable row level security;
revoke all on table public.employee_directory_events from anon;
grant select on table public.employee_directory_events to authenticated;

drop policy if exists employee_directory_events_manager_select on public.employee_directory_events;
create policy employee_directory_events_manager_select
  on public.employee_directory_events for select to authenticated
  using (public.is_employee_asset_directory_manager());

create or replace function public.manage_employee_lifecycle(
  p_employee_id uuid,
  p_action text,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_action text := lower(trim(coalesce(p_action, '')));
  v_employee public.employee_directory%rowtype;
  v_updated public.employee_directory%rowtype;
  v_related public.employee_directory%rowtype;
  v_asset_ids uuid[] := array[]::uuid[];
  v_effective_date date := coalesce(nullif(p_payload ->> 'effective_date', '')::date, current_date);
  v_asset_action text := lower(trim(coalesce(p_payload ->> 'asset_action', 'keep')));
  v_notes text := nullif(trim(coalesce(p_payload ->> 'notes', '')), '');
  v_asset_count integer := 0;
begin
  if not public.is_employee_asset_directory_manager() then
    raise exception 'Employee directory management permission is required.' using errcode = '42501';
  end if;

  if v_action not in ('new_hire', 'transfer', 'resignation', 'replacement', 'reactivation') then
    raise exception 'Unsupported employee lifecycle action: %', v_action using errcode = '22023';
  end if;

  if jsonb_typeof(coalesce(p_payload -> 'asset_ids', '[]'::jsonb)) = 'array' then
    select coalesce(array_agg(value::uuid), array[]::uuid[])
      into v_asset_ids
    from jsonb_array_elements_text(coalesce(p_payload -> 'asset_ids', '[]'::jsonb));
  end if;

  if v_action = 'new_hire' then
    if trim(coalesce(p_payload ->> 'employee_code', '')) = ''
      or trim(coalesce(p_payload ->> 'full_name', '')) = '' then
      raise exception 'Employee code and full name are required.' using errcode = '22023';
    end if;

    insert into public.employee_directory (
      employee_code, full_name, english_name, department, line_production,
      work_shift, position, employment_type, employment_status, work_location,
      start_date, end_date, source_file, source_imported_at, updated_at
    ) values (
      upper(trim(p_payload ->> 'employee_code')),
      trim(p_payload ->> 'full_name'),
      nullif(trim(coalesce(p_payload ->> 'english_name', '')), ''),
      nullif(trim(coalesce(p_payload ->> 'department', '')), ''),
      nullif(trim(coalesce(p_payload ->> 'line_production', '')), ''),
      nullif(trim(coalesce(p_payload ->> 'work_shift', '')), ''),
      nullif(trim(coalesce(p_payload ->> 'position', '')), ''),
      nullif(trim(coalesce(p_payload ->> 'employment_type', '')), ''),
      'Active',
      nullif(trim(coalesce(p_payload ->> 'work_location', '')), ''),
      coalesce(nullif(p_payload ->> 'start_date', '')::date, v_effective_date),
      null,
      'Manual lifecycle management',
      timezone('utc', now()),
      timezone('utc', now())
    )
    on conflict ((upper(trim(employee_code)))) do update set
      full_name = excluded.full_name,
      english_name = excluded.english_name,
      department = excluded.department,
      line_production = excluded.line_production,
      work_shift = excluded.work_shift,
      position = excluded.position,
      employment_type = excluded.employment_type,
      employment_status = 'Active',
      work_location = excluded.work_location,
      start_date = excluded.start_date,
      end_date = null,
      updated_at = timezone('utc', now())
    returning * into v_updated;

    insert into public.employee_directory_events (
      employee_id, event_type, effective_date, to_data, notes
    ) values (
      v_updated.id, 'new_hire', v_effective_date, to_jsonb(v_updated), v_notes
    );

    return jsonb_build_object('employee', to_jsonb(v_updated), 'asset_count', 0);
  end if;

  select * into v_employee
  from public.employee_directory
  where id = p_employee_id
  for update;

  if not found then
    raise exception 'Employee not found.' using errcode = 'P0002';
  end if;

  if v_action in ('transfer', 'reactivation') then
    update public.employee_directory
    set
      department = coalesce(nullif(trim(p_payload ->> 'department'), ''), department),
      line_production = coalesce(nullif(trim(p_payload ->> 'line_production'), ''), line_production),
      work_shift = coalesce(nullif(trim(p_payload ->> 'work_shift'), ''), work_shift),
      position = coalesce(nullif(trim(p_payload ->> 'position'), ''), position),
      work_location = coalesce(nullif(trim(p_payload ->> 'work_location'), ''), work_location),
      employment_status = case when v_action = 'reactivation' then 'Active' else employment_status end,
      end_date = case when v_action = 'reactivation' then null else end_date end,
      updated_at = timezone('utc', now())
    where id = v_employee.id
    returning * into v_updated;

    if coalesce((p_payload ->> 'sync_assets')::boolean, false) and cardinality(v_asset_ids) > 0 then
      update public.it_assets
      set
        department = coalesce(nullif(trim(p_payload ->> 'department'), ''), department),
        location = coalesce(nullif(trim(p_payload ->> 'work_location'), ''), location),
        updated_at = timezone('utc', now())
      where id = any(v_asset_ids)
        and (
          lower(trim(coalesce(owner_employee_code, ''))) = lower(trim(v_employee.employee_code))
          or id = any(v_asset_ids)
        );
      get diagnostics v_asset_count = row_count;
    end if;

    insert into public.employee_directory_events (
      employee_id, event_type, effective_date, from_data, to_data, asset_ids, notes
    ) values (
      v_employee.id, v_action, v_effective_date, to_jsonb(v_employee), to_jsonb(v_updated), v_asset_ids, v_notes
    );

    return jsonb_build_object('employee', to_jsonb(v_updated), 'asset_count', v_asset_count);
  end if;

  if v_action = 'resignation' then
    if v_asset_action not in ('keep', 'release') then
      raise exception 'Invalid resignation asset action.' using errcode = '22023';
    end if;

    update public.employee_directory
    set employment_status = 'Inactive', end_date = v_effective_date, updated_at = timezone('utc', now())
    where id = v_employee.id
    returning * into v_updated;

    if v_asset_action = 'release' and cardinality(v_asset_ids) > 0 then
      update public.it_assets
      set
        owner_name = null,
        owner_employee_code = null,
        owner_profile_id = null,
        status = case when status in ('in_use', 'assigned') then 'available' else status end,
        notes = nullif(trim(regexp_replace(
          coalesce(notes, ''),
          '(?i)EMP(LOYEE)?[[:space:].:#=/_-]*(NO|NUMBER|CODE)?[[:space:].:#=/_-]*[0-9]{1,8}',
          '',
          'g'
        )), ''),
        updated_at = timezone('utc', now())
      where id = any(v_asset_ids);
      get diagnostics v_asset_count = row_count;
    end if;

    insert into public.employee_directory_events (
      employee_id, event_type, effective_date, from_data, to_data, asset_ids, notes
    ) values (
      v_employee.id, 'resignation', v_effective_date, to_jsonb(v_employee),
      to_jsonb(v_updated) || jsonb_build_object('asset_action', v_asset_action), v_asset_ids, v_notes
    );

    return jsonb_build_object('employee', to_jsonb(v_updated), 'asset_count', v_asset_count);
  end if;

  -- replacement: create/reactivate the new employee, close the old employee,
  -- and explicitly move only the assets selected by the manager.
  if trim(coalesce(p_payload ->> 'employee_code', '')) = ''
    or trim(coalesce(p_payload ->> 'full_name', '')) = '' then
    raise exception 'Replacement employee code and full name are required.' using errcode = '22023';
  end if;

  insert into public.employee_directory (
    employee_code, full_name, english_name, department, line_production,
    work_shift, position, employment_type, employment_status, work_location,
    start_date, end_date, source_file, source_imported_at, updated_at
  ) values (
    upper(trim(p_payload ->> 'employee_code')),
    trim(p_payload ->> 'full_name'),
    nullif(trim(coalesce(p_payload ->> 'english_name', '')), ''),
    coalesce(nullif(trim(p_payload ->> 'department'), ''), v_employee.department),
    coalesce(nullif(trim(p_payload ->> 'line_production'), ''), v_employee.line_production),
    coalesce(nullif(trim(p_payload ->> 'work_shift'), ''), v_employee.work_shift),
    coalesce(nullif(trim(p_payload ->> 'position'), ''), v_employee.position),
    coalesce(nullif(trim(p_payload ->> 'employment_type'), ''), v_employee.employment_type),
    'Active',
    coalesce(nullif(trim(p_payload ->> 'work_location'), ''), v_employee.work_location),
    coalesce(nullif(p_payload ->> 'start_date', '')::date, v_effective_date),
    null,
    'Replacement lifecycle management',
    timezone('utc', now()),
    timezone('utc', now())
  )
  on conflict ((upper(trim(employee_code)))) do update set
    full_name = excluded.full_name,
    english_name = excluded.english_name,
    department = excluded.department,
    line_production = excluded.line_production,
    work_shift = excluded.work_shift,
    position = excluded.position,
    employment_type = excluded.employment_type,
    employment_status = 'Active',
    work_location = excluded.work_location,
    start_date = excluded.start_date,
    end_date = null,
    updated_at = timezone('utc', now())
  returning * into v_related;

  update public.employee_directory
  set employment_status = 'Inactive', end_date = v_effective_date, updated_at = timezone('utc', now())
  where id = v_employee.id
  returning * into v_updated;

  if cardinality(v_asset_ids) > 0 then
    update public.it_assets
    set
      owner_name = v_related.full_name,
      owner_employee_code = v_related.employee_code,
      owner_profile_id = null,
      department = coalesce(v_related.department, department),
      location = coalesce(v_related.work_location, location),
      status = case when status in ('available', 'spare') then 'in_use' else status end,
      updated_at = timezone('utc', now())
    where id = any(v_asset_ids);
    get diagnostics v_asset_count = row_count;
  end if;

  insert into public.employee_directory_events (
    employee_id, event_type, effective_date, from_data, to_data,
    asset_ids, related_employee_id, notes
  ) values (
    v_employee.id, 'replacement', v_effective_date, to_jsonb(v_employee),
    to_jsonb(v_updated), v_asset_ids, v_related.id, v_notes
  );

  insert into public.employee_directory_events (
    employee_id, event_type, effective_date, from_data, to_data,
    asset_ids, related_employee_id, notes
  ) values (
    v_related.id, 'new_hire', v_effective_date, '{}'::jsonb,
    to_jsonb(v_related), v_asset_ids, v_employee.id, v_notes
  );

  return jsonb_build_object(
    'employee', to_jsonb(v_updated),
    'replacement_employee', to_jsonb(v_related),
    'asset_count', v_asset_count
  );
end;
$$;

revoke all on function public.manage_employee_lifecycle(uuid, text, jsonb) from public;
grant execute on function public.manage_employee_lifecycle(uuid, text, jsonb) to authenticated;

commit;
