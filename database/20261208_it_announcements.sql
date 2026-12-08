-- IT announcement center. Run in Supabase SQL Editor once before deploying UI.
create table if not exists public.it_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 160),
  body text not null default '' check (length(body) <= 12000),
  media_path text,
  media_type text check (media_type in ('image', 'video')),
  action_label text not null default '' check (length(action_label) <= 60),
  action_url text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  priority text not null default 'normal' check (priority in ('normal', 'important', 'urgent')),
  target_roles text[] not null default '{}',
  requires_ack boolean not null default false,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  version integer not null default 1 check (version > 0),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint it_announcements_dates check (ends_at is null or ends_at > starts_at),
  constraint it_announcements_media check ((media_path is null and media_type is null) or (media_path is not null and media_type is not null)),
  constraint it_announcements_roles check (target_roles <@ array['user','it_support','it_manager','executive','admin','auditor','security']::text[]),
  constraint it_announcements_link check (action_url = '' or action_url = '/' or action_url ~ '^https?://' or (action_url ~ '^/[^/]' and action_url !~ '[\\[:cntrl:]]'))
);

create table if not exists public.it_announcement_receipts (
  announcement_id uuid not null references public.it_announcements(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  version integer not null,
  seen_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  primary key (announcement_id, user_id, version)
);
create index if not exists it_announcements_schedule_idx on public.it_announcements(status, starts_at, ends_at);
create index if not exists it_announcement_receipts_user_idx on public.it_announcement_receipts(user_id);
alter table public.it_announcements enable row level security;
alter table public.it_announcement_receipts enable row level security;

create or replace function public.is_it_announcement_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles p where p.id = auth.uid()
    and lower(p.role::text) in ('admin', 'it_support') and coalesce((to_jsonb(p)->>'is_active')::boolean, true));
$$;

-- History remains available after expiration; drafts, future and other-role posts stay private.
create or replace function public.can_read_it_announcement(_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_it_announcement_admin() or exists(
    select 1 from public.it_announcements a join public.profiles p on p.id = auth.uid()
    where a.id = _id and a.status = 'published' and a.starts_at <= now()
      and coalesce((to_jsonb(p)->>'is_active')::boolean, true)
      and (cardinality(a.target_roles) = 0 or lower(p.role::text) = any(a.target_roles))
  );
$$;

create or replace function public.prepare_it_announcement()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid(); new.created_at := now(); new.version := 1;
  else
    new.created_by := old.created_by; new.created_at := old.created_at;
    -- Receipt versions cannot be chosen by the client.
    if (to_jsonb(new) - array['version','created_by','created_at','updated_by','updated_at'])
      is distinct from (to_jsonb(old) - array['version','created_by','created_at','updated_by','updated_at']) then
      new.version := old.version + 1;
    else new.version := old.version; end if;
  end if;
  new.updated_by := auth.uid(); new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists prepare_it_announcement on public.it_announcements;
create trigger prepare_it_announcement before insert or update on public.it_announcements
for each row execute function public.prepare_it_announcement();

drop policy if exists it_announcements_read on public.it_announcements;
create policy it_announcements_read on public.it_announcements for select to authenticated
using (public.can_read_it_announcement(id));
drop policy if exists it_announcements_create on public.it_announcements;
create policy it_announcements_create on public.it_announcements for insert to authenticated
with check (public.is_it_announcement_admin());
drop policy if exists it_announcements_edit on public.it_announcements;
create policy it_announcements_edit on public.it_announcements for update to authenticated
using (public.is_it_announcement_admin()) with check (public.is_it_announcement_admin());
drop policy if exists it_announcement_receipts_read on public.it_announcement_receipts;
create policy it_announcement_receipts_read on public.it_announcement_receipts for select to authenticated
using (user_id = auth.uid() or public.is_it_announcement_admin());

-- Only this RPC writes receipts, enforcing user identity, current version and server timestamps.
create or replace function public.record_it_announcement(_id uuid, _version integer, _ack boolean default false)
returns public.it_announcement_receipts language plpgsql security definer set search_path = '' as $$
declare result public.it_announcement_receipts;
begin
  if auth.uid() is null or not public.can_read_it_announcement(_id) then raise exception 'Announcement unavailable' using errcode = '42501'; end if;
  perform 1 from public.it_announcements where id = _id and version = _version for share;
  if not found then raise exception 'Announcement changed. Please reload.' using errcode = '40001'; end if;
  insert into public.it_announcement_receipts (announcement_id,user_id,version,acknowledged_at)
  values (_id,auth.uid(),_version,case when _ack then now() else null end)
  on conflict (announcement_id,user_id,version) do update
    set acknowledged_at = coalesce(public.it_announcement_receipts.acknowledged_at,excluded.acknowledged_at)
  returning * into result;
  return result;
end;
$$;
revoke all on public.it_announcements, public.it_announcement_receipts from anon;
grant select, insert, update on public.it_announcements to authenticated;
grant select on public.it_announcement_receipts to authenticated;
revoke insert, update, delete on public.it_announcement_receipts from authenticated;
revoke all on function public.is_it_announcement_admin() from public;
revoke all on function public.can_read_it_announcement(uuid) from public;
revoke all on function public.record_it_announcement(uuid,integer,boolean) from public;
grant execute on function public.is_it_announcement_admin(), public.can_read_it_announcement(uuid), public.record_it_announcement(uuid,integer,boolean) to authenticated;

-- Count in PostgreSQL so the dashboard is not truncated by the API row limit.
create or replace function public.get_it_announcement_stats()
returns table(announcement_id uuid, version integer, seen_count bigint, ack_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_it_announcement_admin() then raise exception 'Announcement manager only' using errcode = '42501'; end if;
  return query select r.announcement_id,r.version,count(*),count(r.acknowledged_at)
    from public.it_announcement_receipts r group by r.announcement_id,r.version;
end;
$$;
revoke all on function public.get_it_announcement_stats() from public;
grant execute on function public.get_it_announcement_stats() to authenticated;

-- Private media. Signed URLs are issued only to readers of a linked announcement or Admin.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('it-announcements','it-announcements',false,52428800,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm'])
on conflict (id) do nothing;
drop policy if exists it_announcement_media_read on storage.objects;
create policy it_announcement_media_read on storage.objects for select to authenticated using (
  bucket_id = 'it-announcements' and (public.is_it_announcement_admin() or exists(
    select 1 from public.it_announcements a where a.media_path = name and public.can_read_it_announcement(a.id)
  ))
);
drop policy if exists it_announcement_media_upload on storage.objects;
create policy it_announcement_media_upload on storage.objects for insert to authenticated
with check (bucket_id = 'it-announcements' and public.is_it_announcement_admin());
drop policy if exists it_announcement_media_delete on storage.objects;
create policy it_announcement_media_delete on storage.objects for delete to authenticated
using (bucket_id = 'it-announcements' and public.is_it_announcement_admin());

do $$ begin
  alter publication supabase_realtime add table public.it_announcements;
exception when duplicate_object then null; end $$;
