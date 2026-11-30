-- Read-only employee and IT asset reporting access for Management Reports.
-- Run after 20261126_employee_asset_directory.sql.

begin;

create or replace function public.is_employee_asset_directory_viewer()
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
      and lower(coalesce(to_jsonb(p) ->> 'role', '')) in (
        'admin',
        'it_support',
        'it_manager',
        'executive'
      )
  );
$$;

revoke all on function public.is_employee_asset_directory_viewer() from public;
grant execute on function public.is_employee_asset_directory_viewer() to authenticated;

drop policy if exists employee_directory_manager_select on public.employee_directory;
drop policy if exists employee_directory_viewer_select on public.employee_directory;
create policy employee_directory_viewer_select
  on public.employee_directory for select to authenticated
  using (public.is_employee_asset_directory_viewer());

drop policy if exists employee_directory_photos_select on storage.objects;
drop policy if exists employee_directory_photos_viewer_select on storage.objects;
create policy employee_directory_photos_viewer_select
  on storage.objects for select to authenticated
  using (
    bucket_id = 'employee-directory-photos'
    and public.is_employee_asset_directory_viewer()
  );

notify pgrst, 'reload schema';

commit;
