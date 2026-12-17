-- ============================================================================
-- PA5 Migration (#28): Flexible Tutor Profile Publication, Moderated-Only
-- Revisions, Verified Credential Category ('teaching_proof'), and
-- Multi-Entry Teaching Experience (with Legacy 4-Column Dual-Write Sync)
-- Execution order: Runs strictly AFTER #27 (20261215120000_chat_inbox_preferences.sql)
-- ============================================================================

-- 1. Add declared_full_name and approved_experience_items onto public.tutor_profiles
alter table public.tutor_profiles
  add column if not exists declared_full_name text;

alter table public.tutor_profiles
  add column if not exists approved_experience_items jsonb not null default '[]'::jsonb;

-- Strict JSON validator for approved_experience_items (0..5 {workplace, period, summary} objects)
create or replace function public.is_valid_tutor_experience_items(p_items jsonb)
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select
    jsonb_typeof(p_items) = 'array'
    and jsonb_array_length(p_items) <= 5
    and not exists (
      select 1
      from jsonb_array_elements(p_items) as elem
      where jsonb_typeof(elem) is distinct from 'object'
        or exists (
          select 1
          from jsonb_object_keys(elem) as k(key)
          where k.key not in ('workplace', 'period', 'summary')
        )
        or jsonb_typeof(elem->'workplace') is distinct from 'string'
        or char_length(btrim(elem->>'workplace')) not between 1 and 200
        or jsonb_typeof(elem->'period') is distinct from 'string'
        or char_length(btrim(elem->>'period')) not between 1 and 120
        or (
          elem ? 'summary'
          and (
            jsonb_typeof(elem->'summary') is distinct from 'string'
            or char_length(btrim(elem->>'summary')) > 500
          )
        )
    );
$$;

revoke all on function public.is_valid_tutor_experience_items(jsonb) from public;
grant execute on function public.is_valid_tutor_experience_items(jsonb) to anon, authenticated, service_role;

-- Idempotent backfill of declared_full_name from latest approved revision or initial application
update public.tutor_profiles tp
set declared_full_name = coalesce(
  (
    select nullif(btrim(r.proposed_declared_full_name), '')
    from public.tutor_profile_revisions r
    where r.tutor_profile_id = tp.id
      and r.status = 'approved'
      and nullif(btrim(r.proposed_declared_full_name), '') is not null
    order by r.reviewed_at desc nulls last, r.updated_at desc
    limit 1
  ),
  (
    select nullif(btrim(ta.declared_full_name), '')
    from public.tutor_applications ta
    where ta.id = tp.current_application_id
      and ta.account_id = tp.account_id
    limit 1
  )
)
where nullif(btrim(coalesce(tp.declared_full_name, '')), '') is null;

-- Step A: Clear stale experience items if approved_has_experience = false
update public.tutor_profiles tp
set approved_experience_items = '[]'::jsonb
where tp.approved_has_experience = false
  and (
    jsonb_typeof(tp.approved_experience_items) <> 'array'
    or jsonb_array_length(coalesce(tp.approved_experience_items, '[]'::jsonb)) > 0
  );

-- Step B: Idempotent backfill of 1-entry approved_experience_items when legacy experience exists
-- Uses resilient non-empty fallbacks for student applications and enforces 200/120/500 bounds.
update public.tutor_profiles tp
set approved_experience_items = jsonb_build_array(
  jsonb_build_object(
    'workplace', left(coalesce(nullif(btrim(tp.approved_experience_workplace), ''), 'Kinh nghiệm giảng dạy'), 200),
    'period', left(coalesce(nullif(btrim(tp.approved_experience_period), ''), 'Đã kê khai'), 120),
    'summary', left(coalesce(btrim(tp.approved_experience_summary), ''), 500)
  )
)
where tp.approved_has_experience = true
  and (
    jsonb_typeof(tp.approved_experience_items) <> 'array'
    or jsonb_array_length(coalesce(tp.approved_experience_items, '[]'::jsonb)) = 0
  )
  and (
    nullif(btrim(coalesce(tp.approved_experience_workplace, '')), '') is not null
    or nullif(btrim(coalesce(tp.approved_experience_period, '')), '') is not null
    or nullif(btrim(coalesce(tp.approved_experience_summary, '')), '') is not null
  );

-- Step C: Self-healing repair for any pre-existing invalid JSON rows before attaching strict CHECK
update public.tutor_profiles tp
set approved_experience_items = case
  when tp.approved_has_experience = false then '[]'::jsonb
  when jsonb_typeof(tp.approved_experience_items) = 'array' then coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'workplace', left(coalesce(nullif(btrim(elem->>'workplace'), ''), nullif(btrim(tp.approved_experience_workplace), ''), 'Kinh nghiệm giảng dạy'), 200),
          'period', left(coalesce(nullif(btrim(elem->>'period'), ''), nullif(btrim(tp.approved_experience_period), ''), 'Đã kê khai'), 120),
          'summary', left(coalesce(btrim(elem->>'summary'), ''), 500)
        )
        order by ord
      )
      from jsonb_array_elements(tp.approved_experience_items) with ordinality as t(elem, ord)
      where jsonb_typeof(elem) = 'object'
        and ord <= 5
    ),
    '[]'::jsonb
  )
  else '[]'::jsonb
end
where not public.is_valid_tutor_experience_items(tp.approved_experience_items);

-- Step D: Attach table-level JSON structure CHECK constraint
alter table public.tutor_profiles
  drop constraint if exists tutor_profiles_experience_items_array_check;

alter table public.tutor_profiles
  add constraint tutor_profiles_experience_items_array_check
  check (public.is_valid_tutor_experience_items(approved_experience_items));

-- Extend initial approval trigger so newly approved tutors carry declared_full_name and experience_items,
-- and reset approved_experience_items to [] when re-approved with has_experience = false.
create or replace function public.sync_tutor_profile_avatar_from_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_avatar text;
  v_declared_name text;
  v_workplace text;
  v_period text;
  v_summary text;
begin
  if new.current_application_id is not null
     and (tg_op = 'INSERT' or new.current_application_id is distinct from old.current_application_id) then
    select
      nullif(btrim(ta.tutor_avatar_url), ''),
      nullif(btrim(ta.declared_full_name), ''),
      coalesce(nullif(btrim(ta.experience_workplace), ''), ''),
      coalesce(nullif(btrim(ta.experience_period), ''), ''),
      coalesce(nullif(btrim(ta.experience_summary), ''), '')
      into v_avatar, v_declared_name, v_workplace, v_period, v_summary
    from public.tutor_applications ta
    where ta.id = new.current_application_id
      and ta.account_id = new.account_id;

    if found then
      if v_avatar is not null then
        new.tutor_avatar_url := v_avatar;
      end if;
      if v_declared_name is not null then
        new.declared_full_name := v_declared_name;
      end if;
      if new.approved_has_experience = false then
        new.approved_experience_items := '[]'::jsonb;
      elsif tg_op = 'UPDATE' or jsonb_array_length(coalesce(new.approved_experience_items, '[]'::jsonb)) = 0 then
        if v_workplace <> '' or v_period <> '' or v_summary <> '' then
          new.approved_experience_items := jsonb_build_array(
            jsonb_build_object(
              'workplace', left(coalesce(nullif(v_workplace, ''), 'Kinh nghiệm giảng dạy'), 200),
              'period', left(coalesce(nullif(v_period, ''), 'Đã kê khai'), 120),
              'summary', left(v_summary, 500)
            )
          );
        else
          new.approved_experience_items := '[]'::jsonb;
        end if;
      end if;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.sync_tutor_profile_avatar_from_application() from public, anon, authenticated;

-- 2. Revoke direct authenticated UPDATE grants on approved_* columns so Step 1 writes
-- must pass through the SECURITY DEFINER save_tutor_profile_changes RPC validation boundary.
revoke update (
  approved_gender,
  approved_subjects,
  approved_grade_levels,
  approved_bio,
  approved_teaching_methods,
  approved_strengths,
  approved_has_experience,
  approved_experience_workplace,
  approved_experience_period,
  approved_experience_summary,
  approved_experience_items,
  updated_at
) on public.tutor_profiles from authenticated;

-- 3. Extend tutor_credentials category check (+ 'teaching_proof') and add moderated_only flag on revisions
do $$
declare
  v_cname text;
begin
  for v_cname in
    select conname
    from pg_constraint
    where conrelid = 'public.tutor_credentials'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%cccd_front%'
  loop
    execute format('alter table public.tutor_credentials drop constraint %I', v_cname);
  end loop;
end $$;

alter table public.tutor_credentials
  add constraint tutor_credentials_category_check check (
    category in (
      'cccd_front', 'cccd_back', 'student_card', 'enrollment_cert',
      'transcript', 'academic_material', 'degree_cert', 'employment_proof',
      'experience_proof', 'new_subject_proof', 'teaching_proof'
    )
  );

alter table public.tutor_profile_revisions
  add column if not exists moderated_only boolean not null default false;

-- Server/RPC-only flag: never allow authenticated clients to insert/update moderated_only directly
revoke insert (moderated_only), update (moderated_only) on public.tutor_profile_revisions from authenticated;

-- 4. Guard gender trigger so moderated_only revisions never clobber immediate approved_gender
create or replace function public.sync_tutor_profile_gender_from_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status is distinct from 'approved'
     and new.status = 'approved'
     and not coalesce(new.moderated_only, false)
     and new.proposed_gender is not null then
    update public.tutor_profiles
    set
      approved_gender = new.proposed_gender,
      updated_at = now()
    where id = new.tutor_profile_id
      and account_id = new.account_id;
  end if;
  return null;
end;
$$;

revoke all on function public.sync_tutor_profile_gender_from_revision() from public, anon, authenticated;

-- 5. Update save_tutor_profile_changes(uuid, jsonb, jsonb, jsonb) (single overload, SECURITY DEFINER)
create or replace function public.save_tutor_profile_changes(
  p_operation_id uuid,
  p_immediate jsonb default null,
  p_revision jsonb default null,
  p_credentials jsonb default '[]'::jsonb
) returns jsonb
language plpgsql
security definer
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

  -- Immediate fields
  v_next_is_public boolean;
  v_next_formats text[];
  v_next_areas text[];
  v_next_draft_areas text[];
  v_next_gender text;
  v_next_subjects text[];
  v_next_grades text[];
  v_next_bio text;
  v_next_methods text;
  v_next_strengths text;
  v_next_has_exp boolean;
  v_next_exp_items jsonb;
  v_next_exp_workplace text;
  v_next_exp_period text;
  v_next_exp_summary text;
  v_first_item jsonb;
  v_extra_lines text;
  v_sanitized_items jsonb := '[]'::jsonb;
  v_exp_elem jsonb;
  v_exp_wp text;
  v_exp_per text;
  v_exp_sum text;

  -- Reviewed fields
  v_has_legacy_teaching_keys boolean := false;
  v_moderated_only boolean := true;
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
  v_has_credentials boolean := false;
  v_has_revision_obj boolean := false;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = v_uid
      and p.is_tutor = true
      and p.active_role = 'tutor'
  ) then
    raise exception 'Tutor mode required (FORBIDDEN)';
  end if;

  if p_immediate is not null and jsonb_typeof(p_immediate) <> 'object' then
    raise exception 'Immediate payload must be a JSON object (VALIDATION_ERROR)';
  end if;
  if p_revision is not null and jsonb_typeof(p_revision) <> 'object' then
    raise exception 'Revision payload must be a JSON object (VALIDATION_ERROR)';
  end if;
  if p_credentials is not null and jsonb_typeof(p_credentials) <> 'array' then
    raise exception 'Credentials payload must be a JSON array (VALIDATION_ERROR)';
  end if;

  -- Lock ordering: always acquire tutor_profiles FOR UPDATE before tutor_profile_revisions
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

  -- Branch 0 (Idempotency replay)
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

  -- 1) Immediate self-managed Step 1 updates
  if p_immediate is not null and p_immediate <> '{}'::jsonb then
    if p_immediate ? 'is_public' then
      if jsonb_typeof(p_immediate->'is_public') <> 'boolean' then
        raise exception 'is_public must be boolean (VALIDATION_ERROR)';
      end if;
      v_next_is_public := (p_immediate->>'is_public')::boolean;
    else
      v_next_is_public := v_profile.is_public;
    end if;

    if p_immediate ? 'teaching_formats' then
      if jsonb_typeof(p_immediate->'teaching_formats') <> 'array' then
        raise exception 'teaching_formats must be a JSON array (VALIDATION_ERROR)';
      end if;
      select coalesce(array_agg(val order by ord), '{}'::text[])
      into v_next_formats
      from (
        select btrim(x) as val, min(ord) as ord
        from jsonb_array_elements_text(p_immediate->'teaching_formats') with ordinality as t(x, ord)
        group by btrim(x)
      ) s
      where val <> '';
      if coalesce(array_length(v_next_formats, 1), 0) = 0
         or exists (select 1 from unnest(v_next_formats) f where f not in ('online', 'in_person')) then
        raise exception 'Invalid teaching_formats (VALIDATION_ERROR)';
      end if;
    else
      v_next_formats := v_profile.teaching_formats;
    end if;

    if p_immediate ? 'teaching_areas' then
      if jsonb_typeof(p_immediate->'teaching_areas') <> 'array' then
        raise exception 'teaching_areas must be a JSON array (VALIDATION_ERROR)';
      end if;
      select coalesce(array_agg(val order by ord), '{}'::text[])
      into v_next_areas
      from (
        select btrim(x) as val, min(ord) as ord
        from jsonb_array_elements_text(p_immediate->'teaching_areas') with ordinality as t(x, ord)
        group by btrim(x)
      ) s
      where val <> '';
    else
      v_next_areas := v_profile.teaching_areas;
    end if;

    if p_immediate ? 'draft_teaching_areas' then
      if jsonb_typeof(p_immediate->'draft_teaching_areas') <> 'array' then
        raise exception 'draft_teaching_areas must be a JSON array (VALIDATION_ERROR)';
      end if;
      select coalesce(array_agg(val order by ord), '{}'::text[])
      into v_next_draft_areas
      from (
        select btrim(x) as val, min(ord) as ord
        from jsonb_array_elements_text(p_immediate->'draft_teaching_areas') with ordinality as t(x, ord)
        group by btrim(x)
      ) s
      where val <> '';
    else
      v_next_draft_areas := v_profile.draft_teaching_areas;
    end if;

    if 'in_person' = any(v_next_formats) then
      if coalesce(array_length(v_next_areas, 1), 0) = 0 then
        raise exception 'At least one teaching area is required for in-person teaching (VALIDATION_ERROR)';
      end if;
    else
      v_next_areas := '{}'::text[];
    end if;

    if p_immediate ? 'gender' then
      if p_immediate->'gender' is not null and jsonb_typeof(p_immediate->'gender') not in ('string', 'null') then
        raise exception 'Invalid gender type (VALIDATION_ERROR)';
      end if;
      v_next_gender := nullif(btrim(coalesce(p_immediate->>'gender', '')), '');
      if v_next_gender is not null and v_next_gender not in ('male', 'female', 'other', 'prefer_not_to_say') then
        raise exception 'Invalid gender option (VALIDATION_ERROR)';
      end if;
    else
      v_next_gender := v_profile.approved_gender;
    end if;

    if p_immediate ? 'subjects' then
      if jsonb_typeof(p_immediate->'subjects') <> 'array' then
        raise exception 'subjects must be a JSON array (VALIDATION_ERROR)';
      end if;
      select coalesce(array_agg(val order by ord), '{}'::text[])
      into v_next_subjects
      from (
        select btrim(x) as val, min(ord) as ord
        from jsonb_array_elements_text(p_immediate->'subjects') with ordinality as t(x, ord)
        group by btrim(x)
      ) s
      where val <> '';
      if coalesce(array_length(v_next_subjects, 1), 0) = 0
         or exists (select 1 from unnest(v_next_subjects) subj where char_length(subj) > 100) then
        raise exception 'At least one valid teaching subject (<= 100 chars) is required (VALIDATION_ERROR)';
      end if;
    else
      v_next_subjects := v_profile.approved_subjects;
    end if;

    if p_immediate ? 'grade_levels' then
      if jsonb_typeof(p_immediate->'grade_levels') <> 'array' then
        raise exception 'grade_levels must be a JSON array (VALIDATION_ERROR)';
      end if;
      select coalesce(array_agg(val order by ord), '{}'::text[])
      into v_next_grades
      from (
        select btrim(x) as val, min(ord) as ord
        from jsonb_array_elements_text(p_immediate->'grade_levels') with ordinality as t(x, ord)
        group by btrim(x)
      ) s
      where val <> '';
      if coalesce(array_length(v_next_grades, 1), 0) = 0
         or exists (
           select 1 from unnest(v_next_grades) g
           where g not in (
             'grade_1','grade_2','grade_3','grade_4','grade_5','grade_6',
             'grade_7','grade_8','grade_9','grade_10','grade_11','grade_12',
             'university','other'
           )
         ) then
        raise exception 'At least one valid grade level is required (VALIDATION_ERROR)';
      end if;
    else
      v_next_grades := v_profile.approved_grade_levels;
    end if;

    if p_immediate ? 'bio' then
      if jsonb_typeof(p_immediate->'bio') <> 'string' then
        raise exception 'bio must be a string (VALIDATION_ERROR)';
      end if;
      v_next_bio := btrim(p_immediate->>'bio');
      if char_length(v_next_bio) < 10 or char_length(v_next_bio) > 3000 then
        raise exception 'Bio must be between 10 and 3000 characters (VALIDATION_ERROR)';
      end if;
    else
      v_next_bio := v_profile.approved_bio;
    end if;

    if p_immediate ? 'teaching_methods' then
      if jsonb_typeof(p_immediate->'teaching_methods') <> 'string' then
        raise exception 'teaching_methods must be a string (VALIDATION_ERROR)';
      end if;
      v_next_methods := btrim(p_immediate->>'teaching_methods');
      if char_length(v_next_methods) < 10 or char_length(v_next_methods) > 3000 then
        raise exception 'Teaching methods must be between 10 and 3000 characters (VALIDATION_ERROR)';
      end if;
    else
      v_next_methods := v_profile.approved_teaching_methods;
    end if;

    if p_immediate ? 'strengths' then
      if p_immediate->'strengths' is not null and jsonb_typeof(p_immediate->'strengths') not in ('string', 'null') then
        raise exception 'strengths must be a string (VALIDATION_ERROR)';
      end if;
      v_next_strengths := btrim(coalesce(p_immediate->>'strengths', ''));
      if char_length(v_next_strengths) > 2000 then
        raise exception 'Strengths must be at most 2000 characters (VALIDATION_ERROR)';
      end if;
    else
      v_next_strengths := coalesce(v_profile.approved_strengths, '');
    end if;

    -- Experience items + strict validation + legacy 4-column dual-sync
    if (p_immediate ? 'has_experience') or (p_immediate ? 'experience_items') then
      if p_immediate ? 'has_experience' then
        if jsonb_typeof(p_immediate->'has_experience') <> 'boolean' then
          raise exception 'has_experience must be boolean (VALIDATION_ERROR)';
        end if;
        v_next_has_exp := (p_immediate->>'has_experience')::boolean;
      else
        if jsonb_typeof(p_immediate->'experience_items') <> 'array' then
          raise exception 'experience_items must be a JSON array (VALIDATION_ERROR)';
        end if;
        v_next_has_exp := jsonb_array_length(p_immediate->'experience_items') > 0;
      end if;

      if not v_next_has_exp then
        v_next_exp_items := '[]'::jsonb;
        v_next_exp_workplace := null;
        v_next_exp_period := null;
        v_next_exp_summary := null;
      else
        if p_immediate ? 'experience_items' then
          if jsonb_typeof(p_immediate->'experience_items') <> 'array' then
            raise exception 'experience_items must be a JSON array (VALIDATION_ERROR)';
          end if;
          v_sanitized_items := '[]'::jsonb;
          for v_exp_elem in select value from jsonb_array_elements(p_immediate->'experience_items')
          loop
            if jsonb_typeof(v_exp_elem) <> 'object' then
              raise exception 'Each experience item must be a JSON object (VALIDATION_ERROR)';
            end if;
            if (v_exp_elem ? 'workplace' and jsonb_typeof(v_exp_elem->'workplace') <> 'string')
               or not (v_exp_elem ? 'workplace') then
              raise exception 'Experience item workplace must be a string (VALIDATION_ERROR)';
            end if;
            if (v_exp_elem ? 'period' and jsonb_typeof(v_exp_elem->'period') <> 'string')
               or not (v_exp_elem ? 'period') then
              raise exception 'Experience item period must be a string (VALIDATION_ERROR)';
            end if;
            if (v_exp_elem ? 'summary')
               and jsonb_typeof(v_exp_elem->'summary') not in ('string', 'null') then
              raise exception 'Experience item summary must be a string (VALIDATION_ERROR)';
            end if;
            v_exp_wp := btrim(coalesce(v_exp_elem->>'workplace', ''));
            v_exp_per := btrim(coalesce(v_exp_elem->>'period', ''));
            v_exp_sum := btrim(coalesce(v_exp_elem->>'summary', ''));
            if char_length(v_exp_wp) < 1 or char_length(v_exp_wp) > 200 then
              raise exception 'Experience item workplace must be 1..200 characters (VALIDATION_ERROR)';
            end if;
            if char_length(v_exp_per) < 1 or char_length(v_exp_per) > 120 then
              raise exception 'Experience item period must be 1..120 characters (VALIDATION_ERROR)';
            end if;
            if char_length(v_exp_sum) > 500 then
              raise exception 'Experience item summary must be <= 500 characters (VALIDATION_ERROR)';
            end if;
            v_sanitized_items := v_sanitized_items || jsonb_build_array(
              jsonb_build_object(
                'workplace', v_exp_wp,
                'period', v_exp_per,
                'summary', v_exp_sum
              )
            );
          end loop;
          v_next_exp_items := v_sanitized_items;
        else
          v_next_exp_items := coalesce(v_profile.approved_experience_items, '[]'::jsonb);
        end if;

        if jsonb_array_length(v_next_exp_items) = 0 or jsonb_array_length(v_next_exp_items) > 5 then
          raise exception 'Experience items must contain 1 to 5 entries when declared (VALIDATION_ERROR)';
        end if;

        -- Derive legacy 4 columns strictly from normalized v_next_exp_items (no client override)
        v_first_item := v_next_exp_items->0;
        v_next_exp_workplace := nullif(btrim(coalesce(v_first_item->>'workplace', '')), '');
        v_next_exp_period := nullif(btrim(coalesce(v_first_item->>'period', '')), '');

        select string_agg(
          '• ' || btrim(coalesce(elem->>'workplace', '')) || ' (' || btrim(coalesce(elem->>'period', '')) || ')' ||
          case
            when nullif(btrim(coalesce(elem->>'summary', '')), '') is not null
              then ': ' || btrim(elem->>'summary')
            else ''
          end,
          E'\n'
          order by ord
        )
        into v_extra_lines
        from jsonb_array_elements(v_next_exp_items) with ordinality as t(elem, ord)
        where ord > 1;

        v_next_exp_summary := nullif(
          btrim(
            concat_ws(
              E'\n',
              nullif(btrim(coalesce(v_first_item->>'summary', '')), ''),
              nullif(v_extra_lines, '')
            )
          ),
          ''
        );
        if v_next_exp_summary is not null and char_length(v_next_exp_summary) > 2000 then
          v_next_exp_summary := left(v_next_exp_summary, 1997) || '...';
        end if;
      end if;
    else
      v_next_has_exp := v_profile.approved_has_experience;
      v_next_exp_items := coalesce(v_profile.approved_experience_items, '[]'::jsonb);
      v_next_exp_workplace := v_profile.approved_experience_workplace;
      v_next_exp_period := v_profile.approved_experience_period;
      v_next_exp_summary := v_profile.approved_experience_summary;
    end if;

    update public.tutor_profiles
    set
      is_public = v_next_is_public,
      teaching_formats = v_next_formats,
      teaching_areas = v_next_areas,
      draft_teaching_areas = v_next_draft_areas,
      approved_gender = v_next_gender,
      approved_subjects = v_next_subjects,
      approved_grade_levels = v_next_grades,
      approved_bio = v_next_bio,
      approved_teaching_methods = v_next_methods,
      approved_strengths = v_next_strengths,
      approved_has_experience = v_next_has_exp,
      approved_experience_workplace = v_next_exp_workplace,
      approved_experience_period = v_next_exp_period,
      approved_experience_summary = v_next_exp_summary,
      approved_experience_items = v_next_exp_items,
      last_immediate_save_op_id = coalesce(p_operation_id, last_immediate_save_op_id),
      updated_at = now()
    where id = v_profile.id;

    -- Keep local baseline in sync if Branch 2 also executes in the same save call
    v_profile.approved_gender := v_next_gender;
    v_profile.approved_subjects := v_next_subjects;
    v_profile.approved_grade_levels := v_next_grades;
    v_profile.approved_bio := v_next_bio;
    v_profile.approved_teaching_methods := v_next_methods;
    v_profile.approved_strengths := v_next_strengths;
    v_profile.approved_has_experience := v_next_has_exp;
    v_profile.approved_experience_workplace := v_next_exp_workplace;
    v_profile.approved_experience_period := v_next_exp_period;
    v_profile.approved_experience_summary := v_next_exp_summary;
    v_profile.approved_experience_items := v_next_exp_items;

    v_immediate_applied := true;
  end if;

  -- 2) Admin-reviewed Step 2 updates (portrait 3x4, CCCD full name, group, institution, academic details, credentials)
  v_has_revision_obj := (p_revision is not null and p_revision <> '{}'::jsonb);
  v_has_credentials := (p_credentials is not null and jsonb_array_length(p_credentials) > 0);

  if v_has_credentials and jsonb_array_length(p_credentials) > 15 then
    raise exception 'At most 15 credentials may be attached per submission (VALIDATION_ERROR)';
  end if;

  if v_has_revision_obj or v_has_credentials then
    if v_has_revision_obj then
      v_has_legacy_teaching_keys := (
        p_revision ?| array[
          'proposed_gender',
          'proposed_subjects',
          'proposed_grade_levels',
          'proposed_bio',
          'proposed_teaching_methods',
          'proposed_strengths',
          'proposed_has_experience',
          'proposed_experience_workplace',
          'proposed_experience_period',
          'proposed_experience_summary'
        ]
      );
    end if;

    -- Server-only derivation: client-supplied moderated_only is NEVER trusted
    if v_has_legacy_teaching_keys then
      v_moderated_only := false;
    elsif v_has_pending and not coalesce(v_pending.moderated_only, false) then
      v_moderated_only := false;
    else
      v_moderated_only := true;
    end if;

    v_prop_group := case
      when v_has_revision_obj and p_revision ? 'proposed_applicant_group'
        then nullif(btrim(coalesce(p_revision->>'proposed_applicant_group', '')), '')
      when v_has_pending then v_pending.proposed_applicant_group
      else v_profile.approved_applicant_group
    end;
    if v_prop_group is not null and v_prop_group not in ('student', 'professional') then
      raise exception 'Invalid proposed_applicant_group (VALIDATION_ERROR)';
    end if;

    if v_has_revision_obj and p_revision ? 'proposed_declared_full_name' and jsonb_typeof(p_revision->'proposed_declared_full_name') is distinct from 'null' then
      if jsonb_typeof(p_revision->'proposed_declared_full_name') <> 'string' then
        raise exception 'proposed_declared_full_name must be a string (VALIDATION_ERROR)';
      end if;
      v_prop_full_name := btrim(coalesce(p_revision->>'proposed_declared_full_name', ''));
      if char_length(v_prop_full_name) < 2 or char_length(v_prop_full_name) > 120 then
        raise exception 'proposed_declared_full_name must be 2..120 characters (VALIDATION_ERROR)';
      end if;
    else
      v_prop_full_name := case
        when v_has_pending then v_pending.proposed_declared_full_name
        else v_profile.declared_full_name
      end;
    end if;

    v_prop_gender := case
      when v_has_revision_obj and p_revision ? 'proposed_gender'
        then nullif(btrim(coalesce(p_revision->>'proposed_gender', '')), '')
      when v_has_pending then v_pending.proposed_gender
      else v_profile.approved_gender
    end;

    if v_has_revision_obj and p_revision ? 'proposed_institution' and jsonb_typeof(p_revision->'proposed_institution') is distinct from 'null' then
      if jsonb_typeof(p_revision->'proposed_institution') <> 'string' then
        raise exception 'proposed_institution must be a string (VALIDATION_ERROR)';
      end if;
      v_prop_institution := btrim(coalesce(p_revision->>'proposed_institution', ''));
      if char_length(v_prop_institution) < 2 or char_length(v_prop_institution) > 200 then
        raise exception 'proposed_institution must be 2..200 characters (VALIDATION_ERROR)';
      end if;
    else
      v_prop_institution := case
        when v_has_pending then v_pending.proposed_institution
        else v_profile.approved_institution
      end;
    end if;

    if v_has_revision_obj and p_revision ? 'proposed_academic_details' and jsonb_typeof(p_revision->'proposed_academic_details') is distinct from 'null' then
      if jsonb_typeof(p_revision->'proposed_academic_details') <> 'string' then
        raise exception 'proposed_academic_details must be a string (VALIDATION_ERROR)';
      end if;
      v_prop_academic := btrim(coalesce(p_revision->>'proposed_academic_details', ''));
      if char_length(v_prop_academic) < 2 or char_length(v_prop_academic) > 1500 then
        raise exception 'proposed_academic_details must be 2..1500 characters (VALIDATION_ERROR)';
      end if;
    else
      v_prop_academic := case
        when v_has_pending then v_pending.proposed_academic_details
        else v_profile.approved_academic_details
      end;
    end if;

    v_prop_subjects := case
      when v_has_revision_obj and p_revision ? 'proposed_subjects' then coalesce(
        (select array_agg(x) from jsonb_array_elements_text(p_revision->'proposed_subjects') as t(x)),
        '{}'::text[]
      )
      when v_has_pending then v_pending.proposed_subjects
      else v_profile.approved_subjects
    end;
    v_prop_grades := case
      when v_has_revision_obj and p_revision ? 'proposed_grade_levels' then coalesce(
        (select array_agg(x) from jsonb_array_elements_text(p_revision->'proposed_grade_levels') as t(x)),
        '{}'::text[]
      )
      when v_has_pending then v_pending.proposed_grade_levels
      else v_profile.approved_grade_levels
    end;
    v_prop_bio := case
      when v_has_revision_obj and p_revision ? 'proposed_bio' and p_revision->>'proposed_bio' is not null
        then p_revision->>'proposed_bio'
      when v_has_pending then v_pending.proposed_bio
      else v_profile.approved_bio
    end;
    v_prop_methods := case
      when v_has_revision_obj and p_revision ? 'proposed_teaching_methods' and p_revision->>'proposed_teaching_methods' is not null
        then p_revision->>'proposed_teaching_methods'
      when v_has_pending then v_pending.proposed_teaching_methods
      else v_profile.approved_teaching_methods
    end;
    v_prop_strengths := case
      when v_has_revision_obj and p_revision ? 'proposed_strengths'
        then coalesce(p_revision->>'proposed_strengths', '')
      when v_has_pending then v_pending.proposed_strengths
      else v_profile.approved_strengths
    end;
    v_prop_has_exp := case
      when v_has_revision_obj and p_revision ? 'proposed_has_experience'
        then coalesce((p_revision->>'proposed_has_experience')::boolean, false)
      when v_has_pending then v_pending.proposed_has_experience
      else v_profile.approved_has_experience
    end;
    v_prop_exp_workplace := case
      when not v_prop_has_exp then null
      when v_has_revision_obj and p_revision ? 'proposed_experience_workplace'
        then nullif(btrim(coalesce(p_revision->>'proposed_experience_workplace', '')), '')
      when v_has_pending then v_pending.proposed_experience_workplace
      else v_profile.approved_experience_workplace
    end;
    v_prop_exp_period := case
      when not v_prop_has_exp then null
      when v_has_revision_obj and p_revision ? 'proposed_experience_period'
        then nullif(btrim(coalesce(p_revision->>'proposed_experience_period', '')), '')
      when v_has_pending then v_pending.proposed_experience_period
      else v_profile.approved_experience_period
    end;
    v_prop_exp_summary := case
      when not v_prop_has_exp then null
      when v_has_revision_obj and p_revision ? 'proposed_experience_summary'
        then nullif(btrim(coalesce(p_revision->>'proposed_experience_summary', '')), '')
      when v_has_pending then v_pending.proposed_experience_summary
      else v_profile.approved_experience_summary
    end;
    v_prop_tutor_avatar_url := case
      when v_has_revision_obj and p_revision ? 'proposed_tutor_avatar_url'
        then nullif(btrim(coalesce(p_revision->>'proposed_tutor_avatar_url', '')), '')
      when v_has_pending then v_pending.proposed_tutor_avatar_url
      else v_profile.tutor_avatar_url
    end;

    -- Moderated-only revisions do not publish experience fields; satisfy professional experience check safely
    -- if switching group to 'professional' when legacy workplace/period snapshot is incomplete.
    if v_moderated_only and not v_has_legacy_teaching_keys and coalesce(v_prop_group, '') = 'professional' then
      if coalesce(btrim(v_prop_exp_workplace), '') = '' or coalesce(btrim(v_prop_exp_period), '') = '' then
        v_prop_has_exp := false;
        v_prop_exp_workplace := null;
        v_prop_exp_period := null;
        v_prop_exp_summary := null;
      end if;
    end if;

    v_rev_kind := coalesce(
      case when v_has_revision_obj then nullif(btrim(coalesce(p_revision->>'revision_kind', '')), '') else null end,
      case
        when v_has_credentials and v_has_revision_obj then 'combined'
        when v_has_credentials then 'credential_update'
        when v_has_pending then v_pending.revision_kind
        else 'profile_update'
      end
    );
    if v_rev_kind not in ('profile_update', 'credential_update', 'combined') then
      raise exception 'Invalid revision_kind (VALIDATION_ERROR)';
    end if;
    if v_has_pending and v_pending.revision_kind <> v_rev_kind then
      v_rev_kind := 'combined';
    end if;

    if v_has_pending then
      update public.tutor_profile_revisions
      set
        revision_kind = v_rev_kind,
        moderated_only = v_moderated_only,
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
        moderated_only,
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
        v_moderated_only,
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

    if v_has_credentials then
      for v_item in select value from jsonb_array_elements(p_credentials)
      loop
        if jsonb_typeof(v_item) <> 'object' then
          raise exception 'Each credential must be a JSON object (VALIDATION_ERROR)';
        end if;
        if coalesce(v_item->>'storage_path', '') not like (v_uid::text || '/%') then
          raise exception 'Credential storage_path outside owner namespace (FORBIDDEN)';
        end if;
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
          nullif(btrim(coalesce(v_item->>'checksum_sha256', '')), ''),
          coalesce(nullif(btrim(coalesce(v_item->>'storage_provider', '')), ''), 'supabase'),
          coalesce(nullif(btrim(coalesce(v_item->>'storage_bucket', '')), ''), c_credential_bucket),
          v_item->>'storage_path',
          coalesce(nullif(btrim(coalesce(v_item->>'upload_operation_id', '')), '')::uuid, p_operation_id)
        );
      end loop;
      select review_version into v_review_version
      from public.tutor_profile_revisions
      where id = v_revision_id;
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

-- 6. Update approve_tutor_profile_revision(uuid, integer, uuid) (single overload, SECURITY DEFINER)
-- Uses consistent tutor_profiles -> tutor_profile_revisions FOR UPDATE lock order to avoid 40P01 deadlocks
-- and respects moderated_only = true so immediate Step 1 edits made during Admin review are never overwritten.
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
  v_target_profile_id uuid;
  v_target_account_id uuid;
  v_rev public.tutor_profile_revisions;
  v_profile_status text;
  v_profile_found boolean := false;
begin
  if v_admin_id is null or not exists (
    select 1 from public.profiles where id = v_admin_id and is_admin = true
  ) then
    raise exception 'Admin privileges required';
  end if;

  -- Un-locked lookup first so we acquire locks strictly in (tutor_profiles -> tutor_profile_revisions) order
  select r.tutor_profile_id, r.account_id
  into v_target_profile_id, v_target_account_id
  from public.tutor_profile_revisions r
  where r.id = p_revision_id;

  if not found then
    raise exception 'Tutor profile revision not found';
  end if;

  select tp.verification_status into v_profile_status
  from public.tutor_profiles tp
  where tp.id = v_target_profile_id
    and tp.account_id = v_target_account_id
  for update;
  v_profile_found := found;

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

  if not v_profile_found then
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

  if coalesce(v_rev.moderated_only, false) then
    update public.tutor_profiles
    set
      approved_applicant_group = coalesce(v_rev.proposed_applicant_group, approved_applicant_group),
      approved_institution = coalesce(v_rev.proposed_institution, approved_institution),
      approved_academic_details = coalesce(v_rev.proposed_academic_details, approved_academic_details),
      declared_full_name = coalesce(nullif(btrim(v_rev.proposed_declared_full_name), ''), declared_full_name),
      tutor_avatar_url = coalesce(nullif(btrim(v_rev.proposed_tutor_avatar_url), ''), tutor_avatar_url),
      updated_at = now()
    where id = v_rev.tutor_profile_id
      and account_id = v_rev.account_id;
  else
    update public.tutor_profiles
    set
      approved_applicant_group = coalesce(v_rev.proposed_applicant_group, approved_applicant_group),
      approved_institution = coalesce(v_rev.proposed_institution, approved_institution),
      approved_academic_details = coalesce(v_rev.proposed_academic_details, approved_academic_details),
      declared_full_name = coalesce(nullif(btrim(v_rev.proposed_declared_full_name), ''), declared_full_name),
      approved_subjects = v_rev.proposed_subjects,
      approved_grade_levels = v_rev.proposed_grade_levels,
      approved_bio = v_rev.proposed_bio,
      approved_teaching_methods = v_rev.proposed_teaching_methods,
      approved_strengths = v_rev.proposed_strengths,
      approved_has_experience = v_rev.proposed_has_experience,
      approved_experience_workplace = v_rev.proposed_experience_workplace,
      approved_experience_period = v_rev.proposed_experience_period,
      approved_experience_summary = v_rev.proposed_experience_summary,
      approved_experience_items = case
        when v_rev.proposed_has_experience = false then '[]'::jsonb
        when coalesce(nullif(btrim(v_rev.proposed_experience_workplace), ''), '') <> ''
          or coalesce(nullif(btrim(v_rev.proposed_experience_period), ''), '') <> ''
          or coalesce(nullif(btrim(v_rev.proposed_experience_summary), ''), '') <> ''
          then jsonb_build_array(
            jsonb_build_object(
              'workplace', left(coalesce(nullif(btrim(v_rev.proposed_experience_workplace), ''), 'Kinh nghiệm giảng dạy'), 200),
              'period', left(coalesce(nullif(btrim(v_rev.proposed_experience_period), ''), 'Đã kê khai'), 120),
              'summary', left(coalesce(btrim(v_rev.proposed_experience_summary), ''), 500)
            )
          )
        else approved_experience_items
      end,
      tutor_avatar_url = coalesce(nullif(btrim(v_rev.proposed_tutor_avatar_url), ''), tutor_avatar_url),
      updated_at = now()
    where id = v_rev.tutor_profile_id
      and account_id = v_rev.account_id;
  end if;

  return v_rev.tutor_profile_id;
end;
$$;

revoke all on function public.approve_tutor_profile_revision(uuid, integer, uuid) from public, anon, authenticated;
grant execute on function public.approve_tutor_profile_revision(uuid, integer, uuid) to authenticated, service_role;
