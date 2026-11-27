# Source Code & Spec Kit Architecture

This directory contains the production codebase and the Spec Kit development governance environment for the **TutorBridge** project.

---

## 1. Production Codebase Structure

The application follows a decoupled multi-tier architecture:
- `frontend/`: Next.js 15 web application (React, Tailwind CSS, shadcn/ui) for learners, tutors, and administrative portals.
- `backend/`: Python FastAPI RESTful API server handling business logic, VietQR payment webhooks, database orchestration, and Google Gemini Pro AI service integrations.

*(Note: Application code is implemented incrementally across Sprints PA3–PA5 using the Spec Kit workflow).*

---

## 2. Spec Kit Governance & Constitution

Spec Kit is initialized directly within `src/` (`init-options.json`: `--here`) with Google Gemini integration and PowerShell automation scripts:
- **Canonical Constitution**: Located at [`src/.specify/memory/constitution.md`](.specify/memory/constitution.md). This is the supreme project constitution governing architecture, security, role permissions, financial rules (30% prepaid, 35% postpaid, 30-day class insurance), AI liability boundaries, and Definition of Done.
- **Root Pointer**: [`src/constitution.md`](constitution.md) serves as an intentional pointer to `.specify/memory/constitution.md` to prevent configuration drift and duplicate rules.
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
- **Governance Status**: Constitution version `1.0.0` established and officially ratified on 2026-11-06.

## 4. PA3 Shared Development Setup

**Author** Nguyễn Hồ Quang Hiển · **Reviewer** Ức Nguyễn Anh Võ · **Editor** Nguyễn Hồ Quang Hiển

| Path | Purpose |
| --- | --- |
| `frontend/` | Next.js 15, React, Tailwind CSS and shadcn/ui. |
| `backend/` | Python FastAPI REST API and business logic. |
| `supabase/migrations/` | Ordered changes to the Supabase PostgreSQL schema, access policies and storage configuration. |
| `specs/<feature>/` | Feature-level Spec Kit specifications, plans and tasks. |
| `.specify/` | Shared Spec Kit templates, scripts and constitution. |

Copy [the frontend example](frontend/.env.example) to `frontend/.env.local` and [the backend example](backend/.env.example) to `backend/.env`. Fill in the backend values for the development Supabase project. Commit only the example files. Use deployment environment settings for deployed values.

The local defaults assume the browser calls FastAPI directly. Next.js exposes `NEXT_PUBLIC_API_BASE_URL` to the browser. When implementing CORS, FastAPI should allow the exact origin configured in `FRONTEND_ORIGIN`. The backend startup will need to load its environment settings when the application is scaffolded.

FastAPI owns the Supabase data client for application reads and writes, including PostgreSQL and Storage. Use the publishable key, or the legacy anon key if needed, together with the user's token so Supabase can apply RLS. The optional legacy service-role key bypasses RLS. Keep it server-side and use it only for privileged operations after FastAPI verifies the caller's administrative permission. Auth SDK placement and session handling are decisions for the Authentication plan.

## 5. PA3 SQL Migration Workflow

**Author** Nguyễn Hồ Quang Hiển · **Reviewer** pending · **Editor** Nguyễn Hồ Quang Hiển

| Owner | Schema area |
| --- | --- |
| Nguyễn Hồ Quang Hiển | Shared account profiles, Auth and role data |
| Nguyễn Trần Trọng Nhân | Tutor profiles, teaching schedule, attendance and related storage |
| Ức Nguyễn Anh Võ | Tuition requests, subjects and availability |
| Nguyễn Thúy Hiền | Trial bookings, queues, insurance and refunds |

1. Start from the latest `main` and follow the [migration naming convention](supabase/migrations/README.md). Check the timestamp order against existing migrations before merging.
2. For a cross-module foreign key, agree with the referenced table owner on the table, target column, column type and delete behavior. Apply the target table migration first. If the two modules develop in parallel, add the foreign key in a later migration after both tables exist.
3. Review each migration with its module changes, including grants and RLS for any new data. Add a follow-up migration for changes to SQL already merged or applied in a shared environment.
4. Once the local Supabase CLI project is initialized and running, execute `supabase db reset --local` from `src/` to replay the migrations on the disposable local database. The reset discards local database data. Check the resulting schema, foreign keys and affected access policies. Record the result in the PR that introduces or changes the migration.
