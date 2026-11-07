# Project Plan: TutorBridge
> **Author:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Trần Trọng Nhân, Nguyễn Hồ Quang Hiển, Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

---

# 1. Introduction
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

Tutor Bridge is a web-based platform that connects parents and students with suitable tutors, making it easier to search for tutors, book classes, and manage teaching arrangements.

This Project Plan serves as a management guide for the project throughout 5 Sprints. It defines the development schedule, task assignments and team responsibilities, and risk management strategies to ensure effective coordination and timely project completion.

# 2. Project Overview
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

## 2.1. Project Purpose, Scope and Objectives

### 2.1.1. Project Purpose

The purpose of Tutor Bridge is to provide an online platform that connects parents and students with suitable tutors. The system aims to make the tutoring process more convenient by bringing tutor information, tuition class searching, booking, and teaching schedule management into one platform.

### 2.1.2. Project Scope

The project focuses on developing a web-based tutoring platform with the following main functionalities:

- **User Authentication:** Allow users to register, log in, and access the system securely.
- **Tutor Profiles:** Allow tutors to create and manage their profiles, including their teaching information and qualifications.
- **Class Search and Filtering:** Allow parents and students to search for tuition classes and filter available classes by subject or price.
- **Class Booking:** Support the process of requesting and booking tuition classes between parents and tutors.
- **30-Day Insurance:** Provide a 30-day insurance mechanism with refund rules for eligible class bookings.
- **Teaching Schedule Management:** Allow tutors to manage teaching schedules and track class attendance.
- **AI Chatbot:** Provide AI-powered assistance for questions related to tutoring services that our online platform provides.
- **AI CV Builder:** Help tutors generate professional profiles based on their provided information.
- **Email OTP:** Support login OTP delivery and automated notifications about new tuition classes through Email.

The project will be developed progressively across the 5 Sprints. The team will prioritize the core authentication and tutoring functionalities before integrating additional AI features and external services.

### 2.1.3. Project Objectives

The main objectives of Tutor Bridge are:

1. Develop a functional web platform that connects parents, students, and tutors.
2. Provide convenient tools for tutor profile management, class searching, booking, and teaching schedule management.
3. Implement the core system functionalities using Spec Kit and the selected technology stack.
4. Integrate AI-powered features to improve the user experience and support tutors.
5. Test and improve the system throughout the development process to ensure that the final product is ready for the PA5 demonstration.

## 2.2. Assumptions and Constraints

### 2.2.1. Assumptions

The project is developed based on the following assumptions:

- Team members will participate in assigned tasks and complete their responsibilities according to the agreed schedule.
- Users have access to an internet connection and a compatible web browser.
- Parents, students, and tutors can provide the necessary information to use the platform.
- The team can access and use the required development tools and services, including GitHub, Spec Kit, Supabase, and Cloudflare.
- AI services and Email integration will be available for development and testing when required.

### 2.2.2. Constraints

The project has the following constraints:

- **Time Constraint:** The project must be completed within the semester through five Sprints, from October to December 2026.
- **Team Constraint:** Development activities must be distributed among four team members with limited time and resources.
- **Technology Constraint:** The team follows the selected technology stack and uses Spec Kit to support the software development process.
- **Scope Constraint:** The team must prioritize the required functional groups and complete the planned features before the final PA5 demonstration.
- **Integration Constraint:** External services such as Supabase, Cloudflare, AI services, and Email must be properly integrated and tested.

## 2.3. Project Deliverables

The project is expected to produce the following deliverables throughout the semester:

| No. | Deliverable | Description | Target Sprint |
|:---:|---|---|:---:|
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
| 11 | AI and External Service Features | AI Chatbot, AI CV Builder, and Email notification integration. | Sprint 4 |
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
|---|---|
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
* **Description:** As a team, it is very tempting to add too many advanced features, such as fully automated real-time banking webhooks or deep conversational AI capabilities. If we don't control the project scope, we will run out of time and fail to complete the required deliverables for our course milestones.
* **Mitigation:** We clearly define our feature boundaries in the Vision Document and enforce strict architectural and AI scope rules in `constitution.md`. We restrict AI strictly to two features (advisory search parsing and profile drafting) and keep VietQR payments focused on verified transaction reference codes.
* **Contingency:** If an advanced feature takes longer than planned during a sprint, the Team Leader will move it to the backlog and fall back to traditional forms or mock data so core user flows are never blocked.

#### 2. Member Unavailability (Team members getting sick or busy with exams)
* **Description:** Throughout the semester, members may face midterm exams in other courses, sudden personal emergencies, or illness. Because our team has only four members, one absent member can easily delay an entire sprint deliverable.
* **Mitigation:** All tasks on Notion are broken down into clear, manageable units with a single author and a dedicated peer reviewer, and we run two quick 15-minute Scrum check-ins every week to detect blockers early.
* **Contingency:** Under our Team Contract, any member who cannot finish a task must notify the group at least 24 hours in advance. The Team Leader will immediately reallocate high-priority tasks to other members so our submission stays on track.

#### 3. Third-Party API Rate Limits and Quotas (Gemini AI & Supabase Free Tier)
* **Description:** During classroom demos or testing sessions, our backend might hit Google Gemini Pro rate limits (requests per minute) or run into free-tier storage restrictions on Supabase, causing application errors.
* **Mitigation:** We use Google AI Studio API with strict input length limits, cache frequent search responses on the backend, and validate requests before calling the LLM to save API quota. We also set up automatic retries to handle temporary network errors.
* **Contingency:** We built a backup plan into the UI. If the Gemini AI service is temporarily slow or unreachable, the application smoothly switches back to normal dropdown search filters so users can still find tutors without any crashes.

#### 4. Git Merge Conflicts and Technical Debt
* **Description:** Having four developers working simultaneously on documentation, frontend pages, and backend APIs can lead to severe Git merge conflicts and broken builds right before submission deadlines.
* **Mitigation:** Nobody is allowed to commit directly to the `main` branch. Every feature or document must use dedicated branches (`docs/*`, `feat/*`, `fix/*`), follow consistent Markdown styling, and pull the latest `main` before starting daily work. Each Pull Request requires at least one approving peer review.
* **Contingency:** If a messy merge conflict occurs, the two involved members will resolve it together during our weekly 4-hour offline working session, with support from Technical Lead Quang Hiển to safely rebase and test the branch.

### 3.3.2. Risk Analysis Matrix

| Risk ID | Risk Name | Category | Likelihood | Impact | Severity | Mitigation Strategy | Contingency Plan |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **RSK-01** | Scope Creep | Management | Medium | High | **High** | Follow the feature scope in the Vision Document and rules in `constitution.md`; limit AI features to search queries and profile drafting only. | Move non-essential features to future sprints; fall back to normal UI forms and filters. |
| **RSK-02** | Member Unavailability | Team / HR | High | Medium | **High** | Break tasks into clear cards on Notion; assign a dedicated reviewer for every task; run 2 stand-ups per week. | Notify the team 24h in advance; Team Leader reassigns urgent tasks based on the Team Contract. |
| **RSK-03** | Third-Party API Rate Limits | Technical | Medium | High | **High** | Enforce input token limits on Google AI Studio API; cache common search results and add automatic request retries. | Switch to normal multi-criteria dropdown filters in the UI if AI is slow or down. |
| **RSK-04** | Git Merge Conflicts | Process | High | Medium | **Medium** | Block direct `main` commits; use branch naming rules (`feat/*`, `docs/*`); require 1 peer review per PR. | Fix conflicts together during offline team meetings with help from the Technical Lead. |

---

# 4. Project Plan
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển 

Our team uses Scrum for the Tutor Bridge project. We follow 5 sprints across the semester, and each sprint takes two weeks. Following the course guide, we do not use RUP phases like Inception or Elaboration.

---

## 4.1. Project Schedule

### 4.1.1. Sprint Cadence
We organize the project into 5 sprints. Each sprint matches one project assignment (PA1 to PA5) and lasts two weeks:

| Sprint | Milestone | Start Date | End Date | Duration | Primary Focus & Deliverables | Status |
| :---: | :---: | :---: | :---: | :---: | :--- | :---: |
| **Sprint 1** | **PA1** | **12/10/2026** | **24/10/2026** | 2 weeks | Project Proposal, competitor analysis, Team Contract, Git repository setup. | **Completed** |
| **Sprint 2** | **PA2** | **25/10/2026** | **07/11/2026** | 2 weeks | Project Plan, Vision Document, Spec Kit initialization, Weekly Scrum Reports. | **Completed** |
| **Sprint 3** | **PA3** | **08/11/2026** | **21/11/2026** | 2 weeks | Use-Case Modeling, Use-Case Specification, UI Prototype, database schema, and core web implementation via Spec Kit. | **Planned** |
| **Sprint 4** | **PA4** | **22/11/2026** | **05/12/2026** | 2 weeks | Software architecture C4 diagrams, deployment modeling, AI Chatbot, AI CV Builder, and Email notification service. | **Planned** |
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
| :---: | :--- | :---: | :--- | :--- | :--- | :---: | :---: |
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

### 4.1.3. Sprints 3-5 Planned Tasks

> **Note on Future Sprints:** For later sprints we only list the planned tasks here as the teacher suggested. We will assign members and set exact due dates when each sprint starts.

Leaving most of the coding work until Sprint 5 creates a high risk of missing the final deadline. Therefore, our team decided to build the database and main web features early in Sprint 3.

#### Sprint 3 - PA3: 08/11/2026 - 21/11/2026

##### 1. Mandatory PA3 Deliverables
- Part A - Revised Project Plan: Update the project plan and schedule using TA feedback, with a Changes.md file.
- Part B - Detailed Vision Document: Update product requirements and competitors in Changes.md.
- Part C - Use-Case Model: Draw use case diagrams in Mermaid covering all features.
- Part D - Use-Case Specification & UI Prototype: Write full use case steps and attach UI prototype pictures.
- Part E - Implement 1 Functional Group using Spec Kit: Code the Authentication feature full-stack, make a YouTube demo video with voice, and submit code with Spec Kit files.
- Part F - AI Usage Report & Weekly Report: Write meeting notes and report AI tool usage.

##### 2. Extra Tasks to Speed Up Progress
- Supabase database: Create tables, foreign keys, and storage buckets for images.
- Tutor profile page: Let tutors upload student cards and view their teaching info.
- Class search and filters: Post tuition requests with parent weekly free time and filter by subject or price.
- Trial booking and 30-day insurance: Code the trial date selection flow, pending tutor queue, and refund rules.
- Teaching schedule: Create a calendar to track class days and attendance.

---

#### Sprint 4 - PA4: 22/11/2026 - 05/12/2026

##### 1. Mandatory PA4 Deliverables
- Part A - Revised Use-Case Specification: Fix use cases based on TA notes and real code, with Changes.md.
- Part B - System Context Architecture: Explain tech stack and draw C4 Level 1 diagram.
- Part C - Container & Component Diagrams: Draw C4 Level 2 and Level 3 diagrams in Mermaid.
- Part D - Deployment Diagram: Show how the web runs on Cloudflare and Supabase.
- Part E - Implement 2 Functional Groups via Spec Kit: Code two more groups and submit two demo videos.
- Part F - AI Usage Report & Weekly Report: Meeting reports and Notion task screenshots.

##### 2. Extra AI and External Services Tasks
- AI Chatbot: Setup prompts for the chatbot, limit its knowledge to tutoring, and test questions.
- AI CV generator: Parse notes from tutors into a neat profile.
- Email OTP and notifications: Verify user accounts, reset forgotten passwords, send payment or class confirmations, and notify pending tutors when a class is matched.
- Cloud setup: Connect Cloudflare Pages with Supabase backend.

---

#### Sprint 5 - PA5: 06/12/2026 - 19/12/2026

##### 1. Mandatory PA5 Deliverables
- Part A - Test Plan & Test Cases: Write a test plan, review Spec Kit test cases, design 50 test cases, run tests, and write bug reports.
- Part B - Final Product Live Demo: Live demo of the whole website in 15 minutes, with all members talking.
- Part C - Reflective Report: Write team reflections, Spec Kit feedback, AI tool review, and individual student reflections.
- Part D - Final Submission: Pack all updated documents from PA1 to PA5, source code, and tests into PA5-Group10.zip.

##### 2. Extra Testing and Demo Prep
- Test AI edge cases: Check if the AI chatbot gives wrong answers or breaks topic rules.
- Practice the demo: Practice the 15-minute presentation together so nobody gets stuck.
- Fix UI bugs: Check mobile screens and fix CSS display bugs.

---

## 4.2. Build Plan

To finish all 9 functional groups and 2 AI features before the final demo in Sprint 5, our team plans to create 5 test builds across the semester. Here is our build schedule:

| Build | Milestone | Target Date | What We Build | Testing Goal |
| :---: | :---: | :---: | :--- | :--- |
| **Build 0** | **Sprint 2 - PA2** | **06/11/2026** | Interactive HTML Prototype showing screen layouts, buttons, and student or tutor views. | Test user flow and show UI to the teacher. |
| **Build 1** | **Sprint 3 - PA3** | **20/11/2026** | Alpha build with Supabase database, login, tutor profiles, class search, trial booking, and 30-day insurance. | Test core web flow and record YouTube demo video. |
| **Build 2** | **Sprint 4 - PA4** | **04/12/2026** | Beta build with AI Chatbot, AI CV builder, and Email OTP notification service, deployed on Cloudflare. | Test AI prompts, check email notifications, and record 2 demo videos. |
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
2. Use feature branches: We create branches like feat/* for code, docs/* for reports, and fix/* for bugs.
3. Review before merge: Code and shared documents like constitution.md must have at least 1 review comment on GitHub before merging into main.
4. Personal notes: Simple personal notes or quick tool settings do not need blocking review.

### 4.3.3. Definition of Done Checklist
A task is only marked Done when it meets these checks:
- [x] Follows the assignment requirements and rubric.
- [x] Written in clear English Markdown or clean code.
- [x] Reviewed and approved by the assigned reviewer.
- [x] Merged into main with no git conflicts.
- [x] Card status on Notion is changed to Completed with dates filled.
