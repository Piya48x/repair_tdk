-- Run after 20261208_it_announcements.sql (and the support-access migration
-- on installations that originally allowed Admin only).
-- Retain cleanup work transactionally: Storage files must be removed through
-- the Storage API, never by deleting storage.objects rows in SQL.
begin;

create table if not exists public.it_announcement_media_cleanup (
  announcement_id uuid primary key,
  media_path text,
  created_at timestamptz not null default now()
);
alter table public.it_announcement_media_cleanup enable row level security;
revoke all on public.it_announcement_media_cleanup from anon, authenticated;
grant select, delete on public.it_announcement_media_cleanup to authenticated;

drop policy if exists it_announcement_cleanup_read on public.it_announcement_media_cleanup;
create policy it_announcement_cleanup_read on public.it_announcement_media_cleanup
for select to authenticated using (public.is_it_announcement_admin());
drop policy if exists it_announcement_cleanup_delete on public.it_announcement_media_cleanup;
create policy it_announcement_cleanup_delete on public.it_announcement_media_cleanup
for delete to authenticated using (public.is_it_announcement_admin());

create or replace function public.queue_deleted_it_announcement_media()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Keep the job even when the current media is empty: previous uploads may
  -- still exist under this announcement's UUID folder.
  insert into public.it_announcement_media_cleanup (announcement_id, media_path)
  values (old.id, old.media_path)
  on conflict (announcement_id) do nothing;
  return old;
end;
$$;
revoke all on function public.queue_deleted_it_announcement_media() from public;
drop trigger if exists queue_deleted_it_announcement_media on public.it_announcements;
create trigger queue_deleted_it_announcement_media after delete on public.it_announcements
for each row execute function public.queue_deleted_it_announcement_media();

grant delete on public.it_announcements to authenticated;
drop policy if exists it_announcements_delete on public.it_announcements;
create policy it_announcements_delete on public.it_announcements for delete to authenticated
using (public.is_it_announcement_admin());

commit;
