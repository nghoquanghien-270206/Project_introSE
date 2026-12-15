-- Migration #16: UC-09.2 Tutor Suspension Management, Reinstatement, and UC-22 Referral Intake
-- Additive migration on top of the 15 baseline migrations.
-- Covers:
--   1. Suspension/reinstatement audit & optimistic-concurrency columns on public.tutor_profiles
--   2. Admin-only public.tutor_suspension_referrals table with strict Admin-only SELECT RLS
--   3. Preserved trg_tutor_profiles_sync_suspension + explicit TUTOR_SUSPENDED guard in approve_tutor_profile_revision
--   4. SECURITY DEFINER Admin RPCs: create_tutor_suspension_referral, suspend_tutor_profile,
--      dismiss_tutor_suspension_referral, reinstate_tutor_profile

-- ============================================================================
-- 1. Additive Audit & Concurrency Columns on public.tutor_profiles
-- ============================================================================
alter table public.tutor_profiles
  add column if not exists suspended_reason text null,
  add column if not exists suspended_at timestamptz null,
  add column if not exists suspended_by uuid null references public.profiles(id) on delete restrict,
  add column if not exists reinstated_at timestamptz null,
  add column if not exists reinstated_by uuid null references public.profiles(id) on delete restrict,
  add column if not exists reinstated_note text null,
  add column if not exists suspension_version integer not null default 0,
  add column if not exists last_suspension_op_id uuid null;

update public.tutor_profiles
set
  suspended_reason = coalesce(
    nullif(btrim(suspended_reason), ''),
    'Hồ sơ đã tạm ngưng theo quy trình kiểm duyệt hệ thống.'
  ),
  suspended_at = coalesce(suspended_at, updated_at, now())
where verification_status = 'suspended'
  and (suspended_reason is null or char_length(btrim(suspended_reason)) = 0);

create unique index if not exists tutor_profiles_last_suspension_op_uidx
  on public.tutor_profiles (last_suspension_op_id)
  where last_suspension_op_id is not null;

do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'tutor_profiles_suspended_reason_check'
  ) then
    alter table public.tutor_profiles
      add constraint tutor_profiles_suspended_reason_check
      check (
        verification_status <> 'suspended'
        or (suspended_reason is not null and char_length(btrim(suspended_reason)) > 0)
      );
  end if;
end $$;

-- ============================================================================
-- 2. Admin-Only Referral Table: public.tutor_suspension_referrals (UC-22 -> UC-09.2)
-- ============================================================================
create table if not exists public.tutor_suspension_referrals (
  id uuid primary key default gen_random_uuid(),
  tutor_profile_id uuid not null references public.tutor_profiles(id) on delete restrict,
  account_id uuid not null references public.profiles(id) on delete restrict,
  source_ticket_id uuid not null unique references public.support_tickets(id) on delete restrict,
  reason_summary text not null check (char_length(btrim(reason_summary)) between 10 and 1000),
  status text not null default 'pending' check (status in ('pending', 'suspended', 'dismissed')),
  referred_by uuid not null references public.profiles(id) on delete restrict,
  referred_at timestamptz not null default now(),
  decided_by uuid null references public.profiles(id) on delete restrict,
  decided_at timestamptz null,
  decision_note text null,
  review_version integer not null default 1 check (review_version >= 1),
  last_decision_op_id uuid null
);

create index if not exists tutor_suspension_referrals_profile_idx
  on public.tutor_suspension_referrals (tutor_profile_id, status, referred_at desc);

create unique index if not exists tutor_suspension_referrals_last_op_uidx
  on public.tutor_suspension_referrals (last_decision_op_id)
  where last_decision_op_id is not null;

alter table public.tutor_suspension_referrals enable row level security;

revoke all on public.tutor_suspension_referrals from public, anon, authenticated;
grant select on public.tutor_suspension_referrals to authenticated, service_role;
grant insert, update, delete on public.tutor_suspension_referrals to service_role;

drop policy if exists tutor_suspension_referrals_admin_select on public.tutor_suspension_referrals;
create policy tutor_suspension_referrals_admin_select on public.tutor_suspension_referrals
  for select to authenticated
  using (public.is_current_user_admin());

-- ============================================================================
-- 3. Preserve Suspension Sync Trigger & Harden Revision Approval Conflict Code
-- ============================================================================
create or replace function public.sync_tutor_suspension_to_profile() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.verification_status = 'suspended'
     and (tg_op = 'INSERT' or old.verification_status is distinct from 'suspended') then
    update public.profiles
    set is_tutor = false, active_role = 'learner'
    where id = new.account_id;
  elsif new.verification_status = 'verified'
     and tg_op = 'UPDATE'
     and old.verification_status = 'suspended' then
    update public.profiles
    set is_tutor = true
    where id = new.account_id;
  end if;
  return null;
end $$;

revoke all on function public.sync_tutor_suspension_to_profile() from public, anon, authenticated;

drop trigger if exists trg_tutor_profiles_sync_suspension on public.tutor_profiles;
create trigger trg_tutor_profiles_sync_suspension
  after insert or update of verification_status on public.tutor_profiles
  for each row execute function public.sync_tutor_suspension_to_profile();

create or replace function public.approve_tutor_profile_revision(
  p_revision_id uuid,
  p_review_version integer,
  p_decision_operation_id uuid default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_rev public.tutor_profile_revisions;
  v_profile_status text;
begin
  if v_admin_id is null or not exists (
    select 1 from public.profiles where id = v_admin_id and is_admin = true
  ) then
    raise exception 'Admin privileges required';
  end if;

  select * into v_rev
  from public.tutor_profile_revisions
  where id = p_revision_id
  for update;

  if not found then
    raise exception 'Tutor profile revision not found';
  end if;

  if p_decision_operation_id is not null
     and v_rev.decision_operation_id = p_decision_operation_id
     and v_rev.status = 'approved' then
    return v_rev.tutor_profile_id;
  end if;

  if v_rev.status <> 'pending' then
    raise exception 'Only pending revisions can be approved';
  end if;

  if v_rev.review_version <> p_review_version then
    raise exception 'Revision review_version conflict';
  end if;

  select tp.verification_status into v_profile_status
  from public.tutor_profiles tp
  where tp.id = v_rev.tutor_profile_id
    and tp.account_id = v_rev.account_id
  for update;

  if not found then
    raise exception 'Tutor profile not found (RECORD_NOT_FOUND)';
  end if;

  if v_profile_status = 'suspended' then
    raise exception 'Cannot approve revision for a suspended tutor profile (TUTOR_SUSPENDED)';
  end if;

  update public.tutor_profile_revisions
  set
    status = 'approved',
    decision_operation_id = coalesce(p_decision_operation_id, decision_operation_id),
    reviewer_id = v_admin_id,
    reviewed_at = now(),
    rejection_feedback = null,
    updated_at = now()
  where id = v_rev.id;

  update public.tutor_profiles
  set
    approved_applicant_group = coalesce(v_rev.proposed_applicant_group, approved_applicant_group),
    approved_institution = coalesce(v_rev.proposed_institution, approved_institution),
    approved_academic_details = coalesce(v_rev.proposed_academic_details, approved_academic_details),
    approved_subjects = v_rev.proposed_subjects,
    approved_grade_levels = v_rev.proposed_grade_levels,
    approved_bio = v_rev.proposed_bio,
    approved_teaching_methods = v_rev.proposed_teaching_methods,
    approved_strengths = v_rev.proposed_strengths,
    approved_has_experience = v_rev.proposed_has_experience,
    approved_experience_workplace = v_rev.proposed_experience_workplace,
    approved_experience_period = v_rev.proposed_experience_period,
    approved_experience_summary = v_rev.proposed_experience_summary,
    updated_at = now()
  where id = v_rev.tutor_profile_id
    and account_id = v_rev.account_id;

  return v_rev.tutor_profile_id;
end;
$$;

revoke all on function public.approve_tutor_profile_revision(uuid, integer, uuid) from public, anon, authenticated;
grant execute on function public.approve_tutor_profile_revision(uuid, integer, uuid) to authenticated, service_role;

-- ============================================================================
-- 4. SECURITY DEFINER Admin RPCs for UC-22 Referral Intake & UC-09.2 Decisions
-- ============================================================================
create or replace function public.create_tutor_suspension_referral(
  p_source_ticket_id uuid,
  p_tutor_account_id uuid,
  p_reason_summary text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_reason text := nullif(btrim(coalesce(p_reason_summary, '')), '');
  v_profile public.tutor_profiles;
  v_ref public.tutor_suspension_referrals;
  v_ticket_tutor_id uuid;
begin
  if v_admin_id is null or not public.is_current_user_admin() then
    raise exception 'Admin privileges required';
  end if;

  if v_reason is null or char_length(v_reason) < 10 or char_length(v_reason) > 1000 then
    raise exception 'Reason summary must be between 10 and 1000 characters (REASON_SUMMARY_INVALID)';
  end if;

  select * into v_profile
  from public.tutor_profiles
  where account_id = p_tutor_account_id
  for update;

  if not found then
    raise exception 'Tutor profile not found (RECORD_NOT_FOUND)';
  end if;

  select ce.tutor_id into v_ticket_tutor_id
  from public.support_tickets st
  join public.class_engagements ce on ce.id = st.engagement_id
  where st.id = p_source_ticket_id;

  if not found then
    raise exception 'Source support ticket not found (RECORD_NOT_FOUND)';
  end if;

  if v_ticket_tutor_id is distinct from p_tutor_account_id then
    raise exception 'Target tutor does not match the dispute ticket engagement (INVALID_REFERRAL_TARGET)';
  end if;

  select * into v_ref
  from public.tutor_suspension_referrals
  where source_ticket_id = p_source_ticket_id
  for update;

  if found then
    if v_ref.status = 'pending' then
      return jsonb_build_object(
        'id', v_ref.id,
        'tutor_profile_id', v_ref.tutor_profile_id,
        'account_id', v_ref.account_id,
        'source_ticket_id', v_ref.source_ticket_id,
        'reason_summary', v_ref.reason_summary,
        'status', v_ref.status,
        'referred_by', v_ref.referred_by,
        'referred_at', v_ref.referred_at,
        'decided_by', v_ref.decided_by,
        'decided_at', v_ref.decided_at,
        'decision_note', v_ref.decision_note,
        'review_version', v_ref.review_version,
        'last_decision_op_id', v_ref.last_decision_op_id,
        'deduplicated', true
      );
    end if;

    raise exception 'Suspension referral for this dispute ticket has already been decided (REFERRAL_ALREADY_DECIDED)';
  end if;

  if v_profile.verification_status = 'suspended' then
    raise exception 'Tutor profile is already suspended (ALREADY_SUSPENDED)';
  end if;

  insert into public.tutor_suspension_referrals (
    tutor_profile_id,
    account_id,
    source_ticket_id,
    reason_summary,
    status,
    referred_by
  ) values (
    v_profile.id,
    v_profile.account_id,
    p_source_ticket_id,
    v_reason,
    'pending',
    v_admin_id
  )
  returning * into v_ref;

  return jsonb_build_object(
    'id', v_ref.id,
    'tutor_profile_id', v_ref.tutor_profile_id,
    'account_id', v_ref.account_id,
    'source_ticket_id', v_ref.source_ticket_id,
    'reason_summary', v_ref.reason_summary,
    'status', v_ref.status,
    'referred_by', v_ref.referred_by,
    'referred_at', v_ref.referred_at,
    'decided_by', v_ref.decided_by,
    'decided_at', v_ref.decided_at,
    'decision_note', v_ref.decision_note,
    'review_version', v_ref.review_version,
    'last_decision_op_id', v_ref.last_decision_op_id,
    'deduplicated', false
  );
end;
$$;

revoke all on function public.create_tutor_suspension_referral(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.create_tutor_suspension_referral(uuid, uuid, text) to authenticated;

create or replace function public.suspend_tutor_profile(
  p_profile_id uuid,
  p_reason text,
  p_expected_suspension_version integer,
  p_operation_id uuid,
  p_referral_id uuid default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_now timestamptz := now();
  v_profile public.tutor_profiles;
  v_referral public.tutor_suspension_referrals;
  v_primary_referral_id uuid;
begin
  if v_admin_id is null or not public.is_current_user_admin() then
    raise exception 'Admin privileges required';
  end if;

  if p_operation_id is null then
    raise exception 'Operation id is required (INVALID_OPERATION_ID)';
  end if;

  if v_reason is null then
    raise exception 'Suspension reason is required (SUSPENSION_REASON_REQUIRED)';
  end if;

  select * into v_profile
  from public.tutor_profiles
  where id = p_profile_id
  for update;

  if not found then
    raise exception 'Tutor profile not found (RECORD_NOT_FOUND)';
  end if;

  if v_profile.last_suspension_op_id = p_operation_id
     and v_profile.verification_status = 'suspended' then
    return jsonb_build_object(
      'profile_id', v_profile.id,
      'account_id', v_profile.account_id,
      'verification_status', v_profile.verification_status,
      'suspension_version', v_profile.suspension_version,
      'decision_operation_id', v_profile.last_suspension_op_id,
      'suspended_reason', v_profile.suspended_reason,
      'suspended_at', v_profile.suspended_at,
      'reinstated_at', v_profile.reinstated_at
    );
  end if;

  if p_referral_id is not null then
    select * into v_referral
    from public.tutor_suspension_referrals
    where id = p_referral_id
    for update;

    if not found then
      raise exception 'Suspension referral not found (RECORD_NOT_FOUND)';
    end if;

    if v_referral.tutor_profile_id <> p_profile_id then
      raise exception 'Referral does not match target tutor profile (INVALID_REFERRAL_TARGET)';
    end if;

    if v_referral.status <> 'pending' then
      raise exception 'Suspension referral has already been decided (ALREADY_DECIDED)';
    end if;
  end if;

  if v_profile.suspension_version <> p_expected_suspension_version then
    raise exception 'Tutor suspension version conflict (STALE_STATE)';
  end if;

  if v_profile.verification_status <> 'verified' then
    raise exception 'Tutor profile is already suspended (ALREADY_SUSPENDED)';
  end if;

  update public.tutor_profiles
  set
    verification_status = 'suspended',
    suspended_reason = v_reason,
    suspended_at = v_now,
    suspended_by = v_admin_id,
    suspension_version = v_profile.suspension_version + 1,
    last_suspension_op_id = p_operation_id,
    updated_at = v_now
  where id = v_profile.id
  returning * into v_profile;

  select r.id into v_primary_referral_id
  from public.tutor_suspension_referrals r
  where r.tutor_profile_id = v_profile.id
    and r.status = 'pending'
  order by
    case when p_referral_id is not null and r.id = p_referral_id then 0 else 1 end,
    r.referred_at asc
  limit 1;

  if v_primary_referral_id is not null then
    update public.tutor_suspension_referrals
    set
      status = 'suspended',
      decided_by = v_admin_id,
      decided_at = v_now,
      decision_note = v_reason,
      review_version = review_version + 1,
      last_decision_op_id = case
        when id = v_primary_referral_id then p_operation_id
        else last_decision_op_id
      end
    where tutor_profile_id = v_profile.id
      and status = 'pending';
  end if;

  return jsonb_build_object(
    'profile_id', v_profile.id,
    'account_id', v_profile.account_id,
    'verification_status', v_profile.verification_status,
    'suspension_version', v_profile.suspension_version,
    'decision_operation_id', v_profile.last_suspension_op_id,
    'suspended_reason', v_profile.suspended_reason,
    'suspended_at', v_profile.suspended_at,
    'reinstated_at', v_profile.reinstated_at
  );
end;
$$;

revoke all on function public.suspend_tutor_profile(uuid, text, integer, uuid, uuid) from public, anon, authenticated;
grant execute on function public.suspend_tutor_profile(uuid, text, integer, uuid, uuid) to authenticated;

create or replace function public.dismiss_tutor_suspension_referral(
  p_referral_id uuid,
  p_note text,
  p_expected_review_version integer,
  p_operation_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_now timestamptz := now();
  v_ref public.tutor_suspension_referrals;
begin
  if v_admin_id is null or not public.is_current_user_admin() then
    raise exception 'Admin privileges required';
  end if;

  if p_operation_id is null then
    raise exception 'Operation id is required (INVALID_OPERATION_ID)';
  end if;

  select * into v_ref
  from public.tutor_suspension_referrals
  where id = p_referral_id
  for update;

  if not found then
    raise exception 'Suspension referral not found (RECORD_NOT_FOUND)';
  end if;

  if v_ref.last_decision_op_id = p_operation_id and v_ref.status = 'dismissed' then
    return jsonb_build_object(
      'id', v_ref.id,
      'tutor_profile_id', v_ref.tutor_profile_id,
      'account_id', v_ref.account_id,
      'source_ticket_id', v_ref.source_ticket_id,
      'reason_summary', v_ref.reason_summary,
      'status', v_ref.status,
      'referred_by', v_ref.referred_by,
      'referred_at', v_ref.referred_at,
      'decided_by', v_ref.decided_by,
      'decided_at', v_ref.decided_at,
      'decision_note', v_ref.decision_note,
      'review_version', v_ref.review_version,
      'last_decision_op_id', v_ref.last_decision_op_id,
      'deduplicated', false
    );
  end if;

  if v_ref.review_version <> p_expected_review_version then
    raise exception 'Referral review_version conflict (STALE_STATE)';
  end if;

  if v_ref.status <> 'pending' then
    raise exception 'Suspension referral has already been decided (ALREADY_DECIDED)';
  end if;

  update public.tutor_suspension_referrals
  set
    status = 'dismissed',
    decided_by = v_admin_id,
    decided_at = v_now,
    decision_note = v_note,
    review_version = v_ref.review_version + 1,
    last_decision_op_id = p_operation_id
  where id = v_ref.id
  returning * into v_ref;

  return jsonb_build_object(
    'id', v_ref.id,
    'tutor_profile_id', v_ref.tutor_profile_id,
    'account_id', v_ref.account_id,
    'source_ticket_id', v_ref.source_ticket_id,
    'reason_summary', v_ref.reason_summary,
    'status', v_ref.status,
    'referred_by', v_ref.referred_by,
    'referred_at', v_ref.referred_at,
    'decided_by', v_ref.decided_by,
    'decided_at', v_ref.decided_at,
    'decision_note', v_ref.decision_note,
    'review_version', v_ref.review_version,
    'last_decision_op_id', v_ref.last_decision_op_id,
    'deduplicated', false
  );
end;
$$;

revoke all on function public.dismiss_tutor_suspension_referral(uuid, text, integer, uuid) from public, anon, authenticated;
grant execute on function public.dismiss_tutor_suspension_referral(uuid, text, integer, uuid) to authenticated;

create or replace function public.reinstate_tutor_profile(
  p_profile_id uuid,
  p_note text,
  p_expected_suspension_version integer,
  p_operation_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_now timestamptz := now();
  v_profile public.tutor_profiles;
begin
  if v_admin_id is null or not public.is_current_user_admin() then
    raise exception 'Admin privileges required';
  end if;

  if p_operation_id is null then
    raise exception 'Operation id is required (INVALID_OPERATION_ID)';
  end if;

  select * into v_profile
  from public.tutor_profiles
  where id = p_profile_id
  for update;

  if not found then
    raise exception 'Tutor profile not found (RECORD_NOT_FOUND)';
  end if;

  if v_profile.last_suspension_op_id = p_operation_id
     and v_profile.verification_status = 'verified' then
    return jsonb_build_object(
      'profile_id', v_profile.id,
      'account_id', v_profile.account_id,
      'verification_status', v_profile.verification_status,
      'suspension_version', v_profile.suspension_version,
      'decision_operation_id', v_profile.last_suspension_op_id,
      'suspended_reason', v_profile.suspended_reason,
      'suspended_at', v_profile.suspended_at,
      'reinstated_at', v_profile.reinstated_at
    );
  end if;

  if v_profile.suspension_version <> p_expected_suspension_version then
    raise exception 'Tutor suspension version conflict (STALE_STATE)';
  end if;

  if v_profile.verification_status <> 'suspended' then
    raise exception 'Tutor profile is not currently suspended (NOT_SUSPENDED)';
  end if;

  update public.tutor_profiles
  set
    verification_status = 'verified',
    reinstated_at = v_now,
    reinstated_by = v_admin_id,
    reinstated_note = v_note,
    suspension_version = v_profile.suspension_version + 1,
    last_suspension_op_id = p_operation_id,
    updated_at = v_now
  where id = v_profile.id
  returning * into v_profile;

  update public.profiles
  set is_tutor = true
  where id = v_profile.account_id;

  return jsonb_build_object(
    'profile_id', v_profile.id,
    'account_id', v_profile.account_id,
    'verification_status', v_profile.verification_status,
    'suspension_version', v_profile.suspension_version,
    'decision_operation_id', v_profile.last_suspension_op_id,
    'suspended_reason', v_profile.suspended_reason,
    'suspended_at', v_profile.suspended_at,
    'reinstated_at', v_profile.reinstated_at
  );
end;
$$;

revoke all on function public.reinstate_tutor_profile(uuid, text, integer, uuid) from public, anon, authenticated;
grant execute on function public.reinstate_tutor_profile(uuid, text, integer, uuid) to authenticated;
