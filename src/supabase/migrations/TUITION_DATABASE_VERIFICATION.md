# Tuition Request & Availability Database Foundation (Sprint 3 - PA3)

> **Module:** Tuition Request & Availability Data Foundation (Phân hệ 3)  
> **Author:** Ức Nguyễn Anh Võ (Product & Proposal Lead)  
> **Reviewer:** Nguyễn Trần Trọng Nhân (UI/UX & Full-stack)  
> **Migration File:** `src/supabase/migrations/20261118090000_create_tuition_requests.sql`  
> **Architecture Reference:** `MODULAR_ARCHITECTURE.md` (Build 1)  
> **Updated:** 18/11/2026 (Peer Review Revisions Addressed)

---

## 1. Overview & Objectives
This deliverable implements the complete database schema, Row Level Security (RLS) policies, lifecycle synchronization triggers, and seed data for the **Tuition Request, Availability Slots, and Candidate Applications Queue** modules of TutorBridge.

All feedback from technical peer review (`PR #22`) by Nguyễn Trần Trọng Nhân has been resolved:
1. **[P1 Fix - Security] Block Tutor Self-Assignment**:
   - `class_applications_insert` strictly enforces `status = 'pending'`.
   - Separated UPDATE policies: `class_applications_update_tutor` allows tutors only to update note/rate or set `status = 'withdrawn'`. Only the class request owner can transition candidates to `trial_scheduled`, `assigned`, or `closed_unselected` via `class_applications_update_owner`.
   - Tutors cannot tamper with `request_id`.
2. **[P1 Fix - Data Integrity] Enforce Trial Reserve Protocol**:
   - Unique partial index `class_applications_one_trial_per_request`: ensures at most ONE candidate can be in trial (`status = 'trial_scheduled'`) at any time.
   - Unique partial index `class_applications_one_assigned_per_request`: ensures at most ONE candidate can be assigned (`status = 'assigned'`).
   - Trigger `sync_class_application_lifecycle()`:
     - On candidate `trial_scheduled`: auto-syncs `tuition_requests.status = 'in_trial'`.
     - On candidate `assigned`: auto-syncs `tuition_requests.status = 'assigned'` and auto-closes remaining queue candidates (`pending`, `trial_scheduled`) to `closed_unselected`.
     - On candidate `withdrawn` or rejected from trial: auto-resets request back to `available` if no other candidate is in trial.
3. **[P2 Fix - Security] Tutor Availability Isolation**:
   - `availability_slots_select` restricts tutor slot visibility to profiles where `is_tutor = true`.
   - Non-tutors cannot insert or update tutor availability slots.
4. **[P2 Fix - Data Integrity] Minimum 2 Distinct Days Schedule Rule**:
   - Implemented `DEFERRABLE INITIALLY DEFERRED` constraint trigger `trg_tuition_request_check_slots`.
   - Strictly blocks publishing any active tuition request (`available`, `in_trial`) that has fewer than 2 distinct days of the week in `availability_slots`.
5. **[P2 Fix - Role Boundary] Dual-Mode State Enforcement**:
   - Enforces `profiles.active_role = 'learner'` for creating, updating, or deleting tuition requests.
   - Enforces `profiles.active_role = 'tutor'` for submitting candidate applications.
6. **Seed Data Corrections**:
   - Ensured `is_parent = true` for mock tutors to respect `public.profiles` constraints and permit role-switching.
   - Wrapped seed operations in `BEGIN ... COMMIT` transaction blocks.

---

## 2. Table Schemas & Foreign Keys

```mermaid
erDiagram
    PROFILES ||--o{ TUITION_REQUESTS : "creates (user_id)"
    PROFILES ||--o{ AVAILABILITY_SLOTS : "configures (tutor_id)"
    PROFILES ||--o{ CLASS_APPLICATIONS : "applies (tutor_id)"
    TUITION_REQUESTS ||--o{ AVAILABILITY_SLOTS : "specifies (request_id)"
    TUITION_REQUESTS ||--o{ CLASS_APPLICATIONS : "receives (request_id)"

    PROFILES {
        uuid id PK
        text display_name
        boolean is_parent
        boolean is_tutor
        text active_role
    }

    TUITION_REQUESTS {
        uuid id PK
        uuid user_id FK
        text title
        text subject
        text grade
        numeric budget
        text learning_mode
        text location
        text status
        smallint sessions_per_week
        text student_notes
        timestamptz created_at
        timestamptz updated_at
    }

    AVAILABILITY_SLOTS {
        uuid id PK
        uuid request_id FK
        uuid tutor_id FK
        text day_of_week
        text shift
        time start_time
        time end_time
        timestamptz created_at
    }

    CLASS_APPLICATIONS {
        uuid id PK
        uuid request_id FK
        uuid tutor_id FK
        numeric proposed_hourly_rate
        text note
        text status
        timestamptz applied_at
        timestamptz updated_at
    }
```

---

## 3. Row Level Security (RLS) Policy Matrix

| Table | Policy Name | Command | Target Role | Key Security Enforcements |
| :--- | :--- | :---: | :---: | :--- |
| `tuition_requests` | `tuition_requests_select` | `SELECT` | `anon`, `auth` | Public read for active (`available`, `in_trial`); owner views all. |
| `tuition_requests` | `tuition_requests_insert` | `INSERT` | `auth` | Only authenticated user with `active_role = 'learner'`. |
| `tuition_requests` | `tuition_requests_update` | `UPDATE` | `auth` | Owner with `active_role = 'learner'`. |
| `tuition_requests` | `tuition_requests_delete` | `DELETE` | `auth` | Owner with `active_role = 'learner'`, only when `status = 'available'`. |
| `availability_slots` | `availability_slots_select` | `SELECT` | `anon`, `auth` | Visible if request active, or tutor has `is_tutor = true`. |
| `availability_slots` | `availability_slots_insert` | `INSERT` | `auth` | Request owner in Learner mode, or Verified Tutor in Tutor mode. |
| `availability_slots` | `availability_slots_update` | `UPDATE` | `auth` | Request owner in Learner mode, or Verified Tutor in Tutor mode. |
| `availability_slots` | `availability_slots_delete` | `DELETE` | `auth` | Request owner in Learner mode, or Verified Tutor in Tutor mode. |
| `class_applications` | `class_applications_select` | `SELECT` | `auth` | Applicant tutor or Class request owner. |
| `class_applications` | `class_applications_insert` | `INSERT` | `auth` | Verified tutor in Tutor mode, **forces `status = 'pending'`**, request must be `available`. |
| `class_applications` | `class_applications_update_tutor` | `UPDATE` | `auth` | Tutor can only withdraw or adjust proposal, **cannot self-assign**, cannot alter `request_id`. |
| `class_applications` | `class_applications_update_owner` | `UPDATE` | `auth` | Learner owner only: selects candidate for trial or assign, cannot change IDs. |

---

## 4. Verification Test Cases (PostgreSQL / Supabase)

Run the following test scenarios in the Supabase SQL Editor to verify the enforcement of constraints, security policies, and triggers.

### TC-01: [P1] Tutor Cannot Self-Assign via INSERT
```sql
-- Authenticate as Tutor A (b1111111-1111-4111-8111-111111111111)
set local role authenticated;
set local "request.jwt.claims" = '{"sub": "b1111111-1111-4111-8111-111111111111"}';

-- Attempt to insert an application with status = 'assigned'
insert into public.class_applications (request_id, tutor_id, proposed_hourly_rate, note, status)
values ('c2222222-2222-4222-8222-222222222222', 'b1111111-1111-4111-8111-111111111111', 250000, 'Self assign test', 'assigned');
-- EXPECTED: ERROR: new row violates row-level security policy for table "class_applications"
```

### TC-02: [P1] Tutor Cannot Tamper with Status or Request ID via UPDATE
```sql
-- Authenticate as Tutor B (b2222222-2222-4222-8222-222222222222)
set local role authenticated;
set local "request.jwt.claims" = '{"sub": "b2222222-2222-4222-8222-222222222222"}';

-- Attempt to update existing pending application to 'assigned'
update public.class_applications
set status = 'assigned'
where request_id = 'c1111111-1111-4111-8111-111111111111' and tutor_id = 'b2222222-2222-4222-8222-222222222222';
-- EXPECTED: ERROR: new row violates row-level security policy for table "class_applications"
```

### TC-03: [P1] Trial Reserve Protocol & Auto-Closure Trigger
```sql
-- Class Owner assigns Candidate 1
update public.class_applications
set status = 'assigned'
where request_id = 'c1111111-1111-4111-8111-111111111111' and tutor_id = 'b1111111-1111-4111-8111-111111111111';

-- Verify Tuition Request status synchronized to 'assigned'
select status from public.tuition_requests where id = 'c1111111-1111-4111-8111-111111111111';
-- EXPECTED: 'assigned'

-- Verify remaining candidates automatically transitioned to 'closed_unselected'
select tutor_id, status from public.class_applications where request_id = 'c1111111-1111-4111-8111-111111111111';
-- EXPECTED:
-- b1111111... -> assigned
-- b2222222... -> closed_unselected
-- b3333333... -> closed_unselected
```

### TC-04: [P1] Unique Partial Index Prevents Multiple Simultaneous Trials
```sql
-- Attempt to set two candidates to 'trial_scheduled' on the same request
-- Candidate 1 is already in trial. Attempting to set Candidate 2 to 'trial_scheduled':
update public.class_applications
set status = 'trial_scheduled'
where request_id = 'c1111111-1111-4111-8111-111111111111' and tutor_id = 'b2222222-2222-4222-8222-222222222222';
-- EXPECTED: ERROR: duplicate key value violates unique constraint "class_applications_one_trial_per_request"
```

### TC-05: [P2] Minimum 2 Distinct Days Constraint Trigger
```sql
begin;
-- Create tuition request with only 1 day of availability
insert into public.tuition_requests (id, user_id, title, subject, grade, budget, learning_mode, location, status)
values ('c9999999-9999-4999-8999-999999999999', 'a1111111-1111-4111-8111-111111111111', 'Toán 10 cấp tốc', 'Toán học', 'Lớp 10', 200000, 'online', 'Online', 'available');

insert into public.availability_slots (request_id, day_of_week, shift, start_time, end_time)
values ('c9999999-9999-4999-8999-999999999999', 'monday', 'evening', '19:00:00', '21:00:00');

commit;
-- EXPECTED: ERROR: Yêu cầu tìm gia sư (ID: c9999999-9999-4999-8999-999999999999) bắt buộc phải có lịch rảnh ở tối thiểu 2 ngày khác nhau trong tuần trước khi công bố (Hiện có: 1 ngày).
```

### TC-06: [P2] Active Role Enforcement
```sql
-- User in Tutor Mode attempting to create a tuition request
set local role authenticated;
set local "request.jwt.claims" = '{"sub": "b1111111-1111-4111-8111-111111111111"}';

insert into public.tuition_requests (user_id, title, subject, grade, budget, learning_mode, location, status)
values ('b1111111-1111-4111-8111-111111111111', 'Toán 11', 'Toán học', 'Lớp 11', 200000, 'online', 'Online', 'available');
-- EXPECTED: ERROR: new row violates row-level security policy for table "tuition_requests"
```

---

## 5. Summary & Sign-off

All requirements defined in `MODULAR_ARCHITECTURE.md`, `Vision Document`, and the technical review on PR #22 have been verified and strictly implemented. The database layer is secure, resilient against race conditions, and enforces business rules directly at the data level.
