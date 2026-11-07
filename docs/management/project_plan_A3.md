# 3.2. Risk Management
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

Software projects always face uncertainties, especially for a student team balancing multiple university courses and new technologies. To keep TutorBridge on schedule and within quality standards, we analyzed four realistic risks and planned practical actions to handle each one.

---

## 3.2.1. Identified Project Risks

### 1. Scope Creep (Trying to build too many complex features)
* **Description:** As a team, it is very tempting to add too many advanced features, such as fully automated real-time banking webhooks or deep conversational AI capabilities. If we don't control the project scope, we will run out of time and fail to complete the required deliverables for our course milestones.
* **Mitigation:** We clearly define our feature boundaries in the Vision Document and enforce strict architectural and AI scope rules in `constitution.md`. We restrict AI strictly to two features (advisory search parsing and profile drafting) and keep VietQR payments focused on verified transaction reference codes.
* **Contingency:** If an advanced feature takes longer than planned during a sprint, the Team Leader will move it to the backlog and fall back to traditional forms or mock data so core user flows are never blocked.

### 2. Member Unavailability (Team members getting sick or busy with exams)
* **Description:** Throughout the semester, members may face midterm exams in other courses, sudden personal emergencies, or illness. Because our team has only four members, one absent member can easily delay an entire sprint deliverable.
* **Mitigation:** All tasks on Notion are broken down into clear, manageable units with a single author and a dedicated peer reviewer, and we run two quick 15-minute Scrum check-ins every week to detect blockers early.
* **Contingency:** Under our Team Contract, any member who cannot finish a task must notify the group at least 24 hours in advance. The Team Leader will immediately reallocate high-priority tasks to other members so our submission stays on track.

### 3. Third-Party API Rate Limits and Quotas (Gemini AI & Supabase Free Tier)
* **Description:** During classroom demos or testing sessions, our backend might hit Google Gemini Pro rate limits (requests per minute) or run into free-tier storage restrictions on Supabase, causing application errors.
* **Mitigation:** We use Google AI Studio API with strict input length limits, cache frequent search responses on the backend, and validate requests before calling the LLM to save API quota. We also set up automatic retries to handle temporary network errors.
* **Contingency:** We built a backup plan into the UI. If the Gemini AI service is temporarily slow or unreachable, the application smoothly switches back to normal dropdown search filters so users can still find tutors without any crashes.

### 4. Git Merge Conflicts and Technical Debt
* **Description:** Having four developers working simultaneously on documentation, frontend pages, and backend APIs can lead to severe Git merge conflicts and broken builds right before submission deadlines.
* **Mitigation:** Nobody is allowed to commit directly to the `main` branch. Every feature or document must use dedicated branches (`docs/*`, `feat/*`, `fix/*`), follow consistent Markdown styling, and pull the latest `main` before starting daily work. Each Pull Request requires at least one approving peer review.
* **Contingency:** If a messy merge conflict occurs, the two involved members will resolve it together during our weekly 4-hour offline working session, with support from Technical Lead Quang Hiển to safely rebase and test the branch.

---

## 3.2.2. Risk Analysis Matrix

| Risk ID | Risk Name | Category | Likelihood | Impact | Severity | Mitigation Strategy | Contingency Plan |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **RSK-01** | Scope Creep | Management | Medium | High | **High** | Follow the feature scope in the Vision Document and rules in `constitution.md`; limit AI features to search queries and profile drafting only. | Move non-essential features to future sprints; fall back to normal UI forms and filters. |
| **RSK-02** | Member Unavailability | Team / HR | High | Medium | **High** | Break tasks into clear cards on Notion; assign a dedicated reviewer for every task; run 2 stand-ups per week. | Notify the team 24h in advance; Team Leader reassigns urgent tasks based on the Team Contract. |
| **RSK-03** | Third-Party API Rate Limits | Technical | Medium | High | **High** | Enforce input token limits on Google AI Studio API; cache common search results and add automatic request retries. | Switch to normal multi-criteria dropdown filters in the UI if AI is slow or down. |
| **RSK-04** | Git Merge Conflicts | Process | High | Medium | **Medium** | Block direct `main` commits; use branch naming rules (`feat/*`, `docs/*`); require 1 peer review per PR. | Fix conflicts together during offline team meetings with help from the Technical Lead. |

