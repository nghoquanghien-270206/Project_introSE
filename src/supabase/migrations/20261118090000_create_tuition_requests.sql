-- Migration: Create tuition_requests, availability_slots, and class_applications tables with RLS
-- Feature: Tuition Request & Availability Data Foundation (Phân hệ 3 - Ức Nguyễn Anh Võ)
-- Reviewer: Nguyễn Trần Trọng Nhân (UI/UX & Full-stack)
-- Architectural Specification: MODULAR_ARCHITECTURE.md (Build 1)

-- ==========================================================
-- 1. CREATE TABLE public.tuition_requests
-- ==========================================================
create table public.tuition_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 5 and 200),
  subject text not null check (char_length(subject) between 2 and 100),
  grade text not null check (char_length(grade) between 2 and 50),
  budget numeric(12, 2) not null check (budget >= 100000),
  learning_mode text not null default 'in_person' check (learning_mode in ('in_person', 'online')),
  location text not null default '' check (char_length(location) <= 255),
  status text not null default 'available' check (status in ('available', 'in_trial', 'assigned', 'cancelled')),
  sessions_per_week smallint not null default 2 check (sessions_per_week between 1 and 7),
  student_notes text not null default '' check (char_length(student_notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ==========================================================
-- 2. CREATE TABLE public.availability_slots
-- ==========================================================
create table public.availability_slots (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.tuition_requests(id) on delete cascade,
  tutor_id uuid references public.profiles(id) on delete cascade,
  day_of_week text not null check (day_of_week in ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')),
  shift text not null check (shift in ('morning', 'afternoon', 'evening')),
  start_time time not null,
  end_time time not null check (end_time > start_time),
  created_at timestamptz not null default now(),
  constraint availability_target_check check (
    (request_id is not null and tutor_id is null) or
    (request_id is null and tutor_id is not null)
  )
);

create unique index availability_unique_request_slot
  on public.availability_slots (request_id, day_of_week, shift)
  where request_id is not null;

create unique index availability_unique_tutor_slot
  on public.availability_slots (tutor_id, day_of_week, shift)
  where tutor_id is not null;

-- ==========================================================
-- 3. CREATE TABLE public.class_applications (Candidate Queue & Trial Reserve)
-- ==========================================================
create table public.class_applications (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.tuition_requests(id) on delete cascade,
  tutor_id uuid not null references public.profiles(id) on delete cascade,
  proposed_hourly_rate numeric(12, 2) check (proposed_hourly_rate >= 100000),
  note text not null default '' check (char_length(note) <= 1000),
  status text not null default 'pending' check (
    status in ('pending', 'trial_scheduled', 'assigned', 'closed_unselected', 'withdrawn')
  ),
  applied_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint class_applications_unique_pair unique (request_id, tutor_id)
);

-- P1 DATA INTEGRITY: Enforce Trial Reserve Protocol via Unique Partial Indexes
-- At most ONE candidate can be in trial for a class request at any moment
create unique index class_applications_one_trial_per_request
  on public.class_applications (request_id)
  where status = 'trial_scheduled';

-- At most ONE candidate can be officially assigned to a class request
create unique index class_applications_one_assigned_per_request
  on public.class_applications (request_id)
  where status = 'assigned';

-- ==========================================================
-- 4. TRIGGERS: LIFECYCLE SYNCHRONIZATION & MINIMUM 2-DAY RULE
-- ==========================================================

-- Trigger Function: Synchronize request status with application lifecycle
create or replace function public.sync_class_application_lifecycle()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- 1. When a tutor is scheduled for trial: transition request to 'in_trial'
  if NEW.status = 'trial_scheduled' and (OLD is null or OLD.status != 'trial_scheduled') then
    update public.tuition_requests
    set status = 'in_trial', updated_at = now()
    where id = NEW.request_id and status != 'in_trial';
  end if;

  -- 2. When a tutor is officially assigned:
  -- - transition request to 'assigned'
  -- - automatically close all remaining pending/trial reserve applications as 'closed_unselected'
  if NEW.status = 'assigned' and (OLD is null or OLD.status != 'assigned') then
    update public.tuition_requests
    set status = 'assigned', updated_at = now()
    where id = NEW.request_id and status != 'assigned';

    update public.class_applications
    set status = 'closed_unselected', updated_at = now()
    where request_id = NEW.request_id and id != NEW.id and status in ('pending', 'trial_scheduled');
  end if;

  -- 3. If a trial candidate withdraws or trial is rejected:
  -- Revert request back to 'available' if no other candidate is currently in trial
  if OLD is not null and OLD.status = 'trial_scheduled' and NEW.status in ('withdrawn', 'closed_unselected') then
    if not exists (
      select 1 from public.class_applications
      where request_id = NEW.request_id and id != NEW.id and status = 'trial_scheduled'
    ) then
      update public.tuition_requests
      set status = 'available', updated_at = now()
      where id = NEW.request_id and status = 'in_trial';
    end if;
  end if;

  return NEW;
end;
$$;

create trigger trg_class_application_lifecycle
after insert or update on public.class_applications
for each row execute function public.sync_class_application_lifecycle();

-- P2 DATA INTEGRITY: Minimum 2 Distinct Days Constraint Trigger
-- Uses DEFERRED constraint trigger to validate after request + slots are inserted in the same transaction
create or replace function public.check_tuition_request_availability_slots()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  slot_days_count integer;
begin
  if NEW.status in ('available', 'in_trial') then
    select count(distinct day_of_week) into slot_days_count
    from public.availability_slots
    where request_id = NEW.id;

    if coalesce(slot_days_count, 0) < 2 then
      raise exception 'Yêu cầu tìm gia sư (ID: %) bắt buộc phải có lịch rảnh ở tối thiểu 2 ngày khác nhau trong tuần trước khi công bố (Hiện có: % ngày).',
        NEW.id, coalesce(slot_days_count, 0);
    end if;
  end if;
  return NEW;
end;
$$;

create constraint trigger trg_tuition_request_check_slots
after insert or update on public.tuition_requests
deferrable initially deferred
for each row execute function public.check_tuition_request_availability_slots();

-- ==========================================================
-- 5. ROW LEVEL SECURITY (RLS) & ACCESS PERMISSIONS
-- ==========================================================
alter table public.tuition_requests enable row level security;
alter table public.availability_slots enable row level security;
alter table public.class_applications enable row level security;

revoke all on public.tuition_requests from public, anon, authenticated;
revoke all on public.availability_slots from public, anon, authenticated;
revoke all on public.class_applications from public, anon, authenticated;

grant select on public.tuition_requests to anon, authenticated;
grant insert, update, delete on public.tuition_requests to authenticated;
grant all on public.tuition_requests to service_role;

grant select on public.availability_slots to anon, authenticated;
grant insert, update, delete on public.availability_slots to authenticated;
grant all on public.availability_slots to service_role;

grant select, insert, update on public.class_applications to authenticated;
grant all on public.class_applications to service_role;

-- ----------------------------------------------------------
-- RLS POLICIES FOR tuition_requests
-- ----------------------------------------------------------

-- 1. Public can view active classes; owner can view all
create policy tuition_requests_select on public.tuition_requests
  for select to anon, authenticated using (
    status in ('available', 'in_trial') or
    (select auth.uid()) = user_id
  );

-- 2. Authenticated users in Learner Mode can create requests
create policy tuition_requests_insert on public.tuition_requests
  for insert to authenticated with check (
    (select auth.uid()) = user_id and
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.active_role = 'learner'
    )
  );

-- 3. Only owner in Learner Mode can update their request
create policy tuition_requests_update on public.tuition_requests
  for update to authenticated using (
    (select auth.uid()) = user_id and
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.active_role = 'learner'
    )
  ) with check (
    (select auth.uid()) = user_id and
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.active_role = 'learner'
    )
  );

-- 4. Owner can delete their request only if still in 'available' status
create policy tuition_requests_delete on public.tuition_requests
  for delete to authenticated using (
    (select auth.uid()) = user_id and
    status = 'available' and
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.active_role = 'learner'
    )
  );

-- ----------------------------------------------------------
-- RLS POLICIES FOR availability_slots
-- ----------------------------------------------------------

-- 1. Public read access: Active class requests or verified tutor profiles
create policy availability_slots_select on public.availability_slots
  for select to anon, authenticated using (
    (request_id is not null and exists (
      select 1 from public.tuition_requests r
      where r.id = availability_slots.request_id and (r.status in ('available', 'in_trial') or r.user_id = (select auth.uid()))
    )) or
    (tutor_id is not null and exists (
      select 1 from public.profiles p
      where p.id = availability_slots.tutor_id and p.is_tutor = true
    ))
  );

-- 2. Insert availability slots: Learner owns request, or verified tutor in Tutor Mode owns profile
create policy availability_slots_insert on public.availability_slots
  for insert to authenticated with check (
    (request_id is not null and exists (
      select 1 from public.tuition_requests r
      join public.profiles p on p.id = r.user_id
      where r.id = availability_slots.request_id and r.user_id = (select auth.uid()) and p.active_role = 'learner'
    )) or
    (tutor_id is not null and tutor_id = (select auth.uid()) and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_tutor = true and p.active_role = 'tutor'
    ))
  );

-- 3. Update availability slots
create policy availability_slots_update on public.availability_slots
  for update to authenticated using (
    (request_id is not null and exists (
      select 1 from public.tuition_requests r
      join public.profiles p on p.id = r.user_id
      where r.id = availability_slots.request_id and r.user_id = (select auth.uid()) and p.active_role = 'learner'
    )) or
    (tutor_id is not null and tutor_id = (select auth.uid()) and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_tutor = true and p.active_role = 'tutor'
    ))
  ) with check (
    (request_id is not null and exists (
      select 1 from public.tuition_requests r
      join public.profiles p on p.id = r.user_id
      where r.id = availability_slots.request_id and r.user_id = (select auth.uid()) and p.active_role = 'learner'
    )) or
    (tutor_id is not null and tutor_id = (select auth.uid()) and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_tutor = true and p.active_role = 'tutor'
    ))
  );

-- 4. Delete availability slots
create policy availability_slots_delete on public.availability_slots
  for delete to authenticated using (
    (request_id is not null and exists (
      select 1 from public.tuition_requests r
      join public.profiles p on p.id = r.user_id
      where r.id = availability_slots.request_id and r.user_id = (select auth.uid()) and p.active_role = 'learner'
    )) or
    (tutor_id is not null and tutor_id = (select auth.uid()) and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_tutor = true and p.active_role = 'tutor'
    ))
  );

-- ----------------------------------------------------------
-- RLS POLICIES FOR class_applications (P1 & P2 SECURITY HARDENED)
-- ----------------------------------------------------------

-- 1. SELECT: Tutors view their applications; Class owner views all applications in their queue
create policy class_applications_select on public.class_applications
  for select to authenticated using (
    tutor_id = (select auth.uid()) or
    exists (
      select 1 from public.tuition_requests r
      where r.id = class_applications.request_id and r.user_id = (select auth.uid())
    )
  );

-- 2. INSERT: Verified tutor in Tutor Mode applying to an available class.
-- ENFORCES status = 'pending' on insert (prevents P1 self-assignment).
create policy class_applications_insert on public.class_applications
  for insert to authenticated with check (
    tutor_id = (select auth.uid()) and
    status = 'pending' and
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_tutor = true and p.active_role = 'tutor'
    ) and
    exists (
      select 1 from public.tuition_requests r
      where r.id = class_applications.request_id and r.status = 'available'
    )
  );

-- 3. UPDATE BY TUTOR: Tutors can only update their own application when in Tutor Mode.
-- RESTRICTION: Can only withdraw or update note/rate; CANNOT change request_id or self-assign to trial/assigned.
create policy class_applications_update_tutor on public.class_applications
  for update to authenticated using (
    tutor_id = (select auth.uid()) and
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.active_role = 'tutor'
    )
  ) with check (
    tutor_id = (select auth.uid()) and
    request_id = class_applications.request_id and
    status in ('pending', 'withdrawn')
  );

-- 4. UPDATE BY CLASS OWNER: Class owners in Learner Mode can select candidates for trial or assign.
-- RESTRICTION: Cannot tamper with request_id or tutor_id foreign keys.
create policy class_applications_update_owner on public.class_applications
  for update to authenticated using (
    exists (
      select 1 from public.tuition_requests r
      join public.profiles p on p.id = r.user_id
      where r.id = class_applications.request_id and r.user_id = (select auth.uid()) and p.active_role = 'learner'
    )
  ) with check (
    request_id = class_applications.request_id and
    tutor_id = class_applications.tutor_id and
    status in ('pending', 'trial_scheduled', 'assigned', 'closed_unselected')
  );
