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
        * Specifications & Prototype: Write the Tutor Profile, Verification, and Trial Calendar use cases; build an interactive HTML prototype following the shared UI/UX guidelines.
        * Implement the Tutor Profile & Schedule module across Database, Backend, and Frontend.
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
        * Complete Spec Kit documents for Auth: write `spec.md`, `plan.md`, and `tasks.md` (QH-01).
        * Finish Use Case specifications (`authentication_use_cases.md`) and create interactive HTML prototype screens (QH-02).
        * Set up Database and Backend (QH-03): write PostgreSQL migration for `public.profiles` with triggers and RLS, build FastAPI endpoints (`GET /api/auth/me`), pass 7/7 unit tests, and write the handover contract (`contracts/README.md`).
        * Build Next.js 15 Frontend UI (QH-04): develop pages for Register, Email OTP, Sign In, Forgot Password, Mode switch header, Account settings with Avatar cropper, and Admin Portal (`/admin`).
        * Handle Session, Middleware, and E2E Testing (QH-05): configure Edge `middleware.ts` with Supabase SSR cookies, pass 8/8 E2E test cases, and write the test report (`docs/test/e2e_auth_session_report.md`).
        * Record the narrated demo video, collect AI usage logs, and package `PA3-Group10.zip` for submission.

    * Issues/Obstacles:
        * No major problems this week, as the team mainly focused on breaking down tasks and setting up the shared environment to get ready for coding in Week 2.

* Nguyễn Thúy Hiền
    * Completed tasks:
        * Led the Sprint 3 Planning meeting (Nov 9): coordinated PA3 task breakdown and assigned tasks to all members on the Notion board.
        * Started drafting Booking & Insurance Use Case specifications (trial booking, insurance eligibility, and refund workflow).
        * Peer-reviewed Anh Võ's Pull Request #19 (System Use-Case diagrams and Search specifications) and Trọng Nhân's `shared-ui-ux-guidelines.md`.

    * To-do Tasks:
        * Finalize Booking & Insurance specifications, clarifying the two trial-time options and out-of-app schedule change rules.
        * Implement the Booking & Insurance module across Database (migrations, constraints, RLS), Backend APIs, and Frontend screens.
        * Review Tutor Profile & Schedule specifications to check cross-module consistency.
        * Update the Revised Project Plan (`Changes.md`) and consolidate Sprint 3 weekly reports and Notion evidence.

    * Issues/Obstacles:
        * Need to agree on the shared tuition-request database schema and application statuses across modules before implementing Booking & Insurance.
        * Local Supabase testing on Windows requires resolving Docker startup and virtual-memory configuration.

* Ức Nguyễn Anh Võ
    * Completed tasks:
        * Analyzed instructor feedback from PA2 to determine necessary revisions for the System Vision Document.
        * Drafted the initial updates for the Vision Document, refining the Product Positioning Statement and clarifying Learner vs. Tutor user journeys.
        * Compiled the preliminary 22 Use-Case Inventory list to establish the architectural baseline for Sprint 3.
        * Outlined the specification template and scope for Module 3 (Tuition Requests & Search).

    * In-progress / To-do Tasks:
        * Revise Vision Document (In Progress): Finalizing section revisions and aligning feature consistency with team members.
        * Consolidate Use-Case Inventory & Architectural Baseline (In Progress): Clarifying hand-off boundaries between Tuition Requests (UC-16) and Booking & Insurance (UC-17/18).
        * Tuition Request/Search Specification (In Progress): Drafting detailed main flows for UC-12 to UC-16 and sketching wireframes for the 7-day availability grid.
        * Prepare for Week 2 Implementation: Scheduled to start database schema design (tuition_requests & availability_slots) and Frontend/Backend development in Week 2 according to sprint schedule.

    * Issues / Obstacles:
        * Spent extra time discussing with the team to agree on the trial booking flow and application reserve logic, but everything was resolved smoothly and documented clearly in the use case specifications.

## Actions
- All members: Finalize cross-module business rules (application status transitions, trial booking reserve logic, and shared database foreign keys) early next week before merging backend and frontend code.
- Trọng Nhân: Apply review feedback to `shared-ui-ux-guidelines.md` and complete the Tutor Profile & Schedule specifications and HTML prototype.
- Quang Hiển: Prioritize completing Auth Database/Backend (QH-03) and sharing `contracts/README.md` so other modules can integrate authentication cleanly.
- Anh Võ: Submit PR #22 (Tuition Requests & Availability migrations + seed data) early to unblock the Booking & Insurance module.
- Thúy Hiền: Coordinate cross-module schema alignment, troubleshoot local Supabase/Docker setup, and remind members to update Notion task statuses daily.

## Summary of the meeting
The first Scrum meeting of Sprint 3 kicked off PA3 following the team's 10/10 result in PA2. During Week 1, the team restructured the repository, set up the shared `/src` development environment, established shared UI/UX guidelines, updated the Vision Document, and completed the System Use-Case Model along with Search & Tuition Request specifications and prototypes. Next week's priority shifts to Spec Kit documentation and full-stack implementation across Auth, Tutor Profile & Schedule, Tuition Requests, and Booking & Insurance, followed by integration testing and demo recording.
