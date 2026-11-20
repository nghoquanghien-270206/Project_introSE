=========== 21/11, Sprint 3 — Week 2 ===============
## Team members presents:
- Nguyễn Trần Trọng Nhân
- Nguyễn Hồ Quang Hiển
- Nguyễn Thúy Hiền
- Ức Nguyễn Anh Võ

## Team members absent:
None

## Status reports:
Upcoming tasks follow the [Sprint 4 Planning Report](../../sprint-reports/pa3-reports/pa4_planning_report.md). Non-Auth database work rolls over to Sprint 4 under DB-02, led by Quang Hiển; dependent integration starts after the shared schema is approved and applied.

* Nguyễn Trần Trọng Nhân
    * Completed tasks:
        * Revised shared UI/UX guidelines based on peer feedback to standardize typography, navigation, components, and interaction states.
        * Completed Tutor Profile & Schedule specifications and the associated HTML prototype.
        * Clarified verification, pending profile updates, registered schedules, and module ownership boundaries.

    * To-do Tasks:
        * Database: Coordinate Tutor tables, relationships, private storage, and RLS drafts with Quang Hiển under DB-02; avoid conflicting standalone migrations.
        * Backend: Implement Tutor Profile & Schedule APIs and connect them to the shared authentication contract using Spec Kit.
        * Frontend: Implement Tutor screens following the approved specifications and shared UI/UX guidelines using Spec Kit.
        * Final testing: Verify database access, API integration, frontend consistency, and end-to-end feature flows.
        * PA4 ARCH-02: Draw C4 Level 2 Container and Level 3 Component diagrams in Mermaid (29/11/2026).
        * PA4 AI-02: Build the AI CV generator to convert tutor notes into structured profiles through backend endpoints with schema validation and guardrails (02/12/2026).
        * PA4 reviews: Review the Deployment diagram (ARCH-03, 29/11/2026) and Tuition Request & Search implementation (DEV-02, 02/12/2026); test the AI Chatbot frontend interface.

    * Issues/Obstacles:
        * Repeated changes to verification, profile-update, and schedule requirements required several specification revisions.
        * Git conflicts complicated transferring work between branches; database integration and frontend synchronization remain pending.

* Nguyễn Hồ Quang Hiển
    * Completed tasks:
        * Completed Authentication Spec Kit documents, use-case specifications, and the HTML prototype.
        * Completed the Authentication database and backend, including account profiles, access controls, and authentication APIs.
        * Completed Authentication frontend implementation, including sign-in, registration, verification, account settings, and session/mode handling.

    * To-do Tasks:
        * Maintain the shared authentication and account contracts for integration with the remaining modules.
        * Support database/API integration and frontend synchronization across the team.
        * Run regression and integration checks after merging other modules.
        * Prepare the demo, AI usage records, and submission package with the team.
        * PA4 DB-02: Lead full non-Auth Supabase schema initialization, including tables, relationships, and RLS; review drafts with Trọng Nhân and Anh Võ (28/11/2026).
        * PA4 ARCH-03: Draw the Cloudflare/Supabase Deployment diagram (29/11/2026); review ARCH-01, SPEC-02, and SPEC-03.
        * PA4 AI-01: Implement tutoring-only chatbot prompts, boundary guardrails, and tests (01/12/2026); review AI-02 and DEV-03.
        * PA4 EXT-01: Implement transaction confirmations, booking alerts, and tutor class-match email notifications (02/12/2026).
        * PA4 OPS-01: Connect Cloudflare Pages with Supabase and prepare staging (03/12/2026).
        * PA4 PKG-02: Collect AI logs, export PDFs, verify Build 2, and package PA4-Group10.zip (05/12/2026); review MGT-02.

    * Issues/Obstacles:
        * Keeping authentication, database access, and frontend session behavior consistent across independently developed modules.
        * Resolving merge conflicts and adapting shared integration points as feature requirements changed.

* Nguyễn Thúy Hiền
    * Completed tasks:
        * Completed Booking & Insurance specifications covering trial booking, fee settlement, insurance, and dispute handling.
        * Revised scheduling and financial rules following team discussions and peer feedback.
        * Clarified handoff boundaries with Tutor Schedule and Tuition Requests.

    * To-do Tasks:
        * Database: Align Booking & Insurance relationships, constraints, and RLS with DB-02 before integrating the module.
        * Backend: Implement booking, payment-status, insurance, and dispute APIs using Spec Kit.
        * Frontend: Implement the approved Booking & Insurance screens using Spec Kit and shared UI components.
        * Final testing: Verify cross-module booking flows, permissions, payment states, and insurance cases.
        * Update the Revised Project Plan and consolidate weekly reports, Notion evidence, and submission materials.
        * PA4 SPEC-03 / DEV-03: Generate Spec Kit artifacts for Trial Booking & 30-Day Insurance (29/11/2026) and complete end-to-end implementation (02/12/2026).
        * PA4 DEMO-03: Record and publish the narrated Functional Group 3 demo (04/12/2026).
        * PA4 MGT-02: Initialize Sprint 4 Notion tasks and consolidate standups, weekly reports, and task screenshots (05/12/2026).
        * PA4 reviews: Review revised use cases and Changes.md (REV-03), email/notification services (EXT-01), and the submission package (PKG-02).

    * Issues/Obstacles:
        * Repeated booking and fee-policy changes required specification updates and coordination with other members.
        * Shared database dependencies, frontend alignment, and merge conflicts complicate the upcoming implementation and integration.

* Ức Nguyễn Anh Võ
    * Completed tasks:
        * Completed Tuition Requests & Search specifications, including request posting, availability, search/filtering, and application queues.
        * Refined use-case relationships and handoff descriptions through team review.

    * To-do Tasks:
        * Database: Align tuition-request, availability, application, and seed-data requirements with DB-02; review consolidated migrations and RLS (28/11/2026).
        * Backend: Implement request, search/filter, and application APIs using Spec Kit.
        * Frontend: Implement the approved marketplace, request, and application screens using Spec Kit.
        * Final testing: Verify request creation, filtering, application queues, permissions, and Booking integration.
        * Align the Vision Document and System Use-Case Model with the latest agreed feature rules.
        * PA4 REV-03 / ARCH-01: Revise use cases with Changes.md (27/11/2026), then explain the tech stack and draw the C4 Level 1 System Context diagram (28/11/2026).
        * PA4 SPEC-02 / DEV-02: Generate Spec Kit artifacts for Tuition Request & Class Search/Filters (29/11/2026) and complete end-to-end implementation (02/12/2026).
        * PA4 DEMO-02: Record and publish the narrated Functional Group 2 demo (04/12/2026).
        * PA4 reviews: Review C4 Container/Component diagrams (ARCH-02), chatbot prompts/tests (AI-01), and cloud deployment setup (OPS-01).

    * Issues/Obstacles:
        * Aligning database relationships and application states with Booking while feature rules changed repeatedly.
        * Merge conflicts and shared frontend conventions require coordination before implementation and integration.

## Actions
- All members: Confirm API/data contracts and module boundaries; resolve Git conflicts without overwriting teammates' work.
- Quang Hiển: Lead DB-02 and apply approved migrations on Supabase dev before DEV-02/DEV-03 database integration.
- All members: Update Sprint 4 Notion tasks and AI logs, review both demo videos, and target Build 2 code freeze on 04/12/2026.
- Trọng Nhân: Keep Tutor implementation scoped to the assigned module; draft C4 Container/Component diagrams, prepare the AI CV generator, and test the AI Chatbot frontend interface.
- Quang Hiển: Support integration of the completed Authentication module with the other three modules.
- Anh Võ and Thúy Hiền: Align request/application relationships and booking handoffs with DB-02 before module integration; prepare Functional Groups 2 and 3 respectively.
- Each feature owner: Track Database, Backend, Frontend, and final testing as separate tasks; record actual test results after implementation.

## Summary of the week
Sprint 3 completed the core PA3 deliverables, shared UI/UX system, initial multi-feature scaffolding, and Build 1 stabilization. Authentication is the only module with completed database implementation. Non-Auth database work rolls over to Sprint 4 under DB-02 to prevent schema conflicts. Next priorities are architecture diagrams, database consolidation, two functional groups via Spec Kit, AI features, email notifications, staging, demos, and reporting. Database integration, frontend alignment, merge conflicts, and changing requirements remain the main obstacles.
