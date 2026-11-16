# Tuition Request & Availability Database Foundation

> **Module:** Tuition Request & Availability Data Foundation  
> **Author:** Ức Nguyễn Anh Võ (Product & Proposal Lead)  
> **Reviewer:** Nguyễn Trần Trọng Nhân (UI/UX & Research Lead)  
> **Date:** 16/11/2026  

---

## 1. Overview & Objective
This deliverable completes the task **`Tuition Request & Availability Database`** for **Sprint 3 (PA3)**. It establishes the full database layer on Supabase for the Tuition Request, Availability Slots, and Candidate Applications Queue modules, implementing:
1. **`public.tuition_requests`**: Stores open tuition requests published by learners with constraints on budget (≥ 100,000 VND/session), learning mode (`in_person`, `online`), and lifecycle statuses (`available`, `in_trial`, `assigned`, `cancelled`).
2. **`public.availability_slots`**: Stores the 7-day schedule matrix for requests and tutors, supporting shifts (`morning`, `afternoon`, `evening`) and enforcing unique day/shift combinations.
3. **`public.class_applications`**: Manages tutor applications on the Class Board and supports the **Trial Reserve Protocol** (holding non-selected applications in `pending` status during `in_trial` lessons until mutual continuation confirms `assigned`).
4. **Foreign Key Integrity**: Direct references to `public.profiles(id)` created in `20261116090000_create_account_profiles.sql`.
5. **Row Level Security (RLS)**: Enforces access control preventing unauthorized modifications while ensuring public visibility for active class discovery.
6. **Seed Data**: Comprehensive mock data with 5 realistic tuition requests, associated availability slots, and candidate applications for testing.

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
    }

    AVAILABILITY_SLOTS {
        uuid id PK
        uuid request_id FK
        uuid tutor_id FK
        text day_of_week
        text shift
        time start_time
        time end_time
    }

    CLASS_APPLICATIONS {
        uuid id PK
        uuid request_id FK
        uuid tutor_id FK
        numeric proposed_hourly_rate
        text note
        text status
        timestamptz applied_at
    }
```

---

## 3. Row Level Security (RLS) Summary

| Table | Operation | Target Role | Access Condition / Using Expression |
| :--- | :---: | :---: | :--- |
| `tuition_requests` | `SELECT` | `anon`, `authenticated` | `status in ('available', 'in_trial') or (select auth.uid()) = user_id` |
| `tuition_requests` | `INSERT` | `authenticated` | `(select auth.uid()) = user_id` |
| `tuition_requests` | `UPDATE` | `authenticated` | `(select auth.uid()) = user_id` |
| `tuition_requests` | `DELETE` | `authenticated` | `(select auth.uid()) = user_id and status = 'available'` |
| `availability_slots` | `SELECT` | `anon`, `authenticated` | Open requests or public profiles |
| `availability_slots` | `ALL` | `authenticated` | Owner of the request or the tutor owner |
| `class_applications` | `SELECT` | `authenticated` | Applicant tutor or Class request owner |
| `class_applications` | `INSERT` | `authenticated` | Verified tutor (`is_tutor = true`) on `available` requests |
| `class_applications` | `UPDATE` | `authenticated` | Tutor (to withdraw) or Class owner (to manage queue) |

---

## 4. Verification & Testing via Supabase

### Local Migration Execution
```bash
# Replay all migrations and seed data in local Supabase environment
supabase db reset
```

### Manual Dashboard Verification (Table Editor / SQL Editor)
1. Execute `src/supabase/migrations/20261116110000_create_tuition_requests_and_availability.sql` in the Supabase SQL Editor.
2. Execute `src/supabase/seed.sql` to populate the 5 sample requests and candidate applications.
3. Open the **Table Editor**:
   - Verify `tuition_requests` displays 5 rows (`c1111111...` to `c5555555...`).
   - Verify `availability_slots` shows 13 configured slots across Monday to Sunday shifts.
   - Verify `class_applications` shows 3 candidates for Class 1 with statuses `trial_scheduled` and `pending`.
