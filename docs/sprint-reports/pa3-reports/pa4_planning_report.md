=========== 21/11, Sprint 3 ===============

# Sprint 4 Planning Meeting
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

## Attendees

* **Team members present:**
  * Nguyễn Thúy Hiền (Team Leader / BA Lead)
  * Nguyễn Trần Trọng Nhân (Research & UI/UX Lead)
  * Nguyễn Hồ Quang Hiển (Technical & DevOps Lead)
  * Ức Nguyễn Anh Võ (Product & Proposal Lead)
* **Team members absent:** None

# Status Report
## Sprint Goal & Objectives

* Successfully deliver all requirements for **Sprint 4 - PA4 (22/11/2026 – 05/12/2026)**:
  * **1. Mandatory PA4 Deliverables:**
    * **Part A - Revised Use-Case Specification:** Fix use cases based on TA notes and real code, with `Changes.md`.
    * **Part B - System Context Architecture:** Explain tech stack and draw C4 Level 1 diagram.
    * **Part C - Container & Component Diagrams:** Draw C4 Level 2 and Level 3 diagrams in Mermaid.
    * **Part D - Deployment Diagram:** Show how the web runs on Cloudflare and Supabase.
    * **Part E - Implement 2 Functional Groups via Spec Kit:** Code two more groups end-to-end and submit two demo videos.
    * **Part F - AI Usage Report & Weekly Report:** Meeting reports and Notion task screenshots.
  * **2. Extra AI and External Services Tasks:**
    * **AI Chatbot:** Setup prompts for the chatbot, limit its knowledge to tutoring, and test questions.
    * **AI CV generator:** Parse notes from tutors into a neat profile.
    * **Email OTP and notifications:** Verify user accounts, reset forgotten passwords, send payment or class confirmations, and notify pending tutors when a class is matched.
    * **Cloud setup:** Connect Cloudflare Pages with Supabase backend.

---

## Backlog Item Identification & Prioritization

The team analyzed the PA4 deliverables and categorized tasks into three priority levels:

1. **High Priority (Core Architecture, Spec Kit Coding & AI Integration):**
   * Software Architecture modeling: C4 Level 1 (System Context), C4 Level 2 (Container), C4 Level 3 (Component), and Deployment diagram.
   * End-to-end implementation of 2 Functional Groups using Spec Kit (Spec-Driven Development) and recording two (2) narrated demo videos.
   * AI Chatbot prompt engineering, boundary guardrails, and testing.
   * AI CV generator development to convert rough tutor notes into structured profiles.
   * Email OTP verification and transaction/matching notification service.

2. **Medium Priority (Documentation Maintenance & Cloud Deployment):**
   * Revision of Use-Case Specifications and creation of `Changes.md` reflecting TA feedback.
   * Cloud deployment setup: Linking Cloudflare Pages frontend with Supabase backend.
   * Code freeze for Build 2 (Beta) on 04/12/2026.

3. **Ongoing Tracking:**
   * Notion task board synchronization with sprint progress screenshots.
   * AI usage tracking, prompt logs, and weekly Scrum meeting minutes.

---

## Task Assignment on Sprint 4

| Task ID | Task Description | Assignee (Author) | Reviewer | Deadline |
| :---: | :--- | :---: | :---: | :---: |
| **REV-03** | **Part A:** Revise Use-Case Specification based on TA notes and real code, with `Changes.md` | Ức Nguyễn Anh Võ | Nguyễn Thúy Hiền | 27/11/2026 |
| **ARCH-01** | **Part B:** Explain tech stack and draw C4 Level 1 System Context diagram | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 28/11/2026 |
| **ARCH-02** | **Part C:** Draw C4 Level 2 (Container) and Level 3 (Component) diagrams in Mermaid | Nguyễn Trần Trọng Nhân | Ức Nguyễn Anh Võ | 29/11/2026 |
| **ARCH-03** | **Part D:** Draw Deployment diagram showing how the web runs on Cloudflare and Supabase | Nguyễn Hồ Quang Hiển | Nguyễn Trần Trọng Nhân | 29/11/2026 |
| **SPEC-02** | Generate Spec Kit artifacts (specs, plans, tasks) for Functional Group 2 | Ức Nguyễn Anh Võ | Nguyễn Hồ Quang Hiển | 29/11/2026 |
| **SPEC-03** | Generate Spec Kit artifacts (specs, plans, tasks) for Functional Group 3 | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | 29/11/2026 |
| **DEV-02** | **Part E:** Implement Functional Group 2 via Spec Kit (Tuition Request & Class Search/Filters) | Ức Nguyễn Anh Võ | Nguyễn Trần Trọng Nhân | 02/12/2026 |
| **DEV-03** | **Part E:** Implement Functional Group 3 via Spec Kit (Trial Booking & 30-Day Insurance) | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | 02/12/2026 |
| **AI-01** | **Extra:** AI Chatbot - Setup prompts for the chatbot, limit knowledge to tutoring, and test questions | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | 01/12/2026 |
| **AI-02** | **Extra:** AI CV generator - Parse notes from tutors into a neat profile | Nguyễn Trần Trọng Nhân | Nguyễn Hồ Quang Hiển | 02/12/2026 |
| **EXT-01** | **Extra:** Email OTP & notifications - Verify accounts, reset passwords, confirmations & pending alerts | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 02/12/2026 |
| **OPS-01** | **Extra:** Cloud setup - Connect Cloudflare Pages with Supabase backend | Nguyễn Hồ Quang Hiển | Ức Nguyễn Anh Võ | 03/12/2026 |
| **DEMO-02** | **Part E:** Record and publish narrated YouTube demo video for Functional Group 2 | Ức Nguyễn Anh Võ | All Members | 04/12/2026 |
| **DEMO-03** | **Part E:** Record and publish narrated YouTube demo video for Functional Group 3 | Nguyễn Thúy Hiền | All Members | 04/12/2026 |
| **MGT-02** | **Part F:** Document Sprint 4 Scrum Standups, Weekly Reports & Notion task screenshots | Nguyễn Thúy Hiền | Nguyễn Hồ Quang Hiển | 05/12/2026 |
| **PKG-02** | **Part F:** Collate AI logs, export PDFs, verify Build 2 & package `PA4-Group10.zip` | Nguyễn Hồ Quang Hiển | Nguyễn Thúy Hiền | 05/12/2026 |

---

## 5. Planning Summary & Action

* **Agreements:**
  * Every task must be moved to *In Progress* on Notion prior to starting work, and screenshots must be captured regularly for the Weekly Report.
  * Code freeze for **Build 2 (Beta)** is set for **04/12/2026** to reserve adequate time for recording 2 demo videos, smoke testing on Cloudflare Pages, and packaging.
  * AI Chatbot prompts and CV parsing logic must adhere strictly to `constitution.md`: operate exclusively through backend endpoints with strong schema validation and guardrails preventing out-of-scope interactions.
* **Immediate Next Actions:**
  * Thúy Hiền initializes Sprint 4 task cards on the Notion board.
  * Quang Hiển configures the Cloudflare Pages staging pipeline and sets up the backend skeleton for Email OTP and Gemini Pro integration.
  * Anh Võ drafts the tech stack narrative and C4 Level 1 context model.
  * Trọng Nhân drafts the C4 Container/Component Mermaid diagrams and tests the AI Chatbot frontend interface.
