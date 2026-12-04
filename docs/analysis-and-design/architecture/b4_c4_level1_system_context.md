# B4 - C4 Model Level 1: System Context Diagram & Explanation

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

> **Task ID:** `B4` (Part B - Software Architecture: System Context Diagram)<br/>
> **Updated:** 04/12/2026<br/>
> **Scope:** System Context (C4 Model Level 1) for **TutorBridge**, covering PA1–PA4 modules and team boundaries: Authentication & Role Switching, Tutor Onboarding/Verification/Schedule (`UC-07`–`UC-11` — Nguyễn Trần Trọng Nhân), Tuition Request, Class Board & Search (`UC-14`, `UC-15`, `UC-16` + non-rate `UC-12`/`UC-13` extensions — Ức Nguyễn Anh Võ), Class Schedule Reporting, Payments, Insurance, Disputes & AI CV (`UC-17a`, `UC-18`–`UC-22`, `UC-25` — Nguyễn Thúy Hiền), and AI/Deployment/Security integrations (`X3`/`X4`/`X5`).<br/>
> **Baselines & Audit Rule:**
> - **Source Audit:** Reflects the integrated Tutor, Tuition, Bookings/Insurance, and AI CV modules on `main`, with 13 SQL migrations through `20261202150000_harden_tuition_schedule_and_unit_rules.sql`. Deployment checks are recorded separately in `D2`; source integration does not verify the deployed revision.
> - **Connector Legend:** Solid connectors show implemented authentication, data, and identity paths; dashed connectors show provider adapters or cron paths awaiting live verification. Line style indicates integration status, not system boundary membership. Unverified provider activations and pending authenticated tests (live SePay webhook, shared-Supabase Tuition E2E, and authenticated `X6`) are tracked separately.

---

## 1. System Overview & Context Boundary

**TutorBridge** is a web-based tutoring marketplace and class-management platform connecting Parents/Students (**Learners**) with verified **Tutors**, overseen by **Platform Administrators**. TutorBridge separates responsibilities across clear domain boundaries:

- **Tutor Domain (`Nhân`):** Onboarding, academic verification, profile revisions, base public profile `/tutors` & `/tutors/[id]`, Tutor teaching calendar (`UC-11` `/tutors/schedule`).
- **Tuition Domain (`Võ`):** Learner tuition request creation & management (`UC-14` `/requests*` with `fixed`/`flexible` official schedules), Public Class Board & Tutor application management (`UC-15` `/classes*`, `/applications`), Owner candidate queue & primary selection (`UC-16` `/requests/[id]/applications`), non-rate discovery/UI extensions on `/tutors` (`UC-12`/`UC-13`), and assigned staging smoke test **`X6`**.
- **Schedule Reporting, Payment, Insurance & AI CV Domain (`Hiền`):** Post-selection schedule reporting (`UC-17a` `/bookings/*`), brokerage fee/deposit plans and QR/bank reconciliation (`UC-18` `VietQR` QR generation + `SePay` transfer reconciliation), 30-day insurance claims and admin dispute arbitration (`UC-19`–`UC-22` `/transactions/*`, `/support/*`, `/admin/disputes/*`), and approved-profile AI CV generation (`UC-25`/`X4`).

At **C4 Level 1 (System Context)**, the **TutorBridge system boundary includes the Next.js frontend, FastAPI backend, and the project's managed Supabase Auth, PostgreSQL/PostgREST, and Storage services**, consistent with the C1 Container Diagram. The frontend and backend run as two separate **Vercel** projects in staging. Supabase is vendor-hosted infrastructure within this logical system boundary, rather than an external business integration. Four human actor groups, an optional external cron trigger, and third-party identity, payment, AI, and transactional email providers interact with TutorBridge from outside the boundary. C1 supplies the detailed container decomposition.

---

## 2. C4 Level 1 — System Context Diagram

```mermaid
%%{init: {"flowchart": {"subGraphTitleMargin": {"top": 10, "bottom": 40}}}}%%
flowchart TB
    subgraph Users["Human & Operational Actors"]
        GUEST["Visitor / Guest<br/>(Unauthenticated Browser)"]
        LEARNER["Learner (Parent / Student)<br/>(active_role = learner)"]
        TUTOR["Tutor & Tutor Applicant<br/>(active_role = learner or tutor;<br/>Tutor Applicant = onboarding status)"]
        ADMIN["Platform Administrator<br/>(is_admin = true)"]
        CRON["External Cron Trigger<br/>(X-Cron-Secret — Activation Unverified)"]
    end

    subgraph TB["TutorBridge System Boundary"]
        SYS["TutorBridge Application<br/>(Next.js 15 App on Vercel tutorbridge-web +<br/>FastAPI API on Vercel tutorbridge-api)<br/>Auth/Profile, Tutor Verification & Schedule (UC-11),<br/>Tuition Requests & Search (UC-12..16), Schedule Report (UC-17a),<br/>Payments/Insurance (UC-18..22), AI Tools (X3/X4)"]

        subgraph Supa["Supabase Managed Platform"]
            SUPA_AUTH["Supabase Auth (GoTrue) & Built-in Mailer<br/>(Email/Password, 6-Digit OTP,<br/>PKCE Recovery, JWT Session Management)"]
            SUPA_DATA["Supabase PostgreSQL, PostgREST & Storage<br/>(25 Tables, 3 Views, RLS Policies & RPCs;<br/>Buckets: avatars public 10 MB, tutor-credentials &<br/>insurance-evidence private 10 MB)"]
        end
    end

    subgraph ActiveExt["External Identity Provider"]
        GOAUTH["Google OAuth 2.0<br/>(External Identity Provider via PKCE)"]
    end

    subgraph ConfigPending["External Systems — Code Integrated / Sandbox or Pending Live Key"]
        PAY_SEPAY["SePay Bank Reconciliation<br/>(payment_provider.py + POST /api/webhooks/payments/{provider}:<br/>Reported sandbox; live webhook NOT verified)"]
        PAY_VIETQR["VietQR Transfer QR Format<br/>(VietQrPaymentView & VIETQR_* URL/payload;<br/>Reported sandbox inline SVG QR)"]
        GEMINI["Google Gemini API<br/>(X4 approved-profile CV integrated,<br/>live activation unverified; X3 not yet integrated)"]
        EMAIL_SVC["Transactional Email / SMTP Service (X5)<br/>(Outbox + notifications.py merged;<br/>Previously reported disabled;<br/>current setting unverified)"]
    end

    GUEST -->|"Browses /tutors & /classes,<br/>registers or signs in (HTTPS)"| SYS
    LEARNER -->|"Searches tutors, UC-14/16 requests &<br/>selection, disputes & claims (HTTPS)"| SYS
    TUTOR -->|"Submits credentials; verified Tutor: AI CV,<br/>UC-11/UC-15/UC-17a<br/>schedule/apply, fees & claims (HTTPS)"| SYS
    ADMIN -->|"Verifies tutors & payouts,<br/>arbitrates insurance disputes (HTTPS)"| SYS
    CRON -.->|"Periodic deadline-sweep / dispatch<br/>(Activation unverified)"| SYS

    SYS -->|"Validates JWTs, OTP, PKCE,<br/>auth emails only (HTTPS)"| SUPA_AUTH
    SYS -->|"PostgREST/RPC + RLS & Storage<br/>(Caller JWT; service_role for jobs/webhooks and<br/>120s insurance-evidence Signed URLs after User-JWT authorization)"| SUPA_DATA
    SUPA_AUTH <-->|"OAuth 2.0 consent &<br/>PKCE callback (HTTPS)"| GOAUTH

    SYS -.->|"Outbound transfer lookup reconciliation<br/>(Sandbox reported; current setting unverified)"| PAY_SEPAY
    PAY_SEPAY -.->|"Inbound webhook: POST /api/webhooks/payments/{provider}<br/>(Provider authentication; live callback NOT verified)"| SYS
    SYS -.->|"QR URL/payload format for bank transfer<br/>(Inline SVG QR in sandbox)"| PAY_VIETQR
    SYS -.->|"PII-stripped CV narrative curation X4 &<br/>search help X3 (Live activation unverified)"| GEMINI
    SYS -.->|"Dispatches outbox business alerts X5<br/>(Previously reported EMAIL_PROVIDER=disabled)"| EMAIL_SVC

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
| **Tutor & Tutor Applicant** | Uses only the two system `active_role` modes (`'learner'` or `'tutor'`); **Tutor Applicant** is an onboarding status (`tutor_applications`) rather than an `active_role`. Verified status (`is_tutor = true`) is granted atomically by Admin approval RPC. | **`Nhân`:** applicants submit identity/group credentials; verified Tutors manage profile revisions and view the teaching calendar (`UC-11` `/tutors/schedule`). **`Hiền` (`UC-25`/`X4`):** only verified Tutors in Tutor Mode generate CV images from approved profile data; **`Võ`:** browses `/classes`, applies/withdraws (`UC-15` `/applications`); **`Hiền`:** reports lesson schedules (`UC-17a` `/bookings/*`), settles fees via `VietQR`/`SePay`, submits claims (`/transactions/*`). |
| **Platform Administrator** | Privileged account (`is_admin = true`), gated by Next.js `middleware.ts` and `is_current_user_admin()`. | Reviews tutor onboarding & profile revisions (`Nhân`), approves payout accounts, arbitrates 30-day insurance/dispute tickets, and records manual transfer disbursements (`Hiền`). |

---

## 4. Written Explanation of Managed Services, External Systems & Hosting

### 4.1. Managed Internal Services, External Identity & Hosting (Integrated Source & Recorded Staging Evidence)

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
   - **Verification Note:** Public staging hosts `tutorbridge-web` and `tutorbridge-api`, while the Tuition module is integrated on `main`. `D2` records dated public read-only staging checks; the deployed source revision, live Supabase acceptance, and authenticated **`X6`** remain **unverified**. Self-hosted `Bridge Sans` fonts in `src/frontend/public/fonts/` avoid external font CDNs.

### 4.2. Payment, AI & Email Integrations (Integrated in Source / Pending Live Verification)

5. **Payment Reconciliation (`SePay`) & Transfer QR (`VietQR`) — Module `Hiền`**
   - **Role Split:** **VietQR** supplies the bank-transfer QR format/display contract (`VietQrPaymentView`, `VIETQR_BANK_BIN`, `VIETQR_ACCOUNT_NO`), while **SePay** is the configured incoming-transfer notification and reconciliation provider (`SEPAY_API_BASE_URL`, `SEPAY_API_TOKEN`). TutorBridge initiates outbound transfer reconciliation lookups through `services/payment_provider.py`; SePay sends inbound callbacks to **`POST /api/webhooks/payments/{provider}`**, implemented in `routers/payments.py`, for provider-authenticated reconciliation and payment ledger recording.
   - **Live/Sandbox Status:** Code is integrated on `main`. Earlier deployment notes recorded `PAYMENT_PROVIDER_MODE=sandbox` (inline SVG QR without live bank webhook callbacks), and current private provider settings have not been revalidated. Live `SePay` webhook verification is **not yet completed**; outgoing refunds (`payouts`, `deposit_refunds`) remain manual Admin-confirmed transfers.
6. **Google Gemini API (`X4` AI Tutor CV Generator & `X3` AI Chatbot)**
   - **Role:** Server-only bounded LLM inference via FastAPI (never called directly from browser).
   - **Current Status:** **`X4`** (`routers/tutor_cv.py`, `services/gemini_cv.py`, PII-stripped prompts + `reserve_tutor_cv_generation` quota table) is integrated on `main`; live Gemini availability is unverified. **`X3` AI Chatbot** is specified but not mounted in the integrated API.
7. **Transactional Email / SMTP Service (`X5` — Resend / SMTP)**
   - **Role:** Sends asynchronous business alerts queued in `tuition_request_events` and deduplicated in `email_notifications`.
   - **Current Status:** `services/notifications.py` and `routers/internal_jobs.py` exist on `main`; the earlier deployment report records **`EMAIL_PROVIDER=disabled`**. Current delivery and cron activation (`X-Cron-Secret`) require operational verification.

---

## 5. Runtime Integration Boundaries & Traceability

- **Document Scope vs. Live Runtime:** This B4 diagram and explanation reflect the integrated source architecture audited on 04/12/2026. Provider activation and authenticated acceptance require separate runtime evidence, and public staging checks do not yet expose the integrated Tuition routes or verify the deployed revision.
- **Open Runtime Verification Items:**
  1. **Tutor Tuition Policy:** Public tutor profiles and `UC-12`/`UC-13` search intentionally omit Tutor pricing fields and price filters; per-session tuition and uniform session duration are defined only on Learner tuition requests (`UC-14`).
  2. **Runtime Verification Pending:** Shared Supabase migration checks, authenticated Tuition and non-rate Tutor discovery acceptance, authenticated **`X6`** on Vercel, deployed revisions, live SePay webhooks, Gemini availability, and email/cron delivery.
- **Companion Architecture Docs:** [B1 - Frontend technology stack](b1_frontend_tech_stack.md), [B3 - Cloud and third-party services](b3_cloud_and_third_party_services.md), C1 - Container Diagram, C2 - Tuition Component Map, [C4 - Insurance Component Map](c4_insurance_component_map.md), [D1 - Deployment Diagram](d1_deployment_diagram.md), [X1 - Shared Database Schema](x1_shared_database_schema.md), and [X2 - RLS Access Control Audit](x2_rls_access_control_audit.md).
