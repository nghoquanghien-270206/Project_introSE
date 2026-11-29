# Implementation Plan: Tutor Onboarding, Academic Verification & Read-Only Schedule

**Branch**: `feat/tutor-onboarding-academic-verify-schedule` | **Date**: 2026-11-27 | **Spec**: [spec.md](spec.md)  
**Author**: Nguyễn Trần Trọng Nhân · **Reviewer**: Nguyễn Thúy Hiền · **Editor**: Nguyễn Trần Trọng Nhân  
**Input**: Feature specification from [specs/002-tutor-profiles/spec.md](spec.md), backed by [tutor-profile-academic-verification-and-schedule-specifications.md](../../../docs/analysis-and-design/tutor-profile-academic-verification-and-schedule-specifications.md), [tutor-application-policy.md](../../../docs/policies/tutor-application-policy.md), [shared-ui-ux-guidelines.md](../../../docs/analysis-and-design/shared-ui-ux-guidelines.md), and merged X1 schema ([x1_shared_database_schema.md](../../../docs/analysis-and-design/architecture/x1_shared_database_schema.md)).

---

## Summary

Feature `002-tutor-profiles` delivers the complete end-to-end implementation of **UC-07, UC-07.1, UC-08, UC-09, UC-09.1, UC-10, and UC-11** on top of the merged Auth (`001-authentication`) and X1 shared database foundation on `main`, explicitly excluding `AI-02` (AI CV Generator) and `tutor_payout_accounts`.

Technical approach established in Phase 0 ([research.md](research.md)) and Phase 1 ([data-model.md](data-model.md), [contracts/tutor-api.yaml](contracts/tutor-api.yaml)):
1. **Zero-Service-Role Defense-in-Depth**: FastAPI reuses `Authenticated`/`CurrentAccount` (`src/backend/dependencies/auth.py`) and forwards the caller's Supabase JWT to PostgREST, Storage, and the 4 merged `SECURITY DEFINER` Admin RPCs without introducing a service-role key.
2. **Single Consolidated Additive Migration (No X1/X2 Edits)**:
   - `20261129100000_tutor_workflow_helpers_gender_and_guard.sql` (Migration #9, runs strictly after the 8 merged baseline migrations on `main`): aligns pending-credential deactivation & unreferenced-only Storage `DELETE` with X2; adds a `SECURITY DEFINER` `BEFORE INSERT` trigger (`verify_tutor_credential_storage_object`) enforcing real `storage.objects` existence and metadata (`size`/`mimetype`) across all RPC and direct `INSERT` paths; adds `tutor_profiles.approved_gender`, backfill, `public.public_tutors` projection, and gender sync triggers (preserving X2's `suspended`-tutor guard untouched); and defines the three `SECURITY INVOKER` ACID RPCs (`submit_tutor_application`, `save_tutor_profile_changes`, `supplement_tutor_revision_credentials`).
3. **Dedicated Backend Module**: Isolates Tutor validation, magic-byte file checking, uncertain-outcome operation reconciliation, and deterministic `Asia/Ho_Chi_Minh` minute-level schedule interval splitting inside `routers/tutor_profiles.py`, `schemas/tutor_profiles.py`, `services/tutor_profiles.py`, and `services/tutor_schedule.py`, using exclusively `GET`/`POST`/`PATCH` verbs (preserving existing `main.py` CORS rules) with only a 2-line router mount in `src/backend/main.py`.
4. **Shared-Shell-Safe Frontend Architecture**: Builds all core Tutor pages under `src/frontend/src/app/tutors/` and components under `src/frontend/src/components/tutors/`, while wiring existing shared Header links directly via thin wrappers at `/tutor/profile`, `/verification-status`, and `/admin` (`?view=verification`) without editing `Header.tsx`, `navigation.ts`, `layout.tsx`, `AuthContext.tsx`, `middleware.ts`, or another module's `/bookings` folder.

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
- Zero `SUPABASE_SERVICE_ROLE_KEY` in backend or frontend.
- `Cache-Control: private, no-store` on all authenticated/private endpoints.
- Strict Vietnamese user-facing UI adhering to `shared-ui-ux-guidelines.md` (Bridge Sans 400/700, 1,200 px max container, 720 px form max width, ≥ 4.5:1 contrast, ≥ 44 × 44 px mobile touch targets, zero UC IDs or mock copy).
- Zero modifications to Auth/shared shell files (`Header.tsx`, `navigation.ts`, `layout.tsx`, `AuthContext.tsx`, `middleware.ts`, `PrivateArea.tsx`, `routers/auth.py`) or merged X1 SQL files.

**Scale/Scope**: 7 use cases (`UC-07`, `UC-07.1`, `UC-08`, `UC-09`, `UC-09.1`, `UC-10`, `UC-11`), 19 REST endpoints, 1 consolidated additive SQL migration (zero X1/X2 edits), 4 core Tutor routes + 3 thin shared-Header wrapper routes.

---

## Constitution Check

*GATE: Evaluated pre-Phase 0 and re-verified post-Phase 1 design.*

| Principle | Requirement | Pre- & Post-Design Alignment | Status |
| :--- | :--- | :--- | :---: |
| **I. Decoupled Multi-Tier Architecture (NON-NEGOTIABLE)** | Next.js presentation only; FastAPI owns validation & orchestration; Supabase enforces relational integrity & RLS; no direct client DB mutations or service-role keys. | Frontend communicates strictly with FastAPI `/api/tutors/*` endpoints using session Bearer token (no direct Supabase table writes). Backend forwards caller JWT under RLS and invokes PostgreSQL RPCs for ACID writes. | **PASS** |
| **II. Role-Based Access Control & Dual-Role Isolation** | 3 verified actor roles; dual-role switching strictly isolated; unverified applicants isolated from marketplace & Tutor Mode. | `UC-07`/`UC-08` allow any signed-in owner without requiring Tutor Mode. `UC-10` mutations & `UC-11` schedule require `is_tutor = true AND active_role = 'tutor'`. `UC-09`/`UC-09.1` require `is_admin = true` (re-checked inside `SECURITY DEFINER` RPCs). Public discovery reads strictly from `public.public_tutors`. | **PASS** |
| **III. Credential, PII & Secrets Protection (NON-NEGOTIABLE)** | Private verification bucket accessible only to owner & Admin via short-lived signed URLs; zero secrets in Git; contact/CCCD PII withheld publicly. | `tutor-credentials` bucket (`public = false`) served only through 120 s signed URLs after owner/Admin check. CCCD identity, phone/email, private credentials, and pending/rejected revisions never appear in `public_tutors` or public endpoints; only Administrator-approved optional gender (`approved_gender`) is exposed publicly and filterable on `/api/tutors`. Zero service-role key added. | **PASS** |
| **IV. Financial Consistency & 30-Day Insurance** | Preserve stored commission plans & 30-day monitoring windows without reinterpreting historical commitments. | `UC-11` renders stored `payment_plan`, `commission_rate`, and class-specific `official_start_date` + 30-day monitoring window read-only from `tutor_schedule_overview` without recalculating or hardcoding rates by today's date. | **PASS** |
| **V. Deterministic Booking & Schedule Consistency** | Deterministic schedule visibility; no race conditions or unauthorized mutations. | `UC-11` is strictly read-only with deterministic UTC+7 minute-level overlap splitting; booking/reporting mutations remain strictly outside this feature (`UC-14`/`UC-17`). | **PASS** |
| **VI. Bounded AI Assistance** | AI strictly bounded to verified backend features. | `AI-02` is explicitly out of scope for `002-tutor-profiles`; no LLM calls or AI endpoints introduced. | **PASS** |
| **VII. Test-Driven Verification, Peer Review & DoD** | Automated tests, attribution metadata, dedicated feature branch, PR review before merge. | Dedicated branch `feat/tutor-onboarding-academic-verify-schedule`; attribution metadata present on all artifacts; pytest + TS tests + manual E2E plan documented in `quickstart.md`. | **PASS** |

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
│   │   └── 20261129100000_tutor_workflow_helpers_gender_and_guard.sql  # Single consolidated additive migration #9 (X2-aligned policies, DB storage guard, approved_gender & 3 ACID RPCs)
│   └── tests/
│       └── tutor_credential_storage_guard.test.mjs                     # PGlite DB-level regression suite under authenticated role
├── backend/
│   ├── main.py                                   # Minimal 2-line router mount for tutor_profiles_router
│   ├── requirements.txt                          # Add python-multipart (for credential uploads)
│   ├── dependencies/
│   │   └── auth.py                               # Reused read-only (Authenticated, CurrentAccount)
│   ├── schemas/
│   │   └── tutor_profiles.py                     # Pydantic v2 models, enums, Vietnamese validation rules
│   ├── services/
│   │   ├── tutor_credentials.py                  # Magic-byte/size validation, SHA-256, Storage upload/copy/sign
│   │   ├── tutor_profiles.py                     # UC-07..UC-10 PostgREST/RPC orchestration & operation reconciliation
│   │   └── tutor_schedule.py                     # UC-11 UTC+7 projection & minute-level interval overlap splitter
│   ├── routers/
│   │   └── tutor_profiles.py                     # 19 REST endpoints mounted at /api/tutors (GET/POST/PATCH only)
│   └── tests/
│       ├── test_tutor_profiles.py                # Unit/contract tests for UC-07..UC-10, RBAC, conflicts & idempotency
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

**Structure Decision**: Follows the established decoupled multi-tier layout (`src/backend/`, `src/frontend/`, `src/supabase/migrations/`), isolating all new code inside Tutor-owned directories while plugging cleanly into the existing Auth dependency, `main.py` router mount, and Header-linked destinations without modifying shared Auth/shell files or teammate folders.

---

## Complexity Tracking

No Constitution Check violations require exception tracking. All design choices reuse the merged X1 schema, maintain zero service-role keys, stay within existing CORS methods (`GET`/`POST`/`PATCH`), and isolate changes strictly to `UC-07`–`UC-11`.
