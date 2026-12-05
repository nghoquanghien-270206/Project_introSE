=========== 30/11, Sprint 4 ===============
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
        * Completed the Sprint 3 carryover implementation for the Tutor Onboarding, Academic Verification & Schedule module across Database, Backend, and Frontend (Nov 27).
        * Completed B2 (Backend, Database, Authentication & Storage Inventory) documenting the FastAPI runtime, migration chain, access boundaries, and storage setup (Nov 28).
        * Completed C3 (C4 Level 3 Component Map for the Tutor Profile, Verification & Schedule module) (Nov 28).

    * To-do Tasks:
        * Continue X3 (In Progress): Integrate the AI Smart Search Chatbot across frontend and backend with domain guardrails.
        * E5: Verify cross-module data consistency across Tuition, Tutor, and Insurance flows.
        * F2: Consolidate Sprint 4 Scrum reports and Notion task-board evidence.
        * F3: Review PA4 documentation for consistency before final submission.

    * Issues/Obstacles:
        * Coordinating Tutor profile, verification, and schedule schemas with the shared database baseline required careful review across branches before full integration.

* Nguyễn Hồ Quang Hiển
    * Completed tasks:
        * Completed X1: Finalized the shared Supabase database schema and migration order across all modules (Nov 27).
        * Completed the Sprint 3 carryover task to integrate and stabilize Build 1 (Nov 28).

    * To-do Tasks:
        * Complete B3 (In Progress): Finalize the cloud hosting and third-party services inventory.
        * Complete C1 (In Progress): Finalize the C4 Level 2 Container Diagram.
        * Complete C4 Level 3 Integration (In Progress): Combine the team's C4 Level 3 component maps into a unified architecture set.
        * Complete D1 (In Progress): Finalize the Deployment Diagram covering staging hosting and Supabase.
        * Complete X2 (In Progress): Finish the Row-Level Security (RLS) and authorization audit across tables and RPCs.
        * F4 & Planning Report PA5: Audit Git history, package the PA4 submission, and prepare the Sprint 5 planning report.

    * Issues/Obstacles:
        * Aligning cross-module migrations, RLS access rules, and staging deployment configuration across four parallel workstreams requires continuous synchronization.

* Nguyễn Thúy Hiền
    * Completed tasks:
        * Completed the Sprint 3 carryover implementation for the Managing & Insurance module across Database (Nov 26), Frontend, and Backend (Nov 27).
        * Completed C4 (C4 Level 3 Component Map for Schedule Reporting, Managing & Insurance) (Nov 28).

    * To-do Tasks:
        * Finish revising Use-Case Specifications and `Changes.md` based on PA3 feedback (In Progress).
        * Complete B1 (In Progress): Finalize the Frontend Technology Stack inventory.
        * Complete E2 and E4 (In Progress): Finalize Spec Kit artifacts and end-to-end testing for Managing & Insurance.
        * Complete X4 and X5 (In Progress): Finish integrating the AI Tutor CV Generator and transactional Email Notifications service.
        * E7, F1 & Project Plan: Record the narrated Managing & Insurance demo video, consolidate PA4 AI usage logs, and update the Project Plan.

    * Issues/Obstacles:
        * Managing multiple parallel tasks (architecture docs, Spec Kit verification, AI CV, and email notifications) requires tight coordination on shared schema and payment/notification settings.

* Ức Nguyễn Anh Võ
    * Completed tasks:
        * Completed the Sprint 3 carryover implementation for Tuition Request & Search across Database (Nov 26), Frontend, and Backend (Nov 27).
        * Completed B4 (C4 Level 1 System Context Diagram & Explanation) (Nov 28).
        * Completed C2 (C4 Level 3 Component Map for Tuition Request & Search) (Nov 28).

    * In-progress / To-do Tasks:
        * Complete E1 (In Progress): Finalize Spec Kit artifacts for the Tuition Request & Search module.
        * Complete Weekly Report Week 1 (In Progress): Consolidate Week 1 progress and attach Notion task-board evidence.
        * D2 & X6: Compare the deployment diagram against the running staging environment and execute the staging smoke test.
        * E3 & E6: Run end-to-end tests for Tuition Request & Search and record the narrated demo video.
        * Weekly Report Week 2 & Sprint Report: Prepare the Week 2 weekly report and Sprint 4 Review Report.

    * Issues / Obstacles:
        * Ensuring alignment between the Tuition Request & Search Spec Kit artifacts, shared database constraints, and the C4 architecture diagrams required extra verification with teammates, which is progressing smoothly.

## Actions
- All members: Keep Notion task statuses and completion dates updated daily and submit peer reviews promptly to avoid bottlenecks in Week 2.
- Quang Hiển: Prioritize completing X2 (RLS audit), C1, D1, and the C4 Level 3 integration so staging verification (D2, X6) can proceed early next week.
- Trọng Nhân: Complete X3 (AI Chatbot integration) and prepare for cross-module data verification (E5) and PA4 documentation review (F3).
- Thúy Hiền: Finalize Use-Case revisions, B1, E2/E4, X4 (AI Tutor CV), and X5 (Email Notifications) ahead of demo recording (E7).
- Anh Võ: Finish E1 (Tuition Spec Kit artifacts) and Weekly Report Week 1, then move into E3 (end-to-end testing), D2/X6 (staging verification), and E6 (demo recording).

## Summary of the meeting
During Week 1 of Sprint 4 (PA4), the team successfully cleared the major implementation carryover from Sprint 3 across all modules: shared database schema finalization (X1), Build 1 integration and stabilization, and the database/backend/frontend foundations for Tutor Profile & Schedule, Tuition Request & Search, and Managing & Insurance. The team also completed key architecture deliverables including B2, B4, C2, C3, and C4. In Week 2, focus shifts to finishing the remaining architecture diagrams (B1, B3, C1, D1), RLS security auditing (X2), AI and email integrations (X3–X5), end-to-end and staging verification (D2, E3–E5, X6), demo recordings (E6–E7), and final PA4 packaging.

---

## Notion Task Evidence

![Notion task evidence: Sprint 4 PA4 Week 1 tasks](../../images/pa4-evidences/evidence_weekly_report_1.jpg)

*Figure 1: Notion PA4 task board capturing completed, in-progress, and upcoming tasks at the end of Sprint 4 Week 1.*
