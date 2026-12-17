# Software Architecture: Container Diagram and Component Diagrams (PA4 Section C)

---

## 1. C4 Model Level 2 — Container Diagram (`C1`)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Scope:** C4 Model Level 2 Container architecture for the PA5 **TutorBridge** system, unified with Section B ([architecture_system_context.md](architecture_system_context.md)) across all runtime containers (`Web Application`, `Backend API Service`, `Supabase Auth`, `Supabase PostgreSQL + PostgREST`, `Supabase Storage`) and external services (`Google OAuth 2.0`, `Google Gemini API`, `SePay / VietQR Payment Gateway`, `Transactional Email / SMTP Service`, and `External Scheduler / Cron`).

### 1.1. C4 Level 2 Container Diagram (Mermaid)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

The diagram below depicts every container and external service wired in the PA5 codebase, together with verified technologies, protocols, authentication boundaries, and communication directions.

```mermaid
flowchart TB
    %% Actors
    Guest["Guest Visitor<br/>(Unauthenticated Browser)"]
    Learner["Learner / Parent<br/>(active_role = learner)"]
    Tutor["Verified Tutor & Applicant<br/>(Dual-Role Account: learner / tutor)"]
    Admin["Administrator<br/>(is_admin = true, User-JWT)"]
    Cron["External Scheduler / Cron<br/>(HTTP Trigger with X-Cron-Secret)"]

    %% TutorBridge System Boundary
    subgraph TB["TutorBridge Software System (PA5 Implementation)"]
        direction TB
        WebApp["Web Application<br/>(Next.js 15.5.29 / React 19.3.1 / TypeScript 5.9.3 / Tailwind CSS 3.4.19)<br/>37 App Router Pages + /auth/callback + /icon.svg: HomeMarketplace, AuthShell & authErrors,<br/>Account & Payouts, Tutor Profiles/Schedule/Reviews & UC-25 AI CV, Tuition Requests/Class Board/Applications,<br/>Bookings/Transactions/Insurance/Support & /messages (ThreadStatusBadge), 4-Tab Admin Portal,<br/>NotificationBell, Unified FloatingChatDock, SSR Middleware & Typed API/Supabase Clients"]
        BackendAPI["Backend API Service<br/>(Python 3.12+ / FastAPI / Uvicorn / httpx / python-multipart)<br/>17 Routers / 95 HTTP Endpoints (89 OpenAPI Paths) / 24 Services / 12 Schemas:<br/>Auth (3), Tuition Requests (7), Classes (6 incl. Direct Accept/Decline), Applications (2),<br/>Tutor Profiles & UC-09.2 (26), Payout Accounts (3), AI Tutor CV (2), AI Search Assistant (1),<br/>Bookings (4), Transactions (9), Payments & Webhooks (4 incl. /sandbox-simulate), Support (4),<br/>Admin Disputes (11 incl. Payout Review & 22-A8 Referral), Notifications (3),<br/>Direct Messages (5, UC-20), Reviews (3, UC-23), Internal Cron (2)"]

        subgraph Supa["Supabase Managed Platform"]
            SupaAuth["Supabase Auth (GoTrue)<br/>Email/Password, 6-Digit OTP, PKCE Recovery,<br/>OAuth Provider & 3 Synced Auth Email Templates"]
            SupaDB["Supabase PostgreSQL + PostgREST<br/>33 Base Tables (100% RLS), 5 Views (4 Security-Barrier +<br/>1 Security-Invoker class_message_inbox), 29 SQL Migrations, X2 RLS & RPCs"]
            SupaStorage["Supabase Storage<br/>3 Buckets: avatars (Public, 10 MB),<br/>tutor-credentials (Private, 10 MB),<br/>insurance-evidence (Private, 10 MB)"]
        end
    end

    %% External Systems (code-wired in finalized PA5)
    GoogleOAuth["Google OAuth 2.0<br/>(External Identity Provider)"]
    GeminiAPI["Google Gemini API<br/>(generativelanguage.googleapis.com)<br/>UC-24 AI Search Assistant & UC-25 AI Tutor CV (+ Fallback Model)"]
    PaymentGW["SePay / VietQR Payment Gateway<br/>(payment_provider.py; default PAYMENT_PROVIDER_MODE=sandbox)"]
    EmailSvc["Transactional Email / SMTP Service (X5)<br/>(28 Templates: 24 Dual-Channel + 4 In-App; SMTP+STARTTLS / Resend)"]

    %% Actor -> WebApp
    Guest -->|"HTTPS / Browser UI"| WebApp
    Learner -->|"HTTPS / Browser UI"| WebApp
    Tutor -->|"HTTPS / Browser UI"| WebApp
    Admin -->|"HTTPS / Browser UI"| WebApp

    %% WebApp -> BackendAPI & Supabase
    WebApp -->|"HTTPS / JSON REST & Multipart<br/>(Bearer User-JWT; public on discovery & Guest UC-24)"| BackendAPI
    WebApp -->|"HTTPS / GoTrue API<br/>(Anon Key + PKCE Cookies)"| SupaAuth
    WebApp -->|"HTTPS / Storage REST<br/>(User-JWT: avatars & insurance-evidence)"| SupaStorage
    WebApp -->|"HTTPS / PostgREST<br/>(SSR middleware.ts: profiles.is_admin on /sign-in & /register)"| SupaDB
    WebApp -.->|"HTTPS / PostgREST Fallback<br/>(AuthContext profile read & offline role switch)"| SupaDB

    %% BackendAPI -> Supabase
    BackendAPI -->|"HTTPS / GoTrue /auth/v1/user & Auth Admin lookup<br/>(Verify User-JWT & email_confirmed_at)"| SupaAuth
    BackendAPI -->|"HTTPS / PostgREST & RPC<br/>(User-JWT + X2 RLS for user/admin CRUD;<br/>isolated service_role across 12 backend modules)"| SupaDB
    BackendAPI -->|"HTTPS / Storage API<br/>(User-JWT: tutor-credentials upload/verify/sign;<br/>service_role: 120s insurance-evidence Signed URLs)"| SupaStorage

    %% External System Connections
    SupaAuth <-->|"HTTPS / OAuth 2.0 PKCE"| GoogleOAuth
    BackendAPI -->|"HTTPS / JSON REST<br/>(x-goog-api-key; PII-filtered UC-24 & UC-25 + Fallback)"| GeminiAPI
    WebApp -.->|"HTTPS GET<br/>(VietQR image via img.vietqr.io in live modes)"| PaymentGW
    BackendAPI -.->|"HTTPS / REST<br/>(SePay transfer reconciliation lookup; sandbox default)"| PaymentGW
    PaymentGW -.->|"HTTPS Webhook POST /api/webhooks/payments/{provider}<br/>(Apikey / Bearer / HMAC-SHA256)"| BackendAPI
    BackendAPI -.->|"HTTPS REST (Resend) or SMTP+STARTTLS / SMTPS<br/>(Strict TLS; X5 multipart HTML+text; DISABLE_BACKGROUND_SWEEP)"| EmailSvc
    Cron -.->|"HTTPS POST /api/internal/jobs/*<br/>(X-Cron-Secret — Fails Closed 503 on Staging/Vercel)"| BackendAPI
```

### 1.2. Container Inventory
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

| Container | Technology Stack | Core Responsibilities | Primary Code & Config Evidence |
| :--- | :--- | :--- | :--- |
| **Web Application** | Next.js `15.5.29` (App Router), React `19.3.1`, TypeScript `5.9.3`, Tailwind CSS `3.4.19`, `@supabase/ssr` `0.5.2`, `@supabase/supabase-js` `2.119.0`, React Hook Form + Zod, `react-markdown` + `remark-breaks`, Lucide React | Renders **37 App Router pages** plus `/auth/callback` and static `/icon.svg` across **17 component directories**: centered `1,200 px` `HomeMarketplace` (`/`) below full-bleed Hero, Auth pages (`/(auth)/*` via `AuthShell.tsx` `/icon.svg` & `lib/authErrors.ts` strict-precedence Vietnamese GoTrue error mapper), Account Settings & Payout Accounts (`/account/settings`), Tutor Directory/Registration/Two-Tier Flexible Profile/Schedule & Verification (`/tutors/*` with Google Maps ratings & direct CTA, `/tutor/profile`, `/verification-status`), `UC-25` AI Tutor CV (`/tutor/ai-cv`), Tuition Requests/Class Board (paginated `list_public_classes` + pinned private Direct Registrations) & Applications (`/requests/*`, `/classes/*`, `/applications`), Bookings/Schedule Reports/Reviews (`/bookings/*`), Transactions & Insurance (`/transactions/*`), Support Tickets (`/support/*`), `/messages` (`DirectMessagingWorkspace.tsx`) + global bottom-right `<FloatingChatDock />` sharing `<ThreadStatusBadge>` (`ConversationTools.tsx`), `ChatComposer`, `ChatMarkdown`, and `useChatInbox` (`UC-24` AI pinned #1 in Guest/Learner, `UC-20` class chats, `/support/new`; hidden for Admin under `NFR-11`), Header `NotificationBell.tsx`, and 4-tab Admin Portal (`/admin`). `middleware.ts` enforces `email_confirmed_at` and queries `profiles.is_admin` strictly on `/sign-in` & `/register` (redirecting only unauthenticated guests `307 -> /` on `/admin/*` while signed-in non-admins reach `PrivateArea` `"Bạn không có quyền truy cập trang này"` with `0` Admin API calls). | [package.json](../../../src/frontend/package.json), [layout.tsx](../../../src/frontend/src/app/layout.tsx), [MainShell.tsx](../../../src/frontend/src/components/layout/MainShell.tsx), [AuthShell.tsx](../../../src/frontend/src/components/auth/AuthShell.tsx), [authErrors.ts](../../../src/frontend/src/lib/authErrors.ts), [FloatingChatDock.tsx](../../../src/frontend/src/components/chat/FloatingChatDock.tsx), [DirectMessagingWorkspace.tsx](../../../src/frontend/src/components/messages/DirectMessagingWorkspace.tsx), [middleware.ts](../../../src/frontend/src/middleware.ts), [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx) |
| **Backend API Service** | Python `3.12+`, FastAPI (`>=0.115`), Uvicorn (`>=0.34`), `httpx` (`>=0.28`), `python-multipart` (`>=0.0.12`), Pydantic v2, `python-dotenv`, `tzdata` (Windows) | Exposes **95 HTTP endpoints (`89` unique OpenAPI paths) across 17 mounted routers** (`auth` [3], `tuition_requests` [7], `classes` [6], `applications` [2], `tutor_profiles` [26], `payout_accounts` [3], `tutor_cv` [2], `ai_assistant` [1], `bookings` [4], `transactions` [9], `payments` [4 incl. `/sandbox-simulate`], `support` [4], `admin_disputes` [11 incl. payout-account review], `internal_jobs` [2], `notifications` [3], `messages` [5], `reviews` [3]) backed by **24 service modules** and **12 schema modules**. Validates User-JWT via Supabase Auth, enforces RBAC guards (`Authenticated`, `LearnerAccount`, `VerifiedTutorAccount`, `AdminAccount`), handles `UC-09.2` suspension & `UC-22` referrals, executes Admin `UC-16` selection & Direct Registration accept/decline + 7-day auto-cancel sweeps, isolates `UC-20` class chats & preferences (`NFR-11`), serves `UC-23` reviews, serves `UC-24` AI Chatbot & `UC-25` AI CV (`GEMINI_MODEL` + `GEMINI_CV_FALLBACK_MODEL`), orchestrates SePay/VietQR payments, powers `28` notification templates (`24` dual-channel + `4` `in_app_only=True` with `DISABLE_BACKGROUND_SWEEP=true` inline + broadcast cap `10`), and enforces fail-closed `503` `CRON_SECRET` guards. | [main.py](../../../src/backend/main.py), [dependencies/auth.py](../../../src/backend/dependencies/auth.py), [routers/](../../../src/backend/routers/), [services/](../../../src/backend/services/), [schemas/](../../../src/backend/schemas/), [requirements.txt](../../../src/backend/requirements.txt) |
| **Supabase Auth (GoTrue)** | Supabase Managed Auth (PKCE, Email OTP, OAuth 2.0, 3 Synced Auth Email Templates) | Issues and verifies JWT access/refresh tokens, enforces email confirmation (`email_confirmed_at`), delivers **3 externally configured Supabase Dashboard templates** (`Confirm signup` 6-digit OTP `{{ .Token }}`, `Reset password` PKCE recovery, `Change email address`) styled to match `X5`'s minimalist card, and connects Google OAuth 2.0. Triggers automatic `public.profiles` provisioning on `auth.users` insert. | [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx), [auth/callback/route.ts](../../../src/frontend/src/app/auth/callback/route.ts), [20261123180000_fix_account_profiles_and_storage.sql](../../../src/supabase/migrations/20261123180000_fix_account_profiles_and_storage.sql) |
| **Supabase PostgreSQL + PostgREST** | Managed PostgreSQL 15+ (local PG 17) with PostgREST HTTP API, Fail-Closed `X2` RLS, and PL/pgSQL RPCs | Single relational source of truth across **33 RLS-protected base tables** (`100%` RLS enabled: `1` Auth, `7` Tutor including `tutor_suspension_referrals`, `5` Tuition, `13` Managing & Insurance including `ticket_supplements`, `2` Shared Notifications `email_notifications` & `user_notifications`, `5` Messaging & Ratings `class_conversations`, `class_messages`, `class_chat_preferences`, `class_chat_hidden_messages`, `tutor_reviews`), **5 `public` views** (`4` `security_barrier = true` views: `public_tutor_identities`, `public_tutors`, `tutor_schedule_overview`, `public_tutor_reviews` + `1` `security_invoker = true` view: `class_message_inbox`), **29 ordered SQL migrations**, and atomic `SECURITY DEFINER`/`INVOKER` RPCs enforcing Dual-Role isolation, Admin-only `UC-16` selection, private Direct Tutor Registration (`is_targeted_direct_tutor()`), withdrawn-application reapply (`reapply_tuition_application()`), paginated public class search (`list_public_classes()`, `#26`), `UC-20` inbox preferences & hidden messages (`#27`), flexible two-tier tutor profile & 1–5 experiences (`#28`), Vietnamese reviewer role-prefix masking (`mask_reviewer_display_name()`, `#29`), immutable `tutor_code`, and least-privilege grants. | [migrations/README.md](../../../src/supabase/migrations/README.md), [x1_shared_database_schema.md](x1_shared_database_schema.md), [x2_rls_access_control_audit.md](x2_rls_access_control_audit.md) |
| **Supabase Storage** | Managed Object Storage with bucket-level 10 MB size/MIME limits & `storage.objects` RLS | Stores user avatars in public bucket `avatars` (`10 MB`, `image/png`, `image/jpeg`), tutor verification documents in private bucket `tutor-credentials` (`10 MB`, PDF/PNG/JPEG), and dispute/payout proofs in private bucket `insurance-evidence` (`10 MB`, PDF/PNG/JPEG). No Cloudflare R2 runtime integration exists. | [20261128090000_harden_x2_rls_policies.sql](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql), [20261129090000_increase_avatar_bucket_limit_10mb.sql](../../../src/supabase/migrations/20261129090000_increase_avatar_bucket_limit_10mb.sql) |

### 1.3. External Services & Communication Protocols
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

| External System | Protocol & Direction | Auth / Security Mechanism | Current Runtime State (Finalized PA5) | Code Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **Google OAuth 2.0** | `Supabase Auth <-> Google` (HTTPS / OAuth 2.0 PKCE) | OAuth Client ID/Secret in Supabase Dashboard; PKCE code exchanged server-side at `/auth/callback` | **Active in Code** *(configured in Supabase Dashboard)* | [GoogleButton.tsx](../../../src/frontend/src/components/ui/GoogleButton.tsx), [auth/callback/route.ts](../../../src/frontend/src/app/auth/callback/route.ts) |
| **Google Gemini API** | Outbound `Backend -> generativelanguage.googleapis.com` (`HTTPS POST /v1beta/models/{model}:generateContent`) | Server-only `x-goog-api-key` (`GEMINI_API_KEY`); model env vars (`GEMINI_MODEL` with automatic fallback `GEMINI_CV_FALLBACK_MODEL=gemini-3.5-flash-lite` for `UC-25`, `GEMINI_CHAT_MODEL` for `UC-24`); pre-Gemini PII blocker (`ai_guardrails.py`) for `UC-24` and PII-stripped excerpts + atomic 3-success quota (`reserve_tutor_cv_generation`, Migrations `#12` & `#14`) for `UC-25` | **Active in Code** *(requires `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_CV_FALLBACK_MODEL`, `GEMINI_CHAT_MODEL` in hosted backend env)* | [ai_assistant.py](../../../src/backend/routers/ai_assistant.py), [services/ai_assistant.py](../../../src/backend/services/ai_assistant.py), [mcp_assistant_tools.py](../../../src/backend/services/mcp_assistant_tools.py), [tutor_cv.py](../../../src/backend/routers/tutor_cv.py), [gemini_cv.py](../../../src/backend/services/gemini_cv.py), [20261204120000_count_only_succeeded_cv_generations.sql](../../../src/supabase/migrations/20261204120000_count_only_succeeded_cv_generations.sql) |
| **SePay / VietQR Payment Gateway** | `WebApp/Browser -> img.vietqr.io` (HTTPS GET QR image in live modes); `Backend -> SePay` (HTTPS REST transfer lookup); `SePay -> Backend` (`POST /api/webhooks/payments/{provider}`) | `PAYMENT_WEBHOOK_SECRET` via `Apikey` / `Bearer` / `HMAC-SHA256` (`hmac.compare_digest`); default fallback blocked in `staging` & `production`; `sandbox` (`/sandbox-simulate`) blocked in `production` | **Active in Code — Default Sandbox** (`PAYMENT_PROVIDER_MODE=sandbox` inline SVG QR; outgoing refunds remain manual Admin transfers) | [payment_provider.py](../../../src/backend/services/payment_provider.py), [payments.py](../../../src/backend/routers/payments.py), [VietQrPaymentView.tsx](../../../src/frontend/src/components/transactions/VietQrPaymentView.tsx) |
| **Transactional Email / SMTP Service (`X5`)** | Outbound `Backend -> Resend` (HTTPS REST) or `Backend -> SMTP` (`SMTP+STARTTLS` `587` / `SMTP_SSL` `465`) | `RESEND_API_KEY` (Bearer) or `SMTP_USER`/`SMTP_PASSWORD` with strict TLS certificate verification; deduplicated across `public.user_notifications` & `public.email_notifications` | **Active in Code — Live-Ready Dual-Channel (`smtp` \| `resend`)** (`28` templates: `24` dual-channel + `4` `in_app_only=True`; multipart `text/plain` + minimalist HTML `#f6f9fc`/`#ffffff`; `DISABLE_BACKGROUND_SWEEP=true` inline + two-phase broadcast cap `10` with concurrency `5`; paired with 3 matching Supabase Dashboard Auth templates) | [notifications.py](../../../src/backend/services/notifications.py), [class_match_notifications.py](../../../src/backend/services/class_match_notifications.py), [.env.example](../../../src/backend/.env.example) |
| **External Scheduler / Cron** | Inbound `Scheduler -> Backend` (`POST /api/internal/jobs/deadline-sweep`, `POST /api/internal/jobs/notifications-dispatch`) | `X-Cron-Secret` header verified via `hmac.compare_digest`; fails closed with HTTP `503` whenever `APP_ENV in {"staging","production"}` or `VERCEL_ENV in {"preview","production"}` lacks a non-default secret | **Code Ready — Overflow & Sweep Endpoint** *(drains `X5` broadcast overflow/retries & deadline sweeps)* | [internal_jobs.py](../../../src/backend/routers/internal_jobs.py), [deadline_sweep.py](../../../src/backend/services/deadline_sweep.py) |

### 1.4. Key Architectural & Security Boundaries
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

1. **Stateless HTTPS Data Access (Zero Direct SQL Sockets):** Both Next.js and FastAPI communicate with Supabase strictly over **HTTPS** (`/auth/v1/*`, `/rest/v1/*`, `/storage/v1/*`), keeping both containers serverless-friendly on Vercel.
2. **Default User-JWT + `X2` RLS Path & Precision SSR Guard:** All ordinary user and Admin CRUD flows forward the caller's Supabase Bearer JWT (`Authorization: Bearer <token>`) to PostgREST so PostgreSQL RLS policies enforce ownership, Dual-Role isolation (`active_role = 'learner' | 'tutor'`), and Admin privileges (`is_admin = true`). Next.js `middleware.ts` queries `profiles.is_admin` strictly on `/sign-in` and `/register`; on `/admin/*`, only unauthenticated guests redirect (`307 -> /`) while signed-in non-admins reach `PrivateArea` (`"Bạn không có quyền truy cập trang này"`) with `0` Admin API calls.
3. **Strictly Isolated `service_role` Boundary (`12` Audited Backend Modules):** `SUPABASE_SERVICE_ROLE_KEY` is isolated strictly inside [privileged_supabase.py](../../../src/backend/services/privileged_supabase.py) and invoked exclusively across **12 backend modules** — `payments.py`, `deadline_sweep.py`, `notifications.py`, `class_match_notifications.py`, `support.py`, `transactions.py`, `admin_disputes.py`, `tutor_cv.py`, `auth.py`, `tuition_requests.py`, `classes.py`, and `messages.py` — strictly for bounded server-side operations *after* caller/webhook/cron authorization: (1) inbound payment webhook & sandbox simulation ledger writes, (2) deadline/reconciliation sweeps, (3) `email_notifications`/`user_notifications` delivery, GoTrue Auth Admin confirmed-email lookup (`resolve_confirmed_account_email`), two-phase `notify_matching_tutors` broadcasts, and post-auth counterpart notification context lookups (`tuition_requests`, `classes`, `messages`), (4) generating 120 s signed URLs for private `insurance-evidence` objects (`support`, `transactions`, `admin_disputes`), (5) self-healing `profiles.is_tutor = True` when a verified `tutor_profiles` row exists (`_sync_verified_tutor_flag` on `GET /api/auth/me` and `PATCH /api/account/role` in `auth`), and (6) finalizing `tutor_ai_cv_generations` (`succeeded`/`failed`) after `reserve_tutor_cv_generation` (`tutor_cv`).
4. **Resilient Auth Fallback:** [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx) prefers FastAPI (`/api/auth/me`, `PATCH /api/account/role`) with bounded fallback semantics: `fetchProfile()` falls back to a direct Supabase PostgREST `profiles` read on non-2xx or network errors, whereas `executeRoleSwitch()` in [accountMutation.ts](../../../src/frontend/src/lib/accountMutation.ts) returns Backend HTTP errors directly and falls back to an RLS/`CHECK`-guarded `profiles` update strictly inside its `catch` block when the Backend is unreachable.

---

## 2. C4 Model Level 3 — Consolidated Frontend & Backend Component Diagrams
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

This section zooms inside the two application containers defined in Section 1 (`Web Application` and `Backend API Service`), unifying all PA5 domains — Shared Shell, Auth & Notifications, Public Marketplace, Unified Chat Dock & Direct Messaging (`UC-20` & `UC-24`), Tutor & Verified Reviews (`C3`, `UC-23`), `UC-25` AI Tutor CV, Tuition (`C2`), and Managing, Payouts & 30-Day Insurance (`C4`) — directly against the finalized PA5 codebase.

### 2.1. Frontend Container — Unified Component Diagram (Next.js 15 App Router)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

```mermaid
flowchart TB
    User["Guest / Learner / Verified Tutor / Administrator<br/>(Web Browser)"]

    subgraph FE["Web Application Container — Next.js 15.5 App Router (src/frontend/src — 37 Pages + /auth/callback, 17 Component Dirs)"]
        Shell["Shared Shell, Auth, Bell & Guards<br/>layout.tsx, layout/MainShell.tsx, middleware.ts, auth/callback/route.ts,<br/>navigation/{Header,NotificationBell,navigation}.tsx (4 Admin tabs),<br/>AuthContext.tsx, auth/{AuthShell (/icon.svg),AuthToggle,PrivateArea,SignInRequired}.tsx,<br/>lib/{accountMutation,authErrors}.ts, ui/*"]
        Home["Public Marketplace, Auth & Account Pages<br/>/ (HomeMarketplace: 1,200px Featured Tutors + Directory, Tutor Class Board, Admin Banner),<br/>/(auth)/* (5 pages via AuthShell), /account/settings (Avatar + Tutor Payout Accounts)"]
        ChatUI["Unified Chat Dock & Direct Messaging (UC-20 & UC-24)<br/>chat/FloatingChatDock.tsx (global bottom-right; hidden for Admin per NFR-11),<br/>ai/TutorSearchAssistantWidget.tsx (UC-24 Guest/Learner),<br/>/messages & messages/{DirectMessagingWorkspace,ChatPopup,ConversationTools<br/>(ThreadStatusBadge),ChatComposer,ChatMarkdown,useChatInbox}"]
        TutorUI["Tutor & Verified Reviews Domain (C3 & UC-23)<br/>/tutors* (Google Maps ratings & direct CTA), /tutors/register, /verification-status,<br/>/tutor/profile (2-tier flexible & 1-5 experiences), /tutors/schedule,<br/>/bookings/[id]/review (reviews/TutorReviewWorkspace), /admin?view=verification (UC-09, UC-09.2)"]
        AICV["UC-25 AI Tutor CV<br/>/tutor/ai-cv (3 distinct-layout Canvas PNG renders & version browsing)"]
        TuitionUI["Tuition Domain (C2)<br/>/requests*, /classes* (list_public_classes & Direct Accept/Decline),<br/>/applications (withdrawn reapply), /admin?view=selections (AdminCandidateSelectionPortal),<br/>TuitionRequestWizard + TimePicker24h + LeaveGuard"]
        InsUI["Managing, Payouts & Insurance Domain (C4)<br/>/bookings*, /transactions* (TutorAccessGuard, VietQrPaymentView),<br/>/support* (PrivateEvidenceUploader), /admin?view=disputes|transactions (incl. Payout Review),<br/>/admin/disputes/[caseId] (22-A8 Suspension Referral Card)"]
        Clients["Typed Fetch Clients & Supabase SDK<br/>lib/{apiClient,supabase,supabaseServer,authErrors,insuranceStatus}.ts,<br/>lib/{tutors,tuition,ai,chat,messages,notifications,reviews}/*"]
    end

    BE["Backend API Container<br/>FastAPI (17 Routers / 95 Endpoints / 89 OpenAPI Paths)"]
    Supa["Supabase Auth, PostgREST & Storage<br/>(Direct Auth/PKCE, avatars & insurance-evidence uploads)"]

    User --> Shell
    Shell --> Home & ChatUI & TutorUI & AICV & TuitionUI & InsUI
    Home & ChatUI & TutorUI & AICV & TuitionUI & InsUI --> Clients
    InsUI -.->|"UC-22 22-A8 Referral -> UC-09.2"| TutorUI
    InsUI -.->|"Assigned engagement unlocks UC-20 chat & UC-23 review"| ChatUI & TutorUI
    TuitionUI -.->|"Read-only /transactions/{engagementId}"| InsUI
    TutorUI -.->|"UC-11 Báo lịch học -> UC-17a"| InsUI
    TutorUI -.->|"Tạo CV bằng AI -> /tutor/ai-cv"| AICV
    Clients -->|"HTTPS JSON / Multipart (Bearer JWT on protected routes)"| BE
    Clients -->|"GoTrue Auth, SSR Guard & Direct Storage"| Supa
```

#### 2.1.1. Frontend Component Responsibilities & Relationships
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

| Component Group | Key Source Files | Responsibility | Relationships with Other Components |
| :--- | :--- | :--- | :--- |
| **Shared Shell, Auth, Bell & Guards** | `app/layout.tsx`, `components/layout/MainShell.tsx`, `middleware.ts`, `app/auth/callback/route.ts`, `components/navigation/{Header,NotificationBell,navigation}.ts*`, `context/AuthContext.tsx`, `components/auth/{AuthShell,AuthToggle,PrivateArea,SignInRequired}.tsx`, `lib/{accountMutation,authErrors}.ts`, `components/ui/*` | Owns root layout (`MainShell`), sticky role navigation (including 4 Admin tabs & authenticated `NotificationBell.tsx`), SSR guards (`profiles.is_admin` queried only on `/sign-in` & `/register`; `/admin/*` redirects only guests `307 -> /` while signed-in non-admins see `PrivateArea`), PKCE OAuth callback, unified `AuthShell` (`/icon.svg`), strict-precedence Vietnamese GoTrue error mapper (`authErrors.ts`), Dual-Role switching, and shared UI primitives (`Dialog`, `Alert`, `AvatarImage`, `ToastHost`). | Wraps and guards every route group (`Home`, `ChatUI`, `TutorUI`, `AICV`, `TuitionUI`, `InsUI`); communicates with Supabase Auth/PostgREST/Storage via `Clients` and calls `/api/auth/me`, `/api/account/*`, and `/api/notifications*` on `Backend API`. |
| **Public Marketplace, Auth & Account Pages** | `app/page.tsx`, `components/home/HomeMarketplace.tsx`, `app/(auth)/*`, `app/account/settings/page.tsx` | Renders the role-tailored landing portal gated behind auth resolution: Guest/Learner full-bleed Hero + Trust Bar + centered `1,200 px` featured portraits and tutor directory; Tutor Hero with raised search and class cards filtered in place; Admin banner-only landing (`0` public fetches); plus `AuthShell`-wrapped auth routes and `/account/settings` (profile, `10 MB` avatar crop, and self-service Tutor payout bank accounts). | Uses `Shell` (`AuthShell`, `SignInRequired`, `PasswordInput`, `AuthContext`); embeds `PublicTutorDirectory` for Guests/Learners or `PublicClassBoard` for Tutors; navigates into `TutorUI` (`/tutors/[id]`) and `TuitionUI` (`/classes/[id]`, `/requests/new`) and calls `/api/tutors/me/payout-accounts*`. |
| **Unified Chat Dock & Direct Messaging (`UC-20` & `UC-24`)** | `components/chat/FloatingChatDock.tsx`, `components/ai/TutorSearchAssistantWidget.tsx`, `app/messages/page.tsx`, `components/messages/{DirectMessagingWorkspace,ChatPopup,ConversationTools,ChatComposer,ChatMarkdown,useChatInbox}.tsx`, `lib/{ai,chat,messages}/*` | Mounts the global bottom-right `FloatingChatDock` in `layout.tsx` (pinning `UC-24` read-only AI search/policy assistant #1 for Guests/Learners, listing `UC-20` assigned class threads, and linking `/support/new`; completely hidden for Admins under `NFR-11`) plus the full-screen `/messages` `DirectMessagingWorkspace`, sharing `<ThreadStatusBadge>` (`ConversationTools`), `ChatComposer`, `ChatMarkdown` (`react-markdown` + `remark-breaks`), pin/mute/hide preferences, and `useChatInbox`. | Reads role/auth state from `AuthContext`; calls `POST /api/ai/assistant` and `/api/messages/threads*` via `Clients`; links recommended tutors to `TutorUI` (`/tutors/[id]`) and class threads to `InsUI` (`/bookings/[engagementId]`). |
| **Tutor & Verified Reviews Domain (`C3` & `UC-23`)** | `app/tutors/*`, `app/tutor/profile/page.tsx`, `app/verification-status/page.tsx`, `app/bookings/[engagementId]/review/page.tsx`, `components/tutors/*`, `components/reviews/TutorReviewWorkspace.tsx`, `app/admin/page.tsx` (`?view=verification`) | Serves public verified tutor discovery (7 filters, Featured Tutor ordering, Google Maps-style `/tutors/[id]` verified ratings & `Đăng ký học với gia sư này` direct-booking CTA), 5-step onboarding (`UC-07`), verification tracking (`UC-08`), flexible two-tier profile editing with 1–5 structured experiences & `'teaching_proof'` credentials (`UC-10`), UTC+7 schedule calendar (`UC-11`), 30-day submit / 7-day edit verified reviews (`UC-23`), and Admin verification + `UC-09.2` suspension/referral portal. | Protected by `Shell` (`PrivateArea`); consumes `lib/tutors/*` and `lib/reviews/*`; hands off reportable classes to `InsUI` (`/bookings/[engagementId]/schedule-report`), launches `AICV` (`/tutor/ai-cv`), routes direct bookings into `TuitionUI`, and receives `22-A8` suspension referrals from `InsUI`. |
| **`UC-25` AI Tutor CV** | `app/tutor/ai-cv/page.tsx` | Allows verified Tutors in Tutor Mode to generate up to 3 distinct-layout CV PNG images from approved profile data, browse previous/next versions, and download PNGs via Canvas rendering without re-consuming quota. | Entry linked from `TutorProfileWorkspace` (`TutorUI`); guarded by `PrivateArea` (Tutor Mode); calls `GET /api/ai/tutor-cv/quota` and `POST /api/ai/tutor-cv/generate` via `Clients`. |
| **Tuition Domain (`C2`)** | `app/requests/*`, `app/classes/*`, `app/applications/page.tsx`, `components/requests/*` (incl. `TimePicker24h.tsx`), `components/classes/*`, `components/applications/*`, `components/admin/selections/AdminCandidateSelectionPortal.tsx` | Implements Learner 3-step tuition request wizard (`UC-14` public & private 1-to-1 Direct Tutor Registration with 24h time picker & leave guard), paginated public Class Board (`list_public_classes`), Tutor applications, withdrawn reapply & Direct Registration accept/decline (`UC-15`), Learner read-only queue tracking, and **Admin `UC-16` candidate selection** (`/admin?view=selections`). | Uses `Shell` (`PrivateArea`, `Dialog`, `SignInRequired`) and `lib/tuition/*`; links candidate profiles to `TutorUI` (`/tutors/[id]`) and selected/accepted engagements to `InsUI` (`/transactions/[engagementId]`) and `ChatUI`. |
| **Managing, Payouts & Insurance Domain (`C4`)** | `app/bookings/*`, `app/transactions/*`, `app/support/*`, `app/admin/disputes/[caseId]/page.tsx`, `components/bookings/*`, `components/transactions/*` (incl. `TutorAccessGuard.tsx`, `VietQrPaymentView.tsx`), `components/support/*`, `components/admin/disputes/*` | Implements class overview & schedule reporting (`UC-17a`), recruitment reopening, brokerage fee plans, SePay/VietQR payment views & sandbox simulation (`UC-18`), post-trial continuation (`UC-17b`), 30-day insurance claims (`UC-19`), support tickets + supplements + `PrivateEvidenceUploader` (`UC-21`), and Admin payout-account verification, dispute arbitration, manual payouts & `22-A8` suspension referrals (`UC-22`). | Guarded by `Shell` & `TutorAccessGuard`; uploads private proofs directly to Supabase Storage (`insurance-evidence`) and submits paths via `apiClient`; unlocks `UC-20` chat & `UC-23` review workspaces and sends severe-violation referrals (`22-A8`) to `TutorUI` (`/admin?view=verification&referralId=...`). |
| **Typed Fetch Clients & Supabase SDK** | `lib/apiClient.ts`, `lib/supabase.ts`, `lib/supabaseServer.ts`, `lib/authErrors.ts`, `lib/insuranceStatus.ts`, `lib/{tuition,tutors,ai,chat,messages,notifications,reviews}/*` | Centralizes `fetch` calls to `NEXT_PUBLIC_API_BASE_URL` with Bearer JWT injection, abort/race guards, typed error mapping, and Supabase browser/SSR client creation. | Shared outbound transport layer used by every domain UI component to talk to `Backend API Container` and `Supabase`. |

### 2.2. Backend Container — Unified Component Diagram (FastAPI REST API)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

```mermaid
flowchart TB
    FE["Next.js Frontend Container<br/>(HTTPS REST JSON & Multipart)"]
    ExtIn["External Inbound Triggers<br/>SePay Webhook & External Cron Scheduler"]

    subgraph BE["Backend API Container — FastAPI (src/backend — 17 Routers / 95 Endpoints / 89 OpenAPI Paths / 12 Schemas)"]
        Main["main.py<br/>(App Lifespan, CORS Allowlist & shared httpx.AsyncClient)"]
        AuthDep["dependencies/auth.py<br/>Authenticated, LearnerAccount,<br/>VerifiedTutorAccount, AdminAccount<br/>(Omitted on public discovery, Guest UC-24, webhooks & cron)"]

        subgraph R_Core["Mounted APIRouters (17 Routers / 95 HTTP Endpoints)"]
            R_Auth["auth.py (3)<br/>/api/auth/me, /api/account/{role,profile}"]
            R_Tutor["tutor_profiles.py (26), payout_accounts.py (3)<br/>/api/tutors/* (2 public + 27 protected incl. UC-09.2 & payout accounts)"]
            R_Tuition["tuition_requests.py (7), classes.py (6), applications.py (2)<br/>/api/requests/* (Learner + Admin UC-16), /api/classes/* (incl. Direct Accept/Decline), /api/applications/*"]
            R_Ins["bookings.py (4), transactions.py (9), payments.py (4 incl. /sandbox-simulate),<br/>support.py (4), admin_disputes.py (11 incl. payout review & 22-A8 referral)"]
            R_Social["notifications.py (3), messages.py (5), reviews.py (3)<br/>/api/notifications*, /api/messages/threads* (UC-20), /api/reviews* (UC-23)"]
            R_AI["ai_assistant.py (1: POST /api/ai/assistant)<br/>tutor_cv.py (2: /api/ai/tutor-cv/{generate,quota})"]
            R_Jobs["internal_jobs.py (2)<br/>/api/internal/jobs/{deadline-sweep,notifications-dispatch}<br/>(Fail-Closed 503 X-Cron-Secret Guard)"]
        end

        subgraph Svc["Domain Services, Guardrails & Isolated Supabase Adapters (24 Modules)"]
            S_Domain["Domain, Messaging & AI Services (16 Modules)<br/>tutor_{profiles,credentials,schedule}, tuition_{requests,validation},<br/>candidate_queue, classes, applications, money, messages, reviews,<br/>ai_assistant, ai_guardrails, mcp_assistant_tools, policy_catalogue, tutor_cv"]
            S_UserProxy["User-JWT & Public Proxies (RLS-Enforced)<br/>supabase_proxy.py (Tuition), supabase_client.py (Insurance/Chat/Reviews),<br/>app.state.supabase (Auth / Tutor / Public AI)"]
            S_Priv["Isolated service_role & External Adapters (6 Modules)<br/>privileged_supabase.py (invoked across 12 backend modules),<br/>payment_provider.py, gemini_cv.py (GEMINI_MODEL + Fallback), deadline_sweep.py,<br/>notifications.py (28 templates; SMTP+STARTTLS / Resend; DISABLE_BACKGROUND_SWEEP),<br/>class_match_notifications.py (two-phase tutor broadcast)"]
        end
    end

    Supa["Supabase Managed Platform<br/>GoTrue Auth (3 Synced Templates) + PostgreSQL (33 Tables, 5 Views, 29 Migrations) + Storage (3 Buckets)"]
    ExtOut["External Services<br/>Google Gemini API (UC-24 & UC-25 + Fallback),<br/>SePay / VietQR (default sandbox), Resend / SMTP+STARTTLS (X5 Live-Ready)"]

    FE --> Main
    ExtIn -->|"Webhook Signature / X-Cron-Secret"| Main
    Main --> R_Auth & R_Tutor & R_Tuition & R_Ins & R_Social & R_AI & R_Jobs
    R_Auth & R_Tutor & R_Tuition & R_Ins & R_Social & R_AI -.->|"Protected endpoints only"| AuthDep
    R_Auth & R_Tutor & R_Tuition & R_Ins & R_Social & R_AI & R_Jobs --> S_Domain
    R_Auth & R_Tuition & R_Ins & R_Social & R_AI & R_Jobs --> S_Priv
    S_Domain --> S_UserProxy & S_Priv
    AuthDep -->|"GET /auth/v1/user + profiles"| Supa
    S_UserProxy -->|"User-JWT / Publishable Key + X2 RLS"| Supa
    S_Priv -->|"Isolated service_role (12 caller modules)"| Supa
    S_Priv & S_Domain -->|"HTTPS REST / SMTP+STARTTLS"| ExtOut
```

#### 2.2.1. Backend Component Responsibilities & Relationships
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

| Component Group | Key Source Files | Responsibility | Relationships with Other Components |
| :--- | :--- | :--- | :--- |
| **Application Entrypoint & Middleware** | `main.py` | Configures FastAPI `lifespan` (honoring `DISABLE_BACKGROUND_SWEEP=true` on Vercel serverless), fail-fast multi-origin `CORSMiddleware` (`GET/PATCH/POST/DELETE/OPTIONS`), shared `app.state.supabase` (`httpx.AsyncClient`), and mounts all **17 routers (`95` HTTP endpoints / `89` unique OpenAPI paths)**. | Entry gate receiving all HTTP requests from `Frontend` and external webhooks/cron; dispatches to mounted routers and supplies `app.state.supabase`. |
| **Authentication & RBAC Dependencies** | `dependencies/auth.py`, `schemas/auth.py` | Verifies Supabase Bearer JWT + `email_confirmed_at` against GoTrue, resolves `profiles`, sets `Cache-Control: private, no-store`, and enforces typed guards (`Authenticated`, `LearnerAccount`, `VerifiedTutorAccount`, `AdminAccount`). | Injected into all protected endpoints across `R_Auth`, `R_Tutor`, `R_Tuition`, `R_Ins`, `R_Social`, and `R_AI` (intentionally bypassed on public discovery, Guest `UC-24`, SePay webhooks, and cron jobs). |
| **Auth Router (`3` endpoints)** | `routers/auth.py`, `schemas/auth.py` | Serves `GET /api/auth/me`, `PATCH /api/account/role`, and `PATCH /api/account/profile` with safe error sanitization, `avatar_url` HTTPS scheme validation, and self-healing `profiles.is_tutor = True` when a verified `tutor_profiles` row exists (`_sync_verified_tutor_flag` on `GET /api/auth/me` and `PATCH /api/account/role`). | Depends on `AuthDep`; writes `profiles` under caller User-JWT (`app.state.supabase`) and uses `privileged_supabase.py` solely for `_sync_verified_tutor_flag` (`profiles.is_tutor = True` self-healing) when configured. |
| **Tutor, Suspension & Payout Routers (`29` endpoints)** | `routers/tutor_profiles.py` (`26`), `routers/payout_accounts.py` (`3`), `schemas/{tutor_profiles,insurance}.py` | Exposes 2 public discovery endpoints, 6 onboarding/credential endpoints, 4 two-tier flexible profile & schedule endpoints (`UC-10`, `UC-11`), 7 Admin verification endpoints (`UC-09`), **7 Admin `UC-09.2` suspension/referral endpoints**, and **3 Tutor payout bank-account endpoints** (`GET/POST /api/tutors/me/payout-accounts`, `DELETE /api/tutors/me/payout-accounts/{payout_account_id}` supporting verified and suspended tutors). | Uses `AuthDep` on 27 protected routes; delegates to `tutor_profiles.py`, `tutor_credentials.py`, `tutor_schedule.py`, `supabase_client.py`, and enqueues `UC-09`/`UC-09.2` dual-channel notices via `notifications.py`. |
| **Tuition Routers (`15` endpoints)** | `routers/tuition_requests.py` (`7`), `routers/classes.py` (`6`), `routers/applications.py` (`2`), `schemas/{tuition_*,classes,applications,candidate_queue}.py` | Serves Learner request publishing/management (`UC-14` public & private Direct Tutor Registration), paginated public Class Board (`list_public_classes` RPC), verified Tutor applying, withdrawn reapplying (`reapply_tuition_application`), Direct Registration `POST /api/classes/{id}/direct-accept` & `/direct-decline` (`UC-15`), Tutor application tracking/withdrawal, and **Admin `UC-16` candidate queue & selection** (`GET /admin/queue`, `POST /{id}/select`). | Uses `LearnerAccount`, `VerifiedTutorAccount`, `Authenticated`, and `AdminAccount`; executes domain mutations through `tuition_*`, `candidate_queue`, `classes`, `applications`, and `supabase_proxy.py` under User-JWT RLS, then triggers `notifications.py` and two-phase `class_match_notifications.py`. |
| **Managing, Payments & Admin Disputes Routers (`32` endpoints)** | `routers/bookings.py` (`4`), `routers/transactions.py` (`9`), `routers/payments.py` (`4`), `routers/support.py` (`4`), `routers/admin_disputes.py` (`11`), `schemas/insurance.py` | Handles class overview & schedule reports (`UC-17a`), recruitment reopen, fee plans & continuation (`UC-17b`, `UC-18`), SePay/VietQR payment sessions, `POST /api/payments/sessions/{id}/sandbox-simulate`, & `POST /api/webhooks/payments/{provider}`, 30-day insurance claims (`UC-19`), support tickets & supplements (`UC-21`), and Admin payout-account review (`GET /payout-accounts`, `POST /payout-accounts/{id}/review`), arbitration, manual payouts & `22-A8` suspension-referral lookup (`UC-22`). | Uses `AuthDep` (except webhook signature check on `payments.py`); calls `money.py`, `payment_provider.py`, `supabase_client.py`, `privileged_supabase.py` (webhooks, sandbox simulation & 120 s signed URLs), and `notifications.py`. |
| **Notifications, Direct Messaging & Reviews Routers (`11` endpoints)** | `routers/notifications.py` (`3`), `routers/messages.py` (`5`), `routers/reviews.py` (`3`), `schemas/{messages,reviews}.py` | Serves Header In-App Notification Bell reads/mark-read (`GET /api/notifications`, `POST /read-all`, `POST /{id}/read`), `UC-20` participant-only class threads, idempotent messaging, pin/mute/read preferences, and personal message hiding (`/api/messages/threads*`, strictly blocking Admins per `NFR-11`), plus `UC-23` engagement review context, submission, and 7-day editing (`/api/reviews*`). | Enforces `Authenticated` / `LearnerAccount` + PostgreSQL RLS (`class_message_inbox` `security_invoker = true` view & locking RPCs `mark_user_notifications_read`, `send_class_message`, `submit_tutor_review`, `update_tutor_review`); emits `in_app_only=True` bell alerts via `notifications.py`. |
| **AI Routers (`3` endpoints)** | `routers/ai_assistant.py` (`1`), `routers/tutor_cv.py` (`2`), `schemas/{ai_assistant,tutor_cv}.py` | Serves `POST /api/ai/assistant` (`UC-24` Guest/Learner public search & policy assistant, blocking Tutor/Admin sessions) and `GET /api/ai/tutor-cv/quota`, `POST /api/ai/tutor-cv/generate` (`UC-25` verified Tutor CV generator). | `ai_assistant` orchestrates `ai_guardrails.py`, `mcp_assistant_tools.py`, `policy_catalogue.py`, and Gemini REST (`GEMINI_CHAT_MODEL`); `tutor_cv` uses `VerifiedTutorAccount`, `tutor_cv.py`, `gemini_cv.py` (`GEMINI_MODEL` with automatic fallback `GEMINI_CV_FALLBACK_MODEL`), and `privileged_supabase.py` for post-reservation status finalization. |
| **Internal Cron Workers (`2` endpoints)** | `routers/internal_jobs.py` | Exposes `POST /api/internal/jobs/deadline-sweep` and `POST /api/internal/jobs/notifications-dispatch` authenticated strictly via `X-Cron-Secret` (`hmac.compare_digest`), failing closed with HTTP `503` when `APP_ENV in {"staging","production"}` or `VERCEL_ENV in {"preview","production"}` uses an empty/default/placeholder secret. | Bypasses User-JWT; invokes `deadline_sweep.py` (including 7-day direct-booking expiry), `payment_provider.py`, and `notifications.py` overflow/retry dispatch through `privileged_supabase.py`. |
| **User-JWT & Public Proxies** | `services/supabase_proxy.py`, `services/supabase_client.py`, `app.state.supabase` | Translates PostgREST/RPC requests with caller `Authorization: Bearer <JWT>` (or publishable key for public views/RPCs) and maps Supabase errors cleanly to HTTP status codes without leaking internal DB text. | Shared persistence gateway used by domain services to access Supabase PostgreSQL/Storage under `X2` RLS enforcement. |
| **Isolated `service_role` & External Adapters** | `services/privileged_supabase.py`, `services/payment_provider.py`, `services/gemini_cv.py`, `services/deadline_sweep.py`, `services/notifications.py`, `services/class_match_notifications.py` | Isolates `SUPABASE_SERVICE_ROLE_KEY` across `12` audited backend modules and encapsulates outbound HTTPS/SMTP adapters for Google Gemini API (`GEMINI_MODEL` + `GEMINI_CV_FALLBACK_MODEL`), SePay/VietQR, and live-ready PA5 `X5` dual-channel notifications (`28` templates, strict TLS `SMTP+STARTTLS`/`SMTPS` or Resend, `DISABLE_BACKGROUND_SWEEP` inline + broadcast cap `10`). | Called exclusively by authorized backend routers/services (`payments`, `deadline_sweep`, `notifications`, `class_match_notifications`, `support`, `transactions`, `admin_disputes`, `tutor_cv`, `auth`, `tuition_requests`, `classes`, `messages`); never exposed to the browser. |

---

## 3. Domain Component Map Input: Tuition Request & Tutor Search (`C2`)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

> **PA5 Source Scope (18/12/2026):** Synchronized with the finalized PA5 codebase (**29 SQL migrations** from `20261116090000` through `20261217120000_preserve_reviewer_role_prefix_masking.sql`, **33 RLS-protected public tables**, **5 public views** [`4` security-barrier + `1` security-invoker `class_message_inbox`], **3 Storage buckets**, **17 FastAPI routers**, **95 HTTP endpoints** including `classes.py` with `6` endpoints, **28 notification templates** [`24` dual-channel In-App Bell + X5 multipart HTML+plain-text SMTP+STARTTLS/Resend + `4` In-App-only for chat/ratings; Learner/Tutor/Account only, zero Admin alert emails, `DISABLE_BACKGROUND_SWEEP=true`], **9 Spec Kits `001`–`009`** including Vietnamese `authErrors.ts`, and **24 backend unittest (`200` tests) / 28 Vitest (`280` tests) + 5 `node:test` `.mts` (`32` tests) / 18 PGlite DB/RLS suites**). Tuition scope covers tuition requests (with select-only primary subject dropdown including `IELTS` and free-text additional subjects), Class Board, non-rate Tutor search (`limit=12` on `/tutors`, `limit=10` on `/`), role-tailored homepage, 3×4 Tutor portraits/codes, public Admin `UC-16` selection (top-right aligned badges, zero raw engagement UUIDs), clean UUID-free `/applications` cards, private targeted Direct Registration (`#24`), guarded withdrawn reapplication (`#25`), and `paginate_public_classes_rpc` (`#26`, RPC `public.list_public_classes`). Migration `#21` introduced the preferred-tutor field; the current targeted flow is private direct registration rather than a public nomination awaiting Admin selection. Live E3/X6 verification is archived in [UC-14_UC-15_UC-16_test_cases.md](../../test/UC-14_UC-15_UC-16_test_cases.md).
>
> **Ownership:** Quang Hiển owns Authentication and shared shell/layout (`UC-01`–`UC-06`, `UC-26`). Anh Võ owns `UC-12`–`UC-16` search extensions, tuition requests, class applications, and candidate selection integration. Trọng Nhân owns Tutor onboarding, verification, `UC-09.2` suspension, `UC-11` schedule, and `UC-24` chatbot implementation. Thúy Hiền owns `UC-17a` schedule reporting, fee settlement, insurance, disputes, and `UC-25` AI CV generation.

### 3.1. Tuition Domain Boundary, Shared Dependencies & Hosting Context
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

At C4 Level 2, the **Tuition Request & Tutor Search** module spans three runtime containers without introducing any separate infrastructure node:

1. **Web Frontend Container (`Next.js 15.5.29` App Router — `src/frontend`):** Serves live homepage previews (`/`), public Tuition routes (`/classes`, `/classes/[id]`), inherited Tutor routes (`/tutors`, `/tutors/[id]`) with Tuition search/UI extensions, Learner workspace routes (`/requests`, `/requests/new`, `/requests/[id]/applications` read-only), Tutor application route (`/applications`), and **Admin candidate selection route (`/admin?view=selections`)**. Reuses shared navigation (`Header.tsx`, `navigation.ts` with 4 Admin tabs), authentication (`AuthContext`, `PrivateArea`, `SignInRequired`, `lib/supabase.ts`), and shared UI primitives (`Dialog`, `AvatarImage`, `globals.css`).
2. **Backend API Container (`FastAPI` — `src/backend`):** `main.py` configures `CORSMiddleware` (`GET, PATCH, POST, DELETE, OPTIONS`), manages `httpx.AsyncClient` (`app.state.supabase`), and mounts the three Tuition routers (`tuition_requests.py`, `classes.py`, `applications.py`) alongside the inherited `tutor_profiles.py` router. Tuition uses shared guards from `dependencies/auth.py` (**`LearnerAccount`**, **`VerifiedTutorAccount`**, **`Authenticated`**, and **`AdminAccount`** for `UC-16` selection) and its own **`services/supabase_proxy.py`** (`auth_headers`, `raise_for_supabase_error`, zero `service_role`).
3. **Database & Auth Container (`Supabase PostgreSQL / PostgREST / GoTrue`):** Enforces ownership, targeted direct-request visibility and Admin `UC-16` authorization through `X2` RLS. Atomic RPCs publish/close requests, paginate public classes (`#26`), select public candidates, withdraw/reapply applications (`#25`), and accept/decline/expire direct registrations (`#24`). Public Tutor views supply approved profile fields; `class_engagements` and `get_released_engagement_contact` supply authorized handoff/contact state. Admin selection (`#17`) and targeted acceptance (`#24`) create or return the corresponding engagement atomically.

**Deployment & Review Boundary:** Frontend and backend run as separate Vercel staging projects (`https://tutorbridge-web-chi.vercel.app` and `https://tutorbridge-api-lake.vercel.app`) backed by Supabase Cloud. Local automated checks are recorded in [Tuition quickstart](../../../src/specs/003-tuition-requests/quickstart.md).

### 3.2. Frontend Container — Tuition Component Diagram (C4 Level 3)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

```mermaid
%%{init: {"flowchart": {"subGraphTitleMargin": {"top": 10, "bottom": 40}}}}%%
flowchart TB
    subgraph Actors["External Actors"]
        VISITOR["Visitor / Learner / Tutor / Admin<br/>(Web Browser)"]
    end

    subgraph FE["Next.js Frontend Container"]
        subgraph Shell["Shared Navigation, Auth & UI"]
            HDR["Header.tsx & navigation.ts<br/>(/tutors, /classes, /tutors/schedule,<br/>4 Admin tabs incl. /admin?view=selections)"]
            AUTH_CTX["context/AuthContext.tsx & lib/supabase.ts<br/>(Session JWT, profile, role mode, isAdmin)"]
            AUTH_GUARD["components/auth/PrivateArea.tsx &<br/>SignInRequired.tsx<br/>(Route, sign-in, active_role & admin guards)"]
            UI_SHARED["components/ui/*<br/>Dialog, AvatarImage,<br/>app/globals.css shared-button"]
        end

        subgraph Routes["App Router Pages (src/app)"]
            RT_HOME["/ (Role-Tailored Homepage)"]
            RT_TUTORS["/tutors, /tutors/id<br/>(Base: Nhân; non-rate search, limit=12 on /tutors & 10 on /,<br/>Private Direct Registration CTA)"]
            RT_CLASS["/classes, /classes/id<br/>(Public recruitment + authorized private direct cards)"]
            RT_REQ["/requests, /requests/new,<br/>/requests/id/applications<br/>(4-tab Learner requests & read-only queue)"]
            RT_APP["/applications<br/>(Tutor applications & engagement recovery)"]
            RT_ADMIN_SEL["/admin?view=selections<br/>(Public requests only; private direct requests excluded)"]
        end

        subgraph TutorSearchExt["Extended Public Tutor UI (src/components/tutors)"]
            COMP_TUTOR["PublicTutorDirectory.tsx &<br/>PublicTutorDetail.tsx & StatusBadge.tsx<br/>(non-rate search + tutor_code,<br/>THÔNG TIN GIA SƯ card, direct registration CTA & returnTo)"]
        end

        subgraph TuitionViews["Tuition Feature UI (src/components/{home,requests,classes,applications,admin/selections})"]
            COMP_HOME["HomeMarketplace.tsx<br/>(Auth gate, tutor discovery and featured portraits,<br/>inline class search and cards for Tutors, Admin banner)"]
            COMP_WIZ["TuitionRequestWizard.tsx + TimePicker24h.tsx<br/>(3-step UC-14 wizard, 15-min bidirectional<br/>same-day schedule, optional targeted registration, idempotent key)"]
            COMP_MYREQ["MyRequestsList.tsx<br/>(4-tab filter, legacy in_trial label,<br/>private direct status, close dialog, /bookings link)"]
            COMP_QUEUE["CandidateQueueView.tsx<br/>(Learner read-only vs Admin isAdminMode;<br/>public applicant reserves, select dialog, status-aware polling)"]
            COMP_ADM_SEL["AdminCandidateSelectionPortal.tsx<br/>(Public request queue; private direct requests excluded;<br/>embeds CandidateQueueView in isAdminMode)"]
            COMP_BOARD["PublicClassBoard.tsx &<br/>PublicClassDetail.tsx<br/>(UC-15 public apply/reapply + uncertainty recovery;<br/>target-only direct accept/decline, uniform 4-week tuition)"]
            COMP_APPS["MyApplicationsList.tsx<br/>(Tutor applications, /classes links,<br/>withdraw dialog, engagement recovery)"]
        end

        subgraph Clients["Domain Helpers & API Clients"]
            LEAVE_GUARD["useWizardLeaveGuard.ts + wizardLeaveGuard.ts<br/>(In-memory draft leave confirmation)"]
            LIB_TUITION["lib/tuition/{api,constants,formatters,monthlyIncome}.ts<br/>(TuitionApiError, fetchAdminTuitionQueue,<br/>same-day bounds, Vietnam monthly income)"]
            LIB_TUTORS["lib/tutors/{api,types,requestRace}.ts<br/>(listPublicTutors, getPublicTutorDetail,<br/>AbortController race guard)"]
        end

        EXT_FE["Adjacent Domain Routes<br/>/transactions/engagementId, /bookings & /admin?view=disputes (Hiền),<br/>/tutors/schedule (UC-11 Nhân)"]
    end

    subgraph Backend["FastAPI Backend & Auth"]
        BE_API["FastAPI Backend API<br/>/api/requests/* (incl. /admin/queue),<br/>/api/classes/*, /api/applications/*, /api/tutors/*"]
        SB_AUTH["Supabase Auth (GoTrue)<br/>getSession() Access Token"]
    end

    VISITOR -->|"Navigates via Header"| HDR
    VISITOR --> RT_HOME & RT_TUTORS & RT_CLASS & RT_REQ & RT_APP & RT_ADMIN_SEL

    RT_HOME --> COMP_HOME
    COMP_HOME --> LIB_TUTORS & AUTH_CTX & UI_SHARED
    COMP_HOME -->|Tutor mode| COMP_BOARD
    COMP_WIZ --> LEAVE_GUARD
    RT_TUTORS --> COMP_TUTOR
    RT_CLASS --> COMP_BOARD
    RT_REQ --> COMP_WIZ & COMP_MYREQ & COMP_QUEUE
    RT_APP --> COMP_APPS
    RT_ADMIN_SEL --> COMP_ADM_SEL
    COMP_ADM_SEL --> COMP_QUEUE

    COMP_HOME & COMP_BOARD & COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_ADM_SEL & COMP_APPS --> AUTH_GUARD
    COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_ADM_SEL & COMP_BOARD & COMP_APPS --> AUTH_CTX
    COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_ADM_SEL & COMP_BOARD & COMP_APPS --> UI_SHARED
    COMP_TUTOR --> UI_SHARED

    COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_ADM_SEL & COMP_BOARD & COMP_APPS --> LIB_TUITION
    COMP_TUTOR --> LIB_TUTORS
    LIB_TUTORS -.->|"Reuses normalized grade/subject/area"| LIB_TUITION

    COMP_APPS -.->|"Read-only /transactions/engagementId; destination authorizes"| EXT_FE
    COMP_QUEUE & COMP_MYREQ -.->|"Navigation link / status boundary"| EXT_FE
    LIB_TUITION & LIB_TUTORS -->|"getSession() Bearer JWT (lib/supabase.ts)"| SB_AUTH
    AUTH_CTX --> SB_AUTH
    LIB_TUITION & LIB_TUTORS -->|"HTTPS JSON (cache: no-store)"| BE_API
```

#### 3.2.1. Frontend Component Responsibilities & Shared Reuse
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

| Component | Source File(s) | Owner / Origin | Responsibility & Key Relationships |
| :--- | :--- | :---: | :--- |
| **Shared Navigation Shell** | `components/navigation/Header.tsx`, `navigation.ts` | Shared + Tuition nav wiring | Role navigation: Guest (`3`), Learner (`5`: omitting `Tin nhắn`), Tutor (`5`: `Trang chủ`, `Bảng tin lớp /classes`, `Ứng tuyển của tôi`, `Lịch dạy`, `Giao dịch`), and `4` Admin tabs (logo -> `/`). Direct chat (`UC-20`) & AI Assistant (`UC-24`) open from bottom-right `<FloatingChatDock />` (with `/messages` full-screen fallback). Manual **Người học / Gia sư** switches route to `/` on server-confirmed success while `NotificationBell` clicks preserve cross-mode `action_href` deep links. |
| **Shared Auth & UI Primitives** | `context/AuthContext.tsx`, `lib/supabase.ts`, `components/auth/{PrivateArea,SignInRequired}.tsx`, `components/ui/{Dialog,AvatarImage}.tsx` | Shared (`main`) | `PrivateArea` enforces sign-in, active role, and `admin` guards across `/requests*`, `/applications`, and `/admin`; `SignInRequired` intercepts protected guest actions; `Dialog` backs close/apply/withdraw/select confirmations; `AvatarImage` renders verified tutor photos. |
| **Tutor App Router & Search UI** | `app/tutors/page.tsx`, `app/tutors/[id]/page.tsx`, `components/tutors/{PublicTutorDirectory,PublicTutorDetail,StatusBadge}.tsx` | Base: Nhân; Extended: Tuition & Reviews | Supports both standalone `/tutors` and embedded homepage `PublicTutorDirectory` with a sticky desktop portrait rail or a mobile portrait row after filters (`/?...` URL sync, scroll restore, `limit=12` on `/tutors` and `limit=10` on `/`, Featured-first ordering). `PublicTutorDetail` restores homepage (`Quay lại trang chủ`), `/tutors`, and queue return contexts, omits the right-hand `"Thông tin xác minh & quyền riêng tư"` summary box, renders the primary CTA **Đăng ký học với gia sư này** (launching private Direct Registration via `/requests/new?preferredTutorProfileId={id}`), and displays Google Maps–style verified ratings (`UC-23`, 5-bar `5★..1★` chart, sort tabs, masked reviews) directly beneath the CTA. |
| **Homepage Marketplace** | `app/page.tsx`, `components/home/HomeMarketplace.tsx` | Võ / Hiển | After authentication resolves, guests and learners see the illustrated desk hero and a single scrolling directory. On desktop, a 240 px rail of up to six portraits stays beside the six filters and two-column results as the page scrolls. Short screens use normal page scrolling. On narrow screens, the portraits wrap below the filters. Each link shows the entire 3:4 registration portrait or framed initials and exposes the tutor name. Featured portraits load independently of the filtered result count. Tutor mode displays class cards directly below the raised panel. Changing any of the five class filters updates the cards on `/` immediately. The **Bảng tin lớp** heading belongs only on `/classes`, reached from the header. Admin sees the banner without public listing requests. |
| **Wizard Leave Guard & 24h Time Picker** | `lib/tuition/useWizardLeaveGuard.ts`, `lib/tuition/wizardLeaveGuard.ts`, `components/requests/TimePicker24h.tsx`, `lib/tuition/monthlyIncome.ts` | Võ | Protects unsaved in-memory drafts during same-tab navigation/history changes and provides 15-minute (`00/15/30/45`) same-day bounded time input. Class Board displays the uniform four-week tuition estimate via `calculateFourWeekMonthlyTuition`; legacy calendar-month helpers do not redefine the engagement fee basis. |
| **TuitionRequestWizard** | `app/requests/new/page.tsx`, `components/requests/TuitionRequestWizard.tsx` | Võ | `UC-14` 3-step Learner wizard supporting bidirectional start↔end fixed schedules with local per-day anchor preservation and same-day overflow checks (no `23:59` clamp), implicit `preferredTutorProfileId` direct registration (`Đăng ký học với gia sư [Tên gia sư]` header without redundant Step 1 summary box/`Bỏ đề xuất` or noisy `Khu vực` label), required **Thành phố \*** (`"TP. Hồ Chí Minh"` default -> `public_area`) for `in_person` requests composing deduplicated `[Số nhà], [Tên đường], [Quận / Huyện], [Thành phố]` private addresses, mandatory `student_information` & `tutor_requirements`, clean labels without `(công khai)` suffixes, `10,000 VND` budget step (`> 0`), public/private address separation, `publication_key` idempotency, and inline focusable error summary. |
| **MyRequestsList** | `app/requests/page.tsx`, `components/requests/MyRequestsList.tsx` | Võ | Lists Learner-owned requests across 4 filter tabs (**Tất cả**, **Đang tuyển**, **Đã giao lớp**, **Đã đóng**; legacy `in_trial` badged **Chờ cập nhật trạng thái** under **Tất cả**), visually separates blue **Đang tuyển** (`info`) from green **Đã giao lớp** (`success`) status pills, renders concise `"Yêu cầu học của bạn đã được ghi nhận."` publish notice (omitting UUID and `Mã yêu cầu:` card footer) alongside full composed private addresses, translates `recruitment_pause_reason` via `formatRecruitmentPauseReason()`, triggers closure via `Dialog`, and links eligible reopen cases to `/bookings`. |
| **AdminCandidateSelectionPortal & CandidateQueueView** | `app/admin/page.tsx` (`?view=selections`), `app/requests/[id]/applications/page.tsx`, `components/admin/selections/AdminCandidateSelectionPortal.tsx`, `components/requests/CandidateQueueView.tsx` | Võ | Separates Learner read-only candidate queue monitoring (`/requests/[id]/applications`) from **Administrator `UC-16` primary candidate selection** (`/admin?view=selections`), strictly excluding private direct registrations (`is_direct_booking = true`) from the Admin selection queue, runs 10-second silent visibility/modal-safe polling with status-aware fingerprinting and top-of-list **`Cập nhật danh sách`** banners (`admin-selection-list-update-banner` & `admin-queue-update-banner`), retains legacy **Người học đề xuất** compatibility badges only if pre-Migration `#24` public rows carry `preferred_tutor_profile_id`, and keeps public selection strictly Administrator-only. |
| **PublicClassBoard & PublicClassDetail** | `app/classes/page.tsx`, `app/classes/[id]/page.tsx`, `components/classes/{PublicClassBoard,PublicClassDetail}.tsx` | Võ | `UC-15` Class Board (embedded on Tutor home and standalone on `/classes`, with `AbortController` + monotonic sequence race guard, URL filter/page persistence, safe `returnTo`, and `sessionStorage` scroll restore; pinning private **Đăng ký trực tiếp** cards at the top strictly for the targeted verified Tutor) and class detail (showing **Xác nhận dạy** -> `/transactions/{engagementId}/plans` & **Từ chối dạy** modal on direct bookings, vs **Ứng tuyển nhận lớp** / **Ứng tuyển lại** modal + **`Kiểm tra trạng thái đơn`** network/5xx reconciliation on public requests). |
| **MyApplicationsList** | `app/applications/page.tsx`, `components/applications/MyApplicationsList.tsx` | Võ | Displays six statuses (`pending`, `selected`, `trial_scheduled`, `assigned`, `withdrawn`, `closed_unselected`) with aligned single-row badges, withdrawal (`DELETE /api/applications/{id}`), clear reapply guidance for `withdrawn` applications on open non-paused classes (`Xem lớp / Ứng tuyển lại`), and a conditional read-only link to `/transactions/{engagementId}` when an active server-returned engagement exists. |
| **Domain Helpers & API Clients** | `lib/tuition/{api,constants,formatters}.ts`, `lib/tutors/{api,types,requestRace}.ts` | Shared + Tuition | `lib/tuition/api.ts` exposes `publishTuitionRequest`, `reconcileRequestByPublicationKey`, `fetchMyTuitionRequests`, `closeTuitionRequest`, `fetchAdminTuitionQueue`, `fetchPublicClasses`, `fetchPublicClassDetail`, `fetchClassViewerState`, `applyToClass`, `acceptDirectClass`, `declineDirectClass`, `fetchMyApplications`, `withdrawApplication`, `fetchCandidateQueue`, and `selectCandidate`. |

### 3.3. Backend Container — Tuition Component Diagram (C4 Level 3)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

```mermaid
%%{init: {"flowchart": {"subGraphTitleMargin": {"top": 10, "bottom": 40}}}}%%
flowchart TB
    subgraph Caller["Frontend / HTTP Client"]
        FE_CLIENT["Next.js Frontend<br/>(HTTPS JSON + Bearer JWT)"]
    end

    subgraph BE["Backend API Container — FastAPI (src/backend)"]
        APP_MAIN["main.py<br/>CORS Middleware (GET/PATCH/POST/DELETE/OPTIONS)<br/>app.state.supabase httpx.AsyncClient"]
        AUTH_DEP["dependencies/auth.py<br/>Authenticated, LearnerAccount,<br/>VerifiedTutorAccount, AdminAccount<br/>(User-JWT + role/verification check, private no-store)"]
        SB_PROXY["services/supabase_proxy.py<br/>auth_headers() & raise_for_supabase_error()<br/>(Tuition User-JWT proxy, zero service_role)"]
        VAL_MOD["services/tuition_validation.py<br/>validate_and_normalize_create_payload,<br/>compute_four_week_estimate"]
        OTHER_PROXY["Other Module Helpers (Outside Tuition)<br/>services/tutor_credentials.py (Tutor)<br/>services/supabase_client.py + privileged_supabase.py (Insurance)"]

        subgraph Routers["APIRouters (src/backend/routers)"]
            R_REQ["routers/tuition_requests.py (7)<br/>LearnerAccount: POST /, GET /mine, GET /by-publication/{key}, PATCH /{id}/close<br/>Authenticated: GET /{id}/applications<br/>AdminAccount: GET /admin/queue, POST /{id}/select"]
            R_CLASS["routers/classes.py (6)<br/>Viewer-aware GET /, GET /{id}<br/>Authenticated: GET /{id}/viewer-state<br/>VerifiedTutorAccount: POST /{id}/apply,<br/>POST /{id}/direct-accept, POST /{id}/direct-decline"]
            R_APP["routers/applications.py (2)<br/>Authenticated + require_tutor_mode:<br/>GET /mine, DELETE /{id}"]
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
            SVC_EVENTS["Shared notification / deadline services<br/>(class_match_notifications, notifications, deadline_sweep;<br/>server-only privileged_supabase for authorized side effects)"]
        end
    end

    subgraph DB["Supabase Managed Platform (GoTrue, PostgREST, PostgreSQL)"]
        GO_AUTH["GoTrue /auth/v1/user + profiles"]
        VIEW_TUTORS["Views (Tutor/Auth)<br/>public_tutors, public_tutor_identities"]
        TBL_TUITION["Tuition RLS Tables<br/>tuition_requests, tuition_request_private_details,<br/>availability_slots, class_applications, tuition_request_events"]
        TBL_EXT["External Read Refs<br/>tutor_profiles, class_engagements"]
        RPC_TUITION["Tuition SECURITY DEFINER RPCs<br/>publish_tuition_request(), list_public_classes(),<br/>select_tuition_candidate() (Admin), withdraw_tuition_application(),<br/>reapply_tuition_application(), close_tuition_request(),<br/>accept_direct_tuition_request(), decline_direct_tuition_request()"]
        RPC_EXT["External Read RPC (Insurance)<br/>get_released_engagement_contact()"]
        TBL_NOTIFY["Shared notification outboxes<br/>email_notifications, user_notifications"]
    end

    FE_CLIENT -->|"HTTPS /api/*"| APP_MAIN
    APP_MAIN --> R_REQ & R_CLASS & R_APP & R_TUTOR

    R_REQ -->|"LearnerAccount / Authenticated / AdminAccount"| AUTH_DEP
    R_REQ --> S_TUITION & SVC_REQ & SVC_QUEUE

    R_CLASS --> S_TUITION & SVC_CLASS
    R_CLASS -->|"Authenticated / VerifiedTutorAccount"| AUTH_DEP
    R_REQ & R_CLASS -->|"Post-commit alerts / authorized expiry housekeeping"| SVC_EVENTS

    R_APP -->|"Authenticated"| AUTH_DEP
    R_APP --> S_TUITION & SVC_APP
    R_TUTOR --> S_TUTOR & SVC_TUTOR

    AUTH_DEP -->|"Verifies Bearer JWT + profiles/tutor_profiles"| GO_AUTH
    SVC_REQ & SVC_CLASS & SVC_APP --> VAL_MOD
    SVC_REQ & SVC_QUEUE & SVC_CLASS & SVC_APP -->|"auth_headers & raise_for_supabase_error"| SB_PROXY
    SVC_TUTOR -->|"Anonymous approved-profile projection"| VIEW_TUTORS
    SVC_TUTOR -.->|"Private Tutor operations only"| OTHER_PROXY

    SB_PROXY -->|"GET public views"| VIEW_TUTORS
    SB_PROXY -->|"RLS CRUD"| TBL_TUITION
    SB_PROXY -->|"Read-only status/eligibility"| TBL_EXT
    SB_PROXY -->|"POST /rest/v1/rpc/*"| RPC_TUITION
    SVC_QUEUE -->|"Read released contact via SB_PROXY"| RPC_EXT
    SVC_EVENTS -->|"Isolated server-side delivery / outbox operations"| TBL_NOTIFY
```

#### 3.3.1. Backend Component Responsibilities & Relationships
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

| Component | Source File | Owner / Origin | Responsibility & Key Relationships |
| :--- | :--- | :---: | :--- |
| **FastAPI App & Auth Guards** | `main.py`, `dependencies/auth.py` | Shared (`main`) | Initializes shared `app.state.supabase`, enables `DELETE` in CORS, and resolves typed guards from caller Bearer JWT: **`LearnerAccount`**, **`VerifiedTutorAccount`**, **`AdminAccount`**, and **`Authenticated`** (`Cache-Control: private, no-store`). |
| **Tuition Supabase Proxy & Validation** | `services/supabase_proxy.py`, `services/tuition_validation.py` | Võ | `supabase_proxy.py` provides `auth_headers()` (User Bearer JWT, zero `service_role`) and `raise_for_supabase_error()` mapping PostgREST/RPC errors cleanly to HTTP `401`/`403`/`404`/`409`/`422`/`503`. `tuition_validation.py` enforces `fixed`/`flexible` schedule & unit rules, address privacy, and 4-week estimates. |
| **Tuition Requests Router & Services** | `routers/tuition_requests.py`, `services/tuition_requests.py`, `services/candidate_queue.py`, `schemas/{tuition_requests,candidate_queue,tuition_common}.py` | Võ | Injects **`LearnerAccount`** on `UC-14` (`POST /api/requests`, `GET /mine`, `GET /by-publication/{key}`, `PATCH /{id}/close`), **`Authenticated`** on `GET /{id}/applications` (authorizing request owner or Admin), and **`AdminAccount`** on `UC-16` (`GET /admin/queue`, `POST /{id}/select`). Calls `supabase_proxy.py` and hydrates `public_tutors`, `public_tutor_identities`, `class_engagements`, and `get_released_engagement_contact`. |
| **Classes & Apply Router & Service** | `routers/classes.py`, `services/classes.py`, `services/applications.py`, `schemas/classes.py` | Võ | Six operations: viewer-aware board/detail reads (backed by paginated public class RPC `#26`), authenticated viewer state, public-class apply/reapply, targeted `direct-accept` and `direct-decline`. Direct requests are visible only to authorized owner/target/Admin; standard apply and Admin candidate selection reject them. New public applications omit `status` from INSERT and match the class rate unit; withdrawn reapplication calls `reapply_tuition_application` rather than inserting a duplicate row. |
| **Applications Router & Service** | `routers/applications.py`, `services/applications.py`, `schemas/applications.py` | Võ | Injects **`Authenticated`** + service-level `require_tutor_mode` for `GET /api/applications/mine` (hydrating `class_engagements` read-only) and `DELETE /api/applications/{id}` (`withdraw_tuition_application`). |
| **Public Tutor Search Extension** | `routers/tutor_profiles.py`, `services/tutor_profiles.py`, `schemas/tutor_profiles.py` | Base: Nhân; Extended: Tuition | Extends public unauthenticated `GET /api/tutors` (`list_public_tutors`) and `GET /{profile_id}` (`get_public_tutor_detail`) with normalized subject/area filters, `school`, `GradeLevel`, and `limit=12` on `/tutors` (`limit=10` on `/`). |

### 3.4. Database Objects & Cross-Domain Integration Map
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

| Database Object | Type | Ownership & Migration Baseline | Purpose in Tuition Module |
| :--- | :---: | :--- | :--- |
| `public.public_tutors`, `public.public_tutor_identities` | Security-Barrier Views | Tutor / Auth (`20261116090000`, `20261129100000`, `20261130100000`) | Supplies approved public tutor directory cards, read-only profile details (with `approved_gender` and no tutor pricing), and candidate names/avatars. |
| `public.tuition_requests`, `public.tuition_request_private_details`, `public.availability_slots` | RLS Tables | Tuition (`20261126091000`, `20261128090000`, `20261202150000`) | Stores public class request metadata (`needs_spec_review = false` gate), owner-only `full_address`, and Learner official `fixed`/`flexible` schedule slots. |
| `public.class_applications` | RLS Table | Tuition (`20261126091000`, `20261129110000`, `20261202150000`) | Stores one application per `(request_id, tutor_id)`, enforces partial unique `applications_one_active_candidate`, and links cleanly to Insurance `class_engagements`. |
| `public.tuition_request_events` | Internal Audit Log Table | Tuition (`#5`, `#15`, `#25`) | Records publication, Admin selection and application reapply events. This audit table is separate from notification outboxes; current API callers also enqueue business alerts through shared notification services. |
| `public.tutor_profiles`, `public.class_engagements`, `get_released_engagement_contact()` | External Tables / RPC | Tutor (`Nhân`) & Insurance (`Hiền`) | Read-only checks for verified/non-suspended Tutor eligibility (`classes.py`), engagement status hydration (`applications.py`, `candidate_queue.py`), and post-settlement contact release (`candidate_queue.py`). |
| Tuition lifecycle RPCs | `SECURITY DEFINER` RPCs | Tuition and engagement integration (`#5`, `#13`, `#15`, `#17`, `#24`, `#25`, `#26`) | Atomic publishing (`publication_key`), paginated public board listing (`#26`), Admin-only public selection with engagement provisioning (`#17`), pending withdrawal, guarded withdrawn reapply (`#25`), recruitment closure, and targeted direct accept/decline/expiry (`#24`). Caller identity and current state are checked in the database. |

### 3.5. Current Policy, Data-Layer Enforcement & Verification Scope
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

1. **Public Tutor Policy:** Search/profile views omit Tutor pricing and price filters (`limit=12` on `/tutors`, `limit=10` on `/`). **Đăng ký học với gia sư này** opens `/requests/new?preferredTutorProfileId={profile_id}` after sign-in/role guards, creating a private direct registration for that Tutor. The targeted Tutor accepts or declines; public applications and Admin selection are excluded from this branch. Public requests without a preferred Tutor retain the ordinary Admin-selection flow. Gender uses neutral missing/undisclosed labels and ratings use verified data only.
2. **Request Schedule & Billing:** New requests enforce `price_unit = 'session'`, a single uniform `session_minutes`, and `budget * sessions_per_week * 4` for the 4-week tuition estimate. Migration `#13` enforces uniform fixed-slot durations, session-based defaults, and application rate-unit parity; legacy hourly records remain readable without conversion.
3. **Admin Candidate Selection (`Migration #15`):** `20261205120000_transfer_candidate_selection_to_admin.sql` enforces Administrator authorization on `select_tuition_candidate()`, keeping Learner queue access strictly read-only.
4. **Downstream Integration Boundary:** Admin public-candidate selection (`#17`) or targeted direct acceptance (`#24`) atomically provisions the engagement before navigation. Ordinary application links to `/transactions/{engagementId}` are conditional read-only handoffs; direct acceptance routes to `/transactions/{engagementId}/plans`. Payment, contact release, official assignment and schedule reporting remain governed by Managing & Insurance. Reading a link must not create a second engagement.
5. **Verification Scope:** Repository automated coverage on the finalized PA5 codebase comprises **24 backend unittest suites (`200` tests)**, **28 Vitest suites (`280` tests) + 5 `node:test` `.mts` suites (`32` tests)**, and **18 PGlite DB/RLS suites**. The [12/12/2026 supporting execution report](../../test/tuition_automated_execution_2026-12-12.md) specifically archives the 127 passing Tuition-scoped checks across mocked API, frontend domain/components, and isolated SQL/RLS suites; offline tests do not certify browser E2E, hosted migrations, or live email delivery. Functional E3/X6 live staging results (**`35/35` focus core E3 [`UC-14`–`UC-16`] & `8/8` X6 Pass = `43/43` Pass** within the team's `146/146` Pass PA5 manual plan in [test-plan.md](../../test/test-plan.md), `5` Closed / `0` Open defects, including `#24` direct accept/decline, `#25` reapply, `#26` pagination, live pause/reopen, `DEF-AV-05` UI fix, select-only primary subject, and raw UUID cleanup) are archived in [UC-14_UC-15_UC-16_test_cases.md](../../test/UC-14_UC-15_UC-16_test_cases.md).

---

## 4. Domain Component Map Input: Tutor Profile, Academic Verification & Read-Only Schedule (`C3`)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

> **Scope:** Frontend components, backend APIs/services, database/storage boundaries, and search-related data flows for Tutor Onboarding (`UC-07`, `UC-07.1`), Verification Status (`UC-08`), Admin Verification (`UC-09`, `UC-09.1`), **Admin Tutor Suspension & Referral Queue (`UC-09.2`)**, Flexible Two-Tier Profile Management (`UC-10`), Read-Only UTC+7 Teaching Schedule (`UC-11`), Public Discovery & Verified Ratings (`/`, `/tutors`, `/tutors/[id]`, `UC-23`), and integrated Tuition (`UC-12`–`UC-16` including Direct Tutor Registration, Withdrawn Reapply, and paginated `list_public_classes`), Direct Messaging (`UC-20`), AI Search Assistant (`UC-24`), and AI Tutor CV (`UC-25`) domains across Migrations `#1`–`#29`.

### 4.1. Tutor Domain Boundary & Container Context

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

At C4 Level 2, the Tutor domain spans three containers:

1. **Web Frontend (`Next.js 15.5.29` App Router, React 19, TypeScript, Tailwind CSS, Zod):** Serves public discovery (`/` via [`HomeMarketplace.tsx`](../../../src/frontend/src/components/home/HomeMarketplace.tsx) embedding [`PublicTutorDirectory.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDirectory.tsx) alongside a `240 px` 6-portrait Featured Tutor rail and `/tutoring-desk.svg` hero; standalone `/tutors`; and `/tutors/[id]` via [`PublicTutorDetail.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDetail.tsx) with **THÔNG TIN GIA SƯ**, **Đăng ký học với gia sư này** CTA, and `UC-23` verified ratings) plus authenticated Tutor/Admin workspaces (`/tutors/register`, `/verification-status`, `/tutor/profile`, `/tutors/schedule`, `/tutor/ai-cv`, `/admin?view=verification` including `&referralId=...`). Communicates with FastAPI over `HTTPS` JSON / `multipart/form-data` (`cache: "no-store"`) via [`lib/tutors/api.ts`](../../../src/frontend/src/lib/tutors/api.ts) — omitting JWT on public discovery (`GET /api/tutors`, `GET /api/tutors/{profile_id}`) and attaching Supabase Bearer JWT on all 24 protected endpoints — uploads `3:4` JPEG card portraits directly to `avatars` via [`lib/tutors/avatarUpload.ts`](../../../src/frontend/src/lib/tutors/avatarUpload.ts) and [`AvatarCropModal.tsx`](../../../src/frontend/src/components/ui/AvatarCropModal.tsx), renders the `/icon.svg` TutorBridge brand mark in [`Header.tsx`](../../../src/frontend/src/components/navigation/Header.tsx) and [`AuthShell.tsx`](../../../src/frontend/src/components/auth/AuthShell.tsx), mounts [`NotificationBell.tsx`](../../../src/frontend/src/components/navigation/NotificationBell.tsx) and global [`FloatingChatDock.tsx`](../../../src/frontend/src/components/chat/FloatingChatDock.tsx) (`TutorAssistantConversationPane` + `UC-20` inbox, excluded for Admin per `NFR-11`), and integrates [`AuthContext`](../../../src/frontend/src/context/AuthContext.tsx) and SSR [`middleware.ts`](../../../src/frontend/src/middleware.ts) with Supabase Auth (unauthenticated `/admin/*` redirect to `/` with `<PrivateArea admin>` handling signed-in non-Admins, plus `/sign-in`/`/register` `profiles.is_admin` routing).
2. **Backend API (`Python 3.12+`, FastAPI, Pydantic v2, `httpx`):** Mounts [`routers/tutor_profiles.py`](../../../src/backend/routers/tutor_profiles.py) (**26 endpoints** under `/api/tutors/*`: 2 public + 24 protected including **7 Admin `UC-09.2` suspension & referral endpoints**) alongside adjacent Tutor/AI routers ([`routers/payout_accounts.py`](../../../src/backend/routers/payout_accounts.py) [3 endpoints], [`routers/ai_assistant.py`](../../../src/backend/routers/ai_assistant.py) [1 endpoint], and [`routers/tutor_cv.py`](../../../src/backend/routers/tutor_cv.py) [2 endpoints] backed by [`services/gemini_cv.py`](../../../src/backend/services/gemini_cv.py) with `GEMINI_CV_FALLBACK_MODEL`) in [`main.py`](../../../src/backend/main.py). Enforces JWT/role guards, upload rate limits (`20/300s`) & magic-byte/SHA-256 checks, PostgREST search pushdown, and UTC+7 schedule projection. All primary Tutor/Admin reads, writes, and RPCs run under caller Bearer JWT (zero `service_role` in Tutor CRUD); as a narrow post-decision exception, `services/tutor_profiles.py` invokes [`services/notifications.py`](../../../src/backend/services/notifications.py) (which uses `privileged_supabase.py` for deduplicated delivery across **28 notification templates**: `24` dual-channel `user_notifications` In-App Bell + multipart HTML/plain-text `email_notifications` `X5` outbox via `smtp` or `resend`, plus `4` `in_app_only` `UC-20`/`UC-23` Bell alerts, with `DISABLE_BACKGROUND_SWEEP` controlling the in-process maintenance loop in `main.py`).
3. **Database, Auth & Storage (`Supabase PostgreSQL 15+`, PostgREST, GoTrue, Storage):** Persists Tutor RLS tables across Migrations `#1`–`#29` (including `public.tutor_suspension_referrals` from `#16`, `tutor_avatar_url` & immutable sequential `tutor_code` `100001+` from `#22`, `tutor_reviews` & `class_conversations`/`class_messages` from `#23`, Direct Tutor Registration `#24`, Withdrawn Reapply `#25`, `list_public_classes` `#26`, Chat Inbox `#27`, `declared_full_name` / `approved_experience_items` / `'teaching_proof'` / `moderated_only` from `#28`, and `#29` Vietnamese role-prefix masking), exposes PII-filtered security-barrier views (`public_tutors` [26 columns], `public_tutor_reviews`, `public_tutor_identities`, `tutor_schedule_overview`), executes `SECURITY DEFINER` Admin RPCs and **`SECURITY DEFINER`** `save_tutor_profile_changes` (`#28`) alongside `SECURITY INVOKER` onboarding/supplement RPCs, and stores private proofs in `tutor-credentials` (`public = false`, 10 MB) and public `3:4` portraits in `avatars` (`public = true`, 10 MB).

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
            RT_PUB["Public Discovery Pages<br/>/, /tutors, /tutors/[id]"]
            RT_ONB["Onboarding & Status Pages<br/>/tutors/register, /verification-status"]
            RT_PROF["Verified Tutor Pages<br/>/tutor/profile, /tutors/schedule, /tutor/ai-cv"]
            RT_ADMIN["Admin Portal Page<br/>/admin?view=verification<br/>(incl. &referralId=...)"]
        end

        subgraph Views["Tutor & Home Feature Components (src/components/*)"]
            COMP_DIR["Public Discovery & Featured Rail<br/>HomeMarketplace (240px 6-Portrait Rail, 10 embedded),<br/>PublicTutorDirectory (7 filters, 12 per page on /tutors),<br/>PublicTutorDetail (THÔNG TIN GIA SƯ, Direct CTA & UC-23 Ratings)"]
            COMP_REG["Onboarding & Status<br/>TutorRegistrationWizard (5-Step + 3:4 Avatar Crop),<br/>VerificationStatusView (incl. suspended state banner)"]
            COMP_PROF["Profile & Schedule<br/>TutorProfileWorkspace (Tiered Edit, Multi-Experience & Moderated Revisions),<br/>TutorScheduleCalendar (UTC+7 + Report Handoff)"]
            COMP_CRED["Evidence & UX Helpers<br/>CredentialUploader, CredentialPreviewDialog, AvatarCropModal,<br/>Policy / Unsaved / Uncertain Dialogs"]
            COMP_ADM["Admin Verification & Suspension<br/>AdminVerificationPortal<br/>(Applications, Revisions, Profiles Suspend/Reinstate,<br/>UC-22 Suspension Referral Queue)"]
        end

        subgraph ClientLib["Client State, Validation & Shell"]
            LIB_TUTOR["lib/tutors/*<br/>api.ts, avatarUpload.ts, types.ts,<br/>recovery.ts, requestRace.ts, scheduleOverlap.ts"]
            AUTH_SHELL["Auth, Navigation & Dock Shell<br/>middleware.ts, AuthContext, PrivateArea, Header (/icon.svg + Bell),<br/>AuthShell (/icon.svg), FloatingChatDock + TutorAssistantConversationPane"]
        end
    end

    BE["Backend API Container<br/>FastAPI (/api/tutors/* — 26 Endpoints;<br/>Adjacent Payout / AI Assistant / AI CV — 6 Endpoints)"]
    STORAGE_AV["Supabase Storage (avatars bucket)<br/>Public 3:4 JPEG Tutor Card Portraits"]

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
    RT_PUB & RT_ONB & RT_PROF & RT_ADMIN --> AUTH_SHELL
    LIB_TUTOR --> AUTH_SHELL
    LIB_TUTOR -->|"3:4 JPEG upload to avatars bucket"| STORAGE_AV
    LIB_TUTOR -->|"HTTPS JSON / Multipart (no-store;<br/>Bearer JWT on 24 protected APIs;<br/>no JWT on 2 public discovery APIs)"| BE
```

| Component Group | Responsibility & Key Interactions | Code Files |
| :--- | :--- | :--- |
| Public marketplace & discovery (`HomeMarketplace`, `PublicTutorDirectory`, `PublicTutorDetail`) | [`HomeMarketplace.tsx`](../../../src/frontend/src/components/home/HomeMarketplace.tsx) (`/`) pairs the illustrated `/tutoring-desk.svg` hero and desktop `240 px` 6-portrait Featured Tutor rail (`FEATURED_LIMIT = 6`) with embedded [`PublicTutorDirectory.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDirectory.tsx) (`HOME_TUTORS_PAGE_SIZE = 10`). Standalone `/tutors` uses `PUBLIC_TUTORS_PAGE_SIZE = 12` across all **7 filters** (`q`, `subject`, `grade`, `gender`, `school`, `area`, `format`), `createLatestRequestController` (`AbortController`), URL query sync, and `sessionStorage` scroll restoration. [`PublicTutorDetail.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDetail.tsx) (`/tutors/[id]`) renders the **THÔNG TIN GIA SƯ** card (`3:4` portrait, `Mã số` `tutor_code`, `resolveProfileExperienceItems` multi-entry experience, featured badge), the **Đăng ký học với gia sư này** CTA linking to `/requests/new?preferredTutorProfileId=...` (feeding `#24` Direct Registration with guest sign-in prompt and Tutor-to-Learner mode-switch dialog), and Google Maps–style `UC-23` verified ratings (`public.public_tutor_reviews` with `#29` Vietnamese role-prefix masking, 5-bar distribution, and sort controls). | [`page.tsx`](../../../src/frontend/src/app/page.tsx), [`HomeMarketplace.tsx`](../../../src/frontend/src/components/home/HomeMarketplace.tsx), [`tutors/page.tsx`](../../../src/frontend/src/app/tutors/page.tsx), [`tutors/[id]/page.tsx`](../../../src/frontend/src/app/tutors/[id]/page.tsx), [`PublicTutorDirectory.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDirectory.tsx), [`PublicTutorDetail.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDetail.tsx) |
| Onboarding & status (`TutorRegistrationWizard`, `VerificationStatusView`) | 5-step registration & rejected-application resubmission (`UC-07`, `UC-07.1`) for `student` and `professional` groups with mandatory `3:4` portrait crop/upload (`AvatarCropModal` + `uploadTutorCardAvatar`), front/back CCCD, and group credentials; displays `pending`/`approved`/`rejected`/`suspended` status, suspension notices, and evidence receipts (`UC-08`). | [`tutors/register/page.tsx`](../../../src/frontend/src/app/tutors/register/page.tsx), [`verification-status/page.tsx`](../../../src/frontend/src/app/verification-status/page.tsx), [`TutorRegistrationWizard.tsx`](../../../src/frontend/src/components/tutors/TutorRegistrationWizard.tsx), [`VerificationStatusView.tsx`](../../../src/frontend/src/components/tutors/VerificationStatusView.tsx) |
| Verified profile & schedule (`TutorProfileWorkspace`, `TutorScheduleCalendar`) | Two-tier edit (`UC-10` under Migration `#28`): immediate Step 1 publish (`is_public`, `teaching_formats`, `teaching_areas`, `draft_teaching_areas`, `gender`, `subjects`, `grade_levels`, `bio`, `teaching_methods`, `strengths`, `has_experience`, 0..5 `experience_items`) vs moderated-only Step 2 revision (`proposed_declared_full_name`, `proposed_tutor_avatar_url`, `proposed_applicant_group`, `proposed_institution`, `proposed_academic_details`, optional credentials including `'teaching_proof'`) with `/tutor/ai-cv` CTA (`UC-25`); UTC+7 weekly grid (`UC-11`), `monitoring`/`ended` filter, overlap warnings, and `"Báo lịch học"` handoff to `/bookings/[engagementId]/schedule-report` (`UC-17a`). | [`tutor/profile/page.tsx`](../../../src/frontend/src/app/tutor/profile/page.tsx), [`tutors/schedule/page.tsx`](../../../src/frontend/src/app/tutors/schedule/page.tsx), [`tutor/ai-cv/page.tsx`](../../../src/frontend/src/app/tutor/ai-cv/page.tsx), [`TutorProfileWorkspace.tsx`](../../../src/frontend/src/components/tutors/TutorProfileWorkspace.tsx), [`TutorScheduleCalendar.tsx`](../../../src/frontend/src/components/tutors/TutorScheduleCalendar.tsx) |
| Admin verification & suspension (`AdminVerificationPortal`) | Mounted at `/admin?view=verification` (`UC-09`, `UC-09.1`, `UC-09.2`); manages `initial`, `revision` (`moderated_only` diff gating), **Tutor Profiles suspension/reinstatement** (`tutor_code`, `declared_full_name`, `tutor_avatar_url`), and the **`UC-22` Suspension Referral Queue** (`?view=verification&referralId=...`, deep-linking back to `/admin/disputes/{source_ticket_id}?kind=ticket`), previews private credentials, and submits idempotent approve/reject/suspend/reinstate/dismiss actions. | [`admin/page.tsx`](../../../src/frontend/src/app/admin/page.tsx), [`AdminVerificationPortal.tsx`](../../../src/frontend/src/components/tutors/AdminVerificationPortal.tsx) |
| Evidence & UX primitives | Multi-file upload/deactivate (`10 MB`, `PDF`/`PNG`/`JPEG`), 120 s signed-URL preview, `AvatarCropModal` (`3:4` portrait & `1:1` avatar cropper), policy modal, `StatusBadge`/`TutorSkeleton`, network-timeout reconciliation banner, unsaved-change guard, and `prefers-reduced-motion` CSS. | [`CredentialUploader.tsx`](../../../src/frontend/src/components/tutors/CredentialUploader.tsx), [`CredentialPreviewDialog.tsx`](../../../src/frontend/src/components/tutors/CredentialPreviewDialog.tsx), [`AvatarCropModal.tsx`](../../../src/frontend/src/components/ui/AvatarCropModal.tsx), [`TutorPolicyDialog.tsx`](../../../src/frontend/src/components/tutors/TutorPolicyDialog.tsx), [`StatusBadge.tsx`](../../../src/frontend/src/components/tutors/StatusBadge.tsx), [`UncertainOutcomeBanner.tsx`](../../../src/frontend/src/components/tutors/UncertainOutcomeBanner.tsx), [`UnsavedChangesDialog.tsx`](../../../src/frontend/src/components/tutors/UnsavedChangesDialog.tsx), [`tutor-motion.css`](../../../src/frontend/src/components/tutors/tutor-motion.css) |
| Tutor client library | Typed `fetch` client (`TutorApiError`, `isUncertain`, `502`/`503`/`504` read retry, suspension & referral calls), `3:4` JPEG `avatars` bucket uploader (`{accountId}/tutor-card-{uuid}.jpg`), Zod/DTO types (`resolveProfileExperienceItems`, `'teaching_proof'`), `sessionStorage` operation recovery, request race controller, and schedule overlap helper. | [`api.ts`](../../../src/frontend/src/lib/tutors/api.ts), [`avatarUpload.ts`](../../../src/frontend/src/lib/tutors/avatarUpload.ts), [`types.ts`](../../../src/frontend/src/lib/tutors/types.ts), [`recovery.ts`](../../../src/frontend/src/lib/tutors/recovery.ts), [`requestRace.ts`](../../../src/frontend/src/lib/tutors/requestRace.ts), [`scheduleOverlap.ts`](../../../src/frontend/src/lib/tutors/scheduleOverlap.ts) |
| Shared auth, navigation & dock shell | SSR unauthenticated `/admin/*` redirect & `/sign-in`/`/register` `is_admin` routing (`middleware.ts`), session/role gating (`PrivateArea`, `AuthContext`), `/icon.svg` brand mark (`Header`, `AuthShell`), `NotificationBell` + `openFloatingChatDock` dispatch, role-aware links (`navigation.ts`), and global [`FloatingChatDock.tsx`](../../../src/frontend/src/components/chat/FloatingChatDock.tsx) embedding [`TutorAssistantConversationPane`](../../../src/frontend/src/components/ai/TutorSearchAssistantWidget.tsx) alongside `UC-20` class conversations (hidden for Admin per `NFR-11`). | [`middleware.ts`](../../../src/frontend/src/middleware.ts), [`PrivateArea.tsx`](../../../src/frontend/src/components/auth/PrivateArea.tsx), [`AuthShell.tsx`](../../../src/frontend/src/components/auth/AuthShell.tsx), [`AuthContext.tsx`](../../../src/frontend/src/context/AuthContext.tsx), [`Header.tsx`](../../../src/frontend/src/components/navigation/Header.tsx), [`NotificationBell.tsx`](../../../src/frontend/src/components/navigation/NotificationBell.tsx), [`navigation.ts`](../../../src/frontend/src/components/navigation/navigation.ts), [`FloatingChatDock.tsx`](../../../src/frontend/src/components/chat/FloatingChatDock.tsx), [`TutorSearchAssistantWidget.tsx`](../../../src/frontend/src/components/ai/TutorSearchAssistantWidget.tsx) |

### 4.3. Backend Container — Tutor Component Diagram (C4 Level 3)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

```mermaid
flowchart TB
    FE["Frontend Container<br/>Next.js (/api/tutors/*, /api/ai/*)"]

    subgraph BE["Backend Container - FastAPI (src/backend)"]
        MAIN["main.py<br/>(CORS, httpx.AsyncClient &<br/>DISABLE_BACKGROUND_SWEEP)"]
        AUTH_DEP["Auth & Role Guards<br/>dependencies/auth.py +<br/>require_verified_tutor / tutor_mode / admin"]
        ROUTER["routers/tutor_profiles.py<br/>(26 REST Endpoints under /api/tutors)"]
        ADJ_ROUTERS["Adjacent Tutor & AI Routers<br/>payout_accounts.py (3), ai_assistant.py (1),<br/>tutor_cv.py (2; GEMINI_CV_FALLBACK_MODEL)"]
        SCHEMA["schemas/tutor_profiles.py<br/>(Pydantic v2 DTOs, ExperienceItem & api_error)"]

        subgraph Services["Tutor & Shared Services (src/backend/services)"]
            SVC_PROF["tutor_profiles.py<br/>(Discovery, Onboarding, Reconcile,<br/>Two-Tier Save, Admin Verify & UC-09.2 Suspend/Referral RPCs)"]
            SVC_CRED["tutor_credentials.py<br/>(Rate Limit, Magic-Byte/SHA-256,<br/>Storage Verify & 120s Signed URL)"]
            SVC_SCH["tutor_schedule.py<br/>(UTC+7 Projection, 30-Day Window,<br/>Splitting, Overlap & Reportable List)"]
            SVC_NOTIF["notifications.py<br/>(28 Templates: 24 Bell+X5 Email &<br/>4 in_app_only Bell via smtp/resend)"]
        end
    end

    subgraph Supa["Supabase Container"]
        GOTRUE["GoTrue Auth (/auth/v1/user)"]
        PG_REST["PostgREST Views & Tables (/rest/v1/*)<br/>26-col public_tutors, public_tutor_reviews,<br/>tutor_suspension_referrals & user_notifications"]
        PG_RPC["PostgreSQL RPCs (/rest/v1/rpc/*)<br/>SECURITY DEFINER save_tutor_profile_changes,<br/>approve / reject / suspend / reinstate / referral RPCs"]
        STORAGE["Storage Buckets<br/>tutor-credentials (Private) & avatars (Public)"]
    end

    FE -->|"HTTPS JSON & Multipart<br/>(Bearer JWT on 24 protected APIs;<br/>no JWT on 2 public discovery APIs)"| MAIN
    MAIN --> ROUTER & ADJ_ROUTERS
    ROUTER --> SCHEMA
    ROUTER -->|"24 protected endpoints"| AUTH_DEP
    ROUTER --> SVC_PROF & SVC_CRED & SVC_SCH
    ADJ_ROUTERS -.->|"Protected Payout & AI CV; public UC-24"| AUTH_DEP & PG_REST & PG_RPC
    SVC_PROF -->|"Verify staged objects"| SVC_CRED
    SVC_PROF -.->|"Dispatch 24 Bell+X5 & 4 Bell-only Alerts"| SVC_NOTIF
    SVC_SCH -->|"require_tutor_mode"| SVC_PROF

    AUTH_DEP --> GOTRUE & PG_REST
    SVC_PROF --> PG_REST & PG_RPC
    SVC_CRED --> PG_REST & STORAGE
    SVC_SCH --> PG_REST
    SVC_NOTIF -.->|"Isolated service_role Bell & X5 outbox"| PG_REST & GOTRUE
```

| Module / API Group | Responsibilities & Endpoints (`26` Tutor Core + `6` Adjacent Tutor/AI) | Guards & Targets | Code Files |
| :--- | :--- | :--- | :--- |
| Entrypoint, auth & schemas | Configures `FRONTEND_ORIGIN` CORS, shared `httpx.AsyncClient`, and `DISABLE_BACKGROUND_SWEEP` sweep guard; verifies GoTrue JWT + `email_confirmed_at` + `profiles` flags; validates payloads (0..5 `ExperienceItem`, `'teaching_proof'`, `tutor_avatar_url`, `moderated_only`) & Vietnamese `api_error` (`10 MB`, max `15` files). | `Authenticated` dependency; Pydantic v2 | [`main.py`](../../../src/backend/main.py), [`dependencies/auth.py`](../../../src/backend/dependencies/auth.py), [`schemas/tutor_profiles.py`](../../../src/backend/schemas/tutor_profiles.py) |
| Public discovery APIs (`2`) | `GET /api/tutors` (`limit=10` default `1..50`, orders by `is_featured_tutor.desc, rating_avg.desc.nullslast, rating_count.desc, verified_at.desc.nullslast`, 4-field `q` search, `"online"` & `_AREA_VARIANT_GROUPS` area filters) and `GET /api/tutors/{profile_id}` (registered last; hydrates `reviews` from `public.public_tutor_reviews`). | Public (`public, max-age=30`) -> `public.public_tutors`, `public.public_tutor_reviews` | [`routers/tutor_profiles.py`](../../../src/backend/routers/tutor_profiles.py), [`services/tutor_profiles.py`](../../../src/backend/services/tutor_profiles.py) |
| Private credential APIs (`3`) | `POST /credentials/upload`, `POST /credentials/{id}/signed-url`, `PATCH /credentials/{id}/deactivate`; enforces `20/300s` rate limit, magic-byte sniffing, SHA-256, `'teaching_proof'` category support, and 120 s signed URLs. | Authenticated / Owner or Admin (`private, no-store`) -> `tutor_credentials` + Storage | [`services/tutor_credentials.py`](../../../src/backend/services/tutor_credentials.py) |
| Onboarding & status APIs (`3`) | `POST /applications` (persists `tutor_avatar_url`), `GET /verification-status`, `GET /operations/{operation_id}` for idempotent submission and network-uncertainty reconciliation. | Authenticated non-verified / Owner -> `rpc/submit_tutor_application`, tables | [`services/tutor_profiles.py`](../../../src/backend/services/tutor_profiles.py) |
| Verified profile & revision APIs (`3`) | `GET /me/profile` (`declared_full_name`, `approved_experience_items`, verified/pending/rejected credentials), `POST /me/profile/save` (immediate teaching/bio/experience edits + moderated identity/academic/portrait changes with `moderated_only` computed strictly server-side), `POST /me/revisions/current/credentials`. | `require_verified_tutor` / `require_tutor_mode` -> `SECURITY DEFINER` `rpc/save_tutor_profile_changes`, `rpc/supplement_tutor_revision_credentials` | [`services/tutor_profiles.py`](../../../src/backend/services/tutor_profiles.py) |
| Read-only schedule API (`1`) | `GET /me/schedule` projects `Asia/Ho_Chi_Minh` lessons, 30-day `monitoring`/`ended` status, `split_availability_against_lessons`, overlap warnings, and `reportable_classes`. | `require_tutor_mode` -> `public.tutor_schedule_overview` | [`services/tutor_schedule.py`](../../../src/backend/services/tutor_schedule.py) |
| Admin verification APIs (`7`) | `GET /admin/queue`, `GET /admin/applications/{id}`, `GET /admin/revisions/{id}` (`moderated_only` diff handling), and `POST .../approve`, `.../reject` for initial applications & profile revisions. | `require_admin` -> `rpc/approve_tutor_*`, `rpc/reject_tutor_*` + dual-channel `notifications.py` | [`services/tutor_profiles.py`](../../../src/backend/services/tutor_profiles.py), [`services/notifications.py`](../../../src/backend/services/notifications.py) |
| Admin suspension & referral APIs (`UC-09.2`, `7`) | `GET /admin/suspension-referrals`, `POST /admin/suspension-referrals`, `GET /admin/suspension-referrals/{referral_id}`, `POST /admin/suspension-referrals/{referral_id}/dismiss`, `GET /admin/profiles/{profile_id}`, `POST /admin/profiles/{profile_id}/suspend`, `POST /admin/profiles/{profile_id}/reinstate`. | `require_admin` -> `tutor_suspension_referrals`, `rpc/create_tutor_suspension_referral`, `rpc/suspend_tutor_profile`, `rpc/dismiss_tutor_suspension_referral`, `rpc/reinstate_tutor_profile` + dual-channel `notifications.py` | [`routers/tutor_profiles.py`](../../../src/backend/routers/tutor_profiles.py), [`services/tutor_profiles.py`](../../../src/backend/services/tutor_profiles.py) |
| Adjacent Tutor & AI routers (`6`) & dual-channel notifications | Cross-references Tutor payout accounts (`/api/tutors/me/payout-accounts/*`, `3` endpoints), public `UC-24` AI assistant (`POST /api/ai/assistant`, `1` endpoint), `UC-25` AI Tutor CV (`/api/ai/tutor-cv/*`, `2` endpoints with `GEMINI_CV_FALLBACK_MODEL`), and shared `services/notifications.py` (`28` templates: `24` dual-channel `In-App Bell` + multipart HTML/plain-text `X5` email via `smtp`/`resend`, plus `4` `in_app_only` `UC-20`/`UC-23` Bell alerts). | `VerifiedTutorProfileAccount` / Public / `Authenticated` + `tutor` mode; `privileged_supabase.py` for Bell & `X5` outbox | [`routers/payout_accounts.py`](../../../src/backend/routers/payout_accounts.py), [`routers/ai_assistant.py`](../../../src/backend/routers/ai_assistant.py), [`routers/tutor_cv.py`](../../../src/backend/routers/tutor_cv.py), [`services/gemini_cv.py`](../../../src/backend/services/gemini_cv.py), [`services/notifications.py`](../../../src/backend/services/notifications.py) |

### 4.4. Search-Related Data Flow & Public Projection

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

Public tutor search in the finalized PA5 architecture flows through three stages:

1. **Moderation, Two-Tier Self-Edit, Suspension & Publication Write Path:** Initial applications (`UC-07`) require Admin approval (`UC-09`) before publishing `tutor_profiles`, syncing `tutor_avatar_url`, `declared_full_name`, and initial `approved_experience_items` via `trg_tutor_profiles_sync_avatar_from_app` (`#22`, `#28`) and assigning immutable `tutor_code` (`100001+`, `#22`). Post-verification profile updates (`UC-10`, `#28`) execute atomically through **`SECURITY DEFINER`** `save_tutor_profile_changes`: immediate Step 1 self-managed fields (`is_public`, `teaching_formats`, `teaching_areas`, `draft_teaching_areas`, `approved_gender`, `approved_subjects`, `approved_grade_levels`, `approved_bio`, `approved_teaching_methods`, `approved_strengths`, `approved_has_experience`, and 0..5 `approved_experience_items` dual-written to legacy 4 `approved_experience_*` columns) publish immediately; Step 2 identity/academic/portrait changes (`proposed_declared_full_name`, `proposed_tutor_avatar_url`, `proposed_applicant_group`, `proposed_institution`, `proposed_academic_details`, and credentials including `'teaching_proof'`) store server-derived `moderated_only = true` so `approve_tutor_profile_revision` (`UC-09.1`) updates reviewed fields without overwriting newer immediate Step 1 edits (and `sync_tutor_profile_gender_from_revision` skips `moderated_only = true`). Admin suspension (`UC-09.2`) automatically hides the profile from public views via `trg_tutor_profiles_sync_suspension` (`sync_tutor_suspension_to_profile`), and reinstatement restores verified eligibility.
2. **Security-Barrier Projections (`public.public_tutors` & `public.public_tutor_reviews`):** `public.public_tutors` joins `tutor_profiles` (`is_public = true AND verification_status = 'verified'`) with `public_tutor_identities` (`display_name`, `avatar_url`), exposing **26 public columns** (`profile_id`, `account_id`, `display_name`, `COALESCE(NULLIF(BTRIM(tutor_avatar_url), ''), pti.avatar_url) AS avatar_url`, `approved_applicant_group`, `approved_institution`, `approved_academic_details`, `teaching_formats`, `teaching_areas`, `approved_subjects`, `approved_grade_levels`, `approved_bio`, `approved_teaching_methods`, `approved_strengths`, `approved_has_experience`, legacy 3 experience text columns (`approved_experience_workplace`, `approved_experience_period`, `approved_experience_summary`) kept in sync by `#28` dual-write, `verified_at`, `updated_at`, `approved_gender`, `tutor_code`, `tutor_avatar_url`, `rating_avg`, `rating_count`, `is_featured_tutor`) while omitting `hourly_rate_vnd` (deprecated in Migration `#11`), private PII (`declared_full_name`, phone, email), and `tutor_credentials`. `public.public_tutor_reviews` (`#23` + `#29`) projects verified non-revoked reviews with `mask_reviewer_display_name()` preserving two-word Vietnamese role prefixes (`Phụ huynh`, `Học viên`, `Học sinh`, `Người học`).
3. **Active Query & Integrated Consumers:** [`PublicTutorDirectory.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDirectory.tsx) (`/tutors`), [`HomeMarketplace.tsx`](../../../src/frontend/src/components/home/HomeMarketplace.tsx) (`/`), [`PublicTutorDetail.tsx`](../../../src/frontend/src/components/tutors/PublicTutorDetail.tsx) (`/tutors/[id]`), Tuition candidate views (`UC-12`–`UC-16` including Direct Tutor Registration `#24`), `UC-20` `class_message_inbox` (`#27`), and **`UC-24` AI Tutor Search Assistant** ([`services/mcp_assistant_tools.py`](../../../src/backend/services/mcp_assistant_tools.py) -> `public.public_tutors`) share `public.public_tutors` (`Cache-Control: public, max-age=30`).

| Search Parameter / Field | Frontend UI (`/tutors` & `/`) | Backend Query & PostgREST Filter (`services/tutor_profiles.py`) | `public.public_tutors` / View Target |
| :--- | :--- | :--- | :--- |
| Keyword (`q`) | Search input | Strips `* % _ , ( )` -> `or=(display_name.ilike.*q*,approved_institution.ilike.*q*,approved_bio.ilike.*q*,tutor_code.ilike.*q*)` | `display_name`, `approved_institution`, `approved_bio`, `tutor_code` (`#22`) |
| Subject & teaching format | Subject & format dropdowns | `normalize_subject_name()` -> `approved_subjects=cs.{"<subject>"}`; `teaching_formats=cs.{<format>}` | `approved_subjects`, `teaching_formats` |
| Gender (`gender`) | Gender dropdown | `approved_gender=eq.<gender>` (`male`, `female`, `other`) | `approved_gender` (Migration `#9`) |
| Grade level & school | Grade & school dropdowns | `approved_grade_levels=cs.{<grade_level>}`; `approved_institution=ilike.*<school>*` | `approved_grade_levels`, `approved_institution` |
| Teaching area (`area`) | Area dropdown (incl. `"Online"`) | `"online"` shortcut -> `teaching_formats=cs.{online}`; `_AREA_VARIANT_GROUPS` (`Thủ Đức` variants) -> `or=(teaching_areas.cs.{...})`; else `teaching_areas=cs.{"<area>"}` | `teaching_areas`, `teaching_formats` |
| Sort & pagination | `/tutors` page size **`12`** (`PUBLIC_TUTORS_PAGE_SIZE`); `/` embedded **`10`** (`HOME_TUTORS_PAGE_SIZE`) & rail **`6`** | `order=is_featured_tutor.desc,rating_avg.desc.nullslast,rating_count.desc,verified_at.desc.nullslast`, `limit` (`1..50`, default `10`), `offset`, `Content-Range` total | `is_featured_tutor`, `rating_avg`, `rating_count`, `verified_at`, `updated_at` |
| Detail hydration & private fields | `/tutors/[id]` ratings & profile card; no rate or raw proofs | `GET /api/tutors/{profile_id}` hydrates `reviews` from `public.public_tutor_reviews`; credentials require Owner/Admin JWT + 120 s signed URL | `public.public_tutor_reviews` (`#23`, `#29`); `hourly_rate_vnd` dropped (`#11`); PII & proofs omitted |

### 4.5. Database, Storage & Cross-Domain Boundaries

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

| Database / Storage Object | Migration(s) | Purpose & Access Control |
| :--- | :--- | :--- |
| `tutor_applications`, `tutor_profiles`, `tutor_profile_revisions`, `tutor_credentials` | [`20261126090000`](../../../src/supabase/migrations/20261126090000_create_tutor_foundation.sql), [`20261128090000`](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql), [`20261129100000`](../../../src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql), [`20261130100000`](../../../src/supabase/migrations/20261130100000_deprecate_tutor_desired_hourly_rate.sql), [`20261205180000`](../../../src/supabase/migrations/20261205180000_tutor_suspension_management.sql), [`20261211120000`](../../../src/supabase/migrations/20261211120000_add_tutor_card_avatar_and_code.sql), [`20261212120000`](../../../src/supabase/migrations/20261212120000_add_direct_messaging_and_ratings.sql), [`20261216120000`](../../../src/supabase/migrations/20261216120000_flexible_tutor_profile_and_multi_experience.sql) | Core Tutor RLS tables: immutable `tutor_code` (`100001+`, `tutor_profile_code_seq`, `trg_tutor_profiles_code_immutable`), `3:4` `tutor_avatar_url`, `declared_full_name`, `approved_experience_items` (0..5 validated via `is_valid_tutor_experience_items()` + legacy 4-col dual-write), `rating_avg`/`rating_count`/`is_featured_tutor`, `'teaching_proof'` credential category, `moderated_only` column insert/update revoke + `approved_*` direct update revoke, `review_version` bump trigger, `trg_tutor_credentials_verify_storage_object`, `trg_tutor_profiles_sync_avatar_from_app`, `sync_tutor_profile_gender_from_revision` (`moderated_only` guard), and `trg_tutor_profiles_sync_suspension`. |
| `public.tutor_suspension_referrals` | [`20261205180000`](../../../src/supabase/migrations/20261205180000_tutor_suspension_management.sql) | Admin-only referral intake queue linking severe `UC-22` dispute violations (`22-A8`) to `UC-09.2` suspension/dismissal actions. |
| `public.tutor_reviews`, `public.public_tutor_reviews` | [`20261212120000`](../../../src/supabase/migrations/20261212120000_add_direct_messaging_and_ratings.sql), [`20261217120000`](../../../src/supabase/migrations/20261217120000_preserve_reviewer_role_prefix_masking.sql) | Verified learner ratings (30-day submit, 7-day edit, cancellation revocation via `trg_sync_messaging_and_rating_on_engagement_change` + `recalculate_tutor_rating_stats()`); `public.public_tutor_reviews` (`SELECT` for `anon`, `authenticated`, `service_role`) dynamically reflects `mask_reviewer_display_name()` preserving two-word Vietnamese role prefixes (`#29`). |
| `public.public_tutors`, `public.public_tutor_identities` | [`20261116090000`](../../../src/supabase/migrations/20261116090000_create_account_profiles.sql), [`20261130100000`](../../../src/supabase/migrations/20261130100000_deprecate_tutor_desired_hourly_rate.sql), [`20261211120000`](../../../src/supabase/migrations/20261211120000_add_tutor_card_avatar_and_code.sql), [`20261212120000`](../../../src/supabase/migrations/20261212120000_add_direct_messaging_and_ratings.sql) | **26-column** security-barrier public discovery view (`SELECT` for `anon`, `authenticated`, `service_role`) exposing `COALESCE(tutor_avatar_url, avatar_url)`, `tutor_code`, `tutor_avatar_url`, `rating_avg`, `rating_count`, `is_featured_tutor`, and dual-synced experience columns. |
| `public.tutor_schedule_overview` | [`20261126092000`](../../../src/supabase/migrations/20261126092000_create_insurance_and_notifications_foundation.sql), [`20261128090000`](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql) | Security-barrier schedule view joining engagements, tuition requests, submitted schedule reports, and learner availability slots. |
| `storage.buckets('tutor-credentials')` & `storage.buckets('avatars')` | [`20261123180000`](../../../src/supabase/migrations/20261123180000_fix_account_profiles_and_storage.sql), [`20261126050000`](../../../src/supabase/migrations/20261126050000_allow_avatar_delete_policy.sql), [`20261126090000`](../../../src/supabase/migrations/20261126090000_create_tutor_foundation.sql), [`20261129090000`](../../../src/supabase/migrations/20261129090000_increase_avatar_bucket_limit_10mb.sql), [`20261129100000`](../../../src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql) | Private `tutor-credentials` bucket (`public = false`, 10 MB; owner delete only when unreferenced via `is_tutor_credential_path_referenced`) and public `avatars` bucket (`public = true`, 10 MB `JPEG`/`PNG`, owner-scoped upload/delete hosting `3:4` `{accountId}/tutor-card-{uuid}.jpg` portraits via `avatarUpload.ts`). |
| `approve_tutor_*`, `reject_tutor_*`, `create_tutor_suspension_referral`, `suspend_tutor_profile`, `dismiss_tutor_suspension_referral`, `reinstate_tutor_profile`, `save_tutor_profile_changes` RPCs | [`20261126090000`](../../../src/supabase/migrations/20261126090000_create_tutor_foundation.sql), [`20261128090000`](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql), [`20261205180000`](../../../src/supabase/migrations/20261205180000_tutor_suspension_management.sql), [`20261211120000`](../../../src/supabase/migrations/20261211120000_add_tutor_card_avatar_and_code.sql), [`20261216120000`](../../../src/supabase/migrations/20261216120000_flexible_tutor_profile_and_multi_experience.sql) | `SECURITY DEFINER` RPCs: Admin verification/suspension RPCs enforce `is_admin`, `review_version`, idempotency, and `tutor_profiles -> tutor_profile_revisions` lock order (respecting `moderated_only` in `approve_tutor_profile_revision`); `save_tutor_profile_changes` (`#28`) enforces `is_tutor` + `active_role = 'tutor'`, server-side `moderated_only` derivation, and 0..5 `experience_items` dual-sync. |
| `submit_tutor_application`, `supplement_tutor_revision_credentials` | [`20261129100000`](../../../src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql), [`20261130100000`](../../../src/supabase/migrations/20261130100000_deprecate_tutor_desired_hourly_rate.sql), [`20261211120000`](../../../src/supabase/migrations/20261211120000_add_tutor_card_avatar_and_code.sql) | `SECURITY INVOKER` atomic workflow RPCs persisting `tutor_avatar_url`, preserving pending revisions, and omitting deprecated `proposed_hourly_rate_vnd`. |

- **Authentication & Roles (`UC-01`–`UC-06`):** `dependencies/auth.py`, `AuthContext`, `PrivateArea`, and `middleware.ts` supply verified `profiles` flags (`is_tutor`, `active_role`, `is_admin`); `Header.tsx` and `AuthShell.tsx` share `/icon.svg` branding.
- **Direct Messaging & Notifications (`UC-20`, `X5`):** `class_conversations`, `class_messages` (`#23`), and `class_chat_preferences`, `class_chat_hidden_messages`, `class_message_inbox` (`#27`) power global `FloatingChatDock.tsx` (Admin-excluded per `NFR-11`) and `/messages`; `NotificationBell.tsx` (`user_notifications`, `#18`) and `services/notifications.py` deliver 28 notification templates (`24` dual-channel `In-App Bell` + multipart `X5` email, plus `4` `in_app_only` `UC-20`/`UC-23` Bell alerts).
- **Verified Ratings (`UC-23`), Schedule & Managing (`UC-17`–`UC-22`):** [`TutorReviewWorkspace.tsx`](../../../src/frontend/src/components/reviews/TutorReviewWorkspace.tsx) (`/bookings/[engagementId]/review`) writes `tutor_reviews` (`#23`) surfaced on `/tutors/[id]` via `public.public_tutor_reviews` (`#29`) and `public.public_tutors`; `tutor_schedule_overview` & `TutorScheduleCalendar` hand off `reportable_classes` to `/bookings/[engagementId]/schedule-report` (`UC-17a`); `/admin` partitions `?view=verification` (Tutor verification & `UC-09.2` suspension), `?view=selections` (Admin `UC-16` candidate selection), and `?view=disputes|transactions` (Dispute/Settlement, linking `22-A8` referrals directly to `?view=verification&referralId=...`).
- **Tuition (`UC-12`–`UC-16`) & AI Tools (`UC-24`, `UC-25`):** `PublicTutorDetail` CTA (`/requests/new?preferredTutorProfileId=...`) feeds `#24` Direct Tutor Registration (`add_direct_tutor_registration_flow.sql`); `#25` enables `reapply_tuition_application` (`withdrawn -> pending`); `#26` adds `list_public_classes`; `UC-24` (`TutorSearchAssistantWidget` / `TutorAssistantConversationPane` in `FloatingChatDock`) queries `public.public_tutors`; `TutorProfileWorkspace` routes verified Tutors to [`tutor/ai-cv/page.tsx`](../../../src/frontend/src/app/tutor/ai-cv/page.tsx) (`UC-25`, up to 3 successful PNG generations via [`services/gemini_cv.py`](../../../src/backend/services/gemini_cv.py) with `GEMINI_CV_FALLBACK_MODEL`).

### 4.6. Implementation & Verification Status

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

- **Automated test suites:**
  - **Backend (`24` `unittest` files under `src/backend/tests/`):** includes [`test_tutor_profiles.py`](../../../src/backend/tests/test_tutor_profiles.py), [`test_tutor_applications.py`](../../../src/backend/tests/test_tutor_applications.py), [`test_tutor_schedule.py`](../../../src/backend/tests/test_tutor_schedule.py), [`test_tutor_cv.py`](../../../src/backend/tests/test_tutor_cv.py), [`test_gemini_cv.py`](../../../src/backend/tests/test_gemini_cv.py), [`test_ai_assistant.py`](../../../src/backend/tests/test_ai_assistant.py), [`test_tutor_reviews.py`](../../../src/backend/tests/test_tutor_reviews.py), [`test_direct_messaging.py`](../../../src/backend/tests/test_direct_messaging.py), [`test_direct_tutor_registration.py`](../../../src/backend/tests/test_direct_tutor_registration.py), [`test_classes_pagination_rpc.py`](../../../src/backend/tests/test_classes_pagination_rpc.py), [`test_notifications.py`](../../../src/backend/tests/test_notifications.py), [`test_pa5_cross_module_and_ai.py`](../../../src/backend/tests/test_pa5_cross_module_and_ai.py), and peer Tuition/Managing/Auth suites.
  - **Frontend (`33` test files = `28` Vitest `.test.tsx`/`.test.ts` + `5` `node:test` `.test.mts`):** includes [`PublicTutorSearch.test.tsx`](../../../src/frontend/src/components/tutors/__tests__/PublicTutorSearch.test.tsx), [`TutorProfileWorkspace.test.tsx`](../../../src/frontend/src/components/tutors/__tests__/TutorProfileWorkspace.test.tsx), [`VerificationStatusView.test.tsx`](../../../src/frontend/src/components/tutors/__tests__/VerificationStatusView.test.tsx), [`TutorReview.test.tsx`](../../../src/frontend/src/components/reviews/__tests__/TutorReview.test.tsx), [`TutorAssistantConversationPane.test.tsx`](../../../src/frontend/src/components/ai/__tests__/TutorAssistantConversationPane.test.tsx), [`FloatingChatDock.test.tsx`](../../../src/frontend/src/components/chat/__tests__/FloatingChatDock.test.tsx), [`ClassBoard.test.tsx`](../../../src/frontend/src/components/classes/__tests__/ClassBoard.test.tsx), [`Header.test.tsx`](../../../src/frontend/src/components/navigation/__tests__/Header.test.tsx), [`NotificationBell.test.tsx`](../../../src/frontend/src/components/navigation/__tests__/NotificationBell.test.tsx), [`AvatarCropModal.test.tsx`](../../../src/frontend/src/components/ui/__tests__/AvatarCropModal.test.tsx), [`HomePage.test.tsx`](../../../src/frontend/src/components/home/__tests__/HomePage.test.tsx), [`validation.test.mts`](../../../src/frontend/src/lib/tutors/__tests__/validation.test.mts), [`requestRace.test.mts`](../../../src/frontend/src/lib/tutors/__tests__/requestRace.test.mts), [`scheduleOverlap.test.mts`](../../../src/frontend/src/lib/tutors/__tests__/scheduleOverlap.test.mts), and [`assistantGuard.test.mts`](../../../src/frontend/src/lib/ai/__tests__/assistantGuard.test.mts).
  - **Database & RLS PGlite (`18` suites / `56` `test()` calls across Migrations `#1`–`#29`):** includes [`rls_x2_audit.test.mjs`](../../../src/supabase/tests/rls_x2_audit.test.mjs), [`tutor_credential_storage_guard.test.mjs`](../../../src/supabase/tests/tutor_credential_storage_guard.test.mjs), [`cv_generation_quota.test.mjs`](../../../src/supabase/tests/cv_generation_quota.test.mjs), [`pa5_migration_21.test.mjs`](../../../src/supabase/tests/pa5_migration_21.test.mjs) through [`pa5_migration_25.test.mjs`](../../../src/supabase/tests/pa5_migration_25.test.mjs), [`public_classes_rpc.test.mjs`](../../../src/supabase/tests/public_classes_rpc.test.mjs), [`pa5_migration_27.test.mjs`](../../../src/supabase/tests/pa5_migration_27.test.mjs), [`pa5_migration_28.test.mjs`](../../../src/supabase/tests/pa5_migration_28.test.mjs), and [`pa5_migration_29.test.mjs`](../../../src/supabase/tests/pa5_migration_29.test.mjs).
- **Integrated runtime & staging parity status:** Public Tutor discovery runs embedded on `/` (`HOME_TUTORS_PAGE_SIZE = 10` paired with the desktop `240 px` 6-portrait Featured Tutor rail and `/tutoring-desk.svg` hero) and standalone at `/tutors` (`PUBLIC_TUTORS_PAGE_SIZE = 12`) and `/tutors/[id]` (structured **THÔNG TIN GIA SƯ** card with `3:4` portrait, `Mã số`, multi-entry teaching experience, **Đăng ký học với gia sư này** CTA, and Google Maps–style `UC-23` verified ratings with `#29` role-prefix masking), integrated across `UC-07`–`UC-11` (`#28` `SECURITY DEFINER` save + 0..5 `experience_items` + `'teaching_proof'`), `UC-12`–`UC-16` (`#24` Direct Registration, `#25` Withdrawn Reapply, `#26` `list_public_classes`), `UC-20` (`FloatingChatDock` + `#27` Chat Inbox per `NFR-11`), `UC-23` Verified Ratings, `UC-24` AI Search Assistant, `UC-25` AI Tutor CV (`GEMINI_CV_FALLBACK_MODEL`), `UC-22 -> UC-09.2` suspension referrals, and `28` notification templates (`24` dual-channel `In-App Bell` + multipart `X5` email, plus `4` `in_app_only` Bell alerts; `DISABLE_BACKGROUND_SWEEP`). Staging/production Supabase projects must execute all 29 forward-only migrations (`#1`–`#29`) in ascending order and verify hosted environment settings operationally outside repository inspection.

---

## 5. Domain Component Map Input: Managing & Insurance (`C4`)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

> **PA5 Source Scope (18/12/2026):** Synchronized with the finalized PA5 codebase (`29` SQL migrations, `33` RLS-protected public tables, `5` public views [`4` security-barrier + `1` security-invoker `class_message_inbox`], `3` Storage buckets [`1` public `avatars` + `2` private `tutor-credentials`, `insurance-evidence`], `17` FastAPI routers / `95` HTTP endpoints, `28` notification templates [`24` dual-channel In-App Bell + X5 Email + `4` In-App-only for chat/ratings], `24` BE [`200`] / `28` Vitest [`275`] + `5` `.mts` + `3` `.test.mjs` / `18` PGlite suites). Change log: [changes-architecture-b1-c4-pa5.md](changes-architecture-b1-c4-pa5.md).

### 5.1. Scope
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

This section maps the finalized frontend components, backend APIs/services, and database/storage boundaries across the integrated PA5 architecture (**29 SQL migrations**, **33 RLS-protected public tables**, **5 public views** (4 security-barrier views and 1 security-invoker view `class_message_inbox`), **3 Supabase Storage buckets** (1 public `avatars`; 2 private `tutor-credentials`, `insurance-evidence`), **17 FastAPI routers / 95 HTTP endpoints**, and **28 notification templates (24 dual-channel In-App Bell + X5 Email and 4 In-App-only for chat/ratings)**) for class engagement transactions, schedule reporting (`UC-17a`), brokerage fee settlement (`UC-18`), post-trial continuation (`UC-17b`), 30-day insurance claims (`UC-19`), support tickets (`UC-21`), Admin arbitration, manual payouts, `22-A8` severe-violation suspension referrals (`UC-22` -> `UC-09.2`), and post-assignment/cancellation handoffs to `UC-20` Direct Messaging (with `class_chat_preferences` and `class_chat_hidden_messages`) and `UC-23` Verified Ratings.

### 5.2. Component Map
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

```mermaid
flowchart TB
  subgraph FE["Frontend — Next.js / React"]
    Entry["Admin UC-16 Selection (/admin?view=selections) -> Engagement Entry"]
    Guard["TutorAccessGuard + PrivateArea"]
    Tx["TransactionListView / TransactionDetailView"]
    Plan["FeePlanSelector / VietQrPaymentView / ContinuationPanel"]
    Calendar["ScheduleReportForm / ReopenRecruitmentCard"]
    Claim["InsuranceEstimatorView"]
    Ticket["TicketFormStepper / TicketDetailView / PrivateEvidenceUploader"]
    Admin["AdminDisputeQueue / AdminDisputeDetail (22-A8 Referral Card) / ManualPayoutModal"]
    ChatUI["NotificationBell / FloatingChatDock & DirectMessagingWorkspace (UC-20) / TutorReviewWorkspace (UC-23)"]
    Client["apiClient + AuthContext + insuranceStatus.ts"]
    Entry --> Tx
    Guard --> Tx
    Tx --> Plan & Calendar & Claim
    Tx -.->|"assigned / cancelled handoff"| ChatUI
    Claim --> Ticket
    Plan & Calendar & Claim & Ticket & Admin & ChatUI --> Client
  end
  subgraph BE["Backend — FastAPI (17 routers / 95 endpoints)"]
    Guards["User-JWT / Verified Tutor / Learner / Admin Guards"]
    Routes["transactions (9) / payments (4) / bookings (4) / support (4) / admin_disputes (11)"]
    ChatRev["messages (5) / reviews (3) / notifications (3)"]
    TutorRef["routers/tutor_profiles.py (POST /api/tutors/admin/suspension-referrals)"]
    Money["money: fees / coverage / rounding"]
    Provider["payment_provider: QR / webhook / reconciliation"]
    Workers["internal_jobs (2) / deadline_sweep / notifications (28 templates: 24 dual-channel + 4 In-App-only; DISABLE_BACKGROUND_SWEEP=true)"]
    Guards --> Routes & ChatRev & TutorRef
    Routes --> Money & Provider
    Routes & Workers -.->|"dual-channel enqueue + immediate dispatch"| Workers
  end
  subgraph DB["Supabase (29 migrations / 33 tables / 5 views / 3 buckets)"]
    Tuition["tuition_requests / class_applications / availability_slots"]
    Engagement["class_engagements / schedule_reports"]
    Finance["payment_obligations / payment_sessions / payment_ledger / deposit_refunds"]
    Cases["insurance_claims / support_tickets / ticket_supplements / arbitration_decisions / payouts / payment_exception_dispositions"]
    Handoff["class_conversations / class_messages / class_chat_preferences (#27) / class_chat_hidden_messages / tutor_reviews (#23)"]
    Referrals["tutor_suspension_referrals (Migration #16)"]
    RPC["Atomic RPCs / X2 RLS / Triggers"]
    Evidence["Private Storage: insurance-evidence / ticket_evidence"]
    Outbox["user_notifications (#18) / email_notifications (X5)"]
  end
  Client -->|"Bearer JWT / JSON"| Guards
  Routes & ChatRev -->|"User-JWT"| RPC
  Admin -.->|"22-A8 Referral Submit"| TutorRef
  TutorRef -->|"Admin User-JWT"| Referrals
  Routes -->|"Admin GET /disputes/{ticket_id} referral lookup"| Referrals
  RPC --> Tuition & Engagement & Finance & Cases & Handoff
  Ticket -->|"Supabase User Session Direct Upload"| Evidence
  Workers -->|"Isolated service_role (privileged_supabase)"| Finance & Outbox
  Provider -.->|"Incoming QR & Webhook Reconciliation (default sandbox)"| Bank["SePay / VietQR"]
  Workers -.->|"X5 multipart HTML+text Email (SMTP+STARTTLS / Resend)"| Mail["SMTP+STARTTLS / Resend (X5)"]
```

### 5.3. Frontend Components and Responsibilities
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Component / Screen | Responsibility | Source |
| :--- | :--- | :--- |
| `TutorAccessGuard` | Enforces verified Tutor Mode access on `/transactions/*` routes alongside `PrivateArea`. | [TutorAccessGuard.tsx](../../../src/frontend/src/components/transactions/TutorAccessGuard.tsx) |
| `TransactionListView`, `TransactionDetailView` | List and inspect class engagements; entry points for fee plans, payment, schedule reporting, and 30-day insurance. | [TransactionListView.tsx](../../../src/frontend/src/components/transactions/TransactionListView.tsx), [TransactionDetailView.tsx](../../../src/frontend/src/components/transactions/TransactionDetailView.tsx) |
| `FeePlanSelector`, `VietQrPaymentView`, `ContinuationPanel` | Select eligible fee plans (`30%` prepaid / `35%` postpaid + `100,000 VND` deposit), display SePay incoming transfer QR and server-verified reconciliation status, and confirm post-trial continuation (`UC-17b`). | [FeePlanSelector.tsx](../../../src/frontend/src/components/transactions/FeePlanSelector.tsx), [VietQrPaymentView.tsx](../../../src/frontend/src/components/transactions/VietQrPaymentView.tsx), [ContinuationPanel.tsx](../../../src/frontend/src/components/transactions/ContinuationPanel.tsx) |
| `ScheduleReportForm` | Report the first trial lesson and/or recurring weekly schedule according to the payment plan and fixed/flexible schedule mode (`UC-17a`). | [ScheduleReportForm.tsx](../../../src/frontend/src/components/bookings/ScheduleReportForm.tsx) |
| `ReopenRecruitmentCard` | Request recruitment reopening subject to cancellation eligibility and Learner consent. | [ReopenRecruitmentCard.tsx](../../../src/frontend/src/components/bookings/ReopenRecruitmentCard.tsx) |
| `InsuranceEstimatorView` | Display engagement-derived fees and session rates; collect taught-session count (bounded to the 4-week coverage cap `0 .. sessions_per_week * 4`, matching backend `HTTP 422` enforcement) and actual class stop date; submit a 30-day insurance claim (`UC-19`) for Admin review. | [InsuranceEstimatorView.tsx](../../../src/frontend/src/components/transactions/InsuranceEstimatorView.tsx) |
| `TicketFormStepper`, `TicketDetailView`, `PrivateEvidenceUploader` | Create, track, and supplement support tickets (`UC-21`) and upload private evidence directly to the `insurance-evidence` bucket. | [TicketFormStepper.tsx](../../../src/frontend/src/components/support/TicketFormStepper.tsx), [TicketDetailView.tsx](../../../src/frontend/src/components/support/TicketDetailView.tsx), [PrivateEvidenceUploader.tsx](../../../src/frontend/src/components/support/PrivateEvidenceUploader.tsx) |
| `AdminDisputeQueue`, `AdminDisputeDetail`, `ManualPayoutModal` | Review transaction/dispute queues and details with enriched readable metadata (`request_code`, `class_title`, `tutor_name`, `provider_transaction_id`, plus `tuition_request.title` on `AdminDisputeDetail` case detail views and readable `#XXXXXXXX` fallback instead of raw UUIDs), record arbitration decisions (`UC-22`), verify payout accounts, confirm manual payouts with transfer reference & private evidence, and submit/inspect **`22-A8` Severe-Violation Suspension Referrals** (`POST /api/tutors/admin/suspension-referrals`, deep-linking to `/admin?view=verification&referralId=<id>`). | [AdminDisputeQueue.tsx](../../../src/frontend/src/components/admin/disputes/AdminDisputeQueue.tsx), [AdminDisputeDetail.tsx](../../../src/frontend/src/components/admin/disputes/AdminDisputeDetail.tsx), [ManualPayoutModal.tsx](../../../src/frontend/src/components/admin/disputes/ManualPayoutModal.tsx) |
| `NotificationBell`, `FloatingChatDock`, `DirectMessagingWorkspace` (`ConversationTools` / `useChatInbox`), `TutorReviewWorkspace` | Downstream cross-module surfaces driven by engagement assignment/cancellation: In-App Bell notifications (`user_notifications`), `UC-20` class chat with `#27` pin/mute/unread/hide/self-delete inbox controls, and `UC-23` 30-day Learner rating & 7-day edit window (`/bookings/[engagementId]/review`). | [NotificationBell.tsx](../../../src/frontend/src/components/navigation/NotificationBell.tsx), [FloatingChatDock.tsx](../../../src/frontend/src/components/chat/FloatingChatDock.tsx), [DirectMessagingWorkspace.tsx](../../../src/frontend/src/components/messages/DirectMessagingWorkspace.tsx), [TutorReviewWorkspace.tsx](../../../src/frontend/src/components/reviews/TutorReviewWorkspace.tsx) |
| `AuthContext`, `apiClient`, `insuranceStatus.ts` | Manage sessions, Bearer tokens, API error classification, session-switch response rejection, and shared `getObligationStatusUi(kind, status)` unambiguous Vietnamese status formatting (`Đã nộp tiền cọc` vs `Đã thanh toán phí môi giới`) with responsive wrapping (`shrink-0 sm:whitespace-nowrap`). | [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx), [apiClient.ts](../../../src/frontend/src/lib/apiClient.ts), [insuranceStatus.ts](../../../src/frontend/src/lib/insuranceStatus.ts) |

Production routes include `/bookings`, `/bookings/[engagementId]/schedule-report`, `/bookings/[engagementId]/review`, `/messages`, `/transactions`, `/transactions/[engagementId]/*`, `/support/*`, `/admin?view=disputes`, `/admin?view=transactions`, and `/admin/disputes/[caseId]`. On `/admin`, `view=verification` is reserved for the Tutor verification/suspension portal and `view=selections` is reserved for the Tuition Admin `UC-16` candidate selection portal.

### 5.4. Backend APIs and Services
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

System-wide, the FastAPI backend exposes **17 routers / 95 HTTP endpoints** (`src/backend/routers/`); Managing, Insurance, Notification, and post-assignment handoff endpoints are:

| Component | Main APIs / Responsibilities | Source |
| :--- | :--- | :--- |
| `transactions` router (`9`) | `GET /api/transactions`, `POST /from-application/{application_id}`, engagement details, fee plans, post-trial continuation, insurance summary, estimate, and claim submission (enforcing 4-week taught-session cap validation with `HTTP 422` on `/insurance/estimate` and `/insurance/claim`). | [transactions.py](../../../src/backend/routers/transactions.py) |
| `bookings` router (`4`) | `GET /api/bookings/overview`, `GET`/`POST /api/bookings/engagements/{engagement_id}/schedule-report`, and `POST .../reopen`. | [bookings.py](../../../src/backend/routers/bookings.py) |
| `payments` router (`4`) | `POST /api/payments/{engagement_id}/sessions`, `GET /api/payments/sessions/{session_id}/status`, `POST /api/payments/sessions/{session_id}/sandbox-simulate`, and `POST /api/webhooks/payments/{provider}` for SePay reconciliation. | [payments.py](../../../src/backend/routers/payments.py) |
| `support` router (`4`) | `POST /api/support/tickets`, operation-ID lookup, ticket detail (with post-auth 120 s signed evidence URLs), and supplementary evidence submissions. | [support.py](../../../src/backend/routers/support.py) |
| `admin_disputes` router (`11`) | `/api/admin/transactions`, `/payout-accounts` & `/payout-accounts/{payout_account_id}/review`, `/disputes`, `/disputes/{ticket_id}` *(reading linked `suspension_referral` from `public.tutor_suspension_referrals`)*, arbitration decisions, deposit-refund reviews, payment-exception resolution, and manual payout completion, with chunked parallel metadata enrichment (`request_code`, `class_title`, `tutor_name`, `provider_transaction_id`) across queues and detail views. | [admin_disputes.py](../../../src/backend/routers/admin_disputes.py) |
| `notifications` (`3`), `messages` (`5`), & `reviews` (`3`) handoff routers | In-App Notification Bell list/read-all/mark-read (`notifications`), `UC-20` thread listing, messaging, `#27` `PATCH /threads/{engagement_id}/preferences` (pin/mute/unread/hide), & `DELETE /threads/{engagement_id}/messages/{message_id}` (`messages`), plus `UC-23` Learner review submit/edit (`reviews`). | [notifications.py](../../../src/backend/routers/notifications.py), [messages.py](../../../src/backend/routers/messages.py), [reviews.py](../../../src/backend/routers/reviews.py) |
| Auth guards | Enforce User-JWT, `email_confirmed_at`, Dual-Role, fail-closed Tutor verification, and Admin guards. | [dependencies/auth.py](../../../src/backend/dependencies/auth.py) |
| `money` & `payment_provider` | Integer VND fee/insurance calculations (`round_vnd_to_thousand`), QR generation, webhook authentication, and SePay transfer lookup (`sandbox` provides an inline SVG placeholder). | [money.py](../../../src/backend/services/money.py), [payment_provider.py](../../../src/backend/services/payment_provider.py) |
| `internal_jobs` (`2`), `deadline_sweep`, `notifications`, `privileged_supabase` | Cron-protected deadline sweeps and outbox dispatch (`X-Cron-Secret`), isolated `service_role` reconciliation/120 s evidence signing, and **28 notification templates (24 dual-channel In-App Bell + X5 Email and 4 In-App-only for chat/ratings)** persisting In-App Bell records (`user_notifications`) and dispatching `X5` `multipart/alternative` HTML+plain-text emails via `SMTP+STARTTLS` or `Resend`, supporting `DISABLE_BACKGROUND_SWEEP=true` for immediate serverless Vercel dispatch. | [internal_jobs.py](../../../src/backend/routers/internal_jobs.py), [deadline_sweep.py](../../../src/backend/services/deadline_sweep.py), [notifications.py](../../../src/backend/services/notifications.py), [privileged_supabase.py](../../../src/backend/services/privileged_supabase.py) |

### 5.5. Database and Cross-Module Boundaries
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Data Group | Integration / Responsibility |
| :--- | :--- |
| `tuition_requests`, `class_applications`, `availability_slots` | Tuition module supplies requests, applicants, and schedule slots. An Admin-selected `application_id` creates/resolves an engagement; subsequent Managing & Insurance screens operate on `engagement_id`. |
| `class_engagements`, `schedule_reports` | Store engagement snapshots, fee plans, and first-lesson/recurring schedule reports; Tutor calendar reads `tutor_schedule_overview`. |
| `payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds` | Store brokerage fee obligations, QR sessions, reconciled SePay receipts, and separate `100,000 VND` postpaid commitment deposits (refunded manually by Admin after timely full fee verification; never deducted from the 35% fee). |
| `insurance_claims`, `support_tickets`, `ticket_evidence`, `ticket_supplements` | Store claim records, taught-session counts, stop dates, supplementary case notes (`Migration #17`), and private evidence paths (`insurance-evidence` bucket). Admin arbitration determines refund approval; frontend estimates are advisory only. |
| `arbitration_decisions`, `payouts`, `payment_exception_dispositions` | Record Admin decisions, manual outgoing disbursements (requiring transfer reference + private proof), and payment exception resolutions. |
| `tutor_profiles`, `tutor_payout_accounts`, `tutor_suspension_referrals` | Tutor module supplies verification status and payout account records, and receives severe-violation referrals (`22-A8`) through `public.tutor_suspension_referrals` (`Migration #16`). |
| `user_notifications` (`#18`), `email_notifications` | In-App & `X5` email persistence (`user_notifications` In-App Bell + `email_notifications` outbox) across **28 notification templates (24 dual-channel In-App Bell + X5 Email and 4 In-App-only for chat/ratings)** (`multipart/alternative` HTML + plain-text email via `SMTP+STARTTLS` / `Resend`, `DISABLE_BACKGROUND_SWEEP=true`), committed independently of financial integrity. |
| `class_conversations`, `class_messages`, `class_chat_preferences`, `class_chat_hidden_messages` (`#23`, `#27`) & `tutor_reviews` (`#23`) | Cross-module handoff tables triggered on engagement state transitions: `assigned` unlocks `UC-20` messaging and opens the 30-day `UC-23` review window; `#27` adds per-user pin/mute/mark-unread/hide-thread preferences and self-message deletion; `cancelled` atomically hard-deletes chat threads and revokes submitted reviews while recalculating Tutor reputation. |

Across the full schema (**29 SQL migrations**, **33 RLS-protected public tables**, **5 public views** (4 security-barrier views and 1 security-invoker view `class_message_inbox`), and **3 Supabase Storage buckets** (1 public `avatars`; 2 private `tutor-credentials`, `insurance-evidence`)), critical state transitions use atomic RPCs, operation IDs for idempotency, row locks, and `X2` RLS/triggers. See [Migration #10](../../../src/supabase/migrations/20261129110000_extend_insurance_for_prestart_and_rpcs.sql), [Migration #16](../../../src/supabase/migrations/20261205180000_tutor_suspension_management.sql), [Migration #23](../../../src/supabase/migrations/20261212120000_add_direct_messaging_and_ratings.sql), [Migration #27](../../../src/supabase/migrations/20261215120000_chat_inbox_preferences.sql), [Migration #28](../../../src/supabase/migrations/20261216120000_flexible_tutor_profile_and_multi_experience.sql), [Migration #29](../../../src/supabase/migrations/20261217120000_preserve_reviewer_role_prefix_masking.sql), [migration order](../../../src/supabase/migrations/README.md), and [X1 schema](x1_shared_database_schema.md).

### 5.6. Integration Flows
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

1. **An Administrator selects an eligible candidate in Tuition (`/admin?view=selections`, Migration `#15`)**; the system creates/resolves an engagement and the selected verified Tutor chooses an eligible fee plan.
2. Verified payment reconciliation determines contact release (`get_released_engagement_contact`) and engagement status; the frontend never asserts bank receipt independently.
3. The Tutor reports schedule information (`UC-17a`) for the applicable plan and fixed/flexible schedule mode.
4. From an eligible engagement, the Tutor opens `/transactions/{engagementId}/insurance`, estimates coverage, and submits a 30-day insurance claim (`UC-19`) or support ticket (`UC-21`).
5. An Administrator reviews the case (`/admin/disputes/[caseId]`), records an arbitration decision (`UC-22`), and separately confirms any manual outgoing transfer with a transfer reference and private evidence.
6. Where arbitration identifies a severe tutor violation (`22-A8`), the Administrator submits a suspension referral from `AdminDisputeDetail` to `POST /api/tutors/admin/suspension-referrals`, creating a record in `public.tutor_suspension_referrals` and linking directly to `/admin?view=verification&referralId=<id>` for `UC-09.2` suspension review.
7. **Post-Assignment & Cancellation Cross-Module Handoff (`UC-20` / `UC-23` / `X5`):** Upon transition to `assigned`, PostgreSQL triggers unlock the `UC-20` direct messaging conversation (`FloatingChatDock` / `/messages` backed by `#27` `class_chat_preferences` & `class_chat_hidden_messages`) and open the Learner's 30-day `UC-23` verified review window (`/bookings/[engagementId]/review`), emitting `user_notifications` + `X5` dual-channel alerts; conversely, engagement cancellation (`UC-17c`, deadline expiry, or Admin arbitration) atomically hard-deletes the chat thread and revokes any submitted review while recalculating Tutor reputation & Featured Tutor eligibility.

### 5.7. Automated Verification & Operational Scope
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

Managing, Insurance, Notifications, and post-assignment handoff flows are verified across the integrated test suites: **24 backend `unittest` modules (200 tests)** including [`test_payments_and_webhooks.py`](../../../src/backend/tests/test_payments_and_webhooks.py), [`test_schedule_reports.py`](../../../src/backend/tests/test_schedule_reports.py), [`test_insurance_and_support.py`](../../../src/backend/tests/test_insurance_and_support.py), [`test_insurance_review_security.py`](../../../src/backend/tests/test_insurance_review_security.py), [`test_admin_disputes.py`](../../../src/backend/tests/test_admin_disputes.py), [`test_money_and_policy.py`](../../../src/backend/tests/test_money_and_policy.py), [`test_pa5_payments_and_payouts.py`](../../../src/backend/tests/test_pa5_payments_and_payouts.py), [`test_pa5_bookings_support_disputes.py`](../../../src/backend/tests/test_pa5_bookings_support_disputes.py), [`test_notifications.py`](../../../src/backend/tests/test_notifications.py), [`test_direct_messaging.py`](../../../src/backend/tests/test_direct_messaging.py), and [`test_tutor_reviews.py`](../../../src/backend/tests/test_tutor_reviews.py); **28 frontend Vitest suites (275 tests)**, **5 `node:test` `.mts` unit suites**, and **3 script `.test.mjs` suites** including [`test-insurance-ui.test.mjs`](../../../src/frontend/scripts/test-insurance-ui.test.mjs); and **18 PGlite database/RLS suites** replaying all **29 SQL migrations** including [`rls_x2_audit.test.mjs`](../../../src/supabase/tests/rls_x2_audit.test.mjs), [`pa5_migration_17.test.mjs`](../../../src/supabase/tests/pa5_migration_17.test.mjs), [`pa5_migration_19.test.mjs`](../../../src/supabase/tests/pa5_migration_19.test.mjs), [`pa5_migration_20.test.mjs`](../../../src/supabase/tests/pa5_migration_20.test.mjs), [`pa5_migration_21.test.mjs`](../../../src/supabase/tests/pa5_migration_21.test.mjs), [`pa5_migration_22.test.mjs`](../../../src/supabase/tests/pa5_migration_22.test.mjs), [`pa5_migration_23.test.mjs`](../../../src/supabase/tests/pa5_migration_23.test.mjs), [`pa5_migration_24.test.mjs`](../../../src/supabase/tests/pa5_migration_24.test.mjs), [`pa5_migration_25.test.mjs`](../../../src/supabase/tests/pa5_migration_25.test.mjs), [`pa5_migration_27.test.mjs`](../../../src/supabase/tests/pa5_migration_27.test.mjs), [`pa5_migration_28.test.mjs`](../../../src/supabase/tests/pa5_migration_28.test.mjs), [`pa5_migration_29.test.mjs`](../../../src/supabase/tests/pa5_migration_29.test.mjs), [`public_classes_rpc.test.mjs`](../../../src/supabase/tests/public_classes_rpc.test.mjs), and [`cv_generation_quota.test.mjs`](../../../src/supabase/tests/cv_generation_quota.test.mjs). Live SePay webhook callbacks, live `X5` email delivery, and remote Supabase parity remain operational staging checks outside repository-only tests.
