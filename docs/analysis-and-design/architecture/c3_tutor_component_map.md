# C3 - Component Map: Tutor Profile, Academic Verification & Read-Only Schedule

**Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

> **Task ID:** `C3` (PA4 Part C - C4 Model Level 3 Component Architecture for the Tutor Domain)  
> **Date:** 02/12/2026 | **Codebase Baseline:** `origin/main` (`8450414`, merged PRs `#68`, `#81`, `#88`; [`002-tutor-profiles`](../../../src/specs/002-tutor-profiles/spec.md))  
> **Scope:** Frontend components, backend APIs/services, database/storage boundaries, and search-related data flows for Tutor Onboarding, Verification, Two-Tier Profile, and Read-Only UTC+7 Schedule (`UC-07`–`UC-11`, `/tutors`, `/tutors/[id]`). Adjacent merged `AI-02`/`X4` (AI CV) is noted at the boundary; unmerged `C2` Tuition and `UC-24` AI Search are separated in Section 4 and Section 6.

---

## 1. Tutor Domain Boundary & Container Context

**Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

At C4 Level 2 (documented separately in `C1`), the Tutor domain spans three containers:

1. **Web Frontend (`Next.js 15` App Router, React 19, TypeScript, Tailwind CSS, Zod):** Serves public discovery (`/tutors`, `/tutors/[id]`) and authenticated Tutor/Admin workspaces (`/tutors/register`, `/verification-status`, `/tutor/profile`, `/tutors/schedule`, `/admin?view=verification`). Communicates with FastAPI over `HTTPS` JSON / `multipart/form-data` (`cache: "no-store"` + Supabase `Bearer` JWT) via [`lib/tutors/api.ts`](../../../src/frontend/src/lib/tutors/api.ts), and with Supabase Auth via [`AuthContext`](../../../src/frontend/src/context/AuthContext.tsx) and SSR [`middleware.ts`](../../../src/frontend/src/middleware.ts).
2. **Backend API (`Python 3.11+`, FastAPI, Pydantic v2, `httpx`):** Mounts [`routers/tutor_profiles.py`](../../../src/backend/routers/tutor_profiles.py) (19 endpoints under `/api/tutors/*`, CORS-safe `GET`/`POST`/`PATCH`) in [`main.py`](../../../src/backend/main.py). Enforces JWT/role guards, upload rate limits & magic-byte/SHA-256 checks, PostgREST search pushdown, and UTC+7 schedule projection. Forwards caller `Bearer` JWT + `SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_ANON_KEY` over `HTTPS` to Supabase (zero `service_role` in Tutor flows).
3. **Database, Auth & Storage (`Supabase PostgreSQL 15+`, PostgREST, GoTrue, Storage):** Persists Tutor RLS tables, exposes PII-filtered security-barrier views (`public_tutors`, `public_tutor_identities`, `tutor_schedule_overview`), executes `SECURITY DEFINER` Admin RPCs and `SECURITY INVOKER` workflow RPCs, and stores private proofs in `tutor-credentials` (`public = false`).

---

## 2. Frontend Container — Tutor Component Diagram (C4 Level 3)

**Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

```mermaid
flowchart TB
    subgraph Actors["External Actors"]
        GUEST["Guest (Unauthenticated) / Learner"]
        APPLICANT["Tutor Applicant<br/>(Signed-in User)"]
        TUTOR["Verified Tutor<br/>(Tutor Mode)"]
        ADMIN["Administrator<br/>(is_admin = true)"]
    end

    subgraph FE["Frontend Container - Next.js App Router (src/frontend/src)"]
        subgraph Routes["App Router Pages"]
            RT_PUB["Public Pages<br/>/tutors, /tutors/[id]"]
            RT_ONB["Onboarding & Status Pages<br/>/tutors/register, /verification-status"]
            RT_PROF["Verified Tutor Pages<br/>/tutor/profile, /tutors/schedule"]
            RT_ADMIN["Admin Portal Page<br/>/admin?view=verification"]
        end

        subgraph Views["Tutor Feature Components (src/components/tutors)"]
            COMP_DIR["PublicDiscovery<br/>PublicTutorDirectory, PublicTutorDetail"]
            COMP_REG["Onboarding & Status<br/>TutorRegistrationWizard, VerificationStatusView"]
            COMP_PROF["Profile & Schedule<br/>TutorProfileWorkspace, TutorScheduleCalendar"]
            COMP_CRED["Evidence & UX Helpers<br/>CredentialUploader, CredentialPreviewDialog,<br/>Policy / Unsaved / Uncertain Dialogs"]
            COMP_ADM["Admin Review<br/>AdminVerificationPortal"]
        end

        subgraph ClientLib["Client State, Validation & Shell"]
            LIB_TUTOR["lib/tutors/*<br/>api.ts, types.ts, recovery.ts,<br/>requestRace.ts, scheduleOverlap.ts"]
            AUTH_SHELL["Auth & Navigation Shell<br/>middleware.ts, AuthContext, PrivateArea, Header"]
        end
    end

    BE["Backend API Container<br/>FastAPI (/api/tutors/*)"]

    GUEST --> RT_PUB
    APPLICANT --> RT_ONB
    TUTOR --> RT_PROF
    ADMIN --> RT_ADMIN

    RT_PUB --> COMP_DIR
    RT_ONB --> COMP_REG
    RT_PROF --> COMP_PROF
    RT_ADMIN --> COMP_ADM

    COMP_REG & COMP_PROF & COMP_ADM --> COMP_CRED
    COMP_DIR & COMP_REG & COMP_PROF & COMP_CRED & COMP_ADM --> LIB_TUTOR
    RT_ONB & RT_PROF & RT_ADMIN --> AUTH_SHELL
    LIB_TUTOR --> AUTH_SHELL
    LIB_TUTOR -->|"HTTPS JSON / Multipart<br/>(Bearer JWT, no-store)"| BE
```

| Component Group | Responsibility & Key Interactions | Source |
| :--- | :--- | :--- |
| Public routes & discovery (`PublicTutorDirectory`, `PublicTutorDetail`) | Serve `/tutors` and `/tutors/[id]`; filter verified tutors (`q`, `subject`, `gender`, `teaching_format`, `limit=20`) with `createLatestRequestController` (`AbortController`) to prevent stale race conditions; render approved fields without PII or rates. | [`tutors/page.tsx`](../../../src/frontend/src/app/tutors/page.tsx), [`tutors/[id]/page.tsx`](../../../src/frontend/src/app/tutors/[id]/page.tsx), [`PublicTutorDirectory.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDirectory.tsx), [`PublicTutorDetail.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDetail.tsx) |
| Onboarding & status (`TutorRegistrationWizard`, `VerificationStatusView`) | 5-step registration & rejected-application resubmission (`UC-07`, `UC-07.1`) with Zod `step1Schema`–`step3Schema` & `validateStep4Credentials`; displays `pending`/`approved`/`rejected` decisions and evidence receipts (`UC-08`). | [`tutors/register/page.tsx`](../../../src/frontend/src/app/tutors/register/page.tsx), [`verification-status/page.tsx`](../../../src/frontend/src/app/verification-status/page.tsx), [`TutorRegistrationWizard.tsx`](../../../src/frontend/src/components/tutors/TutorRegistrationWizard.tsx), [`VerificationStatusView.tsx`](../../../src/frontend/src/components/tutors/VerificationStatusView.tsx) |
| Verified profile & schedule (`TutorProfileWorkspace`, `TutorScheduleCalendar`) | Two-tier edit (`UC-10`: immediate `teaching_formats`/`teaching_areas`/`is_public` vs reviewed academic revision + supplemental proof) with `/tutor/ai-cv` CTA; UTC+7 weekly grid (`UC-11`), `monitoring`/`ended` filter, overlap warnings, `buildWeekOverlays`, and `"Báo cáo lịch dạy"` modal linking to `/bookings/[engagementId]/schedule-report`. | [`tutor/profile/page.tsx`](../../../src/frontend/src/app/tutor/profile/page.tsx), [`tutors/schedule/page.tsx`](../../../src/frontend/src/app/tutors/schedule/page.tsx), [`TutorProfileWorkspace.tsx`](../../../src/frontend/src/components/tutors/TutorProfileWorkspace.tsx), [`TutorScheduleCalendar.tsx`](../../../src/frontend/src/components/tutors/TutorScheduleCalendar.tsx) |
| Admin verification (`AdminVerificationPortal`) | Mounted at `/admin?view=verification` (`UC-09`, `UC-09.1`); lists `initial` and `revision` queues, previews private credentials, and submits idempotent approve/reject actions with `review_version`. | [`admin/page.tsx`](../../../src/frontend/src/app/admin/page.tsx), [`AdminVerificationPortal.tsx`](../../../src/frontend/src/components/tutors/AdminVerificationPortal.tsx) |
| Evidence & UX primitives | Multi-file upload/deactivate (`10 MB`, `PDF`/`PNG`/`JPEG`), 120s signed-URL preview, policy modal, `StatusBadge`/`TutorSkeleton`, network-timeout reconciliation banner, unsaved-change guard, and `prefers-reduced-motion` CSS. | [`CredentialUploader.tsx`](../../../src/frontend/src/components/tutors/CredentialUploader.tsx), [`CredentialPreviewDialog.tsx`](../../../src/frontend/src/components/tutors/CredentialPreviewDialog.tsx), [`TutorPolicyDialog.tsx`](../../../src/frontend/src/components/tutors/TutorPolicyDialog.tsx), [`StatusBadge.tsx`](../../../src/frontend/src/components/tutors/StatusBadge.tsx), [`UncertainOutcomeBanner.tsx`](../../../src/frontend/src/components/tutors/UncertainOutcomeBanner.tsx), [`UnsavedChangesDialog.tsx`](../../../src/frontend/src/components/tutors/UnsavedChangesDialog.tsx), [`tutor-motion.css`](../../../src/frontend/src/components/tutors/tutor-motion.css) |
| Tutor client library | Typed `fetch` client (`TutorApiError`, `isUncertain`, `502`/`503`/`504` read retry), Zod/DTO types, `sessionStorage` operation recovery, request race controller, and schedule overlap helper. | [`api.ts`](../../../src/frontend/src/lib/tutors/api.ts), [`types.ts`](../../../src/frontend/src/lib/tutors/types.ts), [`recovery.ts`](../../../src/frontend/src/lib/tutors/recovery.ts), [`requestRace.ts`](../../../src/frontend/src/lib/tutors/requestRace.ts), [`scheduleOverlap.ts`](../../../src/frontend/src/lib/tutors/scheduleOverlap.ts) |
| Shared auth & navigation shell | SSR `/admin` guard (`middleware.ts`), session/role gating (`PrivateArea`, `AuthContext`), and role-aware header links. | [`middleware.ts`](../../../src/frontend/src/middleware.ts), [`PrivateArea.tsx`](../../../src/frontend/src/components/auth/PrivateArea.tsx), [`AuthContext.tsx`](../../../src/frontend/src/context/AuthContext.tsx), [`Header.tsx`](../../../src/frontend/src/components/navigation/Header.tsx), [`navigation.ts`](../../../src/frontend/src/components/navigation/navigation.ts) |

---

## 3. Backend Container — Tutor Component Diagram (C4 Level 3)

**Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

```mermaid
flowchart TB
    FE["Frontend Container<br/>Next.js (/api/tutors/*)"]

    subgraph BE["Backend Container - FastAPI (src/backend)"]
        MAIN["main.py<br/>(CORS & httpx.AsyncClient)"]
        AUTH_DEP["Auth & Role Guards<br/>dependencies/auth.py +<br/>require_verified_tutor / tutor_mode / admin"]
        ROUTER["routers/tutor_profiles.py<br/>(19 REST Endpoints under /api/tutors)"]
        SCHEMA["schemas/tutor_profiles.py<br/>(Pydantic v2 DTOs & api_error)"]

        subgraph Services["Tutor Services (src/backend/services)"]
            SVC_PROF["tutor_profiles.py<br/>(Discovery, Onboarding, Reconcile,<br/>Two-Tier Save, Admin RPCs)"]
            SVC_CRED["tutor_credentials.py<br/>(Rate Limit, Magic-Byte/SHA-256,<br/>Storage Verify & 120s Signed URL)"]
            SVC_SCH["tutor_schedule.py<br/>(UTC+7 Projection, 30-Day Window,<br/>Splitting, Overlap & Reportable List)"]
        end
    end

    subgraph Supa["Supabase Container"]
        GOTRUE["GoTrue Auth (/auth/v1/user)"]
        PG_REST["PostgREST Views & Tables (/rest/v1/*)"]
        PG_RPC["PostgreSQL RPCs (/rest/v1/rpc/*)"]
        STORAGE["Private Storage (tutor-credentials)"]
    end

    FE -->|"HTTPS Bearer JWT / JSON & Multipart"| MAIN
    MAIN --> ROUTER
    ROUTER --> AUTH_DEP & SCHEMA
    ROUTER --> SVC_PROF & SVC_CRED & SVC_SCH
    SVC_PROF -->|"Verify staged objects"| SVC_CRED
    SVC_SCH -->|"require_tutor_mode"| SVC_PROF

    AUTH_DEP --> GOTRUE & PG_REST
    SVC_PROF --> PG_REST & PG_RPC
    SVC_CRED --> PG_REST & STORAGE
    SVC_SCH --> PG_REST
```

| Module / API Group | Responsibilities & Endpoints | Guards & Targets | Source |
| :--- | :--- | :--- | :--- |
| Entrypoint, auth & schemas | Configures `FRONTEND_ORIGIN` CORS & shared `httpx.AsyncClient` (`main.py`); verifies GoTrue JWT + `email_confirmed_at` + `profiles` flags (`get_auth_context`); validates payloads & Vietnamese `api_error` (`10 MB`, max `15` files). | `Authenticated` dependency; Pydantic v2 | [`main.py`](../../../src/backend/main.py), [`dependencies/auth.py`](../../../src/backend/dependencies/auth.py), [`schemas/tutor_profiles.py`](../../../src/backend/schemas/tutor_profiles.py) |
| Public discovery APIs (2) | `GET /api/tutors` (paginated filter pushdown) and `GET /api/tutors/{profile_id}` (registered last to avoid route shadowing). | Public (`public, max-age=30`) -> `public.public_tutors` | [`routers/tutor_profiles.py`](../../../src/backend/routers/tutor_profiles.py), [`services/tutor_profiles.py`](../../../src/backend/services/tutor_profiles.py) |
| Private credential APIs (3) | `POST /credentials/upload`, `POST /credentials/{id}/signed-url`, `PATCH /credentials/{id}/deactivate`; enforces `20/300s` rate limit, magic-byte sniffing, SHA-256, and 120s signed URLs. | Authenticated / Owner or Admin (`private, no-store`) -> `tutor_credentials` + Storage | [`services/tutor_credentials.py`](../../../src/backend/services/tutor_credentials.py) |
| Onboarding & status APIs (3) | `POST /applications`, `GET /verification-status`, `GET /operations/{operation_id}` for idempotent submission and network-uncertainty reconciliation. | Authenticated non-verified / Owner -> `rpc/submit_tutor_application`, tables | [`services/tutor_profiles.py`](../../../src/backend/services/tutor_profiles.py) |
| Verified profile & revision APIs (3) | `GET /me/profile`, `POST /me/profile/save` (immediate + reviewed changes), `POST /me/revisions/current/credentials` (supplemental proof). | `require_verified_tutor` / `require_tutor_mode` -> `rpc/save_tutor_profile_changes`, `rpc/supplement_tutor_revision_credentials` | [`services/tutor_profiles.py`](../../../src/backend/services/tutor_profiles.py) |
| Read-only schedule API (1) | `GET /me/schedule` projects `Asia/Ho_Chi_Minh` lessons, 30-day `monitoring`/`ended` status, `split_availability_against_lessons`, overlap warnings, and `reportable_classes`. | `require_tutor_mode` -> `public.tutor_schedule_overview` | [`services/tutor_schedule.py`](../../../src/backend/services/tutor_schedule.py) |
| Admin verification APIs (7) | `GET /admin/queue`, `GET /admin/applications/{id}`, `GET /admin/revisions/{id}`, and `POST .../approve`, `.../reject` for initial applications & profile revisions. | `require_admin` -> `rpc/approve_tutor_*`, `rpc/reject_tutor_*` | [`services/tutor_profiles.py`](../../../src/backend/services/tutor_profiles.py) |

---

## 4. Search-Related Data Flow & Public Projection

**Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

Public tutor search on `origin/main` flows through three stages:

1. **Moderation & Publication Write Path:** Applications submitted via [`TutorRegistrationWizard.tsx`](../../../src/frontend/src/components/tutors/TutorRegistrationWizard.tsx) (`UC-07`) and reviewed profile edits from [`TutorProfileWorkspace.tsx`](../../../src/frontend/src/components/tutors/TutorProfileWorkspace.tsx) (`UC-10`) require Admin approval in [`AdminVerificationPortal.tsx`](../../../src/frontend/src/components/tutors/AdminVerificationPortal.tsx) (`UC-09`/`UC-09.1`) before updating `approved_*` columns and syncing `approved_gender` on `tutor_profiles`. Immediate-save fields (`teaching_formats`, `teaching_areas`, `is_public`) apply at once; account suspension hides the profile via `sync_tutor_suspension_to_profile`.
2. **Security-Barrier Projection (`public.public_tutors`):** Joins `tutor_profiles` (`is_public = true AND verification_status = 'verified'`) with `public_tutor_identities` (`display_name`, `avatar_url`), exposing **21 public columns** while stripping `hourly_rate_vnd` (deprecated in `20261130100000`), private PII (`declared_full_name`, phone, email), and `tutor_credentials`.
3. **Active Query & Downstream Consumers:** [`PublicTutorDirectory.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDirectory.tsx) (`/tutors`) calls [`listPublicTutors()`](../../../src/frontend/src/lib/tutors/api.ts) -> `GET /api/tutors` -> [`services/tutor_profiles.py`](../../../src/backend/services/tutor_profiles.py) -> PostgREST `/rest/v1/public_tutors` (`Prefer: count=exact`, `Cache-Control: public, max-age=30`), and [`PublicTutorDetail.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDetail.tsx) (`/tutors/[id]`) resolves `GET /api/tutors/{profile_id}`. Downstream search consumers on unmerged branches (`C2` Tuition `UC-12`/`UC-14` and `UC-24` AI Search Assistant on `feat/ai-tutor-search-assistant`) also target `public.public_tutors` as their shared read contract.

| Search Parameter / Field | Frontend `/tutors` UI | Backend Query & PostgREST Filter (`services/tutor_profiles.py`) | `public.public_tutors` Target |
| :--- | :--- | :--- | :--- |
| Keyword (`q`) | Search input | Strips `* % _ , ( )` -> `or=(display_name.ilike.*q*,approved_institution.ilike.*q*,approved_bio.ilike.*q*)` | `display_name`, `approved_institution`, `approved_bio` |
| Subject & teaching format | Subject & format dropdowns | `approved_subjects=cs.{"<subject>"}`; `teaching_formats=cs.{<format>}` | `approved_subjects`, `teaching_formats` |
| Gender (`gender`) | Gender dropdown | `approved_gender=eq.<gender>` (`male`, `female`, `other`) | `approved_gender` (added in `20261129100000`) |
| Grade level & area | API-ready (no UI dropdown on `/tutors`) | `approved_grade_levels=cs.{<grade_level>}`; `teaching_areas=cs.{"<area>"}` | `approved_grade_levels`, `teaching_areas` |
| Sort & pagination | Page size `20` | `order=verified_at.desc.nullslast`, `limit` (`1..50`), `offset`, `Content-Range` total | `verified_at`, `updated_at` |
| Removed / private fields | Not rendered | No rate filter (`min_rate`/`max_rate` absent); credentials require Owner/Admin JWT + 120s URL | `hourly_rate_vnd` dropped (`20261130100000`); PII & proofs omitted |

---

## 5. Database, Storage & Cross-Domain Boundaries

**Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

| Database / Storage Object | Baseline Migration(s) | Purpose & Access Control |
| :--- | :--- | :--- |
| `tutor_applications`, `tutor_profiles`, `tutor_profile_revisions`, `tutor_credentials` | [`20261126090000`](../../../src/supabase/migrations/20261126090000_create_tutor_foundation.sql), [`20261128090000`](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql), [`20261129100000`](../../../src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql), [`20261130100000`](../../../src/supabase/migrations/20261130100000_deprecate_tutor_desired_hourly_rate.sql) | Core Tutor RLS tables, `review_version` bump trigger, and `trg_tutor_credentials_verify_storage_object` guard. |
| `public.public_tutors`, `public.public_tutor_identities` | [`20261116090000`](../../../src/supabase/migrations/20261116090000_create_account_profiles.sql), [`20261130100000`](../../../src/supabase/migrations/20261130100000_deprecate_tutor_desired_hourly_rate.sql) | Security-barrier public discovery views (`SELECT` for `anon`, `authenticated`). |
| `public.tutor_schedule_overview` | [`20261126092000`](../../../src/supabase/migrations/20261126092000_create_insurance_and_notifications_foundation.sql), [`20261128090000`](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql) | Security-barrier schedule view joining engagements, tuition requests, submitted schedule reports, and learner availability slots. |
| `storage.buckets('tutor-credentials')` | [`20261126090000`](../../../src/supabase/migrations/20261126090000_create_tutor_foundation.sql), [`20261129100000`](../../../src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql) | Private bucket (`public = false`, 10 MB); owner can delete unreferenced staged objects (`is_tutor_credential_path_referenced`). |
| `approve_tutor_*` / `reject_tutor_*` RPCs | [`20261126090000`](../../../src/supabase/migrations/20261126090000_create_tutor_foundation.sql), [`20261128090000`](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql) | `SECURITY DEFINER` Admin RPCs checking `is_admin`, `review_version`, `decision_operation_id`, and gender sync triggers. |
| `submit_tutor_application`, `save_tutor_profile_changes`, `supplement_tutor_revision_credentials` | [`20261129100000`](../../../src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql), [`20261130100000`](../../../src/supabase/migrations/20261130100000_deprecate_tutor_desired_hourly_rate.sql) | `SECURITY INVOKER` atomic workflow RPCs preserving pending revisions and omitting deprecated `proposed_hourly_rate_vnd`. |

- **Authentication (`001-authentication`):** `dependencies/auth.py`, `AuthContext`, `PrivateArea`, and `middleware.ts` supply verified `profiles` flags (`is_tutor`, `active_role`, `is_admin`).
- **Managing & Insurance (`C4`):** `tutor_schedule_overview` reads `class_engagements`, `schedule_reports`, and `availability_slots`; `TutorScheduleCalendar` links `reportable_classes` into `/bookings/[engagementId]/schedule-report`; `/admin` splits `?view=verification` (Tutor) vs `?view=disputes|transactions` (Insurance). `tutor_payout_accounts` belongs to the Insurance/Refund boundary.
- **Tuition & Search (`C2`):** Shares `public.public_tutors` and `public.public_tutor_identities` read contracts.
- **Adjacent AI Tutor CV (`AI-02` / `X4`, merged PR #81):** `TutorProfileWorkspace` links to [`tutor/ai-cv/page.tsx`](../../../src/frontend/src/app/tutor/ai-cv/page.tsx), backed by [`routers/tutor_cv.py`](../../../src/backend/routers/tutor_cv.py), [`services/tutor_cv.py`](../../../src/backend/services/tutor_cv.py), [`services/gemini_cv.py`](../../../src/backend/services/gemini_cv.py), and [`20261201090000_limit_tutor_cv_generations.sql`](../../../src/supabase/migrations/20261201090000_limit_tutor_cv_generations.sql) (`reserve_tutor_cv_generation` 3-attempt quota); excluded from core `UC-07`–`UC-11`.

---

## 6. Verification Artifacts & PA4 Sync Notes

**Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

> **Verification Note:** This document reflects static source verification against `origin/main` (`8450414`); no runtime test suite was re-run specifically for this documentation update.

- **Automated tests on `origin/main`:** Backend [`test_tutor_profiles.py`](../../../src/backend/tests/test_tutor_profiles.py) & [`test_tutor_schedule.py`](../../../src/backend/tests/test_tutor_schedule.py); Frontend [`validation.test.mts`](../../../src/frontend/src/lib/tutors/__tests__/validation.test.mts), [`requestRace.test.mts`](../../../src/frontend/src/lib/tutors/__tests__/requestRace.test.mts), & [`scheduleOverlap.test.mts`](../../../src/frontend/src/lib/tutors/__tests__/scheduleOverlap.test.mts); Database/RLS [`rls_x2_audit.test.mjs`](../../../src/supabase/tests/rls_x2_audit.test.mjs) & [`tutor_credential_storage_guard.test.mjs`](../../../src/supabase/tests/tutor_credential_storage_guard.test.mjs) (adjacent AI CV: [`test_tutor_cv.py`](../../../src/backend/tests/test_tutor_cv.py), [`test_gemini_cv.py`](../../../src/backend/tests/test_gemini_cv.py), [`cv_generation_quota.test.mjs`](../../../src/supabase/tests/cv_generation_quota.test.mjs)).
- **Sync Notes:** (1) When unmerged `C2` Tuition (`routers/tutors.py`) and `UC-24` AI Search Assistant (`feat/ai-tutor-search-assistant`) merge to `main`, unify `/tutors` and `GET /api/tutors` on `public.public_tutors` without route collision; (2) [`navigation.ts`](../../../src/frontend/src/components/navigation/navigation.ts) links `"Tìm gia sư"` to `/?view=tutors#market` while active Tutor discovery on `origin/main` lives at `/tutors` and `/tutors/[id]`; (3) Ensure hosted Supabase staging applies `20261129100000`, `20261130100000`, and `20261201090000` (see [`d1_deployment_diagram.md`](d1_deployment_diagram.md) & [`src/supabase/migrations/README.md`](../../../src/supabase/migrations/README.md)).
- **References:** [`x1_shared_database_schema.md`](x1_shared_database_schema.md), [`x2_rls_access_control_audit.md`](x2_rls_access_control_audit.md), [`b1_frontend_tech_stack.md`](b1_frontend_tech_stack.md), [`b3_cloud_and_third_party_services.md`](b3_cloud_and_third_party_services.md), [`c4_insurance_component_map.md`](c4_insurance_component_map.md), [`tutor-profile-academic-verification-and-schedule-specifications.md`](../tutor-profile-academic-verification-and-schedule-specifications.md), [`plan.md`](../../../src/specs/002-tutor-profiles/plan.md), [`data-model.md`](../../../src/specs/002-tutor-profiles/data-model.md), [`tutor-api.yaml`](../../../src/specs/002-tutor-profiles/contracts/tutor-api.yaml).
