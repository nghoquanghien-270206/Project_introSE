# E. Development Tools and Process Setup
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

---

## 1. Version Control & Repository Setup
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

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
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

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
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

Each team member commits work to dedicated feature, fix, test, or documentation branches and merges into `main` through reviewed Pull Requests. For the complete Sprint 1–5 repository commit history (`895` commits across all five milestones through PA5), see [`gitlog/gitlog.md`](../gitlog/gitlog.md).

## 4. Submission Format Compliance
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

- **Markdown Standard:** All documents are written in English using Markdown (`.md`).
- **PDF Export:** Documents are exported to PDF to make sure tables, images, and formatting display properly.
- **Section Attribution:** Each document includes author, reviewer, and editor information right below the title.

---