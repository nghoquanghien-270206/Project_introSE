# Scrum Framework & Team Implementation Guide
**Performed by:** Nguyễn Hồ Quang Hiển
**Reviewed by:** Nguyễn Thúy Hiền 
**Edited by:** Nguyễn Hồ Quang Hiển  
---

## 1. What Scrum Is and Why Our Team Uses It

- Core concept: Scrum is an empirical framework built on three pillars: Transparency, Inspection, and Adaptation.
- Application in our project: Instead of a rigid waterfall plan, our 4-person team works in 2–3 week Sprints aligned with course milestones (PA1 to PA5). This lets us build, review, and adjust functional modules incrementally.

---

## 2. Team Roles and Operational Ownership

- **Project Manager & BA Lead (Scrum Master):** Nguyễn Thúy Hiền  
  - *Key Responsibilities:* Manages project schedule, leads requirements gathering, organizes Scrum ceremonies, and oversees sprint task tracking on Notion.

- **Product & Proposal Lead (Product Owner):** Ức Nguyễn Anh Võ  
  - *Key Responsibilities:* Formulates the Project Proposal, defines system actors, operational workflows, functional scope (8–10 functional groups), and core AI capabilities.

- **Research & UI/UX Lead:** Nguyễn Trần Trọng Nhân  
  - *Key Responsibilities:* Leads system vision research, competitor app survey, feature specifications, and UI/UX workflow design in Figma.

- **Technical & DevOps Lead:** Nguyễn Hồ Quang Hiển  
  - *Key Responsibilities:* Manages Git repository structure, branching strategy, code review standards, network/API integration, CI/CD setup, and resolves merge conflicts.

- *Core Principle:* All four team members code as full-stack engineers. Lead roles establish ownership for coordination, not isolated silos.

---

## 3. Sprint Cadence (Mapping Course PAs to Sprints)

- **Sprint Duration:** Each Project Assignment (PA) equals one Sprint (2–3 weeks).
- **The Four Required Ceremonies:**
  1. **Sprint Planning (Start of PA):** Break down assignment deliverables into Notion cards, assign single owners, and set deadlines before writing any code.
  2. **Scrum Stand-ups (Twice per PA):** 15-minute sync meetings covering three points: what was finished, what comes next, and existing blockers.
  3. **Sprint Review (End of PA):** Team-wide review of completed code and Markdown documents against the grading rubric prior to submission.
  4. **Sprint Retrospective:** Brief internal check on what worked, what delayed progress, and 1–2 practical adjustments for the next PA.

---

## 4. Scrum Artifacts & Team Definition of Done (DoD)

- **Product Backlog:** Full list of features and deliverables across the entire course semester.
- **Sprint Backlog:** Specific tasks committed for the active PA.
- **Increment:** The deployable code and compiled PDF reports submitted at each milestone.
- **Definition of Done (DoD) Checklist:** A task is marked "Done" on Notion ONLY when:
  - Code/Markdown matches project style and repository guidelines.
  - Peer-reviewed by another member (recorded in `Reviewed by` metadata).
  - Merged into `main` with zero merge conflicts.
  - Local rendering verified (Markdown exports cleanly to PDF without broken assets).

---

## 5. Daily Execution Rules (Notion & Git Protocols)

- **Notion Tracking Constraints (Course Mandated):**
  - Single Assignee rule: Exactly one person owns each task card.
  - Three required timestamps: Creation Date, Assignment Date, and Completion Date.
  - No retroactive logging: Tasks must exist before work starts; mark done only upon actual completion.
- **Git & Engineering Habits:**
  - Pull `main` daily before starting work (`git pull origin main`) to avoid stale branches.
  - Keep commits small, descriptive, and linked to specific tasks.
- **Communication Protocol:**
  - Urgent blockers and quick syncs happen on Messenger. Important decisions must be summarized on Notion within 24 hours.

---

## 6. References

- Schwaber, K., & Sutherland, J. (2020). *The Scrum Guide*.
