-- X2 RLS & Access Control Audit Hardening Migration (Migration 7 of 7)
-- Author: Nguyễn Hồ Quang Hiển (Task X2 - RLS & Access Control Audit)
-- Execution order: Runs after all 6 X1 baseline migrations (20261116090000 .. 20261126092000).
-- Remediates all 12 RLS / privilege / storage findings identified during the full 24-table, 3-view,
-- 3-bucket, and RPC security audit across Auth, Tutor, Tuition, Managing & Insurance, and X5 Email.

-- ============================================================================
-- 0. Shared Non-Recursive Admin & Storage Helper Functions (SECURITY DEFINER)
-- ============================================================================
create or replace function public.is_current_user_admin() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.is_admin = true
  )
$$;

revoke all on function public.is_current_user_admin() from public, anon, authenticated;
grant execute on function public.is_current_user_admin() to authenticated, service_role;

create or replace function public.is_credential_storage_path_referenced(
  p_bucket text,
  p_path text
) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tutor_credentials tc
    where tc.storage_bucket = p_bucket
      and tc.storage_path = p_path
  )
$$;

revoke all on function public.is_credential_storage_path_referenced(text, text) from public, anon, authenticated;
grant execute on function public.is_credential_storage_path_referenced(text, text) to authenticated, service_role;

create or replace function public.is_insurance_storage_path_referenced(
  p_path text
) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (select 1 from public.ticket_evidence te where te.storage_path = p_path)
    or exists (select 1 from public.deposit_refunds dr where dr.proof_storage_path = p_path)
    or exists (select 1 from public.payouts pay where pay.proof_storage_path = p_path)
$$;

revoke all on function public.is_insurance_storage_path_referenced(text) from public, anon, authenticated;
grant execute on function public.is_insurance_storage_path_referenced(text) to authenticated, service_role;

-- ============================================================================
-- 1. Auth & Storage: Server-side limits on public 'avatars' bucket + Admin profiles read
-- ============================================================================
update storage.buckets
set
  file_size_limit = 2097152,
  allowed_mime_types = array['image/png', 'image/jpeg']
where id = 'avatars';

drop policy if exists profiles_admin_read on public.profiles;
create policy profiles_admin_read on public.profiles
  for select to authenticated
  using (public.is_current_user_admin());

-- ============================================================================
-- 2. Tutor Domain: Credentials pending-parent guard, is_active toggle,
--    auto-bump review_version trigger, and safe Storage DELETE
-- ============================================================================
grant update (is_active) on public.tutor_credentials to authenticated;

drop policy if exists tutor_credentials_owner_insert on public.tutor_credentials;
create policy tutor_credentials_owner_insert on public.tutor_credentials
  for insert to authenticated
  with check (
    account_id = (select auth.uid())
    and is_active = true
    and storage_path like (select auth.uid())::text || '/%'
    and storage_path !~* '^https?://'
    and (
      (
        application_id is not null
        and revision_id is null
        and exists (
          select 1
          from public.tutor_applications ta
          where ta.id = application_id
            and ta.account_id = (select auth.uid())
            and ta.status = 'pending'
        )
      )
      or (
        revision_id is not null
        and application_id is null
        and exists (
          select 1
          from public.tutor_profile_revisions trv
          join public.tutor_profiles tp on tp.id = trv.tutor_profile_id
          join public.profiles p on p.id = (select auth.uid())
          where trv.id = revision_id
            and trv.account_id = (select auth.uid())
            and trv.status = 'pending'
            and tp.verification_status = 'verified'
            and p.is_tutor = true
            and p.active_role = 'tutor'
        )
      )
    )
  );

drop policy if exists tutor_credentials_owner_update_pending on public.tutor_credentials;
create policy tutor_credentials_owner_update_pending on public.tutor_credentials
  for update to authenticated
  using (
    account_id = (select auth.uid())
    and (
      (
        application_id is not null
        and exists (
          select 1
          from public.tutor_applications ta
          where ta.id = application_id
            and ta.account_id = (select auth.uid())
            and ta.status = 'pending'
        )
      )
      or (
        revision_id is not null
        and exists (
          select 1
          from public.tutor_profile_revisions trv
          join public.tutor_profiles tp on tp.id = trv.tutor_profile_id
          join public.profiles p on p.id = (select auth.uid())
          where trv.id = revision_id
            and trv.account_id = (select auth.uid())
            and trv.status = 'pending'
            and tp.verification_status = 'verified'
            and p.is_tutor = true
            and p.active_role = 'tutor'
        )
      )
    )
  )
  with check (
    account_id = (select auth.uid())
    and (
      (
        application_id is not null
        and exists (
          select 1
          from public.tutor_applications ta
          where ta.id = application_id
            and ta.account_id = (select auth.uid())
            and ta.status = 'pending'
        )
      )
      or (
        revision_id is not null
        and exists (
          select 1
          from public.tutor_profile_revisions trv
          join public.tutor_profiles tp on tp.id = trv.tutor_profile_id
          join public.profiles p on p.id = (select auth.uid())
          where trv.id = revision_id
            and trv.account_id = (select auth.uid())
            and trv.status = 'pending'
            and tp.verification_status = 'verified'
            and p.is_tutor = true
            and p.active_role = 'tutor'
        )
      )
    )
  );

-- Serialize credential INSERT/UPDATE against concurrent Admin approve/reject RPCs by locking
-- the parent application or revision row FOR UPDATE BEFORE statement completion, rejecting any
-- finalized parent (raising exception -> rollback), and atomically bumping review_version.
drop trigger if exists trg_tutor_credentials_bump_revision_version on public.tutor_credentials;
drop function if exists public.bump_revision_version_on_credential_change();

create or replace function public.guard_and_bump_parent_on_credential_change() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent_status text;
  v_profile_status text;
begin
  if tg_op = 'UPDATE' then
    if new.application_id is distinct from old.application_id
       or new.revision_id is distinct from old.revision_id
       or new.account_id is distinct from old.account_id then
      raise exception 'Cannot reassign tutor credential parent or account';
    end if;
  end if;

  if new.revision_id is not null then
    select trv.status, tp.verification_status
      into v_parent_status, v_profile_status
    from public.tutor_profile_revisions trv
    join public.tutor_profiles tp on tp.id = trv.tutor_profile_id
    where trv.id = new.revision_id
      and trv.account_id = new.account_id
    for update of trv;

    if not found or v_parent_status is distinct from 'pending' then
      raise exception 'Cannot modify credentials for a finalized or missing tutor profile revision';
    end if;

    if v_profile_status is distinct from 'verified' then
      raise exception 'Cannot modify revision credentials for a suspended or unverified tutor profile';
    end if;

    if tg_op = 'INSERT' or new.is_active is distinct from old.is_active then
      update public.tutor_profile_revisions
      set updated_at = now()
      where id = new.revision_id
        and status = 'pending';

      if not found then
        raise exception 'Cannot modify credentials for a finalized tutor profile revision';
      end if;
    end if;
  elsif new.application_id is not null then
    select ta.status
      into v_parent_status
    from public.tutor_applications ta
    where ta.id = new.application_id
      and ta.account_id = new.account_id
    for update;

    if not found or v_parent_status is distinct from 'pending' then
      raise exception 'Cannot modify credentials for a finalized or missing tutor application';
    end if;

    if tg_op = 'INSERT' or new.is_active is distinct from old.is_active then
      update public.tutor_applications
      set review_version = review_version + 1,
          updated_at = now()
      where id = new.application_id
        and status = 'pending';

      if not found then
        raise exception 'Cannot modify credentials for a finalized tutor application';
      end if;
    end if;
  end if;

  return new;
end $$;

revoke all on function public.guard_and_bump_parent_on_credential_change() from public, anon, authenticated;

drop trigger if exists trg_tutor_credentials_guard_and_bump_parent on public.tutor_credentials;
create trigger trg_tutor_credentials_guard_and_bump_parent
  before insert or update on public.tutor_credentials
  for each row execute function public.guard_and_bump_parent_on_credential_change();

-- Safe Storage DELETE on tutor-credentials: only allow deleting unreferenced (orphan) uploads.
-- Referenced credentials (pending or finalized) cannot be deleted directly from Storage and
-- must go through controlled metadata deactivation (UPDATE is_active = false -> review_version bump).
drop policy if exists "Tutors delete unfinalized own credentials" on storage.objects;
drop policy if exists "Tutors delete unreferenced own credentials" on storage.objects;
drop function if exists public.is_credential_storage_path_finalized(text, text);

create policy "Tutors delete unreferenced own credentials"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'tutor-credentials'
  and name like (select auth.uid())::text || '/%'
  and not public.is_credential_storage_path_referenced('tutor-credentials', name)
);

-- ============================================================================
-- 3. Tutor Domain: Dual-Role (active_role = 'tutor') & Verified Isolation,
--    block verified re-applications (keep suspended exception),
--    sync suspension -> profiles.is_tutor = false, and guard revision approval
-- ============================================================================
drop policy if exists tutor_applications_owner_insert on public.tutor_applications;
create policy tutor_applications_owner_insert on public.tutor_applications
  for insert to authenticated
  with check (
    account_id = (select auth.uid())
    and status = 'pending'
    and not exists (
      select 1
      from public.tutor_profiles tp
      where tp.account_id = (select auth.uid())
        and tp.verification_status = 'verified'
    )
  );

drop policy if exists tutor_profiles_owner_update on public.tutor_profiles;
create policy tutor_profiles_owner_update on public.tutor_profiles
  for update to authenticated
  using (
    account_id = (select auth.uid())
    and verification_status = 'verified'
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_tutor = true
        and p.active_role = 'tutor'
    )
  )
  with check (
    account_id = (select auth.uid())
    and verification_status = 'verified'
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_tutor = true
        and p.active_role = 'tutor'
    )
  );

drop policy if exists tutor_revisions_owner_insert on public.tutor_profile_revisions;
create policy tutor_revisions_owner_insert on public.tutor_profile_revisions
  for insert to authenticated
  with check (
    account_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1
      from public.tutor_profiles tp
      where tp.id = tutor_profile_id
        and tp.account_id = (select auth.uid())
        and tp.verification_status = 'verified'
    )
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_tutor = true
        and p.active_role = 'tutor'
    )
  );

drop policy if exists tutor_revisions_owner_update_pending on public.tutor_profile_revisions;
create policy tutor_revisions_owner_update_pending on public.tutor_profile_revisions
  for update to authenticated
  using (
    account_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1
      from public.tutor_profiles tp
      where tp.id = tutor_profile_id
        and tp.account_id = (select auth.uid())
        and tp.verification_status = 'verified'
    )
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_tutor = true
        and p.active_role = 'tutor'
    )
  )
  with check (
    account_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1
      from public.tutor_profiles tp
      where tp.id = tutor_profile_id
        and tp.account_id = (select auth.uid())
        and tp.verification_status = 'verified'
    )
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_tutor = true
        and p.active_role = 'tutor'
    )
  );

-- Synchronize tutor suspension atomically back to public.profiles so a suspended tutor
-- immediately loses active tutor privileges (profiles.is_tutor = false, active_role = 'learner').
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
  end if;
  return null;
end $$;

revoke all on function public.sync_tutor_suspension_to_profile() from public, anon, authenticated;

drop trigger if exists trg_tutor_profiles_sync_suspension on public.tutor_profiles;
create trigger trg_tutor_profiles_sync_suspension
  after insert or update of verification_status on public.tutor_profiles
  for each row execute function public.sync_tutor_suspension_to_profile();

-- Backfill any tutors already marked 'suspended' prior to Migration 7 so profiles.is_tutor
-- and active_role immediately converge with tutor_profiles.verification_status.
update public.profiles p
set
  is_tutor = false,
  active_role = 'learner'
from public.tutor_profiles tp
where tp.account_id = p.id
  and tp.verification_status = 'suspended'
  and (p.is_tutor = true or p.active_role <> 'learner');

-- Harden approve_tutor_profile_revision() to block approving revisions for suspended tutor profiles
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

  perform 1
  from public.tutor_profiles tp
  where tp.id = v_rev.tutor_profile_id
    and tp.account_id = v_rev.account_id
    and tp.verification_status = 'verified'
  for update;

  if not found then
    raise exception 'Cannot approve revision for a suspended or missing tutor profile';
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

-- Admin-only RPC to verify or reject tutor payout accounts (avoids exposing column UPDATE(verification_status) to authenticated)
create or replace function public.review_tutor_payout_account(
  p_payout_account_id uuid,
  p_status text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_updated_id uuid;
begin
  if v_admin_id is null or not exists (
    select 1 from public.profiles where id = v_admin_id and is_admin = true
  ) then
    raise exception 'Admin privileges required';
  end if;

  if p_status not in ('verified', 'rejected') then
    raise exception 'Invalid payout account review status';
  end if;

  update public.tutor_payout_accounts
  set
    verification_status = p_status,
    updated_at = now()
  where id = p_payout_account_id
  returning id into v_updated_id;

  if v_updated_id is null then
    raise exception 'Tutor payout account not found';
  end if;

  return v_updated_id;
end;
$$;

revoke all on function public.review_tutor_payout_account(uuid, text) from public, anon, authenticated;
grant execute on function public.review_tutor_payout_account(uuid, text) to authenticated, service_role;

-- ============================================================================
-- 4. Tuition Domain: Enforce not needs_spec_review on slots_read & applications_insert,
--    and grant Admin SELECT visibility for UC-22 dispute arbitration
-- ============================================================================
drop policy if exists slots_read on public.availability_slots;
create policy slots_read on public.availability_slots
  for select to anon, authenticated using (
    exists (
      select 1
      from public.tuition_requests r
      where r.id = request_id
        and (
          (not r.needs_spec_review and r.status in ('available', 'in_trial'))
          or r.user_id = (select auth.uid())
          or public.has_tuition_application(r.id)
        )
    )
  );

drop policy if exists slots_admin_read on public.availability_slots;
create policy slots_admin_read on public.availability_slots
  for select to authenticated
  using (public.is_current_user_admin());

drop policy if exists applications_insert on public.class_applications;
create policy applications_insert on public.class_applications
  for insert to authenticated with check (
    tutor_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and is_tutor = true and active_role = 'tutor'
    )
    and exists (
      select 1 from public.tuition_requests
      where id = request_id
        and status = 'available'
        and not needs_spec_review
        and user_id <> (select auth.uid())
    )
  );

drop policy if exists requests_admin_read on public.tuition_requests;
create policy requests_admin_read on public.tuition_requests
  for select to authenticated
  using (public.is_current_user_admin());

drop policy if exists private_admin_read on public.tuition_request_private_details;
create policy private_admin_read on public.tuition_request_private_details
  for select to authenticated
  using (public.is_current_user_admin());

drop policy if exists applications_admin_read on public.class_applications;
create policy applications_admin_read on public.class_applications
  for select to authenticated
  using (public.is_current_user_admin());

-- ============================================================================
-- 5. Managing & Insurance Domain:
--    - Dual-role guard on schedule_reports INSERT
--    - Isolate Tutor-only financial tables (payment_obligations, payment_sessions,
--      payment_ledger, deposit_refunds, payouts) from Learners
--    - Lock ticket_evidence INSERT to active tickets & user storage prefix
--    - Block Tutor PII reads in get_released_engagement_contact() after cancellation
--    - Enable Admin User-JWT arbitration/settlement writes without service_role
--    - Safe DELETE on insurance-evidence bucket for unreferenced orphan files
-- ============================================================================
drop policy if exists schedule_reports_selected_tutor_insert on public.schedule_reports;
create policy schedule_reports_selected_tutor_insert on public.schedule_reports
  for insert to authenticated with check (
    reported_by = (select auth.uid())
    and status = 'submitted'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_tutor = true and p.active_role = 'tutor'
    )
    and exists (
      select 1 from public.class_engagements ce
      where ce.id = engagement_id
        and ce.tutor_id = (select auth.uid())
        and ce.status <> 'cancelled'
    )
  );

-- Narrow Tutor-side brokerage fee, deposit & payout tables strictly to verified Tutor in Tutor Mode + Admin
drop policy if exists obligations_participant_or_admin_select on public.payment_obligations;
drop policy if exists obligations_tutor_or_admin_select on public.payment_obligations;
create policy obligations_tutor_or_admin_select on public.payment_obligations
  for select to authenticated using (
    (
      exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid())
          and p.is_tutor = true
          and p.active_role = 'tutor'
      )
      and exists (
        select 1 from public.class_engagements ce
        where ce.id = engagement_id and ce.tutor_id = (select auth.uid())
      )
    )
    or public.is_current_user_admin()
  );

drop policy if exists sessions_participant_or_admin_select on public.payment_sessions;
drop policy if exists sessions_tutor_or_admin_select on public.payment_sessions;
create policy sessions_tutor_or_admin_select on public.payment_sessions
  for select to authenticated using (
    (
      exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid())
          and p.is_tutor = true
          and p.active_role = 'tutor'
      )
      and exists (
        select 1
        from public.payment_obligations po
        join public.class_engagements ce on ce.id = po.engagement_id
        where po.id = obligation_id and ce.tutor_id = (select auth.uid())
      )
    )
    or public.is_current_user_admin()
  );

drop policy if exists ledger_participant_or_admin_select on public.payment_ledger;
drop policy if exists ledger_tutor_or_admin_select on public.payment_ledger;
create policy ledger_tutor_or_admin_select on public.payment_ledger
  for select to authenticated using (
    (
      exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid())
          and p.is_tutor = true
          and p.active_role = 'tutor'
      )
      and exists (
        select 1
        from public.payment_obligations po
        join public.class_engagements ce on ce.id = po.engagement_id
        where po.id = obligation_id and ce.tutor_id = (select auth.uid())
      )
    )
    or public.is_current_user_admin()
  );

drop policy if exists deposit_refunds_participant_or_admin_select on public.deposit_refunds;
drop policy if exists deposit_refunds_tutor_or_admin_select on public.deposit_refunds;
create policy deposit_refunds_tutor_or_admin_select on public.deposit_refunds
  for select to authenticated using (
    (
      exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid())
          and p.is_tutor = true
          and p.active_role = 'tutor'
      )
      and exists (
        select 1 from public.class_engagements ce
        where ce.id = engagement_id and ce.tutor_id = (select auth.uid())
      )
    )
    or public.is_current_user_admin()
  );

drop policy if exists payouts_participant_or_admin_select on public.payouts;
drop policy if exists payouts_tutor_or_admin_select on public.payouts;
create policy payouts_tutor_or_admin_select on public.payouts
  for select to authenticated using (
    (
      exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid())
          and p.is_tutor = true
          and p.active_role = 'tutor'
      )
      and exists (
        select 1
        from public.arbitration_decisions ad
        join public.support_tickets st on st.id = ad.ticket_id
        join public.class_engagements ce on ce.id = st.engagement_id
        where ad.id = decision_id and ce.tutor_id = (select auth.uid())
      )
    )
    or public.is_current_user_admin()
  );

-- Lock support_tickets INSERT status = 'open' and ticket_evidence INSERT to active tickets + prefix
drop policy if exists support_tickets_participant_insert on public.support_tickets;
create policy support_tickets_participant_insert on public.support_tickets
  for insert to authenticated with check (
    opened_by = (select auth.uid())
    and status = 'open'
    and exists (
      select 1 from public.class_engagements ce
      where ce.id = engagement_id
        and (ce.learner_id = (select auth.uid()) or ce.tutor_id = (select auth.uid()))
    )
  );

drop policy if exists ticket_evidence_participant_insert on public.ticket_evidence;
create policy ticket_evidence_participant_insert on public.ticket_evidence
  for insert to authenticated with check (
    uploaded_by = (select auth.uid())
    and storage_path like (select auth.uid())::text || '/%'
    and storage_path !~* '^https?://'
    and exists (
      select 1
      from public.support_tickets st
      join public.class_engagements ce on ce.id = st.engagement_id
      where st.id = ticket_id
        and st.status in ('open', 'under_review', 'awaiting_evidence')
        and (ce.learner_id = (select auth.uid()) or ce.tutor_id = (select auth.uid()))
    )
  );

-- Admin-only User-JWT write grants & RLS for UC-22 arbitration & manual settlement
grant update (status, updated_at) on public.support_tickets to authenticated;
drop policy if exists support_tickets_admin_update on public.support_tickets;
create policy support_tickets_admin_update on public.support_tickets
  for update to authenticated
  using (public.is_current_user_admin())
  with check (public.is_current_user_admin());

grant update (status, updated_at) on public.insurance_claims to authenticated;
drop policy if exists insurance_claims_admin_update on public.insurance_claims;
create policy insurance_claims_admin_update on public.insurance_claims
  for update to authenticated
  using (public.is_current_user_admin())
  with check (public.is_current_user_admin());

grant insert (ticket_id, decided_by, outcome, reason, decided_at)
  on public.arbitration_decisions to authenticated;
drop policy if exists arbitration_decisions_admin_insert on public.arbitration_decisions;
create policy arbitration_decisions_admin_insert on public.arbitration_decisions
  for insert to authenticated
  with check (
    public.is_current_user_admin()
    and decided_by = (select auth.uid())
  );

grant insert (
  decision_id, kind, amount_vnd, status,
  transfer_reference, proof_storage_path, processed_by, completed_at
), update (
  status, transfer_reference, proof_storage_path, processed_by, completed_at, updated_at
) on public.payouts to authenticated;

drop policy if exists payouts_admin_insert on public.payouts;
create policy payouts_admin_insert on public.payouts
  for insert to authenticated
  with check (public.is_current_user_admin());

drop policy if exists payouts_admin_update on public.payouts;
create policy payouts_admin_update on public.payouts
  for update to authenticated
  using (public.is_current_user_admin())
  with check (public.is_current_user_admin());

grant update (
  approved_amount_vnd, return_due_at, status,
  transfer_reference, proof_storage_path, processed_by, completed_at, updated_at
) on public.deposit_refunds to authenticated;

drop policy if exists deposit_refunds_admin_update on public.deposit_refunds;
create policy deposit_refunds_admin_update on public.deposit_refunds
  for update to authenticated
  using (public.is_current_user_admin())
  with check (public.is_current_user_admin());

-- Harden get_released_engagement_contact(): stop releasing Learner PII to Tutor once engagement is cancelled
create or replace function public.get_released_engagement_contact(p_engagement_id uuid)
returns table (
  engagement_id uuid,
  tuition_request_id uuid,
  learner_display_name text,
  learner_contact_phone text,
  full_address text,
  contact_released_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
  v_is_admin boolean := false;
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;

  select exists (
    select 1 from public.profiles where id = v_caller and is_admin = true
  ) into v_is_admin;

  return query
  select
    ce.id as engagement_id,
    ce.tuition_request_id,
    lp.display_name as learner_display_name,
    lp.contact_phone as learner_contact_phone,
    coalesce(pd.full_address, '') as full_address,
    ce.contact_released_at
  from public.class_engagements ce
  join public.tuition_requests tr
    on tr.id = ce.tuition_request_id
   and tr.user_id = ce.learner_id
  join public.class_applications ca
    on ca.id = ce.selected_application_id
   and ca.request_id = ce.tuition_request_id
   and ca.tutor_id = ce.tutor_id
  join public.profiles lp on lp.id = tr.user_id
  left join public.tuition_request_private_details pd on pd.request_id = tr.id
  where ce.id = p_engagement_id
    and (
      v_is_admin
      or tr.user_id = v_caller
      or (
        ca.tutor_id = v_caller
        and ce.contact_released_at is not null
        and ce.status <> 'cancelled'
      )
    );
end;
$$;

revoke all on function public.get_released_engagement_contact(uuid) from public, anon, authenticated;
grant execute on function public.get_released_engagement_contact(uuid) to authenticated, service_role;

-- Safe DELETE on insurance-evidence bucket: only allow deleting unreferenced files under own prefix
drop policy if exists "Users delete unreferenced own insurance evidence" on storage.objects;
create policy "Users delete unreferenced own insurance evidence"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'insurance-evidence'
  and name like (select auth.uid())::text || '/%'
  and not public.is_insurance_storage_path_referenced(name)
);

-- Harden UC-11 tutor_schedule_overview: enforce verified Tutor Mode (is_tutor = true,
-- active_role = 'tutor', tutor_profiles.verification_status = 'verified') per UC-11 spec.
create or replace view public.tutor_schedule_overview
with (security_invoker = false, security_barrier = true) as
select
  ce.id as engagement_id,
  ce.tuition_request_id,
  ce.selected_application_id,
  ce.tutor_id,
  ce.learner_id,
  lp.display_name as learner_display_name,
  tr.title as class_title,
  tr.subject,
  tr.learning_mode,
  tr.schedule_type,
  ce.sessions_per_week,
  ce.session_duration_minutes as session_minutes,
  ce.status as engagement_status,
  ce.payment_plan,
  ce.commission_rate,
  ce.official_start_date,
  ce.contact_released_at,
  sr.id as schedule_report_id,
  sr.report_kind,
  sr.weekly_weekdays,
  sr.weekly_slots,
  sr.first_trial_start_at,
  sr.first_trial_end_at,
  sr.reported_at as schedule_reported_at,
  coalesce(av.request_availability_slots, '[]'::jsonb) as request_availability_slots,
  tr.grade
from public.class_engagements ce
join public.tuition_requests tr
  on tr.id = ce.tuition_request_id
 and tr.user_id = ce.learner_id
join public.class_applications ca
  on ca.id = ce.selected_application_id
 and ca.request_id = ce.tuition_request_id
 and ca.tutor_id = ce.tutor_id
join public.profiles lp on lp.id = tr.user_id
left join lateral (
  select r.*
  from public.schedule_reports r
  where r.engagement_id = ce.id and r.status = 'submitted'
  order by r.reported_at desc, r.created_at desc, r.id desc
  limit 1
) sr on true
left join lateral (
  select jsonb_agg(
    jsonb_build_object(
      'day_of_week', s.day_of_week,
      'start_time', to_char(s.start_time, 'HH24:MI'),
      'end_time', to_char(s.end_time, 'HH24:MI')
    )
    order by
      array_position(
        array['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
        s.day_of_week
      ),
      s.start_time,
      s.end_time
  ) as request_availability_slots
  from public.availability_slots s
  where s.request_id = tr.id
) av on true
where ca.tutor_id = (select auth.uid())
  and exists (
    select 1
    from public.profiles tp_self
    join public.tutor_profiles tp on tp.account_id = tp_self.id
    where tp_self.id = (select auth.uid())
      and tp_self.is_tutor = true
      and tp_self.active_role = 'tutor'
      and tp.verification_status = 'verified'
  );

revoke all on public.tutor_schedule_overview from public, anon, authenticated;
grant select on public.tutor_schedule_overview to authenticated;
