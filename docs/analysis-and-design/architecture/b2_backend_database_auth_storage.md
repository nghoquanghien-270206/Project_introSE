# B2 - Backend, Database, Authentication and Storage Inventory

**Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Assigned per section below | **Editor:** Nguyễn Trần Trọng Nhân

**Task:** B2 - Backend, Database, Auth, and Storage Inventory, PA4 Part B: System Context Architecture

**Inventory date:** 02/12/2026

**Scope & Exclusions:** Actual FastAPI backend runtime and components, PostgreSQL/Supabase schema and 12-migration chain, authentication and authorization (Frontend SSR/Client, Backend RBAC, Database X2 RLS), Supabase Storage buckets and access paths, and code-wired inter-component connections. The Tutor Search / AI Tutor Search Assistant module (UC-24) is not yet integrated into this inventory scope; within the Tutor domain, only **Tutor Onboarding, Profile, Verification, Schedule, and AI CV** components are documented here.

---

## 1. Evidence Levels and Scope

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

This inventory records components implemented in the repository source code. Companion architecture documents in this folder should be read alongside B2:

- [B1 - Frontend Technology Stack Inventory](b1_frontend_tech_stack.md)
- [B3 - Cloud and Third-Party Services Inventory](b3_cloud_and_third_party_services.md)
- [X1 - Shared Database Schema](x1_shared_database_schema.md)
- [X2 - RLS and Access Control Audit Report](x2_rls_access_control_audit.md)
- [C4 - Managing & Insurance Component Map](c4_insurance_component_map.md)

| Evidence level | Meaning in this inventory |
| :--- | :--- |
| **Active in Code** | Implemented and wired in source under `src/backend/`, `src/frontend/`, and `src/supabase/`. |
| **Provisioned in Local Migrations** | Defined in SQL migrations (`src/supabase/migrations/`) and exercised by local PGlite verification suites (`src/supabase/tests/`). |
| **Configurable External Integration (Default Sandbox / Disabled)** | Implemented behind provider flags in backend services (`PAYMENT_PROVIDER_MODE=sandbox`, `EMAIL_PROVIDER=disabled`), requiring live credentials in deployment environments. |
| **Not Verified on Remote / Staging** | Live cloud state (whether migrations #9–#12 are applied on shared remote Supabase or live staging URLs are running) is not established by inspecting the repository alone. |

> **Scope Exclusion Note:** Public Tutor Search / AI Tutor Search Assistant components are not yet integrated into this inventory. Within the Tutor module, this document covers **Tutor Onboarding, Profile, Verification, Schedule, and AI CV** components only.

---

## 2. Backend Runtime & Component Inventory (`src/backend/`)

### 2.1. Runtime Dependencies

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

The backend is a Python **FastAPI** application. Dependencies declared in [requirements.txt](../../../src/backend/requirements.txt) are listed below:

| Package / Constraint | Purpose in `src/backend/` |
| :--- | :--- |
| `fastapi>=0.115,<1` | HTTP API framework, routing (`APIRouter`), Pydantic validation, dependency injection (`Depends`), and `CORSMiddleware`. |
| `httpx>=0.28,<1` | Shared async HTTP client (`app.state.supabase`) for Supabase Auth, PostgREST, RPC, and Storage REST calls, plus external calls to Gemini REST API, SePay API, and Resend API. |
| `python-dotenv>=1,<2` | Loads local `.env` configuration during startup in [main.py](../../../src/backend/main.py). |
| `python-multipart>=0.0.12,<1` | Multipart form-data parsing for credential file uploads in [tutor_profiles.py](../../../src/backend/routers/tutor_profiles.py). |
| `uvicorn>=0.34,<1` | ASGI application server. |
| `tzdata>=2024.1; sys_platform == "win32"` | IANA timezone data on Windows (supports `ZoneInfo("Asia/Ho_Chi_Minh")` in schedule/money/deadline calculations). |

> **Implementation note:** The backend does **not** install official vendor Python SDKs (`supabase-py`, `google-genai`, or `resend`). Instead, it communicates with Supabase and external REST APIs directly over `httpx.AsyncClient` and standard-library `smtplib`.

### 2.2. Entrypoint, Lifecycle, and CORS (`src/backend/main.py`)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

- **Application instance:** `app = FastAPI(title="Tutor Bridge API", lifespan=lifespan)` in [main.py](../../../src/backend/main.py).
- **Startup lifecycle (`lifespan`):** Reads `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (falling back to `SUPABASE_ANON_KEY`), raises `RuntimeError` if missing, and initializes a shared `httpx.AsyncClient(base_url=url, headers={"apikey": key}, timeout=10)` stored at `app.state.supabase`.
- **CORS hardening (`parse_allowed_origins`):** Reads comma-separated `FRONTEND_ORIGIN` (defaulting to `["http://localhost:3000", "http://127.0.0.1:3000"]`), deduplicates entries, and fails fast with `ValueError` on wildcard `*`, embedded userinfo, paths, queries, fragments, or non-`http`/`https` schemes. Configured middleware allows `allow_credentials=True`, `allow_methods=["GET", "PATCH", "POST", "OPTIONS"]`, and `allow_headers=["Authorization", "Content-Type"]`.
- **Registered routers (`9` routers):** `auth_router`, `tutor_profiles_router`, `bookings_router`, `transactions_router`, `payments_router`, `support_router`, `admin_disputes_router`, `internal_jobs_router`, and `tutor_cv_router`.

### 2.3. Backend Modules & Endpoint Map

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewers:** Assigned per table row | **Editor:** Nguyễn Trần Trọng Nhân

| Domain | Router & Prefix | Endpoints | Services (`services/`) & Schemas (`schemas/`) | Reviewer |
| :--- | :--- | :--- | :--- | :--- |
| **Auth & Account** | [routers/auth.py](../../../src/backend/routers/auth.py) *(no router prefix)* | `GET /api/auth/me`, `PATCH /api/account/role`, `PATCH /api/account/profile` | [dependencies/auth.py](../../../src/backend/dependencies/auth.py), [schemas/auth.py](../../../src/backend/schemas/auth.py), [auth.py](../../../src/backend/auth.py) *(compatibility shim)* | Nguyễn Hồ Quang Hiển |
| **Tutor Onboarding, Verification, Profile & Schedule** | [routers/tutor_profiles.py](../../../src/backend/routers/tutor_profiles.py) (`/api/tutors`) | **Onboarding & credentials:** `POST /credentials/upload`, `POST /credentials/{credential_id}/signed-url`, `PATCH /credentials/{credential_id}/deactivate`, `POST /applications`, `GET /verification-status`, `GET /operations/{operation_id}`<br>**Tutor profile & schedule:** `GET /me/profile`, `POST /me/profile/save`, `POST /me/revisions/current/credentials`, `GET /me/schedule`<br>**Admin review queue:** `GET /admin/queue`, `GET /admin/applications/{application_id}`, `POST /admin/applications/{application_id}/approve`, `POST /admin/applications/{application_id}/reject`, `GET /admin/revisions/{revision_id}`, `POST /admin/revisions/{revision_id}/approve`, `POST /admin/revisions/{revision_id}/reject`<br>*(Also contains `GET /api/tutors` and `GET /api/tutors/{profile_id}` profile reads; Tutor Search components are excluded per scope.)* | [services/tutor_profiles.py](../../../src/backend/services/tutor_profiles.py), [services/tutor_credentials.py](../../../src/backend/services/tutor_credentials.py), [services/tutor_schedule.py](../../../src/backend/services/tutor_schedule.py), [schemas/tutor_profiles.py](../../../src/backend/schemas/tutor_profiles.py) | Nguyễn Hồ Quang Hiển *(Supabase RPC/Storage)*, Nguyễn Thúy Hiền *(schedule/engagement integration)* |
| **Tutor AI CV** | [routers/tutor_cv.py](../../../src/backend/routers/tutor_cv.py) (`/api/ai`) | `POST /tutor-cv/generate`, `GET /tutor-cv/quota` | [services/tutor_cv.py](../../../src/backend/services/tutor_cv.py), [services/gemini_cv.py](../../../src/backend/services/gemini_cv.py), [schemas/tutor_cv.py](../../../src/backend/schemas/tutor_cv.py) | Nguyễn Hồ Quang Hiển |
| **Class Overview, Schedule Reports & Reopen** *(retained `/api/bookings` route)* | [routers/bookings.py](../../../src/backend/routers/bookings.py) (`/api/bookings`) | `GET /overview` *(class engagement list)*, `GET /engagements/{engagement_id}/schedule-report` & `POST /engagements/{engagement_id}/schedule-report` *(post-first-lesson/agreed schedule reporting)*, `POST /engagements/{engagement_id}/reopen` *(reopen tutor recruitment)*. `/api/bookings` is a retained route name and does **not** implement the removed in-app trial booking flow. | [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/notifications.py](../../../src/backend/services/notifications.py), [schemas/insurance.py](../../../src/backend/schemas/insurance.py) | Nguyễn Thúy Hiền |
| **Transactions & 30-Day Insurance** | [routers/transactions.py](../../../src/backend/routers/transactions.py) (`/api/transactions`) | `GET ""`, `POST /from-application/{application_id}`, `GET /{engagement_id}`, `GET /{engagement_id}/plans`, `POST /{engagement_id}/plans`, `POST /{engagement_id}/continue`, `GET /{engagement_id}/insurance`, `POST /{engagement_id}/insurance/estimate`, `POST /{engagement_id}/insurance/claim` | [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/money.py](../../../src/backend/services/money.py), [schemas/insurance.py](../../../src/backend/schemas/insurance.py) | Nguyễn Thúy Hiền |
| **Payments & Webhooks** | [routers/payments.py](../../../src/backend/routers/payments.py) *(no router prefix)* | `POST /api/payments/{engagement_id}/sessions`, `GET /api/payments/sessions/{session_id}/status`, `POST /api/webhooks/payments/{provider}` | [services/payment_provider.py](../../../src/backend/services/payment_provider.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/notifications.py](../../../src/backend/services/notifications.py), [services/money.py](../../../src/backend/services/money.py) | Nguyễn Thúy Hiền |
| **Support Tickets & Evidence** | [routers/support.py](../../../src/backend/routers/support.py) (`/api/support`) | `POST /tickets`, `GET /tickets/lookup`, `GET /tickets/{ticket_id}`, `POST /tickets/{ticket_id}/supplement` | [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/notifications.py](../../../src/backend/services/notifications.py), [schemas/insurance.py](../../../src/backend/schemas/insurance.py) | Nguyễn Thúy Hiền |
| **Admin Arbitration & Settlements** | [routers/admin_disputes.py](../../../src/backend/routers/admin_disputes.py) (`/api/admin`) | `GET /transactions`, `GET /disputes`, `GET /disputes/{ticket_id}`, `POST /disputes/{ticket_id}/decisions`, `GET /deposit-refunds/{deposit_refund_id}`, `POST /deposit-refunds/{deposit_refund_id}/review`, `GET /payment-exceptions/{ledger_id}`, `POST /payment-exceptions/{ledger_id}/resolve`, `POST /payouts/{payout_kind}/{payout_id}/complete` | [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/notifications.py](../../../src/backend/services/notifications.py), [schemas/insurance.py](../../../src/backend/schemas/insurance.py) | Nguyễn Thúy Hiền |
| **Internal Scheduled Workers** | [routers/internal_jobs.py](../../../src/backend/routers/internal_jobs.py) (`/api/internal/jobs`) | `POST /deadline-sweep`, `POST /notifications-dispatch` | [services/deadline_sweep.py](../../../src/backend/services/deadline_sweep.py), [services/notifications.py](../../../src/backend/services/notifications.py), [services/payment_provider.py](../../../src/backend/services/payment_provider.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py) | Nguyễn Thúy Hiền |

*Note:* The Tuition Requests module (`003-tuition-requests`) currently has no dedicated FastAPI router; its DB schema and RPC integration contracts in Section 3 are reviewed by **Ức Nguyễn Anh Võ**.

### 2.4. Backend Environment Variables (`src/backend/.env.example`)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewers:** Nguyễn Hồ Quang Hiển (Supabase, App & Gemini), Nguyễn Thúy Hiền (Payment, Email & Cron) | **Editor:** Nguyễn Trần Trọng Nhân

Only variable names and roles are recorded here (no secret values):

| Group | Environment Variable Names | Purpose |
| :--- | :--- | :--- |
| **Supabase** | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase project base URL, public/anon API key for `app.state.supabase`, and strictly isolated `service_role` key (`privileged_supabase.py`). |
| **App & Workers** | `FRONTEND_ORIGIN`, `APP_ENV`, `CRON_SECRET` | Allowed CORS origins, runtime environment (`development` / `test` / `staging` / `production`), and `X-Cron-Secret` authentication for `/api/internal/jobs/*`. |
| **Payment & VietQR** | `PAYMENT_PROVIDER_MODE`, `PAYMENT_WEBHOOK_SECRET`, `SEPAY_API_BASE_URL`, `SEPAY_API_TOKEN`, `VIETQR_API_BASE_URL`, `VIETQR_BANK_BIN`, `VIETQR_ACCOUNT_NO`, `VIETQR_ACCOUNT_NAME` | Switches between `sandbox`, `sepay`, and `vietqr` (`sandbox` blocked when `APP_ENV=production`), verifies inbound webhooks, builds VietQR image URLs for browser display, and reconciles bank transfers via SePay API. |
| **Transactional Email (X5)** | `EMAIL_PROVIDER`, `EMAIL_FROM`, `RESEND_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Controls X5 outbox delivery (`disabled` / `resend` / `smtp`) in [notifications.py](../../../src/backend/services/notifications.py). |
| **Gemini AI CV** | `GEMINI_API_KEY`, `GEMINI_MODEL` | Server-only credentials and model identifier (`gemini-3.6-flash` in `.env.example`) for Tutor CV excerpt curation in [gemini_cv.py](../../../src/backend/services/gemini_cv.py). |

---

## 3. Database Inventory (`src/supabase/`)

Database configuration is defined in [config.toml](../../../src/supabase/config.toml) (local `project_id = "src"`, PostgreSQL major version 17, API schemas `["public", "graphql_public"]`, `max_rows = 1000`).

### 3.1. Complete 12-File SQL Migration Chain

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

All migrations in `src/supabase/migrations/` execute in strictly ascending UTC timestamp order (see [X1](x1_shared_database_schema.md) and [X2](x2_rls_access_control_audit.md) for the ERD and full RLS role matrix):

| Order | Migration File | Domain / Milestone | Key Schema & Security Changes |
| :-: | :--- | :---: | :--- |
| **1** | [20261116090000_create_account_profiles.sql](../../../src/supabase/migrations/20261116090000_create_account_profiles.sql) | Auth (`X1`) | Creates `public.profiles`, `provision_account_profile()` trigger on `auth.users`, and `public.public_tutor_identities` view. |
| **2** | [20261123180000_fix_account_profiles_and_storage.sql](../../../src/supabase/migrations/20261123180000_fix_account_profiles_and_storage.sql) | Auth (`X1`) | Drops `is_parent` constraint, adds `avatar_url` to `public_tutor_identities`, adds OAuth metadata sync, and creates public `avatars` bucket. |
| **3** | [20261126050000_allow_avatar_delete_policy.sql](../../../src/supabase/migrations/20261126050000_allow_avatar_delete_policy.sql) | Auth | Adds owner-only `DELETE` RLS policy on `storage.objects` for `avatars` (`{auth.uid()}/%`). |
| **4** | [20261126090000_create_tutor_foundation.sql](../../../src/supabase/migrations/20261126090000_create_tutor_foundation.sql) | Tutor (`X1`) | Creates 6 Tutor tables, `public.public_tutors` view, `review_version` trigger, private `tutor-credentials` bucket, and Admin review RPCs. |
| **5** | [20261126091000_create_tuition_foundation.sql](../../../src/supabase/migrations/20261126091000_create_tuition_foundation.sql) | Tuition (`X1`) | Creates 5 Tuition tables, deferred schedule triggers, and 5 Tuition lifecycle RPCs. |
| **6** | [20261126092000_create_insurance_and_notifications_foundation.sql](../../../src/supabase/migrations/20261126092000_create_insurance_and_notifications_foundation.sql) | Insurance & X5 (`X1`) | Creates 11 Managing/Insurance tables + `email_notifications`, `tutor_schedule_overview` view, `get_released_engagement_contact()` RPC, and private `insurance-evidence` bucket. |
| **7** | [20261128090000_harden_x2_rls_policies.sql](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql) | Security (`X2`) | Hardens RLS, column `GRANT`s, pending-parent credential guards, Dual-Role `active_role` isolation, suspension sync, and `avatars` server-side 2 MB/MIME limits. |
| **8** | [20261129090000_increase_avatar_bucket_limit_10mb.sql](../../../src/supabase/migrations/20261129090000_increase_avatar_bucket_limit_10mb.sql) | Auth Storage | Raises `avatars` server-side `file_size_limit` from 2 MB to **10 MB** (`10485760` bytes), keeping `image/png` and `image/jpeg` MIME filtering. |
| **9** | [20261129100000_tutor_workflow_helpers_gender_and_guard.sql](../../../src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql) | Tutor Onboarding & Profile | Adds `approved_gender`, `verify_tutor_credential_storage_object()` `BEFORE INSERT` trigger, `is_tutor_credential_path_referenced()`, unreferenced-only Storage `DELETE`, and 3 `SECURITY INVOKER` ACID RPCs (`submit_tutor_application`, `save_tutor_profile_changes`, `supplement_tutor_revision_credentials`). |
| **10** | [20261129110000_extend_insurance_for_prestart_and_rpcs.sql](../../../src/supabase/migrations/20261129110000_extend_insurance_for_prestart_and_rpcs.sql) | Managing & Insurance | Adds `payment_exception_dispositions`, `guard_insurance_claim_pre_decision()` & `guard_payment_exception_disposition_integrity()` triggers, `is_insurance_storage_path_referenced()`, pause/reopen columns (`recruitment_paused_at`, `closed_by_assignment_id`), and atomic `SECURITY DEFINER` RPCs (`ensure_engagement_for_application`, `commit_engagement_plan`, `confirm_postpaid_continuation`, `submit_support_ticket`, `submit_insurance_claim`, `record_arbitration_decision`, `review_deposit_refund`, `resolve_payment_exception`, `complete_manual_disbursement`, `reopen_engagement_recruitment`). |
| **11** | [20261130100000_deprecate_tutor_desired_hourly_rate.sql](../../../src/supabase/migrations/20261130100000_deprecate_tutor_desired_hourly_rate.sql) | Tutor (`expand -> migrate -> contract`) | Drops `NOT NULL` on `tutor_applications.proposed_hourly_rate_vnd` and `tutor_profiles.hourly_rate_vnd`, removes `hourly_rate_vnd` from `public.public_tutors`, and updates `submit_tutor_application` and `save_tutor_profile_changes`. |
| **12** | [20261201090000_limit_tutor_cv_generations.sql](../../../src/supabase/migrations/20261201090000_limit_tutor_cv_generations.sql) | Tutor AI CV | Adds `reserve_tutor_cv_generation()` (`SECURITY DEFINER`, `pg_advisory_xact_lock`) enforcing at most 3 `three-templates-v1` attempts per verified tutor account across unused layouts (`charcoal-sidebar`, `blue-columns`, `burgundy-header`). |

### 3.2. Schema Summary (`25` Base Tables, `3` Security-Barrier Views, RPCs & Triggers)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewers:** Assigned per table row | **Editor:** Nguyễn Trần Trọng Nhân

| Domain | Base Tables (`25`) | Views (`3`) | Key RPCs & Triggers | Reviewer |
| :--- | :--- | :--- | :--- | :--- |
| **Auth (`1`)** | `profiles` | `public_tutor_identities` | `provision_account_profile()` trigger on `auth.users`; `is_current_user_admin()` helper. | Nguyễn Hồ Quang Hiển |
| **Tutor (`6`)** | `tutor_applications`, `tutor_profiles`, `tutor_profile_revisions`, `tutor_credentials`, `tutor_ai_cv_generations`, `tutor_payout_accounts` | `public_tutors` *(verified, `is_public = true`, includes `approved_gender`, excludes `hourly_rate_vnd` & PII)* | `SECURITY INVOKER`: `submit_tutor_application`, `save_tutor_profile_changes`, `supplement_tutor_revision_credentials`<br>`SECURITY DEFINER`: `approve_tutor_application`, `reject_tutor_application`, `approve_tutor_profile_revision`, `reject_tutor_profile_revision`, `review_tutor_payout_account`, `reserve_tutor_cv_generation`, `is_tutor_credential_path_referenced`<br>Trigger: `trg_tutor_credentials_verify_storage_object` | Nguyễn Hồ Quang Hiển |
| **Tuition (`5`)** | `tuition_requests`, `tuition_request_private_details`, `availability_slots`, `class_applications`, `tuition_request_events` | — | `publish_tuition_request`, `select_tuition_candidate`, `withdraw_tuition_application`, `close_tuition_request`, `reopen_tuition_recruitment`; `guard_tuition_application()`, `record_tuition_application_result()` triggers. | Ức Nguyễn Anh Võ |
| **Managing & Insurance (`12`)** | `class_engagements`, `schedule_reports`, `payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `support_tickets`, `ticket_evidence`, `insurance_claims`, `arbitration_decisions`, `payouts`, `payment_exception_dispositions` | `tutor_schedule_overview` *(UC-11 read-only view for verified tutors)* | `get_released_engagement_contact`, `ensure_engagement_for_application`, `commit_engagement_plan`, `confirm_postpaid_continuation`, `submit_support_ticket`, `submit_insurance_claim`, `record_arbitration_decision`, `review_deposit_refund`, `resolve_payment_exception`, `complete_manual_disbursement`, `reopen_engagement_recruitment`, `round_vnd_to_thousand`, `is_insurance_storage_path_referenced`; `trg_insurance_claims_pre_decision_guard`, `trg_payment_exception_disposition_integrity`. | Nguyễn Thúy Hiền |
| **Shared X5 Email (`1`)** | `email_notifications` | — | Deduplication key `UNIQUE (source_event_type, source_event_id, recipient_id, template_key)`; written/read strictly via `service_role`. | Nguyễn Hồ Quang Hiển |

### 3.3. Local Verification Suites & Remote Sync Status

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

| Suite File | Scope Covered | Environment Note |
| :--- | :--- | :--- |
| [rls_x2_audit.test.mjs](../../../src/supabase/tests/rls_x2_audit.test.mjs) | Replays migrations #1–#11 in `@electric-sql/pglite` across `anon`, `authenticated` (learner, applicant, verified tutor in both modes, suspended tutor, admin), and `service_role`. | Local PGlite verification. |
| [tutor_credential_storage_guard.test.mjs](../../../src/supabase/tests/tutor_credential_storage_guard.test.mjs) | Replays migrations #1–#11 in PGlite to verify `verify_tutor_credential_storage_object` and unreferenced-only Storage `DELETE`. | Local PGlite verification. |
| [cv_generation_quota.test.mjs](../../../src/supabase/tests/cv_generation_quota.test.mjs) | Tests migration #12 (`reserve_tutor_cv_generation`) in isolated PGlite. | Noted in [migrations/README.md](../../../src/supabase/migrations/README.md) as tested in isolated PGlite and not yet applied to shared Supabase by that change. |

> **Remote Environment Caution:** Per [migrations/README.md](../../../src/supabase/migrations/README.md), migrations #9–#12 are verified in local PGlite; remote Supabase schema status must be confirmed (especially `approved_gender`, `public.public_tutors` without `hourly_rate_vnd`, and `reserve_tutor_cv_generation`) before final PA4 submission.

---

## 4. Authentication, Authorization, and Access Control

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewers:** Assigned per table row | **Editor:** Nguyễn Trần Trọng Nhân

Tutor Bridge enforces fail-closed security across **four distinct boundaries**:

| Layer | Enforcement Mechanism | Exact Rules / Checks | Source Evidence | Reviewer |
| :--- | :--- | :--- | :--- | :--- |
| **1. Frontend & Next.js SSR** | Cookie-backed `@supabase/ssr` session + React context + Middleware | - [middleware.ts](../../../src/frontend/src/middleware.ts) calls `supabase.auth.getUser()` (requiring `email_confirmed_at`), checks `profiles.is_admin` for `/admin/*`, redirects unauthenticated `/account/*` to `/sign-in?next=...`, and ignores `tb_simulated_user` cookies whenever `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` are configured.<br>- [auth/callback/route.ts](../../../src/frontend/src/app/auth/callback/route.ts) performs server-side PKCE `exchangeCodeForSession(code)` for Google OAuth & password recovery.<br>- [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx), [PrivateArea.tsx](../../../src/frontend/src/components/auth/PrivateArea.tsx), and [accountMutation.ts](../../../src/frontend/src/lib/accountMutation.ts) enforce UI role gating and session-generation abort guards. | [middleware.ts](../../../src/frontend/src/middleware.ts), [route.ts](../../../src/frontend/src/app/auth/callback/route.ts), [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx), [PrivateArea.tsx](../../../src/frontend/src/components/auth/PrivateArea.tsx), [accountMutation.ts](../../../src/frontend/src/lib/accountMutation.ts) | Nguyễn Hồ Quang Hiển |
| **2. Backend User-JWT & RBAC** | FastAPI `HTTPBearer` dependencies | - `get_auth_context` validates Bearer token against `GET /auth/v1/user` (`ProviderUser`), requires `email` & `email_confirmed_at`, fetches `profiles` (`CurrentUser`), and sets `Cache-Control: private, no-store`.<br>- `require_learner_context` enforces `active_role == "learner"`.<br>- `require_verified_tutor_context` enforces `is_tutor == True`, `active_role == "tutor"`, and `tutor_profiles.verification_status == "verified"`.<br>- `require_admin_context` enforces `is_admin == True` (using User-JWT, not `service_role`). | [dependencies/auth.py](../../../src/backend/dependencies/auth.py), [schemas/auth.py](../../../src/backend/schemas/auth.py), [auth.py](../../../src/backend/auth.py) | Nguyễn Hồ Quang Hiển |
| **3. Non-User Backend Endpoints** | Shared secrets & HMAC verification | - **Payment Webhooks (`POST /api/webhooks/payments/{provider}`):** `verify_webhook_signature` validates `Apikey <secret>` / `Bearer <secret>` or `sha256=<hex>` HMAC-SHA256 against `PAYMENT_WEBHOOK_SECRET` (rejects default secrets in `staging`/`production` and blocks `sandbox` mode in `production`).<br>- **Internal Cron Jobs (`/api/internal/jobs/*`):** `verify_cron_secret` compares `X-Cron-Secret` header with `CRON_SECRET` using `hmac.compare_digest`. | [services/payment_provider.py](../../../src/backend/services/payment_provider.py), [routers/payments.py](../../../src/backend/routers/payments.py), [routers/internal_jobs.py](../../../src/backend/routers/internal_jobs.py) | Nguyễn Thúy Hiền |
| **4. Database RLS, `SECURITY DEFINER` RPCs & `service_role` Isolation** | PostgreSQL RLS (X2 Fail-Closed) + Function-Level Guards + Dual-Role Isolation | - Normal FastAPI user/admin table reads/writes and `SECURITY INVOKER` RPCs (e.g., `submit_tutor_application`, `save_tutor_profile_changes`) pass the caller's Bearer JWT via `app.state.supabase` and [supabase_client.py](../../../src/backend/services/supabase_client.py) (`user_rest_get`, `user_rest_insert`, `user_rest_patch`, `user_rpc`) and are governed directly by PostgreSQL RLS policies.<br>- `SECURITY DEFINER` RPCs (e.g., `select_tuition_candidate`, `commit_engagement_plan`, `submit_support_ticket`, and Admin review RPCs) execute with owner privileges and enforce caller identity (`auth.uid()`), ownership, role, and state checks explicitly inside the function body rather than relying on caller-level table RLS.<br>- `SUPABASE_SERVICE_ROLE_KEY` is isolated strictly inside [privileged_supabase.py](../../../src/backend/services/privileged_supabase.py) and called **only** by: (1) [payments.py](../../../src/backend/routers/payments.py) for inbound webhook reconciliation & ledger writes, (2) [deadline_sweep.py](../../../src/backend/services/deadline_sweep.py), (3) [notifications.py](../../../src/backend/services/notifications.py) for `email_notifications`, and (4) `create_signed_evidence_url()` in [support.py](../../../src/backend/routers/support.py), [transactions.py](../../../src/backend/routers/transactions.py), and [admin_disputes.py](../../../src/backend/routers/admin_disputes.py) **after** User-JWT ownership/admin authorization succeeds. | [supabase_client.py](../../../src/backend/services/supabase_client.py), [privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [x2_rls_access_control_audit.md](x2_rls_access_control_audit.md) | Nguyễn Hồ Quang Hiển |

---

## 5. Storage Architecture (`Supabase Storage`)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewers:** Assigned per table row | **Editor:** Nguyễn Trần Trọng Nhân

Three buckets are configured in Supabase Storage migrations. `cloudflare_r2` appears only as a reserved `storage_provider` check constraint value on `tutor_credentials` (no R2 SDK or runtime integration exists).

| Bucket ID | Visibility & Server Limits | Upload Path & Validation | Download / Signed URL Path | Delete & Integrity Guards | Reviewer |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`avatars`** | **Public**<br>Max **10 MB** (`10485760` bytes, raised in migration #8)<br>MIME: `image/png`, `image/jpeg` | **Direct Browser -> Supabase Storage** under `{auth.uid()}/avatar_{ts}.jpg` from Account Settings ([AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx), [accountMutation.ts](../../../src/frontend/src/lib/accountMutation.ts)). | Public object URL stored on `profiles.avatar_url`. | Owner-only `INSERT`/`UPDATE`/`DELETE` under `{auth.uid()}/%`. `accountMutation.ts` deletes orphaned upload only on definitive backend `400`/`403`/`422` rejection (retains on uncertain `5xx`/network errors). | Nguyễn Hồ Quang Hiển |
| **`tutor-credentials`** | **Private (`public = false`)**<br>Max **10 MB**<br>MIME: `application/pdf`, `image/png`, `image/jpeg` | **Browser -> FastAPI (`POST /api/tutors/credentials/upload`) -> Supabase Storage** using User-JWT ([tutor_credentials.py](../../../src/backend/services/tutor_credentials.py)). Enforces magic-byte sniffing, SHA-256 checksum, sanitized filename, and in-memory 20 req / 300 s per-user rate limit; stores at `{uid}/staging/{op_id}/{category}/{uuid}{ext}` (and `{uid}/resubmit/...` on copy). | **FastAPI (`POST /api/tutors/credentials/{id}/signed-url`)** verifies ownership or `is_admin` via User-JWT RLS on `tutor_credentials`, then requests a **120 s** signed URL from `/storage/v1/object/sign/tutor-credentials/...` using User-JWT. | `BEFORE INSERT` DB trigger (`verify_tutor_credential_storage_object`) verifies object existence and metadata (`size`, `mimetype`). Storage `DELETE` is permitted **only** for unreferenced orphan objects (`not is_tutor_credential_path_referenced(...)`); submitted credentials use soft-deactivation (`is_active = false` while parent is `pending`). | Nguyễn Hồ Quang Hiển |
| **`insurance-evidence`** | **Private (`public = false`)**<br>Max **10 MB**<br>MIME: `application/pdf`, `image/png`, `image/jpeg` | **Direct Browser -> Supabase Storage** under `{auth.uid()}/{timestamp}-{rand}-{filename}` in [PrivateEvidenceUploader.tsx](../../../src/frontend/src/components/support/PrivateEvidenceUploader.tsx) (client checks MIME, 10 MB max, and PDF/PNG/JPEG magic headers); path is then submitted to FastAPI (`support.py` / `admin_disputes.py`). | **FastAPI (`create_signed_evidence_url`)** in [privileged_supabase.py](../../../src/backend/services/privileged_supabase.py) issues **120 s** signed URLs using `service_role` **only after** User-JWT RLS/ownership/admin verification in [support.py](../../../src/backend/routers/support.py), [transactions.py](../../../src/backend/routers/transactions.py), and [admin_disputes.py](../../../src/backend/routers/admin_disputes.py). | Storage `DELETE` allowed only when unreferenced (`not is_insurance_storage_path_referenced(name)` across `ticket_evidence`, `deposit_refunds`, `payouts`, and `payment_exception_dispositions`). | Nguyễn Hồ Quang Hiển *(bucket/RLS)*, Nguyễn Thúy Hiền *(upload & signed URL API flow)* |

---

## 6. Cross-Component Connection Map & Protocols

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewers:** Nguyễn Hồ Quang Hiển (Supabase & infrastructure), Nguyễn Thúy Hiền (Managing/Payment/Support APIs), Ức Nguyễn Anh Võ (Tuition integration contracts) | **Editor:** Nguyễn Trần Trọng Nhân

### 6.1. Code-Wired Connections & Protocols

The table and diagram below record integration paths implemented in source code; they do not assert that payment webhooks, transactional email delivery, or scheduled cron jobs are actively running in a deployed environment.

| Source -> Target | Protocol & Format | Authentication Mechanism | Primary Payload / Operations | Source Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **Browser -> FastAPI** | HTTPS / REST JSON (and `multipart/form-data` for credential upload) | `Authorization: Bearer <Supabase JWT>` | Account reads/mutations, Tutor onboarding/profile/schedule/AI CV, Class overview & schedule reports, Transactions, Support, Admin verification & disputes | [apiClient.ts](../../../src/frontend/src/lib/apiClient.ts), [tutors/api.ts](../../../src/frontend/src/lib/tutors/api.ts) |
| **Browser -> Supabase Auth & Storage** | HTTPS (Supabase JS SDK) | Publishable/Anon Key + User Session | Sign-up/OTP/sign-in/OAuth/password reset; `avatars` & `insurance-evidence` uploads | [supabase.ts](../../../src/frontend/src/lib/supabase.ts), [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx), [PrivateEvidenceUploader.tsx](../../../src/frontend/src/components/support/PrivateEvidenceUploader.tsx) |
| **Browser -> Supabase PostgREST (Fallback)** | HTTPS (Supabase JS SDK) | Publishable/Anon Key + User Session (RLS-enforced) | Fallback `profiles` read and `active_role` update (`executeRoleSwitch`) triggered only when the FastAPI backend is unreachable | [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx), [accountMutation.ts](../../../src/frontend/src/lib/accountMutation.ts) |
| **Browser -> VietQR Image Service (`img.vietqr.io`)** | HTTPS `GET` (image via `<img>`) | Public query URL built by backend | Renders transfer QR PNG in live modes (`sepay` / `vietqr`) from `qr_image_url` returned by FastAPI; inline SVG in `sandbox` | [VietQrPaymentView.tsx](../../../src/frontend/src/components/transactions/VietQrPaymentView.tsx), [payment_provider.py](../../../src/backend/services/payment_provider.py) |
| **Next.js Server -> Supabase** | HTTPS (`@supabase/ssr`) | Publishable/Anon Key + HTTP Cookies | Server-side PKCE `exchangeCodeForSession`, middleware `getUser()` & `profiles.is_admin` guard | [supabaseServer.ts](../../../src/frontend/src/lib/supabaseServer.ts), [middleware.ts](../../../src/frontend/src/middleware.ts), [route.ts](../../../src/frontend/src/app/auth/callback/route.ts) |
| **FastAPI -> Supabase (User Path)** | HTTPS (`httpx` -> `/auth/v1/user`, `/rest/v1/*`, `/rest/v1/rpc/*`, `/storage/v1/object/*`) | `apikey` (`SUPABASE_PUBLISHABLE_KEY`) + Caller `Bearer <JWT>` | Token verification, RLS-protected table queries/mutations, `SECURITY INVOKER`/`DEFINER` RPCs, and `tutor-credentials` upload/copy/sign | [main.py](../../../src/backend/main.py), [dependencies/auth.py](../../../src/backend/dependencies/auth.py), [supabase_client.py](../../../src/backend/services/supabase_client.py), [tutor_credentials.py](../../../src/backend/services/tutor_credentials.py) |
| **FastAPI -> Supabase (`service_role` Path)** | HTTPS (`httpx` -> `/rest/v1/*`, `/rest/v1/rpc/*`, `/storage/v1/object/sign/insurance-evidence/*`) | `SUPABASE_SERVICE_ROLE_KEY` | Inbound payment webhook reconciliation, deadline sweeps, `email_notifications` outbox, and post-auth 120s `insurance-evidence` signed URLs | [privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [payments.py](../../../src/backend/routers/payments.py), [deadline_sweep.py](../../../src/backend/services/deadline_sweep.py), [notifications.py](../../../src/backend/services/notifications.py) |
| **Payment Gateway / Cron -> FastAPI** | HTTPS `POST` JSON | `PAYMENT_WEBHOOK_SECRET` (`Apikey`/`Bearer`/`sha256=`) or `X-Cron-Secret` | SePay (or compatible gateway) inbound transfer webhook callbacks; scheduled deadline sweeps & X5 email dispatch | [payments.py](../../../src/backend/routers/payments.py), [internal_jobs.py](../../../src/backend/routers/internal_jobs.py) |
| **FastAPI -> External APIs** | HTTPS REST / SMTP | `GEMINI_API_KEY`, `SEPAY_API_TOKEN`, `RESEND_API_KEY`, `SMTP_USER`/`PASSWORD` | Gemini `generateContent` (Tutor CV excerpt curation), SePay transaction lookup API (outside `sandbox`; VietQR is URL-generation only without backend HTTP calls), and Resend/SMTP transactional emails | [gemini_cv.py](../../../src/backend/services/gemini_cv.py), [payment_provider.py](../../../src/backend/services/payment_provider.py), [notifications.py](../../../src/backend/services/notifications.py) |

### 6.2. Architecture Connection Diagram

```mermaid
flowchart LR
    Browser["User Browser (Next.js 15 Client)"]
    NextServer["Next.js Server (Middleware & /auth/callback)"]
    FastAPI["FastAPI Backend (src/backend/main.py)"]

    SupaAuth["Supabase Auth (GoTrue / PKCE / OTP)"]
    SupaDB["Supabase PostgreSQL (PostgREST / RPC / X2 RLS)"]
    SupaStorage["Supabase Storage (avatars, tutor-credentials, insurance-evidence)"]

    Gemini["Google Gemini API (Tutor CV Curation)"]
    VietQR["VietQR Image Service (img.vietqr.io)"]
    SePay["SePay Payment Gateway (Transfer Lookup & Webhooks)"]
    EmailExt["Resend / SMTP (X5 Transactional Email)"]
    Scheduler["External Cron Scheduler"]

    Browser -->|"HTTPS REST + Bearer JWT"| FastAPI
    Browser -->|"Auth SDK (Sign-up, OTP, OAuth)"| SupaAuth
    Browser -->|"Direct Upload (avatars & insurance-evidence)"| SupaStorage
    Browser -.->|"Profiles read & active_role fallback (when API unreachable)"| SupaDB
    Browser -->|"HTTPS GET QR image (live modes)"| VietQR
    Browser -->|"Page & OAuth Callback Requests"| NextServer

    NextServer -->|"PKCE Exchange & getUser()"| SupaAuth
    NextServer -->|"Read profiles.is_admin"| SupaDB

    FastAPI -->|"User-JWT: GET /auth/v1/user"| SupaAuth
    FastAPI -->|"User-JWT & Isolated service_role: PostgREST / RPC"| SupaDB
    FastAPI -->|"User-JWT (tutor-credentials) & service_role (sign insurance-evidence)"| SupaStorage

    FastAPI -->|"HTTPS REST (x-goog-api-key)"| Gemini
    FastAPI -->|"HTTPS REST (SePay transfer lookup)"| SePay
    FastAPI -->|"HTTPS REST / SMTP"| EmailExt
    SePay -->|"HTTPS POST Webhook (HMAC / Apikey)"| FastAPI
    Scheduler -->|"HTTPS POST (X-Cron-Secret)"| FastAPI
```

---

## 7. Final Pre-Submission Sync Notes

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

1. Update this inventory once the Tuition Requests API and Tutor Search / AI Search Assistant modules are integrated.
2. Verify remote Supabase migration parity for migrations #9–#12 (`20261129100000` through `20261201090000`) and confirm live `PAYMENT_PROVIDER_MODE`, `EMAIL_PROVIDER`, and `FRONTEND_ORIGIN` values once staging deployment (`D1`/`D2`) is finalized.
