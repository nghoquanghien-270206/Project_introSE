> [!WARNING]
> **ARCHIVED DRAFT — Superseded by [project_plan.md](project_plan.md).** Do not use this draft for Sprint 5 scheduling, task tracking, or PA5 submission packaging.

# Project Plan: TutorBridge

> **Author:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Trần Trọng Nhân, Nguyễn Hồ Quang Hiển, Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

---

# 1. Introduction

> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

TutorBridge is a web-based platform that connects parents and students with verified tutors, supporting tutor search, tuition requests, class assignment, schedule reporting, and teaching arrangements.

> **PA4 revision draft:** Review Sprint 3 evidence, status assignments, Scope against the Vision Document, and PA4 task progress before submission.

This Project Plan serves as a management guide for the project throughout 5 Sprints. It defines the development schedule, task assignments and team responsibilities, and risk management strategies to ensure effective coordination and timely project completion.

# 2. Project Overview

> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

## 2.1. Project Purpose, Scope and Objectives

### 2.1.1. Project Purpose

The purpose of TutorBridge is to provide an online platform that connects parents and students with verified tutors. It brings tutor profiles, tuition requests, class applications, payment and assignment, schedule reporting, and support into one platform.

### 2.1.2. Project Scope

The project covers the nine functional groups in the current [Vision Document](../requirements/vision_document.md), §5.1:

- **Authentication and dual-role switching (§5.1.1):** Provide a public landing page, Email & Password registration with six-digit Email OTP, Google sign-in, password recovery, account management, and Learner/Tutor Mode switching for verified tutors.
- **Tutor onboarding and academic verification (§5.1.2):** Collect applicant and teaching information with identity and qualification evidence. Administrators approve profiles before publication; reviewed profile changes require approval. Tutor profiles do not contain a tuition field.
- **Multi-criteria search and class board (§5.1.3):** Let learners search approved tutor profiles without price filtering, post tuition requests with tuition per session and a fixed or flexible schedule, and select one applicant. Selection does not assign the class.
- **Class confirmation, schedule reporting, and assignment (§5.1.4):** After payment verification releases contact details, tutors report the required recurring schedule and, for postpaid classes, the first paid trial date and time. Prepaid classes are assigned after timely full payment; postpaid classes are assigned only after timely full fee settlement following the trial. Trial coordination occurs directly, without an in-app booking flow.
- **Fee settlement and 30-day class insurance (§5.1.5):** Calculate brokerage fees from the four-week tuition estimate. During the pilot, offer eligible tutors 30% prepaid or 35% postpaid with a separate 100,000 VND deposit; later new commitments use 35% prepaid. Use SePay payment QR codes and incoming-transfer reconciliation. Administrators handle eligible deposit returns and insurance refunds by manual bank transfer with a recorded reference and private proof.
- **Direct in-app messaging (§5.1.6):** Allow matched learners and tutors to exchange messages about learning goals and lesson arrangements.
- **Dispute support center (§5.1.7):** Accept support and refund tickets with evidence; let Administrators review decisions and record manual payouts and resolution notices.
- **Verified ratings and reputation (§5.1.8):** Let learners rate completed lessons and display verified reviews, average ratings, and featured tutors.
- **AI Smart Consultant and CV Assistant (§5.1.9):** Let learners search verified tutors or ask platform-policy questions through an AI chat assistant. Let verified tutors generate and download a PNG CV from approved profile information, subject to the Vision Document's privacy rules and three-attempt limit.

Email notifications support verification, payment requests and receipts, assignment, disputes, and refunds across these groups. The staging frontend and API use separate Vercel projects; Supabase provides authentication, PostgreSQL, and object storage. The project is developed progressively across five Sprints, with the implementation status recorded in the task tables below.

### 2.1.3. Project Objectives

The main objectives of Tutor Bridge are:

1. Develop a functional web platform that connects parents, students, and tutors.  
2. Provide tools for verified tutor profiles, tutor and class search, tuition requests, class assignment, and schedule reporting.
3. Implement the core system functionalities using Spec Kit and the selected technology stack.  
4. Integrate AI-powered features to improve the user experience and support tutors.  
5. Test and improve the system throughout the development process to ensure that the final product is ready for the PA5 demonstration.

## 2.2. Assumptions and Constraints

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
| 10 | Additional Functional Groups | Two additional implemented functional groups with demonstration videos. | Sprint 4 |
| 11 | AI and External Service Features | AI Smart Consultant, AI CV image generation, and Email notification integration. | Sprint 4 |
| 12 | Test Plan and Bug Reports | Test cases, testing results, and documented defects. | Sprint 5 |
| 13 | Final Product | Integrated web application with completed functional groups and AI features. | Sprint 5 |
| 14 | Final Project Report | Reflective report, AI usage report, and final project documentation. | Sprint 5 |

# 3. Project Organization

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

### 4.1.1. Sprint Cadence

We organize the project into 5 sprints. Each sprint matches one project assignment (PA1 to PA5) and lasts two weeks:

| Sprint | Milestone | Start Date | End Date | Duration | Primary Focus & Deliverables | Status |
| :---: | :---: | :---: | :---: | :---: | :---- | :---: |
| **Sprint 1** | **PA1** | **12/10/2026** | **24/10/2026** | 2 weeks | Project Proposal, competitor analysis, Team Contract, Git repository setup. | **Completed** |
| **Sprint 2** | **PA2** | **25/10/2026** | **07/11/2026** | 2 weeks | Project Plan, Vision Document, Spec Kit initialization, Weekly Scrum Reports. | **Completed** |
| **Sprint 3** | **PA3** | **08/11/2026** | **21/11/2026** | 2 weeks | Use-Case Modeling, Use-Case Specification, UI Prototype, database schema, and core web implementation via Spec Kit. | **Completed** |
| **Sprint 4** | **PA4** | **22/11/2026** | **05/12/2026** | 2 weeks | Architecture, two functional groups, AI features, deployment, testing and reporting. | **In progress** |
| **Sprint 5** | **PA5** | **06/12/2026** | **19/12/2026** | 2 weeks | Test Plan, Bug Reports, system polish, 15-minute live demo, and Reflective Report. | **Planned** |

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

> **Planning note:** This section records PA4 assignments and work carried over from Sprint 3. The Sprint 3 table above retains task status at the PA3 boundary. Sprint 5 plans appear separately in Section 4.1.5.

Sprint 3 delivered the Authentication functional group, specifications, prototypes and shared UI foundations. The database, frontend and backend tasks for Tuition Request and Search, Tutor Profile and Schedule, and Managing and Insurance that were not finished for PA3 were carried into Sprint 4, as recorded in the Sprint 3 task table. PA4 prioritizes the shared schema and access rules, implementation of these feature flows, and integration checks so this work is not deferred until the final PA5 sprint.

#### Sprint 4 - PA4: 22/11/2026 - 05/12/2026

##### 1. Mandatory PA4 Deliverables

- Part A - Revised Use-Case Specification: Fix use cases based on TA notes and real code, with Changes.md.  
- Part B - System Context Architecture: Explain tech stack and draw C4 Level 1 diagram.  
- Part C - Container & Component Diagrams: Draw C4 Level 2 and Level 3 diagrams in Mermaid.  
- Part D - Deployment Diagram: Show how the web runs on Vercel and Supabase.  
- Part E - Implement 2 Functional Groups via Spec Kit: Complete Tuition Request and Search and Managing and Insurance, including the database, backend and frontend work carried over from Sprint 3; submit two demo videos.  
- Part F - AI Usage Report & Weekly Report: Meeting reports and Notion task screenshots.

##### 2. Extra Tasks

- AI Chatbot: Setup prompts for the chatbot, limit its knowledge to tutoring, and test questions.  
- AI CV Assistant: Generate a downloadable PNG from a verified tutor's approved profile, excluding private evidence, pending edits, and tuition amounts.
- Email notifications: Send payment and class notifications and notify relevant tutors when a class is matched. Registration verification remains part of the Authentication group.  
- Cloud setup: Connect Vercel frontend and FastAPI staging projects with Supabase.  
- Full Database Schema Initialization: Consolidate the Sprint 3 carryover into shared Supabase tables, relationships and access policies for Tuition Requests, Tutor Profiles, Schedules, and Managing and Insurance; verify migration order and cross-module access before integration.

#### Granular Task Breakdown & Resource Allocation

The table below continues the Sprint 3 task register for PA4. It uses the same columns as Sprint 3. Reviewer assignments are proposed for tasks without a confirmed reviewer; the sprint-end date is a planning target, not the exact Notion deadline. Statuses require reconciliation with the live Notion board and merged evidence before submission.

| Task ID | Task Description | Activity Type | Author | Reviewer | Editor | Deadline | Status |
| :---: | :---- | :---: | :---- | :---- | :---- | :---: | :---: |
| **T4-01** | PA3 feedback — Revise Use Cases and `Changes.md`; align the Revised Plan with the Vision and complete UC-17, UC-24 and UC-25 links | Documentation / Review | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-02** | B1 — Inventory frontend stack and distinguish committed code from staging deployment | Architecture / Docs | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-03** | B2 — Inventory backend, database, authentication and storage | Architecture / Docs | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-04** | B3 — Inventory cloud hosting and third-party services | Architecture / Docs | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-05** | B4 — Draw and explain the C4 Level 1 system context diagram | Architecture / Docs | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-06** | C1 — Draw the C4 Level 2 container diagram | Architecture / Modeling | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-07** | C2 — Map Tuition Request and Search components at C4 Level 3 | Architecture / Modeling | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-08** | C3 — Map Tutor Profile, Verification and Schedule components at C4 Level 3 | Architecture / Modeling | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-09** | C4 — Map Schedule Reporting, Managing and Insurance components at C4 Level 3 | Architecture / Modeling | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-10** | C4 integration — Combine the component maps into a consistent Level 3 architecture set | Architecture / Modeling | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-11** | D1 — Draw the deployment diagram for the two Vercel staging projects and Supabase | Deployment / Docs | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-12** | D2 — Compare the deployment diagram with the running staging environment | Deployment / Docs | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-13** | E1 — Prepare Spec Kit evidence for Tuition Request and Search | Testing / Demo | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-14** | E2 — Prepare Spec Kit evidence for Managing and Insurance | Testing / Demo | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-15** | E3 — Test the Tuition Request and Search flow end to end | Testing / Demo | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-16** | E4 — Test the Managing and Insurance flow end to end | Testing / Demo | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-17** | E5 — Check data shared between Tuition, Tutor and Insurance flows | Testing / Demo | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-18** | E6 — Record a narrated Tuition Request and Search demonstration | Testing / Demo | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-19** | E7 — Record a narrated Managing and Insurance demonstration | Testing / Demo | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-20** | F1 — Consolidate PA4 AI usage evidence | Reporting / Release | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-21** | F2 — Consolidate Scrum reports and task-board evidence | Reporting / Release | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-22** | F3 — Review PA4 documentation for consistency | Reporting / Release | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-23** | F4 — Audit Git history and package the PA4 submission | Reporting / Release | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-24** | X1 — Finalize the shared schema and migration order | Integration / QA | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-25** | X2 — Audit row-level security and authorization | Integration / QA | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-26** | X3 — Integrate chatbot frontend and backend | Integration / QA | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-27** | X4 — Integrate the AI Tutor CV generator | Integration / QA | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-28** | X5 — Integrate email notifications | Integration / QA | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-29** | X6 — Run a staging smoke test | Integration / QA | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-30** | X8 — Verify full staging workflows after deployment | Integration / QA | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-31** | Carryover T3-13 — Integrate and stabilize Build 1 modules | Integration / QA | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-32** | Carryover T3-16 — Tuition Request and availability database | Database / Backend | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-33** | Carryover T3-17 — Tuition Request and Search frontend | Frontend Dev | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-34** | Carryover T3-18 — Tuition Request and Search backend | Backend Dev | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-35** | Carryover T3-20 — Tutor Profile and Schedule frontend | Frontend Dev | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-36** | Carryover T3-21 — Tutor Profile and Schedule database | Database / Backend | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-37** | Carryover T3-22 — Tutor Profile and Schedule backend | Backend Dev | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-38** | Carryover T3-23 — Verify implemented Tutor feature flows and UI consistency | Testing / QA | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-39** | Carryover T3-25 — Managing and Insurance database | Database / Backend | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-40** | Carryover T3-26 — Managing and Insurance frontend | Frontend Dev | Nguyễn Thúy Hiền | Nguyễn Trần Trọng Nhân | Nguyễn Thúy Hiền | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-41** | Carryover T3-27 — Managing and Insurance backend | Backend Dev | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-42** | Carryover T3-28 — Verify Managing and Insurance end to end | Testing / QA | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-43** | PA3 feedback — Standardize `src/specs/001-authentication/tasks.md` in English and align Database/Setup guidance in `src/README.md` and `src/backend/README.md` (merged PR #98) | Documentation / Setup | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | 05/12/2026 (sprint target) | **Pending verification** |
| **T4-44** | Align `constitution.md` with the Vision Document as the source of truth (merged PR #101) | Governance / Docs | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | 05/12/2026 (sprint target) | **Pending verification** |

**Implementation carryover from Sprint 3:** Tuition Request and Search (database, frontend and backend) stays with Võ; Tutor Profile and Schedule stays with Nhân; Managing and Insurance stays with Thúy Hiền. Quang Hiển owns shared schema, access control and integration. These assignments continue the `Rolled over to Sprint 4` rows above without changing their PA3 statuses.

---

### 4.1.5. Sprint 5 Planned Tasks

The following items are planned for PA5. Detailed assignments, deadlines and statuses will be added when Sprint 5 begins.

#### Sprint 5 - PA5: 06/12/2026 - 19/12/2026

##### 1. Mandatory PA5 Deliverables

- Part A - Test Plan & Test Cases: Write a test plan, review Spec Kit test cases, design 50 test cases, run tests, and write bug reports.  
- Part B - Final Product Live Demo: Live demo of the whole website in 15 minutes, with all members talking.  
- Part C - Reflective Report: Write team reflections, Spec Kit feedback, AI tool review, and individual student reflections.  
- Part D - Final Submission: Pack all updated documents from PA1 to PA5, source code, and tests into PA5-Group10.zip.

##### 2. Extra Tasks

- Test AI edge cases: Check if the AI chatbot gives wrong answers or breaks topic rules.  
- Practice the demo: Practice the 15-minute presentation together so nobody gets stuck.  
- Fix UI bugs: Check mobile screens and fix CSS display bugs.

---

## 4.2. Build Plan

To finish all 9 functional groups and 2 AI features before the final demo in Sprint 5, our team plans to create 5 test builds across the semester. Here is our build schedule:

| Build | Milestone | Target Date | What We Build | Testing Goal |
| :---: | :---: | :---: | :---- | :---- |
| **Build 0** | **Sprint 2 - PA2** | **06/11/2026** | Interactive HTML Prototype showing screen layouts, buttons, and student or tutor views. | Test user flow and show UI to the teacher. |
| **Build 1** | **Sprint 3 - PA3** | **20/11/2026** | Alpha build with full-stack Authentication; other modules had specifications, prototypes and preliminary scaffolding, with implementation carried into Sprint 4. | Test core web flow and record YouTube demo video. |
| **Build 2** | **Sprint 4 - PA4** | **04/12/2026** | Beta build targeting Tuition Request & Search and Managing & Insurance, plus the AI Smart Consultant, PNG Tutor CV generation, and business email notification service on Vercel staging. | Test the two functional groups, AI prompts and business notifications; record 2 demo videos. |
| **Build 3** | **Sprint 5 - PA5 Week 1** | **12/12/2026** | Release Candidate with all 9 functional groups and AI features connected together. | Run 50 test cases, log bugs, and fix broken flows. |
| **Build 4** | **Sprint 5 - PA5 Week 2** | **18/12/2026** | Final production build with all bugs fixed and ready data. | Run the 15-minute live demo in class. |

---

## 4.3. Task Management Protocol & Definition of Done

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
