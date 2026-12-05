# AI Usage Report (Sprint 4 — PA4)
> **Author:** Group 10 (IntroSE - Class 24C02) | **Reviewer:** Group 10 Peer Reviewers | **Editor:** Nguyễn Hồ Quang Hiển

---

## 1. AI Usage Declaration

Following the official course AI usage policy (HCMUS Faculty of Information Technology — *AI Usage Guidelines*), Team 10 (**TutorBridge**) transparently logs all generative AI usage across **Sprint 4 (PA4)**. AI tools were strictly utilized as technical reference guides, codebase navigation aids, specification/rubric consistency auditors, debugging assistants, and documentation language reviewers.

All core engineering deliverables—including revised Use-Case Specifications, C4 software architecture and deployment diagrams, Supabase PostgreSQL migrations and RLS policies, Next.js 15 & FastAPI full-stack implementations, Spec Kit artifacts, and narrated demonstration videos—were authored, reviewed, executed, and validated manually by team members.

---

## 2. Sprint 4 (PA4) Detailed AI Usage Log

### 2.1. Member: Nguyễn Hồ Quang Hiển
*Role: Technical & DevOps Lead / Subsystem 1 Owner: Public Landing Portal, Authentication & Core Account Management*

#### 2.1.1. GitHub Review Governance & Dismissing Stale Change Requests

- **Gemini.** Model 4 Neon Medium, Google, Antigravity Desktop, accessed 18:08 on Dec 04, 2026, prompt: *"Làm sao xóa mấy cái request_changes của Hiền và Nhân để mình merge đâyy"*, used to verify the proper GitHub repository-administrator procedure for clearing outdated `CHANGES_REQUESTED` blocks on verified pull requests (`PR #105` and `PR #84`) without erasing review audit history; AI generated a two-option administrative guide explaining that GitHub intentionally retains historical reviews for auditability and uses `Dismiss review` instead of deletion—detailing both the GitHub Web UI workflow (`Show all reviewers` → `Dismiss review` with a justification note, plus switching draft PR `#105` to `Ready for review`) and the equivalent PowerShell `gh` CLI commands (`gh api -X PUT .../pulls/105/reviews/6185234244/dismissals` citing verified commit `50e241f`, followed by `gh pr ready 105`). The student verified that all requested review items from Thúy Hiền and Trọng Nhân had been resolved at the latest commits, dismissed the stale blocks with transparent audit justifications, and merged PR `#105` and PR `#84` into `main` (`ai_QH_1.jpg`).

![Evidence ai_QH_1](../images/pa4-evidences/ai_QH_1.jpg)
<p align="center">Figure 1: AI usage evidence ai_QH_1 — Dismissing stale GitHub review blocks while preserving audit history.</p>

---

#### 2.1.2. Staging Deployment Readiness Audit Ahead of Smoke Testing (X6)

- **Gemini.** Model 4 Neon Medium, Google, Antigravity Desktop, accessed 20:32 on Dec 04, 2026, prompt: *"Giờ mình tự merge và deply lên Vercel, để Anh Võ có thể tiếp tục hoàn thành X6 đúng không nhỉ ? + X6 — Smoke test bản staging | Anh Võ | 3/12/2026 : Kiểm tra đăng nhập, tìm gia sư, tạo yêu cầu, đặt lịch trên URL staging; ghi kết quả và lỗi. Mỗi chủ mảng xác nhận lỗi thuộc phần mình."*, used to check whether the latest `main` branch contained all required code merges and environment/migration prerequisites before triggering Vercel staging deployments for teammate Anh Võ's `X6` smoke test; AI generated a pre-deployment readiness check against `main` (`3fd9658`, after merging PRs `#72`, `#73`, and `#96`), confirming that all four core user flows required for `X6`—Authentication/Home (`PR #111`), Tutor & `UC-11`, Tuition (`PR #84`), and Bookings/Insurance/AI CV—were already merged, listing two remaining open code PRs (`PR #92` for `UC-24` AI search assistant and `PR #112` for `UC-25` CV quota counting), and recommending immediate staging deployment for core smoke testing with a follow-up redeploy after those two PRs merged alongside four pre-deploy environment checks. The student verified the live Supabase migrations and Vercel environment variables, triggered the frontend and backend staging deploys, and notified Anh Võ to begin staging verification (`ai_QH_2.jpg`).

![Evidence ai_QH_2](../images/pa4-evidences/ai_QH_2.jpg)
<p align="center">Figure 2: AI usage evidence ai_QH_2 — Auditing main branch merge readiness before Vercel staging deployment for X6.</p>

---

#### 2.1.3. Cross-Module UX & Use-Case Flow Analysis After AI Chatbot Tutor Lookup

- **Gemini.** Model 4 Neon Medium, Google, Antigravity Desktop, accessed 17:15 on Dec 05, 2026, prompt: *"Giờ phần AI Chatbot, khi trích xuất được list danh sách gia sư. Bấm vào gia sư đó thì bắt đầu vào profile gia sư, cho hỏi là trong các file đặc tả và UC-model có mô tả hướng đi tiếp theo nào không ? Nếu không thì hãy đề xuất thử luồng UC-model tiếp theo để người học có thể đăng ký học gia sư này nhưng vẫn qua trung gian là admin/hệ thống. Ví dụ trong phần hồ sơ gia sư khi đã bấm vào, thì cái nút \"Đăng yêu cầu học\" đang bị sai lệch, không có ý nghĩa có thể thay bằng nút gì đó giúp thông báo đến admin là người học này muốn học gia sư này"*, used to inspect whether current specifications and frontend code defined an admin-mediated booking action on public tutor profiles opened from `UC-24` AI Chatbot results and evaluate clean UX/UC-Model alternatives; AI generated a cross-file review covering `ai_tutor_search_specifications.md` (`UC-24`), `tuition_request_search_specifications.md` (`UC-13`), `use_case_model.md` (`UC-26`), and `PublicTutorDetail.tsx` (line `148`), confirming that no tutor-specific request flow existed and that the existing CTA was a generic `<Link href="/requests/new">` that discarded the viewed tutor's context, while emphasizing that any follow-up path must still route through `UC-16 (Selected) → UC-18 (SePay fee/deposit) → UC-17 (schedule reporting) → UC-19 (30-day insurance)` to prevent pre-payment contact disclosure. The student discussed the findings with Anh Võ and Trọng Nhân, resulting in removing the misleading request-creation CTA from public tutor profiles (commit `8b0e0e4`) and transferring `UC-16` candidate selection authority to Administrators (`ai_QH_3.jpg`).

![Evidence ai_QH_3](../images/pa4-evidences/ai_QH_3.jpg)
<p align="center">Figure 3: AI usage evidence ai_QH_3 — Analyzing UC-24 to UC-13 tutor profile navigation and admin-mediated handoff constraints.</p>

---

#### 2.1.4. UC-18 Brokerage Fee Policy & Admin Role Clarification During Peer Review

- **Gemini.** Model 4 Neon Medium, Google, Antigravity Desktop, accessed 17:20 on Dec 04, 2026, prompt: *"UC-18 là cái gì, nói rõ ra xem nào ? Tao không mở xem được, mày giải thích luôn đi"*, used during peer review of `use_case_model.md` (`PA4-UC-08`) to quickly clarify the business rules, fee plans, deadlines, and Administrator scope of `UC-18` (`FEE-01`) owned by teammate Thúy Hiền; AI generated a concise breakdown of `UC-18 (Settle Brokerage Fee via SePay)` covering its trigger after `UC-16` selection, the two four-week fee plans (launch pilot `01/12/2026–31/01/2027` with 30% prepaid or 35% postpaid plus a separate `100,000 VND` deposit; 35% prepaid only from `01/02/2027`), QR timing rules (24-hour opening window and 15-minute bank transfer completion window, routing late transfers to `UC-22`), and the exact Administrator responsibility (monitoring inbound SePay payments and manually executing ordinary `100,000 VND` deposit returns with transfer reference and private receipt proof), explaining why the overview diagram must label `Admin — UC-18` as `Monitor & manual deposit return`. The student cross-checked these rules against `insurance-specifications.md` and `use_case_model.md` and verified the corrected `Admin–UC-18` actor boundary on PR `#105` (`ai_QH_4.jpg`).

![Evidence ai_QH_4](../images/pa4-evidences/ai_QH_4.jpg)
<p align="center">Figure 4: AI usage evidence ai_QH_4 — Reviewing UC-18 fee settlement rules and Administrator manual deposit return boundaries.</p>

---

#### 2.1.5. Tracing Supabase SQL Migrations #9 and #11 for Live Database Sync

- **Gemini.** Model 4 Neon Medium, Google, Antigravity Desktop, accessed 21:15 on Dec 04, 2026, prompt: *"Migration 9 và Migration 11 là của PR nào ? Ai đảm nhiệm"*, used during live Supabase migration synchronization to identify the originating pull request, author, and schema changes of Migrations `#9` and `#11` that had been skipped between manual runs; AI generated a Git provenance summary tracing both files to Nguyễn Trần Trọng Nhân (`bamibosua`) under `PR #68` (`feat(tutor): implement onboarding, academic verification and schedule`, merged `01/12/2026`), detailing `Migration 9` (`20261129100000_tutor_workflow_helpers_gender_and_guard.sql`, commit `eced9d5`, adding `approved_gender` to `tutor_profiles` and `public_tutors`, a credential guard trigger, and three profile submission/revision RPCs) and `Migration 11` (`20261130100000_deprecate_tutor_desired_hourly_rate.sql`, commit `20245a0`, relaxing the legacy tuition constraint and removing `hourly_rate_vnd` from `public_tutors`), and recommending sequential application of `9 → 11` to reconcile all 14 active migrations on Supabase. The student manually inspected both SQL migration files in `src/supabase/migrations/`, executed them in sequence on the shared Supabase instance, and verified schema consistency across staging (`ai_QH_5.jpg`).

![Evidence ai_QH_5](../images/pa4-evidences/ai_QH_5.jpg)
<p align="center">Figure 5: AI usage evidence ai_QH_5 — Tracing provenance of SQL Migrations #9 and #11 to synchronize live Supabase.</p>

---

---

### 2.2. Member: Nguyễn Trần Trọng Nhân
*Role: UI/UX & Quality Lead / Subsystem 2 Owner: Tutor Profile, Academic Verification, Schedule & AI Tutor Search*

#### 2.2.1. Spec Kit Tasks Language Consistency Audit

- **ChatGPT.** Model 6.1 Sol, OpenAI, ChatGPT Desktop (Codex), accessed 16:08 on Dec 04, 2026 (time visible in evidence), prompt: *"Tiến hành kiểm tra các file tasks.md đã làm, xem thử có bị bất đồng về ngôn ngữ không? Vì yêu cầu là tiếng Anh"*, used to audit English-language compliance across all existing Spec Kit `tasks.md` files under `src/specs/` against the PA4 submission rule (`PA4-2026.md`, line 110) requiring all documentation to be written in English; AI generated a structured file-by-file compliance table across three `tasks.md` files: flagging `001-authentication/tasks.md` (line 13) for extensive Vietnamese sections across implementation status, dependency diagrams, phase objectives, tasks `T001–T028`, verification notes, and coverage tables (while noting `T029–T033` were already in English); flagging `002-tutor-profiles/tasks.md` (line 283) for remaining Vietnamese screen/button labels and Phase 11–12 headings with a recommendation to translate headings and annotate UI labels in English; and flagging `004-bookings-insurance/tasks.md` (line 60) where Vietnamese remained only in quoted UI labels and verification messages, recommending English glosses for readability. The student manually verified the flagged lines in each `tasks.md` file, translated the remaining Vietnamese headings and UI annotations in `002-tutor-profiles/tasks.md` into English, and coordinated with the owners of `001-authentication` and `004-bookings-insurance` to standardize documentation language before PA4 packaging (`ai_TN_01.jpg`).

![Evidence ai_TN_01](../images/pa4-evidences/ai_TN_01.jpg)
<p align="center">Figure 1: AI usage evidence ai_TN_01 — Language consistency audit across Spec Kit tasks.md files.</p>

---

#### 2.2.2. Spec-Driven Development Process & Git History Audit

- **Gemini.** Model 4 Neon Medium, Google, Antigravity Desktop, accessed 10:15 on Nov 29, 2026, prompt: *"bạn hãy check lại phần làm feat tutor onboarding, xem có implement code trước, sau đó mới xây dựng các file spec hay plan tasks.md ... vii phạm trực tiếp tới qui trình hay không chỉ check qui trình này thôi, không sửa code, hay check đồng nhất gì hết, sau đó báo lại tôi"*, used to perform a read-only process compliance audit verifying whether the `feat/tutor-onboarding-academic-verify-schedule` branch followed the Spec Kit spec-first workflow rather than writing specifications retroactively after implementation; AI generated a brief audit conclusion stating there was no evidence of code-first retrofitting of `spec.md`, `plan.md`, or `tasks.md`, while noting transparently that the initial Spec Kit files and first implementation pass were bundled into a single commit (`3ed2d39`), leaving no separate commit checkpoints between planning and coding in Git history. As supporting evidence of forward (Spec Kit → Code) execution, AI cited the pre-existing use-case specification `tutor-profile-academic-verification-and-schedule-specifications.md` completed on `2026-11-21` (`8c041b9`, `723cb28`), the feature branch creation on `2026-11-27 23:37` from `cd6a577` (after merging schema `X1`) with first commit `3ed2d39` on `2026-11-28 01:11`, and preserved internal lifecycle headers inside `spec.md` (`Created: 2026-11-27`, `Status: Ready for Planning`) and `requirements.md` (`Validation pass 1 (2026-11-27)`). The student manually cross-checked the cited commit hashes and Spec Kit metadata, confirmed spec-first compliance without modifying code during the audit, and adopted separate per-phase commits for subsequent branches (`ai_TN_02.jpg`).

![Evidence ai_TN_02](../images/pa4-evidences/ai_TN_02.jpg)
<p align="center">Figure 2: AI usage evidence ai_TN_02 — Read-only Spec Kit workflow compliance check on the Tutor Onboarding branch.</p>

---

#### 2.2.3. Vision Document Scope Alignment Review (PA2–PA4 Rubrics)

- **Gemini.** Model 4 Neon Medium, Google, Antigravity Desktop, accessed 21:10 on Dec 03, 2026, prompt: *"bạn hãy đọc lại file PA2-2026.md trong project-requirements, để review xem file vision lúc này sẽ trong như thế nào, tôi đang cần chỉnh sửa nó để không phải sửa mỗi lần làm specs nữa"*, used to evaluate how `vision_document.md` compared against the official course requirements in `PA2-2026.md`, `PA3-2026.md`, and `PA4-2026.md`, and determine how to decouple high-level vision statements from low-level specification details that caused repeated edits; AI generated a rubric-based review citing `PA2-2026.md` (Section B, lines 49–80) alongside `PA3-2026.md` and `PA4-2026.md`, explaining that `vision_document.md` had grown to 360 lines because PA3 added low-level implementation and specification details beyond the requirement of a 3–5 sentence summary per feature plus 1–2 Mermaid workflow diagrams. AI proposed streamlining the document to approximately 170–210 lines (~5–6 PDF pages) across all six mandatory chapters while cleanly separating Spec Kit and Architecture details. The student verified the referenced rubric passages directly in `PA2-2026.md` and `PA4-2026.md`, aligned the boundary between high-level product vision and detailed specifications with teammates, and guided targeted revisions to `docs/requirements/vision_document.md` while preserving required PA4 NFRs and actor rules (`ai_TN_03.jpg`).

![Evidence ai_TN_03](../images/pa4-evidences/ai_TN_03.jpg)
<p align="center">Figure 3: AI usage evidence ai_TN_03 — Reviewing Vision Document scope against PA2–PA4 requirements to avoid Spec churn.</p>

---

#### 2.2.4. Source-File Discovery for Architecture Task B2 (Backend, Database, Auth & Storage)

- **Gemini.** Model 4 Neon Medium, Google, Antigravity Desktop, accessed 19:40 on Nov 29, 2026, prompt: *"Tôi đang cần làm task B2 - Kiểm kê Backend, Database, Auth và Storage — task description: Ghi backend thực tế, database, xác thực, phân quyền, lưu trữ và cách các phần kết nối. Mỗi reviewer kiểm tra thành phần mình triển khai hoặc tích hợp. bạn hãy xác định các files cần đọc cho phần tasks này và gửi lại cho tôi"*, used to map out the authoritative backend, configuration, and router files in the repository that needed direct inspection before writing Architecture Deliverable `B2` (`b2_backend_database_auth_storage.md`); AI generated a categorized reading checklist of repository files for Task B2, grouping shared project overview files (`project_context.md`, backend `README.md`, and `.env.example`) and actual backend implementation files under `src/backend/`—including entrypoints and dependencies (`main.py` for FastAPI setup, CORS, and router registration; `requirements.txt` for backend libraries) as well as core routers under `src/backend/routers/` (`auth.py` for registration, sign-in, session management, and role switching; `tutor_profiles.py` and `tutor_cv.py` for tutor profiles, verification review, and AI CV generation). The student manually opened and inspected each listed source file together with the Supabase SQL migrations and storage policies, authored the `B2` technical inventory (`docs/analysis-and-design/architecture/b2_backend_database_auth_storage.md`), and submitted it for peer review by subsystem owners (`ai_TN_04.jpg`).

![Evidence ai_TN_04](../images/pa4-evidences/ai_TN_04.jpg)
<p align="center">Figure 4: AI usage evidence ai_TN_04 — Identifying authoritative backend and database files to inspect for Architecture Task B2.</p>

---

#### 2.2.5. Cross-Repository Use-Case Coverage & Specification Gap Audit

- **Gemini.** Model 4 Neon Medium, Google, Antigravity Desktop, accessed 14:20 on Dec 05, 2026, prompt: *"bạn hãy đọc file use_case_model.md, sau đó đi so sánh với tất cả file specifications hiện có trên repo, kèm cả các nhánh đang PR, xem thử các file specifications này có đang bị thiếu use case nào không ?"*, used to cross-check all 26 top-level use cases, 5 sub use cases, and `«extend»`/`«include»` relationships in `use_case_model.md` against all 8 specification documents in `docs/analysis-and-design/` and 5 Spec Kit directories (including active pull requests `#92`, `#115`, and `#117`) to identify coverage gaps prior to PA4 freeze; AI generated a two-tier gap analysis across the 31 total use-case entries in `use_case_model.md`, confirming missing use-case sections and extension branches across both documentation layers and specifically identifying at the Use-Case Specification tier (`docs/analysis-and-design/`) that `insurance-specifications.md` only declared scope and detailed entries for `UC-17a`, `UC-18`, `UC-19`, `UC-21`, and `UC-22`, lacking standalone specification sections (actors, preconditions, and flows) for `UC-17` (`CONF-01`), `UC-17b` (`CONF-03`), and `UC-17c` (`CONF-04`). The student manually verified each reported gap against `use_case_model.md` and open pull request diffs, compiled the team's specification-gap checklist, and coordinated follow-up fixes (such as PR `#121`) so missing standalone specifications and cross-module handoffs were closed and merged before PA4 submission (`ai_TN_05.jpg`).

![Evidence ai_TN_05](../images/pa4-evidences/ai_TN_05.jpg)
<p align="center">Figure 5: AI usage evidence ai_TN_05 — Cross-repository Use-Case Model vs. Specifications gap audit across main and open PRs.</p>

---

---

### 2.3. Member: Nguyễn Thúy Hiền
*Role: Team Leader / Subsystem 4 Owner: Class Booking, Schedule Reporting & 30-Day Insurance*

#### 2.3.1. SePay Bank API Linkage Verification

- **Gemini.** Model 4 Neon Medium, Google, Antigravity Desktop, accessed 15:30 on Dec 05, 2026, prompt: *"vậy bây giờ nó hiện ra cái mã này rồi mình đã liên kết thành công chưa"*, used to verify from a SePay dashboard screenshot whether the test receiving bank account had been successfully linked via SePay API before proceeding with inbound payment reconciliation testing; AI generated a confirmation explaining that the green status banner verified 100% successful API linkage for the MB Bank (Military Commercial Joint Stock Bank, BIN `970422`) test receiving account shown in the screenshot. The student independently confirmed the active linkage status inside the SePay management dashboard and proceeded to validate inbound QR generation for the Insurance fee-settlement flow (`ai_TH_1.jpg`).

![Evidence ai_TH_1](../images/pa4-evidences/ai_TH_1.jpg)
<p align="center">Figure 1: AI usage evidence ai_TH_1 — Verifying successful SePay bank API linkage status.</p>

---

#### 2.3.2. Cross-Module Peer Review Verification of UC-24 Specification

- **ChatGPT.** Model 6.1 Sol, OpenAI, ChatGPT Desktop (Codex), accessed 11:20 on Dec 05, 2026, prompt: *"tức là bạn đọc cho mình đặc tả của UC24 chatbot bản mới nhất, trong đó nó có còn miêu tả là có thể kéo góc không"*, used during peer review of teammate Trọng Nhân's pull request `#92` to double-check whether the latest `UC-24` AI Tutor Search specification on `main` still required corner-drag window resizing; AI generated a verification note confirming that neither resize/drag instructions nor corner-resizing requirements appeared in the current `UC-24` specification on `main`, noting that the spec only mandates a floating chat button, inline conversation view on the current page, and tutor results inside chat messages, and advising that the earlier corner-resize remark on PR `#92` could be withdrawn without changing the spec. The student manually verified `docs/analysis-and-design/ai_tutor_search_specifications.md` on `main` and withdrew the outdated resize comment from the PR `#92` review (`ai_TH_2.jpg`).

![Evidence ai_TH_2](../images/pa4-evidences/ai_TH_2.jpg)
<p align="center">Figure 2: AI usage evidence ai_TH_2 — Verifying latest UC-24 chatbot specification requirements during peer review of PR #92.</p>

---

#### 2.3.3. SePay Account Type Consultation (Individual vs. Organization)

- **ChatGPT.** Model 6.1 Sol, OpenAI, ChatGPT Desktop (Codex), accessed 14:41 on Dec 05, 2026 (time visible in evidence), prompt: *"nên đăng nhập với tư cách là cá nhân hay tổ chức"*, used to clarify whether the team should register an Individual or Organization account on SePay when setting up inbound payment testing for an academic course project; AI generated guidance referencing SePay's official registration guide and FAQ, recommending an Individual account when the project has no registered legal entity or corporate bank account (warning against selecting Organization solely because of the project name), highlighting that live funds pass through the account so the account holder and team lead must decide jointly, and recommending Test Mode for initial payment-flow verification. The student cross-checked SePay's official onboarding FAQ, agreed with teammates to proceed with an individual test account for staging verification, and avoided misclassifying the student project as a registered corporate entity (`ai_TH_3.jpg`).

![Evidence ai_TH_3](../images/pa4-evidences/ai_TH_3.jpg)
<p align="center">Figure 3: AI usage evidence ai_TH_3 — Evaluating Individual vs. Organization registration options for SePay integration.</p>

---

#### 2.3.4. SePay Bank Account Connection & Security Procedure

- **ChatGPT.** Model 6.1 Sol, OpenAI, ChatGPT Desktop (Codex), accessed 14:37 on Dec 05, 2026 (time visible in evidence), prompt: *"kết nối tài khoản với sepay bằng cách ào"*, used to consult the official procedure and security precautions for linking a receiving bank account to SePay for TutorBridge's inbound fee verification; AI generated a three-step onboarding outline citing SePay's official documentation (sign in → *Ngân hàng* → *+ Kết nối tài khoản*, connect via bank API for automated confirmation or balance-change SMS, and verify a test transaction under *Giao dịch*), explicitly warned never to enter Internet Banking passwords into SePay or forward OTPs/passwords to AI, and clarified that a separate webhook configuration is still needed after bank linkage so SePay can notify TutorBridge's backend. The student followed SePay's official bank API connection guide without exposing banking passwords or OTPs, verified incoming transaction detection in SePay, and moved on to webhook integration (`ai_TH_4.jpg`).

![Evidence ai_TH_4](../images/pa4-evidences/ai_TH_4.jpg)
<p align="center">Figure 4: AI usage evidence ai_TH_4 — Step-by-step SePay bank connection guide and credential security precautions.</p>

---

#### 2.3.5. Pull Request & Obsolete Branch Cleanup

- **ChatGPT.** Model 6.1 Sol, OpenAI, ChatGPT Desktop (Codex), accessed 13:32 on Dec 04, 2026 (day and time visible in evidence), prompt: *"vậy xóa cái nhánh 108 đi cho mình"*, used to safely close duplicate pull request `#108` and delete its obsolete remote branch on GitHub without affecting active pull request `#103`; AI generated a confirmation reporting that PR `#108` was closed and the remote branch `fix/insurance-spec-vision-alignment` was deleted on GitHub, while PR `#103`, its associated branch, and the local copy of branch `#108` remained untouched. The student verified the updated GitHub pull request list to ensure PR `#103` stayed intact and no duplicate branches remained open (`ai_TH_5.jpg`).

![Evidence ai_TH_5](../images/pa4-evidences/ai_TH_5.jpg)
<p align="center">Figure 5: AI usage evidence ai_TH_5 — Closing duplicate PR #108 and deleting its obsolete remote branch while preserving PR #103.</p>

---

---

### 2.4. Member: Ức Nguyễn Anh Võ
*Role: System Architect & Requirements Lead / Subsystem 3 Owner: Tuition Request & Advanced Search*

#### 2.4.1. Scope Synthesis for Transferring UC-16 Candidate Selection to Admin

- **ChatGPT.** Model 6.1 Sol (Extra High), OpenAI, ChatGPT Desktop (Codex), accessed 17:25 on Dec 05, 2026, prompt: *"oke bạn chốt và tổng hợp lại để tui đưa cho anti nha"*, used after merging PR `#116` to consolidate finalized business rules, execution steps, and local reference boundaries for transferring `UC-16` tutor selection authority from Learner to Admin into a concise handoff checklist; AI generated a structured three-part implementation brief summarizing the business scope (Learners post and track requests without direct selection; only Verified, non-suspended Tutors in Tutor Mode may apply; Admin reviews applicants and confirms selection while keeping `Selected` distinct from `Assigned` and holding reserve applicants Pending without reserve emails on selection, expiry, or reopening), execution workflow (inspect existing UI/API/service/RPC/RLS, branch from `main`, reuse Admin Portal queue components, keep a single changelog based on the PA3 baseline, and avoid modifying historical migrations), and prepared local reference notes (`codex/tuition-email-spec-followup`). The student reviewed the synthesized brief against `main`, verified cross-module constraints with teammates, and implemented the Admin candidate-selection workflow (`ai_AV_1.jpg`).

![Evidence ai_AV_1](../images/pa4-evidences/ai_AV_1.jpg)
<p align="center">Figure 1: AI usage evidence ai_AV_1 — Consolidating business scope and execution rules for UC-16 Admin candidate selection.</p>

---

#### 2.4.2. Scoped Peer-Review Alignment on Use-Case Model (PR #116)

- **ChatGPT.** Model 6.1 Sol (Medium), OpenAI, ChatGPT Desktop (Codex), accessed 17:04 on Dec 05, 2026, prompt: *"Phần UC-17–UC-25 trong bản mới nhất gần như khớp hết với đặc tả của mình rồi, nhờ Võ bổ sung thêm 3 điểm nhỏ này để đồng bộ 100% với PR #121 (PA4-SPEC-02) và PR #118 (X5) nhé: Bổ sung 2 email của UC-18 (email biên nhận thanh toán cọc/phí payment_receipt cho gia sư đóng tiền và email hoàn cọc thông thường sau khi Admin chuyển tay + lưu mã tham chiếu) vào bảng §3 (UC-18), mục & sơ đồ §5.4 (thêm node «include» nối UC18 và UC18_DepositReturn sang ActorEmail), bảng §6 (Fees and class insurance) của use_case_model.md, và bảng §3 của changes-use-case-model.md. Thêm dấu chấm . bị thiếu trước chữ Email ở bảng §3 use_case_model.md tại các dòng UC-09, UC-17a, UC-21, UC-22. Đồng bộ nhãn node đích ở sơ đồ §5.4: đổi UC09_Ref["UC-09: Manage Tutor Suspension"] sang UC-09.2 cho khớp với tên mới ở §5.2. => Sửa PR116 trong phạm vi của bạn Hiền thôi nha, đừng có quá phận nha, chỉ sửa theo như này thôi"*, used to apply strictly scoped peer-review revisions requested by teammate Thúy Hiền on PR `#116` without modifying out-of-scope sections; AI generated commit `c2480e6` on PR `#116` adding the two `UC-18` email hooks across §3, §5.4 (narrative and Mermaid diagram), §6, and `changes-use-case-model.md`, restoring missing periods before `Email` in §3 (`UC-09`, `UC-17a`, `UC-21`, `UC-22`), and updating the §5.4 referral node label to `UC-09.2: Suspend or Reinstate Tutor`, along with a verification summary confirming `31` UC IDs preserved, `6` diagrams rendered, `74` valid links, and a clean diff restricted to the model and changelog. The student verified the diff stayed strictly within the three requested edits and merged PR `#116` into `main` (`ai_AV_2.jpg`).

![Evidence ai_AV_2](../images/pa4-evidences/ai_AV_2.jpg)
<p align="center">Figure 2: AI usage evidence ai_AV_2 — Applying strictly scoped peer-review edits to use_case_model.md on PR #116.</p>

---

#### 2.4.3. Spec Kit Planning, Task Synchronization & Critical-Gate Analysis (PR #84)

- **ChatGPT.** Model 6.1 Sol (Medium), OpenAI, ChatGPT Desktop (Codex), accessed 15:40 on Dec 03, 2026, prompt: *"Oke qua mốc tiếp theo nha bạn ơi, có cần chạy CLI hay là bạn chạy" / "Cái consitution thì bạn Hiển sẽ sửa theo tụi tui á, hiện tại thì bạn đó chưa làm á bạn"*, used to run Spec Kit planning and cross-artifact consistency analysis (`speckit-analyze`) on the Tuition Request & Search branch (`PR #84`) prior to making runtime code fixes; AI generated updated `plan.md` and `tasks.md` (preserving existing tasks and appending regression tasks `T051–T058` without modifying runtime code or committing) together with an analysis summary table reporting `26/26` requirements mapped to tasks, `0` open questions, `0` broken document links, and an open constitution conflict owned by Quang Hiển—explicitly refusing to mark the overall gate passed under the `speckit-analyze` rule that constitution conflicts are automatically `CRITICAL`, and proposing reproduction tests prior to wizard fixes. The student verified task traceability (`26/26`), coordinated with Quang Hiển to update `constitution.md` via PR `#101`, and proceeded with test-first fixes (`ai_AV_3.jpg`).

![Evidence ai_AV_3](../images/pa4-evidences/ai_AV_3.jpg)
<p align="center">Figure 3: AI usage evidence ai_AV_3 — Running Spec Kit analyze gate verification and task synchronization on PR #84.</p>

---

#### 2.4.4. Local-Only Scoped Peer-Review Verification on PR #105

- **ChatGPT.** Model 6.1 Sol (Medium), OpenAI, ChatGPT Desktop (Codex), accessed 17:45 on Dec 04, 2026, prompt: *"Alo bạn ơi, bạn Hiển đại diện cho 3 người review lại R105 nè, bây giờ tui cần bạn chỉnh sửa đúng phạm vi và chưa push vội, sau khi làm xong bạn tự kiểm tra đã đúng yêu cầu của review chưa, ghi ra đây tui đọc thấy ổn thì mới push nha"*, used to apply final consolidated peer-review comments on `PR #105` locally and generate a line-by-line audit table for human inspection before pushing; AI generated local-only modifications limited to exactly three lines in `use_case_model.md`—line `131` (clarifying Admin inbound payment oversight and manual ordinary deposit return under `UC-18`), line `222` (fixing Mermaid edge syntax), and line `347` (restoring the full boundary title `Boundary: Tutor Onboarding, Verification & Schedule`)—and reported a self-check confirming all previously approved content remained unchanged while holding off on pushing or marking the PR ready. The student personally reviewed the three-line local diff against the review report before authorizing the push and merge of PR `#105` (`ai_AV_4.jpg`).

![Evidence ai_AV_4](../images/pa4-evidences/ai_AV_4.jpg)
<p align="center">Figure 4: AI usage evidence ai_AV_4 — Local-only three-line peer-review verification on use_case_model.md for PR #105.</p>

---

#### 2.4.5. Discrepancy Catch & Scoped Regression Fixes on PR #84

- **ChatGPT.** Model 6.1 Sol (Medium), OpenAI, ChatGPT Desktop (Codex), accessed 18:04 on Dec 04, 2026 (day and time visible in evidence), prompt: *"Bạn Hiển lại review 105 nữa nè, làm đúng phạm vi và cũng chờ tui xem ổn rồi mới được push nha" / "À tui nhầm, cái này là 84 á"*, used to process an attached Super-Check review report locally with mandatory human verification before pushing; AI first detected a mismatch between the prompt (`PR #105`) and the attached review file (`PR #84`, commit `2331fb1`, requesting `4` files / `7` lines) and paused without editing any file until the student confirmed it was `PR #84`, after which AI applied strictly the `7` requested line edits locally (including standardizing `tuition_request_search_specifications.md` to `four-week tuition estimate` and distinguishing unset gender from `prefer_not_to_say`), executed `PublicTutorSearch.test.tsx` (`2/2` passing) and TypeScript checks (`0` errors), and presented a file-by-file change table for approval prior to commit/push. The student verified the corrected PR scope, inspected the local diff and passing test evidence, and approved pushing the final fixes to merge PR `#84` (`ai_AV_5.jpg`).

![Evidence ai_AV_5](../images/pa4-evidences/ai_AV_5.jpg)
<p align="center">Figure 5: AI usage evidence ai_AV_5 — Catching a mislabeled PR reference and verifying scoped local fixes and tests for PR #84.</p>

---

---

## 3. Historical Sprint 2 (PA2) & Sprint 3 (PA3) AI Usage Summary

During Sprint 2 (PA2) and Sprint 3 (PA3), all four team members maintained transparent AI usage logs covering project planning, vision authoring, UI/UX prototyping, Git workflow guidance, architecture diagnosis, and Spec Kit setup for Subsystem 1 (Authentication):

- **Nguyễn Hồ Quang Hiển:** Logged Gemini assistance for PA2/PA3 planning, `Changes.md` compliance, Cloudflare/DevOps workflows, Next.js 15 vs. Vite architecture diagnosis, and PA3 submission auditing.
- **Nguyễn Trần Trọng Nhân:** Logged ChatGPT (Codex) assistance for shared UI/UX branch isolation, Tutor Profile & Schedule prototype planning, Git synchronization, and use-case consistency reviews.
- **Nguyễn Thúy Hiền:** Logged ChatGPT assistance for Git branch management, migration cleanup, weekly report staging, and 30-day Insurance business-rule edge-case analysis.
- **Ức Nguyễn Anh Võ:** Logged Gemini assistance for dual-mode scheduling revisions, Tuition Request prototype UAT defect elimination, cross-module boundary planning, and Sprint 3 retrospective synthesis.

*(For full prompt transcripts and screenshots from earlier sprints, refer to `Submission/PA2-Group10/ai_usage/ai_usage.md` and `Submission/PA3-Group10_WINRAR/ai_usage/ai_usage.md`.)*
