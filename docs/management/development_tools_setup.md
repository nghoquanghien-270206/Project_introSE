# E. Development Tools and Process Setup

**Performed by:** Nguyễn Hồ Quang Hiển  
**Reviewed by:** Nguyễn Thúy Hiền  
**Edited by:** Nguyễn Hồ Quang Hiển  

---

## 1. Version Control & Repository Setup

### 1.1. Repository Configuration & Access Control
- **Platform & Visibility:** The project repository is hosted privately on GitHub to manage source code and documentation. Access will be granted to the instructor and Teaching Assistants (TAs) upon request.
- **Ignored Files (.gitignore):** A root `.gitignore` file is configured to keep unnecessary and sensitive files out of Git:
  - **Environment files:** Local environment variables and secrets (`.env`, `*.env`).
  - **Dependencies & Build artifacts:** Installed packages and build output (`node_modules/`, `dist/`, `build/`, `__pycache__/`).
  - **System files:** OS cache files from macOS and Windows (`.DS_Store`, `Thumbs.db`).

### 1.2. Directory Structure Standardization
The repository follows the required folder structure in the PA1 instructions. Because Git does not track empty folders, we added a `.gitkeep` file and a `README.md` in each folder to explain its purpose:

```text
Project_introSE/
├── .gitignore                          # Root ignore rules for secrets and build artifacts
├── LICENSE                             # Project MIT License
├── README.md                           # Project overview, team members, and sprint meeting logs
├── docs/                               # Project documentation directory
│   ├── analysis-and-design/            # Architecture documents, diagrams, and UI wireframes
│   │   ├── .gitkeep
│   │   └── README.md                   # Overview of analysis and design artifacts
│   ├── management/                     # Project management, Scrum workflows, and setup reports
│   │   ├── weekly-reports/             # Weekly Scrum meeting minutes and sprint retrospectives
│   │   │   └── .gitkeep
│   │   └── README.md                   # Index of management artifacts and team contracts
│   ├── requirements/                   # Vision documents, use cases, and app survey
│   │   └── README.md                   # Index of project proposals and survey documentation
│   └── test/                           # Test plans, test cases, and quality assurance reports
│       ├── .gitkeep
│       └── README.md                   # Overview of testing strategy and test matrices
└── src/                                # System source code (frontend and backend)
    ├── .gitkeep
    └── README.md                       # Source code directory structure and build instructions
```

---

## 2. AI Coding Tools Integration

Following the course requirements, all four team members registered and verified Pro accounts for AI coding tools:

| No. | Member Name | Assigned Project Role | AI Coding Tool | License Tier | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| 1 | Nguyễn Thúy Hiền | Project Manager & BA Lead | Gemini Pro / Antigravity | Pro (18-Month Jio Promo) | Verified |
| 2 | Ức Nguyễn Anh Võ | Product & Proposal Lead | Gemini Pro / Antigravity | Pro (18-Month Jio Promo) | Verified |
| 3 | Nguyễn Hồ Quang Hiển | Technical & DevOps Lead | Gemini Pro / Antigravity | Pro (18-Month Jio Promo) | Verified |
| 4 | Nguyễn Trần Trọng Nhân | Research & UI/UX Lead | Gemini Pro / Antigravity | Pro (18-Month Jio Promo) | Verified |

All four team members use Gemini Pro with the Google Antigravity IDE. Our team chose Gemini Pro using the free 18-month Google One AI Premium promotion from Reliance Jio. It helps us write code, check documents, and works stably with no cost during the project.

### 2.1. Verification Evidence

* **Member 1 (Nguyễn Thúy Hiền):**  
  ![Member 1 AI Evidence](../images/pa1-evidences/ai-member-1.png)

* **Member 2 (Ức Nguyễn Anh Võ):**  
  ![Member 2 AI Evidence](../images/pa1-evidences/ai-member-2.png)

* **Member 3 (Nguyễn Hồ Quang Hiển):**  
  ![Member 3 AI Evidence](../images/pa1-evidences/ai-member-3.png)

* **Member 4 (Nguyễn Trần Trọng Nhân):**  
  ![Member 4 AI Evidence](../images/pa1-evidences/ai-member-4.png)

---

## 3. Git Log

Each team member commits their work directly to the repository using their personal GitHub account. The complete commit history exported from Git is shown below:

```text
* bb1e7dd (HEAD -> main) docs: update readme timestamp
* 2666e3f docs: update member 1 AI verification evidence and sprint readme
* c07691b (origin/main, origin/HEAD) Removing
* cc866ce Rename AppSurvey.md to existing-app-survey.md
* 3fe2e30 Change Parent to Learner
*   61c413f Merge pull request #2 from nghoquanghien-270206/docs/update-teamcontract
|\  
| * 1097bba docs/management: update english grammar and text syntax
* | ba27462 docs(proposal): remove appendix section to align with PA1 rubric
|/  
* 54e84b5 Update after review
* c8c4adf docs(proposal): standardize user actor terminology from Parent to Learner
* ca6b27c fix(proposal): format mermaid diagram with line breaks to prevent text overflow
* 4f4b454 docs(proposal): simplify document title and clean up spacing
* d00a931 docs: remove author and reviewer metadata from proposal sections
* 9e74d34 docs(requirements): update introduction to highlight tutoring demand and clarify platform role
* a8ff9b8 docs(requirements): update introduction to highlight tutoring demand and clarify platform role
* cee9ef5 Add author and edit format
* bb93bb4 Common features, app differently and UI/UX patterns to adopt
* 5f2c275 rename readme.md to README.md
* 08b2f17 docs(requirements): humanize proposal writing style and refine technical tone
*   c26712c Merge pull request #1 from nghoquanghien-270206/feat-management
|\  
| * 4a744a0 docs(management): add A.Group Registration and D.Team Contract
* | 60b87d8 docs(requirements): synchronize section editors and format headers in proposal
* | 71e17c5 Add images and add context about second web
* | ae69fdc docs(management): add Scrum framework and team implementation guide
* | b62af21 docs(management): add AI tool verification evidence for all members
* | 2304f0f docs(requirements): update project proposal with student IDs and contributions
|/  
* a94e3dd Update README.md
* eeddf3b docs(requirements): add project proposal for TutorBridge
* 82d7ae1 Delete docs/requirements/project-proposal.md
* 3c0977d Add files via upload
* 9accf8e chore(docs): add management images directory with .gitkeep
* 338404c Add images and file md about first web
* 0ed765d docs: establish standard project folder structure and placeholders according to PA1 specs
* 7bf56b6 docs: setup project directory structure for PA1
* ffff979 docs: initialize README with team members
* 5304603 docs: initialize README with team members and add MIT LICENSE
* 3852407 Format member list in readme.md
* 2169ea4 Upload new file. Getting started repo

```
## 4. Submission Format Compliance

- **Markdown Standard:** All documents are written in English using Markdown (`.md`).
- **PDF Export:** Documents are exported to PDF to make sure tables, images, and formatting display properly.
- **Section Attribution:** Each document includes author, reviewer, and editor information right below the title.

---