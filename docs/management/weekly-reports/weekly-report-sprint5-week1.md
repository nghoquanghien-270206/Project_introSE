=========== 12/12, Sprint 5 — Week 1 ===============

## Team members present:
- Nguyễn Trần Trọng Nhân
- Nguyễn Hồ Quang Hiển
- Nguyễn Thúy Hiền
- Ức Nguyễn Anh Võ

## Team members absent:
None

## Status reports:
* Nguyễn Trần Trọng Nhân
    * Completed tasks:
        * Worked with Anh Võ on PA5 UI/UX improvements for tutor discovery, the class board, monthly income display, and role-specific homepage layouts (T5-07). The related implementation and follow-up fixes were merged in PRs #141 and #142.
        * Completed I1, the in-app notification task (SCRUM-19, Done on 12/12).
        * Participated in synchronizing the PA5 baseline for specifications, architecture, and shared UI/UX guidelines (T5-06).

    * To-do Tasks:
        * Continue PA5-10 (In Progress, due 15/12): test UC-07–11 and the UC-24 AI Chatbot, check cross-flow data consistency (E5) and UX-11, record results, and fix confirmed defects.
        * Continue PA5-11 (In Progress, due 16/12): update B2/C3 architecture and finalize NFR, Tutor, AI Search, and UI guideline documents.
        * Complete the PA1–PA5 document/PDF/Mermaid cross-check and join the final demo review (PA5-12, due 17/12).
        * Prepare Weekly Report 2 (due 17/12) and support the PA5 test plan and bug report.

    * Issues/Obstacles:
        * The integrated flows still need cross-module test results and a final documentation review before the PA5 submission can be considered complete.

* Nguyễn Hồ Quang Hiển
    * Completed tasks:
        * Supported PA5 integration stabilization, including the shared database and access-control baseline, merged through PR #140.
        * Completed the PA5 baseline synchronization of architecture, specifications, Vision, NFRs, and UI/UX guidelines with the team (T5-06).
        * Worked on direct in-app messaging (UC-20) and verified tutor ratings (UC-23), including database, backend, frontend, and tests. The implementation was merged in PR #143 (T5-08).

    * To-do Tasks:
        * Complete PA5-01 (To Do, due 15/12): merge and deploy the PA5 build to staging with migrations #23–#24 and X5, then test UC-01–06/26 and UC-20.
        * Complete PA5-02 (To Do, due 16/12): update B3/C1, two C4 Level 3 diagrams, D1, X1/X2, and Authentication documents against the final build.
        * Review X5 email notifications with Thúy Hiền and verify the staging configuration before closing that task.
        * Prepare the PA5 Planning Report (To Do, due 14/12), then compile AI usage and Git logs, export PDFs, and package PA5-Group10.zip (PA5-03, due 17/12).

    * Issues/Obstacles:
        * The merged implementation still requires a staging smoke test across the frontend, API, and database before the release candidate can be signed off.

* Nguyễn Thúy Hiền
    * Completed tasks:
        * Revised Managing & Insurance payment, support, dispute, and Admin flows during PA5 integration stabilization. The fixes and synchronized specifications were merged in PR #140.
        * Worked with Quang Hiển on UC-20 direct messaging and UC-23 verified ratings (T5-08), merged in PR #143.
        * Participated in the PA5 baseline synchronization (T5-06).

    * To-do Tasks:
        * Finish Weekly Report 1 (In Progress, due 13/12).
        * Continue X5 email notifications for booking, payment, and class matching (In Progress, due 14/12). PR #118 is still open; finish review and verify actual email delivery on staging.
        * Prepare the PA5 Test Plan and run E4 end-to-end tests for UC-17–23 and UC-25 AI CV (PA5-04, To Do, due 15/12). Record results, defects, and browser coverage; coordinate X5 testing with this work.
        * Update B1/C4 architecture and finalize the Subsystem 4, UC-23, and UC-25 specifications (PA5-05, To Do, due 16/12).
        * Lead the Reflective Report and finalize the PA5 management documents (PA5-06, To Do, due 17/12).

    * Issues/Obstacles:
        * X5 has not yet been verified with a real staging email. E4 also needs recorded end-to-end results on the integrated build; the stabilization merge alone does not complete testing.

* Ức Nguyễn Anh Võ
    * Completed tasks:
        * Worked with Trọng Nhân on the Tuition Request and Search UI, class-board filters, preferred-tutor selection, and role-specific homepage improvements (T5-07), merged in PR #141.
        * Addressed follow-up salary-filter and tutor-avatar moderation issues in PR #142.
        * Participated in the PA5 baseline review and synchronized Tuition-related specifications with the updated implementation.

    * To-do Tasks:
        * Run E3 end-to-end tests for UC-12–16 and direct tutor registration, then run the X6 staging smoke test and document results and defects (PA5-07, To Do, due 15/12).
        * Update B4/C2/D2 architecture and align the Proposal, Vision, and Use-Case Model (PA5-08, To Do, due 16/12).
        * Prepare staging demo data and the 15-minute live-demo script, then join the four-person rehearsal (PA5-09, To Do, due 17/12).
        * Prepare the PA5 Review Report (To Do, due 17/12).

    * Issues/Obstacles:
        * E3, X6, and the live demo depend on a stable staging deployment and prepared test data.

## Actions
- All members: Finish the PA5 Test Plan with at least 50 functional test cases, run the cases on the integrated build, record browser coverage and defects, and update task statuses as work is completed.
- Trọng Nhân: Test Tutor and AI Chatbot flows, verify cross-module data consistency (E5), complete the document cross-check, and prepare Weekly Report 2.
- Quang Hiển: Verify staging and migration readiness, finalize architecture/Auth documentation, review X5, and prepare the planning report and submission package.
- Thúy Hiền: Complete X5 review and a real staging email test, run Insurance/AI CV end-to-end tests (E4), finalize Subsystem 4 documentation, and lead the Reflective Report.
- Anh Võ: Run Tuition end-to-end tests (E3) and the staging smoke test (X6), finish Vision/Use-Case Model alignment, and coordinate the 15-minute live-demo rehearsal.

## Summary of the meeting
During Week 1 of Sprint 5 (06/12/2026 – 12/12/2026), the team merged the PA5 integration stabilization work, improved the Tuition and role-specific UI, and added direct messaging and verified tutor ratings. I1 in-app notifications were completed. X5 email notifications, Nhân's PA5-10/PA5-11 work, and Weekly Report 1 remained in progress at the 12/12 meeting. The other PA5 testing, documentation, staging, demo, and reporting tasks were scheduled for 14–17/12. The next priority is to complete those tasks, fix defects found on the integrated build, and prepare the final submission.
