# Source Code & Spec Kit Architecture

This directory contains the finalized **PA4** production codebase, generated test suites, and **Spec Kit** development governance environment for the **TutorBridge** project.

*(For YouTube demo video links, submission directory map, and full local setup/run instructions, see the root [`README.md`](../README.md)).*

---

## 1. Production Codebase Structure

The application follows a decoupled multi-tier architecture:
- `frontend/`: Next.js 15 App Router web application (React 19, TypeScript, Tailwind CSS) with `35` App Router pages, `14` component directories, local `Bridge Sans` fonts, and `19` Vitest/Node test files for learners, tutors, and administrative portals.
- `backend/`: Python FastAPI RESTful API server with `13` routers (`76` endpoints), `21` services, and `18` pytest test files handling business logic, SePay incoming payment reconciliation (sandbox mode on dev/staging), Supabase PostgREST/RPC orchestration, Google Gemini API integrations (`UC-24` AI Search Assistant & `UC-25` AI Tutor CV), and `public.email_notifications` outbox persistence (`EMAIL_PROVIDER=disabled` in PA4 staging).
- `supabase/migrations/`: `16` ordered SQL migrations (`20261116090000`–`20261205180000`) defining the shared Supabase PostgreSQL schema (`26` base tables, `3` security-barrier views, `3` Storage buckets — all 10 MB), RLS policies, and RPCs (see [`supabase/migrations/README.md`](supabase/migrations/README.md) for the authoritative execution order), accompanied by `6` PGlite verification suites under `supabase/tests/`.
- `specs/`: Complete Spec Kit feature specifications, implementation plans, task registers, data models, and API/UI contracts across `5` feature packages (`001-authentication`, `002-tutor-profiles`, `003-tuition-requests`, `004-bookings-insurance`, and `005-ai-tutor-search-assistant`).

*(Note: Application code is implemented incrementally across Sprints PA3–PA5 using the Spec Kit workflow. Clean submission packaging excludes `node_modules`, `.venv`, `.next`, build caches, local AI tool directories, and real `.env` secrets).*

---

## 2. Spec Kit Governance & Constitution

Spec Kit is initialized directly within `src/` (`init-options.json`: `--here`) with PowerShell automation scripts:
- **Canonical Constitution**: Located at [`src/.specify/memory/constitution.md`](.specify/memory/constitution.md). This is the supreme project constitution governing architecture, security, 5-role RBAC & suspension isolation, financial and class-insurance governance, AI liability boundaries, and Definition of Done (referencing concrete product/business rules and sprint schedules via Single Source of Truth links).
- **Root Pointer**: [`src/constitution.md`](constitution.md) serves as an intentional pointer to `.specify/memory/constitution.md` to prevent configuration drift and duplicate rules.
- **Spec Kit Memory & Configuration**:
  - `.specify/memory/`: Persistent project governance, constitution, and memory records.
  - `.specify/templates/`: Standardized templates for specifications, implementation plans, checklists, and task breakdowns.
  - `.specify/scripts/powershell/`: Automation scripts for feature creation, plan setup, task breakdown, and template resolution (`resolve-template.ps1`).

---

## 3. Verified Environment Status

- **Spec Kit Version**: `1.3.0` initialized with PowerShell scripts (`common.ps1`, `resolve-template.ps1`, `create-new-feature.ps1`, `setup-plan.ps1`, `setup-tasks.ps1`).
- **Template Resolution**: Verified functional via `.specify/scripts/powershell/resolve-template.ps1 constitution-template -Json`.
- **Governance Status**: Constitution version `1.1.0` (Single Source of Truth refactor; ratified `2026-11-06`, last amended `2026-12-03`).
- **PA4 Runtime Boundaries**: Supabase Auth handles live 6-digit Email OTP and password recovery; `PAYMENT_PROVIDER_MODE=sandbox` and `EMAIL_PROVIDER=disabled` apply in dev/staging (`X5` live outbound business email delivery is deferred to PA5); `UC-20` and `UC-23` are delivered as specifications and interactive prototypes in PA4.

---

## 4. PA4 Shared Development Setup

**Author:** Nguyễn Hồ Quang Hiển · **Reviewer:** Ức Nguyễn Anh Võ · **Editor:** Nguyễn Hồ Quang Hiển

| Path | Purpose |
| --- | --- |
| `frontend/` | Next.js 15, React 19, TypeScript, and Tailwind CSS (`35` pages, `19` test files). |
| `backend/` | Python FastAPI REST API, domain services, and pytest suite (`13` routers, `76` endpoints, `18` test files). |
| `supabase/migrations/` | `16` ordered SQL migrations for the Supabase PostgreSQL schema, access policies, RPCs, and Storage buckets (see [`supabase/migrations/README.md`](supabase/migrations/README.md)). |
| `supabase/tests/` | `6` PGlite replay & RLS/invariant test suites (`rls_x2_audit.test.mjs`, etc.). |
| `specs/<feature>/` | Feature-level Spec Kit specifications, plans, data models, contracts, and tasks (`001`–`005`). |
| `.specify/` | Shared Spec Kit templates, scripts, and canonical constitution (`v1.1.0`). |

Copy [the frontend example](frontend/.env.example) to `frontend/.env.local` and [the backend example](backend/.env.example) to `backend/.env`. Fill in the values for the shared Supabase development project (`tutorbridge-pa3-dev`). Commit only the example files. Use Vercel Environment Variables for staging/deployed values.

The local defaults assume the browser calls FastAPI directly using `NEXT_PUBLIC_API_BASE_URL` (default `http://localhost:8000`). FastAPI enforces an explicit CORS allowlist configured via `FRONTEND_ORIGIN` (defaulting locally to `http://localhost:3000` and `http://127.0.0.1:3000`, with wildcards forbidden).

**Supabase Access Boundary:** Frontend Next.js handles Supabase Auth (`@supabase/ssr` & `@supabase/supabase-js`), direct Storage uploads to `avatars` and `insurance-evidence` under `{auth.uid()}/%`, SSR middleware checks (`profiles.is_admin`), and resilient `AuthContext` fallback reads/role updates protected by RLS. FastAPI validates caller Bearer JWTs via Supabase Auth, executes User-JWT PostgREST/RPC operations under RLS, and isolates `SUPABASE_SERVICE_ROLE_KEY` strictly inside `backend/services/privileged_supabase.py` for inbound payment webhooks, deadline/email workers, and short-lived private-evidence signed URLs.

---

## 5. Shared SQL Migration Workflow

**Author:** Nguyễn Hồ Quang Hiển · **Reviewer:** Ức Nguyễn Anh Võ · **Editor:** Nguyễn Hồ Quang Hiển

| Owner | Schema Area |
| --- | --- |
| Nguyễn Hồ Quang Hiển | Shared account profiles, Auth, role data, and X1/X2 schema & RLS governance |
| Nguyễn Trần Trọng Nhân | Tutor profiles, academic verification, teaching schedule, suspension referrals (`UC-09.2`), and credential storage |
| Ức Nguyễn Anh Võ | Tuition requests, subjects, availability, class applications, and Admin candidate selection (`UC-16`) |
| Nguyễn Thúy Hiền | Class engagements, schedule reports, SePay payments, 30-day insurance, disputes, manual payouts, and AI Tutor CV quota |

1. Start from the latest `main` and follow the [migration naming convention](supabase/migrations/README.md). Check the timestamp order against all `16` existing migrations before merging.
2. For a cross-module foreign key, agree with the referenced table owner on the table, target column, column type, and delete behavior. Apply the target table migration first. If the two modules develop in parallel, add the foreign key in a later migration after both tables exist.
3. Review each migration with its module changes, including grants and RLS for any new data. Add a follow-up migration for changes to SQL already merged or applied in a shared environment.
4. Execute `supabase db reset --local` from `src/` (or run the PGlite replay suite `supabase/tests/rls_x2_audit.test.mjs`) to replay all `16` migrations on a disposable local database, verify foreign keys and RLS policies, and record the result in the PR.
