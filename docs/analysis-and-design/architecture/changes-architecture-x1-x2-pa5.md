# Changes Log: Shared Database Schema (`X1`) & RLS Audit (`X2`) (PA4 -> PA5)

> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

---

## 1. Overview

This changelog records all updates applied to [x1_shared_database_schema.md](x1_shared_database_schema.md), [x2_rls_access_control_audit.md](x2_rls_access_control_audit.md), the ten historical individual C4 working notes (`b1`–`d2`), [src/supabase/migrations/README.md](../../../src/supabase/migrations/README.md), and [src/README.md](../../../src/README.md) when synchronizing the PA4 baseline into the PA5 pre-implementation baseline.

---

## 2. Itemized Changes (PA4 Baseline -> PA5 Baseline)

| No. | Document / Area | PA4 Baseline | PA5 Synchronized Version | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-ARCH-01** | `x1_shared_database_schema.md` (§1, §2, §3, §4) | Documented 6 migrations, 24 tables, and `2 MB` `avatars` limit; retained legacy `hourly_rate_vnd` notes and internal repository identifiers. | Expanded migration order to **19 migrations** and **28 tables** (`payment_exception_dispositions`, `tutor_suspension_referrals`, `ticket_supplements`, and `user_notifications`), updated `avatars` limit to `10 MB`, removed `hourly_rate_vnd` from `public_tutors`, documented `mark_user_notifications_read(uuid)`, `get_payment_pilot_clock()`, and Migration `#19` payment-exception/pause synchronization RPCs, and removed repository tracking identifiers. | Aligns the shared schema catalog with all forward-only PA4/PA5 migrations through `Migration #19` (`sync_exception_and_pause_states`). |
| **PA5-ARCH-02** | `x2_rls_access_control_audit.md` (§1, §3.3, §3.4, §4, §6) | Line 85 listed `select_tuition_candidate` under Learner ownership; `deposit_refunds` and `arbitration_decisions` lacked column-level `admin_notes` revocation notes; `user_notifications`, `ticket_supplements`, `tutor_suspension_referrals`, and `payment_exception_dispositions` were not yet indexed. | Updated `select_tuition_candidate` to **Administrator-only (`is_current_user_admin()`)** with atomic `class_engagements` provisioning; documented column-level `SELECT` restrictions hiding `admin_notes` (warning against `.select("*")` `42501` errors) and Admin `SECURITY DEFINER` RPCs; added RLS matrix entries for all new tables including owner-only `user_notifications`; stripped repository tracking identifiers. | Prevents client-side `42501`/`403` regressions and enforces Tutor/Admin confidentiality rules. |
| **PA5-ARCH-03** | Historical C4 working files (`b1`–`d2`) | Coexisted alongside the three consolidated C4 architecture documents without explicit archival banners. | Added a `Superseded Historical Working Artifact` banner pointing readers to `architecture_system_context.md`, `architecture_container_and_component.md`, and `architecture_deployment.md`. | Eliminates ambiguity for PA5 QA and reviewers while preserving historical working records. |
| **PA5-ARCH-04** | `src/supabase/migrations/README.md` & `src/README.md` | Listed 17 migrations with internal PR numbers; `src/README.md` §5 still mentioned obsolete `attendance` and `Trial bookings` terms. | Registered **Migrations #18 & #19** (`20261207120000_create_user_notifications.sql` and `20261207180000_sync_exception_and_pause_states.sql`), stripped internal PR references, replaced obsolete `attendance`/`Trial bookings` wording with actual schedule/engagement/AI-CV/notification module ownership. | Keeps developer onboarding and migration execution rules accurate. |
