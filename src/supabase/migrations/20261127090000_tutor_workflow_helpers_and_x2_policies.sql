-- Feature 002-tutor-profiles Additive Migration: X2 Pending Credential Policies & ACID Workflow Helpers
-- Execution order: Runs strictly AFTER the 6 merged X1 migrations (20261116090000..20261126092000).
-- Zero changes to existing X1 tables, views, or Admin SECURITY DEFINER RPCs.
-- All workflow RPCs below are SECURITY INVOKER so they enforce caller RLS and column grants natively
-- without requiring SUPABASE_SERVICE_ROLE_KEY in the FastAPI backend.

-- ============================================================================
-- 1. X2 Policy Gap: Owner Deactivation of Pending Credentials & Scoped Delete
-- ============================================================================
grant update (is_active) on public.tutor_credentials to authenticated;

drop policy if exists tutor_credentials_owner_deactivate_pending on public.tutor_credentials;
create policy tutor_credentials_owner_deactivate_pending
  on public.tutor_credentials
  for update to authenticated
  using (
    account_id = (select auth.uid())
    and is_active = true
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
          from public.tutor_profile_revisions tr
          where tr.id = revision_id
            and tr.account_id = (select auth.uid())
            and tr.status = 'pending'
        )
      )
    )
  )
  with check (
    account_id = (select auth.uid())
    and is_active = false
  );

drop policy if exists "Tutors delete own pending credentials" on storage.objects;
create policy "Tutors delete own pending credentials"
  on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'tutor-credentials'
    and name like (select auth.uid())::text || '/%'
    and (
      (
        (
          name like (select auth.uid())::text || '/staging/%'
          or name like (select auth.uid())::text || '/resubmit/%'
        )
        and not exists (
          select 1
          from public.tutor_credentials tc
          where tc.storage_bucket = 'tutor-credentials'
            and tc.storage_path = name
        )
      )
      or exists (
        select 1
        from public.tutor_credentials tc
        where tc.account_id = (select auth.uid())
          and tc.storage_bucket = 'tutor-credentials'
          and tc.storage_path = name
          and (
            tc.is_active = false
            or (
              tc.application_id is not null
              and exists (
                select 1
                from public.tutor_applications ta
                where ta.id = tc.application_id
                  and ta.account_id = (select auth.uid())
                  and ta.status = 'pending'
              )
            )
            or (
              tc.revision_id is not null
              and exists (
                select 1
                from public.tutor_profile_revisions tr
                where tr.id = tc.revision_id
                  and tr.account_id = (select auth.uid())
                  and tr.status = 'pending'
              )
            )
          )
      )
    )
  );

-- ============================================================================
-- 2. ACID Helper RPC (UC-07 / UC-07.1): submit_tutor_application
-- ============================================================================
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
    applicant_group,
    institution,
    academic_details,
    proposed_subjects,
    proposed_grade_levels,
    proposed_hourly_rate_vnd,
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
    p_payload->>'applicant_group',
    p_payload->>'institution',
    p_payload->>'academic_details',
    v_subjects,
    v_grades,
    (p_payload->>'proposed_hourly_rate_vnd')::bigint,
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

-- ============================================================================
-- 3. ACID Helper RPC (UC-10): save_tutor_profile_changes (Immediate / Reviewed / Mixed)
-- ============================================================================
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
  v_next_rate bigint;
  v_next_is_public boolean;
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

  -- 1) Immediate fields update (hourly_rate_vnd, teaching_formats, teaching_areas, draft_teaching_areas, is_public)
  if p_immediate is not null and jsonb_typeof(p_immediate) = 'object' and p_immediate <> '{}'::jsonb then
    v_next_is_public := case
      when p_immediate ? 'is_public' then (p_immediate->>'is_public')::boolean
      else v_profile.is_public
    end;
    v_next_rate := case
      when p_immediate ? 'hourly_rate_vnd' then (p_immediate->>'hourly_rate_vnd')::bigint
      else v_profile.hourly_rate_vnd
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
      hourly_rate_vnd = v_next_rate,
      teaching_formats = v_next_formats,
      teaching_areas = v_next_areas,
      draft_teaching_areas = v_next_draft_areas,
      last_immediate_save_op_id = coalesce(p_operation_id, last_immediate_save_op_id)
    where id = v_profile.id;

    v_profile.hourly_rate_vnd := v_next_rate;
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
      else null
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

    -- Coalesce omitted fields: incoming p_revision -> existing pending revision -> approved baseline
    -- so partial single-field edits never overwrite unchanged proposals or violate NOT NULL.
    v_rev_kind := coalesce(
      nullif(trim(coalesce(p_revision->>'revision_kind', '')), ''),
      case when v_has_pending then v_pending.revision_kind else 'profile_update' end
    );
    -- Promote to 'combined' whenever a profile edit and credential supplement merge on one pending revision.
    if v_has_pending and v_pending.revision_kind <> v_rev_kind then
      v_rev_kind := 'combined';
    end if;

    -- Branch 2a: update existing pending revision in-place; Branch 2b: insert first pending revision.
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
        submitted_rate_snapshot_vnd = v_profile.hourly_rate_vnd,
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
        v_profile.hourly_rate_vnd
      )
      returning id, review_version into v_revision_id, v_review_version;
    end if;

    -- Attach any new credentials supplied alongside the revision save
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
    -- Branch 3 (Immediate-only save): preserve existing pending revision untouched and return its metadata.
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

-- ============================================================================
-- 4. ACID Helper RPC (UC-10): supplement_tutor_revision_credentials
-- ============================================================================
create or replace function public.supplement_tutor_revision_credentials(
  p_revision_id uuid,
  p_upload_operation_id uuid,
  p_credentials jsonb
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c_credential_bucket constant text := 'tutor-credentials';
  v_uid uuid := auth.uid();
  v_rev public.tutor_profile_revisions;
  v_item jsonb;
  v_target_subjects text[];
  v_existing_count integer := 0;
  v_new_version integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if p_credentials is null or jsonb_typeof(p_credentials) <> 'array' or jsonb_array_length(p_credentials) = 0 then
    raise exception 'At least one credential file is required';
  end if;

  select * into v_rev
  from public.tutor_profile_revisions
  where id = p_revision_id
    and account_id = v_uid
    and status = 'pending'
  for update;

  if not found then
    raise exception 'Pending tutor profile revision not found';
  end if;

  if p_upload_operation_id is not null then
    select count(*) into v_existing_count
    from public.tutor_credentials
    where account_id = v_uid
      and revision_id = v_rev.id
      and upload_operation_id = p_upload_operation_id;

    if v_existing_count > 0 then
      return jsonb_build_object(
        'revision_id', v_rev.id,
        'review_version', v_rev.review_version,
        'added_count', v_existing_count,
        'idempotent_replay', true
      );
    end if;
  end if;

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
      v_rev.id,
      v_item->>'category',
      v_target_subjects,
      v_item->>'file_name',
      v_item->>'mime_type',
      (v_item->>'file_size_bytes')::integer,
      nullif(trim(coalesce(v_item->>'checksum_sha256', '')), ''),
      coalesce(nullif(trim(coalesce(v_item->>'storage_provider', '')), ''), 'supabase'),
      coalesce(nullif(trim(coalesce(v_item->>'storage_bucket', '')), ''), c_credential_bucket),
      v_item->>'storage_path',
      p_upload_operation_id
    );
  end loop;

  -- Touch updated_at so trg_tutor_profile_revision_bump_version increments review_version atomically
  update public.tutor_profile_revisions
  set
    last_operation_id = coalesce(p_upload_operation_id, last_operation_id),
    updated_at = now()
  where id = v_rev.id
  returning review_version into v_new_version;

  return jsonb_build_object(
    'revision_id', v_rev.id,
    'review_version', v_new_version,
    'added_count', jsonb_array_length(p_credentials),
    'idempotent_replay', false
  );
end;
$$;

revoke all on function public.supplement_tutor_revision_credentials(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.supplement_tutor_revision_credentials(uuid, uuid, jsonb) to authenticated;
