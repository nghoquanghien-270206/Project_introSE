-- X1 Shared Database Foundation (Migration 2 of 3): Tuition Requests, Availability Slots & Applications
-- Consolidates Anh Võ's finalized PA4 Tuition schema (PR #22: 20261118 + 20261124 + TUITION_X1_HANDOFF.md)
-- Clean baseline for Supabase dev (no legacy_tutor_availability_slots archive table needed).
-- Adds UNIQUE (id, request_id) on class_applications so Insurance class_engagements can enforce
-- a composite ON DELETE RESTRICT foreign key guaranteeing application-request integrity.

-- ============================================================================
-- 1. public.tuition_requests
-- ============================================================================
create table public.tuition_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  publication_key uuid not null default gen_random_uuid(),
  title text not null check (char_length(title) between 5 and 200),
  subject text not null check (char_length(subject) between 2 and 100),
  additional_subjects text[] not null default '{}',
  grade text not null check (
    char_length(grade) between 2 and 50
    and grade in (
      'grade_1','grade_2','grade_3','grade_4','grade_5','grade_6',
      'grade_7','grade_8','grade_9','grade_10','grade_11','grade_12',
      'university','other'
    )
  ),
  budget numeric(12, 2) not null check (budget > 0),
  price_unit text not null default 'hour' check (price_unit in ('hour', 'session')),
  learning_mode text not null default 'in_person' check (learning_mode in ('in_person', 'online')),
  status text not null default 'available' check (status in ('available', 'in_trial', 'assigned', 'cancelled')),
  schedule_type text not null default 'fixed' check (schedule_type in ('fixed', 'flexible')),
  sessions_per_week smallint not null default 2 check (sessions_per_week between 1 and 7),
  session_minutes integer check (session_minutes is null or session_minutes between 1 and 1440),
  public_street text not null default '',
  district text not null default '',
  public_area text not null default '',
  student_information text not null default '' check (char_length(student_information) <= 1000),
  tutor_requirements text not null default '' check (char_length(tutor_requirements) <= 1000),
  student_notes text not null default '' check (char_length(student_notes) <= 1000),
  closure_reason text not null default '',
  closed_at timestamptz,
  needs_spec_review boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tuition_publication_once unique (user_id, publication_key),
  constraint tuition_requests_id_user_unique unique (id, user_id)
);

-- ============================================================================
-- 2. public.tuition_request_private_details (Owner-only until contact release)
-- ============================================================================
create table public.tuition_request_private_details (
  request_id uuid primary key references public.tuition_requests(id) on delete cascade,
  full_address text not null default '' check (char_length(full_address) <= 1000),
  legacy_payload jsonb
);

-- ============================================================================
-- 3. public.availability_slots (Learner Preferred Schedule Only)
-- ============================================================================
create table public.availability_slots (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.tuition_requests(id) on delete cascade,
  day_of_week text not null check (
    day_of_week in ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')
  ),
  start_time time not null,
  end_time time not null check (end_time > start_time),
  created_at timestamptz not null default now(),
  constraint availability_minute_precision check (
    extract(second from start_time) = 0 and extract(second from end_time) = 0
  )
);

create unique index availability_exact_range
  on public.availability_slots (request_id, day_of_week, start_time, end_time);

-- ============================================================================
-- 4. public.class_applications (Candidate Queue & Selection)
-- ============================================================================
create table public.class_applications (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.tuition_requests(id) on delete cascade,
  tutor_id uuid not null references public.profiles(id) on delete cascade,
  proposed_rate numeric(12, 2) check (proposed_rate is null or proposed_rate > 0),
  proposed_rate_unit text not null default 'hour' check (proposed_rate_unit in ('hour', 'session')),
  note text not null default '' check (char_length(note) <= 1000),
  status text not null default 'pending' check (
    status in ('pending', 'selected', 'trial_scheduled', 'assigned', 'closed_unselected', 'withdrawn')
  ),
  applied_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  selected_at timestamptz,
  constraint class_applications_unique_pair unique (request_id, tutor_id),
  constraint class_applications_id_request_unique unique (id, request_id),
  constraint class_applications_id_request_tutor_unique unique (id, request_id, tutor_id)
);

create unique index applications_one_active_candidate
  on public.class_applications (request_id)
  where status in ('selected', 'trial_scheduled', 'assigned');

-- ============================================================================
-- 5. public.tuition_request_events (Durable Outbox Source for X5)
-- ============================================================================
create table public.tuition_request_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.tuition_requests(id),
  application_id uuid,
  event_type text not null check (
    event_type in (
      'candidate_selected',
      'class_assigned',
      'request_closed',
      'application_withdrawn',
      'recruitment_reopened'
    )
  ),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  delivered_at timestamptz,
  constraint tuition_request_events_application_same_request
    foreign key (application_id, request_id)
    references public.class_applications(id, request_id)
);

-- ============================================================================
-- 6. Deferred Schedule Validation & Monthly Estimate Functions
-- ============================================================================
create function public.validate_tuition_schedule(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.tuition_requests;
  n integer;
  capacity integer;
begin
  select * into r from public.tuition_requests where id = p_request;
  if not found or r.status = 'cancelled' or r.needs_spec_review then
    return;
  end if;

  if r.learning_mode = 'in_person' and (
    trim(r.public_street) = ''
    or trim(r.district) = ''
    or not exists (
      select 1 from public.tuition_request_private_details p
      where p.request_id = r.id and trim(p.full_address) <> ''
    )
  ) then
    raise exception 'In-person learning requires public street/district and private address';
  end if;

  select count(*) into n from public.availability_slots where request_id = p_request;
  if n = 0 then
    raise exception 'At least one valid schedule range is required';
  end if;

  if exists (
    select 1
    from public.availability_slots a
    join public.availability_slots b
      on a.request_id = b.request_id
     and a.day_of_week = b.day_of_week
     and a.id < b.id
     and a.start_time < b.end_time
     and b.start_time < a.end_time
    where a.request_id = p_request
  ) then
    raise exception 'Schedule ranges must not overlap';
  end if;

  if r.schedule_type = 'fixed' then
    if n <> r.sessions_per_week then
      raise exception 'Fixed frequency must match scheduled lessons';
    end if;
  else
    if r.session_minutes is null then
      raise exception 'Flexible schedule requires session duration';
    end if;
    select sum(floor(extract(epoch from (end_time - start_time)) / 60 / r.session_minutes))::integer
      into capacity
    from public.availability_slots
    where request_id = p_request;
    if coalesce(capacity, 0) < r.sessions_per_week then
      raise exception 'Flexible windows cannot fit intended lessons';
    end if;
  end if;
end $$;

create function public.check_tuition_schedule_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if TG_TABLE_NAME = 'tuition_requests' then
    perform public.validate_tuition_schedule(new.id);
  else
    if TG_OP <> 'INSERT' then
      perform public.validate_tuition_schedule(old.request_id);
    end if;
    if TG_OP <> 'DELETE' then
      perform public.validate_tuition_schedule(new.request_id);
    end if;
  end if;
  return null;
end $$;

create constraint trigger tuition_schedule_request
  after insert or update on public.tuition_requests
  deferrable initially deferred
  for each row execute function public.check_tuition_schedule_change();

create constraint trigger tuition_schedule_slots
  after insert or update or delete on public.availability_slots
  deferrable initially deferred
  for each row execute function public.check_tuition_schedule_change();

create function public.check_tuition_private_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if TG_OP <> 'INSERT' then
    perform public.validate_tuition_schedule(old.request_id);
  end if;
  if TG_OP <> 'DELETE' then
    perform public.validate_tuition_schedule(new.request_id);
  end if;
  return null;
end $$;

create constraint trigger tuition_private_required
  after insert or update or delete on public.tuition_request_private_details
  deferrable initially deferred
  for each row execute function public.check_tuition_private_change();

create function public.tuition_monthly_estimate(p_request uuid) returns numeric
language sql stable security invoker set search_path = '' as $$
  select round(
    r.budget * 4 * case
      when r.price_unit = 'session' then r.sessions_per_week::numeric
      when r.schedule_type = 'flexible' then r.sessions_per_week * r.session_minutes / 60.0
      else (
        select sum(extract(epoch from (s.end_time - s.start_time)) / 3600)
        from public.availability_slots s
        where s.request_id = r.id
      )
    end,
    2
  )
  from public.tuition_requests r
  where r.id = p_request
$$;

-- ============================================================================
-- 7. Application Lifecycle Guard & Transactional RPCs
-- ============================================================================
create function public.guard_tuition_application() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  request_state text;
begin
  if TG_OP = 'UPDATE' and (
    new.id <> old.id
    or new.request_id <> old.request_id
    or new.tutor_id <> old.tutor_id
    or new.applied_at <> old.applied_at
  ) then
    raise exception 'Application identity is immutable';
  end if;

  select status into request_state
  from public.tuition_requests
  where id = new.request_id
  for update;

  if TG_OP = 'INSERT' then
    if new.status <> 'pending' or request_state <> 'available' then
      raise exception 'Request is not accepting applications';
    end if;
  elsif old.status is distinct from new.status then
    if not (
      (old.status = 'pending' and new.status in ('selected', 'withdrawn', 'closed_unselected'))
      or (old.status = 'selected' and new.status in ('trial_scheduled', 'assigned', 'closed_unselected'))
      or (old.status = 'trial_scheduled' and new.status in ('assigned', 'closed_unselected'))
    ) then
      raise exception 'Invalid application transition';
    end if;
  elsif current_user = 'authenticated' and old.status <> 'pending' then
    raise exception 'Only pending applications can be edited';
  end if;

  new.updated_at = now();
  return new;
end $$;

create trigger tuition_application_guard
  before insert or update on public.class_applications
  for each row execute function public.guard_tuition_application();

create function public.record_tuition_application_result() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  if new.status = 'trial_scheduled' then
    update public.tuition_requests
    set status = 'in_trial', updated_at = now()
    where id = new.request_id;
  elsif new.status = 'assigned' then
    update public.tuition_requests
    set status = 'assigned', updated_at = now()
    where id = new.request_id;

    update public.class_applications
    set status = 'closed_unselected'
    where request_id = new.request_id
      and id <> new.id
      and status = 'pending';

    insert into public.tuition_request_events (request_id, application_id, event_type)
    values (new.request_id, new.id, 'class_assigned');
  end if;

  return new;
end $$;

create trigger tuition_application_result
  after update on public.class_applications
  for each row execute function public.record_tuition_application_result();

create function public.select_tuition_candidate(p_application uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  a public.class_applications;
  r public.tuition_requests;
begin
  select * into a from public.class_applications where id = p_application;
  if not found then
    raise exception 'Application unavailable';
  end if;

  select * into r from public.tuition_requests where id = a.request_id for update;
  if r.user_id is distinct from auth.uid() or not exists (
    select 1 from public.profiles where id = auth.uid() and active_role = 'learner'
  ) then
    raise exception 'Learner owner required';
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

  if not exists (select 1 from public.profiles where id = a.tutor_id and is_tutor = true) then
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
      'selected_at', now(),
      'payment_open_by', now() + interval '24 hours',
      'tuition_amount', r.budget,
      'tuition_unit', r.price_unit,
      'sessions_per_week', r.sessions_per_week,
      'monthly_tuition', public.tuition_monthly_estimate(r.id)
    )
  );
end $$;

create function public.withdraw_tuition_application(p_application uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  a public.class_applications;
begin
  select * into a from public.class_applications where id = p_application;
  if not found then
    raise exception 'Application unavailable';
  end if;

  perform 1 from public.tuition_requests where id = a.request_id for update;
  select * into a from public.class_applications where id = p_application for update;

  if a.tutor_id is distinct from auth.uid() or not exists (
    select 1 from public.profiles where id = auth.uid() and is_tutor = true and active_role = 'tutor'
  ) then
    raise exception 'Verified tutor required';
  end if;

  if a.status = 'withdrawn' then
    return;
  end if;
  if a.status <> 'pending' then
    raise exception 'Only pending applications can be withdrawn';
  end if;

  update public.class_applications set status = 'withdrawn' where id = a.id;
  insert into public.tuition_request_events (request_id, application_id, event_type)
  values (a.request_id, a.id, 'application_withdrawn');
end $$;

create function public.close_tuition_request(p_request uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.tuition_requests;
begin
  select * into r from public.tuition_requests where id = p_request for update;
  if not found or r.user_id is distinct from auth.uid() or not exists (
    select 1 from public.profiles where id = auth.uid() and active_role = 'learner'
  ) then
    raise exception 'Learner owner required';
  end if;

  if p_reason is null or length(trim(p_reason)) not between 1 and 1000 then
    raise exception 'Closure reason required';
  end if;

  if r.status = 'cancelled' then
    return;
  end if;
  if r.status <> 'available' or exists (
    select 1 from public.class_applications
    where request_id = r.id and status in ('selected', 'trial_scheduled', 'assigned')
  ) then
    raise exception 'Use the owning class workflow';
  end if;

  update public.tuition_requests
  set status = 'cancelled', closure_reason = trim(p_reason), closed_at = now(), updated_at = now()
  where id = r.id;

  update public.class_applications
  set status = 'closed_unselected'
  where request_id = r.id and status = 'pending';

  insert into public.tuition_request_events (request_id, event_type)
  values (r.id, 'request_closed');
end $$;

create function public.reopen_tuition_recruitment(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.tuition_requests;
begin
  select * into r from public.tuition_requests where id = p_request for update;
  if not found or r.status in ('assigned', 'cancelled') then
    raise exception 'Recruitment cannot reopen';
  end if;

  if r.status = 'available' and not exists (
    select 1 from public.class_applications
    where request_id = r.id and status in ('selected', 'trial_scheduled')
  ) then
    return;
  end if;

  update public.class_applications
  set status = 'closed_unselected'
  where request_id = r.id and status in ('selected', 'trial_scheduled');

  update public.tuition_requests
  set status = 'available', updated_at = now()
  where id = r.id;

  insert into public.tuition_request_events (request_id, event_type)
  values (r.id, 'recruitment_reopened');
end $$;

create function public.publish_tuition_request(
  p_key uuid,
  p_details jsonb,
  p_slots jsonb,
  p_private_address text default ''
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  result_id uuid;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles where id = auth.uid() and active_role = 'learner'
  ) then
    raise exception 'Learner session required';
  end if;
  if p_key is null then
    raise exception 'Publication key required';
  end if;

  select id into result_id
  from public.tuition_requests
  where user_id = auth.uid() and publication_key = p_key;
  if found then
    return result_id;
  end if;

  if jsonb_typeof(p_details) is distinct from 'object'
    or jsonb_typeof(p_slots) is distinct from 'array'
    or jsonb_array_length(p_slots) = 0
  then
    raise exception 'Request details and schedule required';
  end if;

  insert into public.tuition_requests (
    user_id, publication_key, title, subject, grade, budget, price_unit,
    schedule_type, sessions_per_week, session_minutes, learning_mode,
    public_street, district, public_area, additional_subjects,
    student_information, tutor_requirements, student_notes
  ) values (
    auth.uid(),
    p_key,
    p_details->>'title',
    p_details->>'subject',
    p_details->>'grade',
    (p_details->>'budget')::numeric,
    coalesce(p_details->>'price_unit', 'hour'),
    coalesce(p_details->>'schedule_type', 'fixed'),
    (p_details->>'sessions_per_week')::smallint,
    nullif(p_details->>'session_minutes', '')::integer,
    coalesce(p_details->>'learning_mode', 'in_person'),
    coalesce(p_details->>'public_street', ''),
    coalesce(p_details->>'district', ''),
    coalesce(p_details->>'public_area', ''),
    array(select jsonb_array_elements_text(coalesce(p_details->'additional_subjects', '[]'::jsonb))),
    coalesce(p_details->>'student_information', ''),
    coalesce(p_details->>'tutor_requirements', ''),
    coalesce(p_details->>'student_notes', '')
  )
  on conflict (user_id, publication_key) do nothing
  returning id into result_id;

  if result_id is null then
    select id into result_id
    from public.tuition_requests
    where user_id = auth.uid() and publication_key = p_key;
    return result_id;
  end if;

  insert into public.tuition_request_private_details (request_id, full_address)
  values (result_id, coalesce(p_private_address, ''));

  insert into public.availability_slots (request_id, day_of_week, start_time, end_time)
  select
    result_id,
    s->>'day_of_week',
    (s->>'start_time')::time,
    (s->>'end_time')::time
  from jsonb_array_elements(p_slots) s;

  perform public.validate_tuition_schedule(result_id);
  return result_id;
end $$;

-- ============================================================================
-- 8. Least-Privilege Column Grants & RLS Policies
-- ============================================================================
alter table public.tuition_requests enable row level security;
alter table public.tuition_request_private_details enable row level security;
alter table public.availability_slots enable row level security;
alter table public.class_applications enable row level security;
alter table public.tuition_request_events enable row level security;

revoke all on
  public.tuition_requests,
  public.tuition_request_private_details,
  public.availability_slots,
  public.class_applications,
  public.tuition_request_events
from public, anon, authenticated;

grant select on public.tuition_requests, public.availability_slots to anon, authenticated;
grant select on public.class_applications, public.tuition_request_private_details to authenticated;

grant insert (
  user_id, publication_key, title, subject, grade, budget, price_unit, learning_mode,
  public_street, district, public_area, schedule_type, sessions_per_week, session_minutes,
  additional_subjects, student_notes, student_information, tutor_requirements
) on public.tuition_requests to authenticated;

grant update (
  title, subject, grade, budget, price_unit, learning_mode,
  public_street, district, public_area, schedule_type, sessions_per_week, session_minutes,
  additional_subjects, student_notes, student_information, tutor_requirements
) on public.tuition_requests to authenticated;

grant insert (request_id, day_of_week, start_time, end_time),
      update (day_of_week, start_time, end_time),
      delete on public.availability_slots to authenticated;

grant insert (request_id, tutor_id, proposed_rate, proposed_rate_unit, note),
      update (proposed_rate, proposed_rate_unit, note) on public.class_applications to authenticated;

grant insert (request_id, full_address),
      update (full_address) on public.tuition_request_private_details to authenticated;

grant all on
  public.tuition_requests,
  public.tuition_request_private_details,
  public.availability_slots,
  public.class_applications,
  public.tuition_request_events
to service_role;

create function public.has_tuition_application(p_request uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.class_applications
    where request_id = p_request and tutor_id = auth.uid()
  )
$$;

create function public.owns_editable_tuition_request(p_request uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.tuition_requests r
    join public.profiles p on p.id = r.user_id
    where r.id = p_request
      and p.id = auth.uid()
      and p.active_role = 'learner'
      and r.status = 'available'
      and not exists (
        select 1 from public.class_applications a
        where a.request_id = r.id and a.status in ('selected', 'trial_scheduled', 'assigned')
      )
  )
$$;

create function public.owns_tuition_request(p_request uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.tuition_requests
    where id = p_request and user_id = auth.uid()
  )
$$;

create policy requests_read on public.tuition_requests
  for select to anon, authenticated using (
    (not needs_spec_review and status in ('available', 'in_trial'))
    or user_id = (select auth.uid())
  );

create policy requests_applicant_read on public.tuition_requests
  for select to authenticated using (public.has_tuition_application(id));

create policy requests_create on public.tuition_requests
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and status = 'available'
    and exists (select 1 from public.profiles where id = (select auth.uid()) and active_role = 'learner')
  );

create policy requests_edit on public.tuition_requests
  for update to authenticated
  using (public.owns_editable_tuition_request(id))
  with check (user_id = (select auth.uid()) and status = 'available');

create policy slots_read on public.availability_slots
  for select to anon, authenticated using (
    exists (
      select 1 from public.tuition_requests r
      where r.id = request_id
        and (
          r.status in ('available', 'in_trial')
          or r.user_id = (select auth.uid())
          or public.has_tuition_application(r.id)
        )
    )
  );

create policy slots_write on public.availability_slots
  for all to authenticated
  using (public.owns_editable_tuition_request(request_id))
  with check (public.owns_editable_tuition_request(request_id));

create policy private_read on public.tuition_request_private_details
  for select to authenticated using (public.owns_tuition_request(request_id));

create policy private_insert on public.tuition_request_private_details
  for insert to authenticated with check (public.owns_editable_tuition_request(request_id));

create policy private_update on public.tuition_request_private_details
  for update to authenticated
  using (public.owns_editable_tuition_request(request_id))
  with check (public.owns_editable_tuition_request(request_id));

create policy applications_read on public.class_applications
  for select to authenticated using (
    tutor_id = (select auth.uid()) or public.owns_tuition_request(request_id)
  );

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
      where id = request_id and status = 'available' and user_id <> (select auth.uid())
    )
  );

create policy applications_edit on public.class_applications
  for update to authenticated
  using (
    tutor_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and is_tutor = true and active_role = 'tutor'
    )
  )
  with check (tutor_id = (select auth.uid()) and status = 'pending');

-- Explicit function execution grants (no implicit PUBLIC execution on SECURITY DEFINER helpers)
revoke all on function
  public.validate_tuition_schedule(uuid),
  public.check_tuition_schedule_change(),
  public.check_tuition_private_change(),
  public.tuition_monthly_estimate(uuid),
  public.guard_tuition_application(),
  public.record_tuition_application_result(),
  public.select_tuition_candidate(uuid),
  public.withdraw_tuition_application(uuid),
  public.close_tuition_request(uuid, text),
  public.reopen_tuition_recruitment(uuid),
  public.publish_tuition_request(uuid, jsonb, jsonb, text),
  public.has_tuition_application(uuid),
  public.owns_editable_tuition_request(uuid),
  public.owns_tuition_request(uuid)
from public, anon, authenticated;

grant execute on function
  public.tuition_monthly_estimate(uuid),
  public.has_tuition_application(uuid),
  public.owns_editable_tuition_request(uuid),
  public.owns_tuition_request(uuid)
to anon, authenticated, service_role;

grant execute on function
  public.publish_tuition_request(uuid, jsonb, jsonb, text),
  public.select_tuition_candidate(uuid),
  public.withdraw_tuition_application(uuid),
  public.close_tuition_request(uuid, text)
to authenticated;

grant execute on function
  public.validate_tuition_schedule(uuid),
  public.reopen_tuition_recruitment(uuid)
to service_role;
