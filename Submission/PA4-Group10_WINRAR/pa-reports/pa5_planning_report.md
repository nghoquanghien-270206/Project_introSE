# Sprint 5 Planning Meeting
> **Meeting Date:** 05/12/2026 | **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

## Attendees

* **Team members present:**
  * Nguyễn Thúy Hiền (Team Leader / BA Lead)
  * Nguyễn Trần Trọng Nhân (Research & UI/UX Lead)
  * Nguyễn Hồ Quang Hiển (Technical & DevOps Lead)
  * Ức Nguyễn Anh Võ (Product & Proposal Lead)
* **Team members absent:** None

---

# Status Report & Sprint 4 Retrospective

During the final review of Sprint 4 (PA4), the team evaluated the completion of both mandatory deliverables and planned integration tasks:
- **Mandatory Deliverables:** All core PA4 requirements were completed, including the Revised Use-Case Model & Specifications with `Changes.md` (Part A), Software Architecture Tech Stack & C4 Level 1 System Context Diagram (Part B), C4 Level 2 Container & Level 3 Component Diagrams in Mermaid (Part C), Deployment Diagram mapping Vercel and Supabase infrastructure (Part D), Full-Stack End-to-End Implementation of Functional Groups via Spec Kit—covering Tuition Requests & Search, Managing & 30-Day Insurance, and the `UC-22 → UC-09.2` severe-violation suspension referral handoff—with two narrated YouTube demo videos (Tuition Request & Search and AI Smart Consultant Chatbot, Part E), and AI Usage / Weekly Scrum Reports with Notion board evidence (Part F).
- **Completed Extra Work:** The team finalized the unified 16-migration Supabase database foundation (`X1`), completed the Row-Level Security & authorization audit (`X2`), delivered the AI Smart Search Assistant with domain guardrails (`X3`), delivered the AI Tutor CV Generator (`X4`), and configured live staging infrastructure on Vercel (`tutorbridge-web`, `tutorbridge-api`) and Supabase (`D1`/`D2`).
- **Lessons Learned & Scope Realignment:** Coordinating cross-module database migrations, Spec Kit artifacts, architecture synchronization, and peer-review cycles across four parallel branches consumed the majority of Sprint 4 Week 2. To protect `main` branch stability for the PA4 submission instead of rushing unverified email triggers or incomplete end-to-end test runs at the deadline, the team formally deferred five remaining verification and integration tasks—**`E3` (Tuition E2E testing)**, **`E4` (Insurance E2E testing)**, **`E5` (cross-flow data consistency verification)**, **`X5` (shared Email Notifications service)**, and **`X6` (staging smoke test)**—and rolled them directly into the Sprint 5 Extra Work backlog.

---

## Sprint Goal & Objectives

* Successfully deliver all requirements for **Sprint 5 - PA5 (06/12/2026 – 19/12/2026)**:
  * **1. Mandatory PA5 Deliverables:**
    * **Part A - Test Plan & Test Cases (30 points):** Write a formal Test Plan (objectives, scope, features, environment/tools, schedule, entry/exit criteria), review and refine previously generated Spec Kit test cases, design at least 50 functional test cases across at least 5 use cases (minimum 10 per use case, including AI-powered features), run all tests with documented Pass/Fail actual results, and write structured Bug Reports linked to any discovered defects.
    * **Part B - Final Product Live Demo (110 points):** Conduct a 15-minute live demonstration of the complete working website (no slides required) with every team member presenting—covering a 1–2 minute introduction, 10–12 minutes of live end-to-end user journeys, and a 2–3 minute technical overview referencing C4 diagrams and Spec Kit.
    * **Part C - Reflective Report (20 points):** Write team reflections (what went well and challenges faced), Spec Kit feedback, AI coding tools review, constructive SDLC improvement suggestions, and individual student reflections (3–5 sentences per member).
    * **Part D - Final Submission:** Review and update all documents from PA1 to PA5 to match the final product state, export Markdown and PDF pairs, verify clean source code and Spec Kit/test/AI artifacts plus Git log, and pack everything into `PA5-Group10.zip`.
  * **2. Extra Testing, Integration & Demo Prep (Incorporating Carryover Work from Sprint 4):**
    * **`E3` — End-to-End Testing (Tuition) *(Rollover from PA4)*:** Execute full end-to-end verification across Tuition Request posting, class search/filtering, applications, and candidate selection workflows.
    * **`E4` — End-to-End Testing (Insurance) *(Rollover from PA4)*:** Execute full end-to-end verification across schedule reporting (`UC-17a`), continuation & brokerage fee settlement (`UC-17b`/`UC-18`), 30-day insurance & manual refund arbitration (`UC-19`/`UC-21`/`UC-22`), and `UC-22 → UC-09.2` referral handoff.
    * **`E5` — Cross-Flow Data Consistency Check *(Rollover from PA4)*:** Verify shared data integrity, RLS boundaries, and state transitions across Tuition, Tutor, and Insurance workflows.
    * **`X5` — Email Notifications (Booking, Payment & Class Matching) *(Rollover from PA4)*:** Complete, verify, and integrate the shared transactional email service covering booking confirmations, verified payment/manual refund notifications, deduplication logging, error handling, and tutor class-matching alerts.
    * **`X6` — Staging Smoke Test *(Rollover from PA4)*:** Execute end-to-end smoke testing on the live Vercel (`tutorbridge-web`, `tutorbridge-api`) and Supabase staging environment to validate production readiness.
    * **Test AI Edge Cases:** Stress-test the AI Smart Search Chatbot (`UC-24`) and AI Tutor CV Generator (`UC-25`) to check for wrong answers, hallucinations, PII leakage, or breaches of tutoring topic guardrails.
    * **Practice the Demo:** Rehearse the 15-minute live presentation together with realistic seeded demo accounts and data so all members transition smoothly and nobody gets stuck.
    * **Fix UI Bugs:** Inspect mobile screens (`390px`), tablet/desktop viewports, and fix CSS display, alignment, or responsive layout bugs prior to the final build freeze.

---

## Backlog Item Identification & Prioritization

The team analyzed the PA5 grading criteria (160 points total) together with the Sprint 4 carryover items and categorized tasks into three priority levels:

1. **High Priority (PA4 Carryover Stabilization, Test Plan & 50+ Functional Test Execution — Build 3 by 12/12/2026):**
   * Finalize and merge `X5` (shared Email Notifications service) so all transactional and matching notification hooks are operational before Release Candidate freeze.
   * Execute PA4 carryover verification tasks (`E3`, `E4`, `E5`, `X6`) to confirm end-to-end integrity across all 9 functional groups and live staging infrastructure.
   * Author the formal Test Plan, thoroughly review and refine Spec Kit-generated test cases (ensuring zero unvalidated auto-generated artifacts), design at least 50 functional test cases across ≥5 use cases (including AI features), execute all tests against **Build 3 (Release Candidate)**, and record linked Bug Reports.

2. **Medium Priority (AI/UI Hardening, Live Demo Rehearsal, Reflective Report & Final Packaging — Build 4 by 18/12/2026):**
   * Run adversarial edge-case testing on AI features (`UC-24` chatbot guardrails and `UC-25` CV generation) and resolve all reported UI/mobile CSS defects from test execution.
   * Prepare the 15-minute live demo script, seed clean demonstration data, and hold full-team timed rehearsals ensuring every member speaks and showcases their owned features.
   * Complete the Reflective Report (team, Spec Kit, AI tools, SDLC feedback, and individual reflections) and synchronize all PA1–PA5 documents into `PA5-Group10.zip`.

3. **Ongoing Tracking:**
   * Daily Notion task board updates with Sprint 5 progress screenshots for Weekly Reports.
   * Continuous AI usage prompt/evidence logging and Git commit hygiene across all branches.

---

## Task Assignment on Sprint 5

| Task ID | Task Description | Assignee (Author) | Reviewer | Deadline |
| :---: | :--- | :---: | :---: | :---: |
| **X5** | **Extra (PA4 Rollover):** Email Notifications — Complete, test & integrate shared transactional email service (Booking, Payment & Class Matching) | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | 09/12/2026 |
| **E3** | **Extra (PA4 Rollover):** Test end-to-end Tuition Request, Search, Application & Candidate Selection flows | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | 10/12/2026 |
| **E4** | **Extra (PA4 Rollover):** Test end-to-end Managing, Schedule Reporting & 30-Day Insurance flows (incl. `UC-22 → UC-09.2`) | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | 10/12/2026 |
| **E5** | **Extra (PA4 Rollover):** Verify cross-flow data consistency, shared state transitions & RLS isolation across Tuition, Tutor & Insurance | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | 11/12/2026 |
| **X6** | **Extra (PA4 Rollover):** Execute full staging smoke test on live Vercel (`tutorbridge-web`, `tutorbridge-api`) & Supabase | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 10/12/2026 |
| **QA-01** | **Part A:** Write formal Test Plan (objectives, scope, features to test, environment/tools, schedule, responsibilities, entry/exit criteria) | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 10/12/2026 |
| **QA-02** | **Part A:** Review & refine Spec Kit test cases and design 50+ functional test cases (≥5 use cases × ≥10 cases, covering AI features) | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | 12/12/2026 |
| **QA-03** | **Part A:** Execute all 50+ test cases on Build 3 Release Candidate, document Pass/Fail results, and file linked Bug Reports with summary metrics | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | 14/12/2026 |
| **AI-03** | **Extra:** Test AI edge cases — validate AI Chatbot (`UC-24`) & AI CV (`UC-25`) against wrong answers, hallucinations & topic guardrail violations | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | 13/12/2026 |
| **UI-01** | **Extra:** Fix UI bugs — audit mobile screens (`390px`) & responsive CSS display issues, and resolve defects logged in `QA-03` | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | 16/12/2026 |
| **DEMO-04** | **Part B & Extra:** Prepare demo scenarios, seed stable demo dataset, and practice the 15-minute live demo together (all 4 members presenting) | Nguyễn Hồ Quang Hiển (Lead, All Members) | All Members | 17/12/2026 |
| **REF-01** | **Part C:** Write Reflective Report (team experience, Spec Kit evaluation, AI tools review, SDLC feedback & 3–5 sentence individual reflections) | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | 17/12/2026 |
| **DOC-05** | **Part D:** Review & update all PA1–PA5 documents for consistency with final Build 4 codebase, refresh `Changes.md` & export PDFs | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | 18/12/2026 |
| **MGT-03** | **Part D / Scrum:** Document Sprint 5 Weekly Scrum Reports, Sprint 5 Review Report & Notion task-board screenshots | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | 18/12/2026 |
| **PKG-03** | **Part D:** Consolidate final AI Usage Report, export full Git log, clean build artifacts (`node_modules`, `.venv`, `.next`) & package `PA5-Group10.zip` | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | 19/12/2026 |

---

## 5. Planning Summary & Action

* **Agreements:**
  * **Carryover-First Stabilization (Build 3 Milestone):** All five PA4 carryover tasks (`X5`, `E3`, `E4`, `E5`, `X6`) must be completed and merged before the **Build 3 (Release Candidate)** cutoff on **12/12/2026** so that full functional test execution (`QA-03`) runs against a complete, integrated system.
  * **Zero Blind Test Submission:** Every previously generated Spec Kit test case must be manually reviewed, refined for edge cases, and executed with authentic Pass/Fail results and linked Bug Reports (even for bugs discovered and fixed prior to the final run).
  * **Build 4 Production Freeze:** Final code freeze for **Build 4 (Final Production Build)** is locked on **18/12/2026**, leaving full buffer for final live demo dress rehearsals and `PA5-Group10.zip` verification.
  * **All-Member Live Demo Standard:** The 15-minute demo focuses strictly on the live working software (no slides), with every member presenting their assigned subsystem and transitions rehearsed beforehand so no technical stalls occur.
  * Every task must be tracked on Notion (*To Do* → *In Progress* → *Done*) with regular screenshots captured for Sprint 5 Weekly Reports.
* **Immediate Next Actions:**
  * Thúy Hiền initializes Sprint 5 cards (including PA4 carryover items) on the Notion board, resumes `X5` email integration (`PR #118`), and drafts the `QA-01` Test Plan outline.
  * Anh Võ begins `E3` end-to-end verification on the Tuition Request & Search flows and prepares the `X6` staging smoke test checklist.
  * Trọng Nhân prepares the cross-flow data consistency matrix (`E5`) and starts auditing Spec Kit-generated test cases across modules for `QA-02`.
  * Quang Hiển verifies the live Vercel + Supabase staging environment configuration ahead of `X5`/`X6`, coordinates cross-module bug triage, and prepares the UI mobile audit checklist (`UI-01`).
