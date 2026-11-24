-- PA4 alignment: forward migration; never rewrite an already-applied PA3 file.
-- Financial/trial workflows remain owned by UC-17/18. Only trusted service
-- transactions may record their results; selecting a candidate is not assignment.

-- Remove obsolete publication rule and unsafe direct lifecycle implementation.
drop trigger trg_tuition_request_check_slots on public.tuition_requests;
drop function public.check_tuition_request_availability_slots();
drop trigger trg_class_application_lifecycle on public.class_applications;
drop function public.sync_class_application_lifecycle();

alter table public.tuition_requests drop constraint tuition_requests_budget_check;
alter table public.tuition_requests add constraint tuition_requests_budget_positive check (budget > 0);
alter table public.class_applications drop constraint class_applications_proposed_hourly_rate_check;
alter table public.class_applications rename column proposed_hourly_rate to proposed_rate;
alter table public.class_applications add constraint applications_rate_positive check (proposed_rate > 0);
alter table public.class_applications add column proposed_rate_unit text not null default 'hour'
  check (proposed_rate_unit in ('hour','session'));

alter table public.tuition_requests
  add column price_unit text not null default 'hour' check (price_unit in ('hour','session')),
  add column schedule_type text not null default 'fixed' check (schedule_type in ('fixed','flexible')),
  add column session_minutes integer check (session_minutes between 1 and 1440),
  add column additional_subjects text[] not null default '{}',
  add column public_street text not null default '',
  add column district text not null default '',
  add column public_area text not null default '',
  add column student_information text not null default '' check (length(student_information)<=1000),
  add column tutor_requirements text not null default '' check (length(tutor_requirements)<=1000),
  add column closure_reason text not null default '',
  add column closed_at timestamptz;
alter table public.tuition_requests add column publication_key uuid not null default gen_random_uuid();
alter table public.tuition_requests add constraint tuition_publication_once unique(user_id,publication_key);
-- Do not guess old address/schedule meanings. Hide legacy rows from public
-- recruitment until service-side review clears this flag. New rows default false.
alter table public.tuition_requests add column needs_spec_review boolean not null default false;
update public.tuition_requests set needs_spec_review=true;

-- Existing location is unclassified: move it to an owner-only record, NOT to
-- public_street. Owners must confirm the public district/street before reusing it.
create table public.tuition_request_private_details (
  request_id uuid primary key references public.tuition_requests(id) on delete cascade,
  full_address text not null default '' check (length(full_address)<=1000),
  legacy_payload jsonb
);
insert into public.tuition_request_private_details(request_id,full_address,legacy_payload)
select id, location, to_jsonb(r) from public.tuition_requests r;
alter table public.tuition_requests drop column location;
alter table public.tuition_request_private_details enable row level security;
revoke all on public.tuition_request_private_details from public,anon,authenticated;
grant select,insert,update on public.tuition_request_private_details to authenticated;
grant all on public.tuition_request_private_details to service_role;

-- Keep historical Tutor-owned slots in a non-public archive rather than delete
-- other members' data. They are outside UC-14's Learner preference contract.
create table public.legacy_tutor_availability_slots as
select * from public.availability_slots where tutor_id is not null;
revoke all on public.legacy_tutor_availability_slots from public,anon,authenticated;
grant select on public.legacy_tutor_availability_slots to service_role;
delete from public.availability_slots where tutor_id is not null;

-- Rebuild RLS after retiring tutor_id/shift (old policies depend on tutor_id).
do $$ declare p record; begin
  for p in select tablename,policyname from pg_policies
    where schemaname='public' and tablename in
      ('tuition_requests','availability_slots','class_applications')
  loop execute format('drop policy %I on public.%I',p.policyname,p.tablename); end loop;
end $$;
alter table public.availability_slots drop constraint availability_target_check;
drop index public.availability_unique_request_slot;
drop index public.availability_unique_tutor_slot;
alter table public.availability_slots drop column tutor_id, drop column shift;
alter table public.availability_slots alter column request_id set not null;
alter table public.availability_slots add constraint availability_minute_precision check
 (extract(second from start_time)=0 and extract(second from end_time)=0);
create unique index availability_exact_range on public.availability_slots
  (request_id,day_of_week,start_time,end_time);

-- Normalize existing grade labels without guessing a grade for adult learners.
update public.tuition_requests set grade = case
  when grade ~ '^Lớp ([1-9]|1[0-2])$' then 'grade_' || substring(grade from '[0-9]+')
  when lower(grade) in ('university','đại học') then 'university' else 'other' end;
alter table public.tuition_requests add constraint tuition_level_values check
  (grade in ('grade_1','grade_2','grade_3','grade_4','grade_5','grade_6',
    'grade_7','grade_8','grade_9','grade_10','grade_11','grade_12','university','other'));

-- Selection and trial are different recorded states. Historical trial states
-- remain trial; no payment outcome is fabricated during migration.
alter table public.class_applications drop constraint class_applications_status_check;
alter table public.class_applications add constraint class_applications_status_check check
  (status in ('pending','selected','trial_scheduled','assigned','closed_unselected','withdrawn'));
alter table public.class_applications add column selected_at timestamptz;
-- Do not manufacture selected_at from applied_at for historical records.
-- The financial workflow must reconcile missing timestamps from audit evidence.
drop index public.class_applications_one_trial_per_request;
drop index public.class_applications_one_assigned_per_request;
-- Deliberately fails if legacy data contains both a trial and an assigned Tutor:
-- operators must reconcile such records rather than silently change ownership.
create unique index applications_one_active_candidate on public.class_applications(request_id)
where status in ('selected','trial_scheduled','assigned');

-- Durable event interface, not an email-sending implementation. Backend workers
-- consume with service_role, deliver idempotently, and acknowledge delivered_at.
create table public.tuition_request_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.tuition_requests(id),
  application_id uuid references public.class_applications(id),
  event_type text not null check(event_type in
    ('candidate_selected','class_assigned','request_closed','application_withdrawn','recruitment_reopened')),
  payload jsonb not null default '{}',
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);
alter table public.tuition_request_events enable row level security;
revoke all on public.tuition_request_events from public,anon,authenticated;
grant all on public.tuition_request_events to service_role;

-- Deferred validation reads FINAL data, covers request AND slot mutations, and
-- applies to one-day fixed schedules as well as flexible window capacity.
create function public.validate_tuition_schedule(p_request uuid) returns void
language plpgsql security definer set search_path='' as $$
declare r public.tuition_requests; n integer; capacity integer; begin
  select * into r from public.tuition_requests where id=p_request;
  if not found or r.status='cancelled' or r.needs_spec_review then return; end if;
  if r.learning_mode='in_person' and (trim(r.public_street)='' or trim(r.district)='' or
    not exists(select 1 from public.tuition_request_private_details p where p.request_id=r.id and trim(p.full_address)<>''))
    then raise exception 'In-person learning requires public street/district and private address'; end if;
  select count(*) into n from public.availability_slots where request_id=p_request;
  if n=0 then raise exception 'At least one valid schedule range is required'; end if;
  if exists(select 1 from public.availability_slots a join public.availability_slots b
    on a.request_id=b.request_id and a.day_of_week=b.day_of_week and a.id<b.id
      and a.start_time<b.end_time and b.start_time<a.end_time where a.request_id=p_request)
    then raise exception 'Schedule ranges must not overlap'; end if;
  if r.schedule_type='fixed' then
    if n<>r.sessions_per_week then raise exception 'Fixed frequency must match scheduled lessons'; end if;
  else
    if r.session_minutes is null then raise exception 'Flexible schedule requires session duration'; end if;
    select sum(floor(extract(epoch from(end_time-start_time))/60/r.session_minutes))::integer
      into capacity from public.availability_slots where request_id=p_request;
    if capacity<r.sessions_per_week then raise exception 'Flexible windows cannot fit intended lessons'; end if;
  end if;
end $$;
create function public.check_tuition_schedule_change() returns trigger
language plpgsql security definer set search_path='' as $$ begin
  if TG_TABLE_NAME='tuition_requests' then perform public.validate_tuition_schedule(new.id);
  else
    if TG_OP<>'INSERT' then perform public.validate_tuition_schedule(old.request_id); end if;
    if TG_OP<>'DELETE' then perform public.validate_tuition_schedule(new.request_id); end if;
  end if;
  return null;
end $$;
create constraint trigger tuition_schedule_request after insert or update on public.tuition_requests
deferrable initially deferred for each row execute function public.check_tuition_schedule_change();
create constraint trigger tuition_schedule_slots after insert or update or delete on public.availability_slots
deferrable initially deferred for each row execute function public.check_tuition_schedule_change();
create function public.check_tuition_private_change() returns trigger
language plpgsql security definer set search_path='' as $$ begin
  if TG_OP<>'INSERT' then perform public.validate_tuition_schedule(old.request_id); end if;
  if TG_OP<>'DELETE' then perform public.validate_tuition_schedule(new.request_id); end if;
  return null;
end $$;
revoke all on function public.check_tuition_private_change() from public,anon,authenticated;
create constraint trigger tuition_private_required after insert or update or delete on public.tuition_request_private_details
deferrable initially deferred for each row execute function public.check_tuition_private_change();

create function public.tuition_monthly_estimate(p_request uuid) returns numeric
language sql stable security invoker set search_path='' as $$
  select round(r.budget*4*case when r.price_unit='session' then r.sessions_per_week::numeric
    when r.schedule_type='flexible' then r.sessions_per_week*r.session_minutes/60.0
    else (select sum(extract(epoch from(s.end_time-s.start_time))/3600)
      from public.availability_slots s where s.request_id=r.id) end,2)
  from public.tuition_requests r where r.id=p_request
$$;

-- Explicit transition guard. Client roles cannot mutate IDs or financial states;
-- only these narrow RPCs and trusted service transactions may change lifecycle.
create function public.guard_tuition_application() returns trigger
language plpgsql security definer set search_path='' as $$
declare request_state text; begin
  if TG_OP='UPDATE' and (new.id<>old.id or new.request_id<>old.request_id
    or new.tutor_id<>old.tutor_id or new.applied_at<>old.applied_at) then
    raise exception 'Application identity is immutable';
  end if;
  select status into request_state from public.tuition_requests where id=new.request_id for update;
  if TG_OP='INSERT' then
    if new.status<>'pending' or request_state<>'available' then raise exception 'Request is not accepting applications'; end if;
  elsif old.status is distinct from new.status then
    if not ((old.status='pending' and new.status in ('selected','withdrawn','closed_unselected'))
      or (old.status='selected' and new.status in ('trial_scheduled','assigned','closed_unselected'))
      or (old.status='trial_scheduled' and new.status in ('assigned','closed_unselected'))) then
      raise exception 'Invalid application transition';
    end if;
  elsif current_user='authenticated' and old.status<>'pending' then
    raise exception 'Only pending applications can be edited';
  end if;
  new.updated_at=now(); return new;
end $$;
create trigger tuition_application_guard before insert or update on public.class_applications
for each row execute function public.guard_tuition_application();

create function public.record_tuition_application_result() returns trigger
language plpgsql security definer set search_path='' as $$ begin
  if new.status is not distinct from old.status then return new; end if;
  if new.status='trial_scheduled' then
    update public.tuition_requests set status='in_trial',updated_at=now() where id=new.request_id;
  elsif new.status='assigned' then
    update public.tuition_requests set status='assigned',updated_at=now() where id=new.request_id;
    update public.class_applications set status='closed_unselected'
      where request_id=new.request_id and id<>new.id and status='pending';
    insert into public.tuition_request_events(request_id,application_id,event_type)
      values(new.request_id,new.id,'class_assigned');
  end if;
  -- Cancelling a trial does NOT automatically reopen recruitment. UC-17/18's
  -- service must explicitly authorize reopening after its own checks/arbitration.
  return new;
end $$;
create trigger tuition_application_result after update on public.class_applications
for each row execute function public.record_tuition_application_result();

create function public.select_tuition_candidate(p_application uuid) returns void
language plpgsql security definer set search_path='' as $$
declare a public.class_applications; r public.tuition_requests; begin
  select * into a from public.class_applications where id=p_application;
  if not found then raise exception 'Application unavailable'; end if;
  select * into r from public.tuition_requests where id=a.request_id for update;
  if r.user_id is distinct from auth.uid() or not exists(select 1 from public.profiles
    where id=auth.uid() and active_role='learner') then raise exception 'Learner owner required'; end if;
  -- Re-read after the request lock so concurrent selections see committed state.
  select * into a from public.class_applications where id=p_application for update;
  if a.status='selected' then return; end if; -- idempotent retry, no extra event
  if r.needs_spec_review or r.status<>'available' or a.status<>'pending' or exists(select 1 from public.class_applications
    where request_id=r.id and status in ('selected','trial_scheduled','assigned')) then
    raise exception 'Candidate no longer eligible'; end if;
  if not exists(select 1 from public.profiles where id=a.tutor_id and is_tutor) then
    raise exception 'Tutor approval required'; end if;
  update public.class_applications set status='selected',selected_at=now() where id=a.id;
  insert into public.tuition_request_events(request_id,application_id,event_type,payload)
    values(a.request_id,a.id,'candidate_selected',jsonb_build_object(
      'tutor_id',a.tutor_id,'selected_at',now(),'payment_open_by',now()+interval '24 hours',
      'tuition_amount',r.budget,'tuition_unit',r.price_unit,'sessions_per_week',r.sessions_per_week,
      'monthly_tuition',public.tuition_monthly_estimate(r.id)));
end $$;

create function public.withdraw_tuition_application(p_application uuid) returns void
language plpgsql security definer set search_path='' as $$
declare a public.class_applications; begin
  select * into a from public.class_applications where id=p_application;
  if not found then raise exception 'Application unavailable'; end if;
  perform 1 from public.tuition_requests where id=a.request_id for update;
  select * into a from public.class_applications where id=p_application for update;
  if a.tutor_id is distinct from auth.uid() or not exists(select 1 from public.profiles
    where id=auth.uid() and is_tutor and active_role='tutor') then raise exception 'Verified tutor required'; end if;
  if a.status='withdrawn' then return; end if;
  if a.status<>'pending' then raise exception 'Only pending applications can be withdrawn'; end if;
  update public.class_applications set status='withdrawn' where id=a.id;
  insert into public.tuition_request_events(request_id,application_id,event_type)
    values(a.request_id,a.id,'application_withdrawn');
end $$;

create function public.close_tuition_request(p_request uuid,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare r public.tuition_requests; begin
  select * into r from public.tuition_requests where id=p_request for update;
  if not found or r.user_id is distinct from auth.uid() or not exists(select 1 from public.profiles
    where id=auth.uid() and active_role='learner') then raise exception 'Learner owner required'; end if;
  if length(trim(p_reason)) not between 1 and 1000 or p_reason is null then raise exception 'Closure reason required'; end if;
  if r.status='cancelled' then return; end if;
  if r.status<>'available' or exists(select 1 from public.class_applications where request_id=r.id
    and status in ('selected','trial_scheduled','assigned')) then raise exception 'Use the owning class workflow'; end if;
  update public.tuition_requests set status='cancelled',closure_reason=trim(p_reason),closed_at=now(),updated_at=now() where id=r.id;
  update public.class_applications set status='closed_unselected' where request_id=r.id and status='pending';
  insert into public.tuition_request_events(request_id,event_type) values(r.id,'request_closed');
end $$;

-- Called only AFTER the owning workflow records cancellation/arbitration.
-- This is not a refund/payment endpoint; pending reserves are preserved.
create function public.reopen_tuition_recruitment(p_request uuid) returns void
language plpgsql security definer set search_path='' as $$
declare r public.tuition_requests; begin
  select * into r from public.tuition_requests where id=p_request for update;
  if not found or r.status in ('assigned','cancelled') then raise exception 'Recruitment cannot reopen'; end if;
  if r.status='available' and not exists(select 1 from public.class_applications
    where request_id=r.id and status in ('selected','trial_scheduled')) then return; end if;
  update public.class_applications set status='closed_unselected'
    where request_id=r.id and status in ('selected','trial_scheduled');
  update public.tuition_requests set status='available',updated_at=now() where id=r.id;
  insert into public.tuition_request_events(request_id,event_type) values(r.id,'recruitment_reopened');
end $$;
revoke all on function public.reopen_tuition_recruitment(uuid) from public,anon,authenticated;
grant execute on function public.reopen_tuition_recruitment(uuid) to service_role;

-- Revoke inherited broad permissions. Identity, status, timestamps and closure
-- are not client-editable. Publication is one transaction (request+private+slots).
revoke all on public.tuition_requests, public.availability_slots, public.class_applications,
  public.tuition_request_private_details from public,anon,authenticated;
grant select on public.tuition_requests,public.availability_slots to anon,authenticated;
grant select on public.class_applications,public.tuition_request_private_details to authenticated;
grant insert(user_id,title,subject,grade,budget,price_unit,learning_mode,public_street,district,public_area,
  schedule_type,sessions_per_week,session_minutes,additional_subjects,student_notes,student_information,tutor_requirements)
  on public.tuition_requests to authenticated;
grant update(title,subject,grade,budget,price_unit,learning_mode,public_street,district,public_area,
  schedule_type,sessions_per_week,session_minutes,additional_subjects,student_notes,student_information,tutor_requirements)
  on public.tuition_requests to authenticated;
grant insert(request_id,day_of_week,start_time,end_time),update(day_of_week,start_time,end_time),delete
  on public.availability_slots to authenticated;
grant insert(request_id,tutor_id,proposed_rate,proposed_rate_unit,note),update(proposed_rate,proposed_rate_unit,note)
  on public.class_applications to authenticated;
grant insert(request_id,full_address),update(full_address) on public.tuition_request_private_details to authenticated;
grant all on public.tuition_request_private_details to service_role;
alter table public.tuition_request_private_details enable row level security;

create policy requests_read on public.tuition_requests for select to anon,authenticated using
  ((not needs_spec_review and status in ('available','in_trial')) or user_id=auth.uid());
-- Applicants can still resolve the public fields of their own application's
-- request after recruitment closes; this never grants access to private details.
create function public.has_tuition_application(p_request uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.class_applications where request_id=p_request and tutor_id=auth.uid())
$$;
revoke all on function public.has_tuition_application(uuid) from public,anon,authenticated;
grant execute on function public.has_tuition_application(uuid) to anon,authenticated,service_role;
create policy requests_applicant_read on public.tuition_requests for select to authenticated
 using(public.has_tuition_application(id));
create policy requests_create on public.tuition_requests for insert to authenticated with check
  (user_id=auth.uid() and status='available' and exists(select 1 from public.profiles where id=auth.uid() and active_role='learner'));
-- Definer helper avoids cyclic RLS dependencies between requests/applications.
create function public.owns_editable_tuition_request(p_request uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.tuition_requests r join public.profiles p on p.id=r.user_id
   where r.id=p_request and p.id=auth.uid() and p.active_role='learner' and r.status='available'
     and not exists(select 1 from public.class_applications a where a.request_id=r.id
       and a.status in ('selected','trial_scheduled','assigned')))
$$;
create function public.owns_tuition_request(p_request uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.tuition_requests where id=p_request and user_id=auth.uid())
$$;
create policy requests_edit on public.tuition_requests for update to authenticated
 using(public.owns_editable_tuition_request(id)) with check(user_id=auth.uid() and status='available');
create policy slots_read on public.availability_slots for select to anon,authenticated using
 (exists(select 1 from public.tuition_requests r where r.id=request_id and
   (r.status in ('available','in_trial') or r.user_id=auth.uid() or public.has_tuition_application(r.id))));
create policy slots_write on public.availability_slots for all to authenticated
 using(public.owns_editable_tuition_request(request_id)) with check(public.owns_editable_tuition_request(request_id));
create policy private_read on public.tuition_request_private_details for select to authenticated
 using(public.owns_tuition_request(request_id));
create policy private_insert on public.tuition_request_private_details for insert to authenticated
 with check(public.owns_editable_tuition_request(request_id));
create policy private_update on public.tuition_request_private_details for update to authenticated
 using(public.owns_editable_tuition_request(request_id))
 with check(public.owns_editable_tuition_request(request_id));
create policy applications_read on public.class_applications for select to authenticated
 using(tutor_id=auth.uid() or public.owns_tuition_request(request_id));
create policy applications_insert on public.class_applications for insert to authenticated with check
 (tutor_id=auth.uid() and status='pending' and exists(select 1 from public.profiles where id=auth.uid() and is_tutor and active_role='tutor')
  and exists(select 1 from public.tuition_requests where id=request_id and status='available' and user_id<>auth.uid()));
create policy applications_edit on public.class_applications for update to authenticated using
 (tutor_id=auth.uid() and status='pending' and exists(select 1 from public.profiles where id=auth.uid() and is_tutor and active_role='tutor'))
 with check(tutor_id=auth.uid() and status='pending');

-- No definer function gets implicit PUBLIC execution.
-- One RPC transaction avoids publishing a parent without its required children.
-- The caller supplies a stable key for retries; a replay returns the original ID.
create function public.publish_tuition_request(p_key uuid,p_details jsonb,p_slots jsonb,
 p_private_address text default '') returns uuid
language plpgsql security definer set search_path='' as $$
declare result_id uuid; begin
 if auth.uid() is null or not exists(select 1 from public.profiles
   where id=auth.uid() and active_role='learner') then raise exception 'Learner session required'; end if;
 if p_key is null then raise exception 'Publication key required'; end if;
 select id into result_id from public.tuition_requests where user_id=auth.uid() and publication_key=p_key;
 if found then return result_id; end if;
 if jsonb_typeof(p_details) is distinct from 'object' or jsonb_typeof(p_slots) is distinct from 'array'
   or jsonb_array_length(p_slots)=0 then raise exception 'Request details and schedule required'; end if;
 insert into public.tuition_requests(user_id,publication_key,title,subject,grade,budget,price_unit,
  schedule_type,sessions_per_week,session_minutes,learning_mode,public_street,district,public_area,
  additional_subjects,student_information,tutor_requirements,student_notes)
 values(auth.uid(),p_key,p_details->>'title',p_details->>'subject',p_details->>'grade',
  (p_details->>'budget')::numeric,p_details->>'price_unit',p_details->>'schedule_type',
  (p_details->>'sessions_per_week')::smallint,(p_details->>'session_minutes')::integer,
  p_details->>'learning_mode',coalesce(p_details->>'public_street',''),coalesce(p_details->>'district',''),
  coalesce(p_details->>'public_area',''),array(select jsonb_array_elements_text(coalesce(p_details->'additional_subjects','[]'::jsonb))),
  coalesce(p_details->>'student_information',''),coalesce(p_details->>'tutor_requirements',''),coalesce(p_details->>'student_notes',''))
 on conflict(user_id,publication_key) do nothing returning id into result_id;
 if result_id is null then
   select id into result_id from public.tuition_requests where user_id=auth.uid() and publication_key=p_key;
   return result_id;
 end if;
 insert into public.tuition_request_private_details(request_id,full_address) values(result_id,coalesce(p_private_address,''));
 insert into public.availability_slots(request_id,day_of_week,start_time,end_time)
 select result_id,s->>'day_of_week',(s->>'start_time')::time,(s->>'end_time')::time
 from jsonb_array_elements(p_slots) s;
 perform public.validate_tuition_schedule(result_id);
 return result_id;
end $$;
revoke all on function public.publish_tuition_request(uuid,jsonb,jsonb,text) from public,anon,authenticated;
grant execute on function public.publish_tuition_request(uuid,jsonb,jsonb,text) to authenticated;

-- The stable publication key is insert-only; other grants are defined above.
grant insert(publication_key) on public.tuition_requests to authenticated;

revoke all on function public.validate_tuition_schedule(uuid),public.check_tuition_schedule_change(),
 public.guard_tuition_application(),public.record_tuition_application_result(),public.select_tuition_candidate(uuid),
 public.withdraw_tuition_application(uuid),public.close_tuition_request(uuid,text),
 public.owns_editable_tuition_request(uuid),public.owns_tuition_request(uuid),public.tuition_monthly_estimate(uuid)
 from public,anon,authenticated;
grant execute on function public.owns_editable_tuition_request(uuid),public.owns_tuition_request(uuid),
 public.tuition_monthly_estimate(uuid) to anon,authenticated,service_role;
grant execute on function public.select_tuition_candidate(uuid),public.withdraw_tuition_application(uuid),
 public.close_tuition_request(uuid,text) to authenticated;
grant execute on function public.validate_tuition_schedule(uuid) to service_role;

-- Fail the upgrade on inconsistent legacy data. Do not guess purchased lesson
-- frequency from old free windows; reconcile those rows in a reviewed data plan.
do $$ declare r record; begin
 for r in select id from public.tuition_requests loop
   perform public.validate_tuition_schedule(r.id);
 end loop;
end $$;
