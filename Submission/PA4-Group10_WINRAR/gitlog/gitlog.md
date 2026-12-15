# Git Commit History (Sprint 1, Sprint 2, Sprint 3 & Sprint 4)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

---

## 1. Git Branching & Pull Request Workflow

All team members work on dedicated feature, fix, or documentation branches (`feat/*`, `docs/*`, `fix/*`, `codex/*`) and merge into `main` strictly through reviewed Pull Requests, ensuring peer review accountability, traceable specification alignment, and continuous integration.

### Milestone Progression Overview:
- **Sprint 1 (PA1):** Initial repository initialization, base directory structure, project proposal, and team setup.
- **Sprint 2 (PA2):** Requirements engineering, Vision Document v1, preliminary Use Case Model, Project Plan v1, and Spec Kit training.
- **Sprint 3 (PA3):** Complete Use Case specifications across all 4 subsystems (26 UCs), high-fidelity HTML prototypes with shared design tokens, full-stack implementation of Subsystem 1 (Next.js 15, FastAPI, Supabase RLS, Spec Kit contracts), and Sprint 3 demonstration video.
- **Sprint 4 (PA4 - Current):** Full-stack implementation and cross-subsystem integration across all 4 core subsystems plus AI Tutor Search (`UC-24`) and AI Tutor CV (`UC-25`) using Next.js 15.5.29, FastAPI (13 routers / 76 endpoints), and Supabase (16 ordered SQL migrations, 26 base tables, strict `X2` RLS, and Storage); live Vercel staging deployment and read-only smoke verification (`tutorbridge-web` & `tutorbridge-api`); complete C4 Software Architecture & Deployment documentation (Sections B, C, and D); and synchronized PA4 specifications and change logs.
- **Total Commit Count (up to 23:26, December 5, 2026 — HEAD `771f725`):** 646 commits (385 commits added during Sprint 4; 116 cumulative merged Pull Requests up to PR #136).

---

## 2. Exported Git Commit Log (`git log --graph --oneline`)

```text
*   771f725 Merge pull request #136 from nghoquanghien-270206/docs/pa4-arch-deployment
|\  
| * 50f2e4b docs(architecture): complete Section D (D1-D2) mapped 1-1 with Section C and live staging
| * f8402c3 docs(architecture): consolidate D1-D2 baseline into architecture_deployment.md
* |   4f2d149 Merge pull request #135 from nghoquanghien-270206/docs/pa4-arch-container-component
|\ \  
| * | 4f8411d docs(architecture): complete Section C (C1, C4 Level 3 FE/BE, C2-C4) aligned with finalized main
| * | c93ae9b docs(architecture): consolidate C1-C4 baseline into architecture_container_and_component.md
| |/  
* |   4eccce6 Merge pull request #134 from nghoquanghien-270206/docs/pa4-arch-system-context
|\ \  
| * | 5e96379 docs(architecture): sync Section B (B1-B4) with finalized PA4 main codebase
| * | 8432ed6 docs(architecture): consolidate B1-B4 baseline into architecture_system_context.md
| |/  
* |   86fe009 Merge pull request #133 from nghoquanghien-270206/docs/pa4-align-changelogs-pa3-baseline
|\ \  
| * | e2ee2a3 docs(pa4): align all PA4 change logs with PA3 submission baseline
* | |   a268351 Merge pull request #131 from nghoquanghien-270206/feat/uc22-uc09-referral-integration
|\ \ \  
| |/ /  
|/| |   
| * | dcfa378 feat(insurance): wire UC-22 severe-violation suspension referral handoff (T050)
* | |   51af1d9 Merge pull request #132 from nghoquanghien-270206/docs/pa4-add-missing-spec-changelogs
|\ \ \  
| |/ /  
|/| |   
| * | 2e4105a docs(pa4): add PA3-to-PA4 addition records for UC-20, UC-23, UC-25
|/ /  
* |   58e2115 Merge pull request #129 from nghoquanghien-270206/docs/uc22-uc09-referral-contract
|\ \  
| * | 42781ab docs(insurance): address PR 129 review (UC-16 admin actor, UC-22 title, plan.md, email triggers)
| * | f853cd7 docs(insurance): complete PA4-vs-PA3 changes_insurance log for UI polish and SpecKit 004
| * | b416a0f docs(insurance): polish prototype Admin/modal UI, add 22-A8b referral state, and refresh captures
| * | 0399da8 docs(insurance): align UC-22 22-A8 specs and SpecKit with UC-09.2 Migration 16 contract
* | |   bc47df1 Merge pull request #130 from nghoquanghien-270206/docs/pa4-tuition-spec-changelog
|\ \ \  
| * | | 8ae680b docs(tuition): align PA4 spec changelog with PA3 baseline and section 6
| * | | 4c8987b docs(tuition): add PA4 changelog for tuition request and search specs
| |/ /  
* | |   7ef19b0 Merge pull request #128 from nghoquanghien-270206/fix/pa4-class-apply-insert-grant
|\ \ \  
| * | | 8ea9037 fix(backend): omit status from class application insert payload
* | | |   edf8dcd Merge pull request #126 from nghoquanghien-270206/feat/pa4-wizard-time-picker
|\ \ \ \  
| |_|/ /  
|/| | |   
| * | | 26fc5b8 fix(frontend): update selected notice to admin and show class rate
| * | | 6642684 style(frontend): show full class tuition rate when applicant agrees
| * | | 2278d7f feat(frontend): add 24h time picker to tuition request wizard
| |/ /  
* | |   5c4db2c Merge pull request #127 from nghoquanghien-270206/feat/pa4-tutor-suspension-and-email
|\ \ \  
| |_|/  
|/| |   
| * | a3b130f fix(db): validate ticket engagement tutor in suspension referral rpc
| * | b2d4b27 fix(tutor): omit reinstated_note from non-admin tutor profile responses
| * | 15e39a6 docs(tutor): mark phase 13 convergence tasks complete
| * | 432ce07 feat(frontend): add tutor suspension admin portal and status views
| * | 30b0f88 feat(backend): add tutor suspension referrals, rpcs, and email outbox
| * | 041ead5 feat(db): add tutor suspension management migration and rls tests
| * | 15c97a9 docs(tutor): sync 002-tutor-profiles spec, plan, contracts, and tasks
| |/  
* |   03441b4 Merge pull request #80 from nghoquanghien-270206/docs/pa4-c1-container-diagram
|\ \  
| * | 55f8b77 docs(architecture): sync C1 container diagram with main 77d486e (Tutor, AI CV, and Google Gemini API)
| * | 2884854 docs(architecture): clarify SSR profiles read, VietQR browser image fetch, and auth fallback semantics in C1
| * | 39c426e docs(architecture): add C1 C4 Level 2 container diagram baseline from main
* | |   6bbeaeb Merge pull request #94 from nghoquanghien-270206/docs/b2-backend-database-auth-storage
|\ \ \  
| * | | 7449ece docs(architecture): sync b2 inventory with tuition and cv quota updates
| * | |   3d09d3f Merge remote-tracking branch 'origin/main' into docs/b2-backend-database-auth-storage
| |\ \ \  
| * | | | a2b3ec1 docs(architecture): remove source evidence and workflow notes from b2
| * | | | 2bb2b8d docs(architecture): address B2 review feedback and remove commit/branch refs
| * | | | bd9c067 docs(architecture): note per-row reviewers in b2 table sections
| * | | | 43caad0 docs(architecture): assign section-level reviewers in b2 inventory
| * | | | 629d21f docs(architecture): add b2 backend, database, auth, storage inventory
* | | | |   9720cb4 Merge pull request #110 from nghoquanghien-270206/docs/sync-tutor-component-map
|\ \ \ \ \  
| * | | | | e56812e docs(architecture): narrow UC-25 boundary and align three successful attempts
| * | | | | 59b7ebb docs(architecture): sync tutor component map with public auth, UC-11, and UC IDs
* | | | | |   eba625d Merge pull request #92 from nghoquanghien-270206/feat/ai-tutor-search-assistant
|\ \ \ \ \ \  
| |_|_|_|_|/  
|/| | | | |   
| * | | | | a2d37b1 fix(ai-assistant): fix long-message area scan, policy copy, and routes
| * | | | | f3f6387 docs(ai-assistant): sync hidden routes and checklist link in spec kit
| * | | | | b8f0320 fix(ai-assistant): align policy SSoT, handoff, matching, and chat UX
| * | | | |   f18ca49 Merge remote-tracking branch 'origin/main' into feat/ai-tutor-search-assistant
| |\ \ \ \ \  
| | | |_|/ /  
| | |/| | |   
| * | | | | d1387b4 feat(ai-assistant): align UC-24 search and add grounded policy harness
| * | | | |   ad81180 Merge remote-tracking branch 'origin/main' into feat/ai-tutor-search-assistant
| |\ \ \ \ \  
| * | | | | | 813cf4f feat(ai-assistant): implement UC-24 AI tutor search assistant
| | |_|_|/ /  
| |/| | | |   
* | | | | |   3f6915c Merge pull request #124 from nghoquanghien-270206/feat/pa4-admin-select-candidate
|\ \ \ \ \ \  
| * | | | | | ce00626 chore(tuition): remove leftover X5 outbox note and unused select field
| * | | | | | 97bbf09 docs(uc): reorder changelog, sync spec kit, and remove email promises
| * | | | | | 2da3832 test(db): sync PGlite suites with migration 15 admin selection
| * | | | | | cb88fa0 fix(frontend): fix admin queue copy, paused link, and header active nav
| * | | | | | eb165cc fix(backend): drop business email enqueue and raise admin list errors
| * | | | | | 615929c feat(frontend): add admin candidate selection portal view
| * | | | | | d79917b feat(backend): add admin candidate queue and selection api
| * | | | | | 8d5651c feat(db): restrict select_tuition_candidate rpc to admin
| * | | | | | 12d7669 docs(uc): transfer UC-16 candidate selection to admin
* | | | | | |   a06d6c6 Merge pull request #125 from nghoquanghien-270206/docs/pa4-tutor-spec-referral-policy-cleanup
|\ \ \ \ \ \ \  
| * | | | | | | 60b0b0b docs(tutor): add suspension referral flow and refresh UC-10 docs
* | | | | | | |   ad59523 Merge pull request #119 from nghoquanghien-270206/docs/pa4-weekly-report-week1
|\ \ \ \ \ \ \ \  
| |_|/ / / / / /  
|/| | | | | | |   
| * | | | | | | 6adb65b docs(management): align Sprint 4 Week 1 report with GitHub PR history and replace Notion evidence image
| * | | | | | | 17ba928 docs(management): add Sprint 4 Week 1 weekly report and Notion evidence
| | |_|_|/ / /  
| |/| | | | |   
* | | | | | |   e253e24 Merge pull request #123 from nghoquanghien-270206/feat/pa4-remove-profile-cta
|\ \ \ \ \ \ \  
| |_|/ / / / /  
|/| | | | | |   
| * | | | | | 8b0e0e4 feat(tutors): remove request-creation CTA from public tutor profile and sync specs
* | | | | | |   778ed5b Merge pull request #121 from nghoquanghien-270206/docs/insurance-uc25-spec-clarifications
|\ \ \ \ \ \ \  
| * | | | | | | 2d0bfc5 docs: merge main and resolve PR 121 review findings
| |\| | | | | | 
| * | | | | | | 6108f6d docs: align changes_insurance.md with full PA3 submission baseline
| * | | | | | | 76e7a19 docs: rewrite changes_insurance.md to compare PA4 against PA3 baseline
| * | | | | | | 9902d6c docs: sync insurance HTML prototype scenarios and clarification captures
| * | | | | | | 81ab4e8 docs: clarify insurance use cases and CV specification
| | |/ / / / /  
| |/| | | | |   
* | | | | | |   1afa059 Merge pull request #122 from nghoquanghien-270206/docs/pa4-tutor-spec-suspension-email-gender
|\ \ \ \ \ \ \  
| |_|/ / / / /  
|/| | | | | |   
| * | | | | | 8e177a7 docs(tutor): clarify UC-09 email privacy and UC-09.2 boundaries
| * | | | | | 6bc145a docs(tutor): add UC-09.2 suspension and sync PA4 specs
| |/ / / / /  
* | | | | |   2263c01 Merge pull request #115 from nghoquanghien-270206/docs/speckit-insurance-alignment
|\ \ \ \ \ \  
| * | | | | | 3606a15 docs(insurance): resolve remaining PR 115 review items
| * | | | | | 4487694 docs(insurance): address PR 115 review findings
| * | | | | | 8961094 docs(insurance): align SpecKit with manual refunds and current architecture
| |/ / / / /  
* | | | | |   53bb968 Merge pull request #116 from nghoquanghien-270206/codex/use-case-changes-log
|\ \ \ \ \ \  
| * | | | | | c2480e6 docs: clarify UC18 receipt and deposit return emails
| * | | | | | 797a788 docs: separate Tuition specification from model review
| * | | | | | 84af81a docs: keep email contract in owned Tuition specification
| * | | | | | b8061df docs: align assignment emails and tutor moderation review
| * | | | | | facbd15 docs(use-case-model): consolidate model and PA3-to-PA4 change logs
| * | | | | | 6c4fc8b docs(use-case-model): compare PA4 changes against submitted PA3
| * | | | | | e291601 docs(use-case-model): scope supplementary changes to PA4 revisions
| * | | | | | f35e185 docs(use-case-model): add supplementary PA3 to PA4 change log
| |/ / / / /  
* | | | | |   e5f9f9c Merge pull request #117 from nghoquanghien-270206/docs/align-auth-uc-and-specs-pa4
|\ \ \ \ \ \  
| |/ / / / /  
|/| | | | |   
| * | | | | f3cda22 docs(spec): sync quickstart.md with 12/12 auth tests and Tier 3 completion status
| * | | | | 7e70a14 docs(auth): add Administrator redirect flow to auth specs and PA4 change log
| * | | | | fe4bfa0 docs(spec): sync 001-authentication data-model, quickstart, research, and backend auth contracts
| * | | | | 2ed1cf2 docs(spec): reconcile 001-authentication spec, plan, and tasks with PA4 architecture and UI
| * | | | | eb5fe06 docs(uc): align authentication_use_cases.md with PA4 Vision, live HomeMarketplace, and auth UI
* | | | | |   77d58c7 Merge pull request #114 from nghoquanghien-270206/fix/polish-home-marketplace-ui
|\ \ \ \ \ \  
| |/ / / / /  
|/| | | | |   
| * | | | | 631a77f fix(home): remove redundant Online option from area filter dropdown
| * | | | | c5a0391 style(home): restore original 2-tab homepage UI backed by real PA4 APIs
* | | | | |   762e843 Merge pull request #113 from nghoquanghien-270206/fix/auth-password-visibility-and-signin-layout
|\ \ \ \ \ \  
| * | | | | | 6e766ce fix(auth-ui): add password visibility toggle and polish sign-in/register layout
| |/ / / / /  
* | | | | |   c6edee3 Merge pull request #112 from nghoquanghien-270206/fix/uc25-cv-quota-success-only
|\ \ \ \ \ \  
| |/ / / / /  
|/| | | | |   
| * | | | | 955438f fix: align CV prototype preview with browsing UI
| * | | | | 22621a9 fix: address final UC-25 quota review findings
| * | | | | a8798a2 feat: browse saved tutor CV versions and log uncertain writes
| * | | | | 03bf79f fix(uc25): enforce successful CV quota at database boundary
| * | | | | 7b795b7 fix(uc25): count only succeeded AI CV generations in quota
| | |_|/ /  
| |/| | |   
* | | | |   3fd9658 Merge pull request #73 from nghoquanghien-270206/docs/pa4-b4-system-context
|\ \ \ \ \  
| * | | | | 7d08908 docs(arch): address B4 review feedback on B1-B3 alignment, UC scope, and README
| * | | | |   adb95bd Merge remote-tracking branch 'origin/main' into docs/pa4-b4-system-context
| |\ \ \ \ \  
| * | | | | | d261590 docs(arch): sync B4 system context with 13 migrations and UC-25 ownership
| * | | | | | 1de1096 docs(architecture): align B4 with approved PA4 Vision tutor-tuition policy and Guest UC-24 scope
| * | | | | | 8bb21bf docs(architecture): align B4 boundary and payment webhook with C1
| * | | | | | 37a67f7 docs(architecture): sync B4 system context with 7f5afcf and staging evidence
| * | | | | | d3fc29f docs(architecture): remove pending marker from B4 reviewer line
| * | | | | | d78511f docs(architecture): keep single top Author/Reviewer/Editor line in B4
| * | | | | | 31a449d docs(architecture): set Nguyễn Trần Trọng Nhân as B4 reviewer
| * | | | | | 6cbf27b docs(architecture): add B4 C4 Level 1 System Context diagram and explanation
* | | | | | |   c5f2693 Merge pull request #72 from nghoquanghien-270206/docs/pa4-c2-tuition-component-map
|\ \ \ \ \ \ \  
| * | | | | | | 714a66b docs(arch): address C2 review feedback on auth guards, validation, and Migration 13
| * | | | | | | 60567c4 docs(arch): sync C2 tuition component map with main and Migration 13
| * | | | | | | b08e210 docs(architecture): standardize C2 component map in English
| * | | | | | | 6571f11 docs(architecture): sync C2 component map with tuition rebuild 7f5afcf
| * | | | | | | f6d1636 docs(architecture): remove pending marker from C2 reviewer line
| * | | | | | | 140090e docs(architecture): keep single top Author/Reviewer/Editor line in C2
| * | | | | | | bb2a6ce docs(architecture): set Nguyễn Trần Trọng Nhân as C2 reviewer
| * | | | | | | 40f3cf2 docs(architecture): add C2 Tuition component map (C4 Level 3)
| |/ / / / / /  
* | | | | | |   d0e7133 Merge pull request #96 from nghoquanghien-270206/docs/pa4-d2-deployment-verification
|\ \ \ \ \ \ \  
| |_|/ / / / /  
|/| | | | | |   
| * | | | | | 267c391 docs(arch): add D1 discrepancies section and sync D2 summary with 04/12 recheck
| * | | | | | 9ad7c42 docs(arch): add 04/12 staging recheck evidence to D2 verification report
| * | | | | | 5af6d8d docs(architecture): standardize D2 verification report in English
| * | | | | | e9b8860 docs(architecture): add D2 deployment verification and read-only X6 report
* | | | | | |   df6eb2e Merge pull request #84 from nghoquanghien-270206/feat/pa4-tuition-vo-clean
|\ \ \ \ \ \ \  
| * | | | | | | 0e1a4d2 fix(tuition): align gender labels and estimate and review wording
| * | | | | | |   84c6a39 Merge branch 'main' into feat/pa4-tuition-vo-clean
| |\ \ \ \ \ \ \  
| * | | | | | | | 2331fb1 docs(tuition): remove PR number from build directory
| * | | | | | | | 15cac7f fix(tuition): resolve uniform contract and application status review
| * | | | | | | | 98cb0fb docs(tuition): remove Phase 11 notes and agent-turn text to match SSoT
| * | | | | | | |   7107934 Merge remote-tracking branch 'origin/main' into feat/pa4-tuition-vo-clean
| |\ \ \ \ \ \ \ \  
| | | |_|_|/ / / /  
| | |/| | | | | |   
| * | | | | | | | 4747d0a revert(tuition): remove Phase 11 variable durations and migration 14 to align with SSoT uniform duration
| * | | | | | | | 7bf6f3f fix(tuition): clean PR/path refs in docs and degrade gracefully without Navigation API
| * | | | | | | | 7dc79a3 feat(tuition): support per-lesson variable durations, homepage previews, and migration 14
| * | | | | | | |   105cb04 Merge remote-tracking branch 'origin/main' into feat/pa4-tuition-vo-clean
| |\ \ \ \ \ \ \ \  
| * | | | | | | | | 8970d74 fix(tuition): guard edited drafts across shared navigation
| * | | | | | | | | 8a1a301 fix(tuition): complete public cards and align PA4 prototype
| * | | | | | | | | 05a5a53 fix(tuition): address PR84 UI, spec consolidation, and diff scope review findings
| * | | | | | | | |   eb106f7 Merge remote-tracking branch 'origin/main' into feat/pa4-tuition-vo-clean
| |\ \ \ \ \ \ \ \ \  
| | | |_|_|/ / / / /  
| | |/| | | | | | |   
| * | | | | | | | | 5e4dc34 docs(tuition): note confirmed publish fallback and test plan for T009
| * | | | | | | | | bc7628c docs(tuition): finalize non-rate M4 scope, DB prerequisites and acceptance script
| * | | | | | | | | 7f5afcf feat(tuition): complete non-rate M4 search, audit fixes and PA4 docs sync
| * | | | | | | | |   1a9c626 Merge remote-tracking branch 'origin/main' into feat/pa4-tuition-vo-clean
| |\ \ \ \ \ \ \ \ \  
| * | | | | | | | | | 1c2e3d1 test(rls): stabilize prepaid quote fixtures across pilot dates
| * | | | | | | | | | ab81b34 feat(tuition): align M1-M3 with insurance pause RPCs and clean landing CTA
| * | | | | | | | | |   72fd798 Merge remote-tracking branch 'origin/main' into feat/pa4-tuition-vo-clean
| |\ \ \ \ \ \ \ \ \ \  
| * | | | | | | | | | | 6b6a146 chore(tuition): local checkpoint M1-M3 before merging origin/main
* | | | | | | | | | | |   6e35f4c Merge pull request #105 from nghoquanghien-270206/codex/use-case-model-vision-sync
|\ \ \ \ \ \ \ \ \ \ \ \  
| |_|_|_|_|_|_|/ / / / /  
|/| | | | | | | | | | |   
| * | | | | | | | | | | 50e241f docs(use-case-model): align admin role and tutor boundary labels
| * | | | | | | | | | | a4a4541 docs(use-case-model): clarify calendar sources and AI search flows
| * | | | | | | | | | |   4d8e150 docs(use-case-model): sync merged module specifications from main
| |\ \ \ \ \ \ \ \ \ \ \  
| | | |_|_|_|_|/ / / / /  
| | |/| | | | | | | | |   
| * | | | | | | | | | | 28bc299 docs(use-case-model): sync UC-18..25 with merged specs per Thuy Hien review
| * | | | | | | | | | | 84dc119 docs(use-case-model): restore uniform session duration rule to match Vision and DB migration
| * | | | | | | | | | | 5e97965 docs(use-case-model): address all PR #105 review comments (blockers, majors, SSoT, minors)
| * | | | | | | | | | | 467bef8 docs(use-case-model): clarify tutor suspension, UC-24 guest scope, and SSoT spec links
| * | | | | | | | | | | 974cd3b docs: restore school student tutor eligibility after PR107
| * | | | | | | | | | |   92c38f4 Merge remote-tracking branch 'origin/main' into codex/use-case-model-vision-sync
| |\ \ \ \ \ \ \ \ \ \ \  
| | | |_|_|_|_|/ / / / /  
| | |/| | | | | | | | |   
| * | | | | | | | | | | fa45419 docs: align use-case model with approved PA4 Vision
* | | | | | | | | | | |   11d3f8b Merge pull request #111 from nghoquanghien-270206/fix/sync-home-and-auth-pa4-vision
|\ \ \ \ \ \ \ \ \ \ \ \  
| |_|_|/ / / / / / / / /  
|/| | | | | | | | | | |   
| * | | | | | | | | | | 34e01c3 fix(home): remove verification badge on sample cards and label /tutors CTA accurately
| * | | | | | | | | | | 4a8b90a fix(home,auth): remove legacy trial booking and tutor pricing to align with PA4 Vision and UC specs
| | |_|_|_|_|_|_|_|/ /  
| |/| | | | | | | | |   
* | | | | | | | | | |   6ea3a29 Merge pull request #106 from nghoquanghien-270206/docs/uc20-uc23-specs-and-prototypes
|\ \ \ \ \ \ \ \ \ \ \  
| * | | | | | | | | | | 5a53ca7 docs(specs): isolate proposed DB names and relocate capture scripts
| * | | | | | | | | | | 29e423a docs(specs): add UC-20 messaging and UC-23 rating specs and prototypes
|/ / / / / / / / / / /  
* | | | | | | | | | |   54df262 docs & feat: sync schedule report 15m slots, SePay, Insurance & AI CV (#103)
|\ \ \ \ \ \ \ \ \ \ \  
| * \ \ \ \ \ \ \ \ \ \   e7ab91f Merge branch 'main' into fix/schedule-report-quarter-hour-ui-v2
| |\ \ \ \ \ \ \ \ \ \ \  
| |/ / / / / / / / / / /  
|/| | | | | | | | | | |   
* | | | | | | | | | | |   a54cedd Merge pull request #109 from nghoquanghien-270206/fix/sepay-only-insurance-docs
|\ \ \ \ \ \ \ \ \ \ \ \  
| * | | | | | | | | | | | 9f3fce6 docs(insurance): replace remaining VietQR references with SePay
|/ / / / / / / / / / / /  
* | | | | | | | | | | |   016746a Merge pull request #102 from nghoquanghien-270206/docs/pa4-project-plan-review
|\ \ \ \ \ \ \ \ \ \ \ \  
| * | | | | | | | | | | | 07951f0 docs(pa4): address latest project plan review
| * | | | | | | | | | | | 52b8ef7 docs: align project scope with merged vision
| * | | | | | | | | | | | 72d86ef docs(pa4): reconcile Sprint 3 carryover and detail Sprint 4
| * | | | | | | | | | | | aee26d7 docs(pa4): detail Sprint 4 task assignments
| * | | | | | | | | | | | e21e8f3 docs(pa4): add revised project plan draft
| | |/ / / / / / / / / /  
| |/| | | | | | | | | |   
* | | | | | | | | | | |   3e9b115 Merge pull request #91 from nghoquanghien-270206/docs/pa4-deployment-payment-sync
|\ \ \ \ \ \ \ \ \ \ \ \  
| |_|_|_|/ / / / / / / /  
|/| | | | | | | | | | |   
| * | | | | | | | | | | eb758a2 docs(pa4): correct insurance change log attribution
| * | | | | | | | | | | 4f9501d docs(pa4): move deployment notes to insurance change log
| * | | | | | | | | | | 81ebc2a docs(pa4): align Changes log with Vercel staging
| * | | | | | | | | | | 62d7321 docs(pa4): sync Vercel staging and payment provider roles
| | | * | | | | | | | |   6a3cdcf merge: align schedule report PR with main
| | | |\ \ \ \ \ \ \ \ \  
| |_|_|/ / / / / / / / /  
|/| | | | | | | | | | |   
* | | | | | | | | | | |   54d4393 Merge pull request #107 from nghoquanghien-270206/docs/pa4-vision-student-groups-sync
|\ \ \ \ \ \ \ \ \ \ \ \  
| |_|_|_|/ / / / / / / /  
|/| | | | | | | | | | |   
| * | | | | | | | | | | 590f126 docs(vision): preserve school and university student tutor groups
|/ / / / / / / / / / /  
* | | | | | | | | | |   638528c Merge pull request #104 from nghoquanghien-270206/docs/pa4-vision-sync
|\ \ \ \ \ \ \ \ \ \ \  
| * | | | | | | | | | | f17fc0e docs(vision): deduplicate payment timing block and trim layout width
| * | | | | | | | | | | 4396539 docs(vision): reconcile PA4 change report against PA3 baseline
| * | | | | | | | | | | 1aab2e0 docs(vision): align Vision Document with PA4 scope and NFRs
|/ / / / / / / / / / /  
* | | | | | | | | | |   bd7319c Merge pull request #101 from nghoquanghien-270206/docs/update-constitution-ssot
|\ \ \ \ \ \ \ \ \ \ \  
| * | | | | | | | | | | e8eaf1e docs(pa4): reconcile exact v1.0.0-to-v1.1.0 diff in Changes_constitution_pa4.md and Sync Impact Report
| * | | | | | | | | | | 2af17eb docs(pa4): align PA3 v1.0.0 baseline descriptions in Changes_constitution_pa4.md
| * | | | | | | | | | | cb08b02 docs(pa4): add Changes_constitution_pa4.md summarizing Constitution v1.0.0 to v1.1.0 SSoT refactor
| * | | | | | | | | | | afd43fc docs(constitution): simplify to pure SDD canonical anchors and remove reverse coupling
| * | | | | | | | | | | 627dd3e docs(constitution): address PR #101 review feedback and sync SSoT links across specs, architecture, and README
| * | | | | | | | | | | b7fc27d docs(constitution): refactor to v1.1.0 SSoT referencing vision_document and project_plan
| | |/ / / / / / / / /  
| |/| | | | | | | | |   
* | | | | | | | | | |   4e6360d Merge pull request #100 from nghoquanghien-270206/docs/pa4-vision-vercel-sepay
|\ \ \ \ \ \ \ \ \ \ \  
| |/ / / / / / / / / /  
|/| | | | | | | | | |   
| * | | | | | | | | | df39df4 docs(vision): use per-session tuition for class requests
| * | | | | | | | | | d1ce5bf docs(vision): apply staging and payment decisions
| * | | | | | | | | | e5cb458 docs(vision): align tutor onboarding and AI CV
| * | | | | | | | | | f8150e0 docs(pa4): record removal of tutor hourly rate
| * | | | | | | | | | 1e2d3a5 docs(pa4): propose Vercel and SePay vision updates
|/ / / / / / / / / /  
* | | | | | | | | |   fa354ae Merge pull request #98 from nghoquanghien-270206/docs/fix-pa3-auth-tasks-and-readmes
|\ \ \ \ \ \ \ \ \ \  
| * | | | | | | | | | c46ebc5 docs(auth): scope T009 to auth migration and restore pending live report status for T007/T028
| * | | | | | | | | | b63c4d4 docs(src): sync database migration source and Supabase access boundaries in src READMEs
| * | | | | | | | | | dc4da20 docs(auth): standardize 001-authentication tasks.md to consistent English
| |/ / / / / / / / /  
* | | | | | | | | |   b2376de Merge pull request #93 from nghoquanghien-270206/docs/c3-tutor-component-map
|\ \ \ \ \ \ \ \ \ \  
| * | | | | | | | | | 7bf8309 docs(architecture): remove remaining reference and sync-note violations in C3
| * | | | | | | | | | eaefccd docs(architecture): remove commit, branch, and baseline references from C3
| * | | | | | | | | | c909212 docs(architecture): add C3 tutor component map (C4 Level 3)
| | |_|_|_|_|/ / / /  
| |/| | | | | | | |   
* | | | | | | | | |   0ed4801 Merge pull request #99 from nghoquanghien-270206/docs/tutor-specification-cleanup
|\ \ \ \ \ \ \ \ \ \  
| * | | | | | | | | | 7aa9743 fix(tutor): align schedule reporting eligibility
| * | | | | | | | | | 2bfde5a docs(tutor): remove references and coordination notes
| |/ / / / / / / / /  
* | | | | | | | | |   985f730 Merge pull request #97 from nghoquanghien-270206/docs/ai-search-spec-prototype
|\ \ \ \ \ \ \ \ \ \  
| * | | | | | | | | | 1553716 docs(ai-assistant): hide internal policy sources in chat
| * | | | | | | | | | 9458fcc docs(ai-assistant): use natural Vietnamese chat replies
| * | | | | | | | | | 741e48c docs(ai-assistant): record UC-24 as a PA4 addition
| * | | | | | | | | | dc50ed5 docs(ai-assistant): align UC-24 specification and prototype
| |/ / / / / / / / /  
* | | | | | | | | |   fc380c3 Merge pull request #95 from nghoquanghien-270206/fix/pa4-tuition-db-rules-hardening
|\ \ \ \ \ \ \ \ \ \  
| |/ / / / / / / / /  
|/| | | | | | | | |   
| * | | | | | | | | 6c17938 fix(db): preserve controlled reopen transitions and guard request price_unit updates
| * | | | | | | | | 9777f0f fix(db): harden tuition fixed-duration and session unit rules
| |/ / / / / / / /  
* | | | | | | | |   8450414 Merge pull request #90 from nghoquanghien-270206/docs/pa4-d1-deployment-diagram
|\ \ \ \ \ \ \ \ \  
| |_|_|_|_|_|_|/ /  
|/| | | | | | | |   
| * | | | | | | | 4b56bdb docs(architecture): separate X3/X4 status and add Browser-to-Supabase fallback link in D1
| * | | | | | | | fd70469 docs(architecture): scope D1 reviewer to Uc Nguyen Anh Vo
| * | | | | | | | 9d9796c docs(architecture): add D1 deployment diagram for live Vercel staging and Supabase
| |/ / / / / / /  
* | | | | | | |   9d0addd Merge pull request #88 from nghoquanghien-270206/fix/tutor-profile-layout-and-schedule-report-entry
|\ \ \ \ \ \ \ \  
| |/ / / / / / /  
|/| | | | | | |   
| * | | | | | | 87df567 fix(tutor): use neutral status in schedule report class dialog
| * | | | | | | 18e22dc fix(tutor): sync UC-10 profile layout and UC-11 schedule report entry
|/ / / / / / /  
* | | | | | | 310e6f3 chore(deploy): trigger Vercel staging build
* | | | | | |   1e5bd60 Merge pull request #87 from nghoquanghien-270206/docs/pa4-ai-chatbot-spec-review
|\ \ \ \ \ \ \  
| * | | | | | | c1f9b2e docs(ai): add complete chatbot prototype screenshots
| * | | | | | | 57bf47e docs(ai): show in-page resizable chatbot and tutor names
| * | | | | | | 0ba2df9 docs(ai): keep tutor assistant in resizable page widget
| * | | | | | | 1370fab docs(ai): include chatbot prototype and correct PA4 owner
| * | | | | | | 028438b docs(ai): restore chatbot specification for review
| | |_|_|/ / /  
| |/| | | | |   
* | | | | | |   6cb7970 Merge pull request #85 from nghoquanghien-270206/docs/insurance-report-ownership
|\ \ \ \ \ \ \  
| * | | | | | | 2f8a7a0 docs(insurance): clarify schedule reporting ownership
| |/ / / / / /  
* | | | | | |   5db0151 Merge pull request #83 from nghoquanghien-270206/docs/pa4-tutor-spec-schedule-report-entry
|\ \ \ \ \ \ \  
| |/ / / / / /  
|/| | | | | |   
| * | | | | | b5ddeb9 docs(tutor): refine Bao lich hoc label, preconditions, and changelog
| * | | | | | a4fce47 docs(tutor): add schedule report entry in UC-11 and simplify UC-10
* | | | | | |   77d486e Merge pull request #64 from nghoquanghien-270206/codex/pa4-ai-tutor-cv
|\ \ \ \ \ \ \  
| * | | | | | | fa44040 docs(ai-cv): document three-attempt quota and refresh layouts
| * | | | | | | d4a8f8b docs(ai-cv): sync profile-driven CV flow and recapture prototype screens
| * | | | | | | 8f13755 docs(ai-cv): exclude desired hourly tuition from CV specification
| * | | | | | | d0b8adc docs: add tutor CV layout previews and align UC-25 flow
| * | | | | | | 2ac9108 docs: refine AI tutor CV spec and remove unsupported state
| * | | | | | | 9be1c72 docs: add PA4 AI tutor CV specification and prototype
* | | | | | | |   82cef72 Merge pull request #81 from nghoquanghien-270206/feat/ai-cv-integration
|\ \ \ \ \ \ \ \  
| |_|/ / / / / /  
|/| | | | | | |   
| * | | | | | | ae880b4 feat(ai-cv): integrate Gemini with three templates and generation quota
| * | | | | | |   6e0ba91 Merge Tutor module into AI CV integration branch
| |\ \ \ \ \ \ \  
| | |_|_|_|/ / /  
| |/| | | | | |   
| | * | | | | | 20245a0 feat(tutor): deprecate desired hourly rate and sync PR 76 UI
| | * | | | | |   7ba8c9f Merge remote-tracking branch 'origin/main' into feat/tutor-onboarding-academic-verify-schedule
| | |\ \ \ \ \ \  
| | * \ \ \ \ \ \   d38ac5a Merge remote-tracking branch 'origin/main' into feat/tutor-onboarding-academic-verify-schedule
| | |\ \ \ \ \ \ \  
| | * | | | | | | | eced9d5 chore(migrations): renumber tutor migration to #9 and sync X2 audit tests
| | * | | | | | | |   647e1a3 Merge remote-tracking branch 'origin/main' into feat/tutor-onboarding-academic-verify-schedule
| | |\ \ \ \ \ \ \ \  
| | | | |_|_|_|/ / /  
| | | |/| | | | | |   
| | * | | | | | | | b54487f feat(tutor): enforce db credential guard and expose approved gender
| | * | | | | | | | 0807794 fix(tutor): verify storage credentials and guard directory search race
| | * | | | | | | | d748e8d fix(tutor): address PR #68 review feedback and hardening
| | * | | | | | | | 3ed2d39 feat(tutor): implement onboarding, academic verification and schedule
* | | | | | | | | |   2fc0bf6 Merge pull request #82 from nghoquanghien-270206/fix/tutor-header-schedule-route
|\ \ \ \ \ \ \ \ \ \  
| |/ / / / / / / / /  
|/| | | | | | | | |   
| * | | | | | | | | 97e914a fix(nav): route Tutor Mode Lich day header tab to /tutors/schedule
|/ / / / / / / / /  
* | | | | | | | |   a8c09c7 Merge pull request #79 from nghoquanghien-270206/fix/sync-shared-ui-tutor-nav-and-motion
|\ \ \ \ \ \ \ \ \  
| |_|_|_|/ / / / /  
|/| | | | | | | |   
| * | | | | | | | 835acfb feat(ui): sync shared motion tokens and standard easing curve from PR #77
| * | | | | | | | 2643119 fix(nav): rename Tutor Mode schedule label from Lich hoc to Lich day per PR #77
| | |_|_|_|_|_|/  
| |/| | | | | |   
* | | | | | | |   c175b29 Merge pull request #76 from nghoquanghien-270206/docs/pa4-tutor-spec-remove-rate-gencv
|\ \ \ \ \ \ \ \  
| |_|_|_|/ / / /  
|/| | | | | | |   
| * | | | | | | 6a1b3d2 docs(tutor): align specs and prototype with shared Lich day and motion rules
| * | | | | | | 418c074 Merge remote-tracking branch 'origin/main' into docs/pa4-tutor-spec-remove-rate-gencv
| |\| | | | | | 
| * | | | | | | 4082b0e docs(tutor): remove desired hourly rate and add AI CV entry in specs
| | |_|/ / / /  
| |/| | | | |   
* | | | | | |   2c9a48c Merge pull request #78 from nghoquanghien-270206/doc/c4-insurance-component-map
|\ \ \ \ \ \ \  
| |_|/ / / / /  
|/| | | | | |   
| * | | | | | f998fb3 docs(c4): map insurance components and integration boundaries
| |/ / / / /  
* | | | | |   c2f1c8b Merge pull request #77 from nghoquanghien-270206/docs/pa4-shared-ui-tutor-schedule-and-motion
|\ \ \ \ \ \  
| * | | | | | 9f62823 docs(ui): use Lich day in tutor header and add micro-animation rules
| |/ / / / /  
* | | | | |   a2c4b82 Merge pull request #75 from nghoquanghien-270206/docs/pa4-b1-frontend-tech-stack
|\ \ \ \ \ \  
| * | | | | | d405827 docs(b1): restrict inventory to committed baseline after review
| * | | | | | c9d97f4 docs(pa4): align B1 hosting and payment direction
| * | | | | | 9a68e35 docs(pa4): add B1 frontend technology inventory
| |/ / / / /  
* | | | | |   d4be4ac Merge pull request #69 from nghoquanghien-270206/feat/pa4-thien-bookings-insurance-ai
|\ \ \ \ \ \  
| |/ / / / /  
|/| | | | |   
| | | | * | f4b8e9a fix: verify schedule slots across API and frontend
| | | | * | 4cae022 fix: align insurance and CV flows with reviewed prototypes
| | | | * | 29a74e8 docs(insurance): align SePay receipts and manual refunds with Vision
| | | | * | 89d797f fix(schedule-report): use quarter-hour time choices and refresh prototype
| | |_|/ /  
| |/| | |   
| * | | | 9154078 fix(insurance): address security and integration review findings
| * | | |   6950b9f feat(insurance): replace legacy flows with settlement, schedule and refund review UI
| |\ \ \ \  
| |/ / / /  
|/| | | |   
* | | | |   eae10c3 Merge pull request #71 from nghoquanghien-270206/fix/auth-role-switch-and-home-ui
|\ \ \ \ \  
| |_|_|_|/  
|/| | | |   
| * | | | 9e1f8a2 fix(ui): remove hero punctuation, trust bar, and featured tutors subtitle
| * | | | fdc2c56 fix(auth): fix fetch Illegal invocation in browser, add safe role-switch fallback, and show restricted dialog
| * | | | c0d8bbb fix(ui): remove outdated hero subtitle on landing page
| * | | | fe2a12c feat(storage): increase avatar upload limit from 2MB to 10MB across UI and Supabase bucket
| * | | | 718a607 fix(auth): restore safe Supabase fallback for role switching and show restricted dialog
| * | | | a57f727 fix(backend): allow 127.0.0.1 alongside localhost in default local CORS origins
|/ / / /  
| * | | 75dcb85 fix(pa4): resolve insurance review blockers
| * | | 0e28abc fix(pa4): connect insurance flows to authenticated data
| * | |   2e41e5d Merge remote-tracking branch 'origin/main' into fix/pa4-insurance-remediation-thien
| |\ \ \  
| |/ / /  
|/| | |   
* | | |   a0b6d2d Merge pull request #67 from nghoquanghien-270206/fix/pa4-x2-rls-audit
|\ \ \ \  
| * | | | 388ebdd docs(architecture): record 3/3 sign-off and Supabase dev smoke-test checklist in X2 report
| * | | | b7ff106 docs(architecture): sync x2 rls audit report and 8/8 test evidence for tutor hardening
| * | | | 2ea0476 fix(rls): harden tutor credential locking, storage delete, suspension backfill, and schedule view
| * | | | 317cc0d docs(architecture): sync x2 rls audit matrix for financial tutor mode gating
| * | | | 3e21073 fix(rls): gate financial select policies on verified tutor mode
| * | | | 8d67ded docs(architecture): add X2 RLS access control audit report and update X1 sign-off
| * | | | 86867ba fix(auth): enforce confirmed email in middleware and harden profile API validation
| * | | | 541a1ad feat(supabase): harden X2 RLS policies, storage guards, and real-role audit tests
| | |/ /  
| |/| |   
* | | |   a6f3bbe Merge pull request #66 from nghoquanghien-270206/docs/pa4-b3-cloud-inventory
|\ \ \ \  
| |/ / /  
|/| | |   
| * | | 9ad0069 docs(architecture): clarify @supabase/ssr cookie defaults and Google OAuth callback hop in B3
| * | | 4383ac4 docs(pa4): add B3 cloud and third-party services inventory baseline synced to main
|/ / /  
* | |   cd6a577 Merge pull request #63 from nghoquanghien-270206/feat/pa4-x1-shared-schema
|\ \ \  
| * | | a96a2b4 docs(pa4): sync 6-file migration order, weekly_slots JSON contract, and X1 D8 log
| * | | 3f1dde3 fix(db): lock immutable decisions/completed payouts and align tutor_schedule_overview snapshots
| * | | e59bc5a fix(db): enforce tutor format/feedback checks, auto-bump revision version, and add admin review RPCs
| * | |   18457c0 Merge remote-tracking branch 'origin/main' into feat/pa4-x1-shared-schema
| |\ \ \  
| |/ / /  
|/| | |   
* | | |   9103360 Merge pull request #59 from nghoquanghien-270206/fix/auth-api-and-cors-hardening
|\ \ \ \  
| |_|_|/  
|/| | |   
| * | | 5811f4b test(frontend): verify uploaded avatar is preserved when GET reads old avatar before late PATCH commit
| * | | 90457b6 fix(frontend): keep uploaded avatar on uncertain PATCH outcomes to prevent late-commit breakage
| * | | 8fe97ac test(frontend): add unit tests for account mutation session guards and avatar cleanup
| * | | d7400ad fix(frontend): guard profile and role mutations against session switch and unsafe avatar cleanup
| * | | 99f6a04 fix(db): allow authenticated users to delete own files in avatars bucket
| * | | 1991ccc fix(frontend): normalize API base URL, check session before avatar upload, and refresh profile on 403
| * | | 7217d3b fix(backend): reject wildcard or malformed CORS origins and add preflight tests
| * | | 2674184 fix(frontend): route profile updates and role switching through FastAPI endpoints
| * | | 2ebfb44 chore(backend): remove unused service-role key and document multi-origin CORS in .env.example
| * | | 922af8f fix(backend): support comma-separated CORS origins in FRONTEND_ORIGIN
| | * | 83c88ba docs(pa4): update X1 D6 decision log for ticket/engagement payout uniqueness and UC-11 slots
| | * | 0fccdbf fix(db): prevent multi-decision duplicate payouts and expose fixed slots in tutor schedule view
| | * | e4b005e docs(pa4): record X1 D6/D7 full-database hardening decisions and verification log
| | * | 3499ae0 fix(db): enforce payment, deposit refund, payout, claim, and evidence integrity constraints
| | * | 561a222 fix(db): enforce composite application-request FK on tuition_request_events
| | * | 8b33692 fix(db): harden tutor ownership FKs, payout immutability, and UC-10/X4 owner update RLS
| | * | dc66c68 docs(pa4): record X1 financial integrity constraints and domain sign-off
| | * | 50b2dff fix(db): enforce payment session, deposit refund, and payout integrity constraints
| | * | a8c5817 docs(pa4): update X1 decision log and verification evidence for engagement party constraints
| | * | ce6e55c fix(db): enforce engagement party composite FKs and source-row checks in contact RPC and schedule view
| | * | d3bdf00 fix(db): add composite unique source keys on tuition_requests and class_applications
| | * | a27512d fix(db): enforce composite FK for tutor_profile_revisions ownership
| | * | f58b8e3 docs(pa4): add X1 shared database schema ERD, decision log, and Supabase dev evidences
| | * | ceea952 docs(db): document official X1 5-file migration execution order
| | * | 4e4bba6 feat(db): add X1 insurance, shared X5 email notifications, and UC-11 schedule view migration
| | * | ffb680a feat(db): add consolidated X1 tuition requests and applications migration
| | * | 25f2c1f feat(db): add X1 tutor profile, credentials, ai cv, and payout accounts migration
| |/ /  
|/| |   
* | |   92bdc38 Merge pull request #60 from nghoquanghien-270206/docs/pa4-tutor-schema-proposal
|\ \ \  
| * | | d59c8e4 docs(pa4): propose tutor profile, schedule, and ai cv database schema
|/ / /  
* | |   157568b Merge pull request #58 from nghoquanghien-270206/feat/pa4-thien-db
|\ \ \  
| |/ /  
|/| |   
* | |   db578cd Merge pull request #57 from nghoquanghien-270206/fix/auth-pages-and-security
|\ \ \  
| * | | eeed0d5 fix(auth): redirect to sign-in with reset success confirmation instead of remount-sensitive local state
| * | |   557127f Merge branch 'fix/auth-contract-and-db' into fix/auth-pages-and-security
| |\ \ \  
| | * | | 451e808 fix(landing): wait for profile load and preserve apply-class context until tutor mode switch
| * | | | 3bed8df test(auth): add live recovery callback and reset-password render checks
| * | | | 5d6d4aa fix(auth): unify recovery PKCE code exchange in /auth/callback and remove client double-exchange
| * | | | 1a7bd44 test(auth): add live http middleware and route verification mode
| * | | | 8d6c314 fix(auth): route google oauth through /auth/callback and handle exchange failures
| * | | | 5fde324 fix(auth): fix hook ordering and verify recovery session on reset-password
| * | | | 2a0fc6b Merge branch 'fix/auth-contract-and-db' into fix/auth-pages-and-security
| |\| | | 
| | * | | 9a0a98b fix(backend): log raw 400 db errors server-side and return safe client message
| | * | | 26bfe2e fix(auth): fallback to local signOut and clear supabase session cookies on failure
| | * | | 9097175 fix(landing): restore protected cta modal context on landing instead of 404 routes
| * | | | 26e8698 test(auth): synchronize validation schemas and route guard assertions
| * | | | 4fdcaaa fix(auth): preserve pending email on verify, validate reset token and clean up demo text
| * | | | bb7ec48 feat(auth): enforce server-side route guards and add oauth callback handler
| |/ / /  
| * | | cf5ca56 fix(landing): preserve intended destinations for protected hero and class ctas
| * | | ce3b3e7 feat(auth): persist cropped avatar to supabase storage and ensure resilient sign out
| * | | 3c6bc35 fix(backend): propagate 400 validation errors in account profile update
| * | | 62fc6bc fix(db): add avatars storage bucket, update tutor view and remove is_parent constraint
|/ / /  
| | * 9e1ca20 feat(pa4): generate bookings, insurance, schedule report, AI chatbot and AI CV backend and frontend
| |/  
| * 2484978 docs: specify PA4 insurance schema columns and states
| * 63723e3 docs: clarify PA4 insurance schema scope
| * eeaaeb6 docs: insurance claims to ticket arbitration flow
| * 8b5e774 docs(pa4): propose insurance database schema
|/  
*   84855c0 Merge pull request #55 from nghoquanghien-270206/release/pa3-final-submission
|\  
| * 64d61aa docs: align README with actual PA3 deliverables and rollover extra work to PA4
| * 283fad8 release(pa3): add finalized PA3-Group10 submission package with 26 PDFs and prototypes
| * 84daa00 docs: update README with meetings 9-10, mark PA03 completed, and bump commit badge
| * 90eaac6 chore(git): ignore local PDF generation script build_pa3_pdfs.js
|/  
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
