# TutorBridge — Project Assignment 5 (PA5) Final Submission
> **Author:** Group 10 (TutorBridge) | **Reviewer:** Group 10 Peer Reviewers | **Editor:** Nguyễn Hồ Quang Hiển

> **Course:** CSC13002 - Introduction to Software Engineering  
> **Class:** 24C02 — **Group:** 10  
> **Institution:** VNU-HCM University of Science (HCMUS) — Faculty of Information Technology  
> **Project Title:** Online Tutor & Learner Connection Platform (TutorBridge)  
> **Milestone:** PA05 / Sprint 5 — Final Integrated Product, System Testing (`146/146` Pass), Reflective Report & Complete PA1–PA5 Package

---

## Live Staging Deployment & Final Product Demo (PA5 Part B)
> **Author:** Group 10 (TutorBridge) | **Reviewer:** Group 10 Peer Reviewers | **Editor:** Nguyễn Hồ Quang Hiển

- **Web Application (`tutorbridge-web` on Vercel):** https://tutorbridge-web-chi.vercel.app
- **Backend API (`tutorbridge-api` on Vercel):** https://tutorbridge-api-lake.vercel.app
- **Final Product Demo Scope:** Per PA5 Part B guidelines, the team presents a live ~15-minute working product walkthrough covering problem statement, full end-to-end user journeys across all functional groups and AI features (`UC-24` & `UC-25`), and technical overview grounded in our C4 architecture and Spec Kit workflow (no slide deck or recorded video file is required for PA5).

---

## Team Members & PA5 Responsibilities
> **Author:** Group 10 (TutorBridge) | **Reviewer:** Group 10 Peer Reviewers | **Editor:** Nguyễn Hồ Quang Hiển

| No. | Full Name | Student ID | Team Role | Primary PA5 Deliverables & Subsystem Ownership |
| :---: | :--- | :---: | :--- | :--- |
| 1 | **Nguyễn Thúy Hiền** | 24127364 | Team Leader / BA & QA Lead | Master Test Plan Lead, **Subsystem 4** (`UC-17`–`UC-22`), **Verified Ratings (`UC-23`)**, **AI Tutor CV (`UC-25`)**, **Dual-Channel Notifications (`X5`)**, `45` staging test cases (`UC-17`, `UC-18`, `UC-19`, `UC-25`), `B1`/`C4` architecture sync, and **Reflective Report** lead |
| 2 | **Nguyễn Hồ Quang Hiển** | 24127366 | Technical & DevOps Lead | **Subsystem 1** (`UC-01`–`UC-06`, `UC-26`), **Direct In-App Messaging (`UC-20` & `FloatingChatDock`)**, **Spec Kit `009`**, **Shared Schema (`X1`) & RLS Audit (`X2`)**, Consolidated **Architecture (`B3`, `C1`, `D1`)**, `20` staging test cases (`UC-02`, `UC-20`), Vercel/Supabase parity, **Git Log**, **AI Usage**, and final PA5 packaging |
| 3 | **Nguyễn Trần Trọng Nhân** | 24127092 | UI/UX & Research Lead | **Subsystem 2** (`UC-07`–`UC-11`, `UC-09.2` Suspension, flexible multi-experience tutor profiles), **AI Search Assistant (`UC-24`)**, **Shared UI/UX Standards**, Test Consolidation Lead, `38` staging test cases (`UC-07`, `UC-09`, `UC-24`), and `B2`/`C3` architecture sync |
| 4 | **Ức Nguyễn Anh Võ** | 24127592 | Product & Proposal Lead | **Subsystem 3** (`UC-12`–`UC-16` Non-Rate Tutor Search, Class Board pagination, Direct Tutor Registration & Admin Selection), `43` staging & smoke test cases (`UC-14`–`UC-16`, `X6`), `B4`/`C2`/`D2` architecture sync, Proposal, Vision & Use-Case Model revisions, and Live Demo lead |

---

## Submission Package Directory Structure
> **Author:** Group 10 (TutorBridge) | **Reviewer:** Group 10 Peer Reviewers | **Editor:** Nguyễn Hồ Quang Hiển

The `PA5-Group10/` package consolidates all updated PA1–PA5 documentation, Spec Kit artifacts, functional test results, reflective report, AI usage log, Git history, visual evidence, and clean source code:

```text
PA5-Group10/
│
├── README.md                                    # Submission portal: live URLs, structure, local setup & test summary
├── Changes.md                                   # Consolidated PA5 change log (Sections A–Z against PA1/PA2/PA4 baselines)
│
├── requirements/                                # PA1 Requirements Foundations (Vision & NFRs in vision_document/)
│   ├── project-proposal.md                      # Synchronized PA1 Project Proposal
│   └── existing-app-survey.md                   # PA1 Existing Apps Survey (Ánh Sao & Thành Tài Tutor)
│
├── vision_document/                             # Revised Vision Document (Final PA5 Version)
│   └── vision_document.md                       # Complete product scope, business rules & §6 Non-Functional Requirements
│
├── policies/                                    # System Policy Documents
│   ├── tutor-application-policy.md              # Tutor onboarding, credential verification & two-tier update rules
│   └── tutor-application-policy.pdf             # Rendered policy PDF referenced by UC-07 & UC-10
│
├── management/                                  # PA1 & PA2 Management & Process Setup
│   ├── team-contract.md                         # Team roles, Scrum rules, review & escalation agreements
│   ├── development_tools_setup.md               # Repository layout, AI coding tool accounts & format standards
│   └── speckit-training-evidences.md            # Spec Kit self-training completion evidence (4 members)
│
├── project_plan/                                # Revised Project Plan (Final PA5 Version)
│   └── project_plan.md                          # 5-Sprint schedule, build plan, Sprint 4 carryover & Sprint 5 completion
│
├── use_cases/                                   # Use-Case Model, Detailed Specifications & Interactive Prototypes
│   ├── use_case_model.md                        # System Use-Case Model (UC-01–UC-26 & Mermaid diagrams)
│   ├── authentication_use_cases.md              # Subsystem 1 spec + prototype_authentication.html
│   ├── tutor-profile-academic-verification-and-schedule-specifications.md  # Subsystem 2 spec + 2 HTML prototypes
│   ├── tuition_request_search_specifications.md # Subsystem 3 spec + prototype_tuition_request_search.html
│   ├── insurance-specifications.md              # Subsystem 4 spec + prototype-insurance.html + prototype-schedule-report.html
│   ├── direct_messaging_specifications.md       # UC-20 spec + prototype-direct-messaging.html
│   ├── rating_and_review_specifications.md      # UC-23 spec + prototype-rating-and-review.html
│   ├── ai_tutor_search_specifications.md        # UC-24 spec + chatbot/profile HTML & JS
│   └── ai_tutor_cv_specifications.md            # UC-25 spec (with layout/quota appendix) + HTML/JS renderer
│
├── share-ui-ux-guidelines/                      # Shared UI/UX Design System & Reference Prototype
│   ├── shared-ui-ux-guidelines.md               # Synchronized PA5 design tokens, navigation, accessibility & motion rules
│   ├── prototype-shared-ui-ux.html              # Canonical shared UI specimen
│   └── shared-ui/                               # shared.css, shared.js, Bridge Sans fonts & capture checks
│
├── architecture/                                # C4 Software Architecture, Deployment, Schema & RLS Audit
│   ├── architecture_system_context.md           # Section B: Tech Stack Inventory (B1–B3) & C4 Level 1 Context (B4)
│   ├── architecture_container_and_component.md  # Section C: C4 Level 2 Container (C1) & Level 3 Components (C2–C4)
│   ├── architecture_deployment.md               # Section D: Deployment Diagram (D1) & Verification Summary (D2/X6)
│   ├── x1_shared_database_schema.md             # Shared PostgreSQL schema (29 migrations, 33 tables, 5 views, 3 buckets)
│   └── x2_rls_access_control_audit.md           # Row-Level Security (RLS) & RBAC verification audit
│
├── test/                                        # PA5 Part A: Consolidated Test Plan, Test Cases, Results & Bug Report
│   └── test_plan_and_test_cases.md              # Test Plan (§1), 146/146 Test Cases & Results (§2), Summary (§3) & 37/37 Closed Bugs (§4)
│
├── reflective_report/                           # PA5 Part C: Team & Individual Reflections
│   └── reflective_report.md                     # Team, Spec Kit, AI tools, SDLC feedback & 4 individual reflections
│
├── pa-reports/                                  # Historical Sprint Review & Planning Reports (PA2–PA4)
│   ├── pa2_review_report.md
│   ├── pa3_planning_report.md
│   ├── pa3_review_report.md
│   ├── pa4_planning_report.md
│   ├── pa4_review_report.md
│   └── pa5_planning_report.md
│
├── weekly_reports/                              # Historical Weekly Scrum Reports (Sprints 2–4)
│   ├── weekly-report-sprint2.md
│   ├── weekly-report-sprint3.md
│   └── weekly_report_sprint4.md
│
├── ai_usage/                                    # Consolidated AI Usage Declaration (PA1–PA5)
│   └── ai_usage.md                              # Complete Sprint 1–5 declaration, prompt logs & 88 evidence screenshots
│
├── gitlog/                                      # Exported Repository Commit History (PA1–PA5)
│   ├── gitlog.md                                # Consolidated Git graph & stats (895 commits through PA5)
│   ├── gitlog_QH.md                             # Non-merge log: Nguyễn Hồ Quang Hiển (261 commits)
│   ├── gitlog_TN.md                             # Non-merge log: Nguyễn Trần Trọng Nhân (185 commits)
│   ├── gitlog_AV.md                             # Non-merge log: Ức Nguyễn Anh Võ (167 commits)
│   └── gitlog_TH.md                             # Non-merge log: Nguyễn Thúy Hiền (104 commits)
│
├── images/                                      # Visual assets & evidence screenshots across PA1–PA5 (756 files)
│   ├── AnhSao/ (15) · ThanhTai/ (11)            # PA1 existing app survey
│   ├── ai-tutor-cv/ (24) · ai-tutor-search/ (15)
│   ├── authentication/ (22) · direct-messaging/ (11)
│   ├── insurance/ (254) · rating-and-review/ (10)
│   ├── schedule-report/ (21) · shared-ui-ux/ (54)
│   ├── tuition_request_search/ (81) · tutor-profile-and-schedule/ (120)
│   └── pa1-evidences/ (4) · pa2-evidences/ (30) · pa3-evidences/ (22) · pa4-evidences/ (37) · pa5-evidences/ (24)
│
└── src/                                         # Complete Clean Source Code, Spec Kit Artifacts & Automated Tests
    ├── README.md                                # Technical monorepo layout & SQL migration workflow
    ├── .specify/                                # Constitution (v1.1.0), Spec Kit templates & PowerShell scripts
    ├── specs/                                   # Complete Spec Kit artifacts across all 9 packages (001–009)
    │   ├── 001-authentication/
    │   ├── 002-tutor-profiles/
    │   ├── 003-tuition-requests/
    │   ├── 004-bookings-insurance/
    │   ├── 005-ai-tutor-search-assistant/
    │   ├── 006-pa5-integration-stabilization/
    │   ├── 007-pa5-tuition-ui-and-preferred-tutor/
    │   ├── 008-pa5-direct-messaging-and-ratings/
    │   └── 009-pa5-auth-and-email-polish/
    ├── backend/                                 # FastAPI Backend (17 routers, 95 endpoints, 25 test files, .env.example only)
    ├── frontend/                                # Next.js 15 Frontend (37 pages, 36 test files, .env.example only)
    └── supabase/                                # 29 ordered SQL migrations, migrations/README.md & 18 PGlite suites
```

---

## Local Setup & Execution Guide
> **Author:** Group 10 (TutorBridge) | **Reviewer:** Group 10 Peer Reviewers | **Editor:** Nguyễn Hồ Quang Hiển

### 1. Prerequisites
> **Author:** Group 10 (TutorBridge) | **Reviewer:** Group 10 Peer Reviewers | **Editor:** Nguyễn Hồ Quang Hiển

- **Node.js:** Version >= 20.x LTS (`npm` included).
- **Python:** Version >= 3.12.x (`pip` and `venv`).
- **Database & Auth:** Supabase PostgreSQL project (cloud or local CLI).

### 2. Environment Variables Configuration
> **Author:** Group 10 (TutorBridge) | **Reviewer:** Group 10 Peer Reviewers | **Editor:** Nguyễn Hồ Quang Hiển

Real credential files (`src/backend/.env` and `src/frontend/.env.local`) are excluded from this submission package per Constitution Principle III. Create them locally from the provided `.env.example` templates:

- **Frontend (`src/frontend/.env.local`):** Copy [`src/frontend/.env.example`](src/frontend/.env.example) and set `NEXT_PUBLIC_API_BASE_URL` (default `http://localhost:8000`), `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- **Backend (`src/backend/.env`):** Copy [`src/backend/.env.example`](src/backend/.env.example) and configure `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `FRONTEND_ORIGIN`, `PAYMENT_PROVIDER_MODE` (`sandbox` for local testing or `sepay`), `EMAIL_PROVIDER` (`disabled`, `smtp`, or `resend`), `CRON_SECRET`, and `GEMINI_API_KEY` (`GEMINI_MODEL=gemini-3.6-flash`, `GEMINI_CHAT_MODEL=gemini-3.5-flash-lite`, `GEMINI_CV_FALLBACK_MODEL=gemini-3.5-flash-lite`).

### 3. Database Schema & RLS Initialization
> **Author:** Group 10 (TutorBridge) | **Reviewer:** Group 10 Peer Reviewers | **Editor:** Nguyễn Hồ Quang Hiển

Apply all **29 ordered SQL migrations** located in `src/supabase/migrations/` (`20261116090000_create_account_profiles.sql` through `20261217120000_preserve_reviewer_role_prefix_masking.sql`) strictly in timestamp order using the Supabase CLI (`supabase db reset --local` from `src/`) or Supabase SQL Editor. See [`src/supabase/migrations/README.md`](src/supabase/migrations/README.md) for the full ordered registry.

These migrations provision **33 RLS-protected base tables**, **5 views** (`public_tutor_identities`, `public_tutors`, `tutor_schedule_overview`, `public_tutor_reviews`, and `class_message_inbox`), and **3 Storage buckets** (`avatars`, `tutor-credentials`, `insurance-evidence`).

### 4. Running Locally
> **Author:** Group 10 (TutorBridge) | **Reviewer:** Group 10 Peer Reviewers | **Editor:** Nguyễn Hồ Quang Hiển

- **Terminal 1 — Backend API (`http://localhost:8000`):**
  ```powershell
  cd src/backend
  python -m venv .venv
  .\.venv\Scripts\Activate.ps1
  pip install -r requirements.txt
  uvicorn main:app --reload --port 8000
  ```
- **Terminal 2 — Frontend Web App (`http://localhost:3000`):**
  ```powershell
  cd src/frontend
  npm install
  npm run dev
  ```

---

## Testing & Quality Assurance Summary
> **Author:** Group 10 (TutorBridge) | **Reviewer:** Group 10 Peer Reviewers | **Editor:** Nguyễn Hồ Quang Hiển

- **PA5 Manual & Staging Functional Verification ([`test/test_plan_and_test_cases.md`](test/test_plan_and_test_cases.md)):**
  - **146 / 146** test cases **Pass** (`0` Fail, `0` Not Run) across `11` Core Focus UCs (`128` TCs: `UC-02`, `UC-07`, `UC-09`, `UC-14`, `UC-15`, `UC-16`, `UC-18`, `UC-19`, `UC-20`, `UC-24` AI Search, `UC-25` AI Tutor CV), Supplementary `E4 UC-17` (`10` TCs), and `X6` Staging Smoke Checks (`8` TCs).
  - **37 / 37** tracked defects resolved and verified (`37 Closed`, `0 Open`).
- **Automated Regression Suites (Derived via Spec Kit `001`–`009`):**
  - **Backend (`src/backend/`):** `25` test files (`24` suites in `src/backend/tests/` + `src/backend/test_auth.py`), executed via `python -m unittest discover -s tests` / `pytest tests -v`.
  - **Frontend (`src/frontend/`):** `36` test files across `src/` and `scripts/`, executed via `npm run test:components` and `npm run test:unit`.
  - **Database & RLS (`src/supabase/tests/`):** `18` PGlite migration and RLS invariant suites (`node --test src/supabase/tests/*.test.mjs`).
