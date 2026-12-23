-- ============================================================================
-- PA5 Wave 008 Migration (#23): Direct In-App Messaging (UC-20) &
--                               Verified Rating, Review & Featured Tutor (UC-23)
-- Execution order: Runs strictly AFTER #22 (20261211120000_add_tutor_card_avatar_and_code.sql)
-- Purpose:
--   1. Add participant-safe composite key on public.class_engagements.
--   2. Create public.class_conversations & public.class_messages (text-only 1..2000 chars,
--      idempotent client_message_id, participant-only/Admin-deny RLS per NFR-11).
--   3. Extend public.tutor_profiles with rating_avg, rating_count, is_featured_tutor
--      and create public.tutor_reviews (30d submit, 7d edit, cancellation revocation).
--   4. Add mask_reviewer_display_name(), recalculate_tutor_rating_stats(), and
--      trg_sync_messaging_and_rating_on_engagement_change (assigned -> open chat;
--      cancelled -> hard-delete chat & revoke review + recalculate stats).
--   5. Create security-barrier view public.public_tutor_reviews and refresh
--      public.public_tutors preserving all 23 existing columns + appending rating metrics.
--   6. Add locking SECURITY DEFINER RPCs: send_class_message, submit_tutor_review,
--      and update_tutor_review.
-- ============================================================================

-- 1. Participant-safe composite unique key on class_engagements
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'class_engagements_id_parties_unique'
      and conrelid = 'public.class_engagements'::regclass
  ) then
    alter table public.class_engagements
      add constraint class_engagements_id_parties_unique unique (id, learner_id, tutor_id);
  end if;
end $$;

-- 2. public.class_conversations (UC-20)
create table if not exists public.class_conversations (
  id uuid primary key default gen_random_uuid(),
  engagement_id uuid not null unique,
  learner_id uuid not null references public.profiles(id) on delete restrict,
  tutor_id uuid not null references public.profiles(id) on delete restrict,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint class_conversations_engagement_parties_fk
    foreign key (engagement_id, learner_id, tutor_id)
    references public.class_engagements(id, learner_id, tutor_id)
    on delete cascade,
  constraint class_conversations_distinct_parties check (learner_id <> tutor_id)
);

create index if not exists class_conversations_learner_idx
  on public.class_conversations (learner_id, last_message_at desc nulls last, created_at desc);

create index if not exists class_conversations_tutor_idx
  on public.class_conversations (tutor_id, last_message_at desc nulls last, created_at desc);

alter table public.class_conversations enable row level security;

revoke all on public.class_conversations from public, anon, authenticated;
grant select on public.class_conversations to authenticated;
grant all on public.class_conversations to service_role;

drop policy if exists class_conversations_participant_select on public.class_conversations;
create policy class_conversations_participant_select
  on public.class_conversations
  for select
  to authenticated
  using (
    not public.is_current_user_admin()
    and (auth.uid() = learner_id or auth.uid() = tutor_id)
  );

-- 3. public.class_messages (UC-20 — strictly text-only, zero media columns)
create table if not exists public.class_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.class_conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  client_message_id uuid not null,
  created_at timestamptz not null default now(),
  constraint class_messages_idempotency_unique
    unique (conversation_id, sender_id, client_message_id)
);

create index if not exists class_messages_conversation_created_idx
  on public.class_messages (conversation_id, created_at asc, id asc);

alter table public.class_messages enable row level security;

revoke all on public.class_messages from public, anon, authenticated;
grant select on public.class_messages to authenticated;
grant all on public.class_messages to service_role;

drop policy if exists class_messages_participant_select on public.class_messages;
create policy class_messages_participant_select
  on public.class_messages
  for select
  to authenticated
  using (
    not public.is_current_user_admin()
    and exists (
      select 1
      from public.class_conversations c
      where c.id = class_messages.conversation_id
        and (c.learner_id = auth.uid() or c.tutor_id = auth.uid())
    )
  );

-- Safely publish class_messages to Supabase Realtime if publication exists (PGlite-safe)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'class_messages'
    ) then
      alter publication supabase_realtime add table public.class_messages;
    end if;
  end if;
end $$;

-- 4. Extend public.tutor_profiles with verified reputation rollup columns (UC-23)
alter table public.tutor_profiles
  add column if not exists rating_avg numeric(3, 2)
    check (rating_avg is null or (rating_avg >= 1.00 and rating_avg <= 5.00)),
  add column if not exists rating_count integer not null default 0
    check (rating_count >= 0),
  add column if not exists is_featured_tutor boolean not null default false;

-- 5. public.tutor_reviews (UC-23)
create table if not exists public.tutor_reviews (
  id uuid primary key default gen_random_uuid(),
  engagement_id uuid not null unique,
  tutor_profile_id uuid not null references public.tutor_profiles(id) on delete restrict,
  learner_id uuid not null references public.profiles(id) on delete restrict,
  tutor_id uuid not null references public.profiles(id) on delete restrict,
  stars smallint not null check (stars between 1 and 5),
  comment text check (comment is null or char_length(btrim(comment)) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  edit_deadline_at timestamptz not null,
  is_edited boolean not null default false,
  is_revoked boolean not null default false,
  revoked_at timestamptz,
  constraint tutor_reviews_engagement_parties_fk
    foreign key (engagement_id, learner_id, tutor_id)
    references public.class_engagements(id, learner_id, tutor_id)
    on delete restrict,
  constraint tutor_reviews_distinct_parties check (learner_id <> tutor_id)
);

create index if not exists tutor_reviews_profile_active_idx
  on public.tutor_reviews (tutor_profile_id, created_at desc)
  where is_revoked = false;

create index if not exists tutor_reviews_learner_idx
  on public.tutor_reviews (learner_id, created_at desc);

alter table public.tutor_reviews enable row level security;

revoke all on public.tutor_reviews from public, anon, authenticated;
grant select on public.tutor_reviews to authenticated;
grant all on public.tutor_reviews to service_role;

drop policy if exists tutor_reviews_owner_or_admin_select on public.tutor_reviews;
create policy tutor_reviews_owner_or_admin_select
  on public.tutor_reviews
  for select
  to authenticated
  using (auth.uid() = learner_id or public.is_current_user_admin());

-- 6. Helper functions: Unicode Vietnamese name masking & atomic rating recalculation
create or replace function public.mask_reviewer_display_name(p_display_name text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_clean text;
  v_parts text[];
  v_len integer;
  v_out text;
  i integer;
begin
  v_clean := btrim(regexp_replace(coalesce(p_display_name, ''), '\s+', ' ', 'g'));
  if v_clean = '' then
    return 'Người học';
  end if;

  v_parts := regexp_split_to_array(v_clean, ' ');
  v_len := coalesce(array_length(v_parts, 1), 0);
  if v_len = 0 then
    return 'Người học';
  end if;
  if v_len = 1 then
    return left(v_parts[1], 1) || '***';
  end if;

  v_out := v_parts[1];
  for i in 2..v_len loop
    v_out := v_out || ' ' || left(v_parts[i], 1) || '***';
  end loop;
  return v_out;
end;
$$;

revoke all on function public.mask_reviewer_display_name(text) from public;
grant execute on function public.mask_reviewer_display_name(text) to anon, authenticated, service_role;

create or replace function public.recalculate_tutor_rating_stats(p_tutor_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_avg numeric(3, 2);
begin
  if p_tutor_profile_id is null then
    return;
  end if;

  select
    count(*)::integer,
    case when count(*) > 0 then round(avg(stars)::numeric, 2)::numeric(3, 2) else null end
  into v_count, v_avg
  from public.tutor_reviews
  where tutor_profile_id = p_tutor_profile_id
    and is_revoked = false;

  update public.tutor_profiles
  set
    rating_count = coalesce(v_count, 0),
    rating_avg = v_avg,
    is_featured_tutor = (coalesce(v_count, 0) >= 1 and coalesce(v_avg, 0) >= 4.00)
  where id = p_tutor_profile_id;
end;
$$;

revoke all on function public.recalculate_tutor_rating_stats(uuid) from public, anon, authenticated;
grant execute on function public.recalculate_tutor_rating_stats(uuid) to service_role;

-- 7. Engagement lifecycle trigger: unlock chat on assigned; hard-delete chat & revoke review on cancelled
create or replace function public.sync_messaging_and_rating_on_engagement_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_revoked_profile_id uuid;
begin
  if new.status = 'assigned' and (tg_op = 'INSERT' or old.status is distinct from 'assigned') then
    insert into public.class_conversations (engagement_id, learner_id, tutor_id)
    values (new.id, new.learner_id, new.tutor_id)
    on conflict (engagement_id) do nothing;
  elsif new.status = 'cancelled' and (tg_op = 'INSERT' or old.status is distinct from 'cancelled') then
    -- Hard-delete conversation & cascade delete all messages (UC-20 20-A3)
    delete from public.class_conversations
    where engagement_id = new.id;

    -- Immediately revoke any existing review and recalculate tutor stats (UC-23 23-A3)
    update public.tutor_reviews
    set
      is_revoked = true,
      revoked_at = coalesce(revoked_at, now()),
      updated_at = now()
    where engagement_id = new.id
      and is_revoked = false
    returning tutor_profile_id into v_revoked_profile_id;

    if v_revoked_profile_id is not null then
      perform public.recalculate_tutor_rating_stats(v_revoked_profile_id);
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_messaging_and_rating_on_engagement_change() from public, anon, authenticated;

drop trigger if exists trg_sync_messaging_and_rating_on_engagement_change on public.class_engagements;
create trigger trg_sync_messaging_and_rating_on_engagement_change
  after insert or update of status on public.class_engagements
  for each row execute function public.sync_messaging_and_rating_on_engagement_change();

-- Idempotent backfill: unlock conversations for pre-existing assigned engagements
insert into public.class_conversations (engagement_id, learner_id, tutor_id)
select ce.id, ce.learner_id, ce.tutor_id
from public.class_engagements ce
where ce.status = 'assigned'
on conflict (engagement_id) do nothing;

-- 8. Security-barrier views: public_tutor_reviews & refreshed 26-column public_tutors
create or replace view public.public_tutor_reviews
with (security_invoker = false, security_barrier = true) as
select
  tr.id,
  tr.tutor_profile_id,
  public.mask_reviewer_display_name(p.display_name) as reviewer_masked_name,
  tr.stars,
  tr.comment,
  tr.created_at,
  tr.updated_at,
  tr.is_edited
from public.tutor_reviews tr
join public.profiles p on p.id = tr.learner_id
join public.tutor_profiles tp on tp.id = tr.tutor_profile_id
where tr.is_revoked = false
  and tp.is_public = true
  and tp.verification_status = 'verified';

revoke all on public.public_tutor_reviews from public, anon, authenticated;
grant select on public.public_tutor_reviews to anon, authenticated, service_role;

create or replace view public.public_tutors
with (security_invoker = false, security_barrier = true) as
select
  tp.id as profile_id,
  tp.account_id,
  pti.display_name,
  coalesce(nullif(btrim(tp.tutor_avatar_url), ''), pti.avatar_url) as avatar_url,
  tp.approved_applicant_group,
  tp.approved_institution,
  tp.approved_academic_details,
  tp.teaching_formats,
  tp.teaching_areas,
  tp.approved_subjects,
  tp.approved_grade_levels,
  tp.approved_bio,
  tp.approved_teaching_methods,
  tp.approved_strengths,
  tp.approved_has_experience,
  tp.approved_experience_workplace,
  tp.approved_experience_period,
  tp.approved_experience_summary,
  tp.verified_at,
  tp.updated_at,
  tp.approved_gender,
  tp.tutor_code,
  tp.tutor_avatar_url,
  tp.rating_avg,
  tp.rating_count,
  tp.is_featured_tutor
from public.tutor_profiles tp
join public.public_tutor_identities pti on pti.id = tp.account_id
where tp.is_public = true
  and tp.verification_status = 'verified';

revoke all on public.public_tutors from public, anon, authenticated;
grant select on public.public_tutors to anon, authenticated, service_role;

-- 9. Atomic SECURITY DEFINER RPCs for UC-20 & UC-23
create or replace function public.send_class_message(
  p_engagement_id uuid,
  p_body text,
  p_client_message_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ce public.class_engagements;
  v_conv public.class_conversations;
  v_existing public.class_messages;
  v_inserted public.class_messages;
  v_trimmed text;
  v_now timestamptz := now();
  v_recipient_id uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required (AUTH_REQUIRED)';
  end if;

  if public.is_current_user_admin() then
    raise exception 'Administrators cannot access or send private class messages (CHAT_ADMIN_FORBIDDEN)';
  end if;

  if p_client_message_id is null then
    raise exception 'client_message_id is required (VALIDATION_ERROR)';
  end if;

  v_trimmed := btrim(coalesce(p_body, ''));
  if char_length(v_trimmed) < 1 or char_length(v_trimmed) > 2000 then
    raise exception 'Message body must be 1..2000 trimmed characters (CHAT_INVALID_BODY)';
  end if;

  select * into v_ce
  from public.class_engagements
  where id = p_engagement_id
  for update;

  if not found or (v_uid <> v_ce.learner_id and v_uid <> v_ce.tutor_id) then
    raise exception 'Only matched class participants can send messages (CHAT_FORBIDDEN)';
  end if;

  if v_ce.status = 'cancelled' then
    raise exception 'Conversation cancelled and deleted (CHAT_CANCELLED)';
  end if;

  if v_ce.status = 'disputed' then
    raise exception 'Conversation temporarily locked during dispute (CHAT_DISPUTED)';
  end if;

  if v_ce.status <> 'assigned' then
    raise exception 'Conversation unlocks only after full fee settlement and assignment (CHAT_LOCKED_BEFORE_FEE)';
  end if;

  insert into public.class_conversations (engagement_id, learner_id, tutor_id)
  values (v_ce.id, v_ce.learner_id, v_ce.tutor_id)
  on conflict (engagement_id) do nothing;

  select * into v_conv
  from public.class_conversations
  where engagement_id = v_ce.id
  for update;

  v_recipient_id := case when v_uid = v_ce.learner_id then v_ce.tutor_id else v_ce.learner_id end;

  select * into v_existing
  from public.class_messages
  where conversation_id = v_conv.id
    and sender_id = v_uid
    and client_message_id = p_client_message_id;

  if found then
    return jsonb_build_object(
      'id', v_existing.id,
      'conversation_id', v_existing.conversation_id,
      'engagement_id', v_ce.id,
      'sender_id', v_existing.sender_id,
      'recipient_id', v_recipient_id,
      'body', v_existing.body,
      'client_message_id', v_existing.client_message_id,
      'created_at', v_existing.created_at,
      'idempotent_replay', true
    );
  end if;

  insert into public.class_messages (conversation_id, sender_id, body, client_message_id, created_at)
  values (v_conv.id, v_uid, v_trimmed, p_client_message_id, v_now)
  returning * into v_inserted;

  update public.class_conversations
  set
    last_message_at = greatest(coalesce(last_message_at, v_now), v_now),
    updated_at = v_now
  where id = v_conv.id;

  return jsonb_build_object(
    'id', v_inserted.id,
    'conversation_id', v_inserted.conversation_id,
    'engagement_id', v_ce.id,
    'sender_id', v_inserted.sender_id,
    'recipient_id', v_recipient_id,
    'body', v_inserted.body,
    'client_message_id', v_inserted.client_message_id,
    'created_at', v_inserted.created_at,
    'idempotent_replay', false
  );
end;
$$;

revoke all on function public.send_class_message(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.send_class_message(uuid, text, uuid) to authenticated, service_role;

create or replace function public.submit_tutor_review(
  p_engagement_id uuid,
  p_stars integer,
  p_comment text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ce public.class_engagements;
  v_tutor_profile_id uuid;
  v_trimmed_comment text;
  v_now timestamptz := now();
  v_rev public.tutor_reviews;
  v_rating_avg numeric(3, 2);
  v_rating_count integer;
  v_is_featured boolean;
begin
  if v_uid is null then
    raise exception 'Authentication required (AUTH_REQUIRED)';
  end if;

  if p_stars is null or p_stars < 1 or p_stars > 5 then
    raise exception 'Stars must be between 1 and 5 (REVIEW_INVALID_STARS)';
  end if;

  v_trimmed_comment := nullif(btrim(coalesce(p_comment, '')), '');
  if v_trimmed_comment is not null and char_length(v_trimmed_comment) > 1000 then
    raise exception 'Comment must be <= 1000 characters (REVIEW_COMMENT_TOO_LONG)';
  end if;

  select * into v_ce
  from public.class_engagements
  where id = p_engagement_id
  for update;

  if not found or v_uid <> v_ce.learner_id or v_ce.learner_id = v_ce.tutor_id then
    raise exception 'Only the owning learner can submit a review (REVIEW_FORBIDDEN)';
  end if;

  if v_ce.status = 'cancelled' then
    raise exception 'Rating privilege is revoked for cancelled classes (REVIEW_REVOKED_CANCELLED)';
  end if;

  if v_ce.status = 'disputed' then
    raise exception 'Review actions are paused while a dispute is active (REVIEW_DISPUTED)';
  end if;

  if v_ce.status <> 'assigned' or v_ce.assigned_at is null then
    raise exception 'Review opens only after official class assignment (REVIEW_NOT_ASSIGNED)';
  end if;

  if v_now > v_ce.assigned_at + interval '30 days' then
    raise exception 'The 30-day review submission window has expired (REVIEW_WINDOW_EXPIRED)';
  end if;

  if exists (select 1 from public.tutor_reviews where engagement_id = v_ce.id) then
    raise exception 'A review has already been submitted for this class (REVIEW_ALREADY_EXISTS)';
  end if;

  select tp.id into v_tutor_profile_id
  from public.tutor_profiles tp
  where tp.account_id = v_ce.tutor_id;

  if v_tutor_profile_id is null then
    raise exception 'Tutor profile not found (RECORD_NOT_FOUND)';
  end if;

  insert into public.tutor_reviews (
    engagement_id,
    tutor_profile_id,
    learner_id,
    tutor_id,
    stars,
    comment,
    created_at,
    updated_at,
    edit_deadline_at,
    is_edited,
    is_revoked
  ) values (
    v_ce.id,
    v_tutor_profile_id,
    v_ce.learner_id,
    v_ce.tutor_id,
    p_stars::smallint,
    v_trimmed_comment,
    v_now,
    v_now,
    v_now + interval '7 days',
    false,
    false
  )
  returning * into v_rev;

  perform public.recalculate_tutor_rating_stats(v_tutor_profile_id);

  select tp.rating_avg, tp.rating_count, tp.is_featured_tutor
  into v_rating_avg, v_rating_count, v_is_featured
  from public.tutor_profiles tp
  where tp.id = v_tutor_profile_id;

  return jsonb_build_object(
    'id', v_rev.id,
    'engagement_id', v_rev.engagement_id,
    'tutor_profile_id', v_rev.tutor_profile_id,
    'tutor_id', v_rev.tutor_id,
    'stars', v_rev.stars,
    'comment', v_rev.comment,
    'created_at', v_rev.created_at,
    'updated_at', v_rev.updated_at,
    'edit_deadline_at', v_rev.edit_deadline_at,
    'is_edited', v_rev.is_edited,
    'is_revoked', v_rev.is_revoked,
    'rating_avg', v_rating_avg,
    'rating_count', v_rating_count,
    'is_featured_tutor', v_is_featured
  );
end;
$$;

revoke all on function public.submit_tutor_review(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.submit_tutor_review(uuid, integer, text) to authenticated, service_role;

create or replace function public.update_tutor_review(
  p_review_id uuid,
  p_stars integer,
  p_comment text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_rev public.tutor_reviews;
  v_ce public.class_engagements;
  v_trimmed_comment text;
  v_now timestamptz := now();
  v_updated public.tutor_reviews;
  v_rating_avg numeric(3, 2);
  v_rating_count integer;
  v_is_featured boolean;
begin
  if v_uid is null then
    raise exception 'Authentication required (AUTH_REQUIRED)';
  end if;

  if p_stars is null or p_stars < 1 or p_stars > 5 then
    raise exception 'Stars must be between 1 and 5 (REVIEW_INVALID_STARS)';
  end if;

  v_trimmed_comment := nullif(btrim(coalesce(p_comment, '')), '');
  if v_trimmed_comment is not null and char_length(v_trimmed_comment) > 1000 then
    raise exception 'Comment must be <= 1000 characters (REVIEW_COMMENT_TOO_LONG)';
  end if;

  select * into v_rev
  from public.tutor_reviews
  where id = p_review_id
  for update;

  if not found or v_rev.learner_id <> v_uid then
    raise exception 'Only the owning learner can edit this review (REVIEW_FORBIDDEN)';
  end if;

  select * into v_ce
  from public.class_engagements
  where id = v_rev.engagement_id
  for update;

  if not found or v_ce.status = 'cancelled' or v_rev.is_revoked then
    raise exception 'Rating privilege is revoked for cancelled classes (REVIEW_REVOKED_CANCELLED)';
  end if;

  if v_ce.status = 'disputed' then
    raise exception 'Review actions are paused while a dispute is active (REVIEW_DISPUTED)';
  end if;

  if v_ce.status <> 'assigned' then
    raise exception 'Review cannot be edited outside assigned state (REVIEW_NOT_ASSIGNED)';
  end if;

  if v_now > v_rev.edit_deadline_at then
    raise exception 'The 7-day edit window has expired (REVIEW_EDIT_WINDOW_EXPIRED)';
  end if;

  update public.tutor_reviews
  set
    stars = p_stars::smallint,
    comment = v_trimmed_comment,
    is_edited = true,
    updated_at = v_now
  where id = v_rev.id
  returning * into v_updated;

  perform public.recalculate_tutor_rating_stats(v_updated.tutor_profile_id);

  select tp.rating_avg, tp.rating_count, tp.is_featured_tutor
  into v_rating_avg, v_rating_count, v_is_featured
  from public.tutor_profiles tp
  where tp.id = v_updated.tutor_profile_id;

  return jsonb_build_object(
    'id', v_updated.id,
    'engagement_id', v_updated.engagement_id,
    'tutor_profile_id', v_updated.tutor_profile_id,
    'tutor_id', v_updated.tutor_id,
    'stars', v_updated.stars,
    'comment', v_updated.comment,
    'created_at', v_updated.created_at,
    'updated_at', v_updated.updated_at,
    'edit_deadline_at', v_updated.edit_deadline_at,
    'is_edited', v_updated.is_edited,
    'is_revoked', v_updated.is_revoked,
    'rating_avg', v_rating_avg,
    'rating_count', v_rating_count,
    'is_featured_tutor', v_is_featured
  );
end;
$$;

revoke all on function public.update_tutor_review(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.update_tutor_review(uuid, integer, text) to authenticated, service_role;
