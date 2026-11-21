=========== 21/11, Sprint 3 — Week 2 ===============
## Team members presents:
- Nguyễn Trần Trọng Nhân
- Nguyễn Hồ Quang Hiển
- Nguyễn Thúy Hiền
- Ức Nguyễn Anh Võ

## Team members absent:
None

## Status reports:
* Nguyễn Trần Trọng Nhân
    * Completed tasks:
        * Revised shared UI/UX guidelines based on peer feedback to standardize typography, navigation, components, and interaction states.
        * Completed Tutor Profile, Academic Verification & Schedule specifications and the associated HTML prototype (UC-07 to UC-11).
        * Clarified Track Verification Status, Manage Tutor Teaching Profile, View Calendar, and module ownership boundaries.

    * To-do Tasks:
        * Database: Coordinate Tutor tables, relationships, private storage, and RLS drafts with Quang Hiển under DB-02; avoid conflicting standalone migrations.
        * Backend: Implement Tutor Profile, Academic Verification & Schedule APIs and connect them to the shared authentication contract using Spec Kit.
        * Frontend: Implement Tutor Profile, Academic Verification & Schedule screens (UC-07 to UC-11) following the approved specifications and shared UI/UX guidelines using Spec Kit.
        * Final testing: Verify database access, API integration, frontend consistency, and end-to-end feature flows.
        * PA4 ARCH-02: Draw C4 Level 2 Container and Level 3 Component diagrams in Mermaid (29/11/2026).
        * PA4 AI-02: Implement Generate AI Profile Bio / CV (UC-25) to convert tutor notes into structured profiles through backend endpoints with schema validation and guardrails (02/12/2026).
        * PA4 reviews: Review the Deployment diagram (ARCH-03, 29/11/2026) and Tuition Request, Search/Filter & Class Board implementation (DEV-02, 02/12/2026); test the Consult AI Smart Search Assistant frontend interface.

    * Issues/Obstacles:
        * Repeated changes to verification, profile-update, and schedule requirements required several specification revisions.
        * Git conflicts complicated transferring work between branches; database integration and frontend synchronization remain pending.

* Nguyễn Hồ Quang Hiển
    * Completed tasks:
        * Completed Authentication & Dual-Role Switching Spec Kit documents, use-case specifications, and the HTML prototype.
        * Completed the Authentication database and backend, including account profiles, access controls, and authentication APIs.
        * Completed Authentication frontend implementation, including Register Account with Email OTP, Sign In, Manage Account Details & Avatar, Toggle Dual-Role Mode, and session handling.

    * To-do Tasks:
        * Maintain the shared authentication and account contracts for integration with the remaining modules.
        * Support database/API integration and frontend synchronization across the team.
        * Run regression and integration checks after merging other modules.
        * Prepare the demo, AI usage records, and submission package with the team.
        * PA4 DB-02: Lead full non-Auth Supabase schema initialization, including tables, relationships, and RLS; review drafts with Trọng Nhân and Anh Võ (28/11/2026).
        * PA4 ARCH-03: Draw the Cloudflare/Supabase Deployment diagram (29/11/2026); review ARCH-01, SPEC-02, and SPEC-03.
        * PA4 AI-01: Implement Consult AI Smart Search Assistant (UC-24) prompts, tutoring-domain guardrails, and tests (01/12/2026); review AI-02 and DEV-03.
        * PA4 EXT-01: Implement transaction confirmations, class-confirmation alerts, and tutor-selection/class-assignment email notifications (02/12/2026).
        * PA4 OPS-01: Connect Cloudflare Pages with Supabase and prepare staging (03/12/2026).
        * PA4 PKG-02: Collect AI logs, export PDFs, verify Build 2, and package PA4-Group10.zip (05/12/2026); review MGT-02.

    * Issues/Obstacles:
        * Keeping authentication, database access, and frontend session behavior consistent across independently developed modules.
        * Resolving merge conflicts and adapting shared integration points as feature requirements changed.

* Nguyễn Thúy Hiền
    * Completed tasks:
        * Completed specifications for Report Schedule & Confirm Class Assignment, Settle Brokerage Fee via VietQR, Claim 30-Day Insurance Refund, Submit Dispute / Support Ticket, and Arbitrate Dispute & Approve Refund.
        * Revised scheduling and financial rules following team discussions and peer feedback.
        * Clarified handoff boundaries with View Calendar (UC-11) and Manage Applications Queue & Reserve Pool (UC-16).
        * Update the Revised Project Plan and consolidate weekly reports, Notion evidence, and submission materials.
        * Final testing: Verify cross-module schedule-reporting and class-confirmation flows, permissions, payment states, and insurance cases.
    * To-do Tasks:
        * Database: Align class-confirmation, fee-settlement, insurance, and dispute relationships, constraints, and RLS with DB-02 before integrating the module.
        * Backend: Implement schedule-reporting, class-confirmation, payment-status, insurance, and dispute APIs using Spec Kit.
        * Frontend: Implement the approved Report Schedule & Confirm Class Assignment, Settle Brokerage Fee via VietQR, Claim 30-Day Insurance Refund, and dispute-support screens using Spec Kit and shared UI components.
        * PA4 SPEC-03 / DEV-03: Generate Spec Kit artifacts for Report Schedule & Confirm Class Assignment (UC-17), Settle Brokerage Fee via VietQR (UC-18), and Claim 30-Day Insurance Refund (UC-19) (29/11/2026) and complete end-to-end implementation (02/12/2026).
        * PA4 DEMO-03: Record and publish the narrated Functional Group 3 demo (04/12/2026).
        * PA4 MGT-02: Initialize Sprint 4 Notion tasks and consolidate standups, weekly reports, and task screenshots (05/12/2026).
        * PA4 reviews: Review revised use cases and Changes.md (REV-03), email/notification services (EXT-01), and the submission package (PKG-02).

    * Issues/Obstacles:
        * Repeated class-confirmation and fee-policy changes required specification updates and coordination with other members.
        * Shared database dependencies, frontend alignment, and merge conflicts complicate the upcoming implementation and integration.

* Ức Nguyễn Anh Võ
    * Completed tasks:
        * Completed Tuition Request, Search/Filter & Class Board specifications (UC-12 to UC-16), including request posting, fixed/flexible scheduling preferences, tutor search/filtering, and application queues.
        * Refined use-case relationships and handoff descriptions through team review.

    * To-do Tasks:
        * Database: Align tuition-request, availability, application, and seed-data requirements with DB-02; review consolidated migrations and RLS (28/11/2026).
        * Backend: Implement tutor search/filter, tuition-request, class-application, and application-queue APIs using Spec Kit.
        * Frontend: Implement the approved Tuition Request, Search/Filter & Class Board screens (UC-12 to UC-16) using Spec Kit.
        * Final testing: Verify request creation, filtering, application queues, permissions, and class-confirmation/fee-settlement integration.
        * Align the Vision Document and System Use-Case Model with the latest agreed feature rules.
        * PA4 REV-03 / ARCH-01: Revise use cases with Changes.md (27/11/2026), then explain the tech stack and draw the C4 Level 1 System Context diagram (28/11/2026).
        * PA4 SPEC-02 / DEV-02: Generate Spec Kit artifacts for Tuition Request, Search/Filter & Class Board (UC-12 to UC-16) (29/11/2026) and complete end-to-end implementation (02/12/2026).
        * PA4 DEMO-02: Record and publish the narrated Functional Group 2 demo (04/12/2026).
        * PA4 reviews: Review C4 Container/Component diagrams (ARCH-02), chatbot prompts/tests (AI-01), and cloud deployment setup (OPS-01).

    * Issues/Obstacles:
        * Aligning database relationships and application states with Report Schedule & Confirm Class Assignment and Settle Brokerage Fee via VietQR while feature rules changed repeatedly.
        * Merge conflicts and shared frontend conventions require coordination before implementation and integration.

## Actions
- All members: Confirm API/data contracts and module boundaries; resolve Git conflicts without overwriting teammates' work.
- Quang Hiển: Lead DB-02 and apply approved migrations on Supabase dev before DEV-02/DEV-03 database integration.
- All members: Update Sprint 4 Notion tasks and AI logs, review both demo videos, and target Build 2 code freeze on 04/12/2026.
- Trọng Nhân: Keep Tutor implementation scoped to the assigned module; draft C4 Container/Component diagrams, prepare Generate AI Profile Bio / CV, and test the Consult AI Smart Search Assistant frontend interface.
- Quang Hiển: Support integration of the completed Authentication module with the other three modules.
- Anh Võ and Thúy Hiền: Align request/application relationships and class-confirmation/fee-settlement handoffs with DB-02 before module integration; prepare Functional Groups 2 and 3 respectively.
- Each feature owner: Track Database, Backend, Frontend, and final testing as separate tasks; record actual test results after implementation.

## Summary of the week
Sprint 3 completed the core PA3 deliverables, shared UI/UX system, initial multi-feature scaffolding, and Build 1 stabilization. Authentication is the only module with completed database implementation. Non-Auth database work rolls over to Sprint 4 under DB-02 to prevent schema conflicts. Next priorities are architecture diagrams, database consolidation, two functional groups via Spec Kit, AI features, email notifications, staging, demos, and reporting. Database integration, frontend alignment, merge conflicts, and changing requirements remain the main obstacles.

=========== 14/11, Sprint 3 ===============
## Team members present:
- Nguyễn Trần Trọng Nhân
- Nguyễn Thúy Hiền
- Nguyễn Hồ Quang Hiển
- Ức Nguyễn Anh Võ

## Team members absent:
None

## Status reports:
* Nguyễn Trần Trọng Nhân
    * Completed tasks:
        * Attended the Sprint 3 Planning meeting (Nov 9).
        * Requested restructuring of the `main` branch and cleaned up messy folders left from Sprint 2.
        * Set up shared UI/UX guidelines by creating `shared-ui-ux-guidelines.md` to keep the team's interfaces consistent.

    * To-do Tasks:
        * Fix `shared-ui-ux-guidelines.md` based on peer review feedback.
        * Specifications & Prototype: Write Submit Tutor Application & Credentials, Track Verification Status, Review & Audit Tutor Credentials, Manage Tutor Teaching Profile, and View Calendar (UC-07 to UC-11); build an interactive HTML prototype following the shared UI/UX guidelines.
        * Implement the Tutor Profile, Academic Verification & Schedule module across Database, Backend, and Frontend.
        * Verify feature flows and UI consistency across screens.
        * Perform integration and end-to-end testing after implementation.
        * Summarize completed tasks and write Weekly Report 2.

    * Issues/Obstacles:
        * Feature specifications and cross-module business rules still need to be agreed upon before full implementation.

* Nguyễn Hồ Quang Hiển
    * Completed tasks:
        * Joined the Sprint 3 Planning meeting (Nov 9): worked with the team to break down PA3 tasks on Notion and assign work to all 4 members.
        * Discussed and agreed on restructuring the `main` branch: cleaned up messy folders left from Sprint 2 and organized root directories (`/src`, `/docs`, `/Submission`).
        * Received PA2 feedback from the teacher (full score 10/10) and asked for advice to prepare for PA3.
        * Set up the shared development environment: created `/src` folders (`backend/`, `frontend/`, `specs/`, `supabase/migrations/`), added `.env.example` templates, updated `.gitignore`, and wrote setup guidelines in `src/README.md`.

    * To-do Tasks:
        * Complete Spec Kit documents for Authentication & Dual-Role Switching: write `spec.md`, `plan.md`, and `tasks.md` (QH-01).
        * Finish Use Case specifications (`authentication_use_cases.md`) and create interactive HTML prototype screens (QH-02).
        * Set up Database and Backend (QH-03): write PostgreSQL migration for `public.profiles` with triggers and RLS, build FastAPI endpoints (`GET /api/auth/me`), pass 7/7 unit tests, and write the handover contract (`contracts/README.md`).
        * Build Next.js 15 Frontend UI (QH-04): develop Register Account with Email OTP, Sign In, and Reset Forgotten Password pages; the Toggle Dual-Role Mode header control; Manage Account Details & Avatar with cropping; and the Admin Portal (`/admin`).
        * Handle Session, Middleware, and E2E Testing (QH-05): configure Edge `middleware.ts` with Supabase SSR cookies, pass 8/8 E2E test cases, and write the test report (`docs/test/e2e_auth_session_report.md`).
        * Record the narrated demo video, collect AI usage logs, and package `PA3-Group10.zip` for submission.

    * Issues/Obstacles:
        * No major problems this week, as the team mainly focused on breaking down tasks and setting up the shared environment to get ready for coding in Week 2.

* Nguyễn Thúy Hiền
    * Completed tasks:
        * Led the Sprint 3 Planning meeting (Nov 9): coordinated PA3 task breakdown and assigned tasks to all members on the Notion board.
        * Started drafting specifications for Report Schedule & Confirm Class Assignment, Settle Brokerage Fee via VietQR, and Claim 30-Day Insurance Refund.
        * Peer-reviewed Anh Võ's Pull Request #19 (System Use-Case diagrams and Search specifications) and Trọng Nhân's `shared-ui-ux-guidelines.md`.

    * To-do Tasks:
        * Finalize specifications for Report Schedule & Confirm Class Assignment, Settle Brokerage Fee via VietQR, Claim 30-Day Insurance Refund, and dispute support, clarifying initial reporting, continuation/cancellation, and refund rules.
        * Implement class confirmation, fee settlement, insurance refunds, and dispute support across Database (migrations, constraints, RLS), Backend APIs, and Frontend screens.
        * Review Tutor Profile, Academic Verification & Schedule specifications to check cross-module consistency.
        * Update the Revised Project Plan (`Changes.md`) and consolidate Sprint 3 weekly reports and Notion evidence.

    * Issues/Obstacles:
        * Need to agree on the shared tuition-request database schema and application statuses across modules before implementing class confirmation, fee settlement, insurance refunds, and dispute support.
        * Local Supabase testing on Windows requires resolving Docker startup and virtual-memory configuration.

* Ức Nguyễn Anh Võ
    * Completed tasks:
        * Analyzed instructor feedback from PA2 to determine necessary revisions for the System Vision Document.
        * Drafted the initial updates for the Vision Document, refining the Product Positioning Statement and clarifying Learner vs. Tutor user journeys.
        * Compiled the preliminary 22 Use-Case Inventory list to establish the architectural baseline for Sprint 3.
        * Outlined the specification template and scope for Module 3 (Tuition Request, Search/Filter & Class Board).

    * In-progress / To-do Tasks:
        * Revise Vision Document (In Progress): Finalizing section revisions and aligning feature consistency with team members.
        * Consolidate Use-Case Inventory & Architectural Baseline (In Progress): Clarifying hand-off boundaries between Manage Applications Queue & Reserve Pool (UC-16), Report Schedule & Confirm Class Assignment (UC-17), and Settle Brokerage Fee via VietQR (UC-18).
        * Tuition Request, Search/Filter & Class Board Specifications (In Progress): Drafting detailed main flows for UC-12 to UC-16 and sketching wireframes for the 7-day availability grid.
        * Prepare for Week 2 Implementation: Scheduled to start database schema design (tuition_requests & availability_slots) and Frontend/Backend development in Week 2 according to sprint schedule.

    * Issues / Obstacles:
        * Spent extra time discussing with the team to agree on the schedule-reporting/class-confirmation flow and application reserve logic, but everything was resolved smoothly and documented clearly in the use case specifications.

## Actions
- All members: Finalize cross-module business rules (application status transitions, postpaid-trial reserve logic, and shared database foreign keys) early next week before merging backend and frontend code.
- Trọng Nhân: Apply review feedback to `shared-ui-ux-guidelines.md` and complete the Tutor Profile, Academic Verification & Schedule specifications and HTML prototype.
- Quang Hiển: Prioritize completing Auth Database/Backend (QH-03) and sharing `contracts/README.md` so other modules can integrate authentication cleanly.
- Anh Võ: Submit PR #22 (Tuition Requests & Availability migrations + seed data) early to unblock class confirmation, fee settlement, insurance refunds, and dispute support.
- Thúy Hiền: Coordinate cross-module schema alignment, troubleshoot local Supabase/Docker setup, and remind members to update Notion task statuses daily.

## Summary of the meeting
The first Scrum meeting of Sprint 3 kicked off PA3 following the team's 10/10 result in PA2. During Week 1, the team restructured the repository, set up the shared `/src` development environment, established shared UI/UX guidelines, updated the Vision Document, and completed the System Use-Case Model along with Tuition Request, Search/Filter & Class Board specifications and prototypes. Next week's priority shifts to Spec Kit documentation and full-stack implementation across Authentication & Dual-Role Switching; Tutor Profile, Academic Verification & Schedule; Tuition Request, Search/Filter & Class Board; and class confirmation, fee settlement, insurance refunds, and dispute support, followed by integration testing and demo recording.

---

## Notion Task Evidence

The following Notion screenshots support the Sprint 3 task status report and the implementation work carried over to Sprint 4.

### Sprint 3 / PA3 Tasks

The PA3 board records task assignments, priorities, deadlines, completion dates, and completed statuses for Sprint 3 deliverables.

![Notion task evidence: Sprint 3 PA3 tasks](../../images/pa3-evidences/evidence_weekly_report_1.jpg)

*Figure 1: Notion PA3 task board showing completed Sprint 3 tasks.*

### Tasks Carried Over to Sprint 4 / PA4

The PA4 board shows ongoing and not-started implementation and integration tasks. These support the upcoming work described in this report and are not presented as completed Sprint 3 deliverables.

![Notion task evidence: implementation tasks carried over to Sprint 4](../../images/pa3-evidences/evidence_weekly_report_2.jpg)

*Figure 2: Notion PA4 task board showing implementation and integration work carried over from Sprint 3.*
