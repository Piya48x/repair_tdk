-- Web Push subscriptions for chat and ticket notifications.
-- Run this migration before enabling the PushNotificationButton in production.

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  expiration_time bigint,
  user_agent text,
  device_name text,
  enabled boolean not null default true,
  chat_messages boolean not null default true,
  ticket_messages boolean not null default true,
  ticket_updates boolean not null default true,
  new_tickets boolean not null default true,
  show_preview boolean not null default false,
  last_used_at timestamp with time zone not null default timezone('utc'::text, now()),
  created_at timestamp with time zone not null default timezone('utc'::text, now()),
  updated_at timestamp with time zone not null default timezone('utc'::text, now())
);

create index if not exists push_subscriptions_user_enabled_idx
  on public.push_subscriptions (user_id, enabled);

alter table public.push_subscriptions enable row level security;

drop policy if exists push_subscriptions_select_own on public.push_subscriptions;
create policy push_subscriptions_select_own
  on public.push_subscriptions
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists push_subscriptions_update_own on public.push_subscriptions;
create policy push_subscriptions_update_own
  on public.push_subscriptions
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists push_subscriptions_delete_own on public.push_subscriptions;
create policy push_subscriptions_delete_own
  on public.push_subscriptions
  for delete
  to authenticated
  using (user_id = auth.uid());

create or replace function public.register_push_subscription(
  _endpoint text,
  _p256dh text,
  _auth text,
  _expiration_time bigint default null,
  _user_agent text default null,
  _device_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  _user_id uuid := auth.uid();
  _subscription_id uuid;
begin
  if _user_id is null then
    raise exception 'Not authenticated';
  end if;

  if coalesce(length(trim(_endpoint)), 0) < 16
    or _endpoint !~ '^https://'
    or coalesce(length(trim(_p256dh)), 0) < 16
    or coalesce(length(trim(_auth)), 0) < 8 then
    raise exception 'Invalid push subscription';
  end if;

  insert into public.push_subscriptions (
    user_id,
    endpoint,
    p256dh,
    auth,
    expiration_time,
    user_agent,
    device_name,
    enabled,
    last_used_at,
    updated_at
  )
  values (
    _user_id,
    trim(_endpoint),
    trim(_p256dh),
    trim(_auth),
    _expiration_time,
    left(_user_agent, 1000),
    left(_device_name, 200),
    true,
    timezone('utc'::text, now()),
    timezone('utc'::text, now())
  )
  on conflict (endpoint)
  do update set
    user_id = excluded.user_id,
    p256dh = excluded.p256dh,
    auth = excluded.auth,
    expiration_time = excluded.expiration_time,
    user_agent = excluded.user_agent,
    device_name = excluded.device_name,
    enabled = true,
    chat_messages = true,
    ticket_messages = true,
    ticket_updates = true,
    new_tickets = true,
    show_preview = false,
    last_used_at = timezone('utc'::text, now()),
    updated_at = timezone('utc'::text, now())
  returning id into _subscription_id;

  return _subscription_id;
end;
$$;

create or replace function public.unregister_push_subscription(_endpoint text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  _deleted_count integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  delete from public.push_subscriptions
  where user_id = auth.uid()
    and endpoint = _endpoint;

  get diagnostics _deleted_count = row_count;
  return _deleted_count > 0;
end;
$$;

revoke all on function public.register_push_subscription(text, text, text, bigint, text, text) from public;
revoke all on function public.unregister_push_subscription(text) from public;
grant execute on function public.register_push_subscription(text, text, text, bigint, text, text) to authenticated;
grant execute on function public.unregister_push_subscription(text) to authenticated;

grant select, update, delete on public.push_subscriptions to authenticated;
revoke all on public.push_subscriptions from anon;

comment on table public.push_subscriptions is
  'Per-device Web Push endpoints. Endpoint and encryption keys are sensitive and visible only to their owner or service role.';
