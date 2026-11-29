# B4 - C4 Model Level 1: System Context Diagram & Explanation

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

> **Task ID:** `B4` (Part B - Software Architecture: System Context Diagram)  
> **Date:** 29/11/2026  
> **Scope:** System Context (C4 Model Level 1) for **TutorBridge**, covering the end-to-end platform across PA1–PA4 (Authentication & Role Switching, Tutor Onboarding & Academic Verification, Tuition Request & Tutor Search, Class Confirmation & 30-Day Insurance, and PA4 AI/Email/Cloud Extensions).  
> **Baseline & Companion Architecture Docs:**  
> - Audited against `origin/main` (`a0b6d2d`, including `X1` shared database foundation and `X2` RLS hardening) and aligned with [b3_cloud_and_third_party_services.md](b3_cloud_and_third_party_services.md), [x1_shared_database_schema.md](x1_shared_database_schema.md), and [x2_rls_access_control_audit.md](x2_rls_access_control_audit.md).  
> - **Audit Rule (PA4 Accuracy):** Solid connectors represent external dependencies **Active in Code** on `main` (`a0b6d2d`); dashed connectors represent PA4-scoped external systems whose database foundations exist on `main` (`X1`) while runtime integration is either in feature-branch development or pending deployment (`B3` baseline).

---

## 1. System Overview & Context Boundary

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**TutorBridge** is a web-based tutoring marketplace and class-management platform connecting Parents/Students (**Learners**) with verified **Tutors**, overseen by **Platform Administrators**. Rather than forcing automated calendar booking for trial sessions, TutorBridge verifies tutor academic credentials, matches learners and tutors through structured tuition requests and candidate queues, enforces brokerage fee and 30-day insurance workflows, and keeps private personal details isolated until authorized release.

At **C4 Level 1 (System Context)**, TutorBridge is modeled as a single logical software system (encompassing its Next.js web application and FastAPI backend APIs) surrounded by four human user roles and external cloud/third-party systems.

---

## 2. C4 Level 1 — System Context Diagram

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

```mermaid
flowchart TB
    subgraph Users["Human Actors"]
        GUEST["Visitor / Guest<br/>(Unauthenticated Browser User)"]
        LEARNER["Learner (Parent / Student)<br/>(Authenticated User - learner role)"]
        TUTOR["Tutor & Tutor Applicant<br/>(Authenticated User - tutor role / applicant)"]
        ADMIN["Platform Administrator<br/>(Privileged Operator - is_admin)"]
    end

    SYS["TutorBridge System<br/>(Next.js 15 Web App + FastAPI Backend)<br/>Manages accounts, tutor verification, tuition search/requests,<br/>class applications, schedule reporting, insurance, and AI tools"]

    subgraph ActiveExt["External Systems — Active on main"]
        SUPA_AUTH["Supabase Auth (GoTrue) & Built-in Mailer<br/>(Email/Password, 6-Digit Registration OTP,<br/>PKCE Reset, JWT Session Management)"]
        SUPA_DATA["Supabase PostgreSQL, PostgREST & Storage<br/>(24 Tables, 3 Views, RLS Policies,<br/>Public Avatars & Private Credential/Evidence Buckets)"]
        GOAUTH["Google OAuth 2.0<br/>(External Identity Provider)"]
    end

    subgraph PlannedExt["External Systems — PA4 Schema Ready / Runtime Integration Pending on main"]
        GEMINI["Google Gemini API<br/>(AI Chatbot X3 & AI Tutor CV Generator X4)"]
        EMAIL_SVC["Transactional Email / SMTP Service<br/>(Business Notifications X5: Resend / SMTP)"]
        PAY_GW["Payment & Bank Reconciliation Gateway<br/>(VietQR / SePay Webhook Verification)"]
    end

    GUEST -->|"Browses public tutors & classes,<br/>registers or signs in (HTTPS)"| SYS
    LEARNER -->|"Searches tutors, posts requests,<br/>selects candidates, files disputes (HTTPS)"| SYS
    TUTOR -->|"Submits credentials, browses classes,<br/>applies, reports schedules & insurance (HTTPS)"| SYS
    ADMIN -->|"Verifies tutor credentials & payouts,<br/>arbitrates insurance disputes (HTTPS)"| SYS

    SYS -->|"Validates JWTs, OTP, PKCE,<br/>auth emails (HTTPS)"| SUPA_AUTH
    SYS -->|"Queries RLS tables/RPCs &<br/>stores media (HTTPS / PostgREST)"| SUPA_DATA
    SUPA_AUTH -->|"OAuth 2.0 consent &<br/>identity redirect (HTTPS)"| GOAUTH

    SYS -.->|"Prompted search help &<br/>CV generation (HTTPS - X3/X4)"| GEMINI
    SYS -.->|"Processes outbox & sends<br/>business alerts (HTTPS/SMTP - X5)"| EMAIL_SVC
    SYS -.->|"Generates payment QR &<br/>reconciles webhooks (HTTPS - Insurance)"| PAY_GW

    classDef actor fill:#eef4ff,stroke:#2b579a,stroke-width:1.5px,color:#111;
    classDef system fill:#1f4e79,stroke:#0f2c47,stroke-width:2px,color:#fff;
    classDef activeExt fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#111;
    classDef pendingExt fill:#fff8e1,stroke:#b26a00,stroke-width:1.5px,stroke-dasharray:5 5,color:#111;

    class GUEST,LEARNER,TUTOR,ADMIN actor;
    class SYS system;
    class SUPA_AUTH,SUPA_DATA,GOAUTH activeExt;
    class GEMINI,EMAIL_SVC,PAY_GW pendingExt;
```

---

## 3. Written Explanation of Actors

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

| Actor | Role & Privilege Boundary | Core Interactions with TutorBridge |
| :--- | :--- | :--- |
| **Visitor / Guest** | Unauthenticated user (`anon` role). Cannot read private details, submit requests, or apply to classes. | Browses landing page (`/`), verified public tutor directory (`/tutors`, `/tutors/[id]`), and public class board (`/classes`, `/classes/[id]`); registers via Email + 6-digit OTP or signs in via Email/Password or Google OAuth 2.0. |
| **Learner (Parent / Student)** | Authenticated user (`active_role = 'learner'`). Owns only their own tuition requests, private addresses, and candidate queues. | Searches verified tutors, creates and publishes tuition requests with fixed or flexible official availability, reviews applicants, selects one primary candidate while keeping reserves, closes recruitment, participates in schedule/payment/insurance disputes, and consults the AI Assistant (`X3`). |
| **Tutor & Tutor Applicant** | Authenticated user applying via onboarding (`Tutor Applicant`) or verified (`is_tutor = true`, `active_role = 'tutor'`). Verified status is granted atomically by Admin approval. | Submits academic credentials (to private Storage), uses the AI Tutor CV Generator (`X4`), browses the Class Board, submits/withdraws applications, reports teaching schedules and trial dates, settles brokerage fees/deposits, and submits 30-day insurance claims or support tickets. |
| **Platform Administrator** | Privileged registered account (`is_admin = true`), gated by Next.js middleware and PostgreSQL `is_current_user_admin()`. Cannot impersonate business ownership of Learner/Tutor actions. | Reviews pending tutor onboarding applications and profile revisions, approves/rejects payout accounts, inspects private evidence documents, arbitrates 30-day insurance/dispute tickets, and triggers class reopening when applicable. |

---

## 4. Written Explanation of External Systems & Dependencies

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

### 4.1. Active External Dependencies (Live on `origin/main` `a0b6d2d`)

1. **Supabase Auth (`GoTrue`) & Built-in Auth Mailer**
   - **Role:** Primary identity provider handling user registration (`signUp`), 6-digit email OTP verification (`verifyOtp`), password sign-in, PKCE password recovery, session cookie synchronization (`@supabase/ssr`), and JWT verification (`GET /auth/v1/user`) for FastAPI endpoints.
   - **Boundary Note:** Supabase's built-in mailer handles **authentication emails only** (registration OTP and password reset), not business notifications.
2. **Supabase PostgreSQL, PostgREST & Storage**
   - **Role:** Managed relational database and object storage hosting **24 tables**, **3 security-barrier views** (`public_tutor_identities`, `public_tutors`, `tutor_schedule_overview`), **atomic `SECURITY DEFINER` RPCs**, and **3 Storage buckets** (`avatars` public; `tutor-credentials` and `insurance-evidence` private 10 MB buckets).
   - **Security Boundary:** FastAPI user-facing endpoints never use `service_role`; they forward the caller's `publishable`/`anon` key + user `Bearer` JWT so PostgreSQL Row-Level Security (`RLS`) enforces per-owner isolation (`X2`).
3. **Google OAuth 2.0**
   - **Role:** External identity provider integrated through Supabase Auth (`signInWithOAuth`) and resolved server-side via `/auth/callback` (`exchangeCodeForSession`), syncing user `full_name` and `avatar_url` into `public.profiles`.

### 4.2. PA4-Scoped External Systems (Schema Ready on `main`; Runtime Integration Pending / In Progress)

4. **Google Gemini API (`X3` AI Chatbot & `X4` AI Tutor CV Generator)**
   - **Role:** Provides bounded LLM inference strictly through FastAPI backend endpoints (never directly from the browser) to assist Learners with tutoring search questions (`UC-24`) and Tutors/Applicants with structured CV/bio generation (`UC-25`).
   - **Current Code Status:** Logging table `tutor_ai_cv_generations` is deployed in `X1` (`20261126090000`); FastAPI AI routers/UI exist on PA4 feature branches (`feat/pa4-thien-bookings-insurance-ai`) and are pending final merge/live `GEMINI_API_KEY` configuration (`B3`).
5. **Transactional Email / SMTP Service (`X5`)**
   - **Role:** Delivers asynchronous business notifications (selected-candidate notices, class-match alerts, booking/payment confirmations, tutor approval/rejection notices).
   - **Current Code Status:** Outbox and deduplication tables (`tuition_request_events`, `email_notifications`) are deployed in `X1`; provider selection (e.g., Resend / SMTP) and background worker dispatch are tracked under `X5` (`B3`).
6. **Payment & Bank Reconciliation Gateway (VietQR / SePay)**
   - **Role:** Generates time-bounded payment QR/transfer references for brokerage fees and pilot deposits (`UC-18`), and confirms settled transfers into `payment_ledger` via trusted webhook reconciliation.
   - **Current Code Status:** Full ledger tables (`payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `payouts`) are deployed in `X1`; live external payment webhook integration is not yet active on `main` (`B3`).

*(Note: Self-hosted typography `Bridge Sans` 400/700 is bundled locally in `src/frontend/public/fonts/`, so TutorBridge has zero runtime dependency on external font CDNs. Public cloud hosting — Cloudflare Pages / Vercel + Railway — is tracked at infrastructure mapping level in `D1` Deployment Diagram.)*

---

## 5. Traceability to PA4 Architecture Documents

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

- **Tech Stack Inventory:** `B1` (Frontend) & `B2` (Backend/Database) — expand the technology choices inside the `TutorBridge System` boundary.
- **Cloud & Service Audit:** [b3_cloud_and_third_party_services.md](b3_cloud_and_third_party_services.md) — provides the detailed environment variables, SDKs, and runtime verification status for every external box in Section 2.
- **Container & Component Decomposition:** `C1` (C4 Level 2 Container Diagram) zooms inside `TutorBridge System`, and component maps (`C2`, `C3`, `C4`) decompose the Next.js and FastAPI containers at C4 Level 3.
- **Deployment Mapping:** `D1` maps containers to physical/cloud nodes (local preview vs staging hosting and Supabase cloud).
