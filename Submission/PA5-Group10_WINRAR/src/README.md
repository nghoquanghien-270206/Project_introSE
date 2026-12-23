# Source Code & Spec Kit Architecture

This directory contains the production codebase and the Spec Kit development governance environment for the **TutorBridge** project.

---

## 1. Production Codebase Structure

The application follows a decoupled multi-tier architecture:
- `frontend/`: Next.js 15 web application (React 19, TypeScript, Tailwind CSS) for learners, tutors, and administrative portals.
- `backend/`: Python FastAPI RESTful API server handling business logic, VietQR/SePay payment reconciliation, Supabase PostgREST/RPC orchestration, Google Gemini API integrations, and transactional email delivery.
- `supabase/migrations/`: Ordered SQL migrations defining the shared Supabase PostgreSQL schema, RLS policies, RPCs, and Storage buckets (see [src/supabase/migrations/README.md](supabase/migrations/README.md) for the authoritative execution order).

*(Note: Application code is implemented incrementally across Sprints PA3–PA5 using the Spec Kit workflow).*

---

## 2. Spec Kit Governance & Constitution

Spec Kit is initialized directly within `src/` (`init-options.json`: `--here`) with Google Gemini integration and PowerShell automation scripts:
- **Canonical Constitution**: Located at [`src/.specify/memory/constitution.md`](.specify/memory/constitution.md). This is the supreme project constitution governing architecture, security, role permissions, financial and class-insurance governance, AI liability boundaries, and Definition of Done (with concrete product/business rules and sprint schedules referenced via Single Source of Truth links).
- **Root Pointer**: [`src/.specify/memory/constitution.md`](.specify/memory/constitution.md) is the canonical constitution file inside this submission package to prevent configuration drift and duplicate rules.
- **Spec Kit Memory & Configuration**:
  - `.specify/memory/`: Persistent project governance, constitution, and memory records.
  - `.specify/templates/`: Standardized templates for specifications, implementation plans, checklists, and task breakdowns.
  - `.specify/scripts/powershell/`: Automation scripts for feature creation, plan setup, task breakdown, and template resolution (`resolve-template.ps1`).
- **Gemini Command Definitions**:
  - `.gemini/commands/`: Integration commands including `speckit.constitution.toml`, `speckit.specify.toml`, `speckit.plan.toml`, `speckit.tasks.toml`, and `speckit.implement.toml`.

---

## 3. Verified Environment Status

- **Spec Kit Version**: 1.3.0 initialized with Gemini integration and PowerShell scripts (`common.ps1`, `resolve-template.ps1`, `create-new-feature.ps1`, etc.).
- **Template Resolution**: Verified functional via `.specify/scripts/powershell/resolve-template.ps1 constitution-template -Json`.
- **Governance Status**: Constitution version `1.1.0` (Single Source of Truth refactor; ratified 2026-11-06, last amended 2026-12-03).

## 4. PA3 Shared Development Setup

**Author** Nguyễn Hồ Quang Hiển · **Reviewer** Ức Nguyễn Anh Võ · **Editor** Nguyễn Hồ Quang Hiển

| Path | Purpose |
| --- | --- |
| `frontend/` | Next.js 15, React 19, TypeScript, and Tailwind CSS. |
| `backend/` | Python FastAPI REST API and business logic. |
| `supabase/migrations/` | Ordered changes to the Supabase PostgreSQL schema, access policies, RPCs, and Storage buckets (see [supabase/migrations/README.md](supabase/migrations/README.md)). |
| `specs/<feature>/` | Feature-level Spec Kit specifications, plans and tasks. |
| `.specify/` | Shared Spec Kit templates, scripts and constitution. |

Copy [the frontend example](frontend/.env.example) to `frontend/.env.local` and [the backend example](backend/.env.example) to `backend/.env`. Fill in the values for the shared Supabase development project (`tutorbridge-pa3-dev`). Commit only the example files. Use Vercel Environment Variables for staging/deployed values.

The local defaults assume the browser calls FastAPI directly using `NEXT_PUBLIC_API_BASE_URL` (default `http://localhost:8000`). FastAPI enforces an explicit CORS allowlist configured via `FRONTEND_ORIGIN` (defaulting locally to `http://localhost:3000` and `http://127.0.0.1:3000`, with wildcards forbidden).

**Supabase Access Boundary:** Frontend Next.js handles Supabase Auth (`@supabase/ssr` & `@supabase/supabase-js`), direct Storage uploads to `avatars` and `insurance-evidence` under `{auth.uid()}/%`, SSR middleware checks (`profiles.is_admin`), and resilient `AuthContext` fallback reads/role updates protected by RLS. FastAPI validates caller Bearer JWTs via Supabase Auth, executes User-JWT PostgREST/RPC operations under RLS, and isolates `SUPABASE_SERVICE_ROLE_KEY` strictly inside `backend/services/privileged_supabase.py` for inbound payment webhooks, deadline/email workers, and short-lived private-evidence signed URLs.

## 5. Shared SQL Migration Workflow

**Author** Nguyễn Hồ Quang Hiển · **Reviewer** Ức Nguyễn Anh Võ · **Editor** Nguyễn Hồ Quang Hiển

| Owner | Schema & API area |
| --- | --- |
| Nguyễn Hồ Quang Hiển | Shared account profiles, Auth, role data, shared In-App Notification Bell (`user_notifications`), and `notifications.py` / `auth.py` |
| Nguyễn Trần Trọng Nhân | Tutor profiles, onboarding, academic verification, read-only teaching schedule (`UC-11`), AI Search Assistant (`ai_assistant.py`), and `tutor-credentials` storage |
| Ức Nguyễn Anh Võ | Tuition requests, subjects, learner availability slots, class applications, and Admin candidate selection (`UC-12`–`UC-16`) |
| Nguyễn Thúy Hiền | Class engagements, schedule reports, SePay fee settlement, 30-day insurance, dispute support/arbitration, manual refunds, AI Tutor CV (`tutor_cv.py`), and shared `X5` transactional notifications (`email_notifications`) |

1. Start from the latest `main` and follow the [migration naming convention](supabase/migrations/README.md). Check the timestamp order against existing migrations before merging.
2. For a cross-module foreign key, agree with the referenced table owner on the table, target column, column type and delete behavior. Apply the target table migration first. If the two modules develop in parallel, add the foreign key in a later migration after both tables exist.
3. Review each migration with its module changes, including grants and RLS for any new data. Add a follow-up migration for changes to SQL already merged or applied in a shared environment.
4. Once the local Supabase CLI project is initialized and running, execute `supabase db reset --local` from `src/` to replay the migrations on the disposable local database. The reset discards local database data. Check the resulting schema, foreign keys and affected access policies. Record the result in the PR that introduces or changes the migration.
