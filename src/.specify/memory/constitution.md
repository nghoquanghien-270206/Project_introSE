<!--
Sync Impact Report:
- Version change: None (Scaffold) -> 1.0.0
- List of modified principles:
  * Replaced all generic template placeholders with TutorBridge project governance principles.
  * Principle I: Decoupled Multi-Tier Architecture & Separation of Concerns (NON-NEGOTIABLE)
  * Principle II: Role-Based Access Control & Dual-Role Context Isolation
  * Principle III: Credential, PII & System Secrets Protection (NON-NEGOTIABLE)
  * Principle IV: Financial Consistency, Escrow Transparency & 30-Day Class Insurance
  * Principle V: Deterministic Booking & Schedule Consistency
  * Principle VI: Bounded AI Assistance & Advisory Output Validation
  * Principle VII: Test-Driven Verification, Peer Review & Definition of Done (DoD)
- Added sections:
  * Platform Security, Data Protection & Secrets Management
  * Financial Policies, Commission Models & 30-Day Insurance (Standardized 1 trial lesson)
  * AI Governance, Safety & Liability Boundaries
  * Development Workflow, Quality Gates & Definition of Done (Mandatory peer review for feature code and shared governance documents; review exemption limited strictly to personal/minor docs)
  * Governance
- Removed sections: Placeholder comments, scaffold examples, and pending clarification notices.
- Follow-up TODOs: None. Officially ratified by team consensus on 2026-11-06.
-->

# TutorBridge Constitution

## Core Principles

### I. Decoupled Multi-Tier Architecture & Separation of Concerns (NON-NEGOTIABLE)
The system MUST maintain strict physical and logical boundaries between tiers as defined in project documentation:
- **Frontend Tier**: Next.js 15, React, Tailwind CSS, and shadcn/ui. Responsible strictly for presentation, client-side routing, accessibility, and local UI state. The frontend MUST NOT execute direct database operations or possess administrative service keys.
- **Backend Tier**: Python FastAPI service exposing RESTful APIs. Responsible for business logic validation, orchestration, authentication verification, Email OTP/notification delivery, VietQR payment webhooks/checks, and AI service integration.
- **Data & Storage Tier**: Supabase providing PostgreSQL for relational data, Supabase Auth for identity tokens, and Supabase Object Storage for encrypted assets. Relational integrity and Row-Level Security (RLS) MUST be enforced at the database level.
- **AI Service Tier**: Google Gemini Pro API accessed strictly via FastAPI backend endpoints. AI models MUST NEVER be invoked directly from client applications.

*Rationale: Strict architectural decoupling guarantees independent scaling, simplifies automated unit/contract testing, prevents client-side secret exposure, and ensures clean boundaries across development sprints.*

### II. Role-Based Access Control & Dual-Role Context Isolation
The system MUST support exactly three verified actor roles with distinct authorization boundaries:
- **Learners**: May search verified tutor profiles, post tuition requests to the class marketplace along with their weekly available time slots (requiring a minimum of 2 free days and specific hours), confirm trial lesson dates selected by tutors, exchange messages with matched tutors, and submit ratings/reviews post-lesson.
- **Tutors**: May submit academic credentials, format bios with the AI CV assistant, browse tuition listings, view learner weekly availability to select a slot and schedule a single trial lesson, select commission plans (30% prepaid or 35% postpaid), and submit cancellation/refund tickets.
- **System Administrators**: Possess sole authority to verify student IDs/transcripts, approve or reject tutor applications with feedback, monitor VietQR transactions, and arbitrate dispute/insurance claims.

**Dual-Role Capability**: Verified tutors MUST be able to switch between `Learner Mode` and `Tutor Mode` within a single authenticated account. The active context MUST be strictly isolated: actions executed in Learner Mode MUST NOT leak into or alter tutor marketplace status, and tutor teaching commitments MUST NOT be modified from Learner Mode. Unverified tutor applicants MUST remain isolated from the public marketplace until explicit administrative approval.

*Rationale: Dual-role switching accommodates university students who both teach and seek tutoring without managing multiple accounts, while strict role separation prevents privilege escalation and marketplace contamination.*

### III. Credential, PII & System Secrets Protection (NON-NEGOTIABLE)
The protection of sensitive identity documents, personal contact information, and infrastructure secrets is mandatory:
- **Credential Isolation**: Uploaded verification photos (student cards, academic transcripts, degree certificates, citizen IDs) MUST be stored in private, access-restricted Supabase Object Storage buckets accessible ONLY by the submitting tutor and authorized System Administrators.
- **Contact Privacy**: Learner phone numbers, full home addresses, and private contact channels MUST remain obscured and withheld from tutors until the commission plan conditions are fulfilled (prepaid fee verified via VietQR or postpaid trial agreement confirmed).
- **Zero Secrets in Version Control**: API keys (Gemini Pro, Supabase Service Role, OAuth secrets, SMTP/Email API credentials), environment variables (`.env`, `*.env`), and sensitive tokens MUST NEVER be committed to the Git repository. Local development MUST rely on `.env.example` templates.
- **Verified Email Authentication & Notifications**: User registration, account verification, and password recovery (forgot password) MUST be secured via Google OAuth or automated Email OTP verification (eliminating costly third-party SMS gateway fees for this academic project). The system MUST also dispatch automated email notifications for fee/tuition payment confirmations, class confirmations, dispute resolution feedback, and pending tutor application updates.

*Rationale: Unverified sharing of contact details exposes learners to unvetted third parties, while leaked credentials compromise tutor privacy and system integrity.*

### IV. Financial Consistency, Escrow Transparency & 30-Day Class Insurance
The system's financial transactions MUST adhere to deterministic, auditable accounting rules:
- **Learner Access**: Searching, matching, and booking on TutorBridge is completely free of charge for learners.
- **Tutor Commission Plans**: Tutors pay a one-time brokerage fee settled via VietQR under two non-negotiable options:
  1. **Prepaid Option (30%)**: Tutor pays 30% of the first month's tuition prior to receiving the learner's direct contact details.
  2. **Postpaid Option (35%)**: Tutor pays 35% of the first month's tuition after successfully completing the single (1) trial lesson with the learner.
- **Tuition Calculation Formula**:
  `First Month Tuition = Fee per Session * Sessions per Week * 4`
- **30-Day Class Insurance Policy**: If a learner cancels a class within the first 30 calendar days due to objective reasons:
  - The platform retains commission ONLY on actual taught sessions:
    `Refund Amount = Fee Paid - (Commission Rate * Sessions Taught * Fee per Session)`
  - If cancellation occurs prior to the first session, a 100% full refund of the fee paid MUST be issued.
- **Ledger Invariance**: All payment submissions, fee statuses, and refund calculations MUST be recorded in an immutable audit ledger linked to verified VietQR transaction references.

*Rationale: Tutors incur financial risk when paying brokerage fees; deterministic 30-day insurance and formulaic refunds eliminate center-side exploitation and establish platform trust.*

### V. Deterministic Booking & Schedule Consistency
Scheduling and class application operations between learners and tutors MUST maintain absolute concurrency safety:
- **Learner Availability & Trial Scheduling**: When creating a class request or booking a trial, learners/parents MUST input their weekly free time slots (requiring at least 2 available days and specific hours). These slots are displayed on the tutor interface so the tutor can select a compatible slot and schedule the trial lesson date, after which the platform notifies the learner/parent to confirm the trial schedule.
- **Pending Tutor Queue & Contention Resolution**: Multiple tutors applying for the same class listing MUST be placed in a `Pending` state until one tutor successfully confirms and secures the class. Once a tutor successfully takes the class, the system MUST automatically resolve the queue and dispatch an email notification ("A tutor has already been assigned to this class") to all remaining pending applicants.
- **Status Progression**: Booking and trial states MUST follow deterministic state transitions: `Availability Posted -> Tutor Slot Selected -> Learner Confirmed (or Rejected) -> Completed (or Rescheduled / Cancelled)`.
- **Shared Calendar Synchronization**: Any modification, rescheduling, or cancellation MUST update the shared calendar view synchronously and dispatch email/in-app notifications to both parties.

*Rationale: Learner-driven availability with tutor slot selection and a deterministic pending applicant queue prevent double-booking disasters, eliminate race conditions among applying tutors, and maintain reliable scheduling records for insurance claim arbitration.*

### VI. Bounded AI Assistance & Advisory Output Validation
Artificial Intelligence features are strictly bounded to productivity augmentation and MUST operate within verified safety rails:
- **Scope Restriction**: AI integration is limited to two confirmed features powered by Google Gemini Pro API via the FastAPI backend:
  1. **AI Smart Consultant**: Natural language conversational assistant that extracts query parameters (subject, grade, district, budget, schedule) into structured JSON to query the PostgreSQL database, and answers standard platform policy questions.
  2. **AI CV Assistant**: Profile drafting assistant that converts rough tutor notes (major, entrance exam scores, subjects, teaching style) into structured, readable tutor biographies.
- **No Direct Mutation / Execution**: AI outputs MUST NOT directly mutate database records, execute raw SQL statements, or trigger financial transactions. Structured JSON generated by AI MUST be validated against strict backend schemas before querying data.
- **Human Review Required**: AI-generated biographies and search interpretations are strictly advisory. Tutors MUST review and explicitly approve AI-drafted profiles before publication. Learners retain manual filtering controls to override AI search criteria.
- **Liability Disclaimer**: TutorBridge disclaims liability for AI hallucinations, inaccurate policy summaries, or misleading profile drafts. Financial and booking commitments are governed strictly by database state, not conversational AI text.

*Rationale: Prevents prompt injection attacks, schema corruption, and legal/financial liability stemming from non-deterministic LLM behavior.*

### VII. Test-Driven Verification, Peer Review & Definition of Done (DoD)
All deliverables across software artifacts, documentation, and source code MUST satisfy rigorous quality gates:
- **Automated Verification**: Backend endpoints and frontend components MUST be accompanied by unit, integration, and contract tests validating acceptance criteria before deployment.
- **Pull Request & Peer Review Guidelines**: Direct commits to the `main` branch are strictly prohibited. All work MUST be developed on dedicated branches (e.g., `feat/*`, `docs/*`, `chore/*`). 
  * **Mandatory Review (Blocking Quality Gate)**: All production code, feature implementations, and shared team governance documents (including `constitution.md`, team contracts, coding conventions, architectural specifications, and database schema definitions) MUST receive at least 1 approving peer review comment before merging into `main`. No member may unilaterally alter shared governance rules or bypass review checks.
  * **Exempt from Blocking Review**: Truly personal documentation (individual study summaries, temporary draft notes, or non-shared scratch files) and non-breaking local tooling adjustments are exempt from mandatory blocking peer reviews and may be merged directly by the author after self-verification.
- **Attribution Metadata**: Every official specification, report, and architecture document MUST include `Author | Reviewer | Editor` attribution metadata in compliance with course submission standards.
- **Definition of Done (DoD)**: A task is considered "Done" ONLY when:
  1. Code or documentation conforms to repository layout and English Markdown standards.
  2. Peer review is completed with recorded metadata or PR approval (where required).
  3. Changes are merged into `main` without merge conflicts.
  4. Local build and rendering are verified (Markdown exports cleanly to PDF without broken assets or styling errors).
  5. The corresponding Notion task card has a single assignee and verified timestamps (Creation Date, Assignment Date, Completion Date).

*Rationale: Enforces team contract accountability and traceability while maintaining practical development agility and preventing team blockers.*

---

## Platform Security, Data Protection & Secrets Management

1. **Authentication & Notification Policies**:
   - All client sessions MUST be authenticated via Supabase Auth using secure JWTs with limited lifetimes and refresh rotation.
   - Email OTP verification and automated email notifications MUST be utilized for account activation, forgotten password recovery, high-stakes actions (tutor profile publishing, payment receipts, class confirmations, dispute responses), and pending tutor queue updates to ensure zero operational SMS gateway costs.

2. **Storage and Access Control**:
   - Supabase Row-Level Security (RLS) MUST be enabled on all database tables. Policies MUST ensure learners only view public tutor fields and tutors only view their assigned classes.
   - Sensitive identification files MUST be marked private (`public = false`) in Supabase Storage, accessed solely through short-lived presigned URLs generated by the FastAPI backend for authenticated administrators.

3. **Environment Security**:
   - Production and local credentials MUST be separated.
   - The `.gitignore` file MUST actively track and exclude `.env`, `*.env`, `node_modules/`, `build/`, `dist/`, and local debug logs (`*.log`).

---

## Financial Policies, Commission Models & 30-Day Insurance

1. **Fee Structures**:
   - The platform charges ZERO commission to learners.
   - Tutors pay 30% under the Prepaid Plan or 35% under the Postpaid Plan. No hidden brokerage surcharges or recurring subscription fees are permitted.

2. **30-Day Insurance Claim Arbitration**:
   - To trigger the 30-Day Class Insurance refund, a tutor or learner MUST submit a support ticket via the Dispute Support Center.
   - System Administrators verify attendance records and objective cancellation reasons (e.g., learner schedule conflict, relocation, medical reasons).
   - Once verified, the backend calculates the refund amount using the mandatory formula:
     `Refund Amount = Fee Paid - (Commission Rate * Sessions Taught * Fee per Session)`
   - Refund disbursement MUST be processed to the tutor's registered bank account via VietQR refund transfer within administrative review guidelines.

3. **Standardized Trial Lesson Policy**:
   - TutorBridge strictly enforces exactly one (1) initial trial lesson per match.
   - Under the Postpaid Option (35%), the commission fee is due immediately upon the completion of this single trial lesson if both learner and tutor agree to proceed with regular classes.

---

## AI Governance, Safety & Liability Boundaries

1. **Model & Provider Constraints**:
   - In accordance with team setup and verified developer tooling, the platform utilizes Google Gemini Pro API accessed via secure server-side SDKs.
   - No experimental or unverified third-party AI models may be introduced into production without formal team consensus and API security evaluation.

2. **Prompt Engineering & Data Hygiene**:
   - Prompts for the AI Smart Consultant MUST include explicit system instructions restricting responses to TutorBridge domain knowledge, subjects, districts, and verified policies.
   - Prompts MUST NEVER expose user credentials, raw telephone numbers, or internal database table schemas to the LLM.

3. **Fallback & Degradation**:
   - In the event of AI API downtime, rate limits, or network timeouts, the application MUST degrade gracefully.
   - The UI MUST seamlessly present traditional multi-criteria dropdown filters to learners and standard biographical form fields to tutors without application crashes.

---

## Development Workflow, Quality Gates & Definition of Done

1. **Branching & Git Protocol**:
   - `main`: Production-ready, stable codebase. Direct commits prohibited.
   - `feat/*`: Feature development branches created from latest `main`.
   - `docs/*`: Documentation and report branches.
   - `fix/*`: Bug fix and defect remediation branches.
   - Every developer MUST run `git pull origin main` prior to commencing daily work. Feature branches and shared team governance documents MUST receive at least 1 peer review comment and approval prior to merging into `main`. Only personal documentation and non-breaking local tooling setup branches are exempt.

2. **Scrum Cadence & Ceremonies**:
   - The project operates in 2–3 week Sprints aligned with course Project Assignments (PA1 to PA5).
   - **Sprint Planning**: Held during the first 4-hour in-person session of each sprint to decompose deliverables on Notion.
   - **Scrum Stand-ups**: 15-minute syncs conducted twice per week during team co-working sessions.
   - **Sprint Review & Retrospective**: Conducted at sprint close to verify grading criteria compliance and plan SDLC adjustments.

3. **Document Versioning & PDF Compliance**:
   - All official submission documents MUST be maintained in Markdown format with consistent heading structures, table formatting, and Mermaid diagrams.
   - Final deliverables MUST be exported to PDF and verified for pagination, asset integrity, and text legibility prior to submission.

---

## Governance

1. **Constitution Authority**:
   - This Constitution represents the supreme architectural and procedural authority for project TutorBridge. It supersedes informal team conventions, undocumented verbal decisions, and agent implementation defaults.
   - All Spec Kit plans (`plan.md`), task decompositions (`tasks.md`), and feature specifications (`spec.md`) MUST verify compliance with these principles at every quality gate.

2. **Amendment Procedure**:
   - Amendments to this Constitution MUST be formally proposed as Pull Requests modifying this document.
   - An amendment requires discussion during a team Scrum session and approval by a **majority vote** (minimum 3 of 4 team members). In the event of a tie, PM Nguyễn Thúy Hiền holds the deciding vote after consulting technical feasibility.
   - Every approved amendment MUST increment the `CONSTITUTION_VERSION`, provide an updated `LAST_AMENDED_DATE`, and document rationales in the Sync Impact Report.

3. **Versioning Policy**:
   - **MAJOR (x.0.0)**: Incompatible architectural shifts, role restructuring, or major governance overhauls.
   - **MINOR (1.x.0)**: Addition of new principles, significant expansion of policies, or integration of new system modules.
   - **PATCH (1.0.x)**: Textual refinements, typographical corrections, phrasing clarifications, or non-semantic formatting updates.

4. **Compliance & Review Schedule**:
   - Compliance reviews MUST be conducted during the Sprint Review of each PA milestone.
   - Complexity or architectural deviations introduced in features MUST be formally justified in the feature's `plan.md` Constitution Check section.

**Version**: 1.0.0 | **Ratified**: 2026-11-06 | **Last Amended**: 2026-11-07
