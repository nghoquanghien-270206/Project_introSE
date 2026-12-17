# TutorBridge — PA5 Iteration Test Plan (`UC-01`–`UC-26`, E4 Integration & AI Validation)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Field | Value |
| :--- | :--- |
| **Project Name** | TutorBridge (`CS300 - CSC13002 - Introduction to Software Engineering`) |
| **Team / Group** | Group 10 (`Team: Group 10`) |
| **Iteration / Milestone** | Project Assignment 5 (PA5) — Sprint 5 (`12/12/2026 – 17/12/2026`, Build 3 & Build 4) |
| **Test Plan Scope** | System-Wide Functional Test Plan Across All 4 Members (`11` Focus UCs / `128` Core TCs + `10` Supplementary `E4` `UC-17` TCs + `8` `X6` Staging Smoke TCs = `146` Total TCs) |
| **Primary Subsystems Owned by Hiền** | `UC-18`, `UC-19` (with `UC-22` & `E4`), `UC-25` AI Tutor CV (`35` Core TCs) + Supplementary `UC-17` (`10` `E4` TCs); `X5` Dual-Channel Notifications Completed (`16/12/2026`) |
| **Test Summary & Bug Report Lead** | Nguyễn Trần Trọng Nhân (`docs/test/test-report.md` — Consolidates team execution summaries & `DEF-*` defect reports) |
| **Document Version** | `3.2` |
| **Prepared Date** | `17 December 2026 (ICT / UTC+7)` |

## Revision History
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Date | Version | Description | Author |
| :---: | :---: | :--- | :--- |
| `04/12/2026` | `1.0` | Initial PA4 `E4` Insurance end-to-end scenario suite (`13` scenarios, `E4-01`–`E4-13`) and initial functional checklist baseline. | Nguyễn Thúy Hiền |
| `08/12/2026` | `1.5` | Post-stabilization draft expanding subsystem checks across Managing, 30-Day Insurance, Disputes, Direct Messaging, Ratings, and AI features. | Nguyễn Thúy Hiền |
| `16/12/2026` | `2.0` | Standardized test plan and companion workbooks to instructor `PA5-2026` guidelines, `rup_tstpln.dot`, `test-cases template-v1.1.xlsx`, and `test-report template-v1.1.xlsx`. | Nguyễn Thúy Hiền |
| `17/12/2026` | `3.0` | Realigned to the synchronized 4-member PA5 workload split across `11` focus UCs and supplementary `E4` coverage, designated `UC-18`, `UC-19`, `UC-25` (`35` TCs) + `E4` (`10` TCs) as Thúy Hiền's execution focus, noted `X5` completion, assigned consolidated Test Summary & Bug Report aggregation (`docs/test/test-report.md`) and `DEF-*` tracking to Trọng Nhân, documented explicit exclusion rationale for `15` secondary UCs, and removed all repository commit/PR/branch identifiers. | Nguyễn Thúy Hiền |
| `17/12/2026` | `3.1` | Initial peer-review remediation: aligned `11` focus UCs, synchronized Sprint 5 schedule (`12/12/2026 – 17/12/2026`) and `X5` completion (`16/12/2026`), added Spec Kit `009-pa5-auth-and-email-polish` and `UC-07` target routes, removed internal tracking identifiers, and unified traceability to `docs/test/test-report.md`. | Nguyễn Thúy Hiền |
| `17/12/2026` | `3.2` | Round 2 synchronization with all 4 completed PA5 Test Cases suites and current system baseline: updated final counts to `128` core TCs + `10` `E4 UC-17` + `8` `X6` smoke = `146` total TCs (`UC-24`: `18`, Trọng Nhân: `38`; `UC-14`/`15`/`16`: `12`/`11`/`12` = `35` + `8` `X6` = `43`), aligned Anh Võ's Reviewer to Nguyễn Trần Trọng Nhân, listed all 4 `.md` deliverable paths and `5` public views / `28` SQL migrations, synced `UC-02`/`UC-10`/`UC-14`–`16`/`UC-19`/`UC-24`/`UC-25` behavior and canonical `use_case_model.md` UC names, added Gemini fallback (`gemini-3.5-flash-lite`) for `UC-25`, and updated §13.3/§13.4 status cleanly. | Nguyễn Thúy Hiền |

---

## 1. Introduction
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

### 1.1 Purpose
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

The purpose of this PA5 Iteration Test Plan is to govern end-to-end functional quality assurance across TutorBridge prior to the final Build 4 demonstration and submission package. Compliant with `PA5-2026` §A and the Rational Unified Process (`rup_tstpln.dot`) structure, this document establishes:

1. **Test objectives and scope** covering **11 focus use cases (`128` core functional test cases + `10` supplementary `E4` `UC-17` cases + `8` `X6` staging smoke checks = `146` total TCs)** distributed cleanly across all four team members, plus explicit **exclusion justifications** for all secondary use cases and out-of-scope test types (Sections `1.2`, `2`, `4`).
2. **Spec Kit test case review and refinement methodology** covering requirement artifacts `001`–`009` (`001-authentication` through `009-pa5-auth-and-email-polish`, with deep PA5 focus on `002`, `003`, `004`, `005`, `006`, `007`, `008`, and `009`) alongside standardization of the PA4 `E4` Insurance test baseline (Sections `5.1`, `5.2`).
3. **Target test items, entry/exit criteria, workflow, and environment tools** grounded in the deployed Vercel + Supabase + SePay + Google Gemini staging environment (Sections `3`, `6`, `7`, `8`, `9`).
4. **Team schedule, 4-member responsibilities, and `DEF-*` defect handoff governance** feeding into the consolidated Test Summary and Bug Report (`docs/test/test-report.md`) maintained by Trọng Nhân (Sections `10`, `11`, `12`, `13`).

### 1.2 Scope
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

To balance QA effort across all four team members and focus manual staging execution on the highest financial, access-control, workflow, and AI risk areas (exceeding the minimum 5-UC / 50-TC course floor by more than double), the team selected **11 focus use cases (`128` core test cases >= 10 TCs/UC)** plus **10 supplementary `E4` `UC-17` cases** and **8 `X6` staging smoke checks (`146` total cases)**:

- **Nguyễn Hồ Quang Hiển (`2` Focus UCs, `20` Core TCs + Staging Deployment & `X5` Review; Reviewer: Ức Nguyễn Anh Võ):**
  - `UC-02` (`Sign In`, `10` TCs)
  - `UC-20` (`Direct In-App Messaging`, `10` TCs)
- **Nguyễn Trần Trọng Nhân (`3` Focus UCs, `38` Core TCs + Cross-Flow `E5`, `UX-11` & Consolidated Test Summary / Bug Report Lead for `docs/test/test-report.md`; Reviewer: Nguyễn Hồ Quang Hiển):**
  - `UC-07` (`Submit Tutor Application & Credentials`, `10` TCs)
  - `UC-09` (`Review & Audit Tutor Credentials`, including `UC-09.2`, `10` TCs)
  - `UC-24` (`Consult AI Smart Search Assistant` — **Mandatory AI Feature #1**, `18` TCs)
- **Ức Nguyễn Anh Võ (`3` Focus UCs, `35` Core TCs + `E3` Tuition E2E & `8` `X6` Staging Smoke Checks = `43` TCs Total; Reviewer: Nguyễn Trần Trọng Nhân):**
  - `UC-14` (`Post Tuition Request to Class Board` with Private Direct Registration, `12` TCs)
  - `UC-15` (`Browse Class Board & Apply for Class`, `11` TCs)
  - `UC-16` (`Manage Applications Queue & Reserve Pool`, `12` TCs)
  - *Smoke Verification Suite (`X6`):* Staging Smoke Checks (`8` TCs, `X6-01`–`X6-08`).
- **Nguyễn Thúy Hiền (`3` Focus UCs, `35` Core TCs + Master Test Plan Lead + Supplementary `E4` `UC-17` `10` TCs = `45` TCs Total; Reviewer: Nguyễn Hồ Quang Hiển):**
  - `UC-18` (`Settle Brokerage Fee via SePay & Manual Deposit Return`, `12` TCs)
  - `UC-19` (`Claim 30-Day Insurance Refund` — coordinating `UC-22` & reusing standardized `E4` scenarios, `12` TCs)
  - `UC-25` (`Generate & Download AI Tutor CV Image` — **Mandatory AI Feature #2**, `11` TCs)
  - *Supplementary `E4` Suite:* `UC-17` (`Report Schedule & Confirm Class Assignment`, `10` TCs standardized from the PA4 `E4` baseline, bringing total planned cases to `146`).

Transactional email infrastructure (`X5`, completed on `16/12/2026` alongside `I1` in-app notifications completed on `12/12/2026`) is live on the integrated staging build and verified inside `UC-18`, `UC-19`, and `UC-14`–`UC-16` notification checks rather than isolated as a separate use case. The remaining eight teammate focus use cases reflect Group 10's Sprint 5 (`12/12/2026 – 17/12/2026`) module allocation and are consolidated in Trọng Nhân's `docs/test/test-report.md` Test Summary. Explicit justifications for excluding `14` secondary non-focus use cases (`UC-01`, `UC-03`–`UC-06`, `UC-08`, `UC-10`–`UC-13`, `UC-21`–`UC-23`, `UC-26`) plus `1` supplementary `E4` suite (`UC-17`) from the `11` Core Focus slots appear in Section `4.3`.

### 1.3 Intended Audience
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

- **Course Instructor & Teaching Assistants (`CS300 - CSC13002`):** Evaluate compliance with `PA5-2026` §A, Spec Kit refinement evidence, AI correctness validation, and traceable defect management.
- **Nguyễn Thúy Hiền (Master Test Plan Lead & Financial/AI-CV QA Owner):** Maintains `docs/test/test-plan.md`, executes `UC-18`, `UC-19`, `UC-25`, and supplementary `E4` (`UC-17`) (`45` TCs total), and logs failures using `DEF-TH-*` defect IDs.
- **Nguyễn Trần Trọng Nhân (Consolidated Test Summary & Bug Report Lead for `docs/test/test-report.md` & Peer Reviewer for `UC-14`–`UC-16`/`X6`):** Reviews Anh Võ's `UC-14`–`UC-16` & `X6` test cases, executes `UC-07`, `UC-09`, and `UC-24` (`38` Core TCs), `E5` cross-flow checks, and `UX-11`, and consolidates all four members' execution counts (`146` TCs) and `DEF-*` entries into `docs/test/test-report.md`.
- **Nguyễn Hồ Quang Hiển (Auth/Messaging QA Owner, Staging Deployment & Primary Peer Reviewer):** Reviews this Test Plan and Trọng Nhân's test cases, maintains staging database migrations (`28` migrations) and environment parity, and executes `UC-02` and `UC-20` (`20` Core TCs).
- **Ức Nguyễn Anh Võ (`E3` Tuition E2E & `X6` Staging Smoke Lead):** Reviews Quang Hiển's `UC-02` and `UC-20` test cases, executes `UC-14`–`UC-16` (`35` Core TCs, `E3` Tuition E2E) and `X6` staging smoke checks (`8` TCs = `43` TCs total), and supplies candidate-selection fixtures feeding `UC-18` and `UC-19`.

### 1.4 Document Terminology and Acronyms
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Term / Acronym | Definition |
| :--- | :--- |
| **ICT (`UTC+7`)** | Indochina Time (`Asia/Ho_Chi_Minh`), authoritative timezone for pilot rates, `24h`/`15m` deadlines, and 30-day insurance cutoff (`23:59:59` ICT). |
| **`E3` / `E4` / `E5`** | Integrated end-to-end test scopes: `E3` = Tuition Request/Board/Selection, `E4` = Managing & 30-Day Insurance, `E5` = Cross-Flow Data Consistency. |
| **`X5` / `X6`** | Cross-cutting platform tasks: `X5` = Dual-Channel Email (completed `16/12/2026` on staging) & In-App Bell notifications (`I1`, completed `12/12/2026`); `X6` = Staging Smoke Verification. |
| **`NFR-11`** | Non-Functional Requirement isolating private learner contact details, uploaded proof files, internal Admin notes, and private `UC-20` chat messages from unauthorized callers. |
| **`DEF-*` (`DEF-TH-*`)** | Standardized team defect identifier prefix (`DEF-TH-*` for Hiền, `DEF-QH-*` for Hiển, `DEF-TN-*` for Nhân, `DEF-AV-*` for Võ) handed off to `docs/test/test-report.md`. |
| **Idempotency (`operation_id`)** | Client-generated UUID preventing duplicate fee plan commits, insurance claims, tickets, or disbursements during network recovery or double-clicks. |

### 1.5 References
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

1. `PA5-2026` Assignment Specification (`CS300 - CSC13002`), §A Test Plan and Test Cases & Grading Criteria.
2. Course Templates: `rup_tstpln.dot`, `test-cases template-v1.1.xlsx`, `test-report template-v1.1.xlsx`.
3. System & Functional Specifications: `docs/analysis-and-design/use_case_model.md` (`UC-01`–`UC-26`), `insurance-specifications.md`, `authentication_use_cases.md`, `tutor-profile-academic-verification-and-schedule-specifications.md`, `tuition_request_search_specifications.md`, `direct_messaging_specifications.md`, `rating_and_review_specifications.md`, `ai_tutor_search_specifications.md`, `ai_tutor_cv_specifications.md`.
4. Architecture & Management Documents: `docs/analysis-and-design/architecture/architecture_system_context.md`, `architecture_container_and_component.md`, `architecture_deployment.md`, `x1_shared_database_schema.md`, `x2_rls_access_control_audit.md`, `docs/management/project_plan.md`, `docs/management/team-contract.md`.
5. Spec Kit Artifacts: Specifications `001-authentication`, `002-tutor-profiles`, `003-tuition-requests`, `004-bookings-insurance`, `005-ai-tutor-search-assistant`, `006-pa5-integration-stabilization`, `007-pa5-tuition-ui-and-preferred-tutor`, `008-pa5-direct-messaging-and-ratings`, `009-pa5-auth-and-email-polish`.
6. Baseline End-to-End Suites: `docs/test/pa5-ui-execution.md`, `docs/test/auth_ui_alignment_report.md`, `docs/test/e2e_auth_session_report.md`, and the team's `PA4 E4-01–E4-13` Insurance scenario baseline standardized into Thúy Hiền's PA5 Test Cases deliverable.

### 1.6 Document Structure
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

Sections `1–5` cover Plan objectives, 11-UC team scope, evaluation mission, target test items, inclusion/exclusion rules, and the Spec Kit refinement process. Sections `6–9` define entry/exit criteria, deliverables, testing workflow, and staging environment setup. Sections `10–13` specify 4-member responsibilities, Sprint 5 milestones, testing risks, `DEF-*` defect lifecycle governance for `docs/test/test-report.md`, and end-to-end traceability.

---

## 2. Evaluation Mission and Test Motivation
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

### 2.1 Background
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

TutorBridge connects Learners (parents and students), Verified Tutors, and Platform Administrators across Vietnamese tutoring workflows involving monetary brokerage fee commitments, postpaid security deposits, 30-day insurance refunds, privacy-isolated direct messaging, and two Google Gemini AI assistants. Following full-stack stabilization, `I1` in-app notifications (`12/12/2026`), dual-channel `X5` email completion (`16/12/2026`), and end-to-end feature integration across Builds 2 and 3, earlier Spec Kit checklists and PA4 `E4` scenario drafts require formal consolidation, correction against current business rules, and manual execution against the integrated staging deployment.

### 2.2 Evaluation Mission
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

1. **Validate Business & Financial Correctness:** Confirm core workflows across all `11` focus UCs (`128` core TCs + `10` `E4 UC-17` TCs + `8` `X6` smoke TCs = `146` total TCs) enforce exact 4-week fee formulas, pilot cutoff dates (`01/12/2026–31/01/2027` vs. `>= 01/02/2027` ICT), 15-minute VietQR sessions, 30-day ICT insurance eligibility and 4-week session cap, separation between Admin claim approval and manual disbursement proof, and immediate role-separated notifications (`X5`).
2. **Certify AI Functional Accuracy & Guardrails (`PA5-2026` §A Mandate):** Test both mandatory AI features (`UC-24` Smart Search Assistant on `gemini-3.5-flash-lite` by Trọng Nhân and `UC-25` AI Tutor CV Generator on primary `gemini-3.6-flash` with automatic fallback to `gemini-3.5-flash-lite` by Thúy Hiền) to verify schema compliance, prompt constraint handling, PII exclusion (`+84`/dotted phones, email, 12-digit CCCD, pending profile revisions, tuition rates), zero-quota preservation on AI failures, and graceful timeout/outage fallbacks.
3. **Standardize Multi-Tester Reporting (`DEF-*` -> `docs/test/test-report.md`):** Eliminate duplicate effort and orphaned findings by channeling every member's staging failures under namespaced `DEF-*` identifiers directly into Trọng Nhân's consolidated `docs/test/test-report.md` Bug Report.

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
| **Web Frontend (`Next.js App Router`)** | Public & Auth routes (`/`, `/tutors`, `/tutors/[id]`, `/classes`, `/classes/[id]`, `/sign-in`, `/register`, `/verify`, `/auth/callback`), Protected Participant & Admin routes (`/account/settings`, `/tutors/register`, `/verification-status`, `/tutors/schedule`, `/requests`, `/requests/new`, `/requests/[id]/applications`, `/applications`, `/bookings`, `/bookings/[id]/schedule-report`, `/bookings/[engagementId]/review`, `/transactions`, `/transactions/[id]/plans`, `/transactions/[id]/pay`, `/transactions/[id]/continue`, `/transactions/[id]/insurance`, `/support/new`, `/support/tickets/[id]`, `/tutor/profile`, `/tutor/ai-cv`, `/messages`, `FloatingChatDock`, `/admin`, `/admin/disputes/[id]`) | End-to-end UI state transitions, `UC-07` Tutor Onboarding & verification flow, tuition request/board/queue & review flows, Vietnamese error summaries (`authErrors.ts`), responsive desktop (`1440×900` / `1280×720`) & mobile (`390×844`) views, role switching, and loading/error recovery (`operation_id`). |
| **Backend API (`FastAPI`)** | Authentication, tutor profiles, payout accounts, tuition requests, class board, applications, bookings, transactions, payments/webhooks, support, admin disputes, direct messages, AI search, AI tutor CV, notifications, and internal deadline sweeps | Pydantic strict schema validation, JWT/mode RBAC, financial calculation & rounding, SePay webhook reconciliation, Gemini REST orchestration, and notification dispatch (`X5`). |
| **Database & RLS (`Supabase PostgreSQL`)** | `28` forward-only SQL schema migrations (`#1`–`#28`), `33` RLS-protected public tables (`NFR-11`), atomic `SECURITY DEFINER` RPCs, lifecycle triggers, partial unique indexes, `4` security-barrier public views (`public_tutor_identities`, `public_tutors`, `tutor_schedule_overview`, `public_tutor_reviews`), and `1` security-invoker view (`class_message_inbox`) | Atomic selection/payment/claim/arbitration state changes, two-tier `UC-10` tutor profile saves (`Migration #28`), duplicate-submission locks, privacy isolation, and zero unprivileged table leaks. |
| **External Integrations** | **SePay / VietQR & Sandbox Webhook Adapter**, **Google Gemini AI API (`gemini-3.5-flash-lite` & `gemini-3.6-flash`)**, **SMTP / Resend (`X5`)**, **Google OAuth 2.0**, **Supabase Storage & Realtime** | Live AI query parsing & CV card generation, OTP & transactional emails (`X5`), private evidence uploads, and payment reconciliation. |

---

## 4. Outline of Planned Tests
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

### 4.1 Outline of Test Inclusions (`11` Focus UCs / `128` Core TCs + `10` `E4` `UC-17` + `8` `X6` = `146` Total TCs)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

The table below defines Group 10's full 4-member manual testing scope across **11 prioritized focus UCs (`128` core functional test cases, `>= 10` cases per UC; Quang Hiển `20`, Trọng Nhân `38`, Anh Võ `35`, Thúy Hiền `35`)** plus **10 supplementary `E4` `UC-17` cases** and **8 `X6` staging smoke checks (`146` planned TCs total)**:

| Priority Group | Focus UC ID & Title | Owner | Reviewer | Planned TCs | Primary Testing Focus |
| :---: | :--- | :--- | :--- | :---: | :--- |
| `Team Core 01` | `UC-02` — Sign In *(with OAuth & Role/Session Guards)* | Quang Hiển | Anh Võ | `10` | Credential login with Vietnamese error mapping (`authErrors.ts`, Spec Kit `009`), unverified-OTP gate (`/verify`), Google OAuth `/auth/callback` `next` preservation, `/admin` split guard (Guest `307` -> `/`, signed-in non-admin `"Bạn không có quyền truy cập trang này"` via `PrivateArea` without Admin API calls), Protected `SignInRequired`, sign-out cleanup. |
| `Team Core 02` | `UC-20` — Direct In-App Messaging | Quang Hiển | Anh Võ | `10` | Post-assignment unlock, Floating Chat Dock & `/messages` layout, Enter/Shift+Enter/IME, safe Markdown XSS escaping, pin/mute/unread/hide/self-delete, `NFR-11` Admin `403`, cancellation cleanup. |
| `Team Core 03` | `UC-07` — Submit Tutor Application & Credentials | Trọng Nhân | Quang Hiển | `10` | 5-step onboarding wizard (`/tutors/register`), `/verification-status`, private credential upload, duplicate email/CCCD guard, submission state. |
| `Team Core 04` | `UC-09` — Review & Audit Tutor Credentials *(incl. `UC-09.2`)* | Trọng Nhân | Quang Hiển | `10` | Admin credential approval/rejection with rationale, `UC-09.2` suspension intake from dispute referrals, suspension reinstatement & public visibility sync (`E5`). |
| `Team Core 05` | `UC-24` — Consult AI Smart Search Assistant (**AI #1**) | Trọng Nhân | Quang Hiển | `18` | Multi-turn slot filling (group, subject, grade, area normalization), `0`/`1–2`/max `3` unranked tutor recommendations, word-boundary match, grounded policy Q&A + **Mở kênh Hỗ trợ** handoff (`SignInRequired` / `/support/new`, `TC-UC24-16`–`17`), pinned **Trợ lý AI TutorBridge** row in `FloatingChatDock` (`TC-UC24-18`), out-of-scope/prompt-injection/PII block, suspended-tutor exclusion, and `HTTP 504 AI_TIMEOUT` / `503` fallback to `/tutors` (`TC-UC24-15`). |
| `Team Core 06` | `UC-14` — Post Tuition Request to Class Board *(with Private Direct Registration)* | Anh Võ | Trọng Nhân | `12` | Fixed vs. flexible weekly schedule creation (`/requests/new`), 4-week fee basis, private Direct Registration (`is_direct_booking`, hidden from Class Board & Admin queue, `direct_booking_invite` / `class_match_alert`) & 7-day auto-expiry, step validation & uncertainty recovery. |
| `Team Core 07` | `UC-15` — Browse Class Board & Apply for Class | Anh Võ | Trọng Nhân | `11` | Multi-criteria class filters on `/classes` & `/classes/[id]`, URL/scroll persistence & `12`/page pagination, 4-week projected income accuracy, verified-tutor apply guard, accept & decline (`direct-decline`) on direct bookings, withdrawn-application reapply flow. |
| `Team Core 08` | `UC-16` — Manage Applications Queue & Reserve Pool | Anh Võ | Trọng Nhân | `12` | Candidate queue ordering (`/requests/[id]/applications`), Admin selection handoff creating engagement + `24h` deadline, guard rejecting direct/paused/suspended requests, `HTTP 409` concurrent selection, `10s` polling, consent-checked learner reopen, reserve-pool preservation until full fee settlement (`E3`). |
| **`Hiền Focus 01`** | **`UC-18` — Settle Brokerage Fee via SePay & Manual Deposit Return** | **Thúy Hiền** | **Quang Hiển** | **`12`** | Pilot `30%` prepaid vs. `35%` postpaid + `100k` deposit, 4-week formula & rounding, `24h` QR open & `15m` countdown, `5s` VietQR auto-poll, SePay webhook timely/late/underpaid/duplicate handling, role-separated `24h` expiry hiding Tutor fees from Learner, verified payout bank gate (`FR-018`) & Admin 24h manual deposit return with proof + `X5` receipts. |
| **`Hiền Focus 02`** | **`UC-19` — Claim 30-Day Insurance Refund** *(coordinating `UC-22` & standardized `E4`)* | **Thúy Hiền** | **Quang Hiển** | **`12`** | 30-day ICT clock from first paid lesson taught (`23:59:59`), 4-week taught-session cap (`sessions_taught <= sessions_per_week * 4`, `HTTP 422` & UI cap), proportional taught-session deduction (`525,000 VND` scenario), `pre_start` `100%` refund without `stop_date` via Admin review, separation of Admin decision vs. manual transfer confirmation (`transfer_reference` + private proof), inline severe-violation `UC-09.2` referral, rejection of late/unpaid/deposit-only/duplicate/unauthorized claims, and `operation_id` retry. |
| **`Hiền Focus 03`** | **`UC-25` — Generate & Download AI Tutor CV Image** (**AI #2**) | **Thúy Hiền** | **Quang Hiển** | **`11`** | Verified Tutor Mode gate, blocking Learner Mode/Unverified/Suspended Tutors, 3 distinct layout templates (`charcoal-sidebar`, `blue-columns`, `burgundy-header`), server 3-generation limit (`gemini-3.6-flash` primary with `gemini-3.5-flash-lite` fallback; AI errors/timeouts preserve quota), **Xem bản trước / Xem bản sau** switching & unlimited PNG downloads without quota cost, PII & sensitive data exclusion (CCCD, evidence docs, pending edits, and tuition), and Gemini failure handling. |
| *Total Core Plan* | **`11` Focus Use Cases (`128` Core TCs >= `10`/UC; Quang Hiển `20`, Trọng Nhân `38`, Anh Võ `35`, Thúy Hiền `35`)** | *4 Members* | *Peer Cross-Review* | **`128`** | *Meets PA5 >= 120-TC multi-member scope (`2 + 3 + 3 + 3 = 11` UCs) and mandatory validation of both AI features (`UC-24`, `UC-25`).* |
| *Supplementary `E4`* | `UC-17` — Report Schedule & Confirm Class Assignment *(PA4 `E4` Baseline Standardized)* | **Thúy Hiền** | **Quang Hiển** | `10` | Prepaid fixed read-only vs. flexible weekly weekdays, postpaid flexible first-trial independence, overlap/duplicate-day validation, single-submit lock, `/tutors/schedule` sync, cancellation contact revocation (`NFR-11`), `operation_id` recovery (`E4-01`–`E4-10`, `E4-13`). |
| *Staging Smoke `X6`* | `X6` — Staging Smoke Checks *(E3 Companion Verification)* | **Anh Võ** | **Trọng Nhân** | `8` | End-to-end staging smoke verification (`X6-01`–`X6-08`) covering core public/auth routes, `/bookings/[engagementId]/review`, runtime health, and migration parity. |
| **Grand Total** | **`11` Focus UCs + `E4 UC-17` + `X6` (`13` Execution Sets)** | **Group 10** | **Peer Cross-Review** | **`146`** | **128 Core Focus TCs + 10 Supplementary `E4 UC-17` TCs + 8 `X6` Smoke TCs = 146 TCs executed across 4 members (`45` Thúy Hiền).** |

### 4.2 Outline of Other Integration & Cross-Module Activities
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

- **`X5` Transactional Email Delivery (Completed on Staging `16/12/2026`):** Verified on the integrated staging build for `direct_booking_invite`, `preferred_tutor_invite`, `class_match_alert`, payment receipts, schedule updates, and dispute verdicts; inspected as side-effect assertions within `UC-18`, `UC-19`, and `UC-14`–`UC-16` rather than a separate test suite.
- **`E3` Tuition End-to-End & `X6` Staging Smoke (Anh Võ — `E3` & `X6` Lead):** Verifies live staging route availability, database migration parity, and upstream Tuition request/selection handoffs feeding `E4` and `UC-18`.
- **`E5` Cross-Flow Consistency, `UX-11` Visual Polish & Consolidated Reporting (Trọng Nhân — `E5`, `UX-11` & Test Report Consolidation Lead):** Verifies suspension propagation (`UC-09.2 -> UC-16 / UC-24 / UC-25` while preserving `UC-18` payout account continuity), desktop/mobile responsive parity, and master defect/summary consolidation in `docs/test/test-report.md`.

### 4.3 Outline of Test Exclusions (Secondary UCs & Non-Functional Types)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

#### Excluded Secondary Use Cases (15 UCs Excluded from the 11 Core Focus Slots: 14 Non-Focus UCs + 1 Supplementary E4 Suite)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

To maintain depth over superficial breadth without inflating the manual regression matrix beyond team capacity, out of `UC-01`–`UC-26`, `11` use cases hold Core Focus slots, **`14` secondary UCs** are excluded from standalone 10-case focus expansion, and **`1` UC (`UC-17`)** is excluded from the `11` Core Focus slots to avoid overlap with `UC-18`/`UC-19` while retained as `10` supplementary `E4` cases for the specific reasons documented below:

| Excluded UC ID(s) | Functional Group | Justification for Exclusion from Standalone 10-TC Expansion | Where Verified Instead |
| :--- | :--- | :--- | :--- |
| `UC-01`, `UC-03`, `UC-04`, `UC-05`, `UC-06`, `UC-26` | Authentication & Account Shell | Standard registration OTP (`UC-01`), sign-out, password reset, mode toggle, profile crop, and landing shell already passed PA3/PA4 browser alignment checks and carry lower PA5 change-regression risk than session/OAuth role guards (`UC-02`) and direct in-app messaging (`UC-20`). | `UC-01` is verified via auth registration regressions & existing scripts; `UC-03`–`UC-06` and `UC-26` are covered as setup/assertions inside `UC-02`, `UC-18`, `UC-25`, and existing Auth UI regression scripts. |
| `UC-08`, `UC-10`, `UC-11` | Tutor Status, Teaching Profile & Calendar | Under the two-tier `UC-10` model (`Migration #28`), safe profile fields (`formats`, `areas`, multi-entry `approved_experience_items`, bio, teaching methods, strengths) save immediately while `moderated_only` identity/credential revisions flow through `UC-09`; overall status (`UC-08`) and calendar (`UC-11`) depend on `UC-07`/`UC-09`/`UC-17`. | Verified as upstream preconditions and side effects inside `UC-07`, `UC-09` (incl. `2` exploratory `UC-10` defects `DEF-TN-06`/`DEF-TN-07` fixed), `UC-17`, `UC-25` (unapproved `UC-10` isolation), and `E5`. |
| `UC-12`, `UC-13` | Public Directory Search & Profile View | Multi-criteria browse and public profile rendering rely on stable read-only queries and deterministic UI layout rules rather than complex multi-party state machines. | Covered by `X6` smoke checks, UI responsive scripts, and `UC-24` filter handoffs. |
| `UC-17` (`17a/b/c`) | Schedule Reporting & Post-Trial Decision | PA4 `E4` already authored complete `UC-17` end-to-end scenarios; allocating core PA5 focus slots to `UC-18` (SePay money flows) and `UC-19` (30-day insurance + arbitration) avoids overlapping `UC-18`/`UC-19` while keeping `UC-17` intact. | Retained as `10` supplementary `E4` cases (`TC-UC17-01`–`10`) executed alongside `UC-18`/`UC-19`. |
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

In accordance with `PA5-2026` §A (pp. 1–2 & 4–5), auto-generated checklists and task assertions across **all 9 Spec Kit waves** — **`001-authentication`**, **`008-pa5-direct-messaging-and-ratings`**, and **`009-pa5-auth-and-email-polish`** (refined for Auth & Messaging: `UC-02`, `UC-20`); **`002-tutor-profiles`**, **`005-ai-tutor-search-assistant`**, and **`006-pa5-integration-stabilization`** (refined for Tutor Onboarding/Audit & AI Smart Search: `UC-07`, `UC-09`, `UC-24`); **`003-tuition-requests`**, **`007-pa5-tuition-ui-and-preferred-tutor`**, and **`008-pa5-direct-messaging-and-ratings`** (refined for Tuition & Candidate Selection: `UC-14`, `UC-15`, `UC-16`); and **`004-bookings-insurance`**, **`006-pa5-integration-stabilization`**, **`008-pa5-direct-messaging-and-ratings`**, **`009-pa5-auth-and-email-polish`**, **`002-tutor-profiles`**, and **`005-ai-tutor-search-assistant`** together with the PA4 **`E4`** Insurance suite (`E4-01`–`E4-13`) (refined for Insurance, Bookings & AI Tutor CV: `UC-18`, `UC-19`, `UC-25`, `UC-17`) — were systematically reviewed and refined by all 4 team members through four disciplined steps rather than submitted unedited:

1. **Audit Against Synchronized PA5 Specifications:** Replaced outdated PA4 assumptions (such as Learner-side candidate picking, unguarded `stop_date` requirements on 0-session pre-start claims, legacy `'arrange_later'` schedule tags, standalone top-bar message navigation, and outdated policy Q&A phrasing) with current post-stabilization system behavior across all 9 Spec Kits.
2. **Standardize & Atomize `E4-01`–`E4-13` Scenarios:** Decomposed bundled PA4 `E4` end-to-end scenarios into crisp, single-objective `10`-column test cases formatted strictly to `test-cases template-v1.1.xlsx`, isolating `UC-18` SePay financial/deposit mechanics, `UC-19`/`UC-22` insurance arbitration & disbursement separation, and `UC-17` schedule reporting.
3. **Add Missing Negative, Boundary & Privacy Guards (`001`–`009`):** Added explicit edge-case partitions for `+84`/dotted phones and 12-digit CCCDs in `UC-25`, unapproved `UC-10` profile revision isolation, `UC-09.2` suspended-tutor lockout vs. prior refund continuity, `UC-24` out-of-scope/prompt-injection/suspended-tutor exclusion (`gemini-3.5-flash-lite`), `UC-25` server quota preservation (`gemini-3.6-flash`), SePay 2-minute timestamp truncation vs. strict 15-minute expiry, Vietnam calendar `23:59:59` ICT 30-day insurance cutoff, and `operation_id` network-timeout recovery.
4. **Trace Refinements Explicitly:** Logged every Spec Kit change in the dedicated **Spec Kit Test Case Review & Refinement Log** inside the companion Test Cases deliverable before staging execution.

### 5.2 Testing Techniques and Types (`rup_tstpln.dot` Mapping)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| RUP Test Technique | How Applied in TutorBridge PA5 QA | Verification Oracle & Success Criteria |
| :--- | :--- | :--- |
| **Black-Box Functional Testing** | Execute all manual test cases across Desktop and Mobile browsers covering positive paths, negative validation errors, and error recovery banners (`UC-18`, `UC-19`, `UC-25`, `UC-17`, plus teammate UCs). | Observed UI banners, Vietnamese inline errors, redirect flows, and persisted records match `Expected Result (ER)` 100% with zero raw internal IDs leaked. |
| **Equivalence Partitioning & ICT Time Boundaries** | Verify pilot `01/12/2026–31/01/2027` (`30%`/`35%`) vs. `>= 01/02/2027` (`35%` prepaid only), `24h` QR open / schedule windows, `15m` VietQR window with `2m` truncation floor, `30d` (`23:59:59` ICT) insurance cutoff, and `round_vnd_to_thousand` half-up math (`612,500 -> 613,000 VND`). | Financial and deadline states reconcile identically in `Asia/Ho_Chi_Minh` (`UTC+7`) across frontend previews, API calculations, and database timestamps. |
| **AI Functional & Safety Testing (`UC-24` & `UC-25`)** | For `UC-24` (`gemini-3.5-flash-lite`), validate multi-turn slot filling, `0`/`1–2`/max `3` unranked tutor recommendations, grounded policy Q&A + **Mở kênh Hỗ trợ** handoff (`SignInRequired` / `/support/new`) without internal IDs, pinned `FloatingChatDock` entry, out-of-scope & prompt-injection refusal, suspended-tutor exclusion, and graceful fallback to `/tutors` on `HTTP 504 AI_TIMEOUT` / `503`; for `UC-25` (`gemini-3.6-flash` primary with automatic `gemini-3.5-flash-lite` fallback on `404`/`500`/`502`/`503`/`504` or timeout), validate 3 distinct layout templates (`charcoal-sidebar`, `blue-columns`, `burgundy-header`), server 3-attempt cap (`429` lock), zero quota loss on failures, unlimited PNG browsing/downloads, and PII & unapproved revision/tuition scrubbing. | AI outputs respect format and business constraints, block forbidden personal data and prompt injections before or at model invocation, preserve strict verbatim source-excerpt grounding across primary and fallback models, exclude suspended tutors/unapproved edits, and leave user quota or `/tutors` fallback filters intact on outages. |
| **Role & Security Boundary Testing (`NFR-11`)** | Attempt cross-role access (Guest on protected URLs, Learner on insurance routes, Applicant or Learner-Mode Tutor on `/tutor/ai-cv`, Suspended Tutor on new commitments, Admin on private messaging). | UI shows appropriate `SignInRequired` / mode-switch / `403` guard; protected PII (`contact`, `evidence`, `internal_note`, `CCCD`) stays completely hidden from unauthorized roles. |
| **Network Recovery & Idempotency Testing** | Simulate delayed or dropped HTTP responses on plan commits, insurance claims, disbursements, and `UC-09.2` referrals, then trigger **Kiểm tra trạng thái** or safe double-click guards. | Operations preserve `operation_id`, stay locked while uncertain, prevent duplicate database writes, and reconcile cleanly upon state reload. |

---

## 6. Entry and Exit Criteria
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

### 6.1 Test Plan Criteria
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

- **Entry Criteria:**
  1. Target staging build is deployed cleanly with all schema migrations applied and `X5` email notifications enabled (completed on staging `16/12/2026`).
  2. Staging test accounts and fixtures are provisioned: Admin (`is_admin = true`), Learner owner, unrelated Learner, Verified Tutor with verified `tutor_payout_accounts`, Verified Tutor without verified bank account, Unverified Tutor Applicant, and Suspended Tutor (`UC-09.2`), plus active Tuition requests/engagements covering Prepaid Fixed, Prepaid Flexible, Postpaid Fixed, and Postpaid Flexible schedules.
  3. External service keys (Google Gemini API, Supabase Auth/Storage, payment provider / Sandbox mode or test webhook) are active on staging.
- **Exit Criteria:**
  1. `100%` of Hiền's focused test cases (`UC-18`: `12`, `UC-19`: `12`, `UC-25`: `11`, plus `E4` `UC-17`: `10` = `45` TCs) and all teammate focus suites (`128` core TCs across all `11` focus UCs + `10` `E4 UC-17` + `8` `X6` smoke checks = `146` TCs total) are executed on staging/build targets with real Tested Date, Tester, Actual Result, and `Pass` / `Fail` status (no fabricated results).
  2. Every `Fail` result is logged with reproduction steps and a namespaced `DEF-*` identifier (`DEF-TH-*` for Hiền) and handed off to Trọng Nhân (Consolidated Test Summary & Bug Report Lead) for consolidation into `docs/test/test-report.md`.
  3. Zero unresolved `High`-severity defects remain open across brokerage payment, 30-day insurance, dispute payout, privacy isolation (`NFR-11`), or AI quota/PII safety before final Build 4 demo sign-off.
- **Suspension and Resumption Criteria:**
  - *Suspension:* Hosting outage (`503` across reads), missing database migration columns, or exhausted external Gemini/Supabase service quotas blocking execution.
  - *Resumption:* Services restored cleanly and affected UC cycle restarted from the blocked step.

### 6.2 Test Cycle Criteria
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

- **Cycle Entry:** Staging smoke verification (`X6`) confirms public landing, tutor directory, auth flows, transactions, bookings, and admin portal load without runtime errors.
- **Cycle Exit:** All `DEF-*` fixes retested on the updated staging deployment, defect statuses updated accurately (`Open` -> `Closed`), and per-feature totals reconciled in `docs/test/test-report.md` by Consolidation Lead Trọng Nhân.
- **Abnormal Termination:** Immediate stop if any test defect causes destructive unrecoverable database corruption or exposes unauthorized private PII (`NFR-11` breach).

---

## 7. Deliverables
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Deliverable Artifact | Template / Guideline Standard | Format | Owner & Role |
| :--- | :--- | :--- | :--- |
| **`docs/test/test-plan.md`** | `rup_tstpln.dot` + `PA5-2026` §A | `.md` / `.pdf` | **Nguyễn Thúy Hiền** (Author) / **Nguyễn Hồ Quang Hiển** (Reviewer) — Master 4-member PA5 Test Plan (`11` focus UCs / `128` core TCs + `10` supplementary `UC-17` TCs + `8` `X6` smoke TCs = `146` TCs). |
| **`docs/test/UC-02_UC-20_test_cases.md`** | `test-cases template-v1.1.xlsx` + `test-report template-v1.1.xlsx` + `PA5-2026` §A | `.md` / `.pdf` | **Nguyễn Hồ Quang Hiển** (Author) / **Ức Nguyễn Anh Võ** (Reviewer) — `20` core cases (`UC-02`: `10`, `UC-20`: `10`) & `DEF-QH-*` handoff register. |
| **`docs/test/UC-07_UC-09_UC-24_test_cases.md`** | `test-cases template-v1.1.xlsx` + `test-report template-v1.1.xlsx` + `PA5-2026` §A | `.md` / `.pdf` | **Nguyễn Trần Trọng Nhân** (Author) / **Nguyễn Hồ Quang Hiển** (Reviewer) — `38` core cases (`UC-07`: `10`, `UC-09`: `10`, `UC-24` AI Search: `18`), `E5`, `UX-11`, & `DEF-TN-*` register. |
| **`docs/test/UC-14_UC-15_UC-16_test_cases.md`** | `test-cases template-v1.1.xlsx` + `test-report template-v1.1.xlsx` + `PA5-2026` §A | `.md` / `.pdf` | **Ức Nguyễn Anh Võ** (Author) / **Nguyễn Trần Trọng Nhân** (Reviewer) — `35` core cases (`UC-14`: `12`, `UC-15`: `11`, `UC-16`: `12` / `E3`) + `8` `X6` staging smoke checks (`43` TCs total) & `DEF-AV-*` register. |
| **`docs/test/UC-18_UC-19_UC-25_test_cases.md`** | `test-cases template-v1.1.xlsx` + `test-report template-v1.1.xlsx` + `PA5-2026` §A | `.md` / `.pdf` | **Nguyễn Thúy Hiền** (Author) / **Nguyễn Hồ Quang Hiển** (Reviewer) — `35` core cases (`UC-18`: `12`, `UC-19`: `12`, `UC-25`: `11`) + `10` supplementary `E4` `UC-17` cases (`45` TCs total), Spec Kit refinement log (`004/006/008/009 + 002/005`), & `DEF-TH-*` register. |
| **`docs/test/test-report.md`** *(Consolidated Team Test Summary & Bug Report)* | `test-report template-v1.1.xlsx` + `PA5-2026` §A | `.md` / `.pdf` | **Nguyễn Trần Trọng Nhân** (Consolidation Lead) — Aggregates all `11` focus UCs (`128` core TCs + `10` supplementary `UC-17` + `8` `X6` = `146` TCs total) and all team `DEF-*` defect records. |

---

## 8. Testing Workflow
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

```mermaid
flowchart TD
    A["1. Review & Refine All 9 Spec Kits + E4 Baseline<br/>(Specs 001–009 & PA4 E4 Scenarios)"] --> B["2. Provision Integrated Staging Fixtures<br/>(Admin, Learner, Verified/Unverified/Suspended Tutors, Bank Account)"]
    B --> C["3. Execute Manual Functional Suites on Staging<br/>(4 Members across 11 Focus UCs = 128 Core + 10 E4 + 8 X6 TCs)"]
    C --> D{"Observed Result?"}
    D -- "Pass" --> E["Record Real Actual Result, Pass & Date<br/>in Test Cases Workbook"]
    D -- "Fail / Defect" --> F["Record Fail + Assign Namespaced DEF-* ID<br/>(e.g., DEF-TH-*) & Hand Off to Consolidated Bug Report"]
    F --> G["Fix Root Cause & Deploy Updated Staging Build"]
    G --> H["Retest Affected Case & Regression Neighbours<br/>Update Status to Closed in docs/test/test-report.md"]
    E --> I["Weight-Balanced Consolidation by Trọng Nhân (docs/test/test-report.md)<br/>Reconcile All 11 Focus UCs & Team Bug Report"]
    H --> I
    I --> J["Peer Review by Quang Hiển & Team<br/>Export .md to .pdf for Final PA5 Package"]
```

---

## 9. Environmental Needs
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

### 9.1 System Hardware & Runtime Environments
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

- **Primary Staging Test Target:** Hosted TutorBridge web frontend (`https://tutorbridge-web-chi.vercel.app`) connected to managed Supabase Auth/PostgreSQL/Storage/Realtime, backend API services, Google Gemini AI, and active `X5` email transport.
- **QA Workstations:** Windows `11` (`>= 8 GB` RAM) for staging manual execution and, when isolated reproduction is needed locally, Next.js (`http://localhost:3000`, using a separate port if another project occupies `:3000`) + FastAPI local API (`python -m uvicorn main:app --reload` on `http://127.0.0.1:8000`).

### 9.2 Software Elements & Verification Tools
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Tool / Category | Software / Version / QA Purpose |
| :--- | :--- |
| **Browsers & DevTools** | Microsoft Edge / Google Chrome (`Desktop 1440×900` & `1280×720`, `Mobile Emulation 390×844`), Network tab, Console error inspection. |
| **Application Stack** | `Next.js 15 App Router` + `React` + `Tailwind CSS`, `FastAPI` (`Python 3.12+`), `Supabase PostgreSQL` + `RLS` + `Storage` + `Realtime`. |
| **Payment & AI Providers** | `SePay` / `VietQR` webhook and sandbox simulation controls (`timely`, `late`, `underpaid`, `duplicate`), `Google Gemini API` (**`gemini-3.5-flash-lite`** via `GEMINI_CHAT_MODEL` for `UC-24` AI Search Assistant; **`gemini-3.6-flash`** via `GEMINI_MODEL` primary with automatic fallback to **`gemini-3.5-flash-lite`** via `GEMINI_CV_FALLBACK_MODEL` / `DEFAULT_GEMINI_CV_FALLBACK_MODEL` on `404`/`500`/`502`/`503`/`504` or timeout for `UC-25` AI Tutor CV Generator). |
| **Email & Persistence Verification** | Real `SMTP / Resend` test mailboxes (`X5`), plus Admin / DB table verification (`payment_ledger`, `deposit_refunds`, `insurance_claims`, `tutor_ai_cv_generations`, `email_notifications`). |
| **Test Authoring & Excel Templates** | Markdown (`.md`), Mermaid diagrams, and official spreadsheets (`test-cases template-v1.1.xlsx`, `test-report template-v1.1.xlsx`). |

---

## 10. Responsibilities, Staffing and Training Needs
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

Workload allocation below reflects Group 10's Sprint 5 synchronization balancing test authoring, staging execution, architecture alignment (`B1`–`B4`, `C1`–`C4`, `D1`–`D2`), and `docs/test/test-report.md` consolidation across all `11` focus Use Cases (`128` core TCs + `10` supplementary `E4 UC-17` TCs + `8` `X6` smoke TCs = `146` TCs total):

| Team Member | PA5 QA & Docs Role | Assigned Focus UCs & Core Responsibilities |
| :--- | :--- | :--- |
| **Nguyễn Thúy Hiền** | **Test Plan Author, Managing/Insurance/AI-CV QA Lead** *(Reviewed by Nguyễn Hồ Quang Hiển)* | Authors `docs/test/test-plan.md` (`rup_tstpln.dot` & `PA5-2026` §A); reviews/refines Spec Kits `004/006/008/009 + 002/005` & `PA4 E4` cases; authors & executes **`UC-18` (`12`), `UC-19` (`12` with `UC-22` & `E4`), `UC-25` (`11`)** = `35` core TCs plus **`E4 UC-17` (`10`)** = `45` TCs in `docs/test/UC-18_UC-19_UC-25_test_cases.md`; logs failures as `DEF-TH-*` for `docs/test/test-report.md`; completes `X5` email coordination (`16/12/2026`), `B1`/`C4` architecture sync, and leads Reflective Report. |
| **Nguyễn Trần Trọng Nhân** | **Consolidated Test Report Lead (`docs/test/test-report.md`), Tutor & AI Search QA** *(Reviewed by Nguyễn Hồ Quang Hiển)* | Consolidates all 4 members' execution results (`146` TCs) and `DEF-*` defect reports into `docs/test/test-report.md`; reviews Anh Võ's `UC-14`–`UC-16` & `X6` test cases; executes **`UC-07` (`10`), `UC-09` (`10`, incl. `UC-09.2`), `UC-24` AI Search (`18`)** = `38` core TCs in `docs/test/UC-07_UC-09_UC-24_test_cases.md`; runs `E5` cross-flow & `UX-11` checks; updates `B2`/`C3` architecture & document formatting cross-check. |
| **Nguyễn Hồ Quang Hiển** | **Technical Reviewer, Auth/Chat QA & Staging Lead** *(Reviewed by Ức Nguyễn Anh Võ)* | Reviews `docs/test/test-plan.md` and `X5` staging email config; executes **`UC-02` (`10`), `UC-20` (`10`)** = `20` core TCs in `docs/test/UC-02_UC-20_test_cases.md`; manages `28` database migrations & staging parity; updates `B3`/`C1`/`D1`/`X1`/`X2` architecture; compiles submission log, PDF exports, and `PA5-Group10.zip`. |
| **Ức Nguyễn Anh Võ** | **Tuition E2E (`E3`), Staging Smoke (`X6`) & Live Demo Lead** *(Reviewed by Nguyễn Trần Trọng Nhân)* | Executes **`UC-14` (`12`), `UC-15` (`11`), `UC-16` (`12`)** = `35` core TCs (`E3` Tuition E2E) and **`X6`** staging smoke verification (`8` TCs) = `43` TCs in `docs/test/UC-14_UC-15_UC-16_test_cases.md`; logs Tuition defects (`DEF-AV-*`) to `docs/test/test-report.md`; updates `B4`/`C2`/`D2` architecture, Proposal, Vision & Use-Case Model; prepares 15-minute live demo data and rehearsal. |

*Training & Readiness Note:* All 4 members completed Spec Kit workflow training in Sprint 2; pre-test calibration focuses on `Asia/Ho_Chi_Minh` (`UTC+7`) boundary verification, sandbox vs. live SePay webhook interpretation (`backend` ledger reconciliation over frontend QR clicks), and `NFR-11` privacy isolation.

---

## 11. Iteration Milestones
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Milestone | Timeline | Deliverable & Target State |
| :--- | :---: | :--- |
| **Sprint 5 Notification Baseline & Test Rebalance** | `12/12/2026` | `I1` In-App Bell notification baseline completed; consolidated Test Summary & Bug Report (`docs/test/test-report.md`) assigned to Trọng Nhân; Test Plan writing begins. |
| **Test Plan, Spec Kit Refinement & Core Staging Execution** | `12/12/2026 – 16/12/2026 (23:59 ICT)` | `docs/test/test-plan.md` finalized in English RUP format (clean submission formatting); `X5` dual-channel email delivery completed on `16/12/2026`; Spec Kits `001`–`009` & `PA4 E4` baseline refined; all 4 members execute `11` focus UCs (`128` core TCs + `10` supplementary `UC-17` TCs + `8` `X6` smoke TCs = `146` TCs) against staging, logging real results and `DEF-*` defects. |
| **Peer Cross-Review, Defect Fix & Consolidation (`docs/test/test-report.md`)** | `16/12/2026 – 17/12/2026` | Peer reviewers (`Quang Hiển`, `Anh Võ`, `Trọng Nhân`) sign off assigned test plans and test cases; High/Medium defects resolved and retested (`Closed`); Trọng Nhân consolidates all 4 members' counts and `DEF-*` bugs into `docs/test/test-report.md`. |
| **Cross-Document QA, Demo Rehearsal & Final Packaging** | `17/12/2026 (23:59 ICT)` | Final cross-document format check, 15-minute live demo rehearsal, `.md` → `.pdf` exports, and `PA5-Group10.zip` assembly. |

---

## 12. Risks, Dependencies, Assumptions and Constraints
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Type | Description | Mitigation / Contingency |
| :--- | :--- | :--- |
| **Risk (`RSK-QA-01`)** | SePay incoming bank transfer timestamps truncated to `:00` seconds or delayed slightly trigger false `late` classification. | Enforce a 2-minute lower-bound floor inside `UTC+7` while preserving strict 15-minute upper timeout; test via both webhook timing test data and `VietQrPaymentView` sandbox triggers (`TC-UC18-04`–`05`). |
| **Risk (`RSK-QA-02`)** | Serverless hosting without cron polling could leave `X5` transactional emails stalled in `pending` state. | Immediate delivery trigger dispatches emails inline alongside database recording (`X5` completed `16/12/2026`); verify email inbox delivery during `UC-18` receipts and `UC-19` verdict notifications. |
| **Risk (`RSK-QA-03`)** | Missing signed-in staging fixtures (`Admin`, `Verified Tutor` with/without approved bank payout account, `Suspended Tutor`, `Learner`) blocks live `Pass`/`Fail` completion. | Track unexecuted authenticated cases honestly as `Not Run` until staging test accounts are supplied; execute public/Guest route guards immediately and run full signed-in walkthrough once accounts are provisioned. |
| **Risk (`RSK-QA-04`)** | Google Gemini API rate limits or transient `503` responses interrupt `UC-24` / `UC-25` live testing or demos. | Validate PII & input length pre-Gemini, verify failed `UC-25` calls preserve quota (`remaining` unchanged), and verify `UC-24` graceful fallback to `/tutors` filters. |
| **Dependency** | `UC-18` and `UC-19` execution requires existing `tuition_requests`, `class_applications`, and `select_tuition_candidate` engagements from `UC-14`–`UC-16` (`E3`). | Coordinate isolated `engagement_id` test fixtures per case with Anh Võ (`E3`) and Quang Hiển (`Staging Admin`). |
| **Constraint** | Routine negative testing (`late`, `underpaid`, `duplicate`) must avoid irreversible real-money bank transfers. | Run negative boundary scenarios against staging/local Sandbox webhook modes while validating real SePay integration on controlled low-value transactions. |

---

## 13. Management Process and Procedures
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

### 13.1 Defect Severity, Prefix & Report Consolidation Governance
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

All failures discovered during manual testing follow `test-report template-v1.1.xlsx` rules and are handed off cleanly to **Nguyễn Trần Trọng Nhân** (Consolidation Lead for `docs/test/test-report.md`):

- **Namespaced Defect IDs (`DEF-*`):**
  - `DEF-TH-*` — Defects logged by **Nguyễn Thúy Hiền** (`UC-18`, `UC-19`, `UC-25`, `UC-17`, plus cross-module staging/audit observations).
  - `DEF-QH-*`, `DEF-TN-*`, `DEF-AV-*` — Parallel defect prefixes used by **Quang Hiển**, **Trọng Nhân**, and **Anh Võ** prior to consolidation into `docs/test/test-report.md`.
- **Allowed `Severity` Values (`High | Medium | Low`):**
  - **`High`:** Blocked core workflow, wrong financial/rounding/quota/30-day math, SQL permission/schema crash, `NFR-11` privacy or PII leak, or unhandled `500`.
  - **`Medium`:** Functional issue recoverable via workaround (e.g., auto-poll timer reset while manual check button works, slow state update, broken secondary navigation link when URL works).
  - **`Low`:** Copy omission, wording inconsistency, or minor non-blocking visual layout polish.
- **Allowed `Status` Values (`Open | Closed`):** Logged as `Open` with Defect Title, Summary, Steps to Reproduce, Expected vs. Actual Result, Severity, Date Reported, and Linked Test Case ID (`TC-UC*`); promoted to `Closed` only after code/DB resolution is verified on retest.

### 13.2 Assessing Test Completion & Reporting
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

Final PA5 test readiness requires `100%` of the `128` planned core cases across the `11` focus UCs (plus `10` supplementary `E4 UC-17` cases and `8` `X6` staging smoke checks = `146` cases total, including Hiền's `35` core cases in `UC-18`, `UC-19`, `UC-25` plus `10` supplementary `UC-17` cases = `45` cases) to display explicit `Pass` or `Fail` outcomes reconciled cleanly in Trọng Nhân's Consolidation Lead summary (`docs/test/test-report.md`, Per-Feature Summary where `Total = Passed + Failed`), with zero `Fail` rows lacking a linked `DEF-*` report.

### 13.3 Traceability Matrix (All 11 Focus UCs & Report Consolidation)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| UC ID & Subsystem | Spec Kit & PA4 Sources | Owner | Planned TCs | Mapped TC IDs & Consolidation Target |
| :--- | :--- | :--- | :---: | :--- |
| `UC-02` — Sign In & Session Guards | `001-authentication`, `006-pa5-integration-stabilization`, `009-pa5-auth-and-email-polish` | Quang Hiển | `10` | `TC-UC02-01` – `TC-UC02-10` -> `docs/test/test-report.md` (`DEF-QH-*`) |
| `UC-20` — Direct Messaging | `008-pa5-direct-messaging-and-ratings`, `006-pa5-integration-stabilization` | Quang Hiển | `10` | `TC-UC20-01` – `TC-UC20-10` -> `docs/test/test-report.md` (`DEF-QH-*`) |
| `UC-07` — Submit Tutor Application & Credentials | `002-tutor-profiles`, `006-pa5-integration-stabilization` | Trọng Nhân | `10` | `TC-UC07-01` – `TC-UC07-10` -> `docs/test/test-report.md` (`DEF-TN-*`) |
| `UC-09` — Review & Audit Tutor Credentials (`UC-09.2`) | `002-tutor-profiles`, `006-pa5-integration-stabilization` | Trọng Nhân | `10` | `TC-UC09-01` – `TC-UC09-10` -> `docs/test/test-report.md` (`DEF-TN-*`) |
| `UC-24` — Consult AI Smart Search Assistant (**Mandatory AI #1**) | `005-ai-tutor-search-assistant`, `006-pa5-integration-stabilization` | Trọng Nhân | `18` | `TC-UC24-01` – `TC-UC24-18` -> `docs/test/test-report.md` (`DEF-TN-*`) |
| `UC-14` — Post Tuition Request to Class Board *(incl. Direct Registration)* | `003-tuition-requests`, `007-pa5-tuition-ui-and-preferred-tutor` | Anh Võ | `12` | `TC-UC14-01` – `TC-UC14-12` -> `docs/test/test-report.md` (`DEF-AV-*`) |
| `UC-15` — Browse Class Board & Apply for Class | `003-tuition-requests`, `007-pa5-tuition-ui-and-preferred-tutor` | Anh Võ | `11` | `TC-UC15-01` – `TC-UC15-11` -> `docs/test/test-report.md` (`DEF-AV-*`) |
| `UC-16` — Manage Applications Queue & Reserve Pool | `003-tuition-requests`, `006-pa5-integration-stabilization` | Anh Võ | `12` | `TC-UC16-01` – `TC-UC16-12` -> `docs/test/test-report.md` (`DEF-AV-*`) |
| **`UC-18` — Brokerage Fee & Deposit Return** | `004-bookings-insurance`, `006-pa5-integration-stabilization`, `009-pa5-auth-and-email-polish`, `E4-01` | **Thúy Hiền** | **`12`** | `TC-UC18-01` – `TC-UC18-12` -> `docs/test/test-report.md` (`DEF-TH-*`) |
| **`UC-19` — Claim 30-Day Insurance Refund (`UC-22`)** | `004-bookings-insurance`, `006-pa5-integration-stabilization`, `009-pa5-auth-and-email-polish`, `E4-05/11/12/13` | **Thúy Hiền** | **`12`** | `TC-UC19-01` – `TC-UC19-12` -> `docs/test/test-report.md` (`DEF-TH-*`) |
| **`UC-25` — AI Tutor CV Generator (Mandatory AI #2)** | `002-tutor-profiles`, `006-pa5-integration-stabilization`, `ai_tutor_cv_specifications.md` | **Thúy Hiền** | **`11`** | `TC-UC25-01` – `TC-UC25-11` -> `docs/test/test-report.md` (`DEF-TH-*`) |
| **Core Focus Subtotal (`11` Focus UCs)** | `Spec Kits 001–009` | **All 4 Members** | **`128`** | `20` (Quang Hiển) + `38` (Trọng Nhân) + `35` (Anh Võ) + `35` (Thúy Hiền) |
| *`UC-17` — Schedule Report (`E4` Supplement)* | `004-bookings-insurance`, `006-pa5-integration-stabilization`, `E4-01`–`10, 13` | **Thúy Hiền** | *`10`* | `TC-UC17-01` – `TC-UC17-10` -> `docs/test/test-report.md` (`DEF-TH-*`) |
| *`X6` — Staging Smoke Checks* | `006-pa5-integration-stabilization`, Staging Smoke Scope | **Anh Võ** | *`8`* | `X6-01` – `X6-08` -> `docs/test/test-report.md` (`DEF-AV-*`) |
| **Grand Total (`11` Focus UCs + `UC-17` + `X6`)** | `All PA5 Scope + E4 Baseline + X6` | **All 4 Members** | **`146`** | `128` Core Focus TCs + `10` Supplementary `E4` TCs + `8` `X6` Smoke TCs = `146` TCs |

### 13.4 Approval and Signoff
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Role | Member Name | Deliverable Scope | Review / Signoff Status |
| :--- | :--- | :--- | :---: |
| **Test Plan Author & Managing/Insurance/AI-CV QA Lead** | Nguyễn Thúy Hiền | `docs/test/test-plan.md` (`v3.2`), `UC-18` (`12`), `UC-19` (`12`), `UC-25` (`11`) = `35` core TCs + `E4 UC-17` (`10`) = `45` TCs, `DEF-TH-*` handoff *(Reviewed by Nguyễn Hồ Quang Hiển)* | Plan Synced (`v3.2`) for Final Sign-Off; Executed & Consolidated into `docs/test/test-report.md` |
| **Technical Reviewer & Auth/Chat QA Lead** | Nguyễn Hồ Quang Hiển | Peer review of `docs/test/test-plan.md`, `UC-02` (`10`) & `UC-20` (`10`) = `20` core TCs, `X5` staging email check & parity *(Reviewed by Ức Nguyễn Anh Võ)* | Test Cases Executed & Merged; Plan Peer Sign-Off In Progress |
| **Consolidated Test Report Lead (`docs/test/test-report.md`), Tutor & AI Search QA** | Nguyễn Trần Trọng Nhân | `UC-07` (`10`), `UC-09` (`10`, incl. `UC-09.2`), `UC-24` (`18`) = `38` core TCs, `E5`/`UX-11`, Consolidated Team Test Summary & Bug Report *(Reviewed by Nguyễn Hồ Quang Hiển)* | Test Cases Executed & Merged; Consolidating All `146` TCs & `DEF-*` into `docs/test/test-report.md` |
| **Tuition `E3` & Staging Smoke `X6` Lead** | Ức Nguyễn Anh Võ | `UC-14` (`12`), `UC-15` (`11`), `UC-16` (`12`) = `35` core TCs (`E3`) + `X6` (`8` TCs) = `43` TCs, live demo setup *(Reviewed by Nguyễn Trần Trọng Nhân)* | Test Cases Executed & Merged; Ready for `docs/test/test-report.md` Consolidation |
