=========== 05/12, Sprint 4 ===============
## Team members present:
- Nguyễn Trần Trọng Nhân
- Nguyễn Thúy Hiền
- Nguyễn Hồ Quang Hiển
- Ức Nguyễn Anh Võ

## Team members absent:
None

## Status reports:
Sprint 4 (PA4, 24/11–05/12/2026) delivered Build 2 of **TutorBridge**, unifying the shared Supabase schema and RLS security baseline, full-stack implementations across all core subsystems, AI integrations (`UC-24` & `UC-25`), C4 Levels 1–3 and Deployment architecture documentation, Spec Kit synchronization, and narrated feature demos.

* Nguyễn Trần Trọng Nhân
    * Completed tasks:
        * Implemented and merged the Tutor Onboarding, Academic Verification & Schedule module (`UC-07`–`UC-11`), including approved public gender publication and non-admin field isolation.
        * Implemented and merged `UC-09.2` Tutor Suspension & Reinstatement (Migration #16, Admin referral queue from `UC-22`, and PGlite RLS/RPC verification).
        * Implemented and merged `X3`: Consult AI Smart Search Assistant (`UC-24`) across frontend and backend with tutoring-domain guardrails and unit tests.
        * Completed and merged `B2` (Backend, Database, Authentication & Storage Inventory), `C3` (Tutor C4 Level 3 Component Map), Tutor/AI specification changelogs, Scrum consolidation (`F2`), PA4 documentation consistency review (`F3`), and recorded the narrated AI Chatbot demo video (`E7`).

    * To-do Tasks (Sprint 5 / PA5):
        * Support cross-module end-to-end integration testing, real-time messaging (`UC-20`) / verified review (`UC-23`) convergence, and final release readiness checks.

    * Issues/Obstacles:
        * Synchronizing Tutor verification, suspension referrals (`UC-22` → `UC-09.2`), and AI Chatbot contracts with evolving cross-module schemas required multiple coordinated review iterations.

* Nguyễn Hồ Quang Hiển
    * Completed tasks:
        * Completed `X1` (shared Supabase database schema and ordered migration baseline) and `X2` (6-role RLS & access-control audit across tables, views, buckets, and RPCs).
        * Completed and merged `B3` (Cloud & third-party services inventory), `C1` (C4 Level 2 Container Diagram), unified C4 Level 3 integration, and `D1` (Deployment Diagram).
        * Stabilized Authentication, Shared UI, and Home Marketplace integration (`Build 1` & `Build 2` stabilization), led PA3→PA4 changelog alignment across subsystems, completed Git history audit and submission packaging (`F4`), and prepared the PA5 Planning Report.

    * To-do Tasks (Sprint 5 / PA5):
        * Finalize production staging deployment hardening, coordinate remaining shared Supabase migrations, and lead final PA5 integration and submission packaging.

    * Issues/Obstacles:
        * Managing shared database migrations, cross-module RLS invariants, and high PR throughput across four parallel workstreams required strict merge sequencing and regression auditing.

* Nguyễn Thúy Hiền
    * Completed tasks:
        * Implemented and merged the Managing & Insurance module (`UC-17a`–`UC-22`) across database, backend, and frontend, including 15-minute schedule-reporting slots, SePay-only fee settlement rules, and `UC-22` → `UC-09.2` suspension referral integration.
        * Implemented and merged `X4`: AI Tutor CV Generator (`UC-25`) with succeeded-only quota enforcement (Migration #14).
        * Completed and merged `B1` (Frontend Tech Stack Inventory), `C4` (Insurance C4 Level 3 Component Map), `E2` (Insurance Spec Kit alignment), `UC-20` & `UC-23` specifications/prototypes, revised `Project Plan`, `Changes.md`, and consolidated PA4 AI usage logs (`F1`).

    * To-do Tasks (Sprint 5 / PA5):
        * Wire the frontend `/transactions` handoff to `POST /api/transactions/from-application/{application_id}`, complete full SePay live end-to-end verification, and maintain PA5 Project Plan and AI usage logs.

    * Issues/Obstacles:
        * Local file/environment issues blocked recording `E7`, requiring reassignment of the narrated AI Chatbot demo video to Trọng Nhân before submission.
        * Balancing parallel architecture, Spec Kit, AI CV, and Insurance deliverables while adapting to the team's decision to restrict PA4 email runtime strictly to Auth OTP and password reset required iterative specification updates.

* Ức Nguyễn Anh Võ
    * Completed tasks:
        * Implemented and merged the full-stack Tuition Request, Tutor Search & Class Board module (`UC-12`–`UC-16`) across database, backend, and frontend, including Migration #13 (session pricing & uniform duration hardening) and live Public Homepage previews.
        * Implemented and merged PA4 product and governance refinements: removed the request-creation CTA from public Tutor profiles (`/tutors/[id]`), transferred `UC-16` candidate selection authority from Learner to Administrator (`/admin?view=selections`, Migration #15 applied to shared Supabase), added a 24-hour scrollable time picker (`TimePicker24h`) to the Tuition Request Wizard, and fixed the `403` column-grant bug on `POST /api/classes/{id}/apply` with regression tests.
        * Completed and merged `B4` (C4 Level 1 System Context Diagram), `C2` (Tuition C4 Level 3 Component Map), `D2` (Deployment Verification), `E1` (Tuition Spec Kit artifacts), `changes-tuition-request-search-specifications.md`, narrated demo (`E6`), Weekly Reports (Week 1 & Week 2), and this Sprint 4 Report.

    * To-do Tasks (Sprint 5 / PA5):
        * Verify end-to-end handoff from `UC-16` Admin candidate selection into `UC-18` payment settlement, refine any remaining UX edge cases discovered in live testing, and maintain PA5 specification change logs for any revisions relative to PA4.

    * Issues/Obstacles:
        * Cross-module schema synchronization carried several Week 1 deliverables into early Week 2, and live testing uncovered a PostgreSQL column-level `INSERT` grant mismatch on `class_applications.status` that was diagnosed and resolved via a targeted backend fix.

## Sprint 4 Retrospective & Lessons Learned
- **What went well:**
  - Strict separation of concerns via Spec Kit contracts, forward-only numbered Supabase migrations (`#1`–`#16`), and automated verification (Backend `unittest`, PGlite multi-role RLS/RPC replay suites, Frontend Vitest + `tsc`) caught security and contract regressions early before merge.
  - Independent peer reviews across all four members kept documentation, architecture diagrams, and production code aligned with the PA3→PA4 baseline.
- **What can be improved in Sprint 5 (PA5):**
  - Run live end-to-end smoke tests against shared Supabase earlier in the sprint (rather than relying primarily on mocked HTTP unit tests) to catch database grant/RLS edge cases sooner.
  - Spread PR merges more evenly across Week 1 and Week 2 to reduce review bottlenecks near the submission deadline.

## Summary of Sprint 4
Sprint 4 achieved 100% completion of planned PA4 tasks on the Notion board: all core functional modules (`Auth`, `Tutor Onboarding & Suspension`, `Tuition Request & Search + Admin Selection`, `Managing & Insurance`, `AI Smart Search Chatbot`, and `AI Tutor CV Generator`), C4 Levels 1–3 and Deployment architecture artifacts (`B1`–`B4`, `C1`–`C4`, `D1`–`D2`), Spec Kit synchronization (`E1`–`E2`), PA3→PA4 specification changelogs, narrated demo videos (`E6`–`E7`), and final PA4 management deliverables (`F1`–`F4`, Weekly Reports, and Sprint 4 Report).

---

## Notion Task Board Evidence (Sprint 4 Completion)

![Notion task evidence: Sprint 4 PA4 completed tasks (Part 1)](../../images/pa4-evidences/evidence_weekly_report_2_part1.jpg)

*Figure 1: Notion PA4 task board (Part 1, captured 05/12/2026) confirming Sprint 4 completion status.*

![Notion task evidence: Sprint 4 PA4 completed tasks (Part 2)](../../images/pa4-evidences/evidence_weekly_report_2_part2.jpg)

*Figure 2: Notion PA4 task board (Part 2, captured 05/12/2026) confirming Sprint 4 completion status.*
