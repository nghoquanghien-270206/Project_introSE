-- Fix UC-25 quota counting so only successful CV generations ('succeeded' / 'applied')
-- consume one of the three account-wide template attempts.
-- Failed provider calls ('failed') and stale abandoned 'pending' rows (>150s) never consume
-- quota or lock out layouts; an active in-flight 'pending' row blocks concurrent double-clicks.
-- Only the server may finalize reservations. Browser JWTs retain SELECT, never INSERT/UPDATE.
revoke insert, update on public.tutor_ai_cv_generations from authenticated;
revoke insert (account_id, tutor_profile_id, application_id, revision_id,
  source_context, raw_notes, input_context, model_name, prompt_version),
  update (generated_output, status, error_code, error_message,
  latency_ms, token_usage, applied_at, updated_at)
  on public.tutor_ai_cv_generations from authenticated;
drop policy if exists tutor_ai_cv_owner_insert on public.tutor_ai_cv_generations;
drop policy if exists tutor_ai_cv_owner_update on public.tutor_ai_cv_generations;

alter table public.tutor_ai_cv_generations
  add constraint tutor_ai_cv_success_has_output
  check (status not in ('succeeded', 'applied') or
    (generated_output is not null and pg_catalog.jsonb_typeof(generated_output) = 'object')) not valid;

create or replace function public.guard_tutor_cv_generation_transition()
returns trigger language plpgsql set search_path = '' as $$
declare v_count integer;
begin
  if old.status <> 'pending' then
    raise exception 'Completed CV generations are immutable';
  end if;
  if new.account_id is distinct from old.account_id
     or new.input_context is distinct from old.input_context
     or new.created_at is distinct from old.created_at then
    raise exception 'CV reservation identity is immutable';
  end if;
  if new.status not in ('succeeded', 'failed') then
    raise exception 'Invalid CV generation transition';
  end if;
  if new.status = 'succeeded' then
    if new.generated_output is null or pg_catalog.jsonb_typeof(new.generated_output) <> 'object' then
      raise exception 'Successful CV generation requires an output object';
    end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.account_id::text, 71025));
    select count(*) into v_count from public.tutor_ai_cv_generations
      where account_id = new.account_id and input_context->>'quota_policy' = 'three-templates-v1'
        and status in ('succeeded', 'applied');
    if v_count >= 3 then
      raise exception 'CV generation limit reached';
    end if;
  elsif new.generated_output is not null then
    raise exception 'Failed CV generation cannot contain output';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists guard_tutor_cv_generation_transition on public.tutor_ai_cv_generations;
create trigger guard_tutor_cv_generation_transition before update on public.tutor_ai_cv_generations
for each row execute function public.guard_tutor_cv_generation_transition();
revoke all on function public.guard_tutor_cv_generation_transition() from public, anon, authenticated;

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
    (case when pg_catalog.jsonb_typeof(p_input_context) = 'object'
      then p_input_context else '{}'::jsonb end) || jsonb_build_object(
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
