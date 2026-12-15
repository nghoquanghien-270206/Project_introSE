-- ============================================================================
-- Migration #18: Shared In-App Notification Bell Schema & Atomic Read RPC
-- Forward-only additive migration (never edits Migrations #1..#17).
-- ============================================================================

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  target_area text not null default 'account'
    check (target_area in ('learner', 'tutor', 'admin', 'account')),
  source_event_type text not null,
  source_event_id uuid not null,
  template_key text not null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  body text not null check (char_length(btrim(body)) between 1 and 600),
  action_href text not null default '/' check (left(action_href, 1) = '/'),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint user_notifications_dedup_unique
    unique (source_event_type, source_event_id, recipient_id, template_key)
);

create index if not exists user_notifications_recipient_created_idx
  on public.user_notifications (recipient_id, created_at desc);

create index if not exists user_notifications_recipient_unread_idx
  on public.user_notifications (recipient_id)
  where read_at is null;

-- ============================================================================
-- Row-Level Security & Least-Privilege Grants (X2 Fail-Closed)
-- ============================================================================
alter table public.user_notifications enable row level security;

revoke all on public.user_notifications from public, anon, authenticated;
grant select on public.user_notifications to authenticated;
grant all on public.user_notifications to service_role;

drop policy if exists user_notifications_owner_select on public.user_notifications;
create policy user_notifications_owner_select on public.user_notifications
  for select to authenticated
  using (recipient_id = (select auth.uid()));

-- ============================================================================
-- Atomic Read-State RPC (Single Notification or Mark-All for Caller Only)
-- ============================================================================
create or replace function public.mark_user_notifications_read(
  p_notification_id uuid default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_updated integer := 0;
  v_unread integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if p_notification_id is not null then
    update public.user_notifications
       set read_at = coalesce(read_at, v_now)
     where id = p_notification_id
       and recipient_id = v_uid
       and read_at is null;
  else
    update public.user_notifications
       set read_at = v_now
     where recipient_id = v_uid
       and read_at is null;
  end if;

  get diagnostics v_updated = row_count;

  select count(*)::integer
    into v_unread
    from public.user_notifications
   where recipient_id = v_uid
     and read_at is null;

  return jsonb_build_object(
    'updated_count', v_updated,
    'unread_count', v_unread
  );
end;
$$;

revoke all on function public.mark_user_notifications_read(uuid) from public, anon;
grant execute on function public.mark_user_notifications_read(uuid) to authenticated, service_role;
