=========== 07/11, Sprint 2 ===============

# Sprint 3 Planning Meeting 

## Attendees

* **Team members present:**
  * Nguyễn Thúy Hiền (Team Leader / BA Lead)
  * Nguyễn Trần Trọng Nhân (Research & UI/UX Lead)
  * Nguyễn Hồ Quang Hiển (Technical & DevOps Lead)
  * Ức Nguyễn Anh Võ (Product & Proposal Lead)
* **Team members absent:** None
# Status Report
## Sprint Goal & Objectives

* Successfully deliver all requirements for **PA3 - Project Assignment 3**:
  * **Revise Project Documents:** Update `project_plan.md` and `vision_document.md` based on TA feedback, fully documented in `Changes.md`.
  * **Complete Use-Case Model & Specs:** Draw detailed Use-Case diagrams in Mermaid syntax covering all features and write comprehensive Use-Case specifications with UI wireframe attachments.
  * **First End-to-End Implementation via Spec Kit:** Implement 1 Functional Group (Authentication & Identity Management or Core Profiles) across Frontend, Backend, and Supabase database.
  * **Produce Demo Video:** Record a video demo with voice narration explaining the implemented feature and upload it to YouTube (Unlisted/Public).
  * **Scrum Management & Compliance:** Maintain sprint task tracking on Notion, execute 2 weekly Scrum standups, and log AI prompts.


## Backlog Item Identification & Prioritization

The team analyzed the PA3 requirements and categorized tasks by priority:

1. **High Priority (Core Implementation & Requirements):**
   * Use-Case Model & detailed Use-Case Specifications.
   * Supabase database schema design (user tables, roles, foreign keys, RLS policies).
   * End-to-end implementation of 1 Functional Group using the Spec-Driven Development workflow in Spec Kit.
   * Narrated YouTube demo video recording.

2. **Medium Priority (Documentation Maintenance & Alignment):**
   * Revision of Project Plan and Vision Document based on TA feedback.
   * Compilation of `Changes.md` capturing all modifications.
   * UI Prototype refinement to match Use-Case flows.

3. **Ongoing Tracking:**
   * Notion task board synchronization.
   * AI usage tracking and weekly meeting minutes documentation.

---

## Task Assignment on Sprint 3 

| Task ID | Task Description | Assignee (Author) | Reviewer | Deadline |
| :---: | :--- | :---: | :---: | :---: |
| **REV-01** | Revise Project Plan & create `Changes.md` | Nguyễn Thúy Hiền | Ức Nguyễn Anh Võ | 14/11/2026 |
| **REV-02** | Revise Vision Document & verify feature consistency | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | 14/11/2026 |
| **UC-01** | Use-Case Model Diagram (Mermaid) | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | 15/11/2026 |
| **UC-02** | Detailed Use-Case Specifications & UI Screen Flow | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | 17/11/2026 |
| **UI-01** | High-fidelity UI Prototype for Core Workflows | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 16/11/2026 |
| **DB-01** | Supabase Schema Design (Auth, Users, Roles & Storage) | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 15/11/2026 |
| **SPEC-01** | Generate Spec Kit artifacts (specs, plans, tasks) for Auth | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | 17/11/2026 |
| **DEV-01** | Implement Functional Group 1 (UI + API + Supabase Persistence) | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | 19/11/2026 |
| **TEST-01** | Inspect & validate Spec Kit auto-generated test cases | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | 20/11/2026 |
| **DEMO-01** | Record and publish narrated YouTube demo video | Nguyễn Thúy Hiền | All Members | 20/11/2026 |
| **MGT-01** | Document Sprint 3 Scrum Standups & Weekly Report | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | 21/11/2026 |
| **PKG-01** | Collate AI logs, export PDFs & build `PA3-Group10.zip` | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 21/11/2026 |


## 5. Planning Summary & Action

* **Agreements:**
  * Every task must be moved to *In Progress* on Notion prior to starting work.
  * Code freeze for the implemented feature is set for **19/11/2026** to reserve adequate time for demo recording and packaging.
  * Spec Kit prompts must strictly reference the architectural guidelines defined in `constitution.md`.
* **Immediate Next Actions:**
  * Thúy Hiền creates and organizes Sprint 3 cards on the Notion board.
  * Quang Hiển initializes database tables and sets up the development environment with Supabase.
  * Anh Võ drafts the Use-Case specification templates.