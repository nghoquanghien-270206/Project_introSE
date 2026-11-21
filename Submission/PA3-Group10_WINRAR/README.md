# TutorBridge — Project Assignment 3 (PA3)
> **Course:** CSC13002 - Introduction to Software Engineering  
> **Class:** 24C02 — **Group:** 10  
> **Institution:** VNU-HCM University of Science (HCMUS) — Faculty of Information Technology  
> **Project Title:** Online Tutor & Learner Connection Platform (TutorBridge)  
> **Milestone:** PA03 / Sprint 3 — Use-Case Modeling, UI Prototype & Core Build (Subsystem 1)

---

## YOUTUBE DEMO VIDEO - PA3

> **Demo Video Link:** [https://youtu.be/cUEDMHvNepE?si=HlnEWkMZV7tR8EVK](https://youtu.be/cUEDMHvNepE?si=HlnEWkMZV7tR8EVK)
>
> *(Comprehensive screen walkthrough demonstrating: Public Landing Portal, 6-digit Email OTP registration, Email & Password / Google OAuth 2.0 authentication, Dual-Role Switching between Learner and Tutor modes with permission guards, Admin Portal access, account profile management with avatar cropping, and Route Protection Middleware validation).*

---

## TEAM MEMBERS & SUBSYSTEM RESPONSIBILITIES

| No. | Full Name | Student ID | Team Role | Primary Subsystem Responsibility |
|:---:|:---|:---:|:---|:---|
| 1 | **Nguyễn Trần Trọng Nhân** | 24127092 | UI/UX & Quality Lead | **Subsystem 2:** Tutor Profile & Teaching Schedule Management (*Specifications & UI Prototypes*) |
| 2 | **Nguyễn Thúy Hiền** | 24127364 | Team Leader / QA Lead | **Subsystem 4:** Class Booking & 30-Day Insurance (*Specifications & UI Prototypes*) |
| 3 | **Nguyễn Hồ Quang Hiển** | 24127366 | Technical & DevOps Lead | **Subsystem 1:** Public Landing Portal, Authentication & Core Account Management — **100% Full-Stack Code & Spec Kit Implementation** |
| 4 | **Ức Nguyễn Anh Võ** | 24127592 | System Architect & Requirements Lead | **Subsystem 3:** Tuition Request & Advanced Search (*Specifications & UI Prototypes*) |

---

## SUBMISSION PACKAGE DIRECTORY STRUCTURE

The `PA3-Group10/` package strictly complies with the official course grading rubric (90/90 points) and submission guidelines:

```text
PA3-Group10/
│
├── README.md                                    # Root submission portal: Project setup guide & YouTube demo link
│
├── ai_usage/                                    # Section F (5 points)
│   └── ai_usage.md                              # Detailed AI usage declaration and prompt logs for Sprint 2 & 3
│
├── gitlog/                                      # General Submission Guidelines
│   └── gitlog.md                                # Commit history across all 4 members exported from Git
│
├── images/                                      # Documentation and evidence assets
│   ├── pa3-evidences/                           # AI prompt screenshots, technical notes, and Scrum standup logs
│   └── prototypes/                              # High-fidelity prototype screenshots referenced in Use Case specs
│       ├── authentication/                      # 22 screenshots of Subsystem 1 (Desktop, Tablet, Mobile)
│       ├── insurance/                           # 235 screenshots of Subsystem 4 (Class Booking & Insurance)
│       ├── shared-ui-ux/                        # 32 screenshots of Shared Design Tokens, Layout & Components
│       ├── tutor-profile-and-schedule/          # 104 screenshots of Subsystem 2 (Tutor Profile & Schedule)
│       └── tuition_request_search/              # 75 screenshots of Subsystem 3 (Tuition Request & Search)
│
├── pa-reports/                                  # Sprint Management Reports
│   ├── pa3_review_report.md                     # Sprint 3 Review & Acceptance Report
│   ├── pa4_planning_report.md                   # Sprint 4 Planning & Task Allocation Report
│   └── Changes.md                               # MANDATORY: Detailed change log compared to PA2 version
│
├── policies/                                    # Institutional policies & guidelines
│   ├── tutor-application-policy.md              # Tutor onboarding and background check policy
│   └── tutor-application-policy.pdf             # Exported policy document
│
├── project_plan/                                # Section A (5 points)
│   └── project_plan.md                          # 2nd revision: Granular task breakdowns and Notion board tracking
│
├── share-ui-ux-guidelines/                      # Shared Design System & UI/UX Standards
│   ├── shared-ui-ux-guidelines.md               # Design tokens, typography, header states, and component guidelines
│   ├── prototype-shared-ui-ux.html              # Interactive prototype demonstrating shared components & states
│   └── shared-ui/                               # Shared assets: shared.css, shared.js, fonts, capture runner
│
├── vision_document/                             # Section B (5 points)
│   └── vision_document.md                       # 2nd revision: Synchronized NFRs, pilot fee policy, and Email OTP rules
│
├── use_cases/                                   # Sections C & D (55 points - Primary Weight)
│   ├── use_case_model.md                        # Complete Use Case Inventory (26 UCs), Diagrams & Traceability Matrix
│   ├── authentication_use_cases.md              # Detailed specifications for 6 UCs of Subsystem 1 with UI captures
│   ├── prototype_authentication.html            # Interactive HTML prototype for Subsystem 1
│   ├── tutor-profile-academic-verification-and-schedule-specifications.md  # Detailed specifications for Subsystem 2
│   ├── prototype-tutor-profile-academic-verification-and-schedule.html    # Interactive HTML prototype for Subsystem 2
│   ├── tuition_request_search_specifications.md # Detailed specifications for Subsystem 3 with UI captures
│   ├── prototype_tuition_request_search.html    # Interactive HTML prototype for Subsystem 3
│   ├── insurance-specifications.md              # Detailed specifications for Subsystem 4 with UI captures
│   ├── prototype-insurance.html                 # Interactive HTML prototype for Subsystem 4 (Insurance)
│   └── prototype-schedule-report.html           # Interactive HTML prototype for Subsystem 4 (Schedule report)
│
├── weekly_reports/                              # Team Progress Reports
│   └── weekly_report_sprint3.md                 # Consolidated Sprint 3 Weekly Scrum Report (Week 1 & Week 2)
│
└── src/                                         # Section E: Source Code & Spec Kit (20 points)
    ├── README.md                                # Technical setup guide and environment documentation
    ├── backend/                                 # FastAPI Backend (CLEAN: Excludes .venv, __pycache__, real secrets)
    ├── frontend/                                # Next.js 15 Frontend (CLEAN: Excludes node_modules, .next, .env.local)
    ├── specs/                                   # Spec Kit artifacts for Subsystem 1
    │   └── 001-authentication/                  # 100% complete: spec.md, plan.md, tasks.md, data-model.md, contracts
    └── supabase/migrations/                     # Production SQL DDL and RLS security policies
        └── 20261116090000_create_account_profiles.sql
```

---

## LOCAL SETUP & EXECUTION GUIDE

### 1. Prerequisites
- **Node.js:** Version >= 18.18.0 (Recommended: Node.js LTS v20.x).
- **Python:** Version >= 3.12.x.
- **Database:** Supabase PostgreSQL instance (Cloud project or local container via Supabase CLI).

---

### 2. Environment Variables Configuration

#### 2.1. Frontend (`src/frontend/.env.local`)
Create `src/frontend/.env.local` using `src/frontend/.env.example` as a template:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
NEXT_PUBLIC_API_URL=http://localhost:8000
```

#### 2.2. Backend (`src/backend/.env`)
Create `src/backend/.env` using `src/backend/.env.example` as a template:
```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
SUPABASE_ANON_KEY=your-anon-key-here
ENVIRONMENT=development
```

---

### 3. Database Schema & RLS Initialization

Execute the SQL migration script via the Supabase Dashboard SQL Editor or Supabase CLI:
```sql
-- Execute all statements located in:
src/supabase/migrations/20261116090000_create_account_profiles.sql
```
*This migration provisions the `account_profiles` table, configures Row Level Security (RLS) policies, sets up automated trigger synchronizations from `auth.users`, and seeds default administrator accounts.*

---

### 4. Running the System (From Project Root)

Both backend and frontend services can be executed directly from the root project directory without navigating into nested folders:

#### 4.1. Terminal 1 — Backend Service (FastAPI)
```bash
src\backend\.venv\Scripts\uvicorn main:app --app-dir src/backend --reload --port 8000
```
> *(Interactive OpenAPI Swagger documentation available at: **http://localhost:8000/docs**)*

#### 4.2. Terminal 2 — Frontend Client (Next.js 15)
```bash
npm --prefix src/frontend run dev
```
> *(Access the application via web browser at: **http://localhost:3000**)*

---

### 5. User Account & Role Evaluation Guide

The complete database schema, relational tables, and Row Level Security (RLS) policies are fully provisioned via the DDL migration script (`src/supabase/migrations/20261116090000_create_account_profiles.sql`). Evaluators and instructors are invited to freely create, authenticate, and test user accounts directly on the platform:

1. **New Account Registration & Verification:** Navigate to `http://localhost:3000/register`, supply any valid email address and password to receive a real 6-digit Email OTP verification code, or authenticate instantly via Google OAuth 2.0.
2. **Learner Role Experience:** All newly registered accounts default to the Learner role (`role: 'learner'`), granting immediate permissions to post tuition requests, browse verified tutor profiles, and manage personal requests.
3. **Tutor Role & Dual-Role Switching:**
   - Toggle the mode switcher located on the top navigation header. If the account has not yet been approved as a tutor, the application will intercept the request and prompt for tutor application and verification.
   - To grant Tutor privileges for testing, simply toggle the flag `is_tutor = true` in the `account_profiles` table within the database, then reload the page to seamlessly switch between Learner and Tutor modes.
4. **Administrator Portal Evaluation:**
   - Access the administrative portal directly at: `http://localhost:3000/admin`.
   - If the authenticated session lacks administrative privileges, the Route Protection Middleware will automatically intercept the navigation and redirect to an unauthorized access warning.
   - To grant Administrator privileges for testing, update `role = 'admin'` in the `account_profiles` table within the database.

---

## AUTOMATED TEST SUITE

To verify backend API contracts, JWT token validation, and role-based guards:
```bash
src\backend\.venv\Scripts\pytest src/backend/tests -v
```
All automated tests validate JWT authentication lifecycle, token expiration scenarios, and role protection rules.
