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
- **Governance Status**: Constitution version `1.0.0 (Draft)` established, awaiting Sprint 2 team peer review.
