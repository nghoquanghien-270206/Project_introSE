# C1 - C4 Level 2 Container Diagram

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

> **Task ID:** `C1` (PA4 Part C - Container & Component Architecture)  
> **Baseline Date:** 30/11/2026 *(audited directly against `main` at commit `c2f1c8b`)*  
> **Completion Status:** **~90% Complete (Container Baseline Complete on `main`)**  
> **Pending Items (Intentionally Excluded Until Merged to `main`):**
> - **AI LLM Provider (`X3` AI Chatbot & `X4` AI Tutor CV Generator):** No LLM SDK, API key, or `/api/ai` backend router is merged on `main` yet; intentionally omitted from the container diagram until code exists.
> - **Unmerged Feature PRs (`PR #27` Tuition Requests & Search, `PR #68` Tutor Onboarding/Verification/Schedule):** Both add pages and routers *inside* the existing Next.js and FastAPI containers without introducing new runtime containers; scope notes will be refreshed after merge.
> - **Final Cross-Check:** Pending final terminology check with `B2` (Backend/DB/Auth/Storage inventory) and `B4` (C4 Level 1 System Context, PR #73) once merged, plus final pre-freeze pass on 04/12/2026.

---

## 1. C4 Level 2 Container Diagram (Mermaid)

The diagram below depicts **only the containers and external services that actually exist in the `main` codebase (`c2f1c8b`)**, along with their verified technologies, protocols, authentication mechanisms, and communication directions.

```mermaid
flowchart TB
    %% Actors
    Guest["Guest Visitor<br/>(Unauthenticated Browser)"]
    Learner["Learner / Parent<br/>(active_role = learner)"]
    Tutor["Verified Tutor<br/>(is_tutor = true, active_role = tutor)"]
    Admin["Administrator<br/>(is_admin = true, User-JWT)"]
    Cron["External Scheduler / Cron<br/>(HTTP Trigger with X-Cron-Secret)"]

    %% TutorBridge System Boundary
    subgraph TB["TutorBridge Software System (main @ c2f1c8b)"]
        direction TB
        WebApp["Web Application<br/>(Next.js 15.5.29 / React 19 / TypeScript / Tailwind CSS)<br/>App Router UI, SSR Middleware Route Guards,<br/>OAuth PKCE /auth/callback, API & Supabase Clients"]
        BackendAPI["Backend API Service<br/>(FastAPI / Python / Uvicorn / httpx)<br/>Auth & Account, Bookings & Schedule Reports,<br/>Transactions, Payments & Webhooks, Support Tickets,<br/>Admin Disputes, Internal Cron Workers"]

        subgraph Supa["Supabase Managed Platform (tutorbridge-pa3-dev)"]
            SupaAuth["Supabase Auth (GoTrue)<br/>Email/Password, 6-Digit OTP,<br/>PKCE Recovery & OAuth Provider"]
            SupaDB["Supabase PostgreSQL + PostgREST<br/>24+ Tables, 3 Security-Barrier Views,<br/>Strict RLS Policies & Atomic RPCs"]
            SupaStorage["Supabase Storage<br/>3 Buckets: avatars (Public, 10 MB),<br/>tutor-credentials (Private, 10 MB),<br/>insurance-evidence (Private, 10 MB)"]
        end
    end

    %% External Systems (with real code adapters on main)
    GoogleOAuth["Google OAuth 2.0<br/>(External Identity Provider)"]
    PaymentGW["SePay / VietQR Payment Gateway<br/>(Code Ready: payment_provider.py;<br/>default mode = sandbox)"]
    EmailSvc["Resend / SMTP Email Service<br/>(Code Ready: notifications.py;<br/>default mode = disabled)"]

    %% Actor -> WebApp
    Guest -->|"HTTPS / Browser UI"| WebApp
    Learner -->|"HTTPS / Browser UI"| WebApp
    Tutor -->|"HTTPS / Browser UI"| WebApp
    Admin -->|"HTTPS / Browser UI"| WebApp

    %% WebApp -> BackendAPI & Supabase
    WebApp -->|"HTTPS / JSON REST<br/>(Bearer User-JWT)"| BackendAPI
    WebApp -->|"HTTPS / GoTrue API<br/>(Anon Key + PKCE Cookies)"| SupaAuth
    WebApp -->|"HTTPS / Storage REST<br/>(User-JWT: avatars & insurance-evidence)"| SupaStorage
    WebApp -->|"HTTPS / PostgREST<br/>(SSR middleware.ts: profiles.is_admin)"| SupaDB
    WebApp -.->|"HTTPS / PostgREST Fallback<br/>(AuthContext: profile read & role switch)"| SupaDB

    %% BackendAPI -> Supabase
    BackendAPI -->|"HTTPS / GoTrue /auth/v1/user<br/>(Verify User-JWT & email_confirmed_at)"| SupaAuth
    BackendAPI -->|"HTTPS / PostgREST & RPC<br/>(User-JWT + RLS for user/admin CRUD;<br/>service_role strictly isolated for webhooks/jobs)"| SupaDB
    BackendAPI -->|"HTTPS / Storage Sign API<br/>(service_role: 120s Signed URLs after RLS check)"| SupaStorage

    %% External System Connections
    SupaAuth <-->|"HTTPS / OAuth 2.0 PKCE"| GoogleOAuth
    WebApp -->|"HTTPS GET<br/>(VietQR image via img.vietqr.io in live mode)"| PaymentGW
    BackendAPI -->|"HTTPS / REST<br/>(Transfer reconciliation lookup)"| PaymentGW
    PaymentGW -->|"HTTPS Webhook POST<br/>(Apikey / Bearer / HMAC-SHA256)"| BackendAPI
    BackendAPI -->|"HTTPS REST (Resend) or SMTP+STARTTLS<br/>(X5 transactional emails)"| EmailSvc
    Cron -->|"HTTPS POST /api/internal/jobs/*<br/>(X-Cron-Secret header)"| BackendAPI
```

---

## 2. Container Inventory (Verified on `main` `c2f1c8b`)

| Container | Technology Stack | Core Responsibilities | Primary Code & Config Evidence |
| :--- | :--- | :--- | :--- |
| **Web Application** | Next.js `15.5.29` (App Router), React `19.3.1`, TypeScript `5.9.3`, Tailwind CSS `3.4.19`, `@supabase/ssr`, `@supabase/supabase-js`, React Hook Form + Zod | Renders public Landing, Auth pages (`/sign-in`, `/register`, `/verify`, `/forgot-password`, `/reset-password`), Account Settings (`/account/settings`), Bookings & Schedule Reports (`/bookings`), Transactions & VietQR (`/transactions/*`), Support Tickets (`/support/*`), and Admin Disputes (`/admin/*`). Enforces SSR route guards (`email_confirmed_at` + `is_admin`) in `middleware.ts` and handles PKCE `/auth/callback`. | [package.json](../../../src/frontend/package.json), [middleware.ts](../../../src/frontend/src/middleware.ts), [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx), [apiClient.ts](../../../src/frontend/src/lib/apiClient.ts), [b1_frontend_tech_stack.md](b1_frontend_tech_stack.md) |
| **Backend API Service** | Python 3.12+, FastAPI (`>=0.115`), Uvicorn (`>=0.34`), `httpx` (`>=0.28`), Pydantic v2, `python-dotenv`, `tzdata` (Windows) | Exposes authenticated JSON REST endpoints across 7 routers (`auth`, `bookings`, `transactions`, `payments`, `support`, `admin_disputes`, `internal_jobs`). Validates User-JWT via Supabase Auth, enforces Dual-Role guards (`VerifiedTutorAccount`, `LearnerAccount`, `AdminAccount`), orchestrates VietQR/SePay reconciliation, issues short-lived private-evidence Signed URLs, and runs cron-triggered deadline sweeps and X5 email dispatch. | [main.py](../../../src/backend/main.py), [dependencies/auth.py](../../../src/backend/dependencies/auth.py), [routers/](../../../src/backend/routers/), [services/](../../../src/backend/services/), [requirements.txt](../../../src/backend/requirements.txt) |
| **Supabase Auth (GoTrue)** | Supabase Managed Auth (PKCE, Email OTP, OAuth 2.0) | Issues and verifies JWT access/refresh tokens, manages email confirmation (`email_confirmed_at`), 6-digit registration OTPs, PKCE password recovery, and Google OAuth sign-in. Triggers automatic `public.profiles` provisioning on `auth.users` insert. | [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx), [auth/callback/route.ts](../../../src/frontend/src/app/auth/callback/route.ts), [20261123180000_fix_account_profiles_and_storage.sql](../../../src/supabase/migrations/20261123180000_fix_account_profiles_and_storage.sql) |
| **Supabase PostgreSQL + PostgREST** | Managed PostgreSQL 15+ with PostgREST HTTP API, Row-Level Security (RLS), and PL/pgSQL RPCs | Single source of truth for all 24+ tables across Auth, Tutor, Tuition, Managing & 30-Day Insurance, and `email_notifications`, plus 3 security-barrier views (`public_tutor_identities`, `public_tutors`, `tutor_schedule_overview`) and atomic `SECURITY DEFINER` RPCs. Enforces Dual-Role isolation and least-privilege grants at the database boundary. | [src/supabase/migrations/](../../../src/supabase/migrations/README.md), [x1_shared_database_schema.md](x1_shared_database_schema.md), [x2_rls_access_control_audit.md](x2_rls_access_control_audit.md) |
| **Supabase Storage** | Managed Object Storage with bucket-level MIME/size limits & `storage.objects` RLS | Stores user avatars in public bucket `avatars` (`10 MB`, `image/png`, `image/jpeg`), tutor verification documents in private bucket `tutor-credentials` (`10 MB`, PDF/PNG/JPEG), and dispute/payout proofs in private bucket `insurance-evidence` (`10 MB`, PDF/PNG/JPEG). | [20261128090000_harden_x2_rls_policies.sql](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql), [20261129090000_increase_avatar_bucket_limit_10mb.sql](../../../src/supabase/migrations/20261129090000_increase_avatar_bucket_limit_10mb.sql) |

---

## 3. External Services & Communication Protocols

| External System | Protocol & Direction | Auth / Security Mechanism | Current Runtime State on `main` (`c2f1c8b`) | Code Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **Google OAuth 2.0** | `Supabase Auth <-> Google` (HTTPS / OAuth 2.0 PKCE) | OAuth Client ID/Secret configured in Supabase Dashboard; PKCE code exchanged server-side at `/auth/callback` | **Active in Code** *(requires Google Provider credentials in Supabase Dashboard)* | [GoogleButton.tsx](../../../src/frontend/src/components/ui/GoogleButton.tsx), [route.ts](../../../src/frontend/src/app/auth/callback/route.ts) |
| **SePay / VietQR Payment Gateway** | `WebApp/Browser -> img.vietqr.io` (HTTPS GET QR image in live mode); `Backend -> Gateway` (HTTPS REST transfer lookup); `Gateway -> Backend` (`POST /api/payments/webhooks/{provider}`) | `PAYMENT_WEBHOOK_SECRET` via `Apikey` / `Bearer` / `HMAC-SHA256` (`hmac.compare_digest`); default fallback blocked in `staging` & `production` | **Code Ready** *(defaults to `PAYMENT_PROVIDER_MODE=sandbox` in dev; live `sepay`/`vietqr` activated via env vars)* | [payment_provider.py](../../../src/backend/services/payment_provider.py), [payments.py](../../../src/backend/routers/payments.py), [VietQrPaymentView.tsx](../../../src/frontend/src/components/transactions/VietQrPaymentView.tsx) |
| **Resend / SMTP Email Service** | Outbound `Backend -> Resend` (HTTPS REST) or `Backend -> SMTP` (`SMTP + STARTTLS`) | `RESEND_API_KEY` (Bearer) or `SMTP_USER` / `SMTP_PASSWORD`; deduplicated via `public.email_notifications` | **Code Ready** *(defaults to `EMAIL_PROVIDER=disabled` in dev; activated via env vars)* | [notifications.py](../../../src/backend/services/notifications.py), [.env.example](../../../src/backend/.env.example) |
| **External Scheduler / Cron** | Inbound `Scheduler -> Backend` (`POST /api/internal/jobs/deadline-sweep`, `POST /api/internal/jobs/notifications-dispatch`) | `X-Cron-Secret` header verified with `hmac.compare_digest`; default fallback blocked in `staging` & `production` | **Code Ready** *(endpoint implemented; external cron trigger configured at staging deployment `D1`)* | [internal_jobs.py](../../../src/backend/routers/internal_jobs.py), [deadline_sweep.py](../../../src/backend/services/deadline_sweep.py) |

---

## 4. Key Architectural & Security Boundaries

1. **No Direct SQL Connections from Application Containers:** Both Next.js and FastAPI communicate with Supabase strictly over **HTTPS** (GoTrue `/auth/v1/*`, PostgREST `/rest/v1/*`, and Storage `/storage/v1/*`), keeping the architecture stateless and serverless-friendly.
2. **Default User-JWT + RLS Path:** All ordinary user and Admin CRUD flows forward the caller's Supabase Bearer JWT (`Authorization: Bearer <token>`) to PostgREST so PostgreSQL RLS policies enforce ownership, Dual-Role isolation (`active_role = 'learner' | 'tutor'`), and Admin privileges (`is_admin = true`).
3. **Strictly Isolated `service_role` Boundary:** `SUPABASE_SERVICE_ROLE_KEY` exists **only** inside [privileged_supabase.py](../../../src/backend/services/privileged_supabase.py) on the Backend API container and is restricted to 4 privileged server-side tasks: inbound payment webhooks, deadline/reconciliation sweeps, X5 email outbox dispatch, and generating short-lived (`120s`) Signed URLs for private `insurance-evidence` objects *after* User-JWT RLS verification.
4. **Resilient Auth Fallback:** [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx) prefers FastAPI (`/api/auth/me`, `PATCH /api/account/role`) with distinct fallback semantics: `fetchProfile()` falls back to a direct Supabase PostgREST `profiles` read when `/api/auth/me` fails on a network error or returns a non-2xx HTTP status; by contrast, `executeRoleSwitch()` in [accountMutation.ts](../../../src/frontend/src/lib/accountMutation.ts) returns the Backend error directly on non-2xx HTTP responses (`401`/`403`/`5xx`) and falls back to a direct Supabase PostgREST `profiles` update **only** in the `catch` block when the Backend is unreachable (with PostgreSQL `CHECK` constraint `profiles_authorized_role` and RLS enforcing the exact same authorization rules).
