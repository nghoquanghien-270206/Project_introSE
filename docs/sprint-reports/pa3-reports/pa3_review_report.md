=========== 21/11, Sprint 3 ===============
# Sprint 3 review 

## Attendees

* **Team members present:**
  * Nguyễn Thúy Hiền (Team Leader / BA Lead)
  * Nguyễn Trần Trọng Nhân (Research & UI/UX Lead)
  * Nguyễn Hồ Quang Hiển (Technical & DevOps Lead)
  * Ức Nguyễn Anh Võ (Product & Proposal Lead)
* **Team members absent:** None

# Status Report

## Review of Completed Deliverables

The team evaluated all target deliverables of Sprint 3 (PA3) against the project Definition of Done (DoD):

* **Project Plan & Vision Document Revisions (`project_plan.md`, `vision_document.md`, `Changes.md`):** Updated project plan schedules and vision document workflows based on TA and peer review feedback. Standardized the paid verification trial lesson policy (counted as official lesson 1 to verify genuine class authenticity and protect tutor rights), clarified the 24-hour schedule reporting window, and synchronized the 30-day class insurance model.
* **Use-Case Model & Detailed Specifications (`use_case_model.md`, `use_case_diagrams.md`, `tuition_request_search_specifications.md`, `tutor-profile-and-schedule-specifications.md`):** Delivered complete Use-Case diagrams across all core system packages. Authored extensive, detailed Use-Case specifications covering 4 core sub-systems: Multi-Criteria Search & Filter (`UC-SRCH-01`), Tutor Profile & Verified Ratings (`UC-SRCH-02`), Tuition Request Posting with Dual Scheduling (`UC-REQ-01` & `UC-REQ-02`), and Candidate Queue & Trial Reserve Protocol (`UC-REQ-03`).
* **High-Fidelity Interactive Prototype & Visual Evidence (`prototype_tuition_request_search.html`, 22+ PNG Mockups):** Fully functional single-page interactive prototype featuring role switching (Learner vs. Tutor), multi-criteria filters (subject, grade, gender, salary tier, city) with dynamic sorting, dual-mode schedule pickers (fixed recurring days with independent daily hours vs. 7x3 flexible free slots), candidate reserve queue management, and tutor teaching schedules without intrusive alert popups. Captured 22 high-resolution screenshots illustrating all success, edge, and validation cases.
* **First End-to-End Implementation via Spec Kit (`/src`):** Successfully executed the Spec-Driven Development (SDD) pipeline in Spec Kit to produce specifications, plans, and task breakdowns for Functional Group 1 (Authentication, Role Selection, and Tuition Request publishing) connected to a Supabase database instance.
* **Demo Video & Verification (`DEMO-01`):** Recorded and published a narrated video demo walking through the analysis artifacts, interactive prototype flows, and implemented codebase.
* **Scrum Management & Compliance:** Synchronized Notion sprint board, documented weekly scrum logs, and formatted comprehensive AI prompt logs.

---

## Sprint Evaluation

### What Went Well
* **High-Quality Analysis & Specification Artifacts:** The produced Use-Case specifications and interactive HTML prototypes went well beyond static wireframes, providing comprehensive coverage of complex business rules (e.g., Trial Reserve Protocol, dual scheduling modes, 24-hour reporting obligations).
* **Automated Visual Verification:** Developing automated headless Chrome scripts enabled rapid generation and continuous re-verification of 22 visual test cases, ensuring zero broken image links and immediate feedback on UI changes.
* **Team Resilience & Collaborative Spirit:** Despite significant mid-sprint technical hurdles and integration friction, team members maintained close communication to resolve blockers and complete all target deliverables before the deadline.
* **Strict Git Discipline on Production Branches:** The team strictly adhered to feature branch workflows (`docs/*`, `feat/*`), conducting peer reviews and avoiding unauthorized direct pushes to `main`.

### What Went Wrong
* **Imbalanced Workload Distribution & Poor Estimation of Task Complexity ("Độ nặng của task"):**
  * The sprint planning heavily underestimated the actual technical weight of development and detailed specification tasks. A disproportionate amount of heavy development (Supabase database setup, API routes, Spec Kit orchestration, Next.js frontend pages) was loaded onto a single developer (`Quang Hiển`), while extensive specification drafting and mockups were loaded onto `Anh Võ`.
  * Tasks initially estimated as minor backlog items expanded into massive multi-day efforts, leaving little margin for error.
* **Significant Deadline Delays (Trễ deadline):**
  * Because task complexity was misjudged, the internal code freeze milestone planned for **19/11/2026** was severely missed.
  * Development and specification revisions spilled over into the final 48 hours of the sprint, cascading into intense time crunches for demo video recording, cross-reviewing, and packaging.
* **Database & Frontend Integration Conflicts (Bị conflict database, frontend):**
  * Development of the Supabase database schema and migrations proceeded in parallel with frontend Next.js component creation without a prior, strictly synchronized TypeScript data contract.
  * Mismatches in naming conventions, status enum values (e.g., `In_Trial`, `Assigned`, `Closed`), and relational foreign keys caused severe schema divergence, runtime deserialization errors, and git merge conflicts when integrating frontend components with database queries.
* **Lags in Real-Time Status Updates:**
  * Some members delayed updating task states on the Notion board during high-stress development stretches, making it difficult for the Team Leader to gauge the exact progress percentage of downstream dependent tasks.

---

### What Problems and What Caused the Problems

* **Problem 1: Significant Deadline Slippage Caused by Imbalanced Task Allocation and Underestimation of Task Complexity.**
  * *Description:* Tasks `DEV-01` (End-to-End Implementation) and `UC-02` (Use-Case Specifications) required more than double their planned story points, pushing final integration past the planned 19/11 code freeze and causing high-stress crunch during the final sprint days.
  * *Root Cause:* During Sprint 3 planning, tasks were assigned based on high-level titles without conducting a granular technical breakdown. Full-stack development was treated as a single monolithic item rather than being decomposed into discrete subtasks (schema migration, authentication hooks, form validation, error states). Furthermore, team members' individual capacity and the hidden cognitive load of adapting dual scheduling logic were not properly factored in.

* **Problem 2: Data Model and Component Merge Conflicts Between Database and Frontend.**
  * *Description:* Multiple pull requests encountered merge conflicts and runtime type mismatches between frontend form payloads and Supabase database columns, requiring emergency refactoring hours before submission.
  * *Root Cause:* Lack of an initial "Contract-First" development agreement. The frontend author and database author worked from independent assumptions regarding data structures (e.g., how recurring schedule arrays and user role IDs were represented in JSON/relational formats). Changes made to the database schema were not proactively broadcasted, leading to silent integration breakage.

---

### What Can Be Done Differently in the Next Sprint (Sprint 4)

* **Decompose Backlog Items into Granular Subtasks ($\le$ 5 Story Points / 8 Hours):**
  * In Sprint 4 planning, no backlog item shall be assigned as a monolithic full-stack task. Every implementation feature must be broken down into separate, manageable sub-cards: Data Model / Migration, Backend API Route, Frontend UI & State, and Unit / Integration Tests.
* **Adopt Pair Programming & Balanced Task Loading:**
  * Cross-assign technical tasks so that complex features (such as VietQR automated payment generation and 30-Day Insurance arbitration) are co-developed by two members, avoiding single-point-of-failure bottlenecks.
* **Enforce Contract-First Development & Pre-Migration Schema Freezes:**
  * Before writing code in Sprint 4, the team must collaboratively author and freeze shared TypeScript interfaces (`types/models.ts`) and API payloads. Any subsequent database schema change must be approved in a dedicated 15-minute architecture standup.
* **Re-establish a Hard 72-Hour Internal Code Freeze:**
  * Enforce code freeze 72 hours before the final PA4 submission deadline, reserving the remaining time strictly for regression testing, cross-browser verification, and relaxed video recording.

---

### Lessons Learned

* **Task size must reflect integration complexity, not just visual layout:** A feature that appears straightforward on a mockup often involves complex validation rules, asynchronous network states, and relational constraints that take 3x longer to implement than initially estimated.
* **Independent development without continuous contract synchronization creates compounding debt:** Working in silos across frontend and database layers without a shared data dictionary inevitably produces integration blockers that wipe out any perceived time savings.
* **Early warning systems are vital:** When a team member recognizes that a task's true complexity exceeds the initial estimate, escalating the issue immediately during daily standups allows the team to re-balance workload before deadlines are compromised.

---

## Immediate Actions & Handover

* Package all validated PA3 deliverables (specifications, diagrams, prototype, Spec Kit artifacts, and video demo link) into `PA3-Group10.zip` for final Moodle submission.
* Convene the **Sprint 4 Planning Meeting on 22/11/2026** to conduct retrospective adjustments, balance backlog assignments, and kick off the next development cycle.
