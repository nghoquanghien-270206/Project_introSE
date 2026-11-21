# Git Commit History (Sprint 1, Sprint 2 & Sprint 3)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

---

## 1. Git Branching & Pull Request Workflow

All team members work on dedicated feature or documentation branches (`feat/*`, `docs/*`, `fix/*`, `codex/*`) and merge into `main` strictly through reviewed Pull Requests, ensuring peer review accountability and continuous integration.

### Milestone Progression Overview:
- **Sprint 1 (PA1):** Initial repository initialization, base directory structure, project proposal, and team setup.
- **Sprint 2 (PA2):** Requirements engineering, Vision Document v1, preliminary Use Case Model, Project Plan v1, and Spec Kit training.
- **Sprint 3 (PA3 - Current):** Complete Use Case specifications across all 4 subsystems (26 UCs), high-fidelity HTML prototypes with shared design tokens, full-stack implementation of Subsystem 1 (Next.js 15, FastAPI, Supabase RLS, Spec Kit contracts), and comprehensive demonstration video.
- **Total Commit Count (up to 17:27, November 21, 2026):** 261 commits.

---

## 2. Exported Git Commit Log (`git log --graph --oneline`)

```text
*   ea6993e Merge pull request #19 from nghoquanghien-270206/docs/pa3-usecase-spec-vo
|\  
| * fafc933 docs: use standard hyphens in tuition request specifications
| * 77a4aa1 docs: remove redundant prototype scenario option
| * 7802584 docs: clarify class taken status for other applicants
| * a6d00b5 docs: separate application status labels and colors
| * 77d81ae docs: add selected application schedule and payment placeholders
| * 904084e docs: clarify public class listings and use English specifications
| * 406b933 docs: preserve shared prototype shell and scoped feature content
| * d189755 docs: scope PA3 prototype and specs to Anh Vo features
| * ac062dd docs: add guided prototype cases and distinct education levels
| * a3ff5ca docs: deliver standalone tuition search prototype with shared UX
| * 81be371 docs: distinguish payment success time from delayed reconciliation
| * dc466cc docs: remove fixed tuition floor and rename Vision change report
| * f6e6a42 docs: sync standalone Vision requirements and change report
| * 403c382 docs: consolidate use case model and diagrams
| * 53f9c3d docs: align authentication diagram business rules
| * 8f8dfc7 docs: streamline use case references and clarify password recovery
| * e64015a docs: address Nhan review on tuition basis and assignment workflow
| * 5b0db79 docs: align Anh Vo prototype with shared UX and refresh screenshots
| * 4ec8642 docs: add public landing use case and clarify calendar viewing
| * eaf9cd0 docs(spec): align screen 7-9 descriptions with eliminated trial booking flow
| * 36c5eea docs: eliminate in-app trial booking and standardize schedule reporting and class assignment protocols
| * 55a9452 docs(spec): add dual scheduling options (fixed vs flexible) and update mockups per peer review
| * 9911f67 docs(spec): align tutor search pagination specification with prototype rule (10 per page, conditional controls)
| * 5f220fb docs(use-case): sync trial booking, pilot fee window, and dispute evidence rules with peer review
| * b83fd08 fix(ui): remove redundant pagination when search results are under 10
| * 36edf49 fix(ui): update search results title and add pagination controls
| * 839f9d1 fix(mockups): clean up bracketed labels and fix filter bar slider overflow
| * 9aba511 fix(ui-ux): align prototype and mockups with shared UI/UX guidelines and Bridge Sans
| * f476cb2 docs(policy): clarify 15-minute dynamic QR payment grace period when confirmed near 24h deadline
| * c4e4282 docs(vision): synchronize postpaid commitment deposit and 24h fee confirmation rules across vision and changes report
| *   dd7b0fe chore(merge): sync latest main with shared UI/UX standards into docs branch
| |\  
| * | da5734f docs(prototype): align prototype UI and recaptured mockups with shared UI/UX guidelines
| * | 41d609b docs(use-case): sync Admin actor specialization and Admin Portal redirection into diagrams and model
| * | 75180d6 docs(use-case): address review feedback on diagrams, model redundancy, and UC19-25 details
| * | 998fd0b docs(prototype): remove demo bar, fix font rendering, and recapture crisp screenshots
| * | 8576395 docs(pa3): address peer review on use-case diagrams, specifications, and UI prototype
| * | 4c9cc47 fix(docs): align trial scheduling flow and add interactive HTML prototype
| * | bc5839e docs: add PA3 use-case model, vision update, changes report, and search/tuition specifications
* | |   e222734 Merge standard hyphens in Anh Vo AI usage report
|\ \ \  
| * | | 295180c docs: use standard hyphens in Anh Vo AI usage report
|/ / /  
* | |   dfadc79 Merge PA3 AI usage report and evidence for Anh Vo
|\ \ \  
| * | | 1cf543c docs: add Anh Vo PA3 AI usage report and evidence
|/ / /  
* | |   e7bf9f3 Merge pull request #52 from nghoquanghien-270206/fix/insurance-schedule-report-thuy-hien
|\ \ \  
| * | | 724d09a fix: keep weekly schedule validation limited to weekdays
| * | | 9cc34ea docs: clarify schedule report entry ownership
| * | | e045237 docs: add weekly schedule reporting specification and prototype
* | | |   c83e4f8 Merge pull request #31 from nghoquanghien-270206/fix/tutor-profile-and-schedule-specifications
|\ \ \ \  
| |/ / /  
|/| | |   
| * | | 723cb28 docs: refine tutor calendar spec and prototype
| * | | 8c041b9 docs: align tutor specs, prototype and application policy
| * | | f193025 fix: scope tutor prototype and align schedule rules
| * | | 39aebcf fix: align tutor specs and prototype review flows
| * | | 4ca968c fix: align tutor specs, prototype and screenshots
| * | | 57346bc docs: remove profile-ui folder
| * | | 33879a5 docs: clarify five-step tutor registration with screenshots
| * | | 6aa4c39 docs: align tutor specification with shared UI guidelines
* | | |   f1305fc Merge pull request #51 from nghoquanghien-270206/fix/insurance-spec-alignment-thuy-hien
|\ \ \ \  
| * | | | 864f43c fix: align insurance specification and prototype with PA3 requirements
* | | | |   19bb135 Merge pull request #47 from nghoquanghien-270206/fix/docs-weekly-report
|\ \ \ \ \  
| |/ / / /  
|/| | | |   
| * | | | 2b4ce7e docs: weekly report change based on review, restore missing sprint 2 weekly report
| * | | | 48fd3af docs: weekly reports revise name task, ai usage TN adding hour and date accessed
| * | | | 15012b4 docs: weekly reports remove unnecessery lines
| * | | | 7eb78cf docs: combine 2 weekly reports files and add images, remove pa3-envidences folder and fix paths in ai usage TN
* | | | |   8f7d829 Merge pull request #49 from nghoquanghien-270206/codex/changes-pa3-review
|\ \ \ \ \  
| * | | | | 32067c2 docs: address review on PA3 project plan changes log
| * | | | | f547530 docs: add PA3 revision changes log for review
* | | | | |   bb44365 Merge pull request #50 from nghoquanghien-270206/fix/auth-reset-password-header
|\ \ \ \ \ \  
| |/ / / / /  
|/| | | | |   
| * | | | | d0463e3 fix(auth): enforce guest header state on reset-password page
* | | | | |   2121f8f Merge pull request #46 from nghoquanghien-270206/docs/pa3-vision-vo
|\ \ \ \ \ \  
| * | | | | | c7e79c4 docs: clarify bank transaction success and fixed QR expiry
| * | | | | | c46568e docs: remove unsupported tuition floor and rename Vision changes
| * | | | | | ff5ba23 docs: keep Vision and change report independent of use case design
| * | | | | | 5f37e25 docs: align PA3 Vision and its change report
| |/ / / / /  
* | | | | |   f9b563d Merge pull request #45 from nghoquanghien-270206/docs/pa3-use-case-model-vo
|\ \ \ \ \ \  
| * | | | | | b9568ad docs: align model payment timeliness with bank success time
| * | | | | | effd42b docs: add consolidated TutorBridge use case model
| |/ / / / /  
* | | | | |   1bc7672 Merge pull request #48 from nghoquanghien-270206/codex/ai-usage-thuy-hien-pa3
|\ \ \ \ \ \  
| |_|/ / / /  
|/| | | | |   
| * | | | | 6d6cad0 docs: add Thuy Hien PA3 AI usage report and evidence
|/ / / / /  
* | | | |   4a41f13 Merge pull request #39 from nghoquanghien-270206/fix/insurance-specifications-thuy-hien
|\ \ \ \ \  
| |/ / / /  
|/| | | |   
| * | | | 02a40ab docs: organize insurance specifications, prototype and screenshots
* | | | |   0abc6b5 Merge pull request #44 from nghoquanghien-270206/docs/pa3-review-report-vo
|\ \ \ \ \  
| * | | | | 2b791c1 docs(mgt): add Sprint 3 review report (pa3_review_report.md)
* | | | | |   a4b4617 Merge pull request #43 from nghoquanghien-270206/docs/ai-usage-tn
|\ \ \ \ \ \  
| * | | | | | 2fbd5b6 docs: ai usage report of Trong Nhan
* | | | | | |   2c7d2ec Merge pull request #42 from nghoquanghien-270206/docs/pa3-ai-usage-qh
|\ \ \ \ \ \ \  
| * | | | | | | 779ad46 docs: add Sprint 3 AI usage report and evidences for Quang Hien
|/ / / / / / /  
* | | | | | |   fe9a135 Merge pull request #41 from nghoquanghien-270206/docs/weakly-report-2
|\ \ \ \ \ \ \  
| |/ / / / / /  
|/| | | | | |   
| * | | | | | 470b6d6 docs:pa3 weakly report 2
| | |/ / / /  
| |/| | | |   
* | | | | |   7b2e58a Merge pull request #40 from nghoquanghien-270206/docs/sprint4-planning-report
|\ \ \ \ \ \  
| * | | | | | 833dc99 docs(mgt): address review feedback on sprint 4 planning report formatting
| * | | | | | 7baa5dd docs(mgt): add Sprint 4 planning report with retrospective rollover tasks
* | | | | | |   6c08e38 Merge pull request #34 from nghoquanghien-270206/feat/pa3-auth-ui-align
|\ \ \ \ \ \ \  
| |/ / / / / /  
|/| | | | | |   
| * | | | | | 0e498ca feat(ui): update dual-role trust copy and clear admin page for downstream integration
| * | | | | | 2c0d109 feat(pages): implement auth flows, account settings, and clean homepage hero
| * | | | | | c3200ff feat(auth): refactor auth context, RBAC middleware, and safe return paths
| * | | | | | 035d24b feat(ui): add 3-cluster header, auth dialogs, and reusable modal components
| * | | | | | 8e55313 feat(ui): integrate bridge sans fonts, global tokens, and build configs
| | |_|/ / /  
| |/| | | |   
* | | | | |   cc2e115 Merge pull request #38 from nghoquanghien-270206/docs/update-project-plan-sprint3
|\ \ \ \ \ \  
| * | | | | | ccf5558 docs: address review feedback on sprint 3 project plan
| * | | | | | 40c1bb4 docs: add sprint 3 detailed tasks and Notion breakdown
| | |/ / / /  
| |/| | | |   
* | | | | |   047ae0d Merge pull request #33 from nghoquanghien-270206/docs/pa3-auth-spec-align
|\ \ \ \ \ \  
| |/ / / / /  
|/| | | | |   
| * | | | | 9229932 docs(home): restore live web UI screenshot with 'Trở thành gia sư' and 'Đăng yêu cầu học'
| * | | | | cc16240 docs(pa3): align landing portal prototype, update dual-role copy and offload web admin portal
| * | | | | 1cd56ac docs(ui): capture live frontend screenshots for authentication module
| * | | | | 1cc97a2 docs(prototype): update auth prototype and UI verification test reports
| * | | | | cf07705 docs(auth): align use case specifications and spec kit with shared UI guidelines
| |/ / / /  
* | | | |   7e76ef3 Merge pull request #36 from nghoquanghien-270206/fix/remove-booking-insurance-migration
|\ \ \ \ \  
| * | | | | 23d6799 fix: remove booking and insurance migration pending revision
| | |/ / /  
| |/| | |   
* | | | |   a0f810c Merge pull request #37 from nghoquanghien-270206/docs/weekly-report-sprint3-week1
|\ \ \ \ \  
| |/ / / /  
|/| | | |   
| * | | | cb400a1 docs: add weekly report sprint 3 week 1
|/ / / /  
* | | |   c777040 Merge pull request #35 from nghoquanghien-270206/docs/update-readme
|\ \ \ \  
| |/ / /  
|/| | |   
| * | | 64193c0 docs: update README meeting logs, badges, and sprint 3 status
|/ / /  
* | |   298543d Merge pull request #29 from nghoquanghien-270206/feat/booking-insurance-db-thien
|\ \ \  
| |_|/  
|/| |   
| * | 2a1fa44 docs: update booking fee policy and align UI UX specification
| * | b3a6c03 docs: update booking fee policy and align UI UX specification
| * |   4fb34c2 Merge remote-tracking branch 'origin/main' into feat/booking-insurance-db-thien
| |\ \  
| |/ /  
|/| |   
* | |   3815c49 Merge pull request #30 from nghoquanghien-270206/fix/shared-ui-ux-guidelines
|\ \ \  
| * | | 771695c fix(UI/UX guidelines): improve shared UI navigation and loading states
| * | | 64af59c fix: align shared UI guidelines and prototypes
| * | | 5390071 docs/ui-ux-guidelines: add more reviewers for this document
| * | | 320975f fix/docs(ui-ux-guidelines): add shared UI guidelines and interactive prototype, and review guidelines
| * | | eb86ce8 fix(ui-ux-guidelines): add more detailed rules about ui ux for team members to obey
|/ / /  
* | |   389f719 Merge pull request #26 from nghoquanghien-270206/docs/tutor-profile-schedule
|\ \ \  
| * | | 3279cad fix(tutor): clarify select_for_trial code, tutor shall have two free difference days
| * | | b6a8b2d fix(tutor): clarify profile updates and trial scheduling
| * | | ffdae40 fix(tutor): update verification specs and prototype
| * | | 83cea4c fix(tutor): align specifications and prototype, clarify UC-11/UC-17 boundaries, verification and mode switching, fix modal backdrop and update screenshots
| * | | e719a28 docs/tutor-profile-and-schedule: add specification and prototype with images about this features
* | | |   5b897f7 Merge pull request #28 from nghoquanghien-270206/refactor/pa3-modular-architecture
|\ \ \ \  
| * | | | 842da50 chore(scaffold): initialize feature directories and specs placeholders for teammates
| * | | | c66c422 refactor(frontend): organize auth pages under (auth) route group without URL changes
| * | | | 9e506ee refactor(backend): modularize FastAPI into routers, schemas, dependencies, and tests
* | | | | 7c4b86c Merge pull request #25 from nghoquanghien-270206/feat/pa3-auth-session-e2e
|\| | | | 
| * | | | 210c4e0 feat(auth): implement SSR middleware session guards, cookie sync, and E2E verification
| | | * | 7927ef5 docs: add booking and insurance use case specifications
| | | * | 0039d8a feat: add booking and insurance database
| |_|/ /  
|/| | |   
* | | | 8a2b568 Merge pull request #23 from nghoquanghien-270206/feat/pa3-auth-ui
|\| | | 
| * | | 2ba2631 docs(specs): mark QH-04 frontend authentication and profile UI tasks as completed
| * | | 5aae40a feat(admin): build European Minimalist admin dashboard and integrate homepage modal portals
| * | | 7c68797 feat(account): implement dual-role header switcher, account settings, and circular canvas avatar cropper
| * | | 01609ac feat(auth-ui): build register, OTP verification, sign-in, and password recovery pages
| * | | 4145a1c feat(auth): implement AuthContext, Supabase client, Zod schemas, and base auth components
| * | | ee09749 chore(frontend): initialize Next.js 15 project structure with Tailwind CSS and styling baseline
* | | |   4a1e3d6 Merge pull request #24 from nghoquanghien-270206/docs/pa3-auth-admin-sync
|\ \ \ \  
| * | | | 9a327b5 docs(auth): sync admin specifications, use cases, and UI evidence
|/ / / /  
* | | | 7682993 Merge pull request #21 from nghoquanghien-270206/feat/pa3-auth-foundation
|\| | | 
| * | | ffa26ea feat(auth): complete QH-03 authentication data foundation and backend identity contract
* | | |   3994e5b Merge pull request #16 from nghoquanghien-270206/docs/ui-ux-guidelines
|\ \ \ \  
| |_|/ /  
|/| | |   
| * | | 779ed18 docs/analysis and design: add more detail about guidelines based on reviews
| * | | 42d5f12 docs: add ui/ux guidelines
* | | |   d85994a Merge pull request #18 from nghoquanghien-270206/docs/pa3-auth-use-cases
|\ \ \ \  
| * | | | aba0c6c docs: add PA3 authentication use cases and prototype
* | | | |   63dc19c Merge pull request #17 from nghoquanghien-270206/feat/pa3-shared-setup
|\ \ \ \ \  
| |_|/ / /  
|/| | / /   
| | |/ /    
| |/| |     
| * | | e699635 chore: address PA3 shared setup review feedback
| * | | 3990c20 chore: add PA3 shared development setup
| |/ /  
* | | 6bf22af Revert "docs: add ui/ux guidelines"
* | | dfb902f docs: add ui/ux guidelines
|/ /  
* |   843809d Merge pull request #15 from nghoquanghien-270206/fix/restructure-main
|\ \  
| * | 04b6efe docs: fix image paths after moving assets
| * | cabeef6 docs: create images, create sprint-reports folder, delete redundant .md files
| |/  
* |   9a2dc69 Merge pull request #14 from nghoquanghien-270206/docs/update-readme-meeting07
|\ \  
| |/  
|/|   
| * 573597b docs(readme): add Meeting 07 log and update PA3 kickoff status
|/  
*   32000a4 Merge branch 'docs/update-readme-pa2' into main
|\  
| * cda275a docs(readme): update PA02 completion status, meeting 06 log, and PA03-PA05 roadmap
|/  
*   7f05a70 Merge branch 'docs/update-readme-pa2' into main
|\  
| * 1fb12f5 docs: update README after completing PA02
|/  
* 6d42654 chore: untrack build_pa2_pdfs.js and add to .gitignore
*   463b080 Merge branch 'docs/pa2-final-submission' into main
|\  
| * 854f977 docs(pa2): consolidate final PA2 deliverables, AI usage, gitlog, and Submission/PA2-Group10 package
|/  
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
