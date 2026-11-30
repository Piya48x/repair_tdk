-- Canonical IT asset assignment model shared by Asset Management and Employee Directory.
-- Run after 20261126_employee_lifecycle_management.sql.

begin;

alter table public.it_assets
  add column if not exists assignment_type text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'it_assets_assignment_type_check'
      and conrelid = 'public.it_assets'::regclass
  ) then
    alter table public.it_assets
      add constraint it_assets_assignment_type_check
      check (assignment_type is null or assignment_type in ('employee', 'shared', 'location', 'stock'));
  end if;
end;
$$;

-- Backfill only records whose meaning is clear. Ambiguous legacy records remain
-- null and can be classified by IT from Asset Management later.
update public.it_assets
set assignment_type = case
  when nullif(trim(owner_employee_code), '') is not null then 'employee'
  when lower(coalesce(status, '')) in ('spare', 'available')
    and nullif(trim(owner_name), '') is null then 'stock'
  when nullif(trim(location), '') is not null
    and nullif(trim(owner_name), '') is null then 'location'
  else assignment_type
end
where assignment_type is null;

create index if not exists it_assets_assignment_type_idx
  on public.it_assets (assignment_type);

-- Keep legacy update paths (including employee lifecycle replacement) aligned
-- with the canonical assignment type.
create or replace function public.sync_it_asset_assignment_type()
returns trigger
language plpgsql
as $$
begin
  if nullif(trim(new.owner_employee_code), '') is not null then
    new.assignment_type := 'employee';
  elsif tg_op = 'UPDATE'
    and nullif(trim(old.owner_employee_code), '') is not null
    and nullif(trim(new.owner_employee_code), '') is null
    and coalesce(new.assignment_type, old.assignment_type) = 'employee' then
    new.assignment_type := 'stock';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_it_asset_assignment_type on public.it_assets;
create trigger trg_sync_it_asset_assignment_type
before insert or update of owner_employee_code, assignment_type on public.it_assets
for each row execute function public.sync_it_asset_assignment_type();

create or replace function public.set_it_asset_assignment(
  p_asset_id uuid,
  p_assignment_type text,
  p_employee_id uuid default null
)
returns public.it_assets
language plpgsql
security definer
set search_path = public
as $$
declare
  v_type text := lower(trim(coalesce(p_assignment_type, '')));
  v_employee public.employee_directory%rowtype;
  v_asset public.it_assets%rowtype;
begin
  if not public.is_employee_asset_directory_manager() then
    raise exception 'IT asset assignment permission is required.' using errcode = '42501';
  end if;

  if v_type not in ('employee', 'shared', 'location', 'stock') then
    raise exception 'Invalid assignment type.' using errcode = '22023';
  end if;

  select * into v_asset
  from public.it_assets
  where id = p_asset_id
  for update;

  if not found then
    raise exception 'Asset not found.' using errcode = 'P0002';
  end if;

  if v_type = 'employee' then
    if p_employee_id is null then
      raise exception 'Employee is required for employee assignment.' using errcode = '22023';
    end if;

    select * into v_employee
    from public.employee_directory
    where id = p_employee_id
      and lower(trim(employment_status)) = 'active';

    if not found then
      raise exception 'Active employee not found.' using errcode = 'P0002';
    end if;

    update public.it_assets
    set
      assignment_type = 'employee',
      owner_name = v_employee.full_name,
      owner_employee_code = v_employee.employee_code,
      owner_profile_id = null,
      department = coalesce(v_employee.department, department),
      location = coalesce(v_employee.work_location, location),
      status = case when status in ('available', 'spare') then 'in_use' else status end,
      updated_at = timezone('utc', now())
    where id = p_asset_id
    returning * into v_asset;
  else
    update public.it_assets
    set
      assignment_type = v_type,
      owner_name = null,
      owner_employee_code = null,
      owner_profile_id = null,
      status = case when v_type = 'stock' and status in ('in_use', 'assigned') then 'available' else status end,
      updated_at = timezone('utc', now())
    where id = p_asset_id
    returning * into v_asset;
  end if;

  return v_asset;
end;
$$;

revoke all on function public.set_it_asset_assignment(uuid, text, uuid) from public;
grant execute on function public.set_it_asset_assignment(uuid, text, uuid) to authenticated;

commit;
