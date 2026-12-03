<!--
Sync Impact Report:
- Version change: 1.0.0 -> 1.1.0
- Summary of changes:
  * Refactored the Constitution to a strict Spec-Driven Development (SDD) Single Source of Truth (SSoT) model: removed duplicated product parameters, concrete technology/provider/model names, and sprint/Scrum logistics to prevent drift and reverse coupling.
  * Added an Authoritative Reference Documents (SSoT) table pointing exclusively to canonical top-level anchors (`vision_document.md`, `use_case_model.md`, `src/README.md`, `src/supabase/migrations/README.md`, `project_plan.md`, `team-contract.md`).
  * Preserved all seven (7) Core Principles (I–VII) as timeless engineering, security, financial, scheduling, AI safety, and quality invariants compatible with all feature Constitution Checks.
  * Clarified RBAC roles and suspended-applicant isolation (Principle II), private storage & contact-access revocation on cancellation (Principle III), removed the duplicated Financial Policies section while separating arbitrated insurance/dispute refunds from routine deposit refunds (Principle IV), `Assigned`-gated contention resolution & synchronized schedule reporting (Principle V), advisory AI boundaries & server-side APIs/SDKs (Principle VI & AI Governance), and repository/governance conventions (Principle VII & Governance).
- Follow-up TODOs: None. Ready for majority-vote approval (>= 3/4 members) per Governance §2.
-->

# TutorBridge Constitution

## Authoritative Reference Documents (Single Source of Truth)

To prevent drift and eliminate reverse coupling across milestones, this Constitution defines **timeless architectural, security, quality, and governance invariants**. Product requirements, detailed use-case specifications, concrete architecture inventories, and project management schedules are governed exclusively by the following canonical top-level anchor documents:

| Domain | Canonical Anchor Documents | Scope Covered |
|---|---|---|
| **Product & Business Rules** | [`vision_document.md`](../../../docs/requirements/vision_document.md) | Product scope, actor capabilities, commission and deposit policies, tuition & 30-day insurance formulas, trial policy, payment providers, and AI feature scope. |
| **Use Cases & Functional Scope** | [`use_case_model.md`](../../../docs/analysis-and-design/use_case_model.md) | System use-case inventory and links to module-level functional specifications and shared UI/UX standards. |
| **Source Layout & Database Migration Order** | [`src/README.md`](../../README.md), [`migrations/README.md`](../../supabase/migrations/README.md) | Monorepo structure, local/staging setup conventions, and authoritative database migration execution order. |
| **Management & Team Agreements** | [`project_plan.md`](../../../docs/management/project_plan.md), [`team-contract.md`](../../../docs/management/team-contract.md) | Sprint schedule, milestones (PA1–PA5), Scrum ceremonies, team roles, task-tracking workflow, and governance agreements. |

Whenever product rules, module specifications, architecture diagrams, or sprint schedules change, update the canonical documents above; this Constitution MUST only be amended when core engineering or governance principles change.

---

## Core Principles

### I. Decoupled Multi-Tier Architecture & Separation of Concerns (NON-NEGOTIABLE)
The system MUST maintain strict physical and logical boundaries between tiers:
- **Frontend Tier**: Responsible strictly for presentation, client-side routing, accessibility, and local UI state. The frontend MUST NOT execute direct privileged database operations or possess administrative service keys.
- **Backend Tier**: Exposes RESTful APIs responsible for business logic validation, orchestration, authentication verification, notification delivery, payment verification/webhooks, and AI service integration.
- **Data & Storage Tier**: Provides relational persistence, identity tokens, and object storage. Relational integrity and Row-Level Security (RLS) MUST be enforced at the database level.
- **AI Service Tier**: Accessed strictly via server-side backend endpoints. AI models MUST NEVER be invoked directly from client applications.

Concrete technology stacks, cloud providers, deployment topology, and database schemas are governed by [`vision_document.md`](../../../docs/requirements/vision_document.md) and the repository's architecture documentation.

*Rationale: Strict architectural decoupling guarantees independent scaling, simplifies automated unit/contract testing, prevents client-side secret exposure, and ensures clean boundaries across development sprints.*

### II. Role-Based Access Control & Dual-Role Context Isolation
The system MUST enforce strict Role-Based Access Control (RBAC) across all user roles defined in [`vision_document.md`](../../../docs/requirements/vision_document.md) and [`use_case_model.md`](../../../docs/analysis-and-design/use_case_model.md) (`Guests`, `Learners`, `Tutor Applicants`, `Verified Tutors`, and `System Administrators`), with distinct authorization boundaries for every endpoint and UI surface.

- **Dual-Role Capability**: Verified tutors MUST be able to switch between `Learner Mode` and `Tutor Mode` within a single authenticated account. The active context MUST be strictly isolated: actions executed in Learner Mode MUST NOT leak into or alter tutor marketplace status, and tutor teaching commitments MUST NOT be modified from Learner Mode.
- **Approval Gate**: Unverified and suspended tutor applicants MUST remain isolated from the public marketplace and tutor-only capabilities until explicit administrative approval.

*Rationale: Dual-role switching accommodates users who both teach and seek tutoring without managing multiple accounts, while strict role separation prevents privilege escalation and marketplace contamination.*

### III. Credential, PII & System Secrets Protection (NON-NEGOTIABLE)
The protection of sensitive identity documents, private evidence, personal contact information, and infrastructure secrets is mandatory:
- **Private Storage Isolation**: Uploaded verification documents and private dispute/payout evidence MUST be stored in private, access-restricted object storage buckets (`public = false`) accessible ONLY by authorized parties and System Administrators via short-lived server-generated presigned URLs.
- **Contact Privacy & Revocation**: Private learner contact details (phone numbers, full home addresses, direct contact channels) MUST remain obscured and withheld from tutors until the applicable payment/deposit conditions in [`vision_document.md`](../../../docs/requirements/vision_document.md) are fulfilled, and contact access MUST be revoked when an engagement transitions to `cancelled`.
- **Zero Secrets in Version Control**: API keys, service-role keys, OAuth secrets, SMTP/email credentials, `.env` / `.env.*` / `*.env` files, and sensitive tokens MUST NEVER be committed to the Git repository. Local development MUST rely on `.env.example` templates.
- **Verified Authentication & Notifications**: Account registration, verification, password recovery, and high-stakes transactional notifications MUST use verified email/OAuth workflows as specified in [`vision_document.md`](../../../docs/requirements/vision_document.md).

*Rationale: Unverified sharing of contact details exposes learners to unvetted third parties, while leaked credentials or dispute files compromise user privacy and system integrity.*

### IV. Financial Consistency, Escrow Transparency & Class Insurance
All financial workflows MUST adhere to deterministic, auditable accounting rules:
- **Policy Fidelity**: Fee structures, commission plans, tuition calculation formulas, trial policy, and class insurance/refund formulas MUST strictly implement the authoritative definitions in [`vision_document.md`](../../../docs/requirements/vision_document.md).
- **Ledger Invariance**: All payment submissions, fee statuses, and refund calculations MUST be recorded in an immutable audit ledger linked to verified payment transaction references.
- **Refund & Deposit Disbursements**:
  1. **30-Day Class Insurance & Dispute/Exception Refunds**: MUST require administrative verification against recorded attendance and cancellation evidence before disbursement.
  2. **Routine Deposit / Guarantee Refunds**: MUST follow the payment-verification and payout-evidence procedures defined in [`vision_document.md`](../../../docs/requirements/vision_document.md) without requiring cancellation-dispute arbitration.

*Rationale: Deterministic accounting and clearly separated refund workflows eliminate manual discrepancies, preserve auditability, and establish platform trust.*

### V. Deterministic Class Assignment & Schedule Reporting Consistency
Class assignment, applicant queue resolution, and schedule reporting operations between learners and tutors MUST maintain absolute concurrency safety:
- **Contention Resolution**: Concurrent tutor applications for the same class listing MUST be queued deterministically without double-assignment race conditions; reserve applicants MUST remain queued and MUST only be closed and notified automatically once verified full fee settlement records official assignment (`Assigned`) per [`vision_document.md`](../../../docs/requirements/vision_document.md).
- **Deterministic State Transitions**: Class request, application, engagement, schedule-reporting, and cancellation states MUST follow deterministic, server-enforced state transitions aligned with [`vision_document.md`](../../../docs/requirements/vision_document.md) and [`use_case_model.md`](../../../docs/analysis-and-design/use_case_model.md).
- **Schedule Record & Notification Synchronization**: Official class assignments, tutor-reported schedules, and cancellations MUST synchronize authoritative schedule records and read-only teaching schedule views and dispatch required notifications to all affected parties.

*Rationale: Deterministic `Assigned`-gated queue resolution and synchronized schedule reporting prevent double-assignment defects and preserve reliable attendance records for dispute and insurance arbitration.*

### VI. Bounded AI Assistance & Advisory Output Validation
Artificial Intelligence features are strictly bounded to productivity augmentation and MUST operate within verified safety rails:
- **Scope Restriction**: AI integration is limited strictly to the approved AI features defined in [`vision_document.md`](../../../docs/requirements/vision_document.md) and [`use_case_model.md`](../../../docs/analysis-and-design/use_case_model.md), invoked exclusively through the backend API.
- **No Direct Mutation / Execution**: AI outputs MUST NOT directly mutate database records, execute raw SQL statements, or trigger financial transactions. Structured outputs generated by AI MUST be validated against strict backend schemas before querying data.
- **Human Review & Override**: AI outputs are strictly advisory. Users MUST be able to inspect AI outputs, manually override search filters/inputs, or explicitly choose whether to download/apply generated assets; AI MUST NEVER automatically publish profile mutations or create class commitments.
- **Graceful Degradation & Liability**: In the event of AI API downtime, rate limits, or timeouts, the application MUST degrade gracefully to standard manual filters/forms without crashing. Financial and assignment commitments are governed strictly by database state, never by conversational AI text.

*Rationale: Prevents prompt injection attacks, schema corruption, and legal/financial liability stemming from non-deterministic LLM behavior.*

### VII. Test-Driven Verification, Peer Review & Definition of Done (DoD)
All deliverables across software artifacts, documentation, and source code MUST satisfy rigorous quality gates:
- **Automated Verification**: Backend endpoints and frontend components MUST be accompanied by unit, integration, or contract tests validating acceptance criteria before deployment.
- **Pull Request & Peer Review Guidelines**: Direct commits to the `main` branch are strictly prohibited. All work MUST be developed on dedicated branches (e.g., `feat/*`, `fix/*`, `docs/*`, `test/*`, `refactor/*`, `chore/*`).
  - **Mandatory Review (Blocking Quality Gate)**: All production code, feature implementations, and shared team governance documents (including this Constitution, architectural specifications, and database migrations) MUST receive at least 1 approving peer review before merging into `main`. No member may unilaterally alter shared governance rules or bypass review checks.
  - **Exempt from Blocking Review**: Truly personal documentation (individual study notes or non-shared scratch files) and non-breaking local tooling adjustments are exempt from blocking peer reviews after author self-verification.
- **Attribution Metadata**: Every official specification, report, and architecture document MUST include `Author | Reviewer | Editor` attribution metadata in compliance with course submission standards.
- **Definition of Done (DoD)**: A task is considered "Done" ONLY when:
  1. Code or documentation conforms to repository layout and English Markdown standards.
  2. Peer review is completed with recorded metadata or PR approval (where required).
  3. Changes are merged into `main` without merge conflicts.
  4. Local build and rendering are verified (Markdown exports cleanly to PDF without broken assets or styling errors).
  5. The corresponding task item in the team's tracking board is updated in accordance with [`project_plan.md`](../../../docs/management/project_plan.md).

*Rationale: Enforces team accountability and traceability while maintaining practical development agility and preventing blockers.*

---

## Platform Security, Data Protection & Secrets Management

1. **Session & Authentication Security**:
   - All client sessions MUST be authenticated using secure, short-lived tokens with refresh rotation managed by the platform's authentication service.
2. **Database & Storage Access Control**:
   - Row-Level Security (RLS) MUST be enabled on all relational tables so users only access data authorized for their active role.
   - Sensitive verification documents and private dispute/payout evidence (`public = false`) MUST be served only via short-lived server-generated presigned URLs.
3. **Environment Hygiene**:
   - Production, staging, and local credentials MUST be separated.
   - `.gitignore` MUST actively exclude `.env`, `.env.*`, `*.env`, `node_modules/`, `.venv/`, `venv/`, build artifacts, and local debug logs (`*.log`).

---

## AI Governance, Data Hygiene & Safety Boundaries

1. **Provider & Model Governance**:
   - Only team-approved AI providers and models accessed via **secure server-side APIs or SDKs** (as governed by [`vision_document.md`](../../../docs/requirements/vision_document.md) and the repository's architecture documentation) may be used in production or staging. No unverified third-party models may be introduced without team consensus and security review.
2. **Prompt Data Hygiene**:
   - System prompts MUST restrict responses to TutorBridge domain knowledge and verified platform policies.
   - Prompts MUST NEVER expose user credentials, raw private contact information, or internal database schemas to the LLM.

---

## Development Workflow & Process Alignment

1. **Branching & Git Protocol**:
   - `main`: Production-ready, stable codebase. Direct commits prohibited.
   - Working branches (e.g., `feat/*`, `fix/*`, `docs/*`, `test/*`, `refactor/*`, `chore/*`): Short-lived branches created from latest `main`.
   - Every developer MUST sync with `origin/main` before starting new work.
2. **Sprint Cadence, Ceremonies & Task Tracking**:
   - Sprint schedules, milestones (PA1–PA5), Scrum ceremonies, and task-tracking board procedures are governed exclusively by [`project_plan.md`](../../../docs/management/project_plan.md) and [`team-contract.md`](../../../docs/management/team-contract.md).
3. **Document Versioning & PDF Compliance**:
   - All official submission documents MUST be maintained in English Markdown format with consistent heading structures, tables, and Mermaid diagrams, and verified for clean PDF export prior to submission.

---

## Governance

1. **Constitution Authority**:
   - This Constitution represents the supreme architectural and procedural authority for project TutorBridge. It supersedes informal team conventions, undocumented verbal decisions, and agent implementation defaults.
   - All Spec Kit plans (`plan.md`), task decompositions (`tasks.md`), and feature specifications (`spec.md`) MUST verify compliance with these principles at every quality gate.
2. **Amendment Procedure**:
   - Amendments to this Constitution MUST be formally proposed as Pull Requests modifying this document.
   - An amendment requires discussion during a team Scrum session and approval by a **majority vote** (minimum 3 of 4 team members). In the event of a tie, the **Team Leader / Project Manager** (per [`team-contract.md`](../../../docs/management/team-contract.md)) holds the deciding vote after consulting technical feasibility.
   - Every approved amendment MUST increment the `CONSTITUTION_VERSION`, update `LAST_AMENDED_DATE`, and document the changes in the Sync Impact Report.
3. **Versioning Policy**:
   - **MAJOR (x.0.0)**: Incompatible architectural shifts, role restructuring, or major governance overhauls.
   - **MINOR (1.x.0)**: Addition of new principles, structural refactoring, or significant policy updates.
   - **PATCH (1.0.x)**: Textual refinements, typographical corrections, or non-semantic formatting updates.
4. **Compliance & Review Schedule**:
   - Compliance reviews MUST be conducted during the Sprint Review of each PA milestone.
   - Complexity or architectural deviations introduced in features MUST be formally justified in the feature's `plan.md` Constitution Check section.

**Version**: 1.1.0 | **Ratified**: 2026-11-06 | **Last Amended**: 2026-12-03
