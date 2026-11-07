# Git Commit History
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

---

## 1. Git Branching & Pull Request Workflow

All team members work on dedicated feature or documentation branches (`feat/*`, `docs/*`, `fix/*`) and merge into `main` through reviewed Pull Requests.

---

## 2. Exported Git Commit Log (`git log --graph --oneline`)

```text
* d6c7f03 docs: add PA2 review and PA3 planning reports
*   a279935 Merge pull request #13 from nghoquanghien-270206/docs/spec-kit-training-evidences
|\  
| * 879de0c docs/spec-kit-training-evidences: add speckit training completion evidences
* |   c0cc5af Merge pull request #10 from nghoquanghien-270206/docs/project-plan-a1
|\ \  
| * | 8f224ea docs: address review feedback on project plan
| * | 6cf8143 docs: add project plan A1
* | |   d3f3c81 Merge pull request #6 from nghoquanghien-270206/docs/pa2-vision-document
|\ \ \  
| * | | cfe35cd docs(vision): standardize credential verification terms to qualifications and refine section 5.1
| * | | b33be19 docs(vision): align problem statement, competitors, dependencies with PA1 and refine section 5.1 functional list
| * | | 6da23d2 docs(vision): refine problem 2 and overview to mention vague refund policies
| * | | bb54a93 docs(vision): rewrite problem statement 2 to focus on trial protection and job transparency
| * | | 03ec851 docs(vision): restructure section 5 features under 5.1 (5.1.1 to 5.1.9)
| * | | 6c06047 docs(pa2): update dispute resolution privacy rule in 5.7 and risk mitigations in A3
| * | | 148d6d5 docs(plan): refine RSK-01, RSK-02, and RSK-03 mitigations per technical review
| * | | 6529398 docs(pa2): update trial booking so learners show weekly free time for tutors to select
| * | | 9d80c0f docs(pa2): replace telegram with email otp and add pending application notifications
| * | | 217c2cf docs(plan): update editor name in project_plan_A3.md
| * | | a940115 docs(pa2): simplify wording and refine student tone in vision and risk docs
| * | | 45c28af docs(pa2): complete vision_document_B1_B2 (with B5 features) and project_plan_A3
* | | |   6750e05 Merge pull request #11 from nghoquanghien-270206/docs/mermaid-diagrams
|\ \ \ \  
| | |_|/  
| |/| |   
| * | | 1ada3a3 docs/mermaid-diagrams: fix spelling errors
| * | | 6631fc4 docs/mermaid-diagrams: fix format errors and workflow 2
| * | | cae33d0 docs/mermaid-diagrams: workflow 2 complete
| * | | bf1b479 docs/mermaid-diagrams: update workflow 1, work flow 2 pending
| | |/  
| |/|   
* | |   016b949 Merge pull request #12 from nghoquanghien-270206/docs/weakly-report
|\ \ \  
| * | | fe07651 update weekly_report after reviewing
| * | | b95d4c0 Add files via upload
| * | | 1081505 docs/management/weakly-report: completed weak 1 report of sprint 2
| * | | 4d1df8e docs/weakly-report: status report of 2 members in weak 1 sprint 2
* | | |   d2fc70a Merge pull request #9 from nghoquanghien-270206/docs/non-functional-requirements
|\ \ \ \  
| |_|/ /  
|/| | |   
| * | | 8572d12 docs/non-functional-requirements: correct spelling errors
| * | | fe1ab50 docs/non-functional-requirements: update title NFR file bsaed on review
| * | | fbd4c4c docs/non-functional-requirements: update NFR bsaed on review
| * | | e2c893d docs/non-functional-requirements: update NRFs and add Author section
| * | | 60336dd docs/requirements: add non-functional-requirements
| | |/  
| |/|   
* | |   0e30823 Merge pull request #8 from nghoquanghien-270206/fix/update-email-and-trial-booking
|\ \ \  
| * | | e33888a docs: replace Telegram with Email OTP and update trial booking flow
|/ / /  
* | |   0af97d6 Merge pull request #7 from nghoquanghien-270206/docs/project-plan-a4
|\ \ \  
| |/ /  
|/| |   
| * | f5e80a5 docs(plan): address review feedback on PA naming, Sprint 3 scope, and formal tone
| * | 9d8cc79 docs(plan): add Section 4 project schedule, build plan, and DoD for PA02
|/ /  
* |   d6e3c24 Merge pull request #5 from nghoquanghien-270206/feat/speckit-setup
|\ \  
| * | 7569a21 docs(constitution): establish TutorBridge constitution v1.0.0 and root pointer
| * | d17682d chore(speckit): initialize Spec Kit 1.3.0 with Gemini integration and PowerShell scripts
|/ /  
* |   e6570b0 Merge pull request #3 from nghoquanghien-270206/feat/ui-prototype
|\ \  
| * | 886312e feat(prototype): add interactive HTML prototype and update gitignore
|/ /  
* | 844af90 docs: add meeting 05 log and schedule meeting 06 for sprint 2
* | eb5477a docs: update README with meeting 05 log, weekly report 1 and prototype readiness
|/  
* 59327e9 Update README at start of PA02
* 391fdc6 docs: update README badges, meeting logs, and roadmap
* 36bb6f2 docs: sync proposal and existing app survey with PA1 submission
* f12f640 docs: add PA1 submission folder
*   45884bc docs: update core operational workflows flowchart image
|\  
| * 883e90e docs(management): complete development tools and process setup report with git log
| * bb1e7dd docs: update readme timestamp
| * 2666e3f docs: update member 1 AI verification evidence and sprint readme
| * c07691b Removing
| * cc866ce Rename AppSurvey.md to existing-app-survey.md
| * 3fe2e30 Change Parent to Learner
| *   61c413f Merge pull request #2 from nghoquanghien-270206/docs/update-teamcontract
| |\  
| | * 1097bba docs/management: update english grammar and text syntax
* | | 6ef127c docs: update core operational workflows flowchart image
|/ /  
* / ba27462 docs(proposal): remove appendix section to align with PA1 rubric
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
