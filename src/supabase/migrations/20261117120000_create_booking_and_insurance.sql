begin;

create extension if not exists btree_gist with schema extensions;

alter table public.tuition_requests
  add constraint tuition_requests_booking_owner_key unique (id, user_id);

-- Giữ lịch sử từng đợt ghép gia sư, kể cả khi lớp đổi gia sư.
create table public.booking_engagements (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null,
  learner_id uuid not null,
  tutor_id uuid not null references public.profiles(id),
  status text not null default 'trial'
    check (status in ('trial', 'active', 'ended', 'not_continued')),
  fee_plan text check (fee_plan in ('prepaid_30', 'postpaid_35')),
  official_start_at timestamptz,
  stopped_at timestamptz,
  insurance_last_date date generated always as (
    (official_start_at at time zone 'Asia/Ho_Chi_Minh')::date + 30
  ) stored,
  created_at timestamptz not null default now(),

  foreign key (request_id, learner_id)
    references public.tuition_requests (id, user_id),
  unique (id, learner_id, tutor_id),
  check (learner_id <> tutor_id),
  check (status not in ('active', 'ended') or official_start_at is not null),
  check ((status = 'ended') = (stopped_at is not null))
);

create unique index booking_one_active_tutor_per_request
  on public.booking_engagements (request_id)
  where status = 'active';

-- Lịch đề xuất có thể thay thế một lịch cũ thuộc cùng đợt ghép.
create table public.trial_bookings (
  id uuid primary key default gen_random_uuid(),
  engagement_id uuid not null,
  learner_id uuid not null,
  tutor_id uuid not null,
  proposed_by uuid not null references public.profiles(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending_confirmation'
    check (status in (
      'pending_confirmation', 'confirmed', 'cancelled',
      'completed', 'superseded'
    )),
  change_reason text,
  replaces_booking_id uuid,
  created_at timestamptz not null default now(),

  foreign key (engagement_id, learner_id, tutor_id)
    references public.booking_engagements (id, learner_id, tutor_id),
  unique (engagement_id, id),
  foreign key (engagement_id, replaces_booking_id)
    references public.trial_bookings (engagement_id, id),
  check (replaces_booking_id is distinct from id),
  check (ends_at > starts_at),
  check (proposed_by in (learner_id, tutor_id)),

  -- Chặn hai lịch đã xác nhận trùng giờ cho cùng gia sư hoặc người học.
  exclude using gist (
    tutor_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status = 'confirmed'),
  exclude using gist (
    learner_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status = 'confirmed')
);

-- Chỉ ghi khoản phí vào bảng này sau khi xác nhận đã thu tiền.
create table public.booking_fee_payments (
  id uuid primary key default gen_random_uuid(),
  engagement_id uuid not null unique
    references public.booking_engagements(id),
  transaction_ref text not null unique check (btrim(transaction_ref) <> ''),
  paid_vnd bigint not null check (paid_vnd > 0),
  commission_percent smallint not null check (commission_percent in (30, 35)),
  lesson_price_vnd bigint not null check (lesson_price_vnd > 0),
  paid_at timestamptz not null,
  unique (id, engagement_id, paid_vnd)
);

create table public.booking_refund_requests (
  id uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references public.booking_engagements(id),
  payment_id uuid not null,
  paid_vnd bigint not null,
  stop_date_reported date not null,
  stop_reason text not null check (btrim(stop_reason) <> ''),
  lessons_reported integer not null check (lessons_reported >= 0),
  evidence_object_path text, -- Ảnh minh chứng tùy chọn, lưu trong bucket riêng tư.
  lessons_verified integer check (lessons_verified >= 0),
  parent_contacted_at timestamptz,
  parent_confirmed_stop boolean,
  wants_replacement boolean,
  parent_confirmation_notes text,
  status text not null default 'pending_review'
    check (status in (
      'pending_review', 'needs_information', 'rejected',
      'approved_pending_transfer', 'refunded'
    )),
  reviewed_by uuid references public.profiles(id),
  decision_reason text,
  approved_refund_vnd bigint check (approved_refund_vnd between 0 and paid_vnd),
  refund_transaction_ref text unique,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),

  foreign key (payment_id, engagement_id, paid_vnd)
    references public.booking_fee_payments (id, engagement_id, paid_vnd),
  check (
    (parent_confirmed_stop is null and wants_replacement is null)
    or parent_contacted_at is not null
  ),
  check (
    status not in ('rejected', 'approved_pending_transfer', 'refunded')
    or (
      parent_contacted_at is not null
      and reviewed_by is not null
      and nullif(btrim(decision_reason), '') is not null
    )
  ),
  check (
    status not in ('approved_pending_transfer', 'refunded')
    or (
      parent_confirmed_stop is true
      and lessons_verified is not null
      and approved_refund_vnd is not null
    )
  ),
  check (
    status <> 'refunded'
    or (
      refunded_at is not null
      and nullif(btrim(refund_transaction_ref), '') is not null
    )
  )
);

-- Một khoản phí chỉ có một phiếu đang xử lý hoặc đã hoàn.
create unique index booking_one_live_refund_per_payment
  on public.booking_refund_requests (payment_id)
  where status <> 'rejected';

alter table public.booking_engagements enable row level security;
alter table public.trial_bookings enable row level security;
alter table public.booking_fee_payments enable row level security;
alter table public.booking_refund_requests enable row level security;

revoke all on public.booking_engagements, public.trial_bookings,
  public.booking_fee_payments, public.booking_refund_requests
  from public, anon, authenticated;

grant select on public.booking_engagements, public.trial_bookings,
  public.booking_fee_payments, public.booking_refund_requests
  to authenticated;

-- FastAPI kiểm tra danh tính và quyền trước khi ghi dữ liệu.
grant select, insert, update on public.booking_engagements,
  public.trial_bookings, public.booking_fee_payments,
  public.booking_refund_requests to service_role;

create policy booking_engagement_read on public.booking_engagements
  for select to authenticated using (
    (select auth.uid()) in (learner_id, tutor_id)
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_admin
    )
  );

create policy trial_booking_read on public.trial_bookings
  for select to authenticated using (
    (select auth.uid()) in (learner_id, tutor_id)
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_admin
    )
  );

create policy booking_payment_read on public.booking_fee_payments
  for select to authenticated using (
    exists (
      select 1 from public.booking_engagements e
      where e.id = booking_fee_payments.engagement_id
        and e.tutor_id = (select auth.uid())
    )
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_admin
    )
  );

create policy booking_refund_read on public.booking_refund_requests
  for select to authenticated using (
    exists (
      select 1 from public.booking_engagements e
      where e.id = booking_refund_requests.engagement_id
        and e.tutor_id = (select auth.uid())
    )
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_admin
    )
  );

commit;