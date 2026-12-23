-- X1 Shared Database Foundation (Migration 1 of 3): Tutor Profile, Verification, AI CV & Payout Accounts
-- Consolidates Trọng Nhân's PA4 proposal (docs/analysis-and-design/pa4_tutor_profile_schedule_schema_proposal.md)
-- Execution order: Runs after Auth migrations (20261116090000, 20261123180000) and before Tuition/Insurance.
-- Note: Baseline least-privilege grants and RLS are enabled here; full role-matrix RLS verification follows in X2.

-- ============================================================================
-- 1. public.tutor_applications (UC-07 / UC-08 / UC-09)
-- ============================================================================
create table public.tutor_applications (
  id uuid primary key default gen_random_uuid(),
  application_code text not null unique,
  account_id uuid not null references public.profiles(id) on delete cascade,
  client_submission_id uuid,
  declared_full_name text not null,
  application_phone text not null,
  application_email text not null,
  gender text check (gender is null or gender in ('male', 'female', 'other', 'prefer_not_to_say')),
  applicant_group text not null check (applicant_group in ('student', 'professional')),
  institution text not null,
  academic_details text not null,
  proposed_subjects text[] not null default '{}',
  proposed_grade_levels text[] not null default '{}' check (
    proposed_grade_levels <@ array[
      'grade_1','grade_2','grade_3','grade_4','grade_5','grade_6',
      'grade_7','grade_8','grade_9','grade_10','grade_11','grade_12',
      'university','other'
    ]
  ),
  proposed_hourly_rate_vnd bigint not null check (proposed_hourly_rate_vnd > 0),
  teaching_formats text[] not null default '{}' check (teaching_formats <@ array['online', 'in_person']),
  teaching_areas text[] not null default '{}',
  bio text not null,
  teaching_methods text not null,
  strengths text not null default '',
  has_experience boolean not null default false,
  experience_workplace text,
  experience_period text,
  experience_summary text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_version integer not null default 1 check (review_version >= 1),
  decision_operation_id uuid,
  reviewer_id uuid references public.profiles(id) on delete restrict,
  reviewed_at timestamptz,
  rejection_feedback text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tutor_applications_formats_areas_check check (
    coalesce(array_length(teaching_formats, 1), 0) > 0
    and (
      ('in_person' = any(teaching_formats) and coalesce(array_length(teaching_areas, 1), 0) > 0)
      or (not ('in_person' = any(teaching_formats)) and coalesce(array_length(teaching_areas, 1), 0) = 0)
    )
  ),
  constraint tutor_applications_rejection_feedback_check check (
    status <> 'rejected' or coalesce(trim(rejection_feedback), '') <> ''
  ),
  constraint tutor_applications_professional_experience_check check (
    applicant_group <> 'professional'
    or not has_experience
    or (coalesce(trim(experience_workplace), '') <> '' and coalesce(trim(experience_period), '') <> '')
  ),
  constraint tutor_applications_id_account_unique unique (id, account_id)
);

create unique index tutor_applications_one_pending_per_account
  on public.tutor_applications (account_id)
  where status = 'pending';

create unique index tutor_applications_client_submission_unique
  on public.tutor_applications (account_id, client_submission_id)
  where client_submission_id is not null;

create unique index tutor_applications_decision_operation_unique
  on public.tutor_applications (id, decision_operation_id)
  where decision_operation_id is not null;

create index tutor_applications_admin_pending_queue
  on public.tutor_applications (status, created_at asc)
  where status = 'pending';

-- ============================================================================
-- 2. public.tutor_profiles (UC-09 / UC-10)
-- ============================================================================
create table public.tutor_profiles (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null unique references public.profiles(id) on delete restrict,
  verification_status text not null default 'verified' check (verification_status in ('verified', 'suspended')),
  current_application_id uuid,
  verified_at timestamptz,
  verified_by uuid references public.profiles(id) on delete restrict,
  is_public boolean not null default true,
  hourly_rate_vnd bigint not null check (hourly_rate_vnd > 0),
  teaching_formats text[] not null default '{}' check (teaching_formats <@ array['online', 'in_person']),
  teaching_areas text[] not null default '{}',
  draft_teaching_areas text[] not null default '{}',
  last_immediate_save_op_id uuid,
  approved_applicant_group text not null check (approved_applicant_group in ('student', 'professional')),
  approved_institution text not null,
  approved_academic_details text not null,
  approved_subjects text[] not null default '{}',
  approved_grade_levels text[] not null default '{}' check (
    approved_grade_levels <@ array[
      'grade_1','grade_2','grade_3','grade_4','grade_5','grade_6',
      'grade_7','grade_8','grade_9','grade_10','grade_11','grade_12',
      'university','other'
    ]
  ),
  approved_bio text not null,
  approved_teaching_methods text not null,
  approved_strengths text not null default '',
  approved_has_experience boolean not null default false,
  approved_experience_workplace text,
  approved_experience_period text,
  approved_experience_summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tutor_profiles_formats_areas_check check (
    coalesce(array_length(teaching_formats, 1), 0) > 0
    and (
      ('in_person' = any(teaching_formats) and coalesce(array_length(teaching_areas, 1), 0) > 0)
      or (not ('in_person' = any(teaching_formats)) and coalesce(array_length(teaching_areas, 1), 0) = 0)
    )
  ),
  constraint tutor_profiles_id_account_unique unique (id, account_id),
  constraint tutor_profiles_current_application_account_fk
    foreign key (current_application_id, account_id)
    references public.tutor_applications(id, account_id)
    on delete restrict
);

create index tutor_profiles_approved_subjects_gin on public.tutor_profiles using gin (approved_subjects);
create index tutor_profiles_approved_grade_levels_gin on public.tutor_profiles using gin (approved_grade_levels);
create index tutor_profiles_teaching_formats_gin on public.tutor_profiles using gin (teaching_formats);
create index tutor_profiles_teaching_areas_gin on public.tutor_profiles using gin (teaching_areas);
create index tutor_profiles_public_rate_idx
  on public.tutor_profiles (hourly_rate_vnd)
  where is_public = true and verification_status = 'verified';

-- ============================================================================
-- 3. public.tutor_profile_revisions (UC-07 1e / UC-10)
-- ============================================================================
create table public.tutor_profile_revisions (
  id uuid primary key default gen_random_uuid(),
  tutor_profile_id uuid not null references public.tutor_profiles(id) on delete cascade,
  account_id uuid not null references public.profiles(id) on delete cascade,
  revision_kind text not null check (revision_kind in ('profile_update', 'credential_update', 'combined')),
  review_version integer not null default 1 check (review_version >= 1),
  last_operation_id uuid,
  proposed_applicant_group text check (
    proposed_applicant_group is null or proposed_applicant_group in ('student', 'professional')
  ),
  proposed_declared_full_name text,
  proposed_gender text check (
    proposed_gender is null or proposed_gender in ('male', 'female', 'other', 'prefer_not_to_say')
  ),
  proposed_institution text,
  proposed_academic_details text,
  proposed_subjects text[] not null default '{}',
  proposed_grade_levels text[] not null default '{}' check (
    proposed_grade_levels <@ array[
      'grade_1','grade_2','grade_3','grade_4','grade_5','grade_6',
      'grade_7','grade_8','grade_9','grade_10','grade_11','grade_12',
      'university','other'
    ]
  ),
  proposed_bio text not null,
  proposed_teaching_methods text not null,
  proposed_strengths text not null default '',
  proposed_has_experience boolean not null default false,
  proposed_experience_workplace text,
  proposed_experience_period text,
  proposed_experience_summary text,
  submitted_rate_snapshot_vnd bigint check (submitted_rate_snapshot_vnd is null or submitted_rate_snapshot_vnd > 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decision_operation_id uuid,
  reviewer_id uuid references public.profiles(id) on delete restrict,
  reviewed_at timestamptz,
  rejection_feedback text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tutor_profile_revisions_id_account_unique unique (id, account_id),
  constraint tutor_profile_revisions_rejection_feedback_check check (
    status <> 'rejected' or coalesce(trim(rejection_feedback), '') <> ''
  ),
  constraint tutor_profile_revisions_professional_experience_check check (
    coalesce(proposed_applicant_group, '') <> 'professional'
    or not proposed_has_experience
    or (
      coalesce(trim(proposed_experience_workplace), '') <> ''
      and coalesce(trim(proposed_experience_period), '') <> ''
    )
  ),
  constraint tutor_profile_revisions_profile_account_fk
    foreign key (tutor_profile_id, account_id)
    references public.tutor_profiles(id, account_id)
    on delete cascade
);

create function public.bump_tutor_profile_revision_version() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if old.status = 'pending' and new.status = 'pending' then
    new.review_version := old.review_version + 1;
    new.updated_at := now();
  end if;
  return new;
end $$;

revoke all on function public.bump_tutor_profile_revision_version() from public, anon, authenticated;

create trigger trg_tutor_profile_revision_bump_version
  before update on public.tutor_profile_revisions
  for each row execute function public.bump_tutor_profile_revision_version();

create unique index tutor_profile_revisions_one_pending_per_profile
  on public.tutor_profile_revisions (tutor_profile_id)
  where status = 'pending';

create unique index tutor_profile_revisions_last_operation_unique
  on public.tutor_profile_revisions (account_id, last_operation_id)
  where last_operation_id is not null;

create unique index tutor_profile_revisions_decision_operation_unique
  on public.tutor_profile_revisions (id, decision_operation_id)
  where decision_operation_id is not null;

create index tutor_profile_revisions_admin_pending_queue
  on public.tutor_profile_revisions (status, created_at asc)
  where status = 'pending';

-- ============================================================================
-- 4. public.tutor_credentials (Immutable Private Evidence Metadata)
-- ============================================================================
create table public.tutor_credentials (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.profiles(id) on delete cascade,
  application_id uuid,
  revision_id uuid,
  category text not null check (
    category in (
      'cccd_front', 'cccd_back', 'student_card', 'enrollment_cert',
      'transcript', 'academic_material', 'degree_cert', 'employment_proof',
      'experience_proof', 'new_subject_proof'
    )
  ),
  target_subjects text[] not null default '{}',
  file_name text not null,
  mime_type text not null check (mime_type in ('application/pdf', 'image/png', 'image/jpeg')),
  file_size_bytes integer not null check (file_size_bytes between 1 and 10485760),
  checksum_sha256 text,
  storage_provider text not null default 'supabase' check (storage_provider in ('supabase', 'cloudflare_r2')),
  storage_bucket text not null default 'tutor-credentials',
  storage_path text not null unique,
  upload_operation_id uuid,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint tutor_credentials_parent_xor check (
    (application_id is not null) <> (revision_id is not null)
  ),
  constraint tutor_credentials_application_account_fk
    foreign key (application_id, account_id)
    references public.tutor_applications(id, account_id)
    on delete cascade,
  constraint tutor_credentials_revision_account_fk
    foreign key (revision_id, account_id)
    references public.tutor_profile_revisions(id, account_id)
    on delete cascade,
  constraint tutor_credentials_storage_path_namespace check (
    coalesce(trim(storage_bucket), '') <> ''
    and storage_path like account_id::text || '/%'
    and storage_path !~* '^https?://'
  )
);

create index tutor_credentials_application_idx
  on public.tutor_credentials (application_id)
  where application_id is not null;

create index tutor_credentials_revision_idx
  on public.tutor_credentials (revision_id)
  where revision_id is not null;

-- ============================================================================
-- 5. public.tutor_ai_cv_generations (AI-02 / X4)
-- ============================================================================
create table public.tutor_ai_cv_generations (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.profiles(id) on delete cascade,
  tutor_profile_id uuid,
  application_id uuid,
  revision_id uuid,
  source_context text not null check (source_context in ('onboarding', 'profile_edit')),
  raw_notes text not null check (char_length(raw_notes) between 10 and 5000),
  input_context jsonb not null default '{}'::jsonb,
  generated_output jsonb,
  model_name text not null,
  prompt_version text not null,
  status text not null default 'pending' check (status in ('pending', 'succeeded', 'failed', 'applied', 'discarded')),
  error_code text,
  error_message text,
  latency_ms integer check (latency_ms is null or latency_ms >= 0),
  token_usage jsonb,
  applied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tutor_ai_cv_profile_account_fk
    foreign key (tutor_profile_id, account_id)
    references public.tutor_profiles(id, account_id)
    on delete set null (tutor_profile_id),
  constraint tutor_ai_cv_application_account_fk
    foreign key (application_id, account_id)
    references public.tutor_applications(id, account_id)
    on delete set null (application_id),
  constraint tutor_ai_cv_revision_account_fk
    foreign key (revision_id, account_id)
    references public.tutor_profile_revisions(id, account_id)
    on delete set null (revision_id)
);

create index tutor_ai_cv_generations_account_recent_idx
  on public.tutor_ai_cv_generations (account_id, created_at desc);

-- ============================================================================
-- 6. public.tutor_payout_accounts (Shared with Managing & Insurance Refunds)
-- ============================================================================
create table public.tutor_payout_accounts (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.profiles(id) on delete restrict,
  bank_code text not null,
  bank_name text not null,
  account_number_last4 text not null check (char_length(account_number_last4) = 4),
  account_number_ref text not null,
  account_holder_name text not null,
  verification_status text not null default 'pending' check (
    verification_status in ('pending', 'verified', 'rejected')
  ),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index tutor_payout_accounts_one_default_per_account
  on public.tutor_payout_accounts (account_id)
  where is_default = true;

create function public.guard_tutor_payout_account_update() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  v_bank_changed boolean := (
    new.bank_code is distinct from old.bank_code
    or new.bank_name is distinct from old.bank_name
    or new.account_number_last4 is distinct from old.account_number_last4
    or new.account_number_ref is distinct from old.account_number_ref
    or new.account_holder_name is distinct from old.account_holder_name
  );
begin
  if new.account_id is distinct from old.account_id then
    raise exception 'Payout account ownership cannot be transferred';
  end if;

  if old.verification_status = 'verified' and v_bank_changed then
    raise exception 'Verified payout account bank details are immutable; add a new payout account for re-verification';
  end if;

  if current_user = 'authenticated' and old.verification_status = 'rejected' and v_bank_changed then
    new.verification_status := 'pending';
  end if;

  new.updated_at := now();
  return new;
end $$;

revoke all on function public.guard_tutor_payout_account_update() from public, anon, authenticated;

create trigger trg_tutor_payout_account_update
  before update on public.tutor_payout_accounts
  for each row execute function public.guard_tutor_payout_account_update();

-- ============================================================================
-- 7. Security-Barrier View: public.public_tutors (Landing, Search & AI Chatbot)
-- ============================================================================
create or replace view public.public_tutors
with (security_invoker = false, security_barrier = true) as
select
  tp.id as profile_id,
  tp.account_id,
  pti.display_name,
  pti.avatar_url,
  tp.approved_applicant_group,
  tp.approved_institution,
  tp.approved_academic_details,
  tp.hourly_rate_vnd,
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
  tp.updated_at
from public.tutor_profiles tp
join public.public_tutor_identities pti on pti.id = tp.account_id
where tp.is_public = true
  and tp.verification_status = 'verified';

revoke all on public.public_tutors from public, anon, authenticated;
grant select on public.public_tutors to anon, authenticated;

-- ============================================================================
-- 8. Atomic Admin Approval RPC: approve_tutor_application (elevates profiles.is_tutor)
-- ============================================================================
create or replace function public.approve_tutor_application(
  p_application_id uuid,
  p_review_version integer,
  p_decision_operation_id uuid default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_app public.tutor_applications;
  v_profile_id uuid;
begin
  if v_admin_id is null or not exists (
    select 1 from public.profiles where id = v_admin_id and is_admin = true
  ) then
    raise exception 'Admin privileges required';
  end if;

  select * into v_app
  from public.tutor_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'Tutor application not found';
  end if;

  if p_decision_operation_id is not null and v_app.decision_operation_id = p_decision_operation_id and v_app.status = 'approved' then
    select id into v_profile_id from public.tutor_profiles where account_id = v_app.account_id;
    return v_profile_id;
  end if;

  if v_app.status <> 'pending' then
    raise exception 'Only pending applications can be approved';
  end if;

  if v_app.review_version <> p_review_version then
    raise exception 'Application review_version conflict';
  end if;

  update public.tutor_applications
  set
    status = 'approved',
    decision_operation_id = coalesce(p_decision_operation_id, decision_operation_id),
    reviewer_id = v_admin_id,
    reviewed_at = now(),
    rejection_feedback = null,
    updated_at = now()
  where id = v_app.id;

  insert into public.tutor_profiles (
    account_id,
    verification_status,
    current_application_id,
    verified_at,
    verified_by,
    is_public,
    hourly_rate_vnd,
    teaching_formats,
    teaching_areas,
    approved_applicant_group,
    approved_institution,
    approved_academic_details,
    approved_subjects,
    approved_grade_levels,
    approved_bio,
    approved_teaching_methods,
    approved_strengths,
    approved_has_experience,
    approved_experience_workplace,
    approved_experience_period,
    approved_experience_summary
  ) values (
    v_app.account_id,
    'verified',
    v_app.id,
    now(),
    v_admin_id,
    true,
    v_app.proposed_hourly_rate_vnd,
    v_app.teaching_formats,
    v_app.teaching_areas,
    v_app.applicant_group,
    v_app.institution,
    v_app.academic_details,
    v_app.proposed_subjects,
    v_app.proposed_grade_levels,
    v_app.bio,
    v_app.teaching_methods,
    v_app.strengths,
    v_app.has_experience,
    v_app.experience_workplace,
    v_app.experience_period,
    v_app.experience_summary
  )
  on conflict (account_id) do update set
    verification_status = 'verified',
    current_application_id = excluded.current_application_id,
    verified_at = excluded.verified_at,
    verified_by = excluded.verified_by,
    is_public = case
      when public.tutor_profiles.verification_status = 'suspended' then true
      else public.tutor_profiles.is_public
    end,
    hourly_rate_vnd = case
      when public.tutor_profiles.verification_status = 'suspended' then excluded.hourly_rate_vnd
      else public.tutor_profiles.hourly_rate_vnd
    end,
    teaching_formats = case
      when public.tutor_profiles.verification_status = 'suspended' then excluded.teaching_formats
      else public.tutor_profiles.teaching_formats
    end,
    teaching_areas = case
      when public.tutor_profiles.verification_status = 'suspended' then excluded.teaching_areas
      else public.tutor_profiles.teaching_areas
    end,
    approved_applicant_group = excluded.approved_applicant_group,
    approved_institution = excluded.approved_institution,
    approved_academic_details = excluded.approved_academic_details,
    approved_subjects = excluded.approved_subjects,
    approved_grade_levels = excluded.approved_grade_levels,
    approved_bio = excluded.approved_bio,
    approved_teaching_methods = excluded.approved_teaching_methods,
    approved_strengths = excluded.approved_strengths,
    approved_has_experience = excluded.approved_has_experience,
    approved_experience_workplace = excluded.approved_experience_workplace,
    approved_experience_period = excluded.approved_experience_period,
    approved_experience_summary = excluded.approved_experience_summary,
    updated_at = now()
  returning id into v_profile_id;

  update public.profiles
  set is_tutor = true
  where id = v_app.account_id;

  return v_profile_id;
end;
$$;

revoke all on function public.approve_tutor_application(uuid, integer, uuid) from public, anon, authenticated;
grant execute on function public.approve_tutor_application(uuid, integer, uuid) to authenticated, service_role;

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

  update public.tutor_profile_revisions
  set
    status = 'approved',
    decision_operation_id = coalesce(p_decision_operation_id, decision_operation_id),
    reviewer_id = v_admin_id,
    reviewed_at = now(),
    rejection_feedback = null,
    updated_at = now()
  where id = v_rev.id;

  -- Strictly update approved_* fields only; preserve latest immediate fields
  -- (hourly_rate_vnd, teaching_formats, teaching_areas, is_public) on tutor_profiles.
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

create or replace function public.reject_tutor_application(
  p_application_id uuid,
  p_review_version integer,
  p_rejection_feedback text,
  p_decision_operation_id uuid default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_app public.tutor_applications;
begin
  if v_admin_id is null or not exists (
    select 1 from public.profiles where id = v_admin_id and is_admin = true
  ) then
    raise exception 'Admin privileges required';
  end if;

  if coalesce(trim(p_rejection_feedback), '') = '' then
    raise exception 'Rejection feedback is required';
  end if;

  select * into v_app
  from public.tutor_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'Tutor application not found';
  end if;

  if p_decision_operation_id is not null
     and v_app.decision_operation_id = p_decision_operation_id
     and v_app.status = 'rejected' then
    return v_app.id;
  end if;

  if v_app.status <> 'pending' then
    raise exception 'Only pending applications can be rejected';
  end if;

  if v_app.review_version <> p_review_version then
    raise exception 'Application review_version conflict';
  end if;

  update public.tutor_applications
  set
    status = 'rejected',
    decision_operation_id = coalesce(p_decision_operation_id, decision_operation_id),
    reviewer_id = v_admin_id,
    reviewed_at = now(),
    rejection_feedback = trim(p_rejection_feedback),
    updated_at = now()
  where id = v_app.id;

  return v_app.id;
end;
$$;

revoke all on function public.reject_tutor_application(uuid, integer, text, uuid) from public, anon, authenticated;
grant execute on function public.reject_tutor_application(uuid, integer, text, uuid) to authenticated, service_role;

create or replace function public.reject_tutor_profile_revision(
  p_revision_id uuid,
  p_review_version integer,
  p_rejection_feedback text,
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

  if coalesce(trim(p_rejection_feedback), '') = '' then
    raise exception 'Rejection feedback is required';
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
     and v_rev.status = 'rejected' then
    return v_rev.id;
  end if;

  if v_rev.status <> 'pending' then
    raise exception 'Only pending revisions can be rejected';
  end if;

  if v_rev.review_version <> p_review_version then
    raise exception 'Revision review_version conflict';
  end if;

  update public.tutor_profile_revisions
  set
    status = 'rejected',
    decision_operation_id = coalesce(p_decision_operation_id, decision_operation_id),
    reviewer_id = v_admin_id,
    reviewed_at = now(),
    rejection_feedback = trim(p_rejection_feedback),
    updated_at = now()
  where id = v_rev.id;

  return v_rev.id;
end;
$$;

revoke all on function public.reject_tutor_profile_revision(uuid, integer, text, uuid) from public, anon, authenticated;
grant execute on function public.reject_tutor_profile_revision(uuid, integer, text, uuid) to authenticated, service_role;

-- ============================================================================
-- 9. Baseline Least-Privilege Grants & RLS (Full Role Matrix Audited in X2)
-- ============================================================================
alter table public.tutor_applications enable row level security;
alter table public.tutor_profiles enable row level security;
alter table public.tutor_profile_revisions enable row level security;
alter table public.tutor_credentials enable row level security;
alter table public.tutor_ai_cv_generations enable row level security;
alter table public.tutor_payout_accounts enable row level security;

revoke all on
  public.tutor_applications,
  public.tutor_profiles,
  public.tutor_profile_revisions,
  public.tutor_credentials,
  public.tutor_ai_cv_generations,
  public.tutor_payout_accounts
from public, anon, authenticated;

grant select on
  public.tutor_applications,
  public.tutor_profiles,
  public.tutor_profile_revisions,
  public.tutor_credentials,
  public.tutor_ai_cv_generations,
  public.tutor_payout_accounts
to authenticated;

grant insert (
  application_code, account_id, client_submission_id, declared_full_name,
  application_phone, application_email, gender, applicant_group, institution,
  academic_details, proposed_subjects, proposed_grade_levels,
  proposed_hourly_rate_vnd, teaching_formats, teaching_areas, bio,
  teaching_methods, strengths, has_experience, experience_workplace,
  experience_period, experience_summary
) on public.tutor_applications to authenticated;

grant update (
  is_public, hourly_rate_vnd, teaching_formats, teaching_areas,
  draft_teaching_areas, last_immediate_save_op_id
) on public.tutor_profiles to authenticated;

grant insert (
  tutor_profile_id, account_id, revision_kind, last_operation_id,
  proposed_applicant_group, proposed_declared_full_name, proposed_gender,
  proposed_institution, proposed_academic_details, proposed_subjects,
  proposed_grade_levels, proposed_bio, proposed_teaching_methods,
  proposed_strengths, proposed_has_experience, proposed_experience_workplace,
  proposed_experience_period, proposed_experience_summary, submitted_rate_snapshot_vnd
), update (
  revision_kind, last_operation_id,
  proposed_applicant_group, proposed_declared_full_name, proposed_gender,
  proposed_institution, proposed_academic_details, proposed_subjects,
  proposed_grade_levels, proposed_bio, proposed_teaching_methods,
  proposed_strengths, proposed_has_experience, proposed_experience_workplace,
  proposed_experience_period, proposed_experience_summary, submitted_rate_snapshot_vnd,
  updated_at
) on public.tutor_profile_revisions to authenticated;

grant insert (
  account_id, application_id, revision_id, category, target_subjects,
  file_name, mime_type, file_size_bytes, checksum_sha256,
  storage_provider, storage_bucket, storage_path, upload_operation_id
) on public.tutor_credentials to authenticated;

grant insert (
  account_id, tutor_profile_id, application_id, revision_id,
  source_context, raw_notes, input_context, model_name, prompt_version
), update (
  generated_output, status, error_code, error_message,
  latency_ms, token_usage, applied_at, updated_at
) on public.tutor_ai_cv_generations to authenticated;

grant insert (
  account_id, bank_code, bank_name, account_number_last4,
  account_number_ref, account_holder_name, is_default
), update (
  bank_code, bank_name, account_number_last4,
  account_number_ref, account_holder_name, is_default
) on public.tutor_payout_accounts to authenticated;

grant all on
  public.tutor_applications,
  public.tutor_profiles,
  public.tutor_profile_revisions,
  public.tutor_credentials,
  public.tutor_ai_cv_generations,
  public.tutor_payout_accounts
to service_role;

create policy tutor_applications_owner_or_admin_select on public.tutor_applications
  for select to authenticated using (
    account_id = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

create policy tutor_applications_owner_insert on public.tutor_applications
  for insert to authenticated with check (account_id = (select auth.uid()) and status = 'pending');

create policy tutor_profiles_owner_or_admin_select on public.tutor_profiles
  for select to authenticated using (
    account_id = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

create policy tutor_profiles_owner_update on public.tutor_profiles
  for update to authenticated
  using (account_id = (select auth.uid()) and verification_status = 'verified')
  with check (account_id = (select auth.uid()) and verification_status = 'verified');

create policy tutor_revisions_owner_or_admin_select on public.tutor_profile_revisions
  for select to authenticated using (
    account_id = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

create policy tutor_revisions_owner_insert on public.tutor_profile_revisions
  for insert to authenticated with check (account_id = (select auth.uid()) and status = 'pending');

create policy tutor_revisions_owner_update_pending on public.tutor_profile_revisions
  for update to authenticated
  using (account_id = (select auth.uid()) and status = 'pending')
  with check (account_id = (select auth.uid()) and status = 'pending');

create policy tutor_credentials_owner_or_admin_select on public.tutor_credentials
  for select to authenticated using (
    account_id = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

create policy tutor_credentials_owner_insert on public.tutor_credentials
  for insert to authenticated with check (account_id = (select auth.uid()));

create policy tutor_ai_cv_owner_select on public.tutor_ai_cv_generations
  for select to authenticated using (account_id = (select auth.uid()));

create policy tutor_ai_cv_owner_insert on public.tutor_ai_cv_generations
  for insert to authenticated with check (account_id = (select auth.uid()));

create policy tutor_ai_cv_owner_update on public.tutor_ai_cv_generations
  for update to authenticated
  using (account_id = (select auth.uid()))
  with check (account_id = (select auth.uid()));

create policy tutor_payout_accounts_owner_or_admin_select on public.tutor_payout_accounts
  for select to authenticated using (
    account_id = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

create policy tutor_payout_accounts_owner_insert on public.tutor_payout_accounts
  for insert to authenticated with check (account_id = (select auth.uid()) and verification_status = 'pending');

create policy tutor_payout_accounts_owner_update on public.tutor_payout_accounts
  for update to authenticated
  using (account_id = (select auth.uid()))
  with check (account_id = (select auth.uid()));

-- ============================================================================
-- 10. Private Supabase Storage Bucket: tutor-credentials (PII Protected)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tutor-credentials',
  'tutor-credentials',
  false,
  10485760,
  array['application/pdf', 'image/png', 'image/jpeg']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg'];

drop policy if exists "Tutors upload own credentials" on storage.objects;
create policy "Tutors upload own credentials"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'tutor-credentials'
  and name like (select auth.uid())::text || '/%'
);

drop policy if exists "Tutors and admins view credentials" on storage.objects;
create policy "Tutors and admins view credentials"
on storage.objects for select
to authenticated
using (
  bucket_id = 'tutor-credentials'
  and (
    name like (select auth.uid())::text || '/%'
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  )
);
