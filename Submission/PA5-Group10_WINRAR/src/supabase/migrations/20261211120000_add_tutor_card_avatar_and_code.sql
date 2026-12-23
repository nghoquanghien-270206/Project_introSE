-- ============================================================================
-- PA5 Wave 007 Migration (#22): Dedicated 3x4 Tutor Card Portrait & Tutor Code
-- Execution order: Runs strictly AFTER #21 (20261210120000_add_preferred_tutor_nomination.sql)
-- Purpose:
--   1. Add dedicated tutor_avatar_url columns on public.tutor_applications and
--      public.tutor_profiles independent of public.profiles.avatar_url.
--   2. Add auto-generated sequential unique tutor_code ('100001'+) on
--      public.tutor_profiles with deterministic backfill and immutability guard.
--   3. Sync tutor_avatar_url from approved tutor_applications into
--      tutor_profiles via a BEFORE INSERT/UPDATE trigger without weakening
--      existing Admin RPCs.
--   4. Extend submit_tutor_application() and save_tutor_profile_changes() RPCs
--      to persist tutor_avatar_url and refresh public.public_tutors to expose
--      tutor_code, tutor_avatar_url, and COALESCE(tutor_avatar_url, avatar_url).
-- ============================================================================

-- 1. Dedicated 3:4 tutor portrait card avatar columns & column-level grants
alter table public.tutor_applications
  add column if not exists tutor_avatar_url text;

grant insert (tutor_avatar_url) on public.tutor_applications to authenticated;

alter table public.tutor_profiles
  add column if not exists tutor_avatar_url text;

alter table public.tutor_profile_revisions
  add column if not exists proposed_tutor_avatar_url text;

grant insert (proposed_tutor_avatar_url), update (proposed_tutor_avatar_url) on public.tutor_profile_revisions to authenticated;

-- 2. Auto-generated sequential 6-digit tutor_code ('100001'+) on tutor_profiles
create sequence if not exists public.tutor_profile_code_seq
  start with 100001
  increment by 1
  no minvalue
  no maxvalue
  cache 1;

revoke all on sequence public.tutor_profile_code_seq from public, anon, authenticated;
grant usage, select on sequence public.tutor_profile_code_seq to authenticated, service_role;

alter table public.tutor_profiles
  add column if not exists tutor_code text;

-- Deterministic idempotent backfill for pre-existing tutor_profiles
do $$
declare
  v_row record;
begin
  for v_row in
    select id
    from public.tutor_profiles
    where tutor_code is null or btrim(tutor_code) = ''
    order by created_at asc, id asc
  loop
    update public.tutor_profiles
    set tutor_code = nextval('public.tutor_profile_code_seq')::text
    where id = v_row.id;
  end loop;
end $$;

alter table public.tutor_profiles
  alter column tutor_code set default nextval('public.tutor_profile_code_seq')::text;

alter table public.tutor_profiles
  alter column tutor_code set not null;

create unique index if not exists tutor_profiles_tutor_code_unique
  on public.tutor_profiles (tutor_code);

-- Prevent mutation of tutor_code once assigned (authenticated also lacks UPDATE grant)
create or replace function public.guard_tutor_profile_code_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.tutor_code is not null and new.tutor_code is distinct from old.tutor_code then
    raise exception 'tutor_code is immutable once assigned';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_tutor_profile_code_immutable() from public, anon, authenticated;

drop trigger if exists trg_tutor_profiles_code_immutable on public.tutor_profiles;
create trigger trg_tutor_profiles_code_immutable
  before update of tutor_code on public.tutor_profiles
  for each row execute function public.guard_tutor_profile_code_immutable();

-- Idempotent backfill of tutor_avatar_url from linked approved initial applications
update public.tutor_profiles tp
set tutor_avatar_url = nullif(btrim(ta.tutor_avatar_url), '')
from public.tutor_applications ta
where tp.current_application_id = ta.id
  and tp.account_id = ta.account_id
  and tp.tutor_avatar_url is null
  and nullif(btrim(ta.tutor_avatar_url), '') is not null;

-- 3. Sync tutor_avatar_url automatically on application approval without altering Admin RPCs
create or replace function public.sync_tutor_profile_avatar_from_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_avatar text;
begin
  if new.current_application_id is not null
     and (tg_op = 'INSERT' or new.current_application_id is distinct from old.current_application_id) then
    select nullif(btrim(ta.tutor_avatar_url), '')
      into v_avatar
    from public.tutor_applications ta
    where ta.id = new.current_application_id
      and ta.account_id = new.account_id;

    if found and v_avatar is not null then
      new.tutor_avatar_url := v_avatar;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.sync_tutor_profile_avatar_from_application() from public, anon, authenticated;

drop trigger if exists trg_tutor_profiles_sync_avatar_from_app on public.tutor_profiles;
create trigger trg_tutor_profiles_sync_avatar_from_app
  before insert or update of current_application_id on public.tutor_profiles
  for each row execute function public.sync_tutor_profile_avatar_from_application();

-- 4. Refresh public.public_tutors view preserving all 21 existing columns in order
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
  tp.tutor_avatar_url
from public.tutor_profiles tp
join public.public_tutor_identities pti on pti.id = tp.account_id
where tp.is_public = true
  and tp.verification_status = 'verified';

revoke all on public.public_tutors from public, anon, authenticated;
grant select on public.public_tutors to anon, authenticated;

-- 5. Extend submit_tutor_application(jsonb, jsonb) to persist tutor_avatar_url
create or replace function public.submit_tutor_application(
  p_payload jsonb,
  p_credentials jsonb
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c_credential_bucket constant text := 'tutor-credentials';
  v_uid uuid := auth.uid();
  v_client_sub_id uuid;
  v_existing_id uuid;
  v_app_id uuid;
  v_item jsonb;
  v_subjects text[];
  v_grades text[];
  v_formats text[];
  v_areas text[];
  v_target_subjects text[];
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Application payload is required';
  end if;

  if p_credentials is null or jsonb_typeof(p_credentials) <> 'array' or jsonb_array_length(p_credentials) = 0 then
    raise exception 'At least one verification credential is required';
  end if;

  v_client_sub_id := nullif(trim(coalesce(p_payload->>'client_submission_id', '')), '')::uuid;

  if v_client_sub_id is not null then
    select id into v_existing_id
    from public.tutor_applications
    where account_id = v_uid
      and client_submission_id = v_client_sub_id
    limit 1;

    if v_existing_id is not null then
      return v_existing_id;
    end if;
  end if;

  v_subjects := coalesce(
    (select array_agg(x) from jsonb_array_elements_text(coalesce(p_payload->'proposed_subjects', '[]'::jsonb)) as t(x)),
    '{}'::text[]
  );
  v_grades := coalesce(
    (select array_agg(x) from jsonb_array_elements_text(coalesce(p_payload->'proposed_grade_levels', '[]'::jsonb)) as t(x)),
    '{}'::text[]
  );
  v_formats := coalesce(
    (select array_agg(x) from jsonb_array_elements_text(coalesce(p_payload->'teaching_formats', '[]'::jsonb)) as t(x)),
    '{}'::text[]
  );
  v_areas := coalesce(
    (select array_agg(x) from jsonb_array_elements_text(coalesce(p_payload->'teaching_areas', '[]'::jsonb)) as t(x)),
    '{}'::text[]
  );

  insert into public.tutor_applications (
    application_code,
    account_id,
    client_submission_id,
    declared_full_name,
    application_phone,
    application_email,
    gender,
    tutor_avatar_url,
    applicant_group,
    institution,
    academic_details,
    proposed_subjects,
    proposed_grade_levels,
    teaching_formats,
    teaching_areas,
    bio,
    teaching_methods,
    strengths,
    has_experience,
    experience_workplace,
    experience_period,
    experience_summary
  ) values (
    p_payload->>'application_code',
    v_uid,
    v_client_sub_id,
    p_payload->>'declared_full_name',
    p_payload->>'application_phone',
    p_payload->>'application_email',
    nullif(trim(coalesce(p_payload->>'gender', '')), ''),
    nullif(trim(coalesce(p_payload->>'tutor_avatar_url', '')), ''),
    p_payload->>'applicant_group',
    p_payload->>'institution',
    p_payload->>'academic_details',
    v_subjects,
    v_grades,
    v_formats,
    v_areas,
    p_payload->>'bio',
    p_payload->>'teaching_methods',
    coalesce(p_payload->>'strengths', ''),
    coalesce((p_payload->>'has_experience')::boolean, false),
    nullif(trim(coalesce(p_payload->>'experience_workplace', '')), ''),
    nullif(trim(coalesce(p_payload->>'experience_period', '')), ''),
    nullif(trim(coalesce(p_payload->>'experience_summary', '')), '')
  )
  returning id into v_app_id;

  for v_item in select value from jsonb_array_elements(p_credentials)
  loop
    v_target_subjects := coalesce(
      (select array_agg(x) from jsonb_array_elements_text(coalesce(v_item->'target_subjects', '[]'::jsonb)) as t(x)),
      '{}'::text[]
    );
    insert into public.tutor_credentials (
      account_id,
      application_id,
      revision_id,
      category,
      target_subjects,
      file_name,
      mime_type,
      file_size_bytes,
      checksum_sha256,
      storage_provider,
      storage_bucket,
      storage_path,
      upload_operation_id
    ) values (
      v_uid,
      v_app_id,
      null,
      v_item->>'category',
      v_target_subjects,
      v_item->>'file_name',
      v_item->>'mime_type',
      (v_item->>'file_size_bytes')::integer,
      nullif(trim(coalesce(v_item->>'checksum_sha256', '')), ''),
      coalesce(nullif(trim(coalesce(v_item->>'storage_provider', '')), ''), 'supabase'),
      coalesce(nullif(trim(coalesce(v_item->>'storage_bucket', '')), ''), c_credential_bucket),
      v_item->>'storage_path',
      nullif(trim(coalesce(v_item->>'upload_operation_id', '')), '')::uuid
    );
  end loop;

  return v_app_id;
end;
$$;

revoke all on function public.submit_tutor_application(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.submit_tutor_application(jsonb, jsonb) to authenticated;

-- 6. Extend save_tutor_profile_changes(uuid, jsonb, jsonb, jsonb) so tutor_avatar_url updates go through Admin moderation (tutor_profile_revisions.proposed_tutor_avatar_url)
create or replace function public.save_tutor_profile_changes(
  p_operation_id uuid,
  p_immediate jsonb default null,
  p_revision jsonb default null,
  p_credentials jsonb default '[]'::jsonb
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c_credential_bucket constant text := 'tutor-credentials';
  v_uid uuid := auth.uid();
  v_profile public.tutor_profiles;
  v_pending public.tutor_profile_revisions;
  v_has_pending boolean := false;
  v_immediate_applied boolean := false;
  v_revision_id uuid := null;
  v_review_version integer := null;
  v_next_formats text[];
  v_next_areas text[];
  v_next_draft_areas text[];
  v_next_is_public boolean;
  v_prop_tutor_avatar_url text;
  v_prop_group text;
  v_prop_full_name text;
  v_prop_gender text;
  v_prop_institution text;
  v_prop_academic text;
  v_prop_subjects text[];
  v_prop_grades text[];
  v_prop_bio text;
  v_prop_methods text;
  v_prop_strengths text;
  v_prop_has_exp boolean;
  v_prop_exp_workplace text;
  v_prop_exp_period text;
  v_prop_exp_summary text;
  v_rev_kind text;
  v_item jsonb;
  v_target_subjects text[];
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  -- Lock ordering: acquire tutor_profiles FOR UPDATE before tutor_profile_revisions
  -- to prevent deadlocks with concurrent Admin revision approval/rejection RPCs.
  select * into v_profile
  from public.tutor_profiles
  where account_id = v_uid
    and verification_status = 'verified'
  for update;

  if not found then
    raise exception 'Verified tutor profile not found';
  end if;

  select * into v_pending
  from public.tutor_profile_revisions
  where tutor_profile_id = v_profile.id
    and status = 'pending'
  for update;
  v_has_pending := found;

  -- Branch 0 (Idempotency replay): return recorded outcome if p_operation_id already committed.
  if p_operation_id is not null and (
    v_profile.last_immediate_save_op_id = p_operation_id
    or (v_has_pending and v_pending.last_operation_id = p_operation_id)
  ) then
    return jsonb_build_object(
      'profile_id', v_profile.id,
      'immediate_applied', v_profile.last_immediate_save_op_id = p_operation_id,
      'revision_id', case when v_has_pending then v_pending.id else null end,
      'review_version', case when v_has_pending then v_pending.review_version else null end,
      'idempotent_replay', true
    );
  end if;

  -- 1) Immediate fields update (teaching_formats, teaching_areas, draft_teaching_areas, is_public)
  if p_immediate is not null and jsonb_typeof(p_immediate) = 'object' and p_immediate <> '{}'::jsonb then
    v_next_is_public := case
      when p_immediate ? 'is_public' then (p_immediate->>'is_public')::boolean
      else v_profile.is_public
    end;
    v_next_formats := case
      when p_immediate ? 'teaching_formats' then coalesce(
        (select array_agg(x) from jsonb_array_elements_text(p_immediate->'teaching_formats') as t(x)),
        '{}'::text[]
      )
      else v_profile.teaching_formats
    end;
    v_next_areas := case
      when p_immediate ? 'teaching_areas' then coalesce(
        (select array_agg(x) from jsonb_array_elements_text(p_immediate->'teaching_areas') as t(x)),
        '{}'::text[]
      )
      else v_profile.teaching_areas
    end;
    v_next_draft_areas := case
      when p_immediate ? 'draft_teaching_areas' then coalesce(
        (select array_agg(x) from jsonb_array_elements_text(p_immediate->'draft_teaching_areas') as t(x)),
        '{}'::text[]
      )
      else v_profile.draft_teaching_areas
    end;

    update public.tutor_profiles
    set
      is_public = v_next_is_public,
      teaching_formats = v_next_formats,
      teaching_areas = v_next_areas,
      draft_teaching_areas = v_next_draft_areas,
      last_immediate_save_op_id = coalesce(p_operation_id, last_immediate_save_op_id)
    where id = v_profile.id;

    v_immediate_applied := true;
  end if;

  -- 2) Reviewed fields upsert (coalescing omitted fields from existing pending -> approved baseline)
  if p_revision is not null and jsonb_typeof(p_revision) = 'object' and p_revision <> '{}'::jsonb then
    v_prop_group := case
      when p_revision ? 'proposed_applicant_group' then nullif(trim(coalesce(p_revision->>'proposed_applicant_group', '')), '')
      when v_has_pending then v_pending.proposed_applicant_group
      else v_profile.approved_applicant_group
    end;
    v_prop_full_name := case
      when p_revision ? 'proposed_declared_full_name' then nullif(trim(coalesce(p_revision->>'proposed_declared_full_name', '')), '')
      when v_has_pending then v_pending.proposed_declared_full_name
      else null
    end;
    v_prop_gender := case
      when p_revision ? 'proposed_gender' then nullif(trim(coalesce(p_revision->>'proposed_gender', '')), '')
      when v_has_pending then v_pending.proposed_gender
      else v_profile.approved_gender
    end;
    v_prop_institution := case
      when p_revision ? 'proposed_institution' then nullif(trim(coalesce(p_revision->>'proposed_institution', '')), '')
      when v_has_pending then v_pending.proposed_institution
      else v_profile.approved_institution
    end;
    v_prop_academic := case
      when p_revision ? 'proposed_academic_details' then nullif(trim(coalesce(p_revision->>'proposed_academic_details', '')), '')
      when v_has_pending then v_pending.proposed_academic_details
      else v_profile.approved_academic_details
    end;
    v_prop_subjects := case
      when p_revision ? 'proposed_subjects' then coalesce(
        (select array_agg(x) from jsonb_array_elements_text(p_revision->'proposed_subjects') as t(x)),
        '{}'::text[]
      )
      when v_has_pending then v_pending.proposed_subjects
      else v_profile.approved_subjects
    end;
    v_prop_grades := case
      when p_revision ? 'proposed_grade_levels' then coalesce(
        (select array_agg(x) from jsonb_array_elements_text(p_revision->'proposed_grade_levels') as t(x)),
        '{}'::text[]
      )
      when v_has_pending then v_pending.proposed_grade_levels
      else v_profile.approved_grade_levels
    end;
    v_prop_bio := case
      when p_revision ? 'proposed_bio' and p_revision->>'proposed_bio' is not null then p_revision->>'proposed_bio'
      when v_has_pending then v_pending.proposed_bio
      else v_profile.approved_bio
    end;
    v_prop_methods := case
      when p_revision ? 'proposed_teaching_methods' and p_revision->>'proposed_teaching_methods' is not null then p_revision->>'proposed_teaching_methods'
      when v_has_pending then v_pending.proposed_teaching_methods
      else v_profile.approved_teaching_methods
    end;
    v_prop_strengths := case
      when p_revision ? 'proposed_strengths' then coalesce(p_revision->>'proposed_strengths', '')
      when v_has_pending then v_pending.proposed_strengths
      else v_profile.approved_strengths
    end;
    v_prop_has_exp := case
      when p_revision ? 'proposed_has_experience' then coalesce((p_revision->>'proposed_has_experience')::boolean, false)
      when v_has_pending then v_pending.proposed_has_experience
      else v_profile.approved_has_experience
    end;
    v_prop_exp_workplace := case
      when not v_prop_has_exp then null
      when p_revision ? 'proposed_experience_workplace' then nullif(trim(coalesce(p_revision->>'proposed_experience_workplace', '')), '')
      when v_has_pending then v_pending.proposed_experience_workplace
      else v_profile.approved_experience_workplace
    end;
    v_prop_exp_period := case
      when not v_prop_has_exp then null
      when p_revision ? 'proposed_experience_period' then nullif(trim(coalesce(p_revision->>'proposed_experience_period', '')), '')
      when v_has_pending then v_pending.proposed_experience_period
      else v_profile.approved_experience_period
    end;
    v_prop_exp_summary := case
      when not v_prop_has_exp then null
      when p_revision ? 'proposed_experience_summary' then nullif(trim(coalesce(p_revision->>'proposed_experience_summary', '')), '')
      when v_has_pending then v_pending.proposed_experience_summary
      else v_profile.approved_experience_summary
    end;
    v_prop_tutor_avatar_url := case
      when p_revision ? 'proposed_tutor_avatar_url' then nullif(trim(coalesce(p_revision->>'proposed_tutor_avatar_url', '')), '')
      when v_has_pending then v_pending.proposed_tutor_avatar_url
      else v_profile.tutor_avatar_url
    end;

    v_rev_kind := coalesce(
      nullif(trim(coalesce(p_revision->>'revision_kind', '')), ''),
      case when v_has_pending then v_pending.revision_kind else 'profile_update' end
    );
    if v_has_pending and v_pending.revision_kind <> v_rev_kind then
      v_rev_kind := 'combined';
    end if;

    if v_has_pending then
      update public.tutor_profile_revisions
      set
        revision_kind = v_rev_kind,
        last_operation_id = coalesce(p_operation_id, last_operation_id),
        proposed_applicant_group = v_prop_group,
        proposed_declared_full_name = v_prop_full_name,
        proposed_gender = v_prop_gender,
        proposed_institution = v_prop_institution,
        proposed_academic_details = v_prop_academic,
        proposed_subjects = v_prop_subjects,
        proposed_grade_levels = v_prop_grades,
        proposed_bio = v_prop_bio,
        proposed_teaching_methods = v_prop_methods,
        proposed_strengths = v_prop_strengths,
        proposed_has_experience = v_prop_has_exp,
        proposed_experience_workplace = v_prop_exp_workplace,
        proposed_experience_period = v_prop_exp_period,
        proposed_experience_summary = v_prop_exp_summary,
        proposed_tutor_avatar_url = v_prop_tutor_avatar_url,
        submitted_rate_snapshot_vnd = null,
        updated_at = now()
      where id = v_pending.id
      returning id, review_version into v_revision_id, v_review_version;
    else
      insert into public.tutor_profile_revisions (
        tutor_profile_id,
        account_id,
        revision_kind,
        last_operation_id,
        proposed_applicant_group,
        proposed_declared_full_name,
        proposed_gender,
        proposed_institution,
        proposed_academic_details,
        proposed_subjects,
        proposed_grade_levels,
        proposed_bio,
        proposed_teaching_methods,
        proposed_strengths,
        proposed_has_experience,
        proposed_experience_workplace,
        proposed_experience_period,
        proposed_experience_summary,
        proposed_tutor_avatar_url,
        submitted_rate_snapshot_vnd
      ) values (
        v_profile.id,
        v_uid,
        v_rev_kind,
        p_operation_id,
        v_prop_group,
        v_prop_full_name,
        v_prop_gender,
        v_prop_institution,
        v_prop_academic,
        v_prop_subjects,
        v_prop_grades,
        v_prop_bio,
        v_prop_methods,
        v_prop_strengths,
        v_prop_has_exp,
        v_prop_exp_workplace,
        v_prop_exp_period,
        v_prop_exp_summary,
        v_prop_tutor_avatar_url,
        null
      )
      returning id, review_version into v_revision_id, v_review_version;
    end if;

    if p_credentials is not null and jsonb_typeof(p_credentials) = 'array' then
      for v_item in select value from jsonb_array_elements(p_credentials)
      loop
        v_target_subjects := coalesce(
          (select array_agg(x) from jsonb_array_elements_text(coalesce(v_item->'target_subjects', '[]'::jsonb)) as t(x)),
          '{}'::text[]
        );
        insert into public.tutor_credentials (
          account_id,
          application_id,
          revision_id,
          category,
          target_subjects,
          file_name,
          mime_type,
          file_size_bytes,
          checksum_sha256,
          storage_provider,
          storage_bucket,
          storage_path,
          upload_operation_id
        ) values (
          v_uid,
          null,
          v_revision_id,
          v_item->>'category',
          v_target_subjects,
          v_item->>'file_name',
          v_item->>'mime_type',
          (v_item->>'file_size_bytes')::integer,
          nullif(trim(coalesce(v_item->>'checksum_sha256', '')), ''),
          coalesce(nullif(trim(coalesce(v_item->>'storage_provider', '')), ''), 'supabase'),
          coalesce(nullif(trim(coalesce(v_item->>'storage_bucket', '')), ''), c_credential_bucket),
          v_item->>'storage_path',
          coalesce(nullif(trim(coalesce(v_item->>'upload_operation_id', '')), '')::uuid, p_operation_id)
        );
      end loop;
    end if;
  elsif v_has_pending then
    v_revision_id := v_pending.id;
    v_review_version := v_pending.review_version;
  end if;

  return jsonb_build_object(
    'profile_id', v_profile.id,
    'immediate_applied', v_immediate_applied,
    'revision_id', v_revision_id,
    'review_version', v_review_version,
    'idempotent_replay', false
  );
end;
$$;

revoke all on function public.save_tutor_profile_changes(uuid, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_tutor_profile_changes(uuid, jsonb, jsonb, jsonb) to authenticated;

-- 7. Extend approve_tutor_profile_revision(uuid, integer, uuid) to publish approved proposed_tutor_avatar_url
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
    tutor_avatar_url = coalesce(nullif(btrim(v_rev.proposed_tutor_avatar_url), ''), tutor_avatar_url),
    updated_at = now()
  where id = v_rev.tutor_profile_id
    and account_id = v_rev.account_id;

  return v_rev.tutor_profile_id;
end;
$$;

revoke all on function public.approve_tutor_profile_revision(uuid, integer, uuid) from public, anon, authenticated;
grant execute on function public.approve_tutor_profile_revision(uuid, integer, uuid) to authenticated, service_role;
