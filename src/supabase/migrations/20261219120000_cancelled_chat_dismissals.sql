-- #30. Cancellation deletes the conversation and its preferences (#23, #27).
-- Keep only a participant's decision to dismiss the remaining engagement row.
create table public.cancelled_chat_dismissals (
  engagement_id uuid not null references public.class_engagements(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (user_id, engagement_id)
);
alter table public.cancelled_chat_dismissals enable row level security;
revoke all on public.cancelled_chat_dismissals from public, anon, authenticated;
grant select on public.cancelled_chat_dismissals to authenticated;
create policy own_cancelled_chat_dismissals on public.cancelled_chat_dismissals
  for select to authenticated using (
    user_id = (select auth.uid()) and not (select public.is_current_user_admin())
  );

-- Preserve the original inbox query and its invoker-rights RLS checks.
alter view public.class_message_inbox rename to class_conversation_inbox;
create view public.class_message_inbox with (security_invoker = true) as
  select * from public.class_conversation_inbox
  union all
  select null::uuid, d.engagement_id, null, null, true, false, false, 0::bigint, null
  from public.cancelled_chat_dismissals d
  join public.class_engagements e on e.id = d.engagement_id
  where d.user_id = (select auth.uid()) and e.status = 'cancelled'
    and d.user_id in (e.learner_id, e.tutor_id);
revoke all on public.class_message_inbox from public, anon, authenticated;
grant select on public.class_message_inbox to authenticated;

-- Retain the #27 permission checks for every action on existing conversations.
alter function public.set_class_chat_preference(uuid, text, uuid)
  rename to set_existing_conversation_preference;
revoke all on function public.set_existing_conversation_preference(uuid, text, uuid)
  from public, anon, authenticated;

create function public.set_class_chat_preference(
  p_engagement_id uuid, p_action text, p_message_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null or public.is_current_user_admin() then
    raise insufficient_privilege using message = 'CHAT_FORBIDDEN';
  end if;
  if p_action = 'hide' and p_message_id is null then
    perform 1 from public.class_engagements
      where id = p_engagement_id and status = 'cancelled'
        and actor in (learner_id, tutor_id)
      for update;
    if found then
      insert into public.cancelled_chat_dismissals (engagement_id, user_id)
        values (p_engagement_id, actor) on conflict do nothing;
      return jsonb_build_object('ok', true);
    end if;
  end if;
  return public.set_existing_conversation_preference(p_engagement_id, p_action, p_message_id);
end;
$$;
revoke all on function public.set_class_chat_preference(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.set_class_chat_preference(uuid, text, uuid) to authenticated;
