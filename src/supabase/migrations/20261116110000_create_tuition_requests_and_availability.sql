-- Migration: Create tuition_requests, availability_slots, and class_applications tables with RLS
-- Feature: Tuition Request & Availability Data Foundation
-- Author: Ức Nguyễn Anh Võ | Reviewer: Nguyễn Trần Trọng Nhân

-- 1. Create table public.tuition_requests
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

-- 2. Create table public.availability_slots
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

-- 3. Create table public.class_applications (Candidate Queue & Trial Reserve)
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

-- Enable Row Level Security (RLS) on all tables
alter table public.tuition_requests enable row level security;
alter table public.availability_slots enable row level security;
alter table public.class_applications enable row level security;

-- Revoke default public permissions
revoke all on public.tuition_requests from public, anon, authenticated;
revoke all on public.availability_slots from public, anon, authenticated;
revoke all on public.class_applications from public, anon, authenticated;

-- Grant permissions for tuition_requests
grant select on public.tuition_requests to anon, authenticated;
grant insert, update, delete on public.tuition_requests to authenticated;
grant all on public.tuition_requests to service_role;

-- Grant permissions for availability_slots
grant select on public.availability_slots to anon, authenticated;
grant insert, update, delete on public.availability_slots to authenticated;
grant all on public.availability_slots to service_role;

-- Grant permissions for class_applications
grant select, insert, update on public.class_applications to authenticated;
grant all on public.class_applications to service_role;

-- ==========================================================
-- RLS POLICIES FOR tuition_requests
-- ==========================================================

-- 1. Public can view active classes (available or in trial); owner can view any status
create policy tuition_requests_select on public.tuition_requests
  for select to anon, authenticated using (
    status in ('available', 'in_trial') or
    (select auth.uid()) = user_id
  );

-- 2. Authenticated learners can create requests owned by themselves
create policy tuition_requests_insert on public.tuition_requests
  for insert to authenticated with check (
    (select auth.uid()) = user_id
  );

-- 3. Only the owner can update their own tuition request
create policy tuition_requests_update on public.tuition_requests
  for update to authenticated using (
    (select auth.uid()) = user_id
  ) with check (
    (select auth.uid()) = user_id
  );

-- 4. Owner can delete their request only if still in 'available' status
create policy tuition_requests_delete on public.tuition_requests
  for delete to authenticated using (
    (select auth.uid()) = user_id and status = 'available'
  );

-- ==========================================================
-- RLS POLICIES FOR availability_slots
-- ==========================================================

-- 1. Public read access to availability slots associated with active requests or public profiles
create policy availability_slots_select on public.availability_slots
  for select to anon, authenticated using (
    (request_id is not null and exists (
      select 1 from public.tuition_requests r
      where r.id = availability_slots.request_id and (r.status in ('available', 'in_trial') or r.user_id = (select auth.uid()))
    )) or
    (tutor_id is not null)
  );

-- 2. Owner can insert availability slots for their own requests or tutor profiles
create policy availability_slots_insert on public.availability_slots
  for insert to authenticated with check (
    (request_id is not null and exists (
      select 1 from public.tuition_requests r
      where r.id = availability_slots.request_id and r.user_id = (select auth.uid())
    )) or
    (tutor_id is not null and tutor_id = (select auth.uid()))
  );

-- 3. Owner can update their availability slots
create policy availability_slots_update on public.availability_slots
  for update to authenticated using (
    (request_id is not null and exists (
      select 1 from public.tuition_requests r
      where r.id = availability_slots.request_id and r.user_id = (select auth.uid())
    )) or
    (tutor_id is not null and tutor_id = (select auth.uid()))
  );

-- 4. Owner can delete their availability slots
create policy availability_slots_delete on public.availability_slots
  for delete to authenticated using (
    (request_id is not null and exists (
      select 1 from public.tuition_requests r
      where r.id = availability_slots.request_id and r.user_id = (select auth.uid())
    )) or
    (tutor_id is not null and tutor_id = (select auth.uid()))
  );

-- ==========================================================
-- RLS POLICIES FOR class_applications
-- ==========================================================

-- 1. Tutors can view their own applications; class owners can view all applications in their queue
create policy class_applications_select on public.class_applications
  for select to authenticated using (
    tutor_id = (select auth.uid()) or
    exists (
      select 1 from public.tuition_requests r
      where r.id = class_applications.request_id and r.user_id = (select auth.uid())
    )
  );

-- 2. Verified tutors can submit applications to available tuition requests
create policy class_applications_insert on public.class_applications
  for insert to authenticated with check (
    tutor_id = (select auth.uid()) and
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_tutor = true
    ) and
    exists (
      select 1 from public.tuition_requests r
      where r.id = class_applications.request_id and r.status = 'available'
    )
  );

-- 3. Tutors can withdraw their application; Class owners can change application status (select for trial, assign, close)
create policy class_applications_update on public.class_applications
  for update to authenticated using (
    tutor_id = (select auth.uid()) or
    exists (
      select 1 from public.tuition_requests r
      where r.id = class_applications.request_id and r.user_id = (select auth.uid())
    )
  );
