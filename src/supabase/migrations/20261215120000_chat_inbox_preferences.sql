-- #27, after #26. UC-20: inbox state belongs to one participant, not the class.
-- #23 still owns sending, participant checks, idempotency and cancellation.
-- An ordinal is assigned under the same conversation lock as send_class_message:
-- concurrent sends may share a transaction timestamp, or start in reverse order.
alter table public.class_messages add column message_seq bigint;
with ranked as (
  select id, row_number() over (partition by conversation_id order by created_at, id) as n
  from public.class_messages
)
update public.class_messages m set message_seq = ranked.n from ranked where ranked.id = m.id;
alter table public.class_messages alter column message_seq set not null;
create unique index class_messages_order_idx on public.class_messages(conversation_id, message_seq);

create function public.assign_chat_message_seq() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.class_conversations where id = new.conversation_id for update;
  select coalesce(max(message_seq), 0) + 1 into new.message_seq
  from public.class_messages where conversation_id = new.conversation_id;
  return new;
end;
$$;
revoke all on function public.assign_chat_message_seq() from public, anon, authenticated;
create trigger assign_chat_message_seq before insert on public.class_messages
  for each row execute function public.assign_chat_message_seq();

create table public.class_chat_preferences (
  conversation_id uuid not null references public.class_conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  read_through bigint not null default 0 check (read_through >= 0),
  hidden_through bigint check (hidden_through >= 0 and hidden_through <= read_through),
  is_pinned boolean not null default false,
  is_muted boolean not null default false,
  primary key (conversation_id, user_id)
);

-- Preserve the pre-upgrade inbox baseline. No historical receipt data exists.
insert into public.class_chat_preferences (conversation_id, user_id, read_through)
select c.id, participant.user_id, last_msg.message_seq
from public.class_conversations c
cross join lateral (values (c.learner_id), (c.tutor_id)) participant(user_id)
cross join lateral (
  select m.message_seq from public.class_messages m
  where m.conversation_id = c.id order by m.message_seq desc limit 1
) last_msg;

-- Only a sender can create a personal tombstone. The other participant should
-- neither lose the message nor learn that the sender hid it.
create table public.class_chat_hidden_messages (
  message_id uuid primary key references public.class_messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade
);

alter table public.class_chat_preferences enable row level security;
alter table public.class_chat_hidden_messages enable row level security;
revoke all on public.class_chat_preferences, public.class_chat_hidden_messages from public, anon, authenticated;
grant select on public.class_chat_preferences, public.class_chat_hidden_messages to authenticated;
grant all on public.class_chat_preferences, public.class_chat_hidden_messages to service_role;
create policy class_chat_own_preferences on public.class_chat_preferences for select to authenticated
  using (user_id = (select auth.uid()) and not (select public.is_current_user_admin()));
create policy class_chat_own_hidden_messages on public.class_chat_hidden_messages for select to authenticated
  using (user_id = (select auth.uid()) and not (select public.is_current_user_admin()));

-- The original permissive member-only policy is still required. Restrict the
-- participant's own visibility on direct REST, detail, preview and Realtime.
create policy class_chat_visible_history on public.class_messages as restrictive for select to authenticated
  using (
    not exists (
      select 1 from public.class_chat_preferences p
      where p.conversation_id = class_messages.conversation_id
        and p.user_id = (select auth.uid()) and class_messages.message_seq <= p.hidden_through
    )
    and not exists (
      select 1 from public.class_chat_hidden_messages h
      where h.message_id = class_messages.id and h.user_id = (select auth.uid())
    )
  );

-- A single invoker-rights snapshot per thread; no global 'last N messages'
-- heuristic and no unread totals inferred from the notification bell.
create view public.class_message_inbox with (security_invoker = true) as
select c.id, c.engagement_id, latest.created_at as last_message_at, latest.body as last_message_preview,
       (p.hidden_through is not null and latest.message_seq is null) as is_hidden,
       coalesce(p.is_pinned, false) as is_pinned, coalesce(p.is_muted, false) as is_muted,
       (select count(*) from public.class_messages m
         where m.conversation_id = c.id and m.sender_id <> (select auth.uid())
           and m.message_seq > coalesce(p.read_through, 0)) as unread_count,
       t.profile_id as counterpart_public_tutor_profile_id
from public.class_conversations c
left join public.class_chat_preferences p on p.conversation_id = c.id and p.user_id = (select auth.uid())
left join public.public_tutors t on c.learner_id = (select auth.uid()) and t.account_id = c.tutor_id
left join lateral (
  select m.created_at, m.body, m.message_seq from public.class_messages m
  where m.conversation_id = c.id order by m.message_seq desc limit 1
) latest on true
where (select auth.uid()) in (c.learner_id, c.tutor_id) and not (select public.is_current_user_admin());
revoke all on public.class_message_inbox from public, anon, authenticated;
grant select on public.class_message_inbox to authenticated;

-- Keep the mute bit private even from the sender. Filter only the matched
-- direct-message alert at delivery, never the message or the unread count.
create function public.suppress_muted_chat_alert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.class_messages m
    join public.class_chat_preferences p on p.conversation_id = m.conversation_id
    where m.id = new.source_event_id and p.user_id = new.recipient_id and p.is_muted
  ) then return null; end if;
  return new;
end;
$$;
revoke all on function public.suppress_muted_chat_alert() from public, anon, authenticated;
create trigger suppress_muted_chat_alert before insert on public.user_notifications
  for each row when (new.source_event_type = 'direct_message_received')
  execute function public.suppress_muted_chat_alert();

create function public.set_class_chat_preference(
  p_engagement_id uuid, p_action text, p_message_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  conv_id uuid;
  seq bigint;
  hidden bigint;
begin
  if actor is null or public.is_current_user_admin() then
    raise insufficient_privilege using message = 'CHAT_FORBIDDEN';
  end if;

  -- Same lock order as send and cancellation. Reject unrelated IDs before
  -- loading any preference, including for participant-only delete.
  select c.id into conv_id
  from public.class_engagements e join public.class_conversations c on c.engagement_id = e.id
  where e.id = p_engagement_id and actor in (c.learner_id, c.tutor_id)
    and e.status in ('assigned','disputed')
  for update of e, c;
  if not found then
    raise insufficient_privilege using message = 'CHAT_FORBIDDEN';
  end if;

  insert into public.class_chat_preferences (conversation_id, user_id)
    values (conv_id, actor) on conflict do nothing;
  select coalesce(hidden_through, 0) into hidden from public.class_chat_preferences
    where conversation_id = conv_id and user_id = actor for update;

  if p_action = 'hide_message' then
    if not exists (
      select 1 from public.class_messages
      where id = p_message_id and conversation_id = conv_id and sender_id = actor
    ) then
      raise insufficient_privilege using message = 'CHAT_FORBIDDEN';
    end if;
    insert into public.class_chat_hidden_messages(message_id, user_id)
      values (p_message_id, actor) on conflict do nothing;
  elsif p_action = 'mark_read' then
    select m.message_seq into seq from public.class_messages m
      where m.id = p_message_id and m.conversation_id = conv_id and m.message_seq > hidden
        and not exists (select 1 from public.class_chat_hidden_messages h
                        where h.user_id = actor and h.message_id = m.id);
    if not found then
      raise insufficient_privilege using message = 'CHAT_FORBIDDEN';
    end if;
    update public.class_chat_preferences set read_through = greatest(read_through, seq)
      where conversation_id = conv_id and user_id = actor;
  elsif p_action = 'mark_unread' then
    select max(message_seq) into seq from public.class_messages
      where conversation_id = conv_id and sender_id <> actor and message_seq > hidden;
    if seq is not null then
      update public.class_chat_preferences set read_through = least(read_through, seq - 1)
        where conversation_id = conv_id and user_id = actor;
    end if;
  elsif p_action = 'hide' then
    select coalesce(max(message_seq), 0) into seq from public.class_messages where conversation_id = conv_id;
    update public.class_chat_preferences set hidden_through = seq, read_through = seq, is_pinned = false
      where conversation_id = conv_id and user_id = actor;
  elsif p_action in ('pin', 'unpin', 'mute', 'unmute') then
    update public.class_chat_preferences
      set is_pinned = case when p_action in ('pin','unpin') then p_action = 'pin' else is_pinned end,
          is_muted = case when p_action in ('mute','unmute') then p_action = 'mute' else is_muted end
      where conversation_id = conv_id and user_id = actor;
  else
    raise invalid_parameter_value using message = 'Invalid chat action';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.set_class_chat_preference(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.set_class_chat_preference(uuid, text, uuid) to authenticated;
