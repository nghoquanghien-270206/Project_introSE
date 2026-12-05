# Software Architecture: Container Diagram and Component Diagrams (PA4 Section C)

---

## 1. C4 Model Level 2 — Container Diagram (`C1`)

> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

> **Completion Status:** **~95% Complete (All Runtime Containers Present on `main`)**  
> **Pending Items:**
> - **Tuition Requests & Search (`PR #27` / `feat/pa4-tuition-vo-clean`):** Adds pages and routers *inside* the existing Next.js and FastAPI containers without introducing new containers; inventory list will be refreshed once merged.
> - **AI Chatbot (`X3`):** Pending merge; expected to reuse the existing **Google Gemini API** external container (will confirm upon merge).
> - **Final Cross-Check:** Pending final terminology alignment with `B2` (Backend/DB/Auth/Storage inventory) and `B4` (C4 Level 1 System Context, PR #73) once merged.

### 1.1. C4 Level 2 Container Diagram (Mermaid)

The diagram below depicts **only the containers and external services that actually exist in the `main` codebase (`77d486e`)**, along with their verified technologies, protocols, authentication mechanisms, and communication directions.

```mermaid
flowchart TB
    %% Actors
    Guest["Guest Visitor<br/>(Unauthenticated Browser)"]
    Learner["Learner / Parent<br/>(active_role = learner)"]
    Tutor["Verified Tutor<br/>(is_tutor = true, active_role = tutor)"]
    Admin["Administrator<br/>(is_admin = true, User-JWT)"]
    Cron["External Scheduler / Cron<br/>(HTTP Trigger with X-Cron-Secret)"]

    %% TutorBridge System Boundary
    subgraph TB["TutorBridge Software System (main @ 77d486e)"]
        direction TB
        WebApp["Web Application<br/>(Next.js 15.5.29 / React 19 / TypeScript / Tailwind CSS)<br/>App Router UI (Auth, Tutor Profiles & Schedule, AI CV,<br/>Bookings, Transactions, Support, Admin), SSR Middleware,<br/>OAuth PKCE /auth/callback, API & Supabase Clients"]
        BackendAPI["Backend API Service<br/>(FastAPI / Python / Uvicorn / httpx / python-multipart)<br/>9 Routers: Auth, Tutor Profiles & Verification, AI Tutor CV,<br/>Bookings & Schedule Reports, Transactions, Payments & Webhooks,<br/>Support Tickets, Admin Disputes, Internal Cron Workers"]

        subgraph Supa["Supabase Managed Platform (tutorbridge-pa3-dev)"]
            SupaAuth["Supabase Auth (GoTrue)<br/>Email/Password, 6-Digit OTP,<br/>PKCE Recovery & OAuth Provider"]
            SupaDB["Supabase PostgreSQL + PostgREST<br/>24+ Tables, 3 Security-Barrier Views,<br/>Strict RLS Policies & Atomic RPCs"]
            SupaStorage["Supabase Storage<br/>3 Buckets: avatars (Public, 10 MB),<br/>tutor-credentials (Private, 10 MB),<br/>insurance-evidence (Private, 10 MB)"]
        end
    end

    %% External Systems (with real code adapters on main)
    GoogleOAuth["Google OAuth 2.0<br/>(External Identity Provider)"]
    GeminiAPI["Google Gemini API<br/>(generativelanguage.googleapis.com)<br/>AI Tutor CV Excerpt Curation (X4)"]
    PaymentGW["SePay / VietQR Payment Gateway<br/>(Code Ready: payment_provider.py;<br/>default mode = sandbox)"]
    EmailSvc["Resend / SMTP Email Service<br/>(Code Ready: notifications.py;<br/>default mode = disabled)"]

    %% Actor -> WebApp
    Guest -->|"HTTPS / Browser UI"| WebApp
    Learner -->|"HTTPS / Browser UI"| WebApp
    Tutor -->|"HTTPS / Browser UI"| WebApp
    Admin -->|"HTTPS / Browser UI"| WebApp

    %% WebApp -> BackendAPI & Supabase
    WebApp -->|"HTTPS / JSON REST & Multipart<br/>(Bearer User-JWT)"| BackendAPI
    WebApp -->|"HTTPS / GoTrue API<br/>(Anon Key + PKCE Cookies)"| SupaAuth
    WebApp -->|"HTTPS / Storage REST<br/>(User-JWT: avatars & insurance-evidence)"| SupaStorage
    WebApp -->|"HTTPS / PostgREST<br/>(SSR middleware.ts: profiles.is_admin)"| SupaDB
    WebApp -.->|"HTTPS / PostgREST Fallback<br/>(AuthContext: profile read & role switch)"| SupaDB

    %% BackendAPI -> Supabase
    BackendAPI -->|"HTTPS / GoTrue /auth/v1/user<br/>(Verify User-JWT & email_confirmed_at)"| SupaAuth
    BackendAPI -->|"HTTPS / PostgREST & RPC<br/>(User-JWT + RLS for user/admin CRUD;<br/>service_role strictly isolated for webhooks/jobs)"| SupaDB
    BackendAPI -->|"HTTPS / Storage API<br/>(User-JWT: tutor-credentials upload/verify/sign;<br/>service_role: 120s insurance-evidence Signed URLs)"| SupaStorage

    %% External System Connections
    SupaAuth <-->|"HTTPS / OAuth 2.0 PKCE"| GoogleOAuth
    BackendAPI -->|"HTTPS / JSON REST<br/>(x-goog-api-key; PII-stripped narratives only)"| GeminiAPI
    WebApp -->|"HTTPS GET<br/>(VietQR image via img.vietqr.io in live mode)"| PaymentGW
    BackendAPI -->|"HTTPS / REST<br/>(Transfer reconciliation lookup)"| PaymentGW
    PaymentGW -->|"HTTPS Webhook POST<br/>(Apikey / Bearer / HMAC-SHA256)"| BackendAPI
    BackendAPI -->|"HTTPS REST (Resend) or SMTP+STARTTLS<br/>(X5 transactional emails)"| EmailSvc
    Cron -->|"HTTPS POST /api/internal/jobs/*<br/>(X-Cron-Secret header)"| BackendAPI
```

---

### 1.2. Container Inventory (Verified on `main` `77d486e`)

| Container | Technology Stack | Core Responsibilities | Primary Code & Config Evidence |
| :--- | :--- | :--- | :--- |
| **Web Application** | Next.js `15.5.29` (App Router), React `19.3.1`, TypeScript `5.9.3`, Tailwind CSS `3.4.19`, `@supabase/ssr`, `@supabase/supabase-js`, React Hook Form + Zod | Renders public Landing, Auth pages (`/sign-in`, `/register`, `/verify`, `/forgot-password`, `/reset-password`), Account Settings (`/account/settings`), Tutor Directory/Registration/Profile/Schedule & Verification Status (`/tutors/*`, `/tutor/profile`, `/verification-status`), AI Tutor CV Canvas (`/tutor/ai-cv`), Bookings & Schedule Reports (`/bookings`), Transactions & VietQR (`/transactions/*`), Support Tickets (`/support/*`), and Admin Verification + Disputes (`/admin/*`). Enforces SSR route guards (`email_confirmed_at` + `is_admin`) in `middleware.ts` and handles PKCE `/auth/callback`. | [package.json](../../../src/frontend/package.json), [middleware.ts](../../../src/frontend/src/middleware.ts), [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx), [apiClient.ts](../../../src/frontend/src/lib/apiClient.ts), [b1_frontend_tech_stack.md](b1_frontend_tech_stack.md) |
| **Backend API Service** | Python 3.12+, FastAPI (`>=0.115`), Uvicorn (`>=0.34`), `httpx` (`>=0.28`), `python-multipart` (`>=0.0.12`), Pydantic v2, `python-dotenv`, `tzdata` (Windows) | Exposes authenticated JSON REST & multipart endpoints across 9 routers (`auth`, `tutor_profiles`, `tutor_cv`, `bookings`, `transactions`, `payments`, `support`, `admin_disputes`, `internal_jobs`). Validates User-JWT via Supabase Auth, enforces Dual-Role guards (`VerifiedTutorAccount`, `LearnerAccount`, `AdminAccount`), curates PII-stripped CV excerpts via Google Gemini API, verifies/signs private credentials, orchestrates VietQR/SePay reconciliation, and runs cron-triggered deadline sweeps and X5 email dispatch. | [main.py](../../../src/backend/main.py), [dependencies/auth.py](../../../src/backend/dependencies/auth.py), [routers/](../../../src/backend/routers/), [services/](../../../src/backend/services/), [requirements.txt](../../../src/backend/requirements.txt) |
| **Supabase Auth (GoTrue)** | Supabase Managed Auth (PKCE, Email OTP, OAuth 2.0) | Issues and verifies JWT access/refresh tokens, manages email confirmation (`email_confirmed_at`), 6-digit registration OTPs, PKCE password recovery, and Google OAuth sign-in. Triggers automatic `public.profiles` provisioning on `auth.users` insert. | [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx), [auth/callback/route.ts](../../../src/frontend/src/app/auth/callback/route.ts), [20261123180000_fix_account_profiles_and_storage.sql](../../../src/supabase/migrations/20261123180000_fix_account_profiles_and_storage.sql) |
| **Supabase PostgreSQL + PostgREST** | Managed PostgreSQL 15+ with PostgREST HTTP API, Row-Level Security (RLS), and PL/pgSQL RPCs | Single source of truth for all 24+ tables across Auth, Tutor, Tuition, Managing & 30-Day Insurance, and `email_notifications`, plus 3 security-barrier views (`public_tutor_identities`, `public_tutors`, `tutor_schedule_overview`) and atomic `SECURITY DEFINER` RPCs. Enforces Dual-Role isolation and least-privilege grants at the database boundary. | [src/supabase/migrations/](../../../src/supabase/migrations/README.md), [x1_shared_database_schema.md](x1_shared_database_schema.md), [x2_rls_access_control_audit.md](x2_rls_access_control_audit.md) |
| **Supabase Storage** | Managed Object Storage with bucket-level MIME/size limits & `storage.objects` RLS | Stores user avatars in public bucket `avatars` (`10 MB`, `image/png`, `image/jpeg`), tutor verification documents in private bucket `tutor-credentials` (`10 MB`, PDF/PNG/JPEG), and dispute/payout proofs in private bucket `insurance-evidence` (`10 MB`, PDF/PNG/JPEG). | [20261128090000_harden_x2_rls_policies.sql](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql), [20261129090000_increase_avatar_bucket_limit_10mb.sql](../../../src/supabase/migrations/20261129090000_increase_avatar_bucket_limit_10mb.sql) |

---

### 1.3. External Services & Communication Protocols

| External System | Protocol & Direction | Auth / Security Mechanism | Current Runtime State on `main` (`77d486e`) | Code Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **Google OAuth 2.0** | `Supabase Auth <-> Google` (HTTPS / OAuth 2.0 PKCE) | OAuth Client ID/Secret configured in Supabase Dashboard; PKCE code exchanged server-side at `/auth/callback` | **Active in Code** *(requires Google Provider credentials in Supabase Dashboard)* | [GoogleButton.tsx](../../../src/frontend/src/components/ui/GoogleButton.tsx), [route.ts](../../../src/frontend/src/app/auth/callback/route.ts) |
| **Google Gemini API** | Outbound `Backend -> generativelanguage.googleapis.com` (`HTTPS POST /v1beta/models/{model}:generateContent`) | Server-only `x-goog-api-key` (`GEMINI_API_KEY`) + strict `GEMINI_MODEL` regex; sends only 4 PII-stripped narrative sections; 3-generation quota enforced atomically via `reserve_tutor_cv_generation()` RPC | **Active in Code** *(requires `GEMINI_API_KEY` & `GEMINI_MODEL` env vars on Backend)* | [gemini_cv.py](../../../src/backend/services/gemini_cv.py), [tutor_cv.py](../../../src/backend/routers/tutor_cv.py), [20261201090000_limit_tutor_cv_generations.sql](../../../src/supabase/migrations/20261201090000_limit_tutor_cv_generations.sql) |
| **SePay / VietQR Payment Gateway** | `WebApp/Browser -> img.vietqr.io` (HTTPS GET QR image in live mode); `Backend -> Gateway` (HTTPS REST transfer lookup); `Gateway -> Backend` (`POST /api/payments/webhooks/{provider}`) | `PAYMENT_WEBHOOK_SECRET` via `Apikey` / `Bearer` / `HMAC-SHA256` (`hmac.compare_digest`); default fallback blocked in `staging` & `production` | **Code Ready** *(defaults to `PAYMENT_PROVIDER_MODE=sandbox` in dev; live `sepay`/`vietqr` activated via env vars)* | [payment_provider.py](../../../src/backend/services/payment_provider.py), [payments.py](../../../src/backend/routers/payments.py), [VietQrPaymentView.tsx](../../../src/frontend/src/components/transactions/VietQrPaymentView.tsx) |
| **Resend / SMTP Email Service** | Outbound `Backend -> Resend` (HTTPS REST) or `Backend -> SMTP` (`SMTP + STARTTLS`) | `RESEND_API_KEY` (Bearer) or `SMTP_USER` / `SMTP_PASSWORD`; deduplicated via `public.email_notifications` | **Code Ready** *(defaults to `EMAIL_PROVIDER=disabled` in dev; activated via env vars)* | [notifications.py](../../../src/backend/services/notifications.py), [.env.example](../../../src/backend/.env.example) |
| **External Scheduler / Cron** | Inbound `Scheduler -> Backend` (`POST /api/internal/jobs/deadline-sweep`, `POST /api/internal/jobs/notifications-dispatch`) | `X-Cron-Secret` header verified with `hmac.compare_digest`; default fallback blocked in `staging` & `production` | **Code Ready** *(endpoint implemented; external cron trigger configured at staging deployment `D1`)* | [internal_jobs.py](../../../src/backend/routers/internal_jobs.py), [deadline_sweep.py](../../../src/backend/services/deadline_sweep.py) |

---

### 1.4. Key Architectural & Security Boundaries

1. **No Direct SQL Connections from Application Containers:** Both Next.js and FastAPI communicate with Supabase strictly over **HTTPS** (GoTrue `/auth/v1/*`, PostgREST `/rest/v1/*`, and Storage `/storage/v1/*`), keeping the architecture stateless and serverless-friendly.
2. **Default User-JWT + RLS Path:** All ordinary user and Admin CRUD flows forward the caller's Supabase Bearer JWT (`Authorization: Bearer <token>`) to PostgREST so PostgreSQL RLS policies enforce ownership, Dual-Role isolation (`active_role = 'learner' | 'tutor'`), and Admin privileges (`is_admin = true`).
3. **Strictly Isolated `service_role` Boundary:** `SUPABASE_SERVICE_ROLE_KEY` exists **only** inside [privileged_supabase.py](../../../src/backend/services/privileged_supabase.py) on the Backend API container and is restricted to 4 privileged server-side tasks: inbound payment webhooks, deadline/reconciliation sweeps, X5 email outbox dispatch, and generating short-lived (`120s`) Signed URLs for private `insurance-evidence` objects *after* User-JWT RLS verification.
4. **Resilient Auth Fallback:** [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx) prefers FastAPI (`/api/auth/me`, `PATCH /api/account/role`) with distinct fallback semantics: `fetchProfile()` falls back to a direct Supabase PostgREST `profiles` read when `/api/auth/me` fails on a network error or returns a non-2xx HTTP status; by contrast, `executeRoleSwitch()` in [accountMutation.ts](../../../src/frontend/src/lib/accountMutation.ts) returns the Backend error directly on non-2xx HTTP responses (`401`/`403`/`5xx`) and falls back to a direct Supabase PostgREST `profiles` update **only** in the `catch` block when the Backend is unreachable (with PostgreSQL `CHECK` constraint `profiles_authorized_role` and RLS enforcing the exact same authorization rules).

---

## 2. C4 Model Level 3 — Consolidated Frontend & Backend Component Diagrams

> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

### 2.1. Frontend Container — Unified Component Diagram (Next.js 15 App Router)

> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

*(To be assembled during Section C synchronization from `C2`, `C3`, `C4`, Auth/Shared Shell, and `UC-24`/`UC-25` UI components on `main`.)*

### 2.2. Backend Container — Unified Component Diagram (FastAPI REST API)

> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

*(To be assembled during Section C synchronization from `C2`, `C3`, `C4`, Auth/RBAC dependencies, `routers/ai_assistant.py`, `routers/tutor_cv.py`, and shared Supabase/External service adapters on `main`.)*

---

## 3. Domain Component Map Input: Tuition Request & Tutor Search (`C2`)

> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

> **Source Scope:** Integrated Tuition Request, Class Board, and non-rate Tutor Search implementation on `main`, aligned with `src/specs/003-tuition-requests` and 13 SQL migrations through `20261202150000_harden_tuition_schedule_and_unit_rules.sql`. Merging into `main` and passing local tests do not verify staging deployment or live authenticated flows.<br/>
> **Ownership:** Quang Hiển owns Authentication and shared shell/layout (`UC-01`–`UC-06`, `UC-26`). Anh Võ owns `UC-12`–`UC-16` search extensions, tuition requests, applications, and candidate selection. Trọng Nhân owns Tutor onboarding, profile verification, and `UC-11` teaching calendar. Thúy Hiền owns `UC-17a` schedule reporting, fee settlement, insurance, and `UC-25` AI CV generation.

### 3.1. Tuition Domain Boundary, Shared Dependencies & Hosting Context

At C4 Level 2, the **Tuition Request & Tutor Search** module spans three runtime containers without introducing any separate infrastructure node:

1. **Web Frontend Container (`Next.js 15` App Router — `src/frontend`):** Serves public Tuition routes (`/classes`, `/classes/[id]`), inherited Tutor routes (`/tutors`, `/tutors/[id]`) with Tuition search/UI extensions, and authenticated workspace routes (`/requests`, `/requests/new`, `/requests/[id]/applications`, `/applications`). Reuses navigation (`Header.tsx`, `navigation.ts`), authentication (`AuthContext`, `PrivateArea`, `SignInRequired`, `lib/supabase.ts`), and shared UI primitives (`Dialog`, `AvatarImage`, `globals.css` tokens / `shared-button`).
2. **Backend API Container (`FastAPI` — `src/backend`):** `main.py` configures `CORSMiddleware` (`GET, PATCH, POST, DELETE, OPTIONS`), manages `httpx.AsyncClient` (`app.state.supabase`), and mounts the three Tuition routers (`tuition_requests.py`, `classes.py`, `applications.py`) alongside the inherited `tutor_profiles.py` router (owned by Nhân; Tuition extends `GET /api/tutors` and `list_public_tutors`/`get_public_tutor_detail`). Tuition uses shared guards from `dependencies/auth.py` (**`LearnerAccount`**, **`VerifiedTutorAccount`**, **`Authenticated`**) and its own **`services/supabase_proxy.py`** (`auth_headers`, `raise_for_supabase_error`, no `service_role`). These are distinct from Tutor's `services/tutor_credentials.py` and Bookings/Insurance's `services/supabase_client.py` / `services/privileged_supabase.py`.
3. **Database & Auth Container (`Supabase PostgreSQL / PostgREST / GoTrue`):** Enforces ownership through RLS and four atomic Tuition `SECURITY DEFINER` RPCs (`publish_tuition_request`, `select_tuition_candidate`, `withdraw_tuition_application`, `close_tuition_request`), supplies public Tutor/Auth views (`public_tutors`, `public_tutor_identities`), and exposes downstream state from Hiền's module (`class_engagements`, `get_released_engagement_contact`).

**Deployment & Review Boundary:** The frontend and backend run as separate Vercel projects (`https://tutorbridge-web-chi.vercel.app` and `https://tutorbridge-api-lake.vercel.app`) backed by Supabase Cloud. Local unit, component, build, and PGlite checks are recorded in [Tuition quickstart](../../../src/specs/003-tuition-requests/quickstart.md). Public read-only staging checks are tracked separately in `D2`; live authenticated acceptance and external provider activation remain unverified.

---

### 3.2. Frontend Container — Tuition Component Diagram (C4 Level 3)

```mermaid
%%{init: {"flowchart": {"subGraphTitleMargin": {"top": 10, "bottom": 40}}}}%%
flowchart TB
    subgraph Actors["External Actors"]
        VISITOR["Visitor / Learner / Tutor<br/>(Web Browser)"]
    end

    subgraph FE["Next.js Frontend Container"]
        subgraph Shell["Shared Navigation, Auth & UI"]
            HDR["Header.tsx & navigation.ts<br/>(/tutors, /classes, /tutors/schedule, role nav)"]
            AUTH_CTX["context/AuthContext.tsx & lib/supabase.ts<br/>(Session JWT, profile, role mode)"]
            AUTH_GUARD["components/auth/PrivateArea.tsx &<br/>SignInRequired.tsx<br/>(Route, sign-in & active_role guards)"]
            UI_SHARED["components/ui/*<br/>Dialog, AvatarImage,<br/>app/globals.css shared-button"]
        end

        subgraph Routes["App Router Pages (src/app)"]
            RT_HOME["/ (Homepage)"]
            RT_TUTORS["/tutors, /tutors/id<br/>(Inherited base from Nhân;<br/>Tuition search extensions, no nested main)"]
            RT_CLASS["/classes, /classes/id<br/>(Tuition)"]
            RT_REQ["/requests, /requests/new,<br/>/requests/id/applications<br/>(Tuition)"]
            RT_APP["/applications<br/>(Tuition)"]
        end

        subgraph TutorSearchExt["Extended Public Tutor UI (src/components/tutors)"]
            COMP_TUTOR["PublicTutorDirectory.tsx &<br/>PublicTutorDetail.tsx & StatusBadge.tsx<br/>(Inherited base + Tuition filters/URL/scroll/return context)"]
        end

        subgraph TuitionViews["Tuition Feature UI (src/components/{home,requests,classes,applications})"]
            COMP_HOME["HomeMarketplace.tsx<br/>(Bounded public previews, Trust Bar,<br/>protected entry via SignInRequired)"]
            COMP_WIZ["TuitionRequestWizard.tsx<br/>(3-step UC-14 wizard, fixed/flexible<br/>schedule, inline focusable error summary, idempotent key)"]
            COMP_MYREQ["MyRequestsList.tsx<br/>(Owned requests, close dialog,<br/>/bookings reopen link)"]
            COMP_QUEUE["CandidateQueueView.tsx<br/>(UC-16 queue, reserves, select dialog,<br/>from=applications back to /tutors/id, /bookings link)"]
            COMP_BOARD["PublicClassBoard.tsx &<br/>PublicClassDetail.tsx<br/>(UC-15 class search/filter & Tutor apply)"]
            COMP_APPS["MyApplicationsList.tsx<br/>(Tutor applications, withdraw dialog,<br/>conditional read-only transaction link)"]
        end

        subgraph Clients["Domain Helpers & API Clients"]
            LEAVE_GUARD["useWizardLeaveGuard.ts + wizardLeaveGuard.ts<br/>(In-memory draft leave confirmation;<br/>Navigation API recovery / warning fallback)"]
            LIB_TUITION["lib/tuition/{api,constants,formatters}.ts<br/>(TuitionApiError, normalizeSubject/Area,<br/>4-week estimate, schedule/unit helpers, fetch client)"]
            LIB_TUTORS["lib/tutors/{api,types,requestRace}.ts<br/>(listPublicTutors, getPublicTutorDetail,<br/>AbortController race guard)"]
        end

        EXT_FE["Downstream External Routes (Not Modified by Tuition)<br/>/transactions/engagementId and /bookings (Hiền),<br/>/tutors/schedule (UC-11 Nhân)"]
    end

    subgraph Backend["FastAPI Backend & Auth"]
        BE_API["FastAPI Backend API<br/>/api/requests/*, /api/classes/*,<br/>/api/applications/*, /api/tutors/*"]
        SB_AUTH["Supabase Auth (GoTrue)<br/>getSession() Access Token"]
    end

    VISITOR -->|"Navigates via Header"| HDR
    VISITOR --> RT_HOME & RT_TUTORS & RT_CLASS & RT_REQ & RT_APP

    RT_HOME --> COMP_HOME
    COMP_HOME --> LIB_TUITION & LIB_TUTORS & AUTH_CTX & UI_SHARED
    COMP_WIZ --> LEAVE_GUARD
    RT_TUTORS --> COMP_TUTOR
    RT_CLASS --> COMP_BOARD
    RT_REQ --> COMP_WIZ & COMP_MYREQ & COMP_QUEUE
    RT_APP --> COMP_APPS

    COMP_HOME & COMP_BOARD & COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_APPS --> AUTH_GUARD
    COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_BOARD & COMP_APPS --> AUTH_CTX
    COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_BOARD & COMP_APPS --> UI_SHARED
    COMP_TUTOR --> UI_SHARED

    COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_BOARD & COMP_APPS --> LIB_TUITION
    COMP_TUTOR --> LIB_TUTORS
    LIB_TUTORS -.->|"Reuses normalized grade/subject/area"| LIB_TUITION

    COMP_APPS -.->|"Read-only /transactions/engagementId; destination authorizes"| EXT_FE
    COMP_QUEUE & COMP_MYREQ -.->|"Navigation link / status boundary"| EXT_FE
    LIB_TUITION & LIB_TUTORS -->|"getSession() Bearer JWT (lib/supabase.ts)"| SB_AUTH
    AUTH_CTX --> SB_AUTH
    LIB_TUITION & LIB_TUTORS -->|"HTTPS JSON (cache: no-store)"| BE_API
```

#### 3.2.1. Frontend Component Responsibilities & Shared Reuse

| Component | Source File(s) | Owner / Origin | Responsibility & Key Relationships |
| :--- | :--- | :---: | :--- |
| **Shared Navigation Shell** | `components/navigation/Header.tsx`, `navigation.ts` | Shared + Tuition nav wiring | Routes Guest/Learner `Find Tutors` → `/tutors` and `Class Board` → `/classes`, preserves Tutor `Teaching Calendar` → `/tutors/schedule` (`UC-11`), and computes `isNavItemActive` for `aria-current="page"`. |
| **Shared Auth & UI Primitives** | `context/AuthContext.tsx`, `lib/supabase.ts`, `components/auth/{PrivateArea,SignInRequired}.tsx`, `components/ui/{Dialog,AvatarImage}.tsx` | Shared (`main`) | `PrivateArea` enforces sign-in and active role guards across `/requests*` and `/applications`; `SignInRequired` guards protected entry points from `HomeMarketplace` and `PublicClassDetail`; `Dialog` backs close/apply/withdraw/select confirmations; `AvatarImage` renders verified tutor photos. |
| **Tutor App Router & Search UI** | `app/tutors/page.tsx`, `app/tutors/[id]/page.tsx`, `components/tutors/{PublicTutorDirectory,PublicTutorDetail,StatusBadge}.tsx` | Base: Nhân; Extended: Tuition | Removes nested `<main>` (keeping root `layout.tsx` `<main>`). Extends directory with `q`, `subject`, `grade`, `gender`, `school`, `area`, `format` filters, `10`/page pagination, URL/scroll restoration, `latestFiltersRef` race protection, neutral gender & non-synthesized review states, and `from=applications&requestId=...` queue return context. |
| **Homepage Marketplace** | `app/page.tsx`, `components/home/HomeMarketplace.tsx` | Võ | Loads up to three public Tutor and class previews independently of auth resolution, with loading, error, retry, and empty states. Links real public IDs to profile and class detail pages, displays four static Trust Bar commitments, and preserves `/tutor/profile` or `/requests/new` redirects on protected entry points without local demo publishing or in-app trial booking. |
| **Wizard Leave Guard** | `lib/tuition/useWizardLeaveGuard.ts`, `lib/tuition/wizardLeaveGuard.ts` | Võ | Protects unsaved in-memory drafts during same-tab navigation and browser history changes: cancelling retains form data and focus, while confirming allows a single exit. When the browser lacks Navigation API support, the form stays editable with a status notice and standard link/`beforeunload` protection. |
| **TuitionRequestWizard** | `app/requests/new/page.tsx`, `components/requests/TuitionRequestWizard.tsx` | Võ | `UC-14` 3-step Learner wizard supporting `fixed` slots matching `session_minutes` and `flexible` availability windows, public/private address separation, 4-week tuition estimates (`price_unit = "session"`), `publication_key` idempotent recovery, and an inline focusable error summary (`errorSummaryRef`). |
| **MyRequestsList** | `app/requests/page.tsx`, `components/requests/MyRequestsList.tsx` | Võ | Lists Learner-owned requests, triggers closure via `Dialog` (`PATCH /api/requests/{id}/close`), and links eligible post-match reopen cases to Hiền's `/bookings`. |
| **CandidateQueueView** | `app/requests/[id]/applications/page.tsx`, `components/requests/CandidateQueueView.tsx` | Võ | `UC-16` owner candidate queue showing selected and `pending` reserve applicants, links applicant profiles via `/tutors/[id]?from=applications&requestId=...`, confirms selection (`POST /api/requests/{id}/select`), displays released contacts returned by the Insurance RPC, and links to `/bookings` (`UC-17a`). |
| **PublicClassBoard & PublicClassDetail** | `app/classes/page.tsx`, `app/classes/[id]/page.tsx`, `components/classes/{PublicClassBoard,PublicClassDetail}.tsx` | Võ | `UC-15` public board (`/classes`) and class detail (`/classes/[id]`) with privacy filtering, viewer eligibility evaluation (`GET /api/classes/{id}/viewer-state`), and verified Tutor apply dialog (`POST /api/classes/{id}/apply`). |
| **MyApplicationsList** | `app/applications/page.tsx`, `components/applications/MyApplicationsList.tsx` | Võ | Displays six statuses (`pending`, `selected`, `trial_scheduled`, `assigned`, `withdrawn`, `closed_unselected`) and supports withdrawal via `DELETE /api/applications/{id}`. Shows the read-only “Xem kết nối lớp học” link to `/transactions/{engagementId}` only for selected, trial, or assigned applications with a server-returned engagement ID and active status; cancelled, unknown, or missing states show no link. Authorization and financial/reporting actions remain governed by the destination module. |
| **Domain Helpers & API Clients** | `lib/tuition/{api,constants,formatters}.ts`, `lib/tutors/{api,types,requestRace}.ts` | Shared + Tuition | `lib/tuition/api.ts` exposes `publishTuitionRequest`, `reconcileRequestByPublicationKey`, `fetchMyTuitionRequests`, `closeTuitionRequest`, `fetchPublicClasses`, `fetchPublicClassDetail`, `fetchClassViewerState`, `applyToClass`, `fetchMyApplications`, `withdrawApplication`, `fetchCandidateQueue`, `selectCandidate`; `constants.ts` supplies shared `normalizeSubjectName` & `normalizeAreaName`; `lib/tutors/` adds `listPublicTutors`, `getPublicTutorDetail`, and `createLatestRequestController`. |

---

### 3.3. Backend Container — Tuition Component Diagram (C4 Level 3)

```mermaid
%%{init: {"flowchart": {"subGraphTitleMargin": {"top": 10, "bottom": 40}}}}%%
flowchart TB
    subgraph Caller["Frontend / HTTP Client"]
        FE_CLIENT["Next.js Frontend<br/>(HTTPS JSON + Bearer JWT)"]
    end

    subgraph BE["Backend API Container — FastAPI (src/backend)"]
        APP_MAIN["main.py<br/>CORS Middleware (GET/PATCH/POST/DELETE/OPTIONS)<br/>app.state.supabase httpx.AsyncClient"]
        AUTH_DEP["dependencies/auth.py<br/>LearnerAccount, VerifiedTutorAccount, Authenticated<br/>(User-JWT + role/verification check, private no-store)"]
        SB_PROXY["services/supabase_proxy.py<br/>auth_headers() & raise_for_supabase_error()<br/>(Tuition User-JWT proxy, zero service_role)"]
        VAL_MOD["services/tuition_validation.py<br/>validate_and_normalize_create_payload,<br/>compute_four_week_estimate"]
        OTHER_PROXY["Other Module Helpers (Outside Tuition)<br/>services/tutor_credentials.py (Tutor)<br/>services/supabase_client.py + privileged_supabase.py (Insurance)"]

        subgraph Routers["APIRouters (src/backend/routers)"]
            R_REQ["routers/tuition_requests.py<br/>(LearnerAccount)<br/>POST /api/requests, GET /mine,<br/>GET /by-publication/{key}, PATCH /{id}/close,<br/>GET /{id}/applications, POST /{id}/select"]
            R_CLASS["routers/classes.py<br/>(Public + Authenticated + VerifiedTutorAccount)<br/>GET /api/classes, GET /{id},<br/>GET /{id}/viewer-state, POST /{id}/apply"]
            R_APP["routers/applications.py<br/>(Authenticated + require_tutor_mode)<br/>GET /api/applications/mine,<br/>DELETE /api/applications/{id}"]
            R_TUTOR["routers/tutor_profiles.py (Base: Nhân)<br/>Tuition extends GET /api/tutors &<br/>GET /api/tutors/{profile_id} only"]
        end

        subgraph Schemas["Pydantic v2 Validation (src/backend/schemas)"]
            S_TUITION["tuition_common.py, tuition_requests.py,<br/>classes.py, candidate_queue.py, applications.py"]
            S_TUTOR["tutor_profiles.py<br/>(GradeLevel enum + PublicTutorSummary)"]
        end

        subgraph Services["Domain Services (src/backend/services)"]
            SVC_REQ["services/tuition_requests.py"]
            SVC_QUEUE["services/candidate_queue.py"]
            SVC_CLASS["services/classes.py"]
            SVC_APP["services/applications.py"]
            SVC_TUTOR["services/tutor_profiles.py<br/>(list_public_tutors & get_public_tutor_detail)"]
        end
    end

    subgraph DB["Supabase Managed Platform (GoTrue, PostgREST, PostgreSQL)"]
        GO_AUTH["GoTrue /auth/v1/user + profiles"]
        VIEW_TUTORS["Views (Tutor/Auth)<br/>public_tutors, public_tutor_identities"]
        TBL_TUITION["Tuition RLS Tables<br/>tuition_requests, tuition_request_private_details,<br/>availability_slots, class_applications, tuition_request_events"]
        TBL_EXT["External Read Refs<br/>tutor_profiles, class_engagements"]
        RPC_TUITION["Tuition SECURITY DEFINER RPCs<br/>publish_tuition_request(), select_tuition_candidate(),<br/>withdraw_tuition_application(), close_tuition_request()"]
        RPC_EXT["External Read RPC (Insurance)<br/>get_released_engagement_contact()"]
    end

    FE_CLIENT -->|"HTTPS /api/*"| APP_MAIN
    APP_MAIN --> R_REQ & R_CLASS & R_APP & R_TUTOR

    R_REQ -->|"LearnerAccount"| AUTH_DEP
    R_REQ --> S_TUITION & SVC_REQ & SVC_QUEUE

    R_CLASS --> S_TUITION & SVC_CLASS
    R_CLASS -->|"Authenticated / VerifiedTutorAccount"| AUTH_DEP

    R_APP -->|"Authenticated"| AUTH_DEP
    R_APP --> S_TUITION & SVC_APP
    R_TUTOR --> S_TUTOR & SVC_TUTOR

    AUTH_DEP -->|"Verifies Bearer JWT + tutor_profiles"| GO_AUTH
    SVC_REQ & SVC_CLASS & SVC_APP --> VAL_MOD
    SVC_REQ & SVC_QUEUE & SVC_CLASS & SVC_APP -->|"auth_headers & raise_for_supabase_error"| SB_PROXY
    SVC_TUTOR -->|"Anonymous approved-profile projection"| VIEW_TUTORS
    SVC_TUTOR -.->|"Private Tutor operations only"| OTHER_PROXY

    SB_PROXY -->|"GET public views"| VIEW_TUTORS
    SB_PROXY -->|"RLS CRUD"| TBL_TUITION
    SB_PROXY -->|"Read-only status/eligibility"| TBL_EXT
    SB_PROXY -->|"POST /rest/v1/rpc/*"| RPC_TUITION
    SVC_QUEUE -->|"Read released contact via SB_PROXY"| RPC_EXT
```

#### 3.3.1. Backend Component Responsibilities & Relationships

| Component | Source File | Owner / Origin | Responsibility & Key Relationships |
| :--- | :--- | :---: | :--- |
| **FastAPI App & Auth Guards** | `main.py`, `dependencies/auth.py` | Shared (`main`) | Initializes shared `app.state.supabase` (`SUPABASE_URL` + publishable/anon key), enables `DELETE` in CORS, and resolves typed guards from caller Bearer JWT: **`LearnerAccount`** (`require_learner_context`: `active_role == 'learner'`), **`VerifiedTutorAccount`** (`require_verified_tutor_context`: `is_tutor=true`, `active_role='tutor'`, verified `tutor_profiles`), and **`Authenticated`** (`get_auth_context`, setting `Cache-Control: private, no-store`). |
| **Tuition Supabase Proxy & Validation** | `services/supabase_proxy.py`, `services/tuition_validation.py` | Võ | `supabase_proxy.py` provides **`auth_headers()`** (User Bearer JWT, zero `service_role`) and **`raise_for_supabase_error()`** (`SUPABASE_ERROR_MAP` mapping PostgREST/RPC errors cleanly to HTTP `401`/`403`/`404`/`409`/`422`/`503`). `tuition_validation.py` validates `fixed`/`flexible` schedule and unit rules, public/private address separation, and 4-week estimates. Distinct from Tutor's `services/tutor_credentials.py` and Insurance's `services/supabase_client.py` + `services/privileged_supabase.py`. |
| **Tuition Requests Router & Services** | `routers/tuition_requests.py`, `services/tuition_requests.py`, `services/candidate_queue.py`, `schemas/{tuition_requests,candidate_queue,tuition_common}.py` | Võ | Injects **`LearnerAccount`** on all endpoints for `UC-14` (`POST /api/requests`, `GET /mine`, `GET /by-publication/{key}`, `PATCH /{id}/close`) and `UC-16` (`GET /{id}/applications`, `POST /{id}/select`). Calls `supabase_proxy.py` and joins `public_tutors`, `public_tutor_identities`, `class_engagements`, and `get_released_engagement_contact` without leaking private Tutor credentials or un-released contacts. |
| **Classes & Apply Router & Service** | `routers/classes.py`, `services/classes.py`, `schemas/classes.py` | Võ | Handles `UC-15` public board (`GET /api/classes`, `GET /api/classes/{id}`), eligibility precheck (`GET /{id}/viewer-state` using **`Authenticated`**), and application submission (`POST /{id}/apply` using **`VerifiedTutorAccount`**, matching `proposed_rate_unit` to class `price_unit`) via `supabase_proxy.py`. |
| **Applications Router & Service** | `routers/applications.py`, `services/applications.py`, `schemas/applications.py` | Võ | Injects **`Authenticated`** + service-level `require_tutor_mode` (`is_tutor` & `active_role == 'tutor'`) and sets `private, no-store` for `GET /api/applications/mine` (hydrating `class_engagements` read-only) and `DELETE /api/applications/{id}` (`withdraw_tuition_application`) via `supabase_proxy.py`. |
| **Public Tutor Search Extension** | `routers/tutor_profiles.py`, `services/tutor_profiles.py`, `schemas/tutor_profiles.py` | Base: Nhân; Extended: Tuition | Public discovery endpoints require no authentication dependency and query the approved public view through the configured Supabase client. Private Tutor endpoints separately use `Authenticated` and credential helpers. Tuition extends only `GET /api/tutors` (`list_public_tutors`) and `GET /{profile_id}` (`get_public_tutor_detail`) importing `normalize_subject_name`/`normalize_area_name` (`schemas/tuition_common.py`), `school`, 14-enum `GradeLevel`, and `limit=10`; leaves Nhân's onboarding, profile revision, schedule (`UC-11`), and admin routes untouched. |

---

### 3.4. Database Objects & Cross-Domain Integration Map

| Database Object | Type | Ownership & Migration Baseline | Purpose in Tuition Module |
| :--- | :---: | :--- | :--- |
| `public.public_tutors`, `public.public_tutor_identities` | Security-Barrier Views | Tutor / Auth (`20261116090000`, `20261129100000`, `20261130100000`) | Supplies approved public tutor directory cards, profile details (with `approved_gender` and deprecated/omitted desired rate per `main`), and candidate names/avatars. |
| `public.tuition_requests`, `public.tuition_request_private_details`, `public.availability_slots` | RLS Tables | Tuition (`20261126091000`, `20261128090000`, `20261202150000`) | Stores public class request metadata (`needs_spec_review = false` gate), owner-only `full_address`, and Learner official `fixed`/`flexible` schedule slots. |
| `public.class_applications` | RLS Table | Tuition (`20261126091000`, `20261129110000`, `20261202150000`) | Stores one application per `(request_id, tutor_id)`, enforces partial unique `applications_one_active_candidate`, and links cleanly to Insurance `class_engagements`. |
| `public.tuition_request_events` | Outbox Table | Tuition (`20261126091000`) | Records domain events (`tuition_request_published`, `candidate_selected`, etc.) for `X5` email notifications (`email_notifications` deduplication). |
| `public.tutor_profiles`, `public.class_engagements`, `get_released_engagement_contact()` | External Tables / RPC | Tutor (`Nhân`) & Insurance (`Hiền`) | Read-only checks for Tutor verification eligibility (`classes.py`), engagement status hydration (`applications.py`, `candidate_queue.py`), and post-settlement contact release (`candidate_queue.py`). |
| `publish_tuition_request()`, `select_tuition_candidate()`, `withdraw_tuition_application()`, `close_tuition_request()` | `SECURITY DEFINER` RPCs | Tuition (`20261126091000`, `20261129110000`, `20261202150000`) | Executes atomic request publishing (`publication_key` idempotency), candidate selection + conflict validation (`guard_tuition_application`), withdrawal, and recruitment closure with caller JWT context. |

---

### 3.5. Current Policy, Data-Layer Enforcement & Verification Limits

1. **Public Tutor policy:** Tutor profiles and `UC-12`/`UC-13` search intentionally omit Tutor pricing and pricing-duration fields. Public gender displays “Chưa cung cấp” when absent and “Không muốn chia sẻ” for `prefer_not_to_say`, and ratings are never fabricated.
2. **Request schedule and billing:** New requests use `price_unit = 'session'`, a single uniform `session_minutes`, and `budget × sessions_per_week × 4` for the 4-week tuition estimate. Fixed slots must share the same duration; flexible windows define weekly availability capacity rather than extra payable lessons. Legacy hourly records remain readable without conversion.
3. **Migration 13 enforcement:** `20261202150000_harden_tuition_schedule_and_unit_rules.sql` enforces uniform fixed-slot durations, session-based defaults and publication fallbacks, and application rate-unit parity. Flexible capacity uses `sum(floor(window_minutes / session_minutes))`, allowing multiple sessions within a wide window.
4. **Downstream integration boundary:** Application navigation to `/transactions/{engagementId}` is conditional and read-only; RLS and the destination module govern eligibility and financial actions. Creating an engagement via `POST /api/transactions/from-application/{application_id}` belongs to the Insurance/Transactions module, and `/bookings` links do not implement schedule reporting or assignment.
5. **Recorded local verification:** [Quickstart](../../../src/specs/003-tuition-requests/quickstart.md) records 82 backend tests, 56 Vitest component tests, 9 frontend unit tests, 3 lifecycle tests, 20 SQL/RLS checks, and a 27-page production build. These recorded local checks cover the Tuition implementation and do not establish the live state of shared Supabase or staging.
6. **Open live verification:** Shared Supabase migration checks, authenticated Tuition and non-rate Tutor discovery acceptance, live SePay webhooks, Gemini API availability, and email delivery remain pending runtime verification.

---

## 4. Domain Component Map Input: Tutor Profile, Academic Verification & Read-Only Schedule (`C3`)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

> **Scope:** Frontend components, backend APIs/services, database/storage boundaries, and search-related data flows for Tutor Onboarding, Verification, Two-Tier Profile, and Read-Only UTC+7 Schedule (`UC-07`–`UC-11`, `/tutors`, `/tutors/[id]`). Adjacent implemented AI Tutor CV generation (`UC-25`) is noted at the boundary; not-yet-integrated Tuition & Tutor Search (`UC-12`–`UC-16`) and AI Search Assistant (`UC-24`) consumers are separated in Section 4 and Section 6.

### 4.1. Tutor Domain Boundary & Container Context

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

At C4 Level 2, the Tutor domain spans three containers:

1. **Web Frontend (`Next.js 15` App Router, React 19, TypeScript, Tailwind CSS, Zod):** Serves public discovery (`/tutors`, `/tutors/[id]`) and authenticated Tutor/Admin workspaces (`/tutors/register`, `/verification-status`, `/tutor/profile`, `/tutors/schedule`, `/admin?view=verification`). Communicates with FastAPI over `HTTPS` JSON / `multipart/form-data` (`cache: "no-store"`) via [`lib/tutors/api.ts`](../../../src/frontend/src/lib/tutors/api.ts) — omitting JWT on public discovery (`GET /api/tutors`, `GET /api/tutors/{profile_id}`) and attaching Supabase `Bearer` JWT on protected Tutor/Admin endpoints — while [`AuthContext`](../../../src/frontend/src/context/AuthContext.tsx) and SSR [`middleware.ts`](../../../src/frontend/src/middleware.ts) integrate with Supabase Auth (including PostgREST `profiles.is_admin` checks in `middleware.ts` and profile/role fallback in `AuthContext`).
2. **Backend API (`Python 3.11+`, FastAPI, Pydantic v2, `httpx`):** Mounts [`routers/tutor_profiles.py`](../../../src/backend/routers/tutor_profiles.py) (19 endpoints under `/api/tutors/*`, CORS-safe `GET`/`POST`/`PATCH`) in [`main.py`](../../../src/backend/main.py). Enforces JWT/role guards, upload rate limits & magic-byte/SHA-256 checks, PostgREST search pushdown, and UTC+7 schedule projection. Queries `public.public_tutors` using `SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_ANON_KEY` (no user JWT) for the 2 public discovery endpoints, and forwards the caller `Bearer` JWT with that key over `HTTPS` to Supabase for all 17 protected endpoints (zero `service_role` in Tutor flows).
3. **Database, Auth & Storage (`Supabase PostgreSQL 15+`, PostgREST, GoTrue, Storage):** Persists Tutor RLS tables, exposes PII-filtered security-barrier views (`public_tutors`, `public_tutor_identities`, `tutor_schedule_overview`), executes `SECURITY DEFINER` Admin RPCs and `SECURITY INVOKER` workflow RPCs, and stores private proofs in `tutor-credentials` (`public = false`).

---

### 4.2. Frontend Container — Tutor Component Diagram (C4 Level 3)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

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
    LIB_TUTOR -->|"HTTPS JSON / Multipart (no-store;<br/>Bearer JWT on protected APIs;<br/>no JWT on public discovery)"| BE
```

| Component Group | Responsibility & Key Interactions | Code Files |
| :--- | :--- | :--- |
| Public routes & discovery (`PublicTutorDirectory`, `PublicTutorDetail`) | Serve `/tutors` and `/tutors/[id]`; filter verified tutors (`q`, `subject`, `gender`, `teaching_format`, `limit=20`) with `createLatestRequestController` (`AbortController`) to prevent stale race conditions; render approved fields without PII or rates. | [`tutors/page.tsx`](../../../src/frontend/src/app/tutors/page.tsx), [`tutors/[id]/page.tsx`](../../../src/frontend/src/app/tutors/[id]/page.tsx), [`PublicTutorDirectory.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDirectory.tsx), [`PublicTutorDetail.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDetail.tsx) |
| Onboarding & status (`TutorRegistrationWizard`, `VerificationStatusView`) | 5-step registration & rejected-application resubmission (`UC-07`, `UC-07.1`) for `student` (school and university students, `"Học sinh / sinh viên"`) and `professional` (teachers and working professionals) with mandatory front/back CCCD, group-specific credentials, Zod `step1Schema`–`step3Schema` & `validateStep4Credentials`; displays `pending`/`approved`/`rejected` decisions and evidence receipts (`UC-08`). | [`tutors/register/page.tsx`](../../../src/frontend/src/app/tutors/register/page.tsx), [`verification-status/page.tsx`](../../../src/frontend/src/app/verification-status/page.tsx), [`TutorRegistrationWizard.tsx`](../../../src/frontend/src/components/tutors/TutorRegistrationWizard.tsx), [`VerificationStatusView.tsx`](../../../src/frontend/src/components/tutors/VerificationStatusView.tsx) |
| Verified profile & schedule (`TutorProfileWorkspace`, `TutorScheduleCalendar`) | Two-tier edit (`UC-10`: immediate `teaching_formats`/`teaching_areas`/`is_public` vs reviewed academic revision + supplemental proof) with `/tutor/ai-cv` CTA; UTC+7 weekly grid (`UC-11`), `monitoring`/`ended` filter, overlap warnings, `buildWeekOverlays`, and `"Báo lịch học"` modal listing `reportable_classes` (released contact, unreported, active monitoring, non-cancelled, excluding prepaid fixed classes) and handing off to `/bookings/[engagementId]/schedule-report` (`UC-17a`). | [`tutor/profile/page.tsx`](../../../src/frontend/src/app/tutor/profile/page.tsx), [`tutors/schedule/page.tsx`](../../../src/frontend/src/app/tutors/schedule/page.tsx), [`TutorProfileWorkspace.tsx`](../../../src/frontend/src/components/tutors/TutorProfileWorkspace.tsx), [`TutorScheduleCalendar.tsx`](../../../src/frontend/src/components/tutors/TutorScheduleCalendar.tsx) |
| Admin verification (`AdminVerificationPortal`) | Mounted at `/admin?view=verification` (`UC-09`, `UC-09.1`); lists `initial` and `revision` queues, previews private credentials, and submits idempotent approve/reject actions with `review_version`. | [`admin/page.tsx`](../../../src/frontend/src/app/admin/page.tsx), [`AdminVerificationPortal.tsx`](../../../src/frontend/src/components/tutors/AdminVerificationPortal.tsx) |
| Evidence & UX primitives | Multi-file upload/deactivate (`10 MB`, `PDF`/`PNG`/`JPEG`), 120s signed-URL preview, policy modal, `StatusBadge`/`TutorSkeleton`, network-timeout reconciliation banner, unsaved-change guard, and `prefers-reduced-motion` CSS. | [`CredentialUploader.tsx`](../../../src/frontend/src/components/tutors/CredentialUploader.tsx), [`CredentialPreviewDialog.tsx`](../../../src/frontend/src/components/tutors/CredentialPreviewDialog.tsx), [`TutorPolicyDialog.tsx`](../../../src/frontend/src/components/tutors/TutorPolicyDialog.tsx), [`StatusBadge.tsx`](../../../src/frontend/src/components/tutors/StatusBadge.tsx), [`UncertainOutcomeBanner.tsx`](../../../src/frontend/src/components/tutors/UncertainOutcomeBanner.tsx), [`UnsavedChangesDialog.tsx`](../../../src/frontend/src/components/tutors/UnsavedChangesDialog.tsx), [`tutor-motion.css`](../../../src/frontend/src/components/tutors/tutor-motion.css) |
| Tutor client library | Typed `fetch` client (`TutorApiError`, `isUncertain`, `502`/`503`/`504` read retry), Zod/DTO types, `sessionStorage` operation recovery, request race controller, and schedule overlap helper. | [`api.ts`](../../../src/frontend/src/lib/tutors/api.ts), [`types.ts`](../../../src/frontend/src/lib/tutors/types.ts), [`recovery.ts`](../../../src/frontend/src/lib/tutors/recovery.ts), [`requestRace.ts`](../../../src/frontend/src/lib/tutors/requestRace.ts), [`scheduleOverlap.ts`](../../../src/frontend/src/lib/tutors/scheduleOverlap.ts) |
| Shared auth & navigation shell | SSR `/admin` guard (`middleware.ts`), session/role gating (`PrivateArea`, `AuthContext`), and role-aware header links. | [`middleware.ts`](../../../src/frontend/src/middleware.ts), [`PrivateArea.tsx`](../../../src/frontend/src/components/auth/PrivateArea.tsx), [`AuthContext.tsx`](../../../src/frontend/src/context/AuthContext.tsx), [`Header.tsx`](../../../src/frontend/src/components/navigation/Header.tsx), [`navigation.ts`](../../../src/frontend/src/components/navigation/navigation.ts) |

---

### 4.3. Backend Container — Tutor Component Diagram (C4 Level 3)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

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

    FE -->|"HTTPS JSON & Multipart<br/>(Bearer JWT on protected APIs;<br/>no JWT on public discovery)"| MAIN
    MAIN --> ROUTER
    ROUTER --> SCHEMA
    ROUTER -->|"17 protected endpoints"| AUTH_DEP
    ROUTER --> SVC_PROF & SVC_CRED & SVC_SCH
    SVC_PROF -->|"Verify staged objects"| SVC_CRED
    SVC_SCH -->|"require_tutor_mode"| SVC_PROF

    AUTH_DEP --> GOTRUE & PG_REST
    SVC_PROF --> PG_REST & PG_RPC
    SVC_CRED --> PG_REST & STORAGE
    SVC_SCH --> PG_REST
```

| Module / API Group | Responsibilities & Endpoints | Guards & Targets | Code Files |
| :--- | :--- | :--- | :--- |
| Entrypoint, auth & schemas | Configures `FRONTEND_ORIGIN` CORS & shared `httpx.AsyncClient` (`main.py`); verifies GoTrue JWT + `email_confirmed_at` + `profiles` flags (`get_auth_context`); validates payloads & Vietnamese `api_error` (`10 MB`, max `15` files). | `Authenticated` dependency; Pydantic v2 | [`main.py`](../../../src/backend/main.py), [`dependencies/auth.py`](../../../src/backend/dependencies/auth.py), [`schemas/tutor_profiles.py`](../../../src/backend/schemas/tutor_profiles.py) |
| Public discovery APIs (2) | `GET /api/tutors` (paginated filter pushdown) and `GET /api/tutors/{profile_id}` (registered last to avoid route shadowing). | Public (`public, max-age=30`) -> `public.public_tutors` | [`routers/tutor_profiles.py`](../../../src/backend/routers/tutor_profiles.py), [`services/tutor_profiles.py`](../../../src/backend/services/tutor_profiles.py) |
| Private credential APIs (3) | `POST /credentials/upload`, `POST /credentials/{id}/signed-url`, `PATCH /credentials/{id}/deactivate`; enforces `20/300s` rate limit, magic-byte sniffing, SHA-256, and 120s signed URLs. | Authenticated / Owner or Admin (`private, no-store`) -> `tutor_credentials` + Storage | [`services/tutor_credentials.py`](../../../src/backend/services/tutor_credentials.py) |
| Onboarding & status APIs (3) | `POST /applications`, `GET /verification-status`, `GET /operations/{operation_id}` for idempotent submission and network-uncertainty reconciliation. | Authenticated non-verified / Owner -> `rpc/submit_tutor_application`, tables | [`services/tutor_profiles.py`](../../../src/backend/services/tutor_profiles.py) |
| Verified profile & revision APIs (3) | `GET /me/profile`, `POST /me/profile/save` (immediate + reviewed changes), `POST /me/revisions/current/credentials` (supplemental proof). | `require_verified_tutor` / `require_tutor_mode` -> `rpc/save_tutor_profile_changes`, `rpc/supplement_tutor_revision_credentials` | [`services/tutor_profiles.py`](../../../src/backend/services/tutor_profiles.py) |
| Read-only schedule API (1) | `GET /me/schedule` projects `Asia/Ho_Chi_Minh` lessons, 30-day `monitoring`/`ended` status, `split_availability_against_lessons`, overlap warnings, and `reportable_classes`. | `require_tutor_mode` -> `public.tutor_schedule_overview` | [`services/tutor_schedule.py`](../../../src/backend/services/tutor_schedule.py) |
| Admin verification APIs (7) | `GET /admin/queue`, `GET /admin/applications/{id}`, `GET /admin/revisions/{id}`, and `POST .../approve`, `.../reject` for initial applications & profile revisions. | `require_admin` -> `rpc/approve_tutor_*`, `rpc/reject_tutor_*` | [`services/tutor_profiles.py`](../../../src/backend/services/tutor_profiles.py) |

---

### 4.4. Search-Related Data Flow & Public Projection

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

Public tutor search in the current implementation flows through three stages:

1. **Moderation & Publication Write Path:** Applications submitted via [`TutorRegistrationWizard.tsx`](../../../src/frontend/src/components/tutors/TutorRegistrationWizard.tsx) (`UC-07`) and reviewed profile edits from [`TutorProfileWorkspace.tsx`](../../../src/frontend/src/components/tutors/TutorProfileWorkspace.tsx) (`UC-10`) require Admin approval in [`AdminVerificationPortal.tsx`](../../../src/frontend/src/components/tutors/AdminVerificationPortal.tsx) (`UC-09`/`UC-09.1`) before updating `approved_*` columns and syncing `approved_gender` on `tutor_profiles`. Immediate-save fields (`teaching_formats`, `teaching_areas`, `is_public`) apply at once; account suspension hides the profile via `sync_tutor_suspension_to_profile`.
2. **Security-Barrier Projection (`public.public_tutors`):** Joins `tutor_profiles` (`is_public = true AND verification_status = 'verified'`) with `public_tutor_identities` (`display_name`, `avatar_url`), exposing **21 public columns** while stripping `hourly_rate_vnd` (deprecated in `20261130100000`), private PII (`declared_full_name`, phone, email), and `tutor_credentials`.
3. **Active Query & Downstream Consumers:** [`PublicTutorDirectory.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDirectory.tsx) (`/tutors`) calls [`listPublicTutors()`](../../../src/frontend/src/lib/tutors/api.ts) -> `GET /api/tutors` -> [`services/tutor_profiles.py`](../../../src/backend/services/tutor_profiles.py) -> PostgREST `/rest/v1/public_tutors` (`Prefer: count=exact`, `Cache-Control: public, max-age=30`), and [`PublicTutorDetail.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDetail.tsx) (`/tutors/[id]`) resolves `GET /api/tutors/{profile_id}`. Downstream search consumers not yet integrated into the active application (Tuition Search & Request `UC-12`/`UC-14` and AI Search Assistant `UC-24`) also target `public.public_tutors` as their shared read contract.

| Search Parameter / Field | Frontend `/tutors` UI | Backend Query & PostgREST Filter (`services/tutor_profiles.py`) | `public.public_tutors` Target |
| :--- | :--- | :--- | :--- |
| Keyword (`q`) | Search input | Strips `* % _ , ( )` -> `or=(display_name.ilike.*q*,approved_institution.ilike.*q*,approved_bio.ilike.*q*)` | `display_name`, `approved_institution`, `approved_bio` |
| Subject & teaching format | Subject & format dropdowns | `approved_subjects=cs.{"<subject>"}`; `teaching_formats=cs.{<format>}` | `approved_subjects`, `teaching_formats` |
| Gender (`gender`) | Gender dropdown | `approved_gender=eq.<gender>` (`male`, `female`, `other`) | `approved_gender` (added in `20261129100000`) |
| Grade level & area | API-ready (no UI dropdown on `/tutors`) | `approved_grade_levels=cs.{<grade_level>}`; `teaching_areas=cs.{"<area>"}` | `approved_grade_levels`, `teaching_areas` |
| Sort & pagination | Page size `20` | `order=verified_at.desc.nullslast`, `limit` (`1..50`), `offset`, `Content-Range` total | `verified_at`, `updated_at` |
| Removed / private fields | Not rendered | No rate filter (`min_rate`/`max_rate` absent); credentials require Owner/Admin JWT + 120s URL | `hourly_rate_vnd` dropped (`20261130100000`); PII & proofs omitted |

---

### 4.5. Database, Storage & Cross-Domain Boundaries

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

| Database / Storage Object | Migration(s) | Purpose & Access Control |
| :--- | :--- | :--- |
| `tutor_applications`, `tutor_profiles`, `tutor_profile_revisions`, `tutor_credentials` | [`20261126090000`](../../../src/supabase/migrations/20261126090000_create_tutor_foundation.sql), [`20261128090000`](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql), [`20261129100000`](../../../src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql), [`20261130100000`](../../../src/supabase/migrations/20261130100000_deprecate_tutor_desired_hourly_rate.sql) | Core Tutor RLS tables, `review_version` bump trigger, and `trg_tutor_credentials_verify_storage_object` guard. |
| `public.public_tutors`, `public.public_tutor_identities` | [`20261116090000`](../../../src/supabase/migrations/20261116090000_create_account_profiles.sql), [`20261130100000`](../../../src/supabase/migrations/20261130100000_deprecate_tutor_desired_hourly_rate.sql) | Security-barrier public discovery views (`SELECT` for `anon`, `authenticated`). |
| `public.tutor_schedule_overview` | [`20261126092000`](../../../src/supabase/migrations/20261126092000_create_insurance_and_notifications_foundation.sql), [`20261128090000`](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql) | Security-barrier schedule view joining engagements, tuition requests, submitted schedule reports, and learner availability slots. |
| `storage.buckets('tutor-credentials')` | [`20261126090000`](../../../src/supabase/migrations/20261126090000_create_tutor_foundation.sql), [`20261129100000`](../../../src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql) | Private bucket (`public = false`, 10 MB); owner can delete unreferenced staged objects (`is_tutor_credential_path_referenced`). |
| `approve_tutor_*` / `reject_tutor_*` RPCs | [`20261126090000`](../../../src/supabase/migrations/20261126090000_create_tutor_foundation.sql), [`20261128090000`](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql) | `SECURITY DEFINER` Admin RPCs checking `is_admin`, `review_version`, `decision_operation_id`, and gender sync triggers. |
| `submit_tutor_application`, `save_tutor_profile_changes`, `supplement_tutor_revision_credentials` | [`20261129100000`](../../../src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql), [`20261130100000`](../../../src/supabase/migrations/20261130100000_deprecate_tutor_desired_hourly_rate.sql) | `SECURITY INVOKER` atomic workflow RPCs preserving pending revisions and omitting deprecated `proposed_hourly_rate_vnd`. |

- **Authentication & Roles (`UC-01`–`UC-06`):** `dependencies/auth.py`, `AuthContext`, `PrivateArea`, and `middleware.ts` supply verified `profiles` flags (`is_tutor`, `active_role`, `is_admin`).
- **Class Confirmation, Fee Settlement & Dispute (`UC-17`–`UC-22`):** `tutor_schedule_overview` reads `class_engagements`, `schedule_reports`, and `availability_slots`; `TutorScheduleCalendar` triggers `"Báo lịch học"` for `reportable_classes` into `/bookings/[engagementId]/schedule-report` (`UC-17a`); `/admin` splits `?view=verification` (Tutor) vs `?view=disputes|transactions` (Dispute/Settlement). `tutor_payout_accounts` belongs to the Fee Settlement/Dispute boundary.
- **Tuition Request & Tutor Search (`UC-12`–`UC-16`):** Shares `public.public_tutors` and `public.public_tutor_identities` read contracts.
- **Adjacent AI Tutor CV (`UC-25`, implemented):** `TutorProfileWorkspace` exposes the entry action routing to [`tutor/ai-cv/page.tsx`](../../../src/frontend/src/app/tutor/ai-cv/page.tsx), where `UC-25` reads approved `public.tutor_profiles` fields to generate CV images (up to three successful generation attempts under `UC-25` scope); `UC-25` generation endpoints, quota persistence, and AI services are outside `UC-07`–`UC-11`.

---

### 4.6. Implementation & Verification Status

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

> **Verification Note:** Runtime test execution against hosted staging services is not verified here; automated test suites listed below reflect coverage implemented in the codebase.

- **Automated test suites:** Backend [`test_tutor_profiles.py`](../../../src/backend/tests/test_tutor_profiles.py) & [`test_tutor_schedule.py`](../../../src/backend/tests/test_tutor_schedule.py); Frontend [`validation.test.mts`](../../../src/frontend/src/lib/tutors/__tests__/validation.test.mts), [`requestRace.test.mts`](../../../src/frontend/src/lib/tutors/__tests__/requestRace.test.mts), & [`scheduleOverlap.test.mts`](../../../src/frontend/src/lib/tutors/__tests__/scheduleOverlap.test.mts); Database/RLS [`rls_x2_audit.test.mjs`](../../../src/supabase/tests/rls_x2_audit.test.mjs) & [`tutor_credential_storage_guard.test.mjs`](../../../src/supabase/tests/tutor_credential_storage_guard.test.mjs).
- **Current status & limitations:**
  - Public Tutor discovery is active at `/tutors` and `/tutors/[id]`; the `"Tìm gia sư"` item in [`navigation.ts`](../../../src/frontend/src/components/navigation/navigation.ts) currently points to `/?view=tutors#market`.
  - Downstream search consumers (Tuition Request & Tutor Search `UC-12`–`UC-16` and AI Search Assistant `UC-24`) are not yet integrated into the active codebase.
  - Remote hosted Supabase parity for migrations `20261129100000`, `20261130100000`, and `20261201090000` is not verified from the repository alone.

---

## 5. Domain Component Map Input: Managing & Insurance (`C4`)

> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

**Source snapshot:** PR #69, commit `91540784832f453e0a17908e1ee469e2a0d2ad02`. This map describes the feature branch; it does not assert that the code has been merged into main or deployed to production.

### 5.1. Scope

This document maps the frontend components, backend APIs/services, and database connections for class engagement transactions, schedule reporting, insurance claims, and refund review. It identifies integration boundaries with the Tuition and Tutor modules and provides source links for the team's C4 Level 3 architecture documentation. It does not replace the deployment diagram or ERD.

Source links are pinned to the PR #69 commit so they remain usable before that implementation is merged into main. Development preview routes reuse production components, but fixture data does not establish live database or payment-provider integration.

### 5.2. Component Map

```mermaid
flowchart TB
  subgraph FE[Frontend – Next.js / React]
    Entry[Tuition: applicant selection / engagement entry]
    Tx[TransactionListView / TransactionDetailView]
    Plan[FeePlanSelector / VietQrPaymentView / ContinuationPanel]
    Calendar[ScheduleReportForm / ReopenRecruitmentCard]
    Claim[InsuranceEstimatorView]
    Ticket[TicketFormStepper / TicketDetailView / PrivateEvidenceUploader]
    Admin[AdminDisputeQueue / AdminDisputeDetail / ManualPayoutModal]
    Client[apiClient + AuthContext]
    Entry --> Tx
    Tx --> Plan & Calendar & Claim
    Claim --> Ticket
    Plan & Calendar & Claim & Ticket & Admin --> Client
  end
  subgraph BE[Backend – FastAPI]
    Guards[User JWT / verified Tutor / Learner / Admin guards]
    Routes[transactions / payments / bookings / support / admin_disputes]
    Money[money: fees / coverage / rounding]
    Provider[payment_provider: QR / webhook / reconciliation]
    Workers[internal_jobs / deadline_sweep / notifications]
    Guards --> Routes
    Routes --> Money & Provider
  end
  subgraph DB[Supabase]
    Tuition[tuition_requests / class_applications / availability_slots]
    Engagement[class_engagements / schedule_reports]
    Finance[payment_obligations / payment_sessions / payment_ledger / deposit_refunds]
    Cases[insurance_claims / support_tickets / arbitration_decisions / payouts]
    RPC[Atomic RPCs / RLS / triggers]
    Evidence[Private Storage: insurance-evidence / ticket_evidence]
    Outbox[email_notifications]
  end
  Client -->|Bearer JWT / JSON| Guards
  Routes -->|User JWT| RPC
  RPC --> Tuition & Engagement & Finance & Cases
  Ticket -->|Supabase user session| Evidence
  Workers -->|Privileged server client| Finance & Outbox
  Provider -->|Incoming QR & webhook reconciliation| Bank[SePay]
  Workers --> Mail[Resend / SMTP or disabled]
```

### 5.3. Frontend Components and Responsibilities

| Component / screen | Responsibility | Source |
| --- | --- | --- |
| TransactionListView, TransactionDetailView | List and inspect class engagements; entry points for fee plans, payment, schedules, and insurance. | [transactions](https://github.com/nghoquanghien-270206/Project_introSE/tree/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/components/transactions) |
| FeePlanSelector, VietQrPaymentView, ContinuationPanel | Select fee plans, display SePay incoming transfer QR and reconciliation status (`VietQrPaymentView` is the existing source filename), and confirm continuation after the first lesson. | [transactions](https://github.com/nghoquanghien-270206/Project_introSE/tree/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/components/transactions) |
| ScheduleReportForm | Report the first lesson and recurring schedule according to the payment plan and fixed/flexible schedule mode. The first lesson date is independent of recurring weekdays. | [ScheduleReportForm](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/components/bookings/ScheduleReportForm.tsx) |
| ReopenRecruitmentCard | Request recruitment reopening subject to eligibility and Learner consent. | [ReopenRecruitmentCard](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/components/bookings/ReopenRecruitmentCard.tsx) |
| InsuranceEstimatorView | Display engagement-derived fees and session rates; collect taught-session count and actual class stop date; submit a claim for review. | [InsuranceEstimatorView](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/components/transactions/InsuranceEstimatorView.tsx) |
| TicketFormStepper, TicketDetailView, PrivateEvidenceUploader | Create, track, and supplement support tickets and private evidence. | [support](https://github.com/nghoquanghien-270206/Project_introSE/tree/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/components/support) |
| AdminDisputeQueue, AdminDisputeDetail, ManualPayoutModal | Review queues and case details, record decisions, and confirm manual payouts with evidence. | [admin/disputes](https://github.com/nghoquanghien-270206/Project_introSE/tree/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/components/admin/disputes) |
| AuthContext, apiClient | Manage sessions, Bearer tokens, API error classification, and rejection of responses belonging to an earlier account session. | [AuthContext](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/context/AuthContext.tsx), [apiClient](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/lib/apiClient.ts) |

Production routes include `/transactions`, `/transactions/[engagementId]/*`, `/bookings/[engagementId]/schedule-report`, `/support/*`, `/admin?view=disputes`, `/admin?view=transactions`, and `/admin/disputes/[caseId]`. The `view=verification` query is reserved for the Tutor module and does not mount the Insurance interface.

### 5.4. Backend APIs and Services

| Component | Main APIs / responsibilities | Source |
| --- | --- | --- |
| transactions router | `/api/transactions/from-application/{application_id}`; engagement details, plans, continue, insurance, insurance/estimate, and insurance/claim. | [transactions.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/routers/transactions.py) |
| bookings router | `/api/bookings/overview`; GET/POST `/api/bookings/engagements/{engagement_id}/schedule-report`; POST `.../reopen`. | [bookings.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/routers/bookings.py) |
| payments router | Create payment sessions, retrieve status, process webhooks, and reconcile transfers. | [payments.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/routers/payments.py) |
| support router | `/api/support/tickets`, operation-ID lookup, ticket details, and supplementary submissions. | [support.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/routers/support.py) |
| admin_disputes router | `/api/admin/transactions`, disputes, decisions, deposit-refunds, payment-exceptions, and payout completion. | [admin_disputes.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/routers/admin_disputes.py) |
| Auth guards | Enforce JWT/role requirements and fail-closed Tutor verification. | [auth.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/dependencies/auth.py) |
| money / payment_provider | Fee and insurance calculations; QR generation, webhook authentication, and transfer lookup. Sandbox provides a non-payment image placeholder. | [money.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/services/money.py), [payment_provider.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/services/payment_provider.py) |
| internal_jobs / deadline_sweep / notifications | Process deadlines and email delivery; require separately configured secrets in staging and production. | [internal_jobs.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/routers/internal_jobs.py), [deadline_sweep.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/services/deadline_sweep.py), [notifications.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/services/notifications.py) |

### 5.5. Database and Cross-Module Boundaries

| Data group | Integration / responsibility |
| --- | --- |
| `tuition_requests`, `class_applications`, `availability_slots` | Võ's Tuition module provides requests, applicants, and available slots. An `application_id` creates/resolves an engagement; subsequent screens use `engagement_id`, not a request ID. |
| `class_engagements`, `schedule_reports` | Store engagement snapshots, fee plans, and first-lesson/recurring schedule reports. Tutor calendar integration uses `tutor_schedule_overview`. |
| `payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds` | Store fee obligations, QR sessions, reconciled receipts, and postpaid deposits. The VND 100,000 deposit is handled separately and refunded after eligible full-fee settlement; it is not combined with brokerage-fee insurance. |
| `insurance_claims`, `support_tickets`, `ticket_evidence` | Store claim information, taught-session count, stop dates, and evidence. Admin review determines approval; a frontend estimate does not approve a refund. |
| `arbitration_decisions`, `payouts`, `payment_exception_dispositions` | Record Admin decisions, manual payouts, and payment exception handling. Approval and confirmation of an actual transfer are separate operations. |
| `tutor_profiles`, `tutor_payout_accounts` | Nhân's Tutor module supplies verification status and refund-account information. Insurance checks eligibility without owning the complete Tutor profile or verification interface. |
| `email_notifications` | Shared X5 outbox; delivery retries are independent of financial transactions. |

Critical state transitions use atomic RPCs, operation IDs for idempotency, row locks, and RLS/triggers. See the [Insurance migration](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/supabase/migrations/20261129110000_extend_insurance_for_prestart_and_rpcs.sql), [migration order](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/supabase/migrations/README.md), and [X1 schema](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/docs/analysis-and-design/architecture/x1_shared_database_schema.md).

### 5.6. Integration Flows

1. The Learner selects an applicant in Tuition; the system creates/resolves an engagement and the Tutor selects a fee plan.
2. Verified payment reconciliation determines contact release and engagement status. The frontend cannot declare a bank transfer successful by itself.
3. The Tutor reports schedule information for the relevant plan/mode. The first lesson and recurring weekdays are independent inputs.
4. The integrated Insurance button targets `/transactions/{engagementId}/insurance`. The screen loads engagement data and submits the taught-session count and actual stop date to create an insurance/support case.
5. Admin reviews the case, records a decision, and separately confirms a manual payout with evidence. Approval alone does not mean money has been transferred.

### 5.7. Verification and Limitations

The PR #69 snapshot passed **34/34 backend tests**, **19/19 frontend account/Insurance tests**, **9/9 RLS tests**, and the production build/TypeScript checks. These results do not replace live integration acceptance with Tutor/Tuition or external payment/email services.

References to shared boundaries do not establish that PR #68 and PR #69 have been integrated. Tutor migration `20261129100000` must precede Insurance extension `20261129110000` when combining the branches. Public deployment, live webhook/email operation, and migration state on the shared hosted Supabase database have not been verified. AI CV generation is outside this Insurance component map.
