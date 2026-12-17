# Implementation Plan: Tutor Onboarding, Academic Verification & Read-Only Schedule

**Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)  
**Author**: Nguyễn Trần Trọng Nhân · **Reviewer**: Nguyễn Thúy Hiền · **Editor**: Nguyễn Trần Trọng Nhân  
**Input**: Feature specification from [specs/002-tutor-profiles/spec.md](spec.md), backed by [tutor-profile-academic-verification-and-schedule-specifications.md](../../../docs/analysis-and-design/tutor-profile-academic-verification-and-schedule-specifications.md), [tutor-application-policy.md](../../../docs/policies/tutor-application-policy.md), [shared-ui-ux-guidelines.md](../../../docs/analysis-and-design/shared-ui-ux-guidelines.md), [prototype-tutor-profile-academic-verification-and-schedule.html](../../../docs/analysis-and-design/prototype-tutor-profile-academic-verification-and-schedule.html), and shared database schema ([x1_shared_database_schema.md](../../../docs/analysis-and-design/architecture/x1_shared_database_schema.md)).

---

## Summary

Feature `002-tutor-profiles` delivers the complete end-to-end implementation of **UC-07, UC-07.1, UC-08 (including Alternative Flow 2g), UC-09, UC-09.1, UC-09.2, UC-10, and UC-11**, plus the explicit boundary with **UC-22** (escalation referrals never auto-suspend) and **UC-25** (suspended tutors blocked from AI CV generation), on top of the existing 14 SQL migrations on `main`.

Technical approach established in Phase 0 ([research.md](research.md)) and Phase 1 ([data-model.md](data-model.md), [contracts/tutor-api.yaml](contracts/tutor-api.yaml)):
1. **Caller-JWT Domain Isolation + Sanctioned X5 Email Outbox**: All Tutor reads, writes, storage operations, and `SECURITY DEFINER` Admin RPC calls forward the caller's Supabase JWT via `Authenticated`/`CurrentAccount` (`src/backend/dependencies/auth.py`) with zero service-role usage in Tutor domain code. Transactional decision emails (`UC-09`, `UC-09.1`, `UC-09.2`) reuse `src/backend/services/notifications.py` (`privileged_client` outbox on `public.email_notifications`) exclusively to resolve the target account's **confirmed** account email (`email_confirmed_at IS NOT NULL`) and enqueue deduplicated templates without private credential attachments or internal notes.
2. **Additive Migration #15 on Top of 14 Applied Migrations**: Never edits any of the 14 existing SQL migrations on `main` (through `20261204120000_count_only_succeeded_cv_generations.sql`). Adds a single strictly additive Migration `#15` (`YYYYMMDDHHMMSS_tutor_suspension_management.sql`) introducing suspension/reinstatement audit + optimistic-concurrency columns on `public.tutor_profiles`, preserving X2 Fail-Closed triggers (`trg_tutor_profiles_sync_suspension`, `approve_tutor_profile_revision` suspension guard), and adding two `SECURITY DEFINER` Admin RPCs (`suspend_tutor_profile`, `reinstate_tutor_profile`).
3. **Dedicated Backend Module**: Keeps Tutor validation, magic-byte file checking, uncertain-outcome operation reconciliation (`GET /api/tutors/operations/{operation_id}`), Admin suspension/reinstatement routes (ordered before dynamic `GET /api/tutors/{profile_id}`), `gender` revision diff parity (`changed_fields`), and deterministic `Asia/Ho_Chi_Minh` interval splitting inside `routers/tutor_profiles.py`, `schemas/tutor_profiles.py`, `services/tutor_profiles.py`, and `services/tutor_schedule.py`, verifying `UC-25` suspension enforcement in `services/tutor_cv.py`.
4. **Prototype-Aligned Frontend & Shared Shell Preservation**: Extends `StatusBadge.tsx`, `AdminVerificationPortal.tsx`, `VerificationStatusView.tsx`, `TutorProfileWorkspace.tsx`, and `TutorScheduleCalendar.tsx` to match the interactive HTML prototype and `shared-ui-ux-guidelines.md` (Vietnamese copy without UC IDs or technical identifiers, 14 px semantic badges, `560 px` `Dialog` overlays, focus trapping, `prefers-reduced-motion`, and `390/768/1,024/1,440 px` parity) without modifying `Header.tsx`, `navigation.ts`, `layout.tsx`, `AuthContext.tsx`, `middleware.ts`, or another module's `/bookings` folder.

---

## Technical Context

**Language/Version**: Python 3.11+ (FastAPI Backend — avoiding 3.12-only syntax), TypeScript 5.6+ / Node.js 22+ (Next.js 15 Frontend), PostgreSQL 15+ (Supabase Database)  
**Primary Dependencies**:
- Backend: `fastapi>=0.115,<1`, `httpx>=0.28,<1`, `pydantic>=2`, `python-dotenv>=1,<2`, `python-multipart` (for `multipart/form-data` credential uploads), `uvicorn>=0.34,<1`.
- Frontend: `next@15.0.3`, `react@19`, `tailwindcss@3.4`, `react-hook-form@7.53`, `zod@3.23`, `lucide-react@0.460`, `@supabase/ssr@0.5`, `@supabase/supabase-js@2.46`.
- Database/Storage: Merged X1 Supabase PostgreSQL tables (`tutor_applications`, `tutor_profiles`, `tutor_profile_revisions`, `tutor_credentials`), security-barrier views (`public_tutors`, `tutor_schedule_overview`), 4 Admin `SECURITY DEFINER` RPCs, and private bucket `tutor-credentials`.

**Storage**: Existing Supabase PostgreSQL tables/views + private Supabase Object Storage bucket `tutor-credentials` (`public = false`, 10 MB limit, PDF/PNG/JPEG) + browser `sessionStorage` strictly for transient non-secret operation recovery keys (cleared on sign-out).  
**Testing**:
- Backend: `pytest` with `httpx.MockTransport` (matching `src/backend/tests/test_auth.py` pattern) covering auth/RBAC, 5-step + category validation, magic-byte checks, atomic mixed-save, optimistic concurrency conflicts, idempotent reconciliation, and UC-11 interval overlap edge cases.
- Frontend: `tsc --noEmit --incremental false` + pure TypeScript unit tests run natively via `node --test src/lib/tutors/__tests__/*.test.ts` (zero new npm packages required) + responsive/accessibility manual E2E checks ([quickstart.md](quickstart.md)).

**Target Platform**: Linux container / local uvicorn (FastAPI), Node.js / Vercel (Next.js 15), Supabase Managed Cloud (`tutorbridge-pa3-dev`).  
**Project Type**: Decoupled multi-tier web application (`src/backend/` + `src/frontend/` + `src/supabase/migrations/`).  
**Performance Goals**: Public tutor directory search < 500 ms; credential upload & signed URL issuance < 2 s for ≤ 10 MB files; client-side UC-11 availability overlay toggle < 50 ms without redundant API calls.  
**Constraints**:
- **Constraints**:
  - Domain CRUD, storage uploads, and Admin RPC execution strictly forward the caller's Supabase JWT (zero direct `privileged_client` use in `tutor_profiles.py`); only the shared X5 `notifications.py` outbox helper uses `privileged_client` for `email_notifications` writes and confirmed-email lookup (`email_confirmed_at IS NOT NULL`).
  - Zero edits to the 14 existing SQL migrations on `main`.
  - `Cache-Control: private, no-store` on all authenticated/private endpoints.
  - Strict Vietnamese user-facing UI adhering to `shared-ui-ux-guidelines.md` (Bridge Sans 400/700, 1,200 px max container, 720 px form max width, `560 px` dialog max width, >= 4.5:1 contrast, >= 44 x 44 px mobile touch targets, zero UC IDs or internal repo identifiers).
  - Zero modifications to Auth/shared shell files (`Header.tsx`, `navigation.ts`, `layout.tsx`, `AuthContext.tsx`, `middleware.ts`, `PrivateArea.tsx`, `routers/auth.py`).

**Scale/Scope**: 8 core use cases (`UC-07`, `UC-07.1`, `UC-08` incl. `2g`, `UC-09`, `UC-09.1`, `UC-09.2`, `UC-10`, `UC-11`) plus `UC-22`/`UC-25` boundary alignment, 25 REST paths in `/api/tutors/*`, 14 immutable baseline migrations + 1 planned additive Migration `#15`, 4 core Tutor routes + 3 thin shared-Header wrapper routes.

---

## Constitution Check

*GATE: Evaluated pre-Phase 0 and re-verified post-Phase 1 design.*

| Principle | Requirement | Pre- & Post-Design Alignment | Status |
| :--- | :--- | :--- | :---: |
| **I. Decoupled Multi-Tier Architecture (NON-NEGOTIABLE)** | Next.js presentation only; FastAPI owns validation & orchestration; Supabase enforces relational integrity & RLS; no direct client DB mutations or unapproved service-role keys. | Frontend communicates strictly with FastAPI `/api/tutors/*` endpoints using session Bearer token (no direct Supabase table writes). Backend forwards caller JWT under RLS and invokes PostgreSQL RPCs for ACID writes; X5 `notifications.py` uses `privileged_client` solely inside its sanctioned outbox boundary. | **PASS** |
| **II. Role-Based Access Control & Dual-Role Isolation** | 3 verified actor roles; dual-role switching strictly isolated; unverified or suspended applicants isolated from marketplace & Tutor Mode. | `UC-07`/`UC-08` allow any signed-in owner (including `2g` suspended view) without requiring Tutor Mode. `UC-10`, `UC-11`, `UC-15`, and `UC-25` enforce verified Tutor status (`verification_status = 'verified'`, `is_tutor = true`, `active_role = 'tutor'`). `UC-09`/`UC-09.1`/`UC-09.2` require `is_admin = true` (re-checked inside `SECURITY DEFINER` RPCs). Public discovery reads strictly from `public.public_tutors`. | **PASS** |
| **III. Credential, PII & Secrets Protection (NON-NEGOTIABLE)** | Private verification bucket accessible only to owner & Admin via short-lived signed URLs; zero secrets in Git; contact/CCCD PII withheld publicly. | `tutor-credentials` bucket (`public = false`) served only through 120 s signed URLs after owner/Admin check. CCCD identity, phone/email, private credentials, internal `reinstated_note`, and pending/rejected revisions never appear in `public_tutors` or public endpoints. Transactional emails (`UC-09`/`UC-09.1`/`UC-09.2`) resolve confirmed account emails only (`email_confirmed_at IS NOT NULL`) and exclude CCCD/private attachments and internal notes. | **PASS** |
| **IV. Financial Consistency & 30-Day Insurance** | Preserve stored commission plans & 30-day monitoring windows without reinterpreting historical commitments. | `UC-11` renders stored `payment_plan`, `commission_rate`, and class-specific `official_start_date` + 30-day monitoring window read-only from `tutor_schedule_overview`; desired hourly tuition stays deprecated across schema/API/UI. | **PASS** |
| **V. Deterministic Booking & Schedule Consistency** | Deterministic schedule visibility & escalation boundaries; no race conditions or unauthorized mutations. | `UC-11` is strictly read-only with deterministic UTC+7 minute-level overlap splitting. `UC-22` dispute escalations never auto-suspend a Tutor until an Admin explicitly confirms `UC-09.2` suspension (`suspend_tutor_profile` with `suspension_version` + idempotent `decision_operation_id`). | **PASS** |
| **VI. Bounded AI Assistance** | AI strictly bounded to verified Tutor accounts. | `UC-25` (`src/backend/services/tutor_cv.py`) enforces `is_tutor = true`, `active_role = 'tutor'`, and `verification_status = 'verified'`, blocking suspended tutors until reinstated or re-verified. | **PASS** |
| **VII. Test-Driven Verification, Peer Review & DoD** | Automated tests, attribution metadata, dedicated feature branch, PR review before merge. | Dedicated feature branch workflow; attribution metadata present on all artifacts; PGlite RLS/RPC tests + pytest + TS unit tests + Chrome/responsive UI parity checks documented cleanly. | **PASS** |

*Post-Design Re-Check Result*: **ALL GATES PASS (0 violations)**.

---

## Project Structure

### Documentation (this feature)

```text
src/specs/002-tutor-profiles/
├── spec.md                       # Ratified Feature Specification (UC-07..UC-11)
├── plan.md                       # This file (/speckit-plan output)
├── research.md                   # Phase 0 architectural & security decisions
├── data-model.md                 # Phase 1 X1 schema mapping, state machines & additive migration
├── quickstart.md                 # Phase 1 local setup & end-to-end validation guide
├── checklists/
│   └── requirements.md           # Specification quality checklist (16/16 PASS)
├── contracts/
│   ├── README.md                 # API conventions, RBAC matrix & frontend route contract
│   └── tutor-api.yaml            # OpenAPI 3.1 specification for /api/tutors/*
└── tasks.md                      # Phase 2 output (/speckit-tasks — not yet created)
```

### Source Code (repository root: `src/`)

```text
src/
├── supabase/
│   ├── migrations/
│   │   ├── README.md                                                                 # Ordered migration registry (updated to 15 migrations)
│   │   ├── 20261129100000_tutor_workflow_helpers_gender_and_guard.sql                # Applied #9 migration (X2-aligned policies, DB storage guard, approved_gender & 3 ACID RPCs)
│   │   ├── 20261130100000_deprecate_tutor_desired_hourly_rate.sql                    # Applied #11 migration (desired tuition deprecation)
│   │   └── YYYYMMDDHHMMSS_tutor_suspension_management.sql                            # Planned additive #15 migration (UC-09.2 audit columns, revision guard & 2 Admin RPCs)
│   └── tests/
│       ├── tutor_credential_storage_guard.test.mjs                                   # PGlite DB-level regression suite for storage guard
│       └── rls_x2_audit.test.mjs                                                     # PGlite X2 & suspension RBAC/RPC/trigger security regression suite
├── backend/
│   ├── main.py                                   # Minimal router mount for tutor_profiles_router
│   ├── requirements.txt                          # Includes python-multipart (for credential uploads)
│   ├── dependencies/
│   │   └── auth.py                               # Reused read-only (Authenticated, CurrentAccount)
│   ├── schemas/
│   │   └── tutor_profiles.py                     # Pydantic v2 models, AdminSuspendTutorRequest, AdminReinstateTutorRequest, Vietnamese rules
│   ├── services/
│   │   ├── notifications.py                      # Shared X5 outbox: confirmed-email lookup + 6 UC-09/09.1/09.2 templates (no attachments/notes)
│   │   ├── tutor_credentials.py                  # Magic-byte/size validation, SHA-256, Storage upload/copy/sign
│   │   ├── tutor_profiles.py                     # UC-07..UC-10, UC-09.2 RPC calls, reconciliation, gender diff & non-blocking email triggers
│   │   ├── tutor_cv.py                           # UC-25 verified-tutor guard regression target (blocks suspended tutors)
│   │   └── tutor_schedule.py                     # UC-11 UTC+7 projection & minute-level interval overlap splitter
│   ├── routers/
│   │   └── tutor_profiles.py                     # 25 REST paths mounted at /api/tutors (dynamic GET /{profile_id} strictly last)
│   └── tests/
│       ├── test_tutor_profiles.py                # Unit/contract tests for UC-07..UC-10, UC-09.2, X5 emails, RBAC, conflicts & idempotency
│       ├── test_tutor_cv.py                      # UC-25 verification including suspended tutor 403 block
│       └── test_tutor_schedule.py                # Unit/contract tests for UC-11 overlaps, cancelled & monitoring filter
└── frontend/
    └── src/
        ├── lib/
        │   └── tutors/
        │       ├── types.ts                      # Domain types, Vietnamese label maps, grade/format/category constants
        │       ├── api.ts                        # Typed /api/tutors/* client with Bearer auth & error envelope parsing
        │       ├── recovery.ts                   # sessionStorage operation_id recovery & sign-out cleanup helper
        │       └── scheduleOverlap.ts            # Pure UTC+7 minute-level overlap splitter for instant overlay toggle
        ├── components/
        │   └── tutors/
        │       ├── StatusBadge.tsx               # Shared semantic status badges (14 px Vietnamese text)
        │       ├── tutor-motion.css              # Scoped CSS micro-animations & shimmer skeletons (prefers-reduced-motion safe)
        │       ├── CredentialUploader.tsx        # Grouped upload/preview/replace/remove (preserves last valid file)
        │       ├── TutorPolicyDialog.tsx         # Accessible in-app policy dialog (docs/policies/tutor-application-policy.md)
        │       ├── CredentialPreviewDialog.tsx   # Accessible Dialog previewing short-lived signed URL PDF/image
        │       ├── UnsavedChangesDialog.tsx      # Confirm Tiếp tục chỉnh sửa / Bỏ thay đổi
        │       ├── UncertainOutcomeBanner.tsx    # Chưa xác định được kết quả + Kiểm tra trạng thái reconciliation
        │       ├── TutorRegistrationWizard.tsx   # UC-07 / UC-07.1 exact 5-step onboarding & resubmission wizard
        │       ├── VerificationStatusView.tsx    # UC-08 separated Xác minh hiện tại & Yêu cầu cập nhật + receipt
        │       ├── AdminVerificationPortal.tsx   # UC-09 / UC-09.1 queue, diff review, approve & reject-with-feedback
        │       ├── TutorProfileWorkspace.tsx     # UC-10 view/edit mixed-save, continue-pending, reviewed gender & subject evidence
        │       ├── PublicTutorDirectory.tsx      # UC-10 public verified tutor search (with gender filter) & cards
        │       ├── PublicTutorDetail.tsx         # UC-10 public verified tutor detail (approved fields incl. gender, zero PII)
        │       └── TutorScheduleCalendar.tsx     # UC-11 read-only Week/List calendar + availability overlay
        └── app/
            ├── tutors/
            │   ├── page.tsx                      # Public verified tutor directory (/tutors)
            │   ├── [id]/page.tsx                 # Public verified tutor detail (/tutors/[id])
            │   ├── register/page.tsx             # UC-07 / UC-07.1 onboarding route (/tutors/register)
            │   └── schedule/page.tsx             # UC-11 read-only schedule route (/tutors/schedule)
            ├── tutor/
            │   └── profile/page.tsx              # Thin wrapper for Header link -> TutorProfileWorkspace
            ├── verification-status/
            │   └── page.tsx                      # Thin wrapper for Header link -> VerificationStatusView
            └── admin/
                └── page.tsx                      # Plugs AdminVerificationPortal into ?view=verification; keeps empty shells for transactions/disputes
```

**Structure Decision**: Follows the established decoupled multi-tier layout (`src/backend/`, `src/frontend/`, `src/supabase/migrations/`), isolating all new code inside Tutor-owned directories and the shared X5 notification service while keeping the 14 existing SQL migrations untouched and Shared Auth/shell files intact.

---

## PA4 Phase Design — Suspension, Confirmed-Email & Prototype UI/UX Parity

### 1. Database Phase (Migration `#15` & PGlite Audit)

- Create a single additive SQL migration `#15` (`src/supabase/migrations/YYYYMMDDHHMMSS_tutor_suspension_management.sql` with timestamp > `20261204120000`) on top of the 14 applied migrations on `main`:
  - Alter `public.tutor_profiles` additively for `suspended_reason`, `suspended_at`, `suspended_by`, `reinstated_at`, `reinstated_by`, `reinstated_note`, `suspension_version`, and `last_suspension_op_id`, plus partial unique index on `last_suspension_op_id` and non-blank reason check when `verification_status = 'suspended'`.
  - Create `public.tutor_suspension_referrals` (`source_ticket_id uuid NOT NULL UNIQUE REFERENCES public.support_tickets(id) ON DELETE RESTRICT`, `tutor_profile_id uuid NOT NULL REFERENCES public.tutor_profiles(id) ON DELETE RESTRICT`, `account_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT`, `reason_summary` 10..1000 chars, `status IN ('pending', 'suspended', 'dismissed')`, `review_version`, `last_decision_op_id`), enabling RLS with **Admin-only `SELECT`** (`public.is_current_user_admin()`) so both `UC-09.2` and `UC-22` `GET /api/admin/disputes/{ticket_id}` can reload referral state without exposing pending referrals to Tutors or Learners.
  - Preserve X2 Fail-Closed `trg_tutor_profiles_sync_suspension` (`verification_status = 'suspended'` -> `is_tutor = false, active_role = 'learner'`), add explicit `TUTOR_SUSPENDED` guard in `approve_tutor_profile_revision`, and implement 4 `SECURITY DEFINER` Admin RPCs (`create_tutor_suspension_referral`, `suspend_tutor_profile` closing pending referrals atomically, `dismiss_tutor_suspension_referral`, and `reinstate_tutor_profile`).
- Update `src/supabase/migrations/README.md` to document all 15 migrations in execution order.
- Extend `src/supabase/tests/rls_x2_audit.test.mjs` to test: non-admin callers return `0` rows on `tutor_suspension_referrals` and are rejected on all 4 Admin RPCs; Admin `SELECT` by `source_ticket_id` works; `create_tutor_suspension_referral` handles new insert, idempotent replay when `pending`, and `409` on already-suspended tutor or decided ticket; blank suspend reason rejected; stale `suspension_version`/`review_version` rejected; `dismiss_tutor_suspension_referral` keeps `verified`; `UC-10`/`approve_tutor_profile_revision` blocked while suspended while `UC-07` remains permitted; `public_tutors` omits suspended tutors and never exposes `reinstated_note`; and reinstatement restores `is_tutor = true`.

### 2. Backend Phase (`notifications.py`, `tutor_profiles.py`, `tutor_cv.py`)

- **X5 Confirmed-Email Notification Helper (`src/backend/services/notifications.py`)**:
  - Add `resolve_confirmed_account_email(request, account_id)` querying Supabase Auth Admin API (`GET /auth/v1/admin/users/{account_id}`) via `privileged_client(request)`, returning the account email **only** when `email_confirmed_at` is present and non-null (skipping unconfirmed emails cleanly; never reading `tutor_applications.contact_email`).
  - Add subject/body templates for the 6 Tutor decision keys (`tutor_application_approved`, `tutor_application_rejected`, `tutor_revision_approved`, `tutor_revision_rejected`, `tutor_profile_suspended`, `tutor_profile_reinstated`), ensuring zero CCCD/credential attachments, zero private application PII, and zero internal `reinstated_note`.
- **Tutor Profiles Endpoints & Orchestration (`routers/tutor_profiles.py`, `services/tutor_profiles.py`, `schemas/tutor_profiles.py`)**:
  - Extend `GET /api/tutors/admin/queue` (`status` adds `suspended`; `kind` adds `profile` and `referral`; returns `tutor_profiles`/`profile_total` and `suspension_referrals`/`referral_total`).
  - Add `GET /api/tutors/admin/profiles/{profile_id}`, `POST /api/tutors/admin/profiles/{profile_id}/suspend`, `POST /api/tutors/admin/profiles/{profile_id}/reinstate`, `GET /api/tutors/admin/suspension-referrals` (supports `?source_ticket_id=`), `POST /api/tutors/admin/suspension-referrals` (`201` created, `200` idempotent `deduplicated: true` on `pending`, `409` on suspended tutor or decided ticket, `422` on invalid `reason_summary`), `GET /api/tutors/admin/suspension-referrals/{referral_id}`, and `POST /api/tutors/admin/suspension-referrals/{referral_id}/dismiss` before the catch-all `GET /api/tutors/{profile_id}` route.
  - Extend `GET /api/tutors/verification-status` and `GET /api/tutors/operations/{operation_id}` with suspension metadata, `last_suspension_op_id`, and `last_decision_op_id` reconciliation.
  - Fix `get_admin_revision_detail` `changed_fields` comparison to include `"gender"` (`proposed_gender != approved_gender`).
  - Wire non-blocking confirmed-email notifications into `approve_application`, `reject_application`, `approve_revision`, `reject_revision`, `suspend_tutor_profile`, and `reinstate_tutor_profile` (email transport failure logs warning without rolling back database state; dismissing a referral sends no penalty email).
- **UC-25 Verification (`tests/test_tutor_cv.py`)**: Verify `services/tutor_cv.py` rejects `verification_status = 'suspended'` / `is_tutor = false` cleanly with `403`.

### 3. Frontend Phase (Prototype & `shared-ui-ux-guidelines.md` Parity)

- **`StatusBadge.tsx`**: Support `"suspended"` (`Tạm ngưng`, 14 px error pill) plus referral status pills (`Chờ xem xét tạm ngưng` warning, `Đã tạm ngưng` error, `Không tạm ngưng` neutral) without altering badge geometry.
- **`AdminVerificationPortal.tsx` (`UC-09.2`)**:
  - Add the **Hồ sơ đề xuất tạm ngưng** queue table above/beside the application queue and read `?referralId=<id>` via `useSearchParams()` so links from `UC-22` (`/admin?view=verification&referralId=<id>`) open the matching referral detail view directly, with a link back to `/admin/disputes/<source_ticket_id>?kind=ticket`.
  - On the referral detail view, render **Thông tin đề xuất từ tranh chấp**, **Hồ sơ gia sư hiện tại**, and two explicit decision actions: **`Tạm ngưng gia sư`** and **`Không tạm ngưng`** (`Xác nhận không tạm ngưng` `560 px` accessible `Dialog` with optional internal note).
  - Add **Tạm ngưng** status filter and Verified/Suspended Tutor profile list + Tutor detail view matching prototype frames (`uc09-2-*.png`).
  - Add **Tạm ngưng gia sư** (`560 px` accessible `Dialog` with required **Lý do tạm ngưng**, inline validation error keeping the dialog open on blank submit, **Xác nhận tạm ngưng**, `suspension_version`, optional `referral_id`, and `decision_operation_id` uncertain-outcome reconciliation) and **Gỡ tạm ngưng** (`560 px` `Dialog` with optional internal **Ghi chú khôi phục** and **Xác nhận gỡ tạm ngưng**).
  - Display the non-attachment confirmed-email dispatch line in Admin review/suspension views (`Đã gửi đến email tài khoản đã xác nhận (không đính kèm CCCD hay chứng từ riêng tư)`).
- **`VerificationStatusView.tsx` (`UC-08 2g`)**: Render the semantic error badge **Tạm ngưng**, hidden public profile / disabled Tutor Mode explanation, recorded **Lý do tạm ngưng**, acting Administrator, timestamp (`UTC+7`), confirmed-email delivery note, and **Xem hồ sơ đã gửi** action matching `uc08-verification-suspended.png` (and hide all internal referral data).
- **`TutorPolicyDialog.tsx`**: Remove stale `"học phí mong muốn"` copy, align approved public gender wording, and document suspension/reinstatement rules matching `docs/policies/tutor-application-policy.md`.
- **`TutorProfileWorkspace.tsx` & `TutorScheduleCalendar.tsx`**: When suspended, withhold Tutor tools/mutations and display the Vietnamese **Tài khoản gia sư đang bị tạm ngưng** block linking to `/verification-status`; ensure **Giới tính** diff badge, zero tuition/desired-rate inputs, single-column `<= 720 px` form layout, keyboard focus trap (`Escape`/Tab/restore focus), `prefers-reduced-motion`, and responsive checks across `390 px`, `768 px`, `1,024 px`, and `1,440 px`.

### 4. Verification Plan

1. **Supabase / PGlite**: `node --test supabase/tests/rls_x2_audit.test.mjs supabase/tests/tutor_credential_storage_guard.test.mjs` (from `src/`).
2. **Backend**: `python -m pytest tests/test_tutor_profiles.py tests/test_tutor_cv.py tests/test_tutor_schedule.py -q` (from `src/backend/`).
3. **Frontend TypeScript & Unit Tests**: `npx tsc --noEmit --incremental false` and `node --test src/lib/tutors/__tests__/*.test.ts` (from `src/frontend/`).
4. **UI/UX Visual & Accessibility Verification**: Inspect rendered `/admin?view=verification`, `/verification-status`, `/tutor/profile`, and `/tutors/schedule` at `390 px`, `768 px`, `1,024 px`, and `1,440 px`, verifying keyboard navigation, dialog focus return, `prefers-reduced-motion`, and exact Vietnamese copy parity against the prototype.

---

## Complexity Tracking

No Constitution Check violations require exception tracking. Domain routes strictly use Caller User-JWT, X5 outbox reuse stays isolated inside `notifications.py`, CORS methods remain `GET`/`POST`/`PATCH`, and the 14 existing SQL migrations on `main` remain untouched.

---

## PA5 Phase 14 Addendum & Post-Review Constitution Re-Check (Migration #28)

### Phase 14 Scope Summary
- **Database (`20261216120000_flexible_tutor_profile_and_multi_experience.sql`, Migration `#28`):** Additive `declared_full_name` and `approved_experience_items` (`jsonb`, `0–5` milestones validated by immutable `is_valid_tutor_experience_items()`), `'teaching_proof'` credential category, `tutor_profile_revisions.moderated_only` flag, `save_tutor_profile_changes` hardened to `SECURITY DEFINER`, and `approve_tutor_profile_revision` updated with a non-clobbering `moderated_only` branch and aligned `tutor_profiles -> tutor_profile_revisions` `FOR UPDATE` lock ordering. Migrations `#1–#27` and the 26-column `public.public_tutors` view remain untouched.
- **Backend (`schemas/tutor_profiles.py`, `services/tutor_profiles.py`, `services/tutor_cv.py`):** Split strict input `ExperienceItem` from read-resilient `ExperienceItemRecord`, compute `moderated_only` strictly server-side (never trusting client values), enforce fail-closed `503` on profile/credential fetch errors, remove the `limit=25` revision cap in `get_my_tutor_profile`, populate `AdminTutorProfileSummary.declared_full_name` / `approved_experience_items`, reject no-op saves (`422`), and format bullet multi-experience lines cleanly.
- **Frontend (`TutorProfileWorkspace.tsx`, `VerificationStatusView.tsx`, `AdminVerificationPortal.tsx`, `PublicTutorDetail.tsx`, `TutorPolicyDialog.tsx`, `types.ts`):** Five-card View Mode + private identity rail (Card 5 compact private rows with **Xem** modal preview), 3-step wizard with Step 2 inline signed-URL thumbnails (TTL eviction, retry, `onError` refresh) and confirmed pending-file removal, strict cross-account reset + `URL.revokeObjectURL` cleanup + recovery of staged `new_credentials`, `moderated_only`-aware receipt/comparison views without exposing CCCD as public, and `COMMON_TUTOR_INSTITUTIONS` / `formatFileSizeBytes` fixes.

### Constitution Check Re-Verification (Migration #28 Write Boundary — Governance §4)

| Principle | Migration #28 Write-Boundary Evaluation | Status |
| :--- | :--- | :---: |
| **I. Decoupled Multi-Tier Architecture & Separation of Concerns** | Direct `authenticated` `UPDATE` grants on `approved_*` columns (`tutor_profiles`) and `INSERT`/`UPDATE` grants on `moderated_only` (`tutor_profile_revisions`) are **revoked** so clients cannot bypass FastAPI/RPC validation via PostgREST `PATCH`. All Step 1 & Step 2 profile mutations flow through `save_tutor_profile_changes` (`SECURITY DEFINER`, `set search_path = ''`) invoked via Caller JWT from FastAPI, reinforced by table-level `CHECK (public.is_valid_tutor_experience_items(approved_experience_items))`. | **PASS** |
| **II. Role-Based Access Control & Dual-Role Isolation** | `save_tutor_profile_changes` explicitly enforces `auth.uid() IS NOT NULL`, `profiles.is_tutor = true`, `profiles.active_role = 'tutor'`, and `tutor_profiles.verification_status = 'verified'` before acquiring locks or mutating rows; `moderated_only` is derived solely on the server/SQL (`not has_legacy_teaching and (pending is null or pending.moderated_only)`). | **PASS** |
| **III. Credential, PII & System Secrets Protection** | `declared_full_name`, `application_phone`, `application_email`, `tutor_credentials`, and `moderated_only` pending revisions remain excluded from `public.public_tutors`; View Mode keeps CCCD rows behind explicit **Xem** modal previews with 120 s owner-scoped signed URLs and `Cache-Control: private, no-store`; `AdminVerificationPortal` explicitly distinguishes private CCCD identity from public fields. | **PASS** |
| **VII. Test-Driven Verification & Peer Review** | Covered by all 5 PGlite suites (`pa5_migration_28`, `rls_x2_audit`, `pa5_migration_22`, `tutor_credential_storage_guard`, `cv_generation_quota`), backend `unittest` (`test_tutor_profiles`, `test_tutor_cv`, `test_ai_assistant`), and frontend `tsc` + `validation.test.mts` + `TutorProfileWorkspace.test.tsx`. | **PASS** |
