=========== 30/11, Sprint 4 — Week 1 ===============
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

## Actions
- All members: Keep Notion task statuses and completion dates updated daily and submit peer reviews promptly to clear Week 1 PRs early in Week 2.
- Quang Hiển: Complete review/merge for `C1` (PR `#80`), finalize `D1` and the C4 Level 3 integration so staging verification (`D2`, `X6`) can proceed early next week.
- Trọng Nhân: Merge Tutor carryover (PR `#68`), open/merge `B2` and `C3`, continue `X3` (AI Chatbot integration), and prepare for `E5` and `F3`.
- Thúy Hiền: Finalize Use-Case revisions, `E2`/`E4`, `X4` (AI Tutor CV), and `X5` (Email Notifications) ahead of demo recording (`E7`).
- Anh Võ: Merge `B4` (PR `#73`), `C2` (PR `#72`), and Tuition carryover PR, finish `E1` and Weekly Report Week 1, then move into `E3` (end-to-end testing), `D2`/`X6` (staging verification), and `E6` (demo recording).

## Summary of the meeting
During Week 1 of Sprint 4 (PA4, through Nov 30), the team merged key baseline and architecture deliverables into `main`: shared database schema (`X1`), RLS security audit (`X2`, PR `#67`), cloud services inventory (`B3`, PR `#66`), Build 1 Auth/Shared UI stabilization (`#56`, `#57`, `#59`, `#71`, `#79`), Managing & Insurance carryover (PR `#69`), frontend tech stack inventory (`B1`, PR `#75`), and Insurance component map (`C4`, PR `#78`). Initial implementations and drafts were also completed on branches/open PRs for Tutor carryover (PR `#68`), Tuition carryover, `C1` (PR `#80`), `B4` (PR `#73`), `C2` (PR `#72`), `B2`, and `C3`, with peer review and merge into `main` carried into early Week 2. In Week 2, focus shifts to clearing these pending PRs, finishing `D1` and C4 Level 3 integration, completing `E1`/`E2`, AI and email integrations (`X3`–`X5`), end-to-end and staging verification (`D2`, `E3`–`E5`, `X6`), demo recordings (`E6`–`E7`), and final PA4 packaging.

---

## Notion Task Evidence

![Notion task evidence: Sprint 4 PA4 Week 1 tasks](../../images/pa4-evidences/evidence_weekly_report_1.jpg)

*Figure 1: Notion PA4 task board snapshot (captured in early December 2026) showing Sprint 4 task tracking; per DoD §4.3.3, status entries above reflect actual GitHub merge state as of 30/11/2026.*
