=========== 19/10, Sprint 1 ===============
# Sprint 2 review 
## Attendees

* **Team members present:**
  * Nguyễn Thúy Hiền (Team Leader / BA Lead)
  * Nguyễn Trần Trọng Nhân (Research & UI/UX Lead)
  * Nguyễn Hồ Quang Hiển (Technical & DevOps Lead)
  * Ức Nguyễn Anh Võ (Product & Proposal Lead)
* **Team members absent:** None
# Status Report

## Review of Completed Deliverables

The team evaluated all target deliverables of Sprint 2 (PA2) against the project Definition of Done (DoD):

* **Project Plan (`project_plan.md`):** Completed Sections 1 through 4, establishing realistic 5-sprint cadences, detailed Sprint 2 task matrices, risk contingency tables, and 5 phased build baselines (v0.1 to v1.0).
* **Vision Document (`vision_document.md`):** Finalized problem and position statements, detailed descriptions for all 9 core functional features, established 2 critical user workflows in Mermaid syntax, and defined measurable non-functional metrics (NFRs).
* **Spec Kit Setup (`/src`):** Successfully initialized Spec Kit within the `/src` folder, configured environment boundaries, generated `constitution.md` with architectural guardrails, and collected self-learning evidence across all 4 team members.
* **Management & Compliance:** Consolidated meeting logs, synchronized Notion tasks, and strictly structured AI usage records.
## Sprint Evaluation

### What Went Well
* **Clear Task Ownership:** Assigning single authors and separate reviewers per task minimized overlapping efforts and ensured high-quality peer review.
* **Early Spec Kit Onboarding:** Team members watched tutorials in parallel, which helped demystify Spec-Driven Development (SDD) early on.
* **Proactive Prototyping:** Generating early UI mockups and validating Use Cases saved substantial coordination time between the BA and UI roles.
* **Strict Git Discipline:** No direct commits were made to `main`; team members strictly adhered to feature branch workflows (`docs/*`, `setup/*`).

### What Went Wrong
* **Initial Diagramming Roadblocks:** Generating Mermaid syntax for complex dual-role switching and insurance refund loops took longer than anticipated.
* **CLI Environment Friction:** Setting up the Spec Kit CLI tools on mixed operating systems (Windows and macOS) encountered minor pathing issues before being constrained properly inside `/src`.
* **Notion Task Logging Lags:** Some task status updates were moved late during the mid-sprint, requiring reminders from the Team Leader.

### What Problems and What Caused the Problems
* **Problem 1:** Initial confusion over terminology (e.g., distinguishing between Parent and Learner actor roles across documents).
  * *Root Cause:* Legacy terms remaining from early brainstorming in PA1 that were not fully standardized before drafting PA2.
* **Problem 2:** Uncertainty regarding how many test cases Spec Kit should generate vs. manual test planning.
  * *Root Cause:* Members had not finished the complete video playlist before discussing the testing strategy.

### What Can Be Done Differently in the Next Sprint (Sprint 3)
* **Enforce Daily Notion Check-ins:** Update Notion task states in real-time rather than right before Scrum sessions.
* **Pre-align Architecture Models:** Hold a short whiteboard session to map the database schema (tables, foreign keys) before writing Spec Kit prompts.
* **Set Mid-Sprint Code Freezes:** For Sprint 3's implementation task, enforce code freeze 48 hours before submission to allow ample time for video demo recording.

### Lessons Learned
* Writing specifications and constitutional guidelines *before* jumping into coding prevents architectural drift and scope creep.
* Quantifying metrics early (such as page speed, concurrent loads) gives clear benchmarks for both development and testing phases.
* AI tools are effective accelerators for formatting and brainstorming, but manual validation is strictly necessary to ensure domain accuracy for Tutor Bridge policies (e.g., VietQR formulas, 30-day insurance).

## Immediate Actions & Handover
* Package the finalized documentation and Spec Kit files into `PA2-Group10.zip` for final Moodle submission.
* Hold the Sprint 3 Planning meeting on 08/11/2026 to officially kick off the PA3 implementation cycle.