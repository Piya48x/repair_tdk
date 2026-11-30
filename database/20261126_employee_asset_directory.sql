-- HR employee directory joined with the current IT asset registry.
-- Run after 20260729_it_asset_qr_center.sql.

begin;

create or replace function public.is_employee_asset_directory_manager()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and lower(coalesce(to_jsonb(p) ->> 'role', '')) in ('admin', 'it_support', 'it_manager')
  );
$$;

grant execute on function public.is_employee_asset_directory_manager() to authenticated;

create table if not exists public.employee_directory (
  id uuid primary key default gen_random_uuid(),
  employee_code text not null,
  full_name text not null,
  english_name text,
  department text,
  line_production text,
  work_shift text,
  position text,
  employment_type text,
  employment_status text not null default 'Active',
  start_date date,
  end_date date,
  photo_path text,
  source_file text,
  source_row integer,
  source_imported_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint employee_directory_employee_code_not_blank check (length(trim(employee_code)) > 0),
  constraint employee_directory_full_name_not_blank check (length(trim(full_name)) > 0)
);

create unique index if not exists employee_directory_code_unique_idx
  on public.employee_directory (upper(trim(employee_code)));
create index if not exists employee_directory_department_idx
  on public.employee_directory (department);
create index if not exists employee_directory_status_idx
  on public.employee_directory (employment_status);

alter table public.employee_directory enable row level security;
revoke all on table public.employee_directory from anon;
grant select, insert, update on table public.employee_directory to authenticated;

drop policy if exists employee_directory_manager_select on public.employee_directory;
create policy employee_directory_manager_select
  on public.employee_directory for select to authenticated
  using (public.is_employee_asset_directory_manager());

drop policy if exists employee_directory_manager_insert on public.employee_directory;
create policy employee_directory_manager_insert
  on public.employee_directory for insert to authenticated
  with check (public.is_employee_asset_directory_manager());

drop policy if exists employee_directory_manager_update on public.employee_directory;
create policy employee_directory_manager_update
  on public.employee_directory for update to authenticated
  using (public.is_employee_asset_directory_manager())
  with check (public.is_employee_asset_directory_manager());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'employee-directory-photos',
  'employee-directory-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists employee_directory_photos_select on storage.objects;
create policy employee_directory_photos_select
  on storage.objects for select to authenticated
  using (
    bucket_id = 'employee-directory-photos'
    and public.is_employee_asset_directory_manager()
  );

drop policy if exists employee_directory_photos_insert on storage.objects;
create policy employee_directory_photos_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'employee-directory-photos'
    and public.is_employee_asset_directory_manager()
  );

drop policy if exists employee_directory_photos_update on storage.objects;
create policy employee_directory_photos_update
  on storage.objects for update to authenticated
  using (
    bucket_id = 'employee-directory-photos'
    and public.is_employee_asset_directory_manager()
  )
  with check (
    bucket_id = 'employee-directory-photos'
    and public.is_employee_asset_directory_manager()
  );

create or replace function public.import_employee_directory(
  p_rows jsonb,
  p_source_file text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  row_json jsonb;
  normalized_code text;
  imported_count integer := 0;
  inactive_count integer := 0;
  active_codes text[] := array[]::text[];
begin
  if not public.is_employee_asset_directory_manager() then
    raise exception 'Employee directory management permission is required.' using errcode = '42501';
  end if;

  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'Employee rows are required.' using errcode = '22023';
  end if;

  for row_json in select value from jsonb_array_elements(p_rows)
  loop
    normalized_code := upper(trim(coalesce(row_json ->> 'employee_code', '')));
    if normalized_code = '' or trim(coalesce(row_json ->> 'full_name', '')) = '' then
      continue;
    end if;

    active_codes := array_append(active_codes, normalized_code);

    insert into public.employee_directory (
      employee_code,
      full_name,
      english_name,
      department,
      line_production,
      work_shift,
      position,
      employment_type,
      employment_status,
      start_date,
      end_date,
      photo_path,
      source_file,
      source_row,
      source_imported_at,
      updated_at
    ) values (
      normalized_code,
      trim(row_json ->> 'full_name'),
      nullif(trim(coalesce(row_json ->> 'english_name', '')), ''),
      nullif(trim(coalesce(row_json ->> 'department', '')), ''),
      nullif(trim(coalesce(row_json ->> 'line_production', '')), ''),
      nullif(trim(coalesce(row_json ->> 'work_shift', '')), ''),
      nullif(trim(coalesce(row_json ->> 'position', '')), ''),
      nullif(trim(coalesce(row_json ->> 'employment_type', '')), ''),
      coalesce(nullif(trim(row_json ->> 'employment_status'), ''), 'Active'),
      nullif(row_json ->> 'start_date', '')::date,
      nullif(row_json ->> 'end_date', '')::date,
      nullif(trim(coalesce(row_json ->> 'photo_path', '')), ''),
      nullif(trim(coalesce(p_source_file, row_json ->> 'source_file', '')), ''),
      nullif(row_json ->> 'source_row', '')::integer,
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
      employment_status = excluded.employment_status,
      start_date = excluded.start_date,
      end_date = excluded.end_date,
      photo_path = coalesce(excluded.photo_path, employee_directory.photo_path),
      source_file = excluded.source_file,
      source_row = excluded.source_row,
      source_imported_at = excluded.source_imported_at,
      updated_at = excluded.updated_at;

    imported_count := imported_count + 1;
  end loop;

  update public.employee_directory
  set
    employment_status = 'Inactive',
    updated_at = timezone('utc', now())
  where upper(trim(employee_code)) <> all(active_codes)
    and lower(trim(employment_status)) = 'active';
  get diagnostics inactive_count = row_count;

  return jsonb_build_object(
    'imported_count', imported_count,
    'inactive_count', inactive_count,
    'source_file', p_source_file,
    'imported_at', timezone('utc', now())
  );
end;
$$;

revoke all on function public.import_employee_directory(jsonb, text) from public;
grant execute on function public.import_employee_directory(jsonb, text) to authenticated;

commit;
