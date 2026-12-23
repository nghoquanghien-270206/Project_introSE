# Project Plan: TutorBridge
> **Author:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Trần Trọng Nhân, Nguyễn Hồ Quang Hiển, Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

---

# 1. Introduction
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

TutorBridge is a web-based platform that connects parents and students with verified tutors, supporting tutor search, tuition requests, class assignment, schedule reporting, and teaching arrangements.

> **PA5 final revision note:** Synchronized with the finalized PA5 codebase (**29** SQL migrations, **33** base tables, **5** views, **17** FastAPI routers / **95** endpoints, **37** Next.js App Router pages, **9** Spec Kits `001`–`009`), live Dual-Channel Notifications (`I1` In-App Bell + `X5` transactional email), completed `UC-20` Direct In-App Messaging and `UC-23` Verified Ratings & Featured Tutors, consolidated functional QA (`146/146` Pass, `37/37` defects Closed), and the PA5 Reflective Report.

This Project Plan serves as a management guide for the project throughout 5 Sprints. It defines the development schedule, task assignments and team responsibilities, and risk management strategies to ensure effective coordination and timely project completion.

# 2. Project Overview
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

## 2.1. Project Purpose, Scope and Objectives
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

### 2.1.1. Project Purpose

The purpose of TutorBridge is to provide an online platform that connects parents and students with verified tutors. It brings tutor profiles, tuition requests, class applications, payment and assignment, schedule reporting, and support into one platform.

### 2.1.2. Project Scope

The project covers the nine functional groups in the current [Vision Document](../vision_document/vision_document.md), §5.1:

- **Authentication and dual-role switching (§5.1.1):** Provide a public landing page, Email & Password registration with six-digit Email OTP, Google sign-in, password recovery, account management, and Learner/Tutor Mode switching for verified tutors.
- **Tutor onboarding and academic verification (§5.1.2):** Collect applicant and teaching information with identity and qualification evidence. Administrators approve profiles before publication; reviewed profile changes require approval. Tutor profiles do not contain a tuition field.
- **Multi-criteria search and class board (§5.1.3):** Let learners search approved tutor profiles without price filtering, post tuition requests with tuition per session and a fixed or flexible schedule, and track applicant status read-only. Administrators review the applicant queue (`/admin?view=selections`, distinct from credential verification) and select one verified, non-suspended Tutor; selection does not assign the class.
- **Class confirmation, schedule reporting, and assignment (§5.1.4):** After payment verification releases contact details, tutors report the required recurring schedule and, for postpaid classes, the first paid trial date and time. Prepaid classes are assigned after timely full payment; postpaid classes are assigned only after timely full fee settlement following the trial. Trial coordination occurs directly, without an in-app booking flow.
- **Fee settlement and 30-day class insurance (§5.1.5):** Calculate brokerage fees from the four-week tuition estimate. During the pilot, offer eligible tutors 30% prepaid or 35% postpaid with a separate 100,000 VND deposit; later new commitments use 35% prepaid. Use SePay payment QR codes and incoming-transfer reconciliation. Administrators handle eligible deposit returns and insurance refunds by manual bank transfer with a recorded reference and private proof. The 30-day insurance clock starts at the first paid lesson actually taught (not assignment alone).
- **Direct in-app messaging (§5.1.6):** Allow officially assigned learners and tutors (strictly after verified full brokerage fee settlement) to exchange text-only messages (`1–2,000` characters), excluding Administrators from private threads and deleting conversation records if the class is cancelled. *(PA5 final delivery: fully implemented end-to-end across database RLS, `/api/messages/*`, bottom-right Floating Chat Dock, and `/messages`, including per-participant read/pin/mute/hide controls and hard deletion on class cancellation.)*
- **Dispute support center (§5.1.7):** Accept support and refund tickets with evidence; let Administrators review decisions, escalate severe verified tutor violations to suspension review (`UC-22 -> UC-09.2`), and record manual payouts and resolution notices.
- **Verified ratings and reputation (§5.1.8):** Open 1-to-5 star ratings and written reviews strictly upon official `Assigned` status (not after trial lessons) for a 30-day submission window, editable within 7 days, with partially masked public Learner names, revocation/exclusion on class cancellation, and `Featured Tutor` awarded at `>= 1` valid review and average `>= 4.00`. *(PA5 final delivery: fully implemented end-to-end across `/api/reviews/*`, `/bookings/[engagementId]/review`, Google Maps-style public profile summaries on `/tutors/[id]`, role-prefix-preserving name masking, and Featured-first ordering on `/tutors`.)*
- **AI Smart Consultant and CV Assistant (§5.1.9):** Let learners search verified tutors or ask platform-policy questions through an AI chat assistant. Let verified tutors generate and download a PNG CV from approved profile information, subject to the Vision Document's privacy rules, up to three **successful** generations across distinct layouts (failed attempts consume zero quota), previous/next version browsing, and unlimited PNG downloads.

Live outbound email on staging runs via Supabase Auth for 6-digit Email OTP verification and password recovery, together with active Dual-Channel business notifications (`I1` In-App Notification Bell and `X5` transactional email across `UC-09`/`UC-09.2`, `UC-14`, `UC-16`, `UC-17a`/`18`/`21`/`22`). Payment reconciliation supports both live SePay webhooks and non-production sandbox simulation (`PAYMENT_PROVIDER_MODE=sandbox` on dev/staging). The staging frontend (`tutorbridge-web`) and API (`tutorbridge-api`) use separate Vercel projects; Supabase provides authentication, PostgreSQL, and object storage. The project has completed all five Sprints, with the final task statuses recorded in the task tables below.

### 2.1.3. Project Objectives

The main objectives of Tutor Bridge are:

1. Develop a functional web platform that connects parents, students, and tutors.  
2. Provide tools for verified tutor profiles, tutor and class search, tuition requests, class assignment, and schedule reporting.
3. Implement the core system functionalities using Spec Kit and the selected technology stack.  
4. Integrate AI-powered features to improve the user experience and support tutors.  
5. Test and improve the system throughout the development process to ensure that the final product is ready for the PA5 demonstration.

## 2.2. Assumptions and Constraints
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

### 2.2.1. Assumptions

The project is developed based on the following assumptions:

- Team members will participate in assigned tasks and complete their responsibilities according to the agreed schedule.  
- Users have access to an internet connection and a compatible web browser.  
- Parents, students, and tutors can provide the necessary information to use the platform.  
- The team can access and use the required development tools and services, including GitHub, Spec Kit, Supabase, and Vercel.  
- AI services and Email integration will be available for development and testing when required.

### 2.2.2. Constraints

The project has the following constraints:

- **Time Constraint:** The project must be completed within the semester through five Sprints, from October to December 2026.  
- **Team Constraint:** Development activities must be distributed among four team members with limited time and resources.  
- **Technology Constraint:** The team follows the selected technology stack and uses Spec Kit to support the software development process.  
- **Scope Constraint:** The team must prioritize the required functional groups and complete the planned features before the final PA5 demonstration.  
- **Integration Constraint:** External services such as Supabase, Vercel, AI services, and Email must be properly integrated and tested.

## 2.3. Project Deliverables
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

The project is expected to produce the following deliverables throughout the semester:

| No. | Deliverable | Description | Target Sprint |
| :---: | :---- | :---- | :---: |
| 1 | Project Proposal | Initial project proposal, competitor analysis, and team contract. | Sprint 1 |
| 2 | Project Plan | Project objectives, scope, organization, risk management, schedule, and build plan. | Sprint 2 |
| 3 | Vision Document | Problem statement, product positioning, stakeholders, product features, workflow diagrams, and non-functional requirements. | Sprint 2 |
| 4 | Spec Kit Artifacts | GitHub repository initialized with Spec Kit, including constitution.md and related files. | Sprint 2 |
| 5 | Interactive HTML Prototype | Initial prototype demonstrating screen layouts and user navigation. | Sprint 2 |
| 6 | Revised Project Plan and Vision Document | Updated documents based on TA feedback. | Sprint 3 |
| 7 | Use-Case Model and UI Prototype | Use-case diagrams, detailed specifications, and UI prototype images. | Sprint 3 |
| 8 | Authentication Feature | One implemented functional group with source code and a demonstration video. | Sprint 3 |
| 9 | System Architecture and Deployment Documents | C4 architecture diagrams and deployment diagram. | Sprint 4 |
| 10 | Additional Functional Groups | Two additional implemented functional groups; PA4 demonstration videos cover Tuition Request & Search and AI Smart Consultant Chatbot. | Sprint 4 |
| 11 | AI and External Service Features | AI Smart Consultant and AI CV image generation (Sprint 4); business Email notifications for Booking, Payment & Class Matching (X5) deferred to Sprint 5. | Sprint 4 / Sprint 5 |
| 12 | Test Plan and Bug Reports | Test plan, test cases, deferred E2E/cross-flow/staging checks (E3, E4, E5, X6), testing results, and documented defects. | Sprint 5 |
| 13 | Final Product | Integrated web application with completed functional groups and AI features. | Sprint 5 |
| 14 | Final Project Report | Reflective report, AI usage report, and final project documentation. | Sprint 5 |

# 3. Project Organization
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

## 3.1. Organizational Structure
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

The Tutor Bridge project is developed by a team of four members. The team follows the Scrum methodology, in which members collaborate to plan, execute, review, and improve their work throughout each Sprint.

Each task is assigned to one primary member who is responsible for completing the work. Another member is assigned as a reviewer to check the quality and correctness of the deliverable before submission.

The team uses Notion to manage tasks, track progress, and synchronize deadlines. GitHub is used to manage source code, documentation, and version control.

The team structure is organized as follows:

| Member | Main Responsibility |
| :---- | :---- |
| Nguyễn Thúy Hiền | Project documentation, project scheduling, Sprint coordination, and weekly Scrum reports. |
| Ức Nguyễn Anh Võ | Risk management, problem analysis, stakeholder identification, and product feature documentation. |
| Nguyễn Hồ Quang Hiển | Build planning, repository setup, Spec Kit initialization, and AI usage reporting. |
| Nguyễn Trần Trọng Nhân | Workflow diagrams, non-functional requirements, and Spec Kit training document. |

All members participate in Sprint Planning, Scrum meetings, Sprint Reviews, and the final product demonstration.

## 3.2. Roles and Responsibilities
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

The responsibilities of each team member are described below.

### Nguyễn Thúy Hiền

- Prepare the project introduction and overview.  
- Define the project purpose, scope, objectives, assumptions, and deliverables.  
- Describe the team organization and member responsibilities.  
- Develop and maintain the schedule for all five Sprints.  
- Synchronize project tasks and deadlines with the Notion board.  
- Prepare weekly Scrum reports and document project progress.  
- Review assigned documents and ensure consistency across project deliverables.

### Ức Nguyễn Anh Võ

- Identify and analyze potential project risks.  
- Propose mitigation strategies and contingency plans.  
- Prepare the problem statement and product positioning.  
- Identify stakeholders and target users.  
- Describe product features and their purposes.  
- Review assigned project documentation.

### Nguyễn Hồ Quang Hiển

- Develop the project build plan and define build milestones.  
- Determine the expected contents and testing objectives of each build.  
- Set up the GitHub repository and initialize Spec Kit.  
- Prepare and maintain the project constitution.md file.  
- Collect and document AI tool usage.  
- Prepare Git logs and package the final submission.  
- Review assigned project documentation.

### Nguyễn Trần Trọng Nhân

- Design workflow diagrams using Mermaid.  
- Prepare non-functional requirements.  
- Compile Spec Kit training screenshot evidence from all team members.  
- Review assigned project documents.  
- Support the team in checking technical documentation and consistency between project requirements and implementation plans.

---

## 3.3. Risk Management
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

Software projects always face uncertainties, especially for a student team balancing multiple university courses and new technologies. To keep TutorBridge on schedule and within quality standards, we analyzed four realistic risks and planned practical actions to handle each one.

### 3.3.1. Identified Project Risks

#### 1. Scope Creep (Trying to build too many complex features)

* **Description:** Adding features beyond the Vision Document, such as automatic outgoing bank refunds or unrestricted AI conversations, could delay the required course deliverables.
* **Mitigation:** We define feature boundaries in the Vision Document and follow `constitution.md`. AI supports tutor search and approved-profile CV image generation; SePay handles incoming payment QR codes and reconciliation, while Administrators record manual refund transfers.
* **Contingency:** If an advanced feature takes longer than planned during a sprint, the Team Leader will move it to the backlog and fall back to traditional forms or mock data so core user flows are never blocked.

#### 2. Member Unavailability (Team members getting sick or busy with exams)

* **Description:** Throughout the semester, members may face midterm exams in other courses, sudden personal emergencies, or illness. Because our team has only four members, one absent member can easily delay an entire sprint deliverable.  
* **Mitigation:** All tasks on Notion are broken down into clear, manageable units with a single author and a dedicated peer reviewer, and we run two quick 15-minute Scrum check-ins every week to detect blockers early.  
* **Contingency:** Under our Team Contract, any member who cannot finish a task must notify the group at least 24 hours in advance. The Team Leader will immediately reallocate high-priority tasks to other members so our submission stays on track.

#### 3. Third-Party API Rate Limits and Quotas (AI Service & Supabase Free Tier)

* **Description:** During classroom demos or testing, the configured AI provider may impose request or token limits, and Supabase free-tier quotas may interrupt storage or database operations.
* **Mitigation:** Validate and limit input before AI calls, enforce the CV generation quota, and monitor provider usage. Apply caching or bounded retries only where implemented and verified; record their coverage in the relevant tests.
* **Contingency:** If AI tutor search is unavailable, offer the ordinary tutor search and filters. Show a clear error for other affected actions and allow users to retry when the service recovers.

#### 4. Git Merge Conflicts and Technical Debt

* **Description:** Having four developers working simultaneously on documentation, frontend pages, and backend APIs can lead to severe Git merge conflicts and broken builds right before submission deadlines.  
* **Mitigation:** Nobody is allowed to commit directly to the `main` branch. Every feature or document must use dedicated branches (`docs/*`, `feat/*`, `fix/*`), follow consistent Markdown styling, and pull the latest `main` before starting daily work. Each Pull Request requires at least one approving peer review.  
* **Contingency:** If a messy merge conflict occurs, the two involved members will resolve it together during our weekly 4-hour offline working session, with support from Technical Lead Quang Hiển to safely rebase and test the branch.

### 3.3.2. Risk Analysis Matrix

| Risk ID | Risk Name | Category | Likelihood | Impact | Severity | Mitigation Strategy | Contingency Plan |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **RSK-01** | Scope Creep | Management | Medium | High | **High** | Follow the Vision Document and `constitution.md`; keep AI within tutor search, platform-policy answers, and approved-profile CV image generation. | Move non-essential features to future sprints; use normal forms and filters. |
| **RSK-02** | Member Unavailability | Team / HR | High | Medium | **High** | Break tasks into Notion cards, assign reviewers, and hold two stand-ups per week. | Notify the team in advance; the Team Leader reassigns urgent tasks according to the Team Contract. |
| **RSK-03** | Third-Party API Rate Limits | Technical | Medium | High | **High** | Limit AI input and validate requests; review caching and retry behavior where implemented. | Use normal search filters when AI is unavailable. |
| **RSK-04** | Git Merge Conflicts | Process | High | Medium | **Medium** | Use feature branches and peer review before merging to `main`. | Resolve conflicts with the involved members and Technical Lead. |

---

# 4. Project Plan
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

Our team uses Scrum for the Tutor Bridge project. We follow 5 sprints across the semester, and each sprint takes two weeks. Following the course guide, we do not use RUP phases like Inception or Elaboration.

---

## 4.1. Project Schedule
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

### 4.1.1. Sprint Cadence

We organize the project into 5 sprints. Each sprint matches one project assignment (PA1 to PA5) and lasts two weeks:

| Sprint | Milestone | Start Date | End Date | Duration | Primary Focus & Deliverables | Status |
| :---: | :---: | :---: | :---: | :---: | :---- | :---: |
| **Sprint 1** | **PA1** | **12/10/2026** | **24/10/2026** | 2 weeks | Project Proposal, competitor analysis, Team Contract, Git repository setup. | **Completed** |
| **Sprint 2** | **PA2** | **25/10/2026** | **07/11/2026** | 2 weeks | Project Plan, Vision Document, Spec Kit initialization, Weekly Scrum Reports. | **Completed** |
| **Sprint 3** | **PA3** | **08/11/2026** | **21/11/2026** | 2 weeks | Use-Case Modeling, Use-Case Specification, UI Prototype, database schema, and core web implementation via Spec Kit. | **Completed** |
| **Sprint 4** | **PA4** | **22/11/2026** | **05/12/2026** | 2 weeks | Architecture, two functional groups, AI features, deployment, Spec Kit evidence, Tuition & AI Chatbot demo videos, and reporting (E3–E5, X5, X6 rolled over to Sprint 5). | **Completed (5 tasks rolled over to Sprint 5)** |
| **Sprint 5** | **PA5** | **06/12/2026** | **19/12/2026** | 2 weeks | Test Plan, deferred E2E & staging verification (E3, E4, E5, X6), business Email notifications (X5), Bug Reports, system polish, 15-minute live demo, and Reflective Report. | **Planned** |

---

### 4.1.2. Sprint 2 Detailed Tasks

Sprint 2 is where we set up the project base, write initial documents, and learn Spec Kit. All activities like writing reports, coding, and self-learning are valid tasks. Each task has one person doing the work and another person reviewing it.

#### Scope of Work for Sprint 2

##### 1. Mandatory PA2 Deliverables

- Part A - Project Plan: Brief introduction, goals, scope, team roles, project risks, sprint schedule, and build plan.  
- Part B - Vision Document: Problem statement, product position, target users, market competitors, feature list with Mermaid diagrams, and non-functional requirements.  
- Part C - Spec Kit Initialization: Setup Spec Kit in the /src folder, create constitution.md, and finish YouTube tutorial training.  
- Part D - AI Usage Report & Weekly Report: Log all AI tool prompts, document Scrum meetings, and take Notion screenshots.

##### 2. Extra Work We Did in Sprint 2

Besides the required PA2 deliverables, our team also did some early work to save time later:

- Reviewed use cases: We checked the use cases from PA1 again to make sure they make sense.  
- Wrote basic use case drafts: We wrote early steps for how parents and tutors use the site.  
- Built an interactive HTML prototype: We created a working HTML prototype to test the website screens and user flow.

#### Granular Task Breakdown & Resource Allocation

All tasks are synchronized with the team Notion board, completed and verified prior to final submission:

| Task ID | Task Description | Activity Type | Author | Reviewer | Editor | Deadline | Status |
| :---: | :---- | :---: | :---- | :---- | :---- | :---: | :---: |
| **A1** | Project Intro, Overview & Organization | Documentation | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | 07/11/2026 | **Completed** |
| **A2** | Schedule 5 Sprints & Sync Notion Board | Documentation | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | 07/11/2026 | **Completed** |
| **A3** | Risk Management | Documentation | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | 07/11/2026 | **Completed** |
| **A4** | Build Plan | Documentation | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | 07/11/2026 | **Completed** |
| **B1** | Problem, Position, Stakeholders & Users | Documentation | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | 07/11/2026 | **Completed** |
| **B2** | Product Features & Descriptions | Documentation | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 07/11/2026 | **Completed** |
| **B3** | Mermaid Workflow Diagrams | Documentation | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | 07/11/2026 | **Completed** |
| **B4** | Non-Functional Requirements Specification | Documentation | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | 07/11/2026 | **Completed** |
| **C1** | Repo Setup & constitution.md | Setup / Code | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | 06/11/2026 | **Completed** |
| **C2** | Spec Kit Training Evidence | Documentation | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 07/11/2026 | **Completed** |
| **TRAIN-01** | Spec Kit YouTube Tutorial - Hiền Nguyễn | Self-Training | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | 07/11/2026 | **Completed** |
| **TRAIN-02** | Spec Kit YouTube Tutorial - Anh Võ | Self-Training | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 07/11/2026 | **Completed** |
| **TRAIN-03** | Spec Kit YouTube Tutorial - Quang Hiển | Self-Training | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | 07/11/2026 | **Completed** |
| **TRAIN-04** | Spec Kit YouTube Tutorial - Nguyễn Nhân | Self-Training | Nguyễn Trần Trọng Nhân | Nguyễn Trần Trọng Nhân | Nguyễn Trần Trọng Nhân | 07/11/2026 | **Completed** |
| **D1** | Weekly Scrum Reports & Notion Documentation | Documentation | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 07/11/2026 | **Completed** |
| **D2** | AI Report, Git Log & Zip Packaging | Documentation | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 07/11/2026 | **Completed** |

---

### 4.1.3. Sprint 3 Detailed Tasks

Sprint 3 focuses on formalizing system requirements and delivering our first functional increment for PA3. During this sprint, our team incorporated feedback from PA2, established complete Use-Case models and detailed specifications with corresponding UI prototypes, and implemented the first full-stack functional group (User Authentication) using the Spec Kit spec-driven workflow. Shared UI guidelines and preliminary scaffolding were prepared; non-Authentication database, frontend and backend implementation carried over to Sprint 4.

#### Scope of Work for Sprint 3

##### 1. Mandatory PA3 Deliverables

- **Part A - Revised Project Plan (2nd Submission):** Update the project schedule, build plan, risk matrix, and task assignments based on TA feedback, documenting all modifications in `Changes.md`.  
- **Part B - Detailed Vision Document (2nd Submission):** Detail functional and non-functional requirements, target user environments, and market alternatives, with all updates logged in `Changes.md`.  
- **Part C - Use-Case Model:** Consolidate the system use-case inventory and construct complete Use-Case diagrams in Mermaid syntax covering all actors and relationships.  
- **Part D - Use-Case Specification & UI Prototype:** Write full-length Use-Case specifications (covering ID, actors, preconditions, step-by-step basic flows, exhaustive alternative flows, postconditions, and special requirements) and generate high-fidelity UI prototypes showing all screens involved.  
- **Part E - Implement 1 Functional Group using Spec Kit:** Execute the full spec-driven development cycle (`spec.md`, `plan.md`, `tasks.md`) to build the User Authentication functional group end-to-end (frontend UI + backend logic + Supabase data persistence), accompanied by a narrated YouTube video demonstration.  
- **Part F - AI Usage Report & Weekly Report:** Compile transparent AI generation logs, document Scrum meetings (Sprint Planning, weekly check-ins, Sprint Review), and provide Notion task board progress screenshots.

##### 2. Extra Work We Did in Sprint 3

To de-risk future milestones and speed up development for upcoming sprints, our team completed foundational work across multiple functional areas:

- **Shared UI/UX Design System:** Defined shared UI/UX design tokens, layout patterns, and component guidelines to enforce visual consistency across all member implementations.  
- **Multi-Feature Frontend & Backend Scaffolding:** Developed initial UI pages, business logic APIs, and data access routines for Tutor Profiles & Schedules, Tuition Requests & Search, and Booking & Insurance.  
- **System Integration Preparation:** Prepared shared interfaces and integration notes for Build 1. Full cross-functional integration and stabilization were carried over to Sprint 4 as task T3-13.

#### Granular Task Breakdown & Resource Allocation

The table records Sprint 3 assignments and their status at the PA3 boundary. Tasks marked **Rolled over to Sprint 4** were not completed in PA3; their implementation and verification continue in the Sprint 4 task table below.

| Task ID | Task Description | Activity Type | Author | Reviewer | Editor | Deadline | Status |
| :---: | :---- | :---: | :---- | :---- | :---- | :---: | :---: |
| **T3-01** | Fix main structure of docs folder | Setup / Docs | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 10/11/2026 | **Completed** |
| **T3-02** | Revise Project Plan & Manage Sprint | Documentation | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | 21/11/2026 | **Completed** |
| **T3-03** | Revise Vision Document | Documentation | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | 14/11/2026 | **Completed** |
| **T3-04** | Consolidate Use-Case Inventory & Model | Modeling / Docs | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 13/11/2026 | **Completed** |
| **T3-05** | Define Shared UI/UX Guidelines | Design / UX | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | 12/11/2026 | **Completed** |
| **T3-06** | Fix shared UI/UX guidelines | Design / UX | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 16/11/2026 | **Completed** |
| **T3-07** | Coordinate Technical Setup & Spec Kit | Setup / Architecture | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | 17/11/2026 | **Completed** |
| **T3-08** | Authentication Specifications & Prototype | Spec Kit / Modeling | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 16/11/2026 | **Completed** |
| **T3-09** | Authentication Data & Access Setup | Database / Backend | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | 16/11/2026 | **Completed** |
| **T3-10** | Authentication Frontend | Frontend Dev | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | 17/11/2026 | **Completed** |
| **T3-11** | Authentication Backend & Verification | Backend Dev | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 17/11/2026 | **Completed** |
| **T3-12** | Align Specs and Frontend with Shared Guidelines | Frontend / QA | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | 20/11/2026 | **Completed** |
| **T3-13** | Integrate & Stabilize Build 1 | Integration / QA | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 20/11/2026 | **Rolled over to Sprint 4** |
| **T3-14** | Tuition Request/Search Specification | Documentation / Spec | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 12/11/2026 | **Completed** |
| **T3-15** | Verify Search Flows & Requirements | Testing / Review | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | 12/11/2026 | **Completed** |
| **T3-16** | Tuition Request & Availability Database | Database / Backend | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | 14/11/2026 | **Rolled over to Sprint 4** |
| **T3-17** | Tuition Request & Search Frontend | Frontend Dev | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | 15/11/2026 | **Rolled over to Sprint 4** |
| **T3-18** | Tuition Request & Search Backend | Backend Dev | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | 20/11/2026 | **Rolled over to Sprint 4** |
| **T3-19** | Tutor Profile & Schedule Specification | Documentation / Spec | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | 16/11/2026 | **Completed** |
| **T3-20** | Tutor Profile & Schedule Frontend | Frontend Dev | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 17/11/2026 | **Rolled over to Sprint 4** |
| **T3-21** | Tutor Profile & Schedule Database | Database / Backend | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | 18/11/2026 | **Rolled over to Sprint 4** |
| **T3-22** | Tutor Profile & Schedule Backend | Backend Dev | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | 19/11/2026 | **Rolled over to Sprint 4** |
| **T3-23** | Verify Feature Flows & UI Consistency | Testing / QA | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 20/11/2026 | **Rolled over to Sprint 4** |
| **T3-24** | Booking & Insurance Specification | Documentation / Spec | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | 18/11/2026 | **Completed** |
| **T3-25** | Booking & Insurance Database | Database / Backend | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 15/11/2026 | **Rolled over to Sprint 4** |
| **T3-26** | Booking & Insurance Frontend | Frontend Dev | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | 18/11/2026 | **Rolled over to Sprint 4** |
| **T3-27** | Booking & Insurance Backend | Backend Dev | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 19/11/2026 | **Rolled over to Sprint 4** |
| **T3-28** | Verify Booking & Insurance End-to-End | Testing / QA | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | 20/11/2026 | **Rolled over to Sprint 4** |
| **T3-29** | Weekly Report 1 Sprint 3 | Scrum / Management | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 14/11/2026 | **Completed** |
| **T3-30** | Weekly Report 2 Sprint 3 | Scrum / Management | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 20/11/2026 | **Completed** |
| **T3-31** | Review Report Sprint 3 | Scrum / Management | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | 21/11/2026 | **Completed** |
| **T3-32** | Planning Report Sprint 4 | Scrum / Management | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | 21/11/2026 | **Completed** |
| **T3-33** | Sprint Reports & Document Consolidation | Documentation | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | 21/11/2026 | **Completed** |
| **T3-34** | Record Demo & Package Submission | Media / Release | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | 21/11/2026 | **Completed** |

---

### 4.1.4. Sprint 4 Detailed Tasks

> **Planning note:** This section records all 45 Sprint 4 (PA4) tasks synchronized 1-to-1 with the team's Notion board (`40` tasks completed in Sprint 4 and `5` tasks — `T4-41` (`E3`), `T4-42` (`E4`), `T4-43` (`E5`), `T4-44` (`X5`), and `T4-45` (`X6`) — formally rolled over to Sprint 5 / PA5). The Sprint 3 table above retains task status at the PA3 boundary, and `T4-16` (`E7`) records the AI Smart Consultant Chatbot demo instead of the Managing and Insurance demo for PA4. Sprint 5 plans appear separately in Section 4.1.5.

Sprint 3 delivered the Authentication functional group, specifications, prototypes and shared UI foundations. The database, frontend and backend tasks for Tuition Request and Search, Tutor Profile and Schedule, and Managing and Insurance that were not finished for PA3 were carried into Sprint 4, as recorded in the Sprint 3 task table. PA4 prioritizes the shared schema and access rules, implementation of these feature flows, and integration checks so this work is not deferred until the final PA5 sprint.

#### Sprint 4 - PA4: 22/11/2026 - 05/12/2026

##### 1. Mandatory PA4 Deliverables

- Part A - Revised Use-Case Specification: Fix use cases based on TA notes and real code, with Changes.md.  
- Part B - System Context Architecture: Explain tech stack and draw C4 Level 1 diagram.  
- Part C - Container & Component Diagrams: Draw C4 Level 2 and Level 3 diagrams in Mermaid.  
- Part D - Deployment Diagram: Show how the web runs on Vercel and Supabase.  
- Part E - Implement 2 Functional Groups via Spec Kit: Complete Tuition Request and Search and Managing and Insurance, including the database, backend and frontend work carried over from Sprint 3; submit two narrated demo videos (Tuition Request & Search, and AI Smart Consultant Chatbot replacing the Managing & Insurance video for PA4); cross-module end-to-end verification tasks (`E3`–`E5`) are deferred to Sprint 5.  
- Part F - AI Usage Report & Weekly Report: Meeting reports and Notion task screenshots.

##### 2. Extra Tasks

- AI Chatbot: Setup prompts for the chatbot, limit its knowledge to tutoring, and test questions.  
- AI CV Assistant: Generate a downloadable PNG from a verified tutor's approved profile, excluding private evidence, pending edits, and tuition amounts.
- Email notifications: Send payment and class notifications and notify relevant tutors when a class is matched. Registration verification remains part of the Authentication group. *(Deferred to Sprint 5 as carryover `X5` — Email Notifications for Booking, Payment & Class Matching; registration Email OTP remains in Authentication.)*  
- Cloud setup: Connect Vercel frontend and FastAPI staging projects with Supabase.  
- Full Database Schema Initialization: Consolidate the Sprint 3 carryover into shared Supabase tables, relationships and access policies for Tuition Requests, Tutor Profiles, Schedules, and Managing and Insurance; verify migration order and cross-module access before integration.

#### Granular Task Breakdown & Resource Allocation

The table below is synchronized directly with the team's Notion PA4 and PA5 task boards (`45` tasks total: `40` completed in Sprint 4 and `5` rolled over to Sprint 5). Each task lists its primary Author (Notion Assignee), independent peer Reviewer, Editor, Notion Deadline, and final PA4 Status.

| Task ID | Task Description | Activity Type | Author | Reviewer | Editor | Deadline | Status |
| :---: | :---- | :---: | :---- | :---- | :---- | :---: | :---: |
| **T4-01** | Revise Use Cases and `Changes.md` | Documentation / Review | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 05/12/2026 | **Completed** |
| **T4-02** | B1 — Frontend Tech Stack Inventory | Architecture / Docs | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 29/11/2026 | **Completed** |
| **T4-03** | B2 — Backend, Database, Authentication & Storage Inventory | Architecture / Docs | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 02/12/2026 | **Completed** |
| **T4-04** | B3 — Cloud Hosting & Third-Party Services Inventory | Architecture / Docs | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 29/11/2026 | **Completed** |
| **T4-05** | B4 — C4 Level 1 System Context Diagram & Explanation | Architecture / Docs | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 04/12/2026 | **Completed** |
| **T4-06** | C1 — C4 Level 2 Container Diagram | Architecture / Modeling | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 05/12/2026 | **Completed** |
| **T4-07** | C2 — Component Map for Tuition Request & Search | Architecture / Modeling | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 04/12/2026 | **Completed** |
| **T4-08** | C3 — Component Map for Tutor Profile & Schedule | Architecture / Modeling | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 02/12/2026 | **Completed** |
| **T4-09** | C4 — Component Map for Managing & Insurance | Architecture / Modeling | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 30/11/2026 | **Completed** |
| **T4-10** | C4 Level 3 Integration — Combine Frontend & Backend Component Diagrams | Architecture / Modeling | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 05/12/2026 | **Completed** |
| **T4-11** | D1 — Deployment Diagram (Vercel Staging & Supabase) | Deployment / Docs | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 01/12/2026 | **Completed** |
| **T4-12** | D2 — Verify Deployment Diagram Against Live Staging | Deployment / Docs | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 04/12/2026 | **Completed** |
| **T4-13** | E1 — Spec Kit Artifacts for Tuition Request & Search | Spec Kit / Docs | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 04/12/2026 | **Completed** |
| **T4-14** | E2 — Spec Kit Artifacts for Managing & Insurance | Spec Kit / Docs | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 29/11/2026 | **Completed** |
| **T4-15** | E6 — Record Narrated Demo Video: Tuition Request & Search | Media / Demo | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 05/12/2026 | **Completed** |
| **T4-16** | E7 — Record Narrated Demo Video: AI Smart Consultant Chatbot (replaces Managing & Insurance video for PA4) | Media / Demo | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | 05/12/2026 | **Completed** |
| **T4-17** | F1 — Consolidate PA4 AI Usage Log & Evidence | Reporting / Release | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 05/12/2026 | **Completed** |
| **T4-18** | F2 — Consolidate Scrum Reports & Progress Evidence | Reporting / Release | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 05/12/2026 | **Completed** |
| **T4-19** | F3 — Review PA4 Documentation for Consistency | Reporting / QA | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 05/12/2026 | **Completed** |
| **T4-20** | F4 — Audit Git Log & Package PA4 Submission | Reporting / Release | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 05/12/2026 | **Completed** |
| **T4-21** | X1 — Finalize Shared Database Schema & Migration Order | Database / Integration | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 27/11/2026 | **Completed** |
| **T4-22** | X2 — Audit Row-Level Security (RLS) & Access Control | Security / QA | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 29/11/2026 | **Completed** |
| **T4-23** | X3 — Integrate AI Chatbot Frontend & Backend with Topic Guardrails | Full-Stack / AI | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 01/12/2026 | **Completed** |
| **T4-24** | X4 — Integrate AI Tutor CV Generator | Full-Stack / AI | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 03/12/2026 | **Completed** |
| **T4-25** | Carryover T3-27 — Managing & Insurance Backend | Backend Dev | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 27/11/2026 | **Completed** |
| **T4-26** | Carryover T3-26 — Managing & Insurance Frontend | Frontend Dev | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | 27/11/2026 | **Completed** |
| **T4-27** | Carryover T3-25 — Managing & Insurance Database | Database / Backend | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 26/11/2026 | **Completed** |
| **T4-28** | Carryover T3-13 — Integrate & Stabilize Build 1 | Integration / QA | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 05/12/2026 | **Completed** |
| **T4-29** | Carryover T3-20 — Tutor Onboarding, Academic Verification & Schedule Frontend | Frontend Dev | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 27/11/2026 | **Completed** |
| **T4-30** | Carryover T3-21 — Tutor Onboarding, Academic Verification & Schedule Database | Database / Backend | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | 27/11/2026 | **Completed** |
| **T4-31** | Carryover T3-22 — Tutor Onboarding, Academic Verification & Schedule Backend | Backend Dev | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | 27/11/2026 | **Completed** |
| **T4-32** | Carryover T3-16 — Tuition Request & Availability Database | Database / Backend | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | 04/12/2026 | **Completed** |
| **T4-33** | Carryover T3-17 — Tuition Request & Search Frontend | Frontend Dev | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | 04/12/2026 | **Completed** |
| **T4-34** | Carryover T3-18 — Tuition Request & Search Backend | Backend Dev | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | 04/12/2026 | **Completed** |
| **T4-35** | Weekly Report Week 1 (Sprint 4) | Scrum / Management | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | 05/12/2026 | **Completed** |
| **T4-36** | Weekly Report Week 2 (Sprint 4) | Scrum / Management | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | 05/12/2026 | **Completed** |
| **T4-37** | Sprint 4 Review Report | Scrum / Management | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | 05/12/2026 | **Completed** |
| **T4-38** | Revise Project Plan (PA4) | Documentation / Management | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 05/12/2026 | **Completed** |
| **T4-39** | Sprint 5 Planning Report (PA5) | Scrum / Management | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 05/12/2026 | **Completed** |
| **T4-40** | Hotfix Tutor Onboarding, Academic Verification & Schedule | Bugfix / Full-Stack | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 05/12/2026 | **Completed** |
| **T4-41** | E3 — End-to-End Testing: Tuition Request & Search | Testing / QA | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 10/12/2026 *(PA5)* | **Rolled over to Sprint 5** |
| **T4-42** | E4 — End-to-End Testing: Managing & Insurance | Testing / QA | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 10/12/2026 *(PA5)* | **Rolled over to Sprint 5** |
| **T4-43** | E5 — Cross-Flow Data Consistency Check (Tuition, Tutor & Insurance) | Testing / QA | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 11/12/2026 *(PA5)* | **Rolled over to Sprint 5** |
| **T4-44** | X5 — Email Notifications (Booking, Payment & Class Matching) | Integration / QA | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 09/12/2026 *(PA5)* | **Rolled over to Sprint 5** |
| **T4-45** | X6 — Staging Smoke Test | Integration / QA | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 10/12/2026 *(PA5)* | **Rolled over to Sprint 5** |

**Implementation carryover from Sprint 3:** Tuition Request and Search (database, frontend and backend) stays with Võ; Tutor Profile and Schedule stays with Nhân; Managing and Insurance stays with Thúy Hiền. Quang Hiển owns shared schema, access control and integration. These assignments continue the `Rolled over to Sprint 4` rows above without changing their PA3 statuses.

**Carryover from Sprint 4 to Sprint 5 (PA5) & demo scope update:** Tasks `T4-41` (`E3`), `T4-42` (`E4`), `T4-43` (`E5`), `T4-44` (`X5` — Booking, Payment & Class Matching email notifications), and `T4-45` (`X6`) are deferred to Sprint 5 (PA5), as tracked in Section 4.1.5 below. For PA4 demonstration videos, `T4-16` (`E7`) was updated to demonstrate the AI Smart Consultant Chatbot instead of Managing and Insurance.

---

### 4.1.5. Sprint 5 Execution & Completion (PA5)

The following items capture all Sprint 5 (PA5) carryover, engineering, QA, and release tasks executed and reconciled against the final repository baseline.

#### Sprint 5 - PA5: 06/12/2026 - 19/12/2026

##### 1. Mandatory PA5 Deliverables

> **Instructor clarification (12/12/2026):** Standalone Sprint 5 Planning and Sprint Review reports are not required for PA5. Part A (Test Plan, Test Cases, Execution Results, and Bug Report) and Part C (Reflective Report) remain mandatory submission deliverables.

- Part A - Test Plan & Test Cases: Write a test plan, review Spec Kit test cases, design 50 test cases, run tests, and write bug reports.  
- Part B - Final Product Live Demo: Live demo of the whole website in 15 minutes, with all members talking.  
- Part C - Reflective Report: Write team reflections, Spec Kit feedback, AI tool review, and individual student reflections.  
- Part D - Final Submission: Pack all updated documents from PA1 to PA5, source code, and tests into PA5-Group10.zip.

##### 2. Extra Tasks

- Test AI edge cases: Check if the AI chatbot gives wrong answers or breaks topic rules.  
- Practice the demo: Practice the 15-minute presentation together so nobody gets stuck.  
- Fix UI bugs: Check mobile screens and fix CSS display bugs.

##### 3. Carryover Tasks Deferred from Sprint 4 (PA4 -> PA5)

| Task ID | Task Description | Activity Type | Author | Reviewer | Editor | Deadline | Status |
| :---: | :---- | :---: | :---- | :---- | :---- | :---: | :---: |
| **T5-01** | Carryover T4-41 (`E3`) — Test the Tuition Request and Search flow end to end | Testing / QA | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 10/12/2026 | **Completed** |
| **T5-02** | Carryover T4-42 (`E4`) — Test the Managing and Insurance flow end to end | Testing / QA | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 10/12/2026 | **Completed** |
| **T5-03** | Carryover T4-43 (`E5`) — Check data shared between Tuition, Tutor and Insurance flows | Testing / QA | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 11/12/2026 | **Completed** |
| **T5-04** | Carryover T4-44 (`X5`) — Dual-Channel Notifications: Email Delivery & In-App Notification Bell | Integration / Full-Stack | Nguyễn Thúy Hiền & Nguyễn Hồ Quang Hiển | Nguyễn Hồ Quang Hiển & Nguyễn Thúy Hiền | Nguyễn Thúy Hiền | 09/12/2026 | **Completed** |
| **T5-05** | Carryover T4-45 (`X6`) — Run a staging smoke test | Integration / QA | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 10/12/2026 | **Completed** |
| **T5-06** | Pre-PA5 Baseline Sync — Synchronize Architecture (`X1`/`X2`), UI/UX Guidelines, UC Specs, Vision & NFR | Documentation / Review | All 4 members (Group 10) | Nguyễn Thúy Hiền & Nguyễn Hồ Quang Hiển | Nguyễn Hồ Quang Hiển | 08/12/2026 | **Completed** |
| **T5-07** | UI/UX Remediation, Full-Width Role-Tailored Homepage (Avatar-Only Featured Tutors, Page-Scrolling Tutor & Class Board Tabs, Fixed + Flexible Monthly Income, Bidirectional 15-Min Schedule), Level-2 Preferred Tutor Nomination (Migration `#21`), & 3×4 Tutor Card Portrait / Sequential `tutor_code` (Migration `#22`) | Full-Stack / UI/UX / DB | Nguyễn Trần Trọng Nhân & Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển & Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 10/12/2026 | **Completed** |
| **T5-08** | `UC-20` & `UC-23` Implementation — Migrations `#23`–`#29` (Direct Messaging, Verified Ratings, Direct Tutor Registration, Tuition Reapply, Class Pagination, Chat Inbox Preferences, Flexible Multi-Experience Tutor Profiles, Role-Prefix Reviewer Masking & Spec Kit `009` Auth/Email Polish) | Full-Stack / DB | Nguyễn Hồ Quang Hiển & Nguyễn Thúy Hiền | All 4 members (Group 10) | Nguyễn Thúy Hiền | 12/12/2026 | **Completed** |
| **T5-09** | PA5 Test Plan, 146 Functional & Smoke Test Cases, and Bug Report (`37/37` Closed) | Testing / QA | Nguyễn Thúy Hiền & Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | 15/12/2026 | **Completed** |
| **T5-10** | Final Demo Rehearsal (15m), Reflective Report & Final Packaging (`PA5-Group10.zip`) | Release / Management | All 4 members (Group 10) | All 4 members (Group 10) | Nguyễn Hồ Quang Hiển | 18/12/2026 | **In progress (Reflective Report & final package synchronized; 15-minute live demo pending)** |

---

## 4.2. Build Plan
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

To finish all 9 functional groups and 2 AI features before the final demo in Sprint 5, our team plans to create 5 test builds across the semester. Here is our build schedule:

| Build | Milestone | Target Date | What We Build | Testing Goal |
| :---: | :---: | :---: | :---- | :---- |
| **Build 0** | **Sprint 2 - PA2** | **06/11/2026** | Interactive HTML Prototype showing screen layouts, buttons, and student or tutor views. | Test user flow and show UI to the teacher. |
| **Build 1** | **Sprint 3 - PA3** | **20/11/2026** | Alpha build with full-stack Authentication; other modules had specifications, prototypes and preliminary scaffolding, with implementation carried into Sprint 4. | Test core web flow and record YouTube demo video. |
| **Build 2** | **Sprint 4 - PA4** | **04/12/2026** | Beta build targeting Tuition Request & Search and Managing & Insurance, plus the AI Smart Consultant and PNG Tutor CV generation on Vercel staging (business email notifications `X5` deferred to Build 3). | Verify implemented flows and AI prompts; record 2 demo videos (Tuition Request & Search and AI Smart Consultant Chatbot); `E3`–`E5` and `X6` deferred to Build 3. |
| **Build 3** | **Sprint 5 - PA5 Week 1** | **12/12/2026** | Release Candidate with all 9 functional groups, AI features, and business email notifications (`X5`) connected together. | Execute deferred `E3`–`E5` end-to-end/cross-flow checks and `X6` staging smoke test; run 50 test cases, log bugs, and fix broken flows. |
| **Build 4** | **Sprint 5 - PA5 Week 2** | **18/12/2026** | Final production build with all bugs fixed and ready data. | Run the 15-minute live demo in class. |

---

## 4.3. Task Management Protocol & Definition of Done
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

We follow clear rules on Notion and GitHub so all team members in our team know what to do.

### 4.3.1. Notion Rules

1. Log all tasks: Every task must be on Notion before we start, including report writing, coding, or learning Spec Kit.  
2. One author per task: Each task has only one person assigned to do it.  
3. One reviewer per task: Another person must review the task. You cannot review your own task.  
4. Clear status: Tasks move from Not Started, to In Progress, and then Completed.  
5. Record dates: Each card on Notion must show start date and completion date.

### 4.3.2. Git Rules

1. Never commit to main: Main branch is only for clean, working code.  
2. Use dedicated branches: Use `feat/*` for features, `docs/*` for documentation, `fix/*` for fixes, `test/*` for tests, `refactor/*` for refactoring, and `chore/*` for maintenance.
3. Review before merge: Code and shared documents like constitution.md must have at least 1 review comment on GitHub before merging into main.  
4. Personal notes: Simple personal notes or quick tool settings do not need blocking review.

### 4.3.3. Definition of Done Checklist

A task is only marked Done when it meets these checks:

- [x] Follows the assignment requirements and rubric.  
- [x] Written in clear English Markdown or clean code.  
- [x] Reviewed and approved by the assigned reviewer.  
- [x] Merged into main with no git conflicts.  
- [x] Card status on Notion is changed to Completed with dates filled.
