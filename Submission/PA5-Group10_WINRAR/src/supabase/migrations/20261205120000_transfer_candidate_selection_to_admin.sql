-- Migration 15: Transfer UC-16 Candidate Selection Authority from Learner to Administrator
-- Forward-only migration (does not modify historical migrations 1-14).
--
-- Changes:
--   1. Update public.select_tuition_candidate(uuid) so ONLY verified Administrators
--      (public.is_current_user_admin() = true) may select a candidate.
--      Guest, Learner, and Tutor callers are rejected at the database level.
--   2. Reject selection when tuition_requests.recruitment_paused_at is not null.
--   3. Require applicant Tutor to have both profiles.is_tutor = true and
--      tutor_profiles.verification_status = 'verified' (blocks suspended/unverified tutors).
--   4. Preserve Learner ownership (tuition_requests.user_id), Pending reserve pool,
--      Selected vs. Assigned distinction, and candidate_selected audit event payload
--      (with selected_by_admin_id audit field).

create or replace function public.select_tuition_candidate(p_application uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  a public.class_applications;
  r public.tuition_requests;
begin
  if not public.is_current_user_admin() then
    raise exception 'Administrator privileges required';
  end if;

  select * into a from public.class_applications where id = p_application;
  if not found then
    raise exception 'Application unavailable';
  end if;

  select * into r from public.tuition_requests where id = a.request_id for update;
  if not found then
    raise exception 'Request not found';
  end if;

  if r.recruitment_paused_at is not null then
    raise exception 'Recruitment is paused';
  end if;

  select * into a from public.class_applications where id = p_application for update;
  if a.status = 'selected' then
    return;
  end if;

  if r.needs_spec_review
    or r.status <> 'available'
    or a.status <> 'pending'
    or exists (
      select 1 from public.class_applications
      where request_id = r.id and status in ('selected', 'trial_scheduled', 'assigned')
    )
  then
    raise exception 'Candidate no longer eligible';
  end if;

  if not exists (
    select 1
    from public.profiles p
    join public.tutor_profiles tp on tp.account_id = p.id
    where p.id = a.tutor_id
      and p.is_tutor = true
      and tp.verification_status = 'verified'
  ) then
    raise exception 'Tutor approval required';
  end if;

  update public.class_applications
  set status = 'selected', selected_at = now()
  where id = a.id;

  insert into public.tuition_request_events (request_id, application_id, event_type, payload)
  values (
    a.request_id,
    a.id,
    'candidate_selected',
    jsonb_build_object(
      'tutor_id', a.tutor_id,
      'selected_by_admin_id', auth.uid(),
      'selected_at', now(),
      'payment_open_by', now() + interval '24 hours',
      'tuition_amount', r.budget,
      'tuition_unit', r.price_unit,
      'sessions_per_week', r.sessions_per_week,
      'monthly_tuition', public.tuition_monthly_estimate(r.id)
    )
  );
end $$;

revoke all on function public.select_tuition_candidate(uuid) from public, anon;
grant execute on function public.select_tuition_candidate(uuid) to authenticated;
