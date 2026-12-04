-- Fix UC-25 quota counting so only successful CV generations ('succeeded' / 'applied')
-- consume one of the three account-wide template attempts.
-- Failed provider calls ('failed') and stale abandoned 'pending' rows (>150s) never consume
-- quota or lock out layouts; an active in-flight 'pending' row blocks concurrent double-clicks.
create or replace function public.reserve_tutor_cv_generation(
  p_profile_id uuid, p_model_name text, p_prompt_version text,
  p_raw_notes text, p_input_context jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_count int;
  v_layout text;
  v_id uuid;
begin
  if v_user is null or not exists (
    select 1 from public.profiles a join public.tutor_profiles t on t.account_id = a.id
    where a.id = v_user and a.is_tutor and a.active_role = 'tutor'
      and t.id = p_profile_id and t.verification_status = 'verified'
  ) then
    raise sqlstate '42501' using message = 'Verified Tutor Mode required';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text, 71025));

  -- Release stale pending reservations left behind by crashed/aborted requests (> 150s)
  update public.tutor_ai_cv_generations
  set
    status = 'failed',
    error_code = coalesce(error_code, '504'),
    error_message = coalesce(error_message, 'Timed out before completion'),
    updated_at = now()
  where account_id = v_user
    and input_context->>'quota_policy' = 'three-templates-v1'
    and status = 'pending'
    and created_at < now() - interval '150 seconds';

  -- Prevent concurrent double-submits from overshooting the 3-success cap
  if exists (
    select 1 from public.tutor_ai_cv_generations
    where account_id = v_user
      and input_context->>'quota_policy' = 'three-templates-v1'
      and status = 'pending'
  ) then
    raise sqlstate 'PT409' using message = 'CV generation already in progress';
  end if;

  select count(*) into v_count
  from public.tutor_ai_cv_generations
  where account_id = v_user
    and input_context->>'quota_policy' = 'three-templates-v1'
    and status in ('succeeded', 'applied');

  if v_count >= 3 then
    raise sqlstate 'PT429' using message = 'CV generation limit reached (3 successful generations)';
  end if;

  select choice into v_layout
  from unnest(array['charcoal-sidebar', 'blue-columns', 'burgundy-header']) as choice
  where not exists (
    select 1 from public.tutor_ai_cv_generations g
    where g.account_id = v_user
      and g.input_context->>'quota_policy' = 'three-templates-v1'
      and g.status in ('succeeded', 'applied')
      and g.input_context->>'layout_id' = choice
  )
  order by random() limit 1;

  if v_layout is null then
    raise sqlstate 'PT429' using message = 'No CV layouts remaining';
  end if;

  insert into public.tutor_ai_cv_generations (
    account_id, tutor_profile_id, source_context, raw_notes, input_context, model_name, prompt_version
  ) values (
    v_user, p_profile_id, 'profile_edit', p_raw_notes,
    coalesce(p_input_context, '{}'::jsonb) || jsonb_build_object(
      'quota_policy', 'three-templates-v1',
      'layout_id', v_layout
    ),
    p_model_name, p_prompt_version
  )
  returning id into v_id;

  return jsonb_build_object(
    'generation_id', v_id,
    'layout_id', v_layout,
    'used', v_count + 1,
    'remaining', 2 - v_count
  );
end $$;

revoke all on function public.reserve_tutor_cv_generation(uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.reserve_tutor_cv_generation(uuid, text, text, text, jsonb) to authenticated;
