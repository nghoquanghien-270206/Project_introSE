# TutorBridge — PA5 Iteration Test Plan (`UC-01`–`UC-26`, E4 Integration & AI Validation)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Field | Value |
| :--- | :--- |
| **Project Name** | TutorBridge (`CS300 - CSC13002 - Introduction to Software Engineering`) |
| **Team / Group** | Group 10 (`Team: Group 10`) |
| **Iteration / Milestone** | Project Assignment 5 (PA5) — Sprint 5 (`12/12/2026 – 18/12/2026`, Build 3 & Build 4) |
| **Test Plan Scope** | System-Wide Functional Test Plan Across All 4 Members (`11` Focus UCs / `115` Core TCs + `10` Supplementary `E4` TCs = `125` Total TCs) |
| **Primary Subsystems Owned by Hiền** | `UC-18`, `UC-19` (with `UC-22` & `E4`), `UC-25` AI Tutor CV (`35` Core TCs) + Supplementary `UC-17` (`10` `E4` TCs); `X5` Completed (`SCRUM-17`) |
| **Test Summary & Bug Report Lead** | Nguyễn Trần Trọng Nhân (`PA5-10` — Consolidates team execution summaries & `DEF-*` defect reports) |
| **Document Version** | `3.0` |
| **Prepared Date** | `17 December 2026 (ICT / UTC+7)` |

## Revision History
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Date | Version | Description | Author |
| :---: | :---: | :--- | :--- |
| `04/12/2026` | `1.0` | Initial PA4 `E4` Insurance end-to-end scenario suite (`13` scenarios, `E4-01`–`E4-13`) and initial functional checklist baseline. | Nguyễn Thúy Hiền |
| `08/12/2026` | `1.5` | Post-stabilization draft expanding subsystem checks across Managing, 30-Day Insurance, Disputes, Direct Messaging, Ratings, and AI features. | Nguyễn Thúy Hiền |
| `16/12/2026` | `2.0` | Standardized test plan and companion workbooks to instructor `PA5-2026` guidelines, `rup_tstpln.dot`, `test-cases_template-v1.1.xlsx`, and `test-report_template-v1.1.xlsx`. | Nguyễn Thúy Hiền |
| `17/12/2026` | `3.0` | Realigned to the synchronized 4-member PA5 workload split (`11` focus UCs / `115` core TCs + `10` supplementary `E4` TCs), designated `UC-18`, `UC-19`, `UC-25` (`35` TCs) + `E4` (`10` TCs) as Thúy Hiền's execution focus, noted `X5` (`SCRUM-17`) completion, assigned consolidated Test Summary & Bug Report aggregation (`PA5-10`) and `DEF-*` tracking to Trọng Nhân, documented explicit exclusion rationale for `15` secondary UCs, and removed all repository commit/PR/branch identifiers. | Nguyễn Thúy Hiền |

---

## 1. Introduction
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

### 1.1 Purpose
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

The purpose of this PA5 Iteration Test Plan is to govern end-to-end functional quality assurance across TutorBridge prior to the final Build 4 demonstration and submission package. Compliant with `PA5-2026` §A and the Rational Unified Process (`rup_tstpln.dot`) structure, this document establishes:

1. **Test objectives and scope** covering **11 focus use cases (`>= 115` core functional test cases)** distributed cleanly across all four team members, plus explicit **exclusion justifications** for all secondary use cases and out-of-scope test types (Sections `1.2`, `2`, `4`).
2. **Spec Kit test case review and refinement methodology** covering requirement artifacts `004`, `006`, `008`, `002`, and `005` alongside standardization of the PA4 `E4` Insurance test baseline (Sections `5.1`, `5.2`).
3. **Target test items, entry/exit criteria, workflow, and environment tools** grounded in the deployed Vercel + Supabase + SePay + Google Gemini staging environment (Sections `3`, `6`, `7`, `8`, `9`).
4. **Team schedule, 4-member responsibilities, and `DEF-*` defect handoff governance** feeding into the consolidated `PA5-10` Test Summary and Bug Report maintained by Trọng Nhân (Sections `10`, `11`, `12`, `13`).

### 1.2 Scope
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

To balance QA effort across all four team members and focus manual staging execution on the highest financial, access-control, workflow, and AI risk areas (exceeding the minimum 5-UC / 50-TC course floor by more than double), the team selected **11 focus use cases (`115` core test cases >= 10 TCs/UC)** plus **10 supplementary `E4` `UC-17` cases (`125` total cases)**:

- **Nguyễn Hồ Quang Hiển (`PA5-01` — 3 Focus UCs, `30` Core TCs + Staging Deployment & `X5` Review):**
  - `UC-01` (`Register Account with Email OTP`, `10` TCs)
  - `UC-02` (`Sign In, OAuth & Role/Session Guards`, `10` TCs)
  - `UC-20` (`Direct In-App Messaging`, `10` TCs)
- **Nguyễn Trần Trọng Nhân (`PA5-10` — 2 Focus UCs, `20` Core TCs + Cross-Flow `E5`, `UX-11` & Consolidated Test Summary / Bug Report Lead):**
  - `UC-09` (`Review, Audit & Suspend Tutor Credentials`, including `UC-09.2`, `10` TCs)
  - `UC-24` (`Consult AI Smart Search & Policy Assistant` — **Mandatory AI Feature #1**, `10` TCs)
- **Ức Nguyễn Anh Võ (`PA5-07` — 3 Focus UCs, `30` Core TCs + `E3` Tuition E2E & `X6` Staging Smoke):**
  - `UC-14` (`Post Tuition Request & Direct Tutor Registration`, `10` TCs)
  - `UC-15` (`Browse Class Board & Apply for Class`, `10` TCs)
  - `UC-16` (`Manage Applications Queue & Candidate Selection`, `10` TCs)
- **Nguyễn Thúy Hiền (`PA5-04` — 3 Focus UCs, `35` Core TCs + Test Plan Lead + `E4` `UC-17` Supplement `10` TCs):**
  - `UC-18` (`Settle Brokerage Fee via SePay & Manual Deposit Return`, `12` TCs)
  - `UC-19` (`Claim 30-Day Insurance Refund & Admin Arbitration` — coordinated with `UC-22` & reusing standardized `E4` scenarios, `12` TCs)
  - `UC-25` (`Generate & Download AI Tutor CV Image` — **Mandatory AI Feature #2**, `11` TCs)
  - *Supplementary `E4` Suite:* `UC-17` (`Report Schedule & Confirm Class Assignment`, `10` TCs standardized from the PA4 `E4` baseline, bringing total planned cases to `125`).

Transactional email infrastructure (`X5` / `SCRUM-17`) is completed on the integrated staging build and verified inside `UC-18`, `UC-19`, and `UC-14`–`UC-16` notification checks rather than isolated as a separate use case. The remaining eight teammate focus use cases reflect Group 10's Sprint 5 module allocation and will be finalized in Trọng Nhân's consolidated `PA5-10` Test Summary. Explicit justifications for excluding the `15` secondary use cases from standalone 10-case expansion appear in Section `4.3`.

### 1.3 Intended Audience
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

- **Course Instructor & Teaching Assistants (`CS300 - CSC13002`):** Evaluate compliance with `PA5-2026` §A, Spec Kit refinement evidence, AI correctness validation, and traceable defect management.
- **Nguyễn Thúy Hiền (`PA5-04` Owner & Test Plan Coordinator):** Maintains `docs/test/test-plan.md`, executes the `UC-18`, `UC-19`, `UC-25`, and supplementary `E4` (`UC-17`) staging scenarios, and logs failures using `DEF-TH-*` defect IDs.
- **Nguyễn Trần Trọng Nhân (`PA5-10` Test Summary & Bug Report Lead):** Executes `UC-09`, `UC-24` (AI Search), `E5` cross-flow checks, and `UX-11`, and consolidates all four members' execution counts and `DEF-*` entries into the unified PA5 Test Summary & Bug Report.
- **Nguyễn Hồ Quang Hiển (`PA5-01` & Technical Reviewer):** Reviews this Test Plan, maintains staging database migrations and environment parity, and executes `UC-01`, `UC-02`, and `UC-20` scenarios.
- **Ức Nguyễn Anh Võ (`PA5-07` & `E3`/`X6` Lead):** Executes `UC-14`–`UC-16` (`E3` end-to-end Tuition) and `X6` staging smoke verification, supplying candidate-selection fixtures that feed `UC-18` and `UC-19`.

### 1.4 Document Terminology and Acronyms
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Term / Acronym | Definition |
| :--- | :--- |
| **ICT (`UTC+7`)** | Indochina Time (`Asia/Ho_Chi_Minh`), authoritative timezone for pilot rates, `24h`/`15m` deadlines, and 30-day insurance cutoff (`23:59:59` ICT). |
| **`E3` / `E4` / `E5`** | Integrated end-to-end test scopes: `E3` = Tuition Request/Board/Selection, `E4` = Managing & 30-Day Insurance, `E5` = Cross-Flow Data Consistency. |
| **`X5` / `X6`** | Cross-cutting platform tasks: `X5` = Dual-Channel Email (`SCRUM-17`, completed on staging) & In-App Bell notifications; `X6` = Staging Smoke Verification. |
| **`NFR-11`** | Non-Functional Requirement isolating private learner contact details, uploaded proof files, internal Admin notes, and private `UC-20` chat messages from unauthorized callers. |
| **`DEF-*` (`DEF-TH-*`)** | Standardized team defect identifier prefix (`DEF-TH-*` for Hiền, `DEF-QH-*` for Hiển, `DEF-TN-*` for Nhân, `DEF-AV-*` for Võ) handed off to `PA5-10`. |
| **Idempotency (`operation_id`)** | Client-generated UUID preventing duplicate fee plan commits, insurance claims, tickets, or disbursements during network recovery or double-clicks. |

### 1.5 References
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

1. `PA5-2026` Assignment Specification (`CS300 - CSC13002`), §A Test Plan and Test Cases & Grading Criteria.
2. Course Templates: `rup_tstpln.dot`, `test-cases_template-v1.1.xlsx`, `test-report_template-v1.1.xlsx`.
3. System & Functional Specifications: `docs/analysis-and-design/use_case_model.md` (`UC-01`–`UC-26`), `insurance-specifications.md`, `authentication_use_cases.md`, `tutor-profile-academic-verification-and-schedule-specifications.md`, `tuition_request_search_specifications.md`, `direct_messaging_specifications.md`, `rating_and_review_specifications.md`, `ai_tutor_search_specifications.md`, `ai_tutor_cv_specifications.md`.
4. Architecture & Management Documents: `docs/analysis-and-design/architecture/b1_frontend_tech_stack.md`, `c4_insurance_component_map.md`, `x1_shared_database_schema.md`, `x2_rls_access_control_audit.md`, `docs/management/project_plan.md`, `docs/management/team-contract.md`.
5. Spec Kit Artifacts: Specifications `001-authentication`, `002-tutor-profiles`, `003-tuition-requests`, `004-bookings-insurance`, `005-ai-tutor-search-assistant`, `006-pa5-integration-stabilization`, `007-pa5-tuition-ui-and-preferred-tutor`, `008-pa5-direct-messaging-and-ratings`.
6. Baseline End-to-End Suites: `docs/test/e4_insurance_end_to_end_test_cases.md` (`E4-01`–`E4-13`), `docs/test/auth_ui_alignment_report.md`, `docs/test/pa5-ui-execution.md`.

### 1.6 Document Structure
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

Sections `1–5` cover Plan objectives, 11-UC team scope, evaluation mission, target test items, inclusion/exclusion rules, and the Spec Kit refinement process. Sections `6–9` define entry/exit criteria, deliverables, testing workflow, and staging environment setup. Sections `10–13` specify 4-member responsibilities, Sprint 5 milestones, testing risks, `DEF-*` defect lifecycle governance for `PA5-10`, and end-to-end traceability.

---

## 2. Evaluation Mission and Test Motivation
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

### 2.1 Background
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

TutorBridge connects Learners (parents and students), Verified Tutors, and Platform Administrators across Vietnamese tutoring workflows involving monetary brokerage fee commitments, postpaid security deposits, 30-day insurance refunds, privacy-isolated direct messaging, and two Google Gemini AI assistants. Following full-stack stabilization, dual-channel `X5` email completion (`SCRUM-17`), and end-to-end feature integration across Builds 2 and 3, earlier Spec Kit checklists and PA4 `E4` scenario drafts require formal consolidation, correction against current business rules, and manual execution against the integrated staging deployment.

### 2.2 Evaluation Mission
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

1. **Validate Business & Financial Correctness:** Confirm core workflows across all `11` focus UCs (`115` core TCs + `10` `E4` TCs) enforce exact 4-week fee formulas, pilot cutoff dates (`01/12/2026–31/01/2027` vs. `>= 01/02/2027` ICT), 15-minute VietQR sessions, 30-day ICT insurance eligibility, separation between Admin claim approval and manual disbursement proof, and immediate role-separated notifications (`X5`).
2. **Certify AI Functional Accuracy & Guardrails (`PA5-2026` §A Mandate):** Test both mandatory AI features (`UC-24` Smart Search Chatbot by Trọng Nhân and `UC-25` AI Tutor CV Image Generator by Thúy Hiền) to verify schema compliance, prompt constraint handling, PII exclusion (`+84`/dotted phones, email, 12-digit CCCD, pending profile revisions, tuition rates), zero-quota preservation on AI failures, and graceful outage fallbacks.
3. **Standardize Multi-Tester Reporting (`DEF-*` -> `PA5-10`):** Eliminate duplicate effort and orphaned findings by channeling every member's staging failures under namespaced `DEF-*` identifiers directly into Trọng Nhân's consolidated PA5 Bug Report.

### 2.3 Test Motivators
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

- **Irreversible Financial & Lifecycle Transitions:** Distinguishing postpaid security deposits (`100,000 VND`) from 35% brokerage fees, preventing duplicate claims/payouts (`UNIQUE` + `operation_id`), separating Admin verdict recording from transfer proof verification, and revoking private contacts or closing reserve pools accurately.
- **Role, Mode & Privacy Boundaries (`NFR-11`):** Enforcing fail-closed separation between Guests, Learners, Unverified Tutor Applicants, Verified Tutors in Learner Mode vs. Tutor Mode, Suspended Tutors (`UC-09.2`), and Administrators across routes, APIs, private evidence buckets, and AI CV prompts.
- **Quota & Timing Precision (`ICT / UTC+7`):** Guarding SePay webhook minute truncation (`2`-minute tolerance vs. `15`-minute timeout), VietQR `5`-second auto-polling countdown stability, `30`-day insurance cutoff (`23:59:59` ICT), and `UC-25` server-side 3-generation quota rollback on Gemini timeouts.

---

## 3. Target Test Items
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Target Category | Specific Test Item / Artifact | Role in PA5 Verification |
| :--- | :--- | :--- |
| **Web Frontend (`Next.js App Router`)** | Public routes (`/`, `/tutors`, `/tutors/[id]`, `/classes`, `/sign-in`, `/register`, `/verify`), Protected Participant & Admin routes (`/account/settings`, `/requests`, `/applications`, `/bookings`, `/bookings/[id]/schedule-report`, `/transactions`, `/transactions/[id]/plans`, `/transactions/[id]/pay`, `/transactions/[id]/continue`, `/transactions/[id]/insurance`, `/support/new`, `/support/tickets/[id]`, `/tutor/profile`, `/tutor/ai-cv`, `/messages`, `FloatingChatDock`, `/admin`, `/admin/disputes/[id]`) | End-to-end UI state transitions, Vietnamese error summaries, responsive desktop (`1440×900` / `1280×720`) & mobile (`390×844`) views, role switching, and loading/error recovery (`operation_id`). |
| **Backend API (`FastAPI`)** | Authentication, tutor profiles, payout accounts, tuition requests, class board, applications, bookings, transactions, payments/webhooks, support, admin disputes, direct messages, AI search, AI tutor CV, notifications, and internal deadline sweeps | Pydantic strict schema validation, JWT/mode RBAC, financial calculation & rounding, SePay webhook reconciliation, Gemini REST orchestration, and notification dispatch (`X5`). |
| **Database & RLS (`Supabase PostgreSQL`)** | Forward-only SQL schema migrations, atomic `SECURITY DEFINER` RPCs, row-level security policies (`NFR-11`), lifecycle triggers, partial unique indexes, and public security-barrier views (`public_tutors`, `public_tutor_reviews`) | Atomic selection/payment/claim/arbitration state changes, duplicate-submission locks, privacy isolation, and zero unprivileged table leaks. |
| **External Integrations** | **SePay / VietQR & Sandbox Webhook Adapter**, **Google Gemini AI API**, **SMTP / Resend (`X5`)**, **Google OAuth 2.0**, **Supabase Storage & Realtime** | Live AI query parsing & CV card generation, OTP & transactional emails (`SCRUM-17`), private evidence uploads, and payment reconciliation. |

---

## 4. Outline of Planned Tests
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

### 4.1 Outline of Test Inclusions (`11` Focus UCs / `115` Core TCs + `10` `E4` TCs)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

The table below defines Group 10's full 4-member manual testing scope across **11 prioritized focus UCs (`115` core functional test cases, `>= 10` cases per UC)** plus **10 supplementary `E4` `UC-17` cases (`125` planned TCs total)**:

| Priority Group | Focus UC ID & Title | Owner | Reviewer | Planned TCs | Primary Testing Focus |
| :---: | :--- | :--- | :--- | :---: | :--- |
| `Team Core 01` | `UC-01` — Register Account with Email OTP | Quang Hiển | Thúy Hiền | `10` | Email OTP issuance/expiry, password complexity rules, duplicate email enumeration guard, initial Learner profile creation. |
| `Team Core 02` | `UC-02` — Sign In, OAuth & Role/Session Guards | Quang Hiển | Thúy Hiền | `10` | Credential login, Google OAuth callback `next` preservation, Admin redirect (`/admin`), Protected route `SignInRequired`, sign-out cleanup. |
| `Team Core 03` | `UC-20` — Direct In-App Messaging | Quang Hiển | Thúy Hiền | `10` | Post-assignment unlock, Floating Chat Dock & `/messages` layout, Enter/Shift+Enter/IME, safe Markdown XSS escaping, pin/mute/unread/hide/self-delete, `NFR-11` Admin `403`, cancellation cleanup. |
| `Team Core 04` | `UC-09` — Review, Audit & Suspend Tutor Credentials (`UC-09.2`) | Trọng Nhân | Anh Võ | `10` | Admin credential approval/rejection with rationale, `UC-09.2` suspension intake from dispute referrals, suspension reinstatement & public visibility sync (`E5`). |
| `Team Core 05` | `UC-24` — Consult AI Smart Search & Policy Assistant (**AI #1**) | Trọng Nhân | Thúy Hiền | `10` | Multi-turn slot filling (group, subject, grade, area normalization), `0`/`1–2`/`<=3` unranked results, word-boundary match, grounded policy Q&A without internal IDs, PII block, `503` fallback. |
| `Team Core 06` | `UC-14` — Post Tuition Request & Direct Tutor Registration | Anh Võ | Trọng Nhân | `10` | Fixed vs. flexible weekly schedule creation, 4-week fee basis, direct tutor nomination & 7-day auto-expiry, step validation & uncertainty recovery. |
| `Team Core 07` | `UC-15` — Browse Class Board & Apply for Class | Anh Võ | Trọng Nhân | `10` | Multi-criteria class filters, URL/scroll persistence, 4-week projected income accuracy, verified-tutor apply guard, withdrawn-application reapply flow. |
| `Team Core 08` | `UC-16` — Manage Applications Queue & Candidate Selection | Anh Võ | Trọng Nhân | `10` | Candidate queue ordering, Admin selection handoff creating engagement + 24h deadline, reserve-pool preservation until full fee settlement (`E3`). |
| **`Hiền Focus 01`** | **`UC-18` — Settle Brokerage Fee via SePay & Manual Deposit Return** | **Thúy Hiền** | **Quang Hiển** | **`12`** | Pilot `30%` prepaid vs. `35%` postpaid + `100k` deposit, 4-week formula & rounding, `24h` QR open & `15m` countdown, `5s` VietQR auto-poll, SePay webhook timely/late/underpaid/duplicate handling, role-separated `24h` expiry hiding Tutor fees from Learner, verified payout bank gate (`FR-018`) & Admin 24h manual deposit return with proof + `X5` receipts. |
| **`Hiền Focus 02`** | **`UC-19` — Claim 30-Day Insurance Refund & Admin Arbitration** *(coordinating `UC-22` & standardized `E4`)* | **Thúy Hiền** | **Quang Hiển** | **`12`** | 30-day ICT clock from first paid lesson taught (`23:59:59`), proportional taught-session deduction (`525,000 VND` scenario), `pre_start` `100%` refund without `stop_date` via Admin review, separation of Admin decision vs. manual transfer confirmation (`transfer_reference` + private proof), inline severe-violation `UC-09.2` referral, rejection of late/unpaid/deposit-only/duplicate/unauthorized claims, and `operation_id` retry. |
| **`Hiền Focus 03`** | **`UC-25` — Generate & Download AI Tutor CV Image** (**AI #2**) | **Thúy Hiền** | **Quang Hiển** | **`11`** | Verified Tutor Mode gate, blocking Learner Mode/Unverified/Suspended Tutors, 3 distinct layout templates (`charcoal-sidebar`, `blue-columns`, `burgundy-header`), server 3-generation limit (AI errors/timeouts preserve quota), **Xem bản trước / Xem bản sau** switching & unlimited PNG downloads without quota cost, PII & sensitive data exclusion (CCCD, evidence docs, pending edits, and tuition), and Gemini failure handling. |
| *Total Core Plan* | **`11` Focus Use Cases (`115` Core TCs >= `10`/UC)** | *4 Members* | *Peer Cross-Review* | **`115`** | *Meets PA5 ≥ 115-TC multi-member scope and mandatory validation of both AI features (`UC-24`, `UC-25`).* |
| *Supplementary `E4`* | `UC-17` — Report Schedule & Confirm Class Assignment *(PA4 `E4` Baseline Standardized)* | **Thúy Hiền** | **Quang Hiển** | `10` | Prepaid fixed read-only vs. flexible weekly weekdays, postpaid flexible first-trial independence, overlap/duplicate-day validation, single-submit lock, cancellation contact revocation (`NFR-11`), `operation_id` recovery (`E4-01`–`E4-10`, `E4-13`). |
| **Grand Total** | **`11` Focus UCs + `E4` Supplement (`12` Execution Sets)** | **Group 10** | **Quang Hiển & Peers** | **`125`** | **35 Core Focus TCs + 10 Supplementary `E4` TCs = 45 TCs executed by Thúy Hiền (`UC-18`, `UC-19`, `UC-25`, `UC-17`).** |

### 4.2 Outline of Other Integration & Cross-Module Activities
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

- **`X5` Transactional Email Delivery (`SCRUM-17` — Completed):** Verified on the integrated staging build for `direct_booking_invite`, `preferred_tutor_invite`, `class_match_alert`, payment receipts, schedule updates, and dispute verdicts; inspected as side-effect assertions within `UC-18`, `UC-19`, and `UC-14`–`UC-16` rather than a separate test suite.
- **`E3` Tuition End-to-End & `X6` Staging Smoke (Anh Võ, `PA5-07`):** Verifies live staging route availability, database migration parity, and upstream Tuition request/selection handoffs feeding `E4` and `UC-18`.
- **`E5` Cross-Flow Consistency & `UX-11` Accessibility/Visual Polish (Trọng Nhân, `PA5-10`):** Verifies suspension propagation (`UC-09.2 -> UC-16 / UC-24 / UC-25` while preserving `UC-18` payout account continuity) and desktop/mobile responsive parity.

### 4.3 Outline of Test Exclusions (Secondary UCs & Non-Functional Types)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

#### Excluded Secondary Use Cases (`15` Supporting UCs Excluded from Standalone `10`-TC Focus Expansion)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

To maintain depth over superficial breadth without inflating the manual regression matrix beyond team capacity, the following `15` use cases out of `UC-01`–`UC-26` are **excluded as standalone 10-case focus targets** for the specific reasons documented below:

| Excluded UC ID(s) | Functional Group | Justification for Exclusion from Standalone 10-TC Expansion | Where Verified Instead |
| :--- | :--- | :--- | :--- |
| `UC-03`, `UC-04`, `UC-05`, `UC-06`, `UC-26` | Authentication & Account Shell | Standard sign-out, password reset, mode toggle, profile crop, and landing shell already passed PA3/PA4 browser alignment checks and have lower PA5 regression risk than OTP registration (`UC-01`) and session guards (`UC-02`). | Covered as setup/assertions inside `UC-02`, `UC-18`, `UC-25`, and existing Auth UI regression scripts. |
| `UC-07`, `UC-08`, `UC-10`, `UC-11` | Tutor Onboarding & Calendar | Tutor submission, status display, bio edits, and calendar view carry lower financial risk than Admin verification/suspension enforcement (`UC-09` / `UC-09.2`) and schedule reporting (`UC-17`). | Verified as upstream preconditions/side effects inside `UC-09`, `UC-17`, `UC-25` (unapproved `UC-10` isolation), and `E5`. |
| `UC-12`, `UC-13` | Public Directory Search & Profile View | Multi-criteria browse and public profile rendering rely on stable read-only queries and deterministic UI layout rules rather than complex multi-party state machines. | Covered by `X6` smoke checks, UI responsive scripts, and `UC-24` filter handoffs. |
| `UC-17` (`17a/b/c`) | Schedule Reporting & Post-Trial Decision | PA4 `E4` already authored complete `UC-17` end-to-end scenarios; allocating core PA5 focus slots to `UC-18` (SePay money flows) and `UC-19` (30-day insurance + arbitration) avoids duplicating work while keeping `UC-17` intact. | Retained as `10` supplementary `E4` cases (`TC-UC17-01`–`10`) executed alongside `UC-18`/`UC-19`. |
| `UC-21`, `UC-22` | Dispute Submission & Admin Arbitration | Support ticket creation and Admin dispute adjudication rarely operate in isolation; their critical business risk lies inside fee-exception settlements, manual deposit returns, and 30-day insurance claim payouts. | Exercised end-to-end inside Focus `UC-18` (`deposit_refunds`, `payment` exceptions) and Focus `UC-19` (`insurance_claims`, Admin decisions, manual payouts, `UC-09.2` referrals). |
| `UC-23` | Verified Tutor Ratings & Featured Badge | Deterministic single-submit/7-day-edit/revoke logic was thoroughly covered by database RLS, backend unit, and component tests during feature delivery, keeping manual QA slots focused on financial and AI features. | Covered via live public staging verification (`/tutors`, `/tutors/[id]`) and engineering component/DB suites. |

#### Excluded Non-Functional Test Types (`rup_tstpln.dot` §4.3)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

1. **Dedicated Automated E2E Framework Authoring (`Selenium` / New Code Harnesses):** Excluded per `PA5-2026` §A (`"Automated testing is not required — manual functional testing with documented results is sufficient"`). Existing team Vitest, backend `unittest`, and database replay suites serve only as engineering regression checks.
2. **High-Concurrency Load, Stress, and Volume Benchmarking:** Excluded because hosted Free-Tier Supabase and student-tier Google Gemini API rate quotas prohibit synthetic load bursts against shared staging.
3. **Real Production Bank Outgoing Disbursements:** Excluded during routine negative/exception testing (`late`, `underpaid`, `duplicate`); outgoing refunds are manual Admin transfers audited with proof references, while incoming SePay flows use the staging/local webhook or Sandbox simulation controls safely.
4. **Desktop Client Installation Testing:** Excluded because TutorBridge is a cloud-hosted browser application with no local desktop installer.

---

## 5. Test Approach
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

### 5.1 Spec Kit Review, Refinement & `E4` Standardization Process (`PA5-2026` §A Compliance)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

In accordance with `PA5-2026` §A (pp. 2 & 5), auto-generated checklists and task assertions from Spec Kit waves **`004-bookings-insurance`**, **`006-pa5-integration-stabilization`**, **`008-pa5-direct-messaging-and-ratings`**, **`002-tutor-profiles`**, and **`005-ai-tutor-search-assistant`**, together with the PA4 **`E4`** Insurance suite (`E4-01`–`E4-13`), were systematically reviewed and refined through four disciplined steps rather than submitted unedited:

1. **Audit Against Synchronized PA5 Specifications:** Replaced outdated PA4 assumptions (such as Learner-side candidate picking, unguarded `stop_date` requirements on 0-session pre-start claims, legacy `'arrange_later'` schedule tags, standalone top-bar message navigation, and outdated policy Q&A phrasing) with current post-stabilization system behavior.
2. **Standardize & Atomize `E4-01`–`E4-13` Scenarios:** Decomposed bundled PA4 end-to-end steps (`docs/test/e4_insurance_end_to_end_test_cases.md`) into crisp, single-objective `10`-column test cases formatted strictly to `test-cases_template-v1.1.xlsx`, isolating `UC-18` SePay financial/deposit mechanics, `UC-19`/`UC-22` insurance arbitration & disbursement separation, and `UC-17` schedule reporting.
3. **Add Missing Negative, Boundary & Privacy Guards (`002`, `005`, `006`, `008`):** Added explicit edge-case partitions for `+84`/dotted phones and 12-digit CCCDs in `UC-25`, unapproved `UC-10` profile revision isolation, `UC-09.2` suspended-tutor lockout vs. prior refund continuity, SePay 2-minute timestamp truncation vs. strict 15-minute expiry, Vietnam calendar `23:59:59` ICT 30-day insurance cutoff, and `operation_id` network-timeout recovery.
4. **Trace Refinements Explicitly:** Logged every Spec Kit change in the dedicated **Spec Kit Test Case Review & Refinement Log** inside the companion Test Cases deliverable before staging execution.

### 5.2 Testing Techniques and Types (`rup_tstpln.dot` Mapping)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| RUP Test Technique | How Applied in TutorBridge PA5 QA | Verification Oracle & Success Criteria |
| :--- | :--- | :--- |
| **Black-Box Functional Testing** | Execute all manual test cases across Desktop and Mobile browsers covering positive paths, negative validation errors, and error recovery banners (`UC-18`, `UC-19`, `UC-25`, `UC-17`, plus teammate UCs). | Observed UI banners, Vietnamese inline errors, redirect flows, and persisted records match `Expected Result (ER)` 100% with zero raw internal IDs leaked. |
| **Equivalence Partitioning & ICT Time Boundaries** | Verify pilot `01/12/2026–31/01/2027` (`30%`/`35%`) vs. `>= 01/02/2027` (`35%` prepaid only), `24h` QR open / schedule windows, `15m` VietQR window with `2m` truncation floor, `30d` (`23:59:59` ICT) insurance cutoff, and `round_vnd_to_thousand` half-up math (`612,500 -> 613,000 VND`). | Financial and deadline states reconcile identically in `Asia/Ho_Chi_Minh` (`UTC+7`) across frontend previews, API calculations, and database timestamps. |
| **AI Functional & Safety Testing (`UC-24` & `UC-25`)** | Validate 3 distinct CV templates (`charcoal-sidebar`, `blue-columns`, `burgundy-header`), server 3-attempt cap, zero quota consumption on Gemini timeouts/503s, unlimited PNG browsing/downloads, PII scrubbing, and unapproved revision/tuition omission. | AI outputs respect format and business constraints, block forbidden personal data before model invocation, and leave user quota/filters intact on outages. |
| **Role & Security Boundary Testing (`NFR-11`)** | Attempt cross-role access (Guest on protected URLs, Learner on insurance routes, Applicant or Learner-Mode Tutor on `/tutor/ai-cv`, Suspended Tutor on new commitments, Admin on private messaging). | UI shows appropriate `SignInRequired` / mode-switch / `403` guard; protected PII (`contact`, `evidence`, `internal_note`, `CCCD`) stays completely hidden from unauthorized roles. |
| **Network Recovery & Idempotency Testing** | Simulate delayed or dropped HTTP responses on plan commits, insurance claims, disbursements, and `UC-09.2` referrals, then trigger **Kiểm tra trạng thái** or safe double-click guards. | Operations preserve `operation_id`, stay locked while uncertain, prevent duplicate database writes, and reconcile cleanly upon state reload. |

---

## 6. Entry and Exit Criteria
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

### 6.1 Test Plan Criteria
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

- **Entry Criteria:**
  1. Target staging build is deployed cleanly with all schema migrations applied and `X5` email notifications enabled (`SCRUM-17` complete).
  2. Staging test accounts and fixtures are provisioned: Admin (`is_admin = true`), Learner owner, unrelated Learner, Verified Tutor with verified `tutor_payout_accounts`, Verified Tutor without verified bank account, Unverified Tutor Applicant, and Suspended Tutor (`UC-09.2`), plus active Tuition requests/engagements covering Prepaid Fixed, Prepaid Flexible, Postpaid Fixed, and Postpaid Flexible schedules.
  3. External service keys (Google Gemini API, Supabase Auth/Storage, payment provider / Sandbox mode or test webhook) are active on staging.
- **Exit Criteria:**
  1. `100%` of Hiền's focused test cases (`UC-18`: `12`, `UC-19`: `12`, `UC-25`: `11`, plus `E4` `UC-17`: `10` = `45` TCs) and all teammate focus suites (`115` core TCs minimum across all `11` focus UCs) are executed on staging with real Tested Date, Tester, Actual Result, and `Pass` / `Fail` status (no fabricated results).
  2. Every `Fail` result is logged with reproduction steps and a namespaced `DEF-*` identifier (`DEF-TH-*` for Hiền) and handed off to Trọng Nhân (`PA5-10`) for consolidation into the master Bug Report.
  3. Zero unresolved `High`-severity defects remain open across brokerage payment, 30-day insurance, dispute payout, privacy isolation (`NFR-11`), or AI quota/PII safety before final Build 4 demo sign-off.
- **Suspension and Resumption Criteria:**
  - *Suspension:* Hosting outage (`503` across reads), missing database migration columns, or exhausted external Gemini/Supabase service quotas blocking execution.
  - *Resumption:* Services restored cleanly and affected UC cycle restarted from the blocked step.

### 6.2 Test Cycle Criteria
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

- **Cycle Entry:** Staging smoke verification (`X6`) confirms public landing, tutor directory, auth flows, transactions, bookings, and admin portal load without runtime errors.
- **Cycle Exit:** All `DEF-*` fixes retested on the updated staging deployment, defect statuses updated accurately (`Open` -> `Closed`), and per-feature totals reconciled in `PA5-10`.
- **Abnormal Termination:** Immediate stop if any test defect causes destructive unrecoverable database corruption or exposes unauthorized private PII (`NFR-11` breach).

---

## 7. Deliverables
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Deliverable Artifact | Template / Guideline Standard | Format | Owner & Role |
| :--- | :--- | :--- | :--- |
| **`docs/test/test-plan.md`** (`PA5_Test_Plan_TutorBridge_RUP.md`) | `rup_tstpln.dot` + `PA5-2026` §A | `.md` / `.pdf` | **Nguyễn Thúy Hiền** (Author) / **Nguyễn Hồ Quang Hiển** (Reviewer) — Master 4-member PA5 Test Plan. |
| **Test Cases & Spec Kit Refinement Deliverable** (`PA5_Test_Cases_and_Bug_Report_ThuyHien.md`) | `test-cases_template-v1.1.xlsx` + `PA5-2026` §A | `.md` / `.pdf` | **Nguyễn Thúy Hiền** — `45` refined test cases (`UC-18`, `UC-19`, `UC-25`, + `E4` `UC-17`), Spec Kit refinement log (`004/006/008 + 002/005`), execution log, and `DEF-TH-*` handoff register. |
| **Test Cases Workbook** (`TutorBridge_PA5_Test_Cases_ThuyHien.xlsx`) | `test-cases_template-v1.1.xlsx` | `.xlsx` | **Nguyễn Thúy Hiền** — Instructor 2-sheet workbook (`Features` + `Test cases`) with exact 10 columns. |
| **Defect Handoff & Feature Summary Workbook** (`TutorBridge_PA5_Test_Report_ThuyHien.xlsx`) | `test-report_template-v1.1.xlsx` | `.xlsx` | **Nguyễn Thúy Hiền** -> handed to **Nguyễn Trần Trọng Nhân (`PA5-10`)** for team-wide consolidation. |
| **Consolidated Team Test Summary & Bug Report (`PA5-10`)** | `test-report_template-v1.1.xlsx` + `PA5-2026` §A | `.md` / `.pdf` / `.xlsx` | **Nguyễn Trần Trọng Nhân** (Consolidation Lead) — Aggregates all `11` focus UCs (`>= 115` TCs) and all team `DEF-*` bug reports. |

---

## 8. Testing Workflow
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

```mermaid
flowchart TD
    A["1. Review & Refine Spec Kit + E4 Cases\n(Specs 004, 006, 008, 002, 005 & PA4 E4 Baseline)"] --> B["2. Provision Integrated Staging Fixtures\n(Admin, Learner, Verified/Unverified/Suspended Tutors, Bank Account)"]
    B --> C["3. Execute Manual Functional Suites on Staging\n(4 Members across 11 Focus UCs >= 115 TCs + E4 Supplement)"]
    C --> D{"Observed Result?"}
    D -- "Pass" --> E["Record Real Actual Result, Pass & Date\nin Test Cases Workbook"]
    D -- "Fail / Defect" --> F["Record Fail + Assign Namespaced DEF-* ID\n(Hiền logs DEF-TH-*) & Hand Off to Trọng Nhân (PA5-10)"]
    F --> G["Fix Root Cause & Deploy Updated Staging Build"]
    G --> H["Retest Affected Case & Regression Neighbours\nUpdate Status to Closed in PA5-10"]
    E --> I["Weight-Balanced Consolidation by Trọng Nhân (PA5-10)\nReconcile All 11 Focus UCs & Team Bug Report"]
    H --> I
    I --> J["Peer Review by Quang Hiển & Team\nExport .md to .pdf for Final PA5 Package"]
```

---

## 9. Environmental Needs
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

### 9.1 System Hardware & Runtime Environments
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

- **Primary Staging Test Target:** Hosted TutorBridge web frontend (`https://tutorbridge-web-chi.vercel.app`) connected to managed Supabase Auth/PostgreSQL/Storage/Realtime, backend API services, Google Gemini AI, and active `X5` email transport (`SCRUM-17`).
- **QA Workstations:** Windows `11` (`>= 8 GB` RAM) for staging manual execution and, when isolated reproduction is needed locally, Next.js (`http://localhost:3000`, using a separate port if another project occupies `:3000`) + FastAPI local API (`python -m uvicorn main:app --reload` on `http://127.0.0.1:8000`).

### 9.2 Software Elements & Verification Tools
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Tool / Category | Software / Version / QA Purpose |
| :--- | :--- |
| **Browsers & DevTools** | Microsoft Edge / Google Chrome (`Desktop 1440×900` & `1280×720`, `Mobile Emulation 390×844`), Network tab, Console error inspection. |
| **Application Stack** | `Next.js 15 App Router` + `React` + `Tailwind CSS`, `FastAPI` (`Python 3.12+`), `Supabase PostgreSQL` + `RLS` + `Storage` + `Realtime`. |
| **Payment & AI Providers** | `SePay` / `VietQR` webhook and sandbox simulation controls (`timely`, `late`, `underpaid`, `duplicate`), `Google Gemini API` (`gemini-3.6-flash` / default configured CV & assistant model). |
| **Email & Persistence Verification** | Real `SMTP / Resend` test mailboxes (`X5`), plus Admin / DB table verification (`payment_ledger`, `deposit_refunds`, `insurance_claims`, `tutor_ai_cv_generations`, `email_notifications`). |
| **Test Authoring & Excel Templates** | Markdown (`.md`), Mermaid diagrams, and official spreadsheets (`test-cases_template-v1.1.xlsx`, `test-report_template-v1.1.xlsx`). |

---

## 10. Responsibilities, Staffing and Training Needs
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

Workload allocation below reflects Group 10's Sprint 5 synchronization balancing test authoring, staging execution, architecture alignment (`B1`–`B4`, `C1`–`C4`, `D1`–`D2`), and `PA5-10` report consolidation:

| Team Member | PA5 QA & Docs Role | Assigned Focus UCs & Core Responsibilities |
| :--- | :--- | :--- |
| **Nguyễn Thúy Hiền** (`PA5-04`, `PA5-05`, `PA5-06`) | **Test Plan Author, Managing/Insurance/AI-CV QA Lead** *(Reviewed by Quang Hiển)* | Authors `docs/test/test-plan.md` (`rup_tstpln.dot` & `PA5-2026` §A); reviews/refines Spec Kit `004/006/008 + 002/005` & PA4 `E4` cases; authors & executes **`UC-18` (`12` TCs), `UC-19` (`12` TCs with `UC-22` & `E4`), `UC-25` (`11` TCs)** plus **`E4` `UC-17` (`10` TCs)**; logs failures as `DEF-TH-*` for `PA5-10`; completes `X5` coordination (`SCRUM-17` Done), `B1`/`C4` architecture sync, and leads Reflective Report. |
| **Nguyễn Trần Trọng Nhân** (`PA5-10`, `PA5-11`, `PA5-12`) | **Test Summary & Bug Report Consolidation Lead, Tutor & AI Search QA** | Consolidates all 4 members' execution results and `DEF-*` defect reports into the master **PA5 Test Summary & Bug Report (`PA5-10`)**; executes **`UC-09` (`10` TCs)** & **`UC-24` AI Search (`10` TCs)**; runs `E5` cross-flow & `UX-11` checks; updates `B2`/`C3` architecture & document formatting cross-check. |
| **Nguyễn Hồ Quang Hiển** (`PA5-01`, `PA5-02`, `PA5-03`) | **Technical Reviewer, Auth/Chat QA & Staging Lead** | Reviews `docs/test/test-plan.md` and `X5` staging email config; executes **`UC-01` (`10` TCs), `UC-02` (`10` TCs), `UC-20` (`10` TCs)**; manages database migrations & staging parity; updates `B3`/`C1`/`D1`/`X1`/`X2` architecture; compiles Git log, PDF exports, and `PA5-Group10.zip`. |
| **Ức Nguyễn Anh Võ** (`PA5-07`, `PA5-08`, `PA5-09`) | **Tuition E2E (`E3`), Staging Smoke (`X6`) & Live Demo Lead** | Executes **`UC-14` (`10` TCs), `UC-15` (`10` TCs), `UC-16` (`10` TCs)** (`E3` Tuition E2E) and **`X6`** staging smoke test; logs Tuition defects (`DEF-AV-*`) to `PA5-10`; updates `B4`/`C2`/`D2` architecture, Proposal, Vision & Use-Case Model; prepares 15-minute live demo data and rehearsal. |

*Training & Readiness Note:* All 4 members completed Spec Kit workflow training in Sprint 2; pre-test calibration focuses on `Asia/Ho_Chi_Minh` (`UTC+7`) boundary verification, sandbox vs. live SePay webhook interpretation (`backend` ledger reconciliation over frontend QR clicks), and `NFR-11` privacy isolation.

---

## 11. Iteration Milestones
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Milestone / Task ID | Timeline | Deliverable & Target State |
| :--- | :---: | :--- |
| **Synchronize `X5` (`SCRUM-17`) & Workload Rebalance** | `12/12/2026` | `X5` dual-channel notifications completed on staging build; consolidated Test Summary & Bug Report assigned to Trọng Nhân (`PA5-10`). |
| **Test Plan & Spec Kit Refinement (`T5-09` / `PA5-04`)** | `12/12/2026 – 16/12/2026` | `docs/test/test-plan.md` finalized in English RUP format (zero SHA/PR/branch); `E4` & Spec Kit `004/006/008/002/005` refined into `>= 30` focused TCs (`UC-18`, `UC-19`, `UC-25`) + `10` `E4` `UC-17` cases. |
| **Peer Review & Live Staging Execution (`PA5-01/04/07/10`)** | `16/12/2026 – 17/12/2026` | Quang Hiển reviews `docs/test/test-plan.md`; all 4 members execute `11` focus UCs (`>= 115` TCs) against staging, logging real results and `DEF-*` defects. |
| **Defect Resolution, Retest & `PA5-10` Consolidation** | `17/12/2026 – 18/12/2026` | Trọng Nhân compiles unified Test Summary & Bug Report (`PA5-10`); High/Medium blockers resolved and retested (`Closed`). |
| **Build 4 Rehearsal & Final Packaging (`T5-10`)** | `18/12/2026 – 19/12/2026` | Export final `.md` files to `.pdf`, conduct 15-minute live team demo, and assemble `PA5-Group10.zip`. |

---

## 12. Risks, Dependencies, Assumptions and Constraints
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Type | Description | Mitigation / Contingency |
| :--- | :--- | :--- |
| **Risk (`RSK-QA-01`)** | SePay incoming bank transfer timestamps truncated to `:00` seconds or delayed slightly trigger false `late` classification. | Enforce a 2-minute lower-bound floor inside `UTC+7` while preserving strict 15-minute upper timeout; test via both webhook timing test data and `VietQrPaymentView` sandbox triggers (`TC-UC18-04`–`05`). |
| **Risk (`RSK-QA-02`)** | Serverless hosting without cron polling could leave `X5` transactional emails stalled in `pending` state. | Immediate delivery trigger (`SCRUM-17`) dispatches emails inline alongside database recording; verify email inbox delivery during `UC-18` receipts and `UC-19` verdict notifications. |
| **Risk (`RSK-QA-03`)** | Missing signed-in staging fixtures (`Admin`, `Verified Tutor` with/without approved bank payout account, `Suspended Tutor`, `Learner`) blocks live `Pass`/`Fail` completion. | Track unexecuted authenticated cases honestly as `Not Run` until staging test accounts are supplied; execute public/Guest route guards immediately and run full signed-in walkthrough once accounts are provisioned. |
| **Risk (`RSK-QA-04`)** | Google Gemini API rate limits or transient `503` responses interrupt `UC-24` / `UC-25` live testing or demos. | Validate PII & input length pre-Gemini, verify failed `UC-25` calls preserve quota (`remaining` unchanged), and verify `UC-24` graceful fallback to `/tutors` filters. |
| **Dependency** | `UC-18` and `UC-19` execution requires existing `tuition_requests`, `class_applications`, and `select_tuition_candidate` engagements from `UC-14`–`UC-16` (`E3`). | Coordinate isolated `engagement_id` test fixtures per case with Anh Võ (`E3`) and Quang Hiển (`Staging Admin`). |
| **Constraint** | Routine negative testing (`late`, `underpaid`, `duplicate`) must avoid irreversible real-money bank transfers. | Run negative boundary scenarios against staging/local Sandbox webhook modes while validating real SePay integration on controlled low-value transactions. |

---

## 13. Management Process and Procedures
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

### 13.1 Defect Severity, Prefix & `PA5-10` Handoff Governance
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

All failures discovered during manual testing follow `test-report_template-v1.1.xlsx` rules and are handed off cleanly to **Nguyễn Trần Trọng Nhân (`PA5-10`)**:

- **Namespaced Defect IDs (`DEF-*`):**
  - `DEF-TH-01..N` — Defected cases logged by **Nguyễn Thúy Hiền** (`UC-18`, `UC-19`, `UC-25`, `UC-17`, plus cross-module staging/audit observations).
  - `DEF-QH-01..N`, `DEF-TN-01..N`, `DEF-AV-01..N` — Parallel defect IDs used by **Quang Hiển**, **Trọng Nhân**, and **Anh Võ** prior to consolidation.
- **Allowed `Severity` Values (`High | Medium | Low`):**
  - **`High`:** Blocked core workflow, wrong financial/rounding/quota/30-day math, SQL permission/schema crash, `NFR-11` privacy or PII leak, or unhandled `500`.
  - **`Medium`:** Functional issue recoverable via workaround (e.g., auto-poll timer reset while manual check button works, slow state update, broken secondary navigation link when URL works).
  - **`Low`:** Copy omission, wording inconsistency, or minor non-blocking visual layout polish.
- **Allowed `Status` Values (`Open | Closed`):** Logged as `Open` with Defect Title, Summary, Steps to Reproduce, Expected vs. Actual Result, Severity, Date Reported, and Linked Test Case ID (`TC-UC*`); promoted to `Closed` only after code/DB resolution is verified on retest.

### 13.2 Assessing Test Completion & Reporting
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

Final PA5 test readiness requires `100%` of the `115+` planned functional cases across the `11` focus UCs (including Hiền's `35` core cases in `UC-18`, `UC-19`, `UC-25` plus `10` supplementary `E4` `UC-17` cases) to display explicit `Pass` or `Fail` outcomes reconciled cleanly in Trọng Nhân's `PA5-10` Per-Feature Summary (`Total = Passed + Failed`), with zero `Fail` rows lacking a linked `DEF-*` report.

### 13.3 Traceability Matrix (Hiền's Subsystem & Cross-Team Summary Scope)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| UC ID & Subsystem | Spec Kit & PA4 Sources | Owner | Planned TCs | Mapped Case / Handoff Range |
| :--- | :--- | :--- | :---: | :--- |
| `UC-01` — Register with OTP | `001-authentication`, Auth UI Alignment | Quang Hiển | `10` | `TC-UC01-01` – `TC-UC01-10` -> `PA5-10` |
| `UC-02` — Sign In & Session Guards | `001-authentication`, Auth UI Alignment | Quang Hiển | `10` | `TC-UC02-01` – `TC-UC02-10` -> `PA5-10` |
| `UC-20` — Direct Messaging | `008-pa5-direct-messaging-and-ratings` | Quang Hiển | `10` | `TC-UC20-01` – `TC-UC20-10` (`DEF-TH-07`, `DEF-TH-13` handoff) |
| `UC-09` — Audit & Suspend Tutors (`09.2`) | `002-tutor-profiles`, `006-pa5-integration-stabilization` | Trọng Nhân | `10` | `TC-UC09-01` – `TC-UC09-10` -> `PA5-10` |
| `UC-24` — AI Smart Search (**AI #1**) | `005-ai-tutor-search-assistant`, `006-pa5-integration-stabilization` | Trọng Nhân | `10` | `TC-UC24-01` – `TC-UC24-10` (`DEF-TH-11`, `DEF-TH-14`–`16` handoff) |
| `UC-14` — Post Tuition & Direct Booking | `003-tuition-requests`, `007-pa5-tuition-ui-and-preferred-tutor` | Anh Võ | `10` | `TC-UC14-01` – `TC-UC14-10` -> `PA5-10` |
| `UC-15` — Class Board & Applications | `003-tuition-requests`, `007-pa5-tuition-ui-and-preferred-tutor` | Anh Võ | `10` | `TC-UC15-01` – `TC-UC15-10` -> `PA5-10` |
| `UC-16` — Candidate Queue & Selection | `003-tuition-requests`, `006-pa5-integration-stabilization` | Anh Võ | `10` | `TC-UC16-01` – `TC-UC16-10` -> `PA5-10` |
| **`UC-18` — Brokerage Fee & Deposit Return** | `004-bookings-insurance`, `006-pa5-integration-stabilization`, `E4-01` | **Thúy Hiền** | **`12`** | **`TC-UC18-01` – `TC-UC18-12`** (`DEF-TH-03`–`05`, `DEF-TH-12`) |
| **`UC-19` — 30-Day Insurance & Arbitration** | `004-bookings-insurance`, `006-pa5-integration-stabilization`, `E4-05/11/12/13` | **Thúy Hiền** | **`12`** | **`TC-UC19-01` – `TC-UC19-12`** (`DEF-TH-06`, `DEF-TH-08`, `DEF-TH-09`) |
| **`UC-25` — AI Tutor CV Generator (AI #2)** | `002-tutor-profiles`, `006-pa5-integration-stabilization`, `ai_tutor_cv_specifications.md` | **Thúy Hiền** | **`11`** | **`TC-UC25-01` – `TC-UC25-11`** (`DEF-TH-10`, `DEF-TH-16`) |
| *`UC-17` — Schedule Report (`E4` Supplement)* | `004-bookings-insurance`, `006-pa5-integration-stabilization`, `E4-01`–`10, 13` | **Thúy Hiền** | *`10`* | *`TC-UC17-01` – `TC-UC17-10`* (`DEF-TH-01`, `DEF-TH-02`) |

### 13.4 Approval and Signoff
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Role | Member Name | Deliverable Scope | Review / Signoff Status |
| :--- | :--- | :--- | :---: |
| **Test Plan Author & Managing/AI-CV QA Lead (`PA5-04`)** | Nguyễn Thúy Hiền | `docs/test/test-plan.md` (`v3.0`), `UC-18`/`UC-19`/`UC-25` (`35` TCs) + `E4` (`10` TCs), `DEF-TH-*` handoff | Plan Finalized; Awaiting Staging Auth Credentials |
| **Test Plan Reviewer & Auth/Chat QA Lead (`PA5-01`)** | Nguyễn Hồ Quang Hiển | Review of `docs/test/test-plan.md`, `UC-01`/`UC-02`/`UC-20` (`30` TCs), `X5` staging check | Pending Peer Sign-Off & Live Execution |
| **Test Summary & Bug Report Lead (`PA5-10`)** | Nguyễn Trần Trọng Nhân | `UC-09`/`UC-24` (`20` TCs), `E5`/`UX-11`, Consolidated Team Test Summary & Bug Report | Receiving `DEF-TH-*` Handoff |
| **Tuition `E3` & Smoke `X6` Lead (`PA5-07`)** | Ức Nguyễn Anh Võ | `UC-14`/`UC-15`/`UC-16` (`30` TCs), `E3`/`X6` verification, live demo setup | Pending Team Consolidation (`PA5-10`) |
