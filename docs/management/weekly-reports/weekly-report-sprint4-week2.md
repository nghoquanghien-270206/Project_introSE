=========== 05/12, Sprint 4 — Week 2 ===============
## Team members present:
- Nguyễn Trần Trọng Nhân
- Nguyễn Thúy Hiền
- Nguyễn Hồ Quang Hiển
- Ức Nguyễn Anh Võ

## Team members absent:
None

## Status reports:
During Week 2 of Sprint 4 (01/12–05/12/2026), all four team members completed and merged their remaining PA4 implementation, architecture, specification, testing, and demo deliverables into `main`, clearing every carryover item from Week 1.

* Nguyễn Trần Trọng Nhân
    * Completed tasks:
        * Finalized review and merged Tutor Onboarding, Academic Verification & Schedule carryover, `B2` (Backend, Database, Authentication & Storage Inventory), and `C3` (Tutor Profile, Verification & Schedule C4 Level 3 Component Map).
        * Completed and merged `X3`: Consult AI Smart Search Assistant (`UC-24`) across frontend and backend with domain guardrails and tests.
        * Implemented and merged `UC-09.2` Tutor Suspension & Reinstatement (Migration #16, Admin portal UI, suspension referral handling, and RLS/RPC audit coverage) plus hotfixes for Tutor onboarding and non-admin field isolation.
        * Updated Tutor specifications, policy documentation, PA4 changelogs (`change-tutor-profile-academic-verification-and-schedule-specifications.md`, `changes-ai-search-spec-prototype.md`, `F2`, `F3`), and took over recording the narrated AI Chatbot demo video (`E7`).

    * To-do Tasks:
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
        * Sprint 5 (PA5): Support cross-module end-to-end testing between `UC-16` Admin selection and `UC-18` payment handoff, polish any remaining UI edge cases, and maintain PA5 specification change logs for any revisions relative to PA4.

    * Issues/Obstacles:
        * Discovering the PostgreSQL column-level `INSERT` grant mismatch on `class_applications.status` during live testing required a targeted backend bugfix and regression test late in Week 2; aligning all PA4 spec changelogs strictly against the PA3 baseline also required careful cross-checking.

## Actions
- All members: Confirm all final PA4 deliverables, demo recordings (`E6`, `E7`), AI usage logs (`F1`), and PDF exports are included in the final PA4 submission package (`F4`).
- Quang Hiển: Complete final Git log audit and package `PA4-Group10.zip` (`F4`), and coordinate shared Supabase rollout of Migration #16.
- Trọng Nhân & Thúy Hiền: Finalize PA4 documentation consistency review (`F3`), Scrum evidence consolidation (`F2`), and Project Plan / AI usage log sign-off (`F1`).
- Anh Võ: Finalize Week 2 Weekly Report, Sprint 4 Summary Report, and `E6` Tuition narrated demo submission.

## Summary of the meeting
During Week 2 of Sprint 4 (01/12–05/12/2026), the team cleared every Week 1 carryover item and completed all PA4 tasks tracked on the Notion board. Key merged milestones include the full-stack Tuition Request & Search module, Admin candidate selection transfer (`UC-16`, Migration #15), Tutor Onboarding & Suspension (`UC-07`–`UC-11`, `UC-09.2`, Migration #16), Consult AI Smart Search Assistant (`UC-24`), AI Tutor CV Generator (`UC-25`, Migration #14), Managing & Insurance Spec Kit and `UC-22` referral integration, all C4 Levels 1–3 and Deployment architecture documents (`B1`–`B4`, `C1`–`C4`, `D1`–`D2`), PA3→PA4 specification changelogs, narrated demos (`E6`–`E7`), and final PA4 management reports.

---

## Notion Task Evidence

![Notion task evidence: Sprint 4 PA4 Week 2 tasks (Part 1)](../../images/pa4-evidences/evidence_weekly_report_2_part1.jpg)

*Figure 1: Notion PA4 task board snapshot (Part 1, captured 05/12/2026) showing completed PA4 architecture, specification, and implementation tasks.*

![Notion task evidence: Sprint 4 PA4 Week 2 tasks (Part 2)](../../images/pa4-evidences/evidence_weekly_report_2_part2.jpg)

*Figure 2: Notion PA4 task board snapshot (Part 2, captured 05/12/2026) showing completed PA4 verification, demo, reporting, and stabilization tasks.*
