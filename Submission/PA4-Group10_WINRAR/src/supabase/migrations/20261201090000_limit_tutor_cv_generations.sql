-- Atomically reserve at most three paid AI attempts per account, across reloads/workers.
-- Existing generations before this policy remain historical and do not consume new slots.
create or replace function public.reserve_tutor_cv_generation(
  p_profile_id uuid, p_model_name text, p_prompt_version text,
  p_raw_notes text, p_input_context jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid(); v_count int; v_layout text; v_id uuid;
begin
  if v_user is null or not exists (
    select 1 from public.profiles a join public.tutor_profiles t on t.account_id = a.id
    where a.id = v_user and a.is_tutor and a.active_role = 'tutor'
      and t.id = p_profile_id and t.verification_status = 'verified'
  ) then raise sqlstate '42501' using message = 'Verified Tutor Mode required'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text, 71025));
  select count(*) into v_count from public.tutor_ai_cv_generations
    where account_id = v_user and input_context->>'quota_policy' = 'three-templates-v1';
  if v_count >= 3 then
    raise sqlstate 'PT429' using message = 'CV generation limit reached (3 attempts)';
  end if;
  select choice into v_layout
  from unnest(array['charcoal-sidebar','blue-columns','burgundy-header']) as choice
  where not exists (select 1 from public.tutor_ai_cv_generations g
    where g.account_id=v_user and g.input_context->>'quota_policy'='three-templates-v1'
    and g.input_context->>'layout_id'=choice)
  order by random() limit 1;
  if v_layout is null then raise sqlstate 'PT429' using message = 'No CV layouts remaining'; end if;
  insert into public.tutor_ai_cv_generations (
    account_id,tutor_profile_id,source_context,raw_notes,input_context,model_name,prompt_version
  ) values (v_user,p_profile_id,'profile_edit',p_raw_notes,
    coalesce(p_input_context,'{}'::jsonb) || jsonb_build_object(
      'quota_policy','three-templates-v1','layout_id',v_layout),p_model_name,p_prompt_version)
  returning id into v_id;
  return jsonb_build_object('generation_id',v_id,'layout_id',v_layout,
    'used',v_count+1,'remaining',2-v_count);
end $$;
revoke all on function public.reserve_tutor_cv_generation(uuid,text,text,text,jsonb) from public,anon;
grant execute on function public.reserve_tutor_cv_generation(uuid,text,text,text,jsonb) to authenticated;
