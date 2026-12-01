# B4 - C4 Model Level 1: System Context Diagram & Explanation

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

> **Task ID:** `B4` (Part B - Software Architecture: System Context Diagram)  
> **Updated:** 02/12/2026 *(refreshed from initial `29/11/2026` draft)*  
> **Scope:** System Context (C4 Model Level 1) for **TutorBridge**, covering PA1–PA4 modules and team boundaries: Authentication & Role Switching, Tutor Onboarding/Verification/Schedule (`UC-07`–`UC-11` — Nguyễn Trần Trọng Nhân), Tuition Request, Class Board & Search (`UC-14`, `UC-15`, `UC-16` + non-rate `UC-12`/`UC-13` extensions — Ức Nguyễn Anh Võ), Class Schedule Reporting, Payments, Insurance & Disputes (`UC-17a`, `UC-18`–`UC-22` — Nguyễn Thúy Hiền), and AI/Deployment/Security integrations (`X3`/`X4`/`X5`).  
> **Baselines & Companion Architecture Docs:**
> - Audited against `origin/main` (`77d486e`, containing 12 SQL migrations `20261116090000`–`20261201090000`, Tutor/CV `X4`, Bookings/Insurance/Payments), Tuition PR #84 (`feat/pa4-tuition-vo-clean` @ `7f5afcf`), and synced with `D1` (`origin/docs/pa4-d1-deployment-diagram`), `C1` (`origin/docs/pa4-c1-container-diagram`), `B1` (`origin/docs/pa4-deployment-payment-sync`), `X1`, and `X2`.
> - **Audit Rule (PA4 Accuracy):** Solid connectors show external dependencies **Active in Staging / on `main` (`77d486e`)**; dashed connectors show external providers whose code adapters exist on `main` while running in **`sandbox` / `disabled` / pending live key** mode (`PAYMENT_PROVIDER_MODE=sandbox`, `EMAIL_PROVIDER=disabled`, pending `GEMINI_API_KEY`). These unactivated external credentials and pending runtime tests (live SePay webhook, real-Supabase Tuition E2E, staging smoke test **`X6`**) are recorded as runtime environment statuses rather than incomplete architecture documentation.

---

## 1. System Overview & Context Boundary

**TutorBridge** is a web-based tutoring marketplace and class-management platform connecting Parents/Students (**Learners**) with verified **Tutors**, overseen by **Platform Administrators**. TutorBridge separates responsibilities across clear domain boundaries:

- **Tutor Domain (`Nhân`):** Onboarding, academic verification, profile revisions, base public profile `/tutors` & `/tutors/[id]`, Tutor teaching calendar (`UC-11` `/tutors/schedule`), and AI Tutor CV curation (`UC-25`/`X4`).
- **Tuition Domain (`Võ` — PR #84 @ `7f5afcf`):** Learner tuition request creation & management (`UC-14` `/requests*` with `fixed`/`flexible` official schedules), Public Class Board & Tutor application management (`UC-15` `/classes*`, `/applications`), Owner candidate queue & primary selection (`UC-16` `/requests/[id]/applications`), and non-rate discovery/UI extensions on the inherited `/tutors` module (`UC-12`/`UC-13`), plus assigned staging smoke test **`X6`**. *(Tutor session rate & duration `F1` remains open.)*
- **Schedule Reporting, Payment & Insurance Domain (`Hiền`):** Post-selection trial/first-lesson schedule reporting (`UC-17a` `/bookings/*`), brokerage fee/deposit plans and QR/bank reconciliation (`UC-18` `VietQR` QR generation + `SePay` transfer reconciliation), 30-day insurance claims, and admin dispute arbitration (`UC-19`–`UC-22` `/transactions/*`, `/support/*`, `/admin/disputes/*`).

At **C4 Level 1 (System Context)**, TutorBridge is modeled as a single logical software system (Next.js 15 frontend + FastAPI backend hosted as two separate **Vercel** projects in staging) surrounded by four human actor groups, an optional external cron trigger, and external cloud/third-party systems.

---

## 2. C4 Level 1 — System Context Diagram

```mermaid
flowchart TB
    subgraph Users["Human & Operational Actors"]
        GUEST["Visitor / Guest<br/>(Unauthenticated Browser)"]
        LEARNER["Learner (Parent / Student)<br/>(active_role = learner)"]
        TUTOR["Tutor & Tutor Applicant<br/>(active_role = learner or tutor;<br/>Tutor Applicant = onboarding status)"]
        ADMIN["Platform Administrator<br/>(is_admin = true)"]
        CRON["External Cron Trigger<br/>(X-Cron-Secret — Not Yet Scheduled)"]
    end

    SYS["TutorBridge System<br/>(Next.js 15 App on Vercel tutorbridge-web +<br/>FastAPI API on Vercel tutorbridge-api)<br/>Auth/Profile, Tutor Verification & Schedule (UC-11),<br/>Tuition Requests & Search (UC-12..16), Schedule Report (UC-17a),<br/>Payments/Insurance (UC-18..22), AI Tools (X3/X4)"]

    subgraph ActiveExt["External Systems — Active on main (77d486e) & Staging"]
        SUPA_AUTH["Supabase Auth (GoTrue) & Built-in Mailer<br/>(Email/Password, 6-Digit OTP,<br/>PKCE Recovery, JWT Session Management)"]
        SUPA_DATA["Supabase PostgreSQL, PostgREST & Storage<br/>(25 Tables, 3 Views, RLS Policies & RPCs;<br/>Buckets: avatars public, tutor-credentials &<br/>insurance-evidence private 10 MB)"]
        GOAUTH["Google OAuth 2.0<br/>(External Identity Provider via PKCE)"]
    end

    subgraph ConfigPending["External Systems — Code Integrated / Sandbox or Pending Live Key"]
        PAY_SEPAY["SePay Bank Reconciliation<br/>(payment_provider.py + /api/payments/webhook:<br/>Staging runs sandbox; live webhook NOT verified)"]
        PAY_VIETQR["VietQR Transfer QR Format<br/>(VietQrPaymentView & VIETQR_* URL/payload;<br/>Staging uses sandbox inline SVG QR)"]
        GEMINI["Google Gemini API<br/>(X4 Tutor CV merged on main @ 77d486e,<br/>pending GEMINI_API_KEY; X3 Chatbot pending)"]
        EMAIL_SVC["Transactional Email / SMTP Service (X5)<br/>(Outbox + notifications.py merged;<br/>EMAIL_PROVIDER=disabled on staging)"]
    end

    GUEST -->|"Browses /tutors & /classes,<br/>registers or signs in (HTTPS)"| SYS
    LEARNER -->|"Searches tutors, UC-14/16 requests &<br/>selection, disputes & claims (HTTPS)"| SYS
    TUTOR -->|"Submits credentials, AI CV, UC-11/UC-15/UC-17a<br/>schedule/apply, fees & claims (HTTPS)"| SYS
    ADMIN -->|"Verifies tutors & payouts,<br/>arbitrates insurance disputes (HTTPS)"| SYS
    CRON -.->|"Periodic deadline-sweep / dispatch<br/>(Not yet scheduled)"| SYS

    SYS -->|"Validates JWTs, OTP, PKCE,<br/>auth emails only (HTTPS)"| SUPA_AUTH
    SYS -->|"PostgREST/RPC + RLS & Storage<br/>(Caller JWT; service_role isolated to jobs/webhooks)"| SUPA_DATA
    SUPA_AUTH <-->|"OAuth 2.0 consent &<br/>PKCE callback (HTTPS)"| GOAUTH

    SYS -.->|"Webhook / lookup reconciliation<br/>(PAYMENT_PROVIDER_MODE=sandbox in staging)"| PAY_SEPAY
    SYS -.->|"QR URL/payload format for bank transfer<br/>(Inline SVG QR in sandbox)"| PAY_VIETQR
    SYS -.->|"PII-stripped CV narrative curation X4 &<br/>search help X3 (Pending API key)"| GEMINI
    SYS -.->|"Dispatches outbox business alerts X5<br/>(Currently EMAIL_PROVIDER=disabled)"| EMAIL_SVC

    classDef actor fill:#eef4ff,stroke:#2b579a,stroke-width:1.5px,color:#111;
    classDef system fill:#1f4e79,stroke:#0f2c47,stroke-width:2px,color:#fff;
    classDef activeExt fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#111;
    classDef pendingExt fill:#fff8e1,stroke:#b26a00,stroke-width:1.5px,stroke-dasharray:5 5,color:#111;

    class GUEST,LEARNER,TUTOR,ADMIN,CRON actor;
    class SYS system;
    class SUPA_AUTH,SUPA_DATA,GOAUTH activeExt;
    class PAY_SEPAY,PAY_VIETQR,GEMINI,EMAIL_SVC pendingExt;
```

---

## 3. Written Explanation of Actors & Ownership Boundaries

| Actor | Role & Privilege Boundary | Core Interactions with TutorBridge |
| :--- | :--- | :--- |
| **Visitor / Guest** | Unauthenticated user (`anon`). Cannot inspect private details, publish requests, or apply to classes. | Browses public tutor directory (`/tutors`, `/tutors/[id]`, non-rate `UC-12`/`UC-13`), public Class Board (`/classes`, `/classes/[id]`), registers via Email + 6-digit OTP, or signs in via Email/Password or Google OAuth 2.0. |
| **Learner (Parent / Student)** | Authenticated user (`active_role = 'learner'`). Owns only their tuition requests, private addresses, and candidate queues. | **`UC-14` (`Võ`):** creates/manages requests with `fixed`/`flexible` official schedules (`session_minutes`, `price_unit = "session"`); **`UC-16` (`Võ`):** reviews applicants & picks one primary candidate while retaining reserves; **`Hiền`:** monitors reported schedules, files claims/disputes (`/bookings/*`, `/transactions/*`). |
| **Tutor & Tutor Applicant** | Uses only the two system `active_role` modes (`'learner'` or `'tutor'`); **Tutor Applicant** is an onboarding status (`tutor_applications`) rather than an `active_role`. Verified status (`is_tutor = true`) is granted atomically by Admin approval RPC. | **`Nhân`:** submits academic credentials, AI CV (`X4`), manages profile revisions and views Tutor calendar (`UC-11` `/tutors/schedule`); **`Võ`:** browses `/classes`, applies/withdraws (`UC-15` `/applications`); **`Hiền`:** reports lesson schedules (`UC-17a` `/bookings/*`), settles fees via `VietQR`/`SePay`, submits claims (`/transactions/*`). |
| **Platform Administrator** | Privileged account (`is_admin = true`), gated by Next.js `middleware.ts` and `is_current_user_admin()`. | Reviews tutor onboarding & profile revisions (`Nhân`), approves payout accounts, arbitrates 30-day insurance/dispute tickets, and records manual transfer disbursements (`Hiền`). |

---

## 4. Written Explanation of External Systems, Hosting & Integration Status

### 4.1. Active External Dependencies (`origin/main` `77d486e` & Staging)

1. **Supabase Auth (`GoTrue`) & Built-in Auth Mailer**
   - **Role:** Primary identity provider handling Email/Password sign-up, 6-digit email OTP verification, PKCE password recovery, cookie sessions (`@supabase/ssr`), and JWT verification (`GET /auth/v1/user`) for FastAPI endpoints.
   - **Boundary Note:** Built-in Supabase mailer sends **authentication emails only** (OTP/reset), not business workflow notifications.
2. **Supabase PostgreSQL, PostgREST & Storage (`tutorbridge-pa3-dev`)**
   - **Role:** Managed DB + storage hosting **25 tables** (1 Auth, 6 Tutor, 5 Tuition, 13 Insurance/Notifications), **3 security-barrier views** (`public_tutor_identities`, `public_tutors`, `tutor_schedule_overview`), **atomic `SECURITY DEFINER` RPCs**, and **3 Storage buckets** (`avatars` public 10 MB; `tutor-credentials` and `insurance-evidence` private 10 MB).
   - **Security Boundary:** FastAPI user/Tuition/Tutor endpoints forward caller `Bearer` JWT + publishable/anon key so RLS enforces ownership (`X2`). `service_role` is strictly isolated in server-side payment webhook reconciliation and internal cron/notification workers (Hiền).
   - **Storage Scope Note:** **Cloudflare R2 is not used**; Supabase Storage holds all image and private credential/evidence objects.
3. **Google OAuth 2.0**
   - **Role:** External identity provider integrated via Supabase Auth PKCE flow (`/auth/callback` → `exchangeCodeForSession`), synced into `public.profiles`.
4. **Cloud Hosting Runtime — Vercel Staging (`D1` / `B1` Evidence)**
   - **Role:** Supersedes the earlier `Cloudflare Pages / Railway` sprint draft (`docs/Changes.md` `PA4-ARCH-01`). Staging deploys as **two separate Vercel Hobby projects**: Next.js frontend `tutorbridge-web` (`https://tutorbridge-web-chi.vercel.app`, root `src/frontend`) and FastAPI backend `tutorbridge-api` (`https://tutorbridge-api-lake.vercel.app`, root `src/backend`, `APP_ENV=staging`), connected to Supabase `tutorbridge-pa3-dev`.
   - **Verification Note:** Public staging deployment exists for `main`, whereas **PR #84 Tuition (`7f5afcf`) is only locally verified so far**; live shared Supabase (`T049`–`T050`) and staging smoke test **`X6`** (`Võ`) remain **unverified**. Self-hosted `Bridge Sans` fonts in `src/frontend/public/fonts/` avoid external font CDNs.

### 4.2. Payment, AI & Email Integrations (Code Merged / Sandbox or Pending Live Credentials)

5. **Payment Reconciliation (`SePay`) & Transfer QR (`VietQR`) — Module `Hiền`**
   - **Role Split:** **VietQR** supplies the bank-transfer QR format/display contract (`VietQrPaymentView`, `VIETQR_BANK_BIN`, `VIETQR_ACCOUNT_NO`), while **SePay** is the configured incoming-transfer notification and reconciliation provider (`SEPAY_API_BASE_URL`, `SEPAY_API_TOKEN`, webhook `/api/payments/webhook` writing `payment_ledger` via `services/payment_provider.py`).
   - **Live/Sandbox Status:** Code is merged on `main` (`77d486e`), **but Vercel staging currently runs `PAYMENT_PROVIDER_MODE=sandbox`** (inline SVG QR without bank webhook callbacks). Live `SePay` webhook verification is **not yet completed**; outgoing refunds (`payouts`, `deposit_refunds`) remain manual Admin-confirmed transfers.
6. **Google Gemini API (`X4` AI Tutor CV Generator & `X3` AI Chatbot)**
   - **Role:** Server-only bounded LLM inference via FastAPI (never called directly from browser).
   - **Current Status:** **`X4`** (`routers/tutor_cv.py`, `services/gemini_cv.py`, PII-stripped prompts + `reserve_tutor_cv_generation` quota table) is merged on `main` (`77d486e`), awaiting live `GEMINI_API_KEY` on staging; **`X3` AI Chatbot** remains pending merge on feature branch.
7. **Transactional Email / SMTP Service (`X5` — Resend / SMTP)**
   - **Role:** Sends asynchronous business alerts queued in `tuition_request_events` and deduplicated in `email_notifications`.
   - **Current Status:** `services/notifications.py` and `routers/internal_jobs.py` exist on `main`, running with **`EMAIL_PROVIDER=disabled`** in staging until live credentials and external cron triggers (`X-Cron-Secret`) are enabled.

---

## 5. Runtime Integration Boundaries & Traceability

- **Document Completeness vs. Live Runtime Status:** This B4 diagram and explanation reflect the committed architecture as of `77d486e` + `7f5afcf`. Unactivated live credentials (`SePay` webhook in `sandbox` mode, pending `GEMINI_API_KEY`, `EMAIL_PROVIDER=disabled`) belong to staging runtime configuration and do not block completeness of the architecture review document.
- **Open Feature / Runtime Verification Items:**
  1. **Tutor Session Pricing & Duration (`F1` / `T046`):** Public `session_rate_vnd` & `session_minutes` await cross-module agreement with Tutor/DB owners; existing code keeps public discovery rate-neutral rather than converting historical `hourly_rate_vnd`.
  2. **Runtime Verification Pending:** Live shared Supabase Tuition E2E (`T049`–`T050`), **staging smoke test `X6` (`Võ`)** on Vercel (`tutorbridge-web` / `tutorbridge-api`), live **SePay webhook**, `GEMINI_API_KEY` / `X5` email activation, and `constitution.md` sync.
- **Companion Architecture Docs:** [b3_cloud_and_third_party_services.md](b3_cloud_and_third_party_services.md), `C2` (`c2_tuition_component_map.md`, PR #72), `D1` (`d1_deployment_diagram.md`), `C1` (`c1_container_diagram.md`), `C4` (`c4_insurance_component_map.md`), [x1_shared_database_schema.md](x1_shared_database_schema.md), and [x2_rls_access_control_audit.md](x2_rls_access_control_audit.md).
