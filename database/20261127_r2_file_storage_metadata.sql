-- Phase 1: route all new binary uploads to Cloudflare R2.
-- This table is an index only. File bytes remain in R2; existing Supabase
-- Storage objects are intentionally left untouched for the copy/verify phase.

create table if not exists public.r2_file_objects (
  id uuid primary key default gen_random_uuid(),
  object_key text not null unique,
  scope text not null,
  record_key text not null,
  kind text not null default 'general',
  owner_user_id uuid references auth.users(id) on delete set null,
  file_name text not null,
  mime_type text,
  file_size bigint not null default 0 check (file_size >= 0),
  storage_provider text not null default 'cloudflare_r2'
    check (storage_provider = 'cloudflare_r2'),
  created_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  constraint r2_file_objects_scope_check check (
    scope in (
      'tickets',
      'chat-files',
      'note-attachments',
      'notebook-proofs',
      'pickup-equipment',
      'id-cards',
      'profile-avatars',
      'employee-photos',
      'stock-files',
      'it-assets',
      'asset-audits',
      'asset-moves',
      'it-work-records'
    )
  )
);

create index if not exists r2_file_objects_scope_record_idx
  on public.r2_file_objects (scope, record_key, created_at desc)
  where deleted_at is null;

create index if not exists r2_file_objects_owner_idx
  on public.r2_file_objects (owner_user_id, created_at desc)
  where deleted_at is null;

create or replace function public.is_r2_file_manager()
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
      and lower(p.role::text) in ('admin', 'it_support', 'it_manager')
  );
$$;

revoke all on function public.is_r2_file_manager() from public;
grant execute on function public.is_r2_file_manager() to authenticated;

alter table public.r2_file_objects enable row level security;
revoke all on table public.r2_file_objects from anon;
grant select, insert, update, delete on table public.r2_file_objects to authenticated;

drop policy if exists r2_file_objects_select_policy on public.r2_file_objects;
create policy r2_file_objects_select_policy
  on public.r2_file_objects
  for select
  to authenticated
  using (owner_user_id = auth.uid() or public.is_r2_file_manager());

drop policy if exists r2_file_objects_insert_policy on public.r2_file_objects;
create policy r2_file_objects_insert_policy
  on public.r2_file_objects
  for insert
  to authenticated
  with check (owner_user_id = auth.uid());

drop policy if exists r2_file_objects_update_policy on public.r2_file_objects;
create policy r2_file_objects_update_policy
  on public.r2_file_objects
  for update
  to authenticated
  using (owner_user_id = auth.uid() or public.is_r2_file_manager())
  with check (owner_user_id = auth.uid() or public.is_r2_file_manager());

drop policy if exists r2_file_objects_delete_policy on public.r2_file_objects;
create policy r2_file_objects_delete_policy
  on public.r2_file_objects
  for delete
  to authenticated
  using (owner_user_id = auth.uid() or public.is_r2_file_manager());

comment on table public.r2_file_objects is
  'Searchable metadata index for file bytes stored in the private Cloudflare R2 bucket.';
comment on column public.r2_file_objects.object_key is
  'Private R2 object key. Do not expose R2 credentials to the browser.';

