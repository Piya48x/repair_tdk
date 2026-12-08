-- Run after 20261208_it_announcements.sql when the announcement center already exists.
-- Keep the existing helper name so all current RLS, media policies and stats RPC
-- automatically grant the same management access to active Admin and IT Support.
create or replace function public.is_it_announcement_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from public.profiles p
    where p.id = auth.uid()
      and lower(p.role::text) in ('admin', 'it_support')
      and coalesce((to_jsonb(p)->>'is_active')::boolean, true)
  );
$$;
revoke all on function public.is_it_announcement_admin() from public;
grant execute on function public.is_it_announcement_admin() to authenticated;
