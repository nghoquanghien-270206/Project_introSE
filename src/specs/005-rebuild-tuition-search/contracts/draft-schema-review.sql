-- REVIEW CANDIDATE ONLY. Not a migration and never applied by this task.
-- Table, RLS and RPC candidates for T031/T032 owner review.
-- PostgreSQL execution has NOT been verified in this environment.

create table public.tuition_request_drafts (
  id uuid primary key,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  revision bigint not null check (revision > 0),
  schema_version integer not null default 1 check (schema_version = 1),
  step integer not null check (step between 1 and 3),
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and octet_length(payload::text) <= 65536
  ),
  publication_key uuid not null default gen_random_uuid(),
  last_mutation_id uuid not null,
  -- Canonical operation input for exact replay equality, not a public field.
  -- Includes operation, expected revision and normalized body. Payload may be
  -- duplicated here; choose this explicit cost over a new digest dependency.
  last_mutation_input jsonb not null check (
    jsonb_typeof(last_mutation_input) = 'object'
    and octet_length(last_mutation_input::text) <= 65536
  ),
  state text not null default 'editing'
    check (state in ('editing', 'published', 'discarded')),
  published_request_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, publication_key),
  foreign key (published_request_id, owner_id)
    references public.tuition_requests(id, user_id) on delete restrict,
  check ((state = 'published') = (published_request_id is not null))
);

create index tuition_drafts_editing_owner_updated
  on public.tuition_request_drafts(owner_id, updated_at desc, id)
  where state = 'editing';

alter table public.tuition_request_drafts enable row level security;
revoke all on public.tuition_request_drafts from public, anon, authenticated;
grant select on public.tuition_request_drafts to authenticated;
create policy tuition_drafts_owner_learner_read
  on public.tuition_request_drafts for select to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.active_role = 'learner'
    )
  );

-- ============================================================================
-- Candidate Transactional RPCs (Review Pending — Not Applied)
-- ============================================================================
create or replace function public.save_tuition_draft(
  p_draft_id uuid,
  p_expected_revision bigint,
  p_mutation_id uuid,
  p_schema_version integer,
  p_step integer,
  p_payload jsonb
) returns public.tuition_request_drafts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_row public.tuition_request_drafts;
  v_payload jsonb;
  v_op_input jsonb;
  v_allowed_keys constant text[] := array[
    'title', 'subject', 'additional_subjects', 'grade', 'budget', 'price_unit',
    'learning_mode', 'public_street', 'district', 'public_area', 'full_address',
    'student_information', 'tutor_requirements', 'student_notes',
    'schedule_type', 'sessions_per_week', 'session_minutes', 'slots'
  ];
begin
  if v_owner is null or not exists (
    select 1 from public.profiles p where p.id = v_owner and p.active_role = 'learner'
  ) then
    raise exception 'Learner session required';
  end if;

  if p_draft_id is null or p_mutation_id is null or p_expected_revision is null or p_expected_revision < 0 then
    raise exception 'Invalid draft parameters';
  end if;
  if p_schema_version is distinct from 1 or p_step is null or p_step not between 1 and 3 then
    raise exception 'Unsupported draft version or step';
  end if;
  if jsonb_typeof(p_payload) is distinct from 'object' then
    raise exception 'Draft payload must be a JSON object';
  end if;
  if exists (
    select 1 from jsonb_object_keys(p_payload) as k where k <> all(v_allowed_keys)
  ) then
    raise exception 'Unsupported draft payload field';
  end if;

  v_payload := p_payload;
  if v_payload->>'learning_mode' = 'online' then
    v_payload := v_payload || jsonb_build_object(
      'full_address', '',
      'public_street', '',
      'district', '',
      'public_area', ''
    );
  end if;

  if octet_length(v_payload::text) > 65536 then
    raise exception 'Draft payload exceeds 64 KiB limit';
  end if;

  v_op_input := jsonb_build_object(
    'op', 'save',
    'expected_revision', p_expected_revision,
    'schema_version', p_schema_version,
    'step', p_step,
    'payload', v_payload
  );
  if octet_length(v_op_input::text) > 65536 then
    raise exception 'Draft mutation input exceeds 64 KiB limit';
  end if;

  select * into v_row from public.tuition_request_drafts where id = p_draft_id for update;
  if not found then
    if p_expected_revision <> 0 then
      raise exception 'Draft revision conflict';
    end if;
    insert into public.tuition_request_drafts (
      id, owner_id, revision, schema_version, step, payload, last_mutation_id, last_mutation_input
    ) values (
      p_draft_id, v_owner, 1, p_schema_version, p_step, v_payload, p_mutation_id, v_op_input
    )
    on conflict (id) do nothing
    returning * into v_row;

    if v_row.id is not null then
      return v_row;
    end if;

    select * into v_row from public.tuition_request_drafts where id = p_draft_id for update;
  end if;

  if v_row.owner_id is distinct from v_owner then
    raise exception 'Learner owner required';
  end if;

  if v_row.last_mutation_id = p_mutation_id then
    if v_row.last_mutation_input = v_op_input then
      return v_row;
    end if;
    raise exception 'Draft mutation conflict';
  end if;

  if v_row.state <> 'editing' or v_row.revision <> p_expected_revision then
    raise exception 'Draft revision conflict';
  end if;

  update public.tuition_request_drafts
  set
    step = p_step,
    payload = v_payload,
    revision = v_row.revision + 1,
    last_mutation_id = p_mutation_id,
    last_mutation_input = v_op_input,
    updated_at = now()
  where id = v_row.id
  returning * into v_row;

  return v_row;
end $$;

create or replace function public.discard_tuition_draft(
  p_draft_id uuid,
  p_expected_revision bigint,
  p_mutation_id uuid
) returns public.tuition_request_drafts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_row public.tuition_request_drafts;
  v_op_input jsonb;
begin
  if v_owner is null or not exists (
    select 1 from public.profiles p where p.id = v_owner and p.active_role = 'learner'
  ) then
    raise exception 'Learner session required';
  end if;

  if p_draft_id is null or p_mutation_id is null or p_expected_revision is null or p_expected_revision < 1 then
    raise exception 'Invalid draft discard parameters';
  end if;

  select * into v_row from public.tuition_request_drafts where id = p_draft_id for update;
  if not found or v_row.owner_id is distinct from v_owner then
    raise exception 'Draft unavailable';
  end if;

  v_op_input := jsonb_build_object(
    'op', 'discard',
    'expected_revision', p_expected_revision
  );

  if v_row.last_mutation_id = p_mutation_id then
    if v_row.last_mutation_input = v_op_input then
      return v_row;
    end if;
    raise exception 'Draft mutation conflict';
  end if;

  if v_row.state <> 'editing' or v_row.revision <> p_expected_revision then
    raise exception 'Draft revision conflict';
  end if;

  update public.tuition_request_drafts
  set
    state = 'discarded',
    revision = v_row.revision + 1,
    last_mutation_id = p_mutation_id,
    last_mutation_input = v_op_input,
    updated_at = now()
  where id = v_row.id
  returning * into v_row;

  return v_row;
end $$;

create or replace function public.publish_tuition_draft(
  p_draft_id uuid,
  p_expected_revision bigint,
  p_publication_key uuid
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_row public.tuition_request_drafts;
  v_request_id uuid;
  v_details jsonb;
  v_slots jsonb;
begin
  if v_owner is null or not exists (
    select 1 from public.profiles p where p.id = v_owner and p.active_role = 'learner'
  ) then
    raise exception 'Learner session required';
  end if;

  if p_draft_id is null or p_publication_key is null or p_expected_revision is null or p_expected_revision < 1 then
    raise exception 'Invalid draft publish parameters';
  end if;

  select * into v_row from public.tuition_request_drafts where id = p_draft_id for update;
  if not found or v_row.owner_id is distinct from v_owner then
    raise exception 'Draft unavailable';
  end if;

  if v_row.publication_key is distinct from p_publication_key then
    raise exception 'Publication key mismatch';
  end if;

  -- Replay original committed publication before checking stale revision.
  if v_row.state = 'published' and v_row.published_request_id is not null then
    return v_row.published_request_id;
  end if;

  if v_row.state <> 'editing' or v_row.revision <> p_expected_revision then
    raise exception 'Draft revision conflict';
  end if;

  v_slots := coalesce(v_row.payload->'slots', '[]'::jsonb);
  if jsonb_typeof(v_slots) is distinct from 'array' or jsonb_array_length(v_slots) = 0 then
    raise exception 'Request details and schedule required';
  end if;

  v_details := v_row.payload - 'slots' - 'full_address';
  v_request_id := public.publish_tuition_request(
    v_row.publication_key,
    v_details,
    v_slots,
    coalesce(v_row.payload->>'full_address', '')
  );

  update public.tuition_request_drafts
  set
    state = 'published',
    published_request_id = v_request_id,
    revision = v_row.revision + 1,
    updated_at = now()
  where id = v_row.id;

  return v_request_id;
end $$;

revoke all on function public.save_tuition_draft(uuid, bigint, uuid, integer, integer, jsonb) from public, anon, authenticated;
revoke all on function public.discard_tuition_draft(uuid, bigint, uuid) from public, anon, authenticated;
revoke all on function public.publish_tuition_draft(uuid, bigint, uuid) from public, anon, authenticated;

grant execute on function public.save_tuition_draft(uuid, bigint, uuid, integer, integer, jsonb) to authenticated;
grant execute on function public.discard_tuition_draft(uuid, bigint, uuid) to authenticated;
grant execute on function public.publish_tuition_draft(uuid, bigint, uuid) to authenticated;
