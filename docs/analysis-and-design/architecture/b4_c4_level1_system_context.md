# B4 - C4 Model Level 1: System Context Diagram & Explanation

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

> **Task ID:** `B4` (Part B - Software Architecture: System Context Diagram)  
> **Updated:** 03/12/2026 *(refreshed from initial `29/11/2026` draft)*
> **Scope:** System Context (C4 Model Level 1) for **TutorBridge**, covering PA1–PA4 modules and team boundaries: Authentication & Role Switching, Tutor Onboarding/Verification/Schedule (`UC-07`–`UC-11` — Nguyễn Trần Trọng Nhân), Tuition Request, Class Board & Search (`UC-14`, `UC-15`, `UC-16` + non-rate `UC-12`/`UC-13` extensions — Ức Nguyễn Anh Võ), Class Schedule Reporting, Payments, Insurance & Disputes (`UC-17a`, `UC-18`–`UC-22` — Nguyễn Thúy Hiền), and AI/Deployment/Security integrations (`X3`/`X4`/`X5`).  
> **Baselines & Companion Architecture Docs:**
> - Audited against `origin/main` (`77d486e`, containing 12 SQL migrations `20261116090000`–`20261201090000`, Tutor/CV `X4`, Bookings/Insurance/Payments), Tuition PR #84 (`feat/pa4-tuition-vo-clean` @ `7f5afcf`), and synced with `D1` (`origin/docs/pa4-d1-deployment-diagram`), `C1` (`origin/docs/pa4-c1-container-diagram`), `B1` (`origin/docs/pa4-deployment-payment-sync`), `X1`, and `X2`.
> - **Audit Rule (PA4 Accuracy):** Solid connectors show implemented Auth, data, and identity paths; dashed connectors show provider adapters or cron paths whose staging activation or live verification remains pending (`PAYMENT_PROVIDER_MODE=sandbox`, `EMAIL_PROVIDER=disabled`, pending `GEMINI_API_KEY`). Line style describes integration status, not membership in the system boundary. These unactivated external credentials and pending runtime tests (live SePay webhook, real-Supabase Tuition E2E, staging smoke test **`X6`**) are recorded separately from implementation evidence; this document does not certify live/E2E behavior.

---

## 1. System Overview & Context Boundary

**TutorBridge** is a web-based tutoring marketplace and class-management platform connecting Parents/Students (**Learners**) with verified **Tutors**, overseen by **Platform Administrators**. TutorBridge separates responsibilities across clear domain boundaries:

- **Tutor Domain (`Nhân`):** Onboarding, academic verification, profile revisions, base public profile `/tutors` & `/tutors/[id]`, Tutor teaching calendar (`UC-11` `/tutors/schedule`), and AI Tutor CV curation (`UC-25`/`X4`).
- **Tuition Domain (`Võ` — PR #84 @ `7f5afcf`):** Learner tuition request creation & management (`UC-14` `/requests*` with `fixed`/`flexible` official schedules), Public Class Board & Tutor application management (`UC-15` `/classes*`, `/applications`), Owner candidate queue & primary selection (`UC-16` `/requests/[id]/applications`), and non-rate discovery/UI extensions on the inherited `/tutors` module (`UC-12`/`UC-13`), plus assigned staging smoke test **`X6`**. *(Per approved PA4 Vision, Tutor profiles and public search intentionally omit Tutor tuition/price fields; tuition is specified on Learner requests only.)*
- **Schedule Reporting, Payment & Insurance Domain (`Hiền`):** Post-selection trial/first-lesson schedule reporting (`UC-17a` `/bookings/*`), brokerage fee/deposit plans and QR/bank reconciliation (`UC-18` `VietQR` QR generation + `SePay` transfer reconciliation), 30-day insurance claims, and admin dispute arbitration (`UC-19`–`UC-22` `/transactions/*`, `/support/*`, `/admin/disputes/*`).

At **C4 Level 1 (System Context)**, the **TutorBridge system boundary includes the Next.js frontend, FastAPI backend, and the project's managed Supabase Auth, PostgreSQL/PostgREST, and Storage services**, consistent with the C1 Container Diagram. The frontend and backend run as two separate **Vercel** projects in staging. Supabase is vendor-hosted infrastructure within this logical system boundary, rather than an external business integration. Four human actor groups, an optional external cron trigger, and third-party identity, payment, AI, and transactional email providers interact with TutorBridge from outside the boundary. C1 supplies the detailed container decomposition.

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

    subgraph TB["TutorBridge Software System Boundary"]
        SYS["TutorBridge Application<br/>(Next.js 15 App on Vercel tutorbridge-web +<br/>FastAPI API on Vercel tutorbridge-api)<br/>Auth/Profile, Tutor Verification & Schedule (UC-11),<br/>Tuition Requests & Search (UC-12..16), Schedule Report (UC-17a),<br/>Payments/Insurance (UC-18..22), AI Tools (X3/X4)"]

        subgraph Supa["Supabase Managed Platform — Inside TutorBridge"]
            SUPA_AUTH["Supabase Auth (GoTrue) & Built-in Mailer<br/>(Email/Password, 6-Digit OTP,<br/>PKCE Recovery, JWT Session Management)"]
            SUPA_DATA["Supabase PostgreSQL, PostgREST & Storage<br/>(25 Tables, 3 Views, RLS Policies & RPCs;<br/>Buckets: avatars public 10 MB, tutor-credentials &<br/>insurance-evidence private 10 MB)"]
        end
    end

    subgraph ActiveExt["External Identity Provider"]
        GOAUTH["Google OAuth 2.0<br/>(External Identity Provider via PKCE)"]
    end

    subgraph ConfigPending["External Systems — Code Integrated / Sandbox or Pending Live Key"]
        PAY_SEPAY["SePay Bank Reconciliation<br/>(payment_provider.py + POST /api/webhooks/payments/{provider}:<br/>Staging runs sandbox; live webhook NOT verified)"]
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
    SYS -->|"PostgREST/RPC + RLS & Storage<br/>(Caller JWT; service_role for jobs/webhooks and<br/>120s insurance-evidence Signed URLs after User-JWT authorization)"| SUPA_DATA
    SUPA_AUTH <-->|"OAuth 2.0 consent &<br/>PKCE callback (HTTPS)"| GOAUTH

    SYS -.->|"Outbound transfer lookup reconciliation<br/>(PAYMENT_PROVIDER_MODE=sandbox in staging)"| PAY_SEPAY
    PAY_SEPAY -.->|"Inbound webhook: POST /api/webhooks/payments/{provider}<br/>(Provider authentication; live callback NOT verified)"| SYS
    SYS -.->|"QR URL/payload format for bank transfer<br/>(Inline SVG QR in sandbox)"| PAY_VIETQR
    SYS -.->|"PII-stripped CV narrative curation X4 &<br/>search help X3 (Pending API key)"| GEMINI
    SYS -.->|"Dispatches outbox business alerts X5<br/>(Currently EMAIL_PROVIDER=disabled)"| EMAIL_SVC

    classDef actor fill:#eef4ff,stroke:#2b579a,stroke-width:1.5px,color:#111;
    classDef system fill:#1f4e79,stroke:#0f2c47,stroke-width:2px,color:#fff;
    classDef managed fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#111;
    classDef activeExt fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#111;
    classDef pendingExt fill:#fff8e1,stroke:#b26a00,stroke-width:1.5px,stroke-dasharray:5 5,color:#111;

    class GUEST,LEARNER,TUTOR,ADMIN,CRON actor;
    class SYS system;
    class SUPA_AUTH,SUPA_DATA managed;
    class GOAUTH activeExt;
    class PAY_SEPAY,PAY_VIETQR,GEMINI,EMAIL_SVC pendingExt;
```

---

## 3. Written Explanation of Actors & Ownership Boundaries

| Actor | Role & Privilege Boundary | Core Interactions with TutorBridge |
| :--- | :--- | :--- |
| **Visitor / Guest** | Unauthenticated user (`anon`). Cannot inspect private details, publish requests, or apply to classes. | Browses public tutor directory (`/tutors`, `/tutors/[id]`, non-rate `UC-12`/`UC-13`), public Class Board (`/classes`, `/classes/[id]`), uses public AI tutor discovery & policy Q&A (`UC-24`), registers via Email + 6-digit OTP, or signs in via Email/Password or Google OAuth 2.0. |
| **Learner (Parent / Student)** | Authenticated user (`active_role = 'learner'`). Owns only their tuition requests, private addresses, and candidate queues. | **`UC-14` (`Võ`):** creates/manages requests with `fixed`/`flexible` official schedules (`session_minutes`, `price_unit = "session"`); **`UC-16` (`Võ`):** reviews applicants & picks one primary candidate while retaining reserves; **`Hiền`:** monitors reported schedules, files claims/disputes (`/bookings/*`, `/transactions/*`). |
| **Tutor & Tutor Applicant** | Uses only the two system `active_role` modes (`'learner'` or `'tutor'`); **Tutor Applicant** is an onboarding status (`tutor_applications`) rather than an `active_role`. Verified status (`is_tutor = true`) is granted atomically by Admin approval RPC. | **`Nhân`:** submits academic credentials, AI CV (`X4`), manages profile revisions and views Tutor calendar (`UC-11` `/tutors/schedule`); **`Võ`:** browses `/classes`, applies/withdraws (`UC-15` `/applications`); **`Hiền`:** reports lesson schedules (`UC-17a` `/bookings/*`), settles fees via `VietQR`/`SePay`, submits claims (`/transactions/*`). |
| **Platform Administrator** | Privileged account (`is_admin = true`), gated by Next.js `middleware.ts` and `is_current_user_admin()`. | Reviews tutor onboarding & profile revisions (`Nhân`), approves payout accounts, arbitrates 30-day insurance/dispute tickets, and records manual transfer disbursements (`Hiền`). |

---

## 4. Written Explanation of Managed Services, External Systems & Hosting

### 4.1. Managed Internal Services, External Identity & Hosting (`origin/main` `77d486e` & Staging)

1. **Supabase Auth (`GoTrue`) & Built-in Auth Mailer**
   - **System Boundary:** Managed service inside TutorBridge, matching C1; Google OAuth remains an external identity provider.
   - **Role:** Primary identity provider handling Email/Password sign-up, 6-digit email OTP verification, PKCE password recovery, cookie sessions (`@supabase/ssr`), and JWT verification (`GET /auth/v1/user`) for FastAPI endpoints.
   - **Boundary Note:** Built-in Supabase mailer sends **authentication emails only** (OTP/reset), not business workflow notifications.
2. **Supabase PostgreSQL, PostgREST & Storage (`tutorbridge-pa3-dev`)**
   - **System Boundary:** Managed data and storage services inside TutorBridge, matching C1.
   - **Role:** Managed DB + storage hosting **25 tables** (1 Auth, 6 Tutor, 5 Tuition, 13 Insurance/Notifications), **3 security-barrier views** (`public_tutor_identities`, `public_tutors`, `tutor_schedule_overview`), **atomic `SECURITY DEFINER` RPCs**, and **3 Storage buckets** (`avatars` public 10 MB; `tutor-credentials` and `insurance-evidence` private 10 MB).
   - **Security Boundary:** Ordinary FastAPI user/Admin, Tuition, and Tutor data access forwards caller `Bearer` JWT + publishable/anon key so RLS enforces authorization (`X2`). Server-only `service_role` use is isolated to payment webhook reconciliation, internal deadline/reconciliation and notification workers, and an explicit Storage exception: generating **120-second Signed URLs for private `insurance-evidence` objects after User-JWT authorization**. The latter is implemented by `services/privileged_supabase.py::create_signed_evidence_url`, called from authorized Support, Transactions, and Admin Disputes endpoints; it does not authorize ordinary CRUD or expose the privileged key to the browser.
   - **Storage Scope Note:** **Cloudflare R2 is not used**; Supabase Storage holds all image and private credential/evidence objects.
3. **Google OAuth 2.0**
   - **Role:** External identity provider integrated via Supabase Auth PKCE flow (`/auth/callback` → `exchangeCodeForSession`), synced into `public.profiles`.
4. **Cloud Hosting Runtime — Vercel Staging (`D1` / `B1` Evidence)**
   - **Role:** Supersedes the earlier `Cloudflare Pages / Railway` sprint draft (`docs/Changes.md` `PA4-ARCH-01`). Staging deploys as **two separate Vercel Hobby projects**: Next.js frontend `tutorbridge-web` (`https://tutorbridge-web-chi.vercel.app`, root `src/frontend`) and FastAPI backend `tutorbridge-api` (`https://tutorbridge-api-lake.vercel.app`, root `src/backend`, `APP_ENV=staging`), connected to Supabase `tutorbridge-pa3-dev`.
   - **Verification Note:** Public staging deployment exists for `main`, whereas **PR #84 Tuition (`7f5afcf`) is only locally verified so far**; live shared Supabase (`T049`–`T050`) and staging smoke test **`X6`** (`Võ`) remain **unverified**. Self-hosted `Bridge Sans` fonts in `src/frontend/public/fonts/` avoid external font CDNs.

### 4.2. Payment, AI & Email Integrations (Code Merged / Sandbox or Pending Live Credentials)

5. **Payment Reconciliation (`SePay`) & Transfer QR (`VietQR`) — Module `Hiền`**
   - **Role Split:** **VietQR** supplies the bank-transfer QR format/display contract (`VietQrPaymentView`, `VIETQR_BANK_BIN`, `VIETQR_ACCOUNT_NO`), while **SePay** is the configured incoming-transfer notification and reconciliation provider (`SEPAY_API_BASE_URL`, `SEPAY_API_TOKEN`). TutorBridge initiates outbound transfer reconciliation lookups through `services/payment_provider.py`; SePay sends inbound callbacks to **`POST /api/webhooks/payments/{provider}`**, implemented in `routers/payments.py`, for provider-authenticated reconciliation and payment ledger recording.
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
- **Open Runtime Verification Items:**
  1. **Tutor Tuition Policy (Resolved in PA4 Vision):** Public tutor profiles and `UC-12`/`UC-13` search intentionally omit Tutor tuition/price fields and price filters/sorting; per-session tuition and uniform session duration are defined exclusively on Learner tuition requests (`UC-14`).
  2. **Runtime Verification Pending:** Live shared Supabase Tuition E2E (`T049`–`T050`), **staging smoke test `X6` (`Võ`)** on Vercel (`tutorbridge-web` / `tutorbridge-api`), live **SePay webhook**, and `GEMINI_API_KEY` / `X5` email activation.
- **Companion Architecture Docs:** [B1 - Frontend technology stack](b1_frontend_tech_stack.md), [B3 - Cloud and third-party services](b3_cloud_and_third_party_services.md), [C1 - Container Diagram (PR #80)](https://github.com/nghoquanghien-270206/Project_introSE/pull/80), `C2` (`c2_tuition_component_map.md`, PR #72), [C4 - Insurance Component Map](c4_insurance_component_map.md), [D1 - Deployment Diagram](d1_deployment_diagram.md), [X1 - Shared Database Schema](x1_shared_database_schema.md), and [X2 - RLS Access Control Audit](x2_rls_access_control_audit.md).
