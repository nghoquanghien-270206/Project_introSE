# Weekly Scrum Reports - Sprint 4 (PA4)

This document consolidates the Week 1 and Week 2 meeting reports, including each week's member updates, actions, meeting summary, Notion evidence and the tasks carried over from PA4 to PA5.

## Week 1 - Meeting report dated 30/11/2026

### Team members present:
- Nguyễn Trần Trọng Nhân
- Nguyễn Thúy Hiền
- Nguyễn Hồ Quang Hiển
- Ức Nguyễn Anh Võ

### Team members absent:
None

### Status reports:
* Nguyễn Trần Trọng Nhân
    * Completed tasks:
        * Completed initial implementation on branch and opened PR `#68` (Nov 27) for the Sprint 3 carryover Tutor Onboarding, Academic Verification & Schedule module; PR review and merge into `main` carried into Week 2.
        * Completed initial drafts on branch for `B2` (Backend, Database, Authentication & Storage Inventory) and `C3` (C4 Level 3 Component Map for Tutor Profile, Verification & Schedule); PR opening, review, and merge into `main` carried into Week 2.

    * To-do Tasks:
        * Finalize review and merge into `main` for Tutor carryover (PR `#68`), `B2`, and `C3`.
        * Continue `X3` (In Progress): Integrate the AI Smart Search Chatbot across frontend and backend with domain guardrails.
        * `E5`: Verify cross-module data consistency across Tuition, Tutor, and Insurance flows.
        * `F2`: Consolidate Sprint 4 Scrum reports and Notion task-board evidence.
        * `F3`: Review PA4 documentation for consistency before final submission.

    * Issues/Obstacles:
        * Coordinating Tutor profile, verification, and schedule schemas with the shared database baseline delayed PR review and merge into early Week 2.

* Nguyễn Hồ Quang Hiển
    * Completed tasks:
        * Completed `X1`: Finalized the shared Supabase database schema and migration order across all modules (Nov 27).
        * Completed and merged `B3` (PR `#66`, Nov 28): Cloud hosting and third-party services inventory.
        * Completed and merged `X2` (PR `#67`, Nov 28): Row-Level Security (RLS) and authorization audit across tables and RPCs.
        * Completed and merged Build 1 stabilization and Auth / Shared UI fixes (PRs `#56`, `#57`, `#59`, `#71`, `#79`) during Week 1.
        * Completed initial draft and opened PR `#80` (Nov 30) for `C1` (C4 Level 2 Container Diagram); PR review and merge into `main` carried into Week 2.

    * To-do Tasks:
        * Complete review and merge for `C1` (PR `#80`).
        * Complete C4 Level 3 Integration (In Progress): Combine the team's C4 Level 3 component maps into a unified architecture set.
        * Complete `D1` (In Progress): Finalize the Deployment Diagram covering staging hosting and Supabase.
        * `F4` & Planning Report PA5: Audit Git history, package the PA4 submission, and prepare the Sprint 5 planning report.

    * Issues/Obstacles:
        * Aligning cross-module migrations, RLS access rules, and staging deployment configuration across four parallel workstreams required continuous synchronization.

* Nguyễn Thúy Hiền
    * Completed tasks:
        * Completed and merged the Sprint 3 carryover implementation for the Managing & Insurance module (PR `#69`, Nov 30).
        * Completed and merged `B1` (PR `#75`, Nov 30): Frontend Technology Stack inventory.
        * Completed and merged `C4` (PR `#78`, Nov 30): C4 Level 3 Component Map for Schedule Reporting, Managing & Insurance.

    * To-do Tasks:
        * Finish revising Use-Case Specifications and `Changes.md` based on PA3 feedback (In Progress).
        * Complete `E2` and `E4` (In Progress): Finalize Spec Kit artifacts and end-to-end testing for Managing & Insurance.
        * Complete `X4` and `X5` (In Progress): Finish integrating the AI Tutor CV Generator and transactional Email Notifications service.
        * `E7`, `F1` & Project Plan: Record the narrated Managing & Insurance demo video, consolidate PA4 AI usage logs, and update the Project Plan.

    * Issues/Obstacles:
        * Managing multiple parallel tasks (architecture docs, Spec Kit verification `E2` originally due Nov 29, AI CV, and email notifications) pushed Spec Kit and integration reviews into early Week 2.

* Ức Nguyễn Anh Võ
    * Completed tasks:
        * Completed initial implementation on branch for the Sprint 3 carryover Tuition Request & Search module (Database, Frontend, and Backend); PR opening, review, and merge into `main` carried into Week 2.
        * Completed initial drafts and opened PRs on Nov 29 for `B4` (PR `#73`, C4 Level 1 System Context Diagram & Explanation) and `C2` (PR `#72`, C4 Level 3 Component Map for Tuition Request & Search); PR review and merge into `main` carried into Week 2.

    * To-do Tasks:
        * Finalize review and merge into `main` for `B4` (PR `#73`), `C2` (PR `#72`), and the Tuition Request & Search carryover PR.
        * Complete `E1` (In Progress): Finalize Spec Kit artifacts for the Tuition Request & Search module.
        * Complete Weekly Report Week 1 (In Progress): Consolidate Week 1 progress and attach high-resolution Notion task-board evidence.
        * `D2` & `X6`: Compare the deployment diagram against the running staging environment and execute the staging smoke test.
        * `E3` & `E6`: Run end-to-end tests for Tuition Request & Search and record the narrated demo video.
        * Weekly Report Week 2 & Sprint Report: Prepare the Week 2 weekly report and Sprint 4 Review Report.

    * Issues/Obstacles:
        * Several Nov 29 deadline deliverables (`E1`, `E2`, and architecture/carryover PR reviews) carried over into early Week 2 due to cross-module schema synchronization and peer-review dependencies.

### Actions
- All members: Keep Notion task statuses and completion dates updated daily and submit peer reviews promptly to clear Week 1 PRs early in Week 2.
- Quang Hiển: Complete review/merge for `C1` (PR `#80`), finalize `D1` and the C4 Level 3 integration so staging verification (`D2`, `X6`) can proceed early next week.
- Trọng Nhân: Merge Tutor carryover (PR `#68`), open/merge `B2` and `C3`, continue `X3` (AI Chatbot integration), and prepare for `E5` and `F3`.
- Thúy Hiền: Finalize Use-Case revisions, `E2`/`E4`, `X4` (AI Tutor CV), and `X5` (Email Notifications) ahead of demo recording (`E7`).
- Anh Võ: Merge `B4` (PR `#73`), `C2` (PR `#72`), and Tuition carryover PR, finish `E1` and Weekly Report Week 1, then move into `E3` (end-to-end testing), `D2`/`X6` (staging verification), and `E6` (demo recording).

### Summary of the meeting
During Week 1 of Sprint 4 (PA4, through Nov 30), the team merged key baseline and architecture deliverables into `main`: shared database schema (`X1`), RLS security audit (`X2`, PR `#67`), cloud services inventory (`B3`, PR `#66`), Build 1 Auth/Shared UI stabilization (`#56`, `#57`, `#59`, `#71`, `#79`), Managing & Insurance carryover (PR `#69`), frontend tech stack inventory (`B1`, PR `#75`), and Insurance component map (`C4`, PR `#78`). Initial implementations and drafts were also completed on branches/open PRs for Tutor carryover (PR `#68`), Tuition carryover, `C1` (PR `#80`), `B4` (PR `#73`), `C2` (PR `#72`), `B2`, and `C3`, with peer review and merge into `main` carried into early Week 2. In Week 2, focus shifts to clearing these pending PRs, finishing `D1` and C4 Level 3 integration, completing `E1`/`E2`, AI and email integrations (`X3`–`X5`), end-to-end and staging verification (`D2`, `E3`–`E5`, `X6`), demo recordings (`E6`–`E7`), and final PA4 packaging.

---

### Notion Task Evidence

![Notion task evidence: Sprint 4 PA4 Week 1 tasks](../images/pa4-evidences/evidence_weekly_report_1.jpg)

*Figure 1: Notion PA4 task board snapshot (captured in early December 2026) showing Sprint 4 task tracking; per DoD §4.3.3, status entries above reflect actual GitHub merge state as of 30/11/2026.*

---

## Week 2 - Meeting report dated 05/12/2026

### Team members present:
- Nguyễn Trần Trọng Nhân
- Nguyễn Thúy Hiền
- Nguyễn Hồ Quang Hiển
- Ức Nguyễn Anh Võ

### Team members absent:
None

### Status reports:
During Week 2 of Sprint 4 (01/12–05/12/2026), the team integrated the implementation, architecture and specification milestones listed below and prepared the demo and reporting deliverables. Five tasks remained In progress and were transferred from PA4 to PA5: `E3`, `E4`, `E5`, `X5` and `X6`. Integrated source and recorded demos do not establish completion of these remaining testing and email-delivery tasks.

* Nguyễn Trần Trọng Nhân
    * Completed tasks:
        * Finalized review and merged Tutor Onboarding, Academic Verification & Schedule carryover, `B2` (Backend, Database, Authentication & Storage Inventory), and `C3` (Tutor Profile, Verification & Schedule C4 Level 3 Component Map).
        * Completed and merged `X3`: Consult AI Smart Search Assistant (`UC-24`) across frontend and backend with domain guardrails and tests.
        * Implemented and merged `UC-09.2` Tutor Suspension & Reinstatement (Migration #16, Admin portal UI, suspension referral handling, and RLS/RPC audit coverage) plus hotfixes for Tutor onboarding and non-admin field isolation.
        * Updated Tutor specifications, policy documentation, PA4 changelogs (`change-tutor-profile-academic-verification-and-schedule-specifications.md`, `changes-ai-search-spec-prototype.md`, `F2`, `F3`), and took over recording the narrated AI Chatbot demo video (`E7`).

    * To-do Tasks:
        * PA4 carryover to PA5: Complete `E5` cross-module data consistency verification by 11/12/2026; status remains In progress.
        * Sprint 5 (PA5): Complete remaining end-to-end polish, real-time messaging (`UC-20`) / review (`UC-23`) integration as planned, and final live acceptance checks.

    * Issues/Obstacles:
        * Synchronizing Tutor suspension referrals (`UC-22` → `UC-09.2`), approved public gender visibility, and AI Chatbot guardrails across multiple parallel PRs required several late-week alignment passes.

* Nguyễn Hồ Quang Hiển
    * Completed tasks:
        * Completed and merged `C1` (C4 Level 2 Container Diagram), unified C4 Level 3 Component integration, `D1` (Deployment Diagram), and consolidated PA4 architecture documentation updates.
        * Completed and merged Auth, Home Marketplace, and Shared UI stabilization fixes (password visibility toggle, sign-in layout, PA4 Vision alignment, and real homepage polish).
        * Led final PA4 baseline alignment across Use-Case changelogs, `UC-22` → `UC-09.2` referral contracts, Build 2 stabilization, Git log verification (`F4`), and Sprint 5 (`PA5`) planning preparation.

    * To-do Tasks:
        * Sprint 5 (PA5): Finalize production deployment hardening, shared Supabase migration rollouts (including Migration #16), and final PA5 packaging and release checks.

    * Issues/Obstacles:
        * Coordinating high PR volume during the final two days of Sprint 4 and ensuring all cross-module changelogs matched the PA3 submission baseline required rigorous review cycles.

* Nguyễn Thúy Hiền
    * Completed tasks:
        * Completed and merged `X4`: AI Tutor CV Generator (`UC-25`) integration, including the quota fix counting only succeeded CV generations (Migration #14).
        * Completed and merged `E2` (Insurance Spec Kit alignment), `UC-20` & `UC-23` specifications/prototypes, SePay-only insurance documentation, 15-minute schedule-reporting slot updates, and `UC-22` → `UC-09.2` referral integration.
        * Updated the PA4 Project Plan, `Changes.md`, and consolidated PA4 AI usage logs (`F1`).

    * To-do Tasks:
        * PA4 carryover to PA5: Complete `E4` end-to-end Insurance testing by 10/12/2026 and `X5` business email notifications by 09/12/2026; both remain In progress.
        * Sprint 5 (PA5): Complete frontend `/transactions` handoff wiring (`POST /api/transactions/from-application/{application_id}`), full SePay end-to-end payment/insurance verification, and final PA5 project plan updates.

    * Issues/Obstacles:
        * Local file/environment issues prevented recording the narrated demo (`E7`), so the team reassigned `E7` (AI Chatbot demo video) to Trọng Nhân to keep the PA4 submission on schedule.
        * Aligning the team decision to scope PA4 email delivery strictly to Auth OTP and password reset (deferring business email workflows) and synchronizing SePay + Insurance Spec Kit updates required iterative specification updates.

* Ức Nguyễn Anh Võ
    * Completed tasks:
        * Completed and merged the Tuition Request & Search full-stack implementation (`UC-12`–`UC-16`), `B4` (C4 Level 1 System Context Diagram), `C2` (Tuition C4 Level 3 Component Map), `D2` (Deployment Verification), and `E1` (Tuition Spec Kit artifacts).
        * Implemented and merged PA4 product refinements: removed the request-creation CTA from public Tutor profiles (`/tutors/[id]`), transferred `UC-16` candidate selection authority from Learner to Administrator (`/admin?view=selections`, Migration #15 applied to shared Supabase), added a 24-hour scrollable time picker (`TimePicker24h`) to the Tuition Request Wizard, and fixed the `403` column-grant bug on `POST /api/classes/{id}/apply`.
        * Completed and merged `changes-tuition-request-search-specifications.md` aligned against the PA3 baseline, `Weekly Report Week 1`, narrated Tuition demo video (`E6`), `Weekly Report Week 2`, and `Sprint 4 Report`.

    * To-do Tasks:
        * PA4 carryover to PA5: Complete `E3` end-to-end Tuition testing and `X6` staging smoke testing by 10/12/2026; both remain In progress.
        * Sprint 5 (PA5): Support cross-module end-to-end testing between `UC-16` Admin selection and `UC-18` payment handoff, polish any remaining UI edge cases, and maintain PA5 specification change logs for any revisions relative to PA4.

    * Issues/Obstacles:
        * Discovering the PostgreSQL column-level `INSERT` grant mismatch on `class_applications.status` during live testing required a targeted backend bugfix and regression test late in Week 2; aligning all PA4 spec changelogs strictly against the PA3 baseline also required careful cross-checking.

### Actions
- All members: Confirm all final PA4 deliverables, demo recordings (`E6`, `E7`), AI usage logs (`F1`), and PDF exports are included in the final PA4 submission package (`F4`).
- Quang Hiển: Complete final Git log audit and package `PA4-Group10.zip` (`F4`), and coordinate shared Supabase rollout of Migration #16.
- Trọng Nhân & Thúy Hiền: Finalize PA4 documentation consistency review (`F3`), Scrum evidence consolidation (`F2`), and Project Plan / AI usage log sign-off (`F1`).
- Anh Võ: Finalize Week 2 Weekly Report, Sprint 4 Summary Report, and `E6` Tuition narrated demo submission.
- Carryover owners: Continue `E3`, `E4`, `E5`, `X5` and `X6` under PA5 using the deadlines below; record completion dates and supporting verification evidence before marking them complete.

### Summary of the meeting
During Week 2 of Sprint 4 (01/12–05/12/2026), the team integrated key milestones including the full-stack Tuition Request & Search module, Admin candidate selection transfer (`UC-16`, Migration #15), Tutor Onboarding & Suspension (`UC-07`–`UC-11`, `UC-09.2`, Migration #16), Consult AI Smart Search Assistant (`UC-24`), AI Tutor CV Generator (`UC-25`, Migration #14), Managing & Insurance Spec Kit and `UC-22` referral integration, C4 Levels 1–3 and Deployment architecture documents (`B1`–`B4`, `C1`–`C4`, `D1`–`D2`), PA3→PA4 specification changelogs, narrated demos (`E6`–`E7`), and PA4 management reports. End-to-end Tuition testing (`E3`), end-to-end Insurance testing (`E4`), cross-module data verification (`E5`), business email notifications (`X5`) and staging smoke testing (`X6`) remain In progress and carry over to PA5 with the owners and deadlines below.

### Tasks Carried Over from PA4 to PA5

The supplied Notion PA5 task-board snapshot records the following five carryover tasks. All have Medium priority, remain In progress and have no recorded completion date. Dates below use day/month/year format.

| Task ID | Carryover task | Assignee | Priority | PA5 deadline | Status |
| --- | --- | --- | --- | --- | --- |
| `E3` | End-to-end Tuition testing | Ức Nguyễn Anh Võ | Medium | 10/12/2026 | In progress |
| `E4` | End-to-end Insurance testing | Nguyễn Thúy Hiền | Medium | 10/12/2026 | In progress |
| `E5` | Cross-module data consistency verification | Nguyễn Trần Trọng Nhân | Medium | 11/12/2026 | In progress |
| `X5` | Business email notifications | Nguyễn Thúy Hiền | Medium | 09/12/2026 | In progress |
| `X6` | Staging smoke testing | Ức Nguyễn Anh Võ | Medium | 10/12/2026 | In progress |

These are unfinished PA4 tasks transferred to PA5. Auth OTP and password-reset email remain distinct from the deferred `X5` business-notification work. The transfer records continued work; it does not mark the five tasks complete in PA4.

---

### Notion Task Evidence

![Notion task evidence: Sprint 4 PA4 Week 2 tasks (Part 1)](../images/pa4-evidences/evidence_weekly_report_2_part1.jpg)

*Figure 2: Notion PA4 task board snapshot (Part 1, captured 05/12/2026) showing completed PA4 architecture, specification, and implementation tasks.*

![Notion task evidence: Sprint 4 PA4 Week 2 tasks (Part 2)](../images/pa4-evidences/evidence_weekly_report_2_part2.jpg)

*Figure 3: Notion PA4 task board snapshot (Part 2, captured 05/12/2026) showing completed PA4 verification, demo, reporting, and stabilization tasks.*

![Notion task evidence: Five PA4 tasks carried over to PA5](../images/pa4-evidences/evidence_pa5_carryover_tasks.png)

*Figure 4: Notion PA5 task-board snapshot supplied for this update, showing E3, E4, E5, X5 and X6 as In progress with their assignees, PA5 deadlines and blank completion dates.*
