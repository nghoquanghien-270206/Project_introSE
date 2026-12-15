# TutorBridge — Project Assignment 4 (PA4)

> **Course:** CSC13002 - Introduction to Software Engineering  
> **Class:** 24C02 — **Group:** 10  
> **Institution:** VNU-HCM University of Science (HCMUS) — Faculty of Information Technology  
> **Project Title:** Online Tutor & Learner Connection Platform (TutorBridge)  
> **Milestone:** PA04 / Sprint 4 — Revised Specifications, C4 Architecture & Deployment Modeling, Full-Stack Implementation & AI Features

---

## YOUTUBE DEMO VIDEOS — PA4 (PART E)

- **Demo 1 — Tuition Request & Tutor Search (`specs/003-tuition-requests`):**  
  https://www.youtube.com/watch?v=1rySf1VM2vQ  
  *(Narrated full-stack walkthrough covering public Tutor discovery without pricing, read-only public Tutor profiles, Tuition Request wizard with per-session pricing & uniform session duration, public Class Board application flow, and Administrator candidate selection in `/admin?view=selections`).*

- **Demo 2 — AI Search Assistant (`specs/005-ai-tutor-search-assistant`):**  
  https://www.youtube.com/watch?v=6XGgd5E29Js  
  *(Narrated full-stack walkthrough covering the globally mounted AI Smart Consultant widget, natural-language tutor discovery with applicant-group/subject/grade/area clarification, unbiased random verified tutor recommendations, policy Q&A, PII safeguards, and fallback handling).*

**Live Staging Deployment (Vercel + Supabase):**
- **Web Application (`tutorbridge-web`):** https://tutorbridge-web-chi.vercel.app
- **Backend API (`tutorbridge-api`):** https://tutorbridge-api-lake.vercel.app

---

## TEAM MEMBERS & PA4 RESPONSIBILITIES

| No. | Full Name | Student ID | Team Role | Primary PA4 Deliverables & Subsystem Ownership |
| :---: | :--- | :---: | :--- | :--- |
| 1 | **Nguyễn Trần Trọng Nhân** | 24127092 | UI/UX & Quality Lead | **Subsystem 2** (`UC-07`–`UC-11`, `UC-09.2` Suspension), **AI Search Assistant (`UC-24`)** full-stack implementation, `B2` / `C3` architecture, Vision & PA4 addition specs (`UC-20`, `UC-23`, `UC-24`, `UC-25`) |
| 2 | **Nguyễn Thúy Hiền** | 24127364 | Team Leader / QA Lead | **Subsystem 4** (`UC-17a`–`UC-22` Schedule Reporting, SePay Fee Settlement, 30-Day Insurance, Disputes & Manual Payouts), **AI Tutor CV (`UC-25`)** full-stack implementation, `B1` / `C4` architecture, Project Plan & AI Usage |
| 3 | **Nguyễn Hồ Quang Hiển** | 24127366 | Technical & DevOps Lead | **Subsystem 1** (`HOME-01`, `AUTH-01`–`AUTH-06`), **Constitution `v1.1.0` SSoT**, **Shared Schema (`X1`) & RLS Audit (`X2`)**, Consolidated **Architecture Sections B, C & D** (`B3`, `C1`, `C4` integration, `D1`), Vercel Staging Deployment, Git Log & PA4 Packaging |
| 4 | **Ức Nguyễn Anh Võ** | 24127592 | System Architect & Requirements Lead | **Subsystem 3** (`UC-12`–`UC-16` Tuition Request, Tutor Search, Class Board & Admin Candidate Selection) full-stack implementation & demo video, **Use-Case Model** revisions, `B4` / `C2` / `D2` architecture & deployment verification |

---

## SUBMISSION PACKAGE DIRECTORY STRUCTURE

The `PA4-Group10/` package is organized in compliance with the PA4 course rubric and submission guidelines:

```text
PA4-Group10/
│
├── README.md                                    # Root submission portal: YouTube demo links, structure & local run/test guide
│
├── ai_usage/                                    # Part F: AI Usage Evidence
│   └── ai_usage.md                              # Consolidated Sprint 4 AI tool usage declaration & prompt logs
│
├── architecture/                                # Parts B, C & D: Software Architecture & Deployment
│   ├── architecture_system_context.md           # Section B: Consolidated Tech Stack Inventory (B1–B3) & C4 Level 1 System Context (B4)
│   ├── architecture_container_and_component.md  # Section C: C4 Level 2 Container (C1) & Unified Level 3 FE/BE Components (C2–C4)
│   ├── architecture_deployment.md               # Section D: Deployment Diagram (D1) & Live Vercel/Supabase Verification (D2)
│   ├── x1_shared_database_schema.md             # Shared PostgreSQL schema inventory (26 tables, 3 views, 16 migrations)
│   └── x2_rls_access_control_audit.md           # Row-Level Security (RLS) & RBAC verification audit
│
├── gitlog/                                      # General Submission Guidelines
│   └── gitlog.md                                # Exported Git commit history across all 4 members
│
├── images/                                      # Visual evidence & specification screenshot assets
│   ├── ai-tutor-cv/                             # 24 visual evidence files for UC-25 AI Tutor CV
│   ├── ai-tutor-search/                         # 15 screenshots for UC-24 AI Smart Consultant
│   ├── authentication/                          # 22 screenshots for Subsystem 1 (Public Landing & Auth)
│   ├── direct-messaging/                        # 7 screenshots for UC-20 Direct In-App Messaging
│   ├── insurance/                               # 246 screenshots for Subsystem 4 (Payments, Insurance & Disputes)
│   ├── pa4-evidences/                           # 32 PA4 AI usage, Sprint 4 review & Scrum evidence screenshots
│   ├── rating-and-review/                       # 10 screenshots for UC-23 Verified Ratings & Reviews
│   ├── schedule-report/                         # 21 screenshots for UC-17a Schedule Reporting
│   ├── shared-ui-ux/                            # 33 screenshots for Shared UI/UX design system
│   ├── tuition_request_search/                  # 76 screenshots for Subsystem 3 (Tuition Request, Search & Class Board)
│   └── tutor-profile-and-schedule/              # 120 screenshots for Subsystem 2 (Tutor Verification, Profile, Suspension & Schedule)
│
├── pa-reports/                                  # Part A & Part F: Change Log & Sprint Reports
│   ├── Changes.md                               # MANDATORY: Consolidated PA3-to-PA4 change log (Sections A–M)
│   ├── pa4_review_report.md                     # Sprint 4 Review & Acceptance Report
│   └── pa5_planning_report.md                   # Sprint 5 Planning & Carryover Report
│
├── project_plan/                                # Revised Project Plan (PA4 Update)
│   └── project_plan.md                          # Updated Sprint 3 carryover, 45-task Sprint 4 register & Sprint 5 plan
│
├── share-ui-ux-guidelines/                      # Shared Design System & Prototype Assets
│   ├── shared-ui-ux-guidelines.md               # Synchronized PA4 design tokens, navigation (4 Admin tabs) & motion rules
│   ├── prototype-shared-ui-ux.html              # Interactive shared UI specimen
│   └── shared-ui/                               # shared.css, shared.js, Bridge Sans fonts & capture checks
│
├── vision_document/                             # Revised Vision Document (PA4 Update)
│   └── vision_document.md                       # Synchronized with Vercel/SePay/UC-16 Admin selection/UC-20 & UC-23 scope
│
├── use_cases/                                   # Part A: Revised Use-Case Model, Detailed Specifications & Prototypes
│   ├── use_case_model.md                        # Revised PA4 Use-Case Model (26 UCs, 5 variants & diagrams)
│   ├── authentication_use_cases.md              # Subsystem 1 detailed specification + prototype_authentication.html
│   ├── tutor-profile-academic-verification-and-schedule-specifications.md  # Subsystem 2 spec + prototype HTML
│   ├── tuition_request_search_specifications.md # Subsystem 3 detailed specification + prototype_tuition_request_search.html
│   ├── insurance-specifications.md              # Subsystem 4 spec + prototype-insurance.html + prototype-schedule-report.html
│   ├── ai_tutor_search_specifications.md        # UC-24 AI Search spec + chatbot/profile HTML & JS
│   ├── ai_tutor_cv_specifications.md            # UC-25 AI Tutor CV spec + ai-cv-layout-integration.md + HTML/JS
│   ├── direct_messaging_specifications.md       # UC-20 Direct Messaging spec + prototype-direct-messaging.html
│   └── rating_and_review_specifications.md      # UC-23 Ratings & Reviews spec + prototype-rating-and-review.html
│
├── weekly_reports/                              # Part F: Weekly Scrum Reports
│   └── weekly_report_sprint4.md                 # Consolidated Sprint 4 Weekly Scrum Reports
│
└── src/                                         # Part E: Full-Stack Source Code, Generated Tests & Spec Kit Artifacts
    ├── README.md                                # Technical architecture, Spec Kit governance & SQL migration workflow
    ├── constitution.md                          # Root pointer to .specify/memory/constitution.md (v1.1.0)
    ├── .specify/                                # Spec Kit constitution (v1.1.0), templates & PowerShell scripts
    ├── backend/                                 # FastAPI Backend (CLEAN: 13 routers, 76 endpoints, 18 pytest files, .env.example only)
    ├── frontend/                                # Next.js 15 Frontend (CLEAN: 35 pages, 19 test files, .env.example only)
    ├── specs/                                   # Complete Spec Kit artifacts across all 5 packages
    │   ├── 001-authentication/                  # Subsystem 1 spec, plan, tasks, data-model & contracts
    │   ├── 002-tutor-profiles/                  # Subsystem 2 & UC-09.2 spec, plan, tasks, data-model & contracts
    │   ├── 003-tuition-requests/                # Subsystem 3 & UC-16 spec, plan, tasks, data-model & contracts
    │   ├── 004-bookings-insurance/              # Subsystem 4 & UC-22->09.2 spec, plan, tasks, data-model & OpenAPI
    │   └── 005-ai-tutor-search-assistant/       # UC-24 AI Smart Consultant spec, plan, tasks & contracts
    └── supabase/                                # 16 ordered SQL migrations + 6 PGlite RLS/invariant test suites
```

---

## LOCAL SETUP & EXECUTION GUIDE

### 1. Prerequisites
- **Node.js:** Version >= 20.x LTS (`npm` included).
- **Python:** Version >= 3.12.x (`pip` and `venv`).
- **Database & Auth:** Supabase PostgreSQL project (Cloud project or local container via Supabase CLI).

---

### 2. Environment Variables Configuration

Real credential files (`src/backend/.env` and `src/frontend/.env.local`) are excluded from this package per Constitution Principle III. Create them locally from the provided `.env.example` templates:

#### 2.1. Frontend (`src/frontend/.env.local`)
Copy [`src/frontend/.env.example`](src/frontend/.env.example) to `src/frontend/.env.local`:
```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-or-publishable-key
```

#### 2.2. Backend (`src/backend/.env`)
Copy [`src/backend/.env.example`](src/backend/.env.example) to `src/backend/.env`:
```env
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-server-only

FRONTEND_ORIGIN=http://localhost:3000,http://127.0.0.1:3000
APP_ENV=development

# Dev/staging runtime modes (sandbox payments; business email outbox disabled)
PAYMENT_PROVIDER_MODE=sandbox
PAYMENT_WEBHOOK_SECRET=CHANGE_ME_WEBHOOK_SECRET
EMAIL_PROVIDER=disabled
CRON_SECRET=CHANGE_ME_CRON_SECRET

# Server-only Google Gemini API (required for UC-24 AI Assistant & UC-25 AI Tutor CV)
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.6-flash
GEMINI_CHAT_MODEL=gemini-3.5-flash-lite
```

---

### 3. Database Schema & RLS Initialization

Apply all **16 ordered SQL migrations** located in `src/supabase/migrations/` (from `20261116090000_create_account_profiles.sql` through `20261205180000_tutor_suspension_management.sql`) in timestamp order via the Supabase SQL Editor or Supabase CLI (`supabase db reset --local` from `src/`). See [`src/supabase/migrations/README.md`](src/supabase/migrations/README.md) for the authoritative execution order.

These migrations provision all **26 base tables**, **3 security-barrier views**, **3 Storage buckets** (`avatars`, `tutor-credentials`, `insurance-evidence` — all 10 MB), RPC functions, and strict Row-Level Security (RLS) policies.

---

### 4. Installing Dependencies & Running Locally

#### 4.1. Terminal 1 — Backend Service (FastAPI on port `8000`)
```powershell
cd src/backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
> *(Interactive OpenAPI Swagger UI: **http://localhost:8000/docs** — exposes 13 routers / 76 endpoints)*

#### 4.2. Terminal 2 — Frontend Web App (Next.js 15 on port `3000`)
```powershell
cd src/frontend
npm install
npm run dev
```
> *(Open in desktop browser at: **http://localhost:3000**)*

---

### 5. User Role Evaluation & PA4 Runtime Scope

1. **Guest & Learner Experience (`/` · `/tutors` · `/classes` · `/requests/new`):**
   - Register at `/register` using Email & Password (live 6-digit Email OTP via Supabase Auth) or Google OAuth 2.0.
   - New accounts initialize in **Learner Mode** and can search verified tutors, chat with the **AI Smart Consultant** (`UC-24`), post tuition requests (`UC-14`), and track applicant outcomes read-only.
2. **Tutor Onboarding, Verified Tutor Mode & AI Tutor CV (`/tutor/profile` · `/classes` · `/tutors/schedule` · `/tutor/ai-cv`):**
   - Submit onboarding credentials via `/tutor/profile` (`UC-07`) and track status via `/verification-status` (`UC-08`).
   - Once approved by an Administrator (or by setting `is_tutor = true` in `public.profiles` for local testing), switch seamlessly between **Người học** and **Gia sư** modes, apply on `/classes` (`UC-15`), view `/tutors/schedule` (`UC-11`), report schedules (`UC-17a`), settle fees in sandbox mode (`UC-18`), and generate PNG CVs at `/tutor/ai-cv` (`UC-25`).
3. **Administrator Portal (`/admin`):**
   - Grant `is_admin = true` on the test account in `public.profiles` to access all **4 Admin Portal tabs**:
     - **Xác minh gia sư** (`/admin?view=verification` — `UC-09` & `UC-09.2` Suspension / Referral Queue)
     - **Chọn gia sư cho lớp** (`/admin?view=selections` — `UC-16` Admin Candidate Selection)
     - **Giao dịch** (`/admin?view=transactions` — `UC-18` Payment Monitoring & Manual Deposit Returns)
     - **Tranh chấp và hoàn phí** (`/admin?view=disputes` — `UC-22` Arbitration, Manual Refunds & `UC-22 -> UC-09.2` Referrals)
4. **PA4 Runtime Boundaries:**
   - **Email:** Live outbound email runs via Supabase Auth for 6-digit registration OTP and password reset; business-event notifications (`X5`) persist pending rows in `public.email_notifications` with `EMAIL_PROVIDER=disabled` (live SMTP/Resend dispatch deferred to PA5).
   - **Payments:** `PAYMENT_PROVIDER_MODE=sandbox` on dev/staging; live SePay webhook reconciliation is an operational post-sandbox verification step.
   - **Specification-Only in PA4:** `UC-20` (Direct In-App Messaging) and `UC-23` (Verified Ratings & Reviews) are delivered as detailed specifications and interactive HTML prototypes in `use_cases/`; live runtime pages/APIs are deferred beyond PA4.

---

## AUTOMATED TEST SUITES (GENERATED VIA SPEC KIT)

This package includes **43 automated test files** across backend, frontend, and database layers:

- **Backend (`18` pytest files in `src/backend/tests/`):**
  ```powershell
  cd src/backend
  .\.venv\Scripts\pytest tests -v
  ```
- **Frontend (`19` Vitest & Node test files in `src/frontend/`):**
  ```powershell
  cd src/frontend
  npm run test:components
  npm run test:unit
  ```
- **Database / RLS (`6` PGlite suites in `src/supabase/tests/`):**
  Validates full 16-migration replay, X2 RLS isolation, tuition invariants, Admin selection RPCs, credential storage guards, and AI CV quota atomicity (`node --test src/supabase/tests/*.test.mjs`).
