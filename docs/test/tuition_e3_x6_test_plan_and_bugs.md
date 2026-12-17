# PA5 Test Plan, Functional Test Cases and Execution Register — Tuition (E3) and Staging Smoke (X6)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

> **Template Alignment (`PA5-2026.pdf`):** Written in English Markdown (`.md`) aligned with the RUP Test Plan (`rup_tstpln.dot`), `test-cases template-v1.1.xlsx`, and `test-report template-v1.1.xlsx` column structures (Markdown + converted PDF submission format; no binary `.xlsx` required). AI-assisted support is disclosed separately in `ai_usage.md`.

Design date: **12 December 2026 (UTC+7)**; live staging execution completed **16–17 December 2026 (UTC+7)**. Executor: **Ức Nguyễn Anh Võ**. Status: **Core E3 (`50/50`) and X6 Staging Smoke (`8/8`) Executed & Passed; human peer review pending**. This English Markdown replaces the earlier Vietnamese working checklist archived locally outside the submission directory.

**Current selected execution scope:** Use [the 50-case grouped E3 register](tuition_e3_core50_execution.md): ten core cases per UC (`UC-12`–`UC-16`), stable IDs, grouped setup and separate automated/manual results (**`50/50` Pass**, `0` Fail, `0` Blocked). This full 78-case document serves as the RUP-aligned Test Plan, Spec Kit (`003`/`007`/`008`) test refinement record, full design library, **X6 Staging Smoke Execution Register (`8/8` Pass)**, and **Bug Report (`DEF-AV-01`–`DEF-AV-06`)**. Its untouched supplementary functional rows remain `Not run` design coverage rather than a duplicate register; the five Email cases remain `Not run — awaiting Hiền's X5 inbox verification`.

No application code, database or migration is changed by preparing this document. No test case below was executed in this writing session. Historical screenshots/automated checks are references, not evidence that this new manual suite passed.

## 1. Test Plan

### 1.1 Objectives and scope

Validate UC-12 through UC-16 using positive, negative, boundary, role/privacy, recovery and concurrent-use scenarios. UC-14 includes its fixed/flexible schedule variants; targeted direct registration is covered through its current UC-13/14/15 contract. E3 is the Tuition end-to-end assignment; X6 is staging smoke coverage. Transactional email is an integration dependency owned by Hiền (X5); complete Insurance E2E (E4), cross-flow reconciliation (E5), AI functional tests and other modules remain the team owners’ responsibilities.

PA5 requires at least five use cases and ten functional cases per selected use case. The primary cases below meet that design minimum without counting email/staging cases. This document alone does not complete the team submission: the team must also validate AI features, document execution, supply final Markdown and PDF, and complete the other PA5 deliverables.

### 1.2 Version and requirement references

Baseline: finalized PA5 `main` baseline incorporating Direct Registration (`#24`), Withdrawn Reapply (`#25`), `paginate_public_classes_rpc` (`#26`), `chat_inbox_preferences` (`#27`), and Auth/Email Polish Spec Kit `009`, independently confirmed as deployed on live staging (`tutorbridge-web` & `tutorbridge-api`, DB `tutorbridge-pa3-dev` through Migration `#27`) by deployment owner Quang Hiển on `16/12/2026`. Always record the active environment and fixture IDs for every execution batch.

References: [Tuition specification](../analysis-and-design/tuition_request_search_specifications.md) §2 and §6; [use-case model](../analysis-and-design/use_case_model.md); [shared UI guidelines](../analysis-and-design/shared-ui-ux-guidelines.md); [database migration order](../../src/supabase/migrations/README.md); Spec Kits `003-tuition-requests`, `007-pa5-tuition-ui-and-preferred-tutor`, and `008-pa5-direct-messaging-and-ratings`.

Public requests use Tutor applications and Admin selection. Direct registrations are private to the authorized owner/target/Admin access and bypass ordinary Admin candidate selection; the targeted Tutor accepts or declines. Selected does not mean Assigned or paid. Reapplication restores a Withdrawn application only while current eligibility permits it.

### 1.3 Environment, tools and fixtures

Local reference: frontend `http://localhost:3001` using `npm run build` then `npm run start`; backend `http://localhost:8000`. Use ordinary browser interaction/DevTools, screenshots and sanitized authorized API/fixture tools. Manual functional execution is sufficient; automated tests supplement but do not replace its evidence.

Staging reference URLs from deployment documentation: `https://tutorbridge-web-chi.vercel.app` and `https://tutorbridge-api-lake.vercel.app`. These URLs are **unverified for this new execution batch**; Hiển must confirm URLs and deployed revisions before X6.

| Fixture | Definition |
| --- | --- |
| G | Guest, no authenticated session |
| L1 / L2 | Two separate approved Learner test accounts; L1 owns primary requests |
| T1 / T2 | Verified, public, non-suspended Tutors distinct from L1, supporting the selected test needs |
| TX | Authorized unverified/suspended test fixture; never change a real account merely to create a negative case |
| A / A2 | Authorized Admin test sessions for normal and concurrent selection |
| D1 | Fresh public fixed request: title `AV-PA5-FIX-[run]`, Toán, Grade 10, 200,000 VND/session, 90 minutes, Monday/Wednesday 18:30–20:00, in person; non-empty student information and tutor requirements |
| D2 | Public Online flexible request: 2 sessions/week, 90 minutes, 200,000 VND/session, 3 sufficiently long availability windows |
| D3 | Private direct registration created from T1’s public profile; use a different record for acceptance/decline/expiry |
| D4 | Fictional private address `Số 12`; street `Đường Nguyễn Văn Cừ`; district `Quận 5`; city `TP. Hồ Chí Minh`; also prepare a deduplication variant |

D1/D2 four-week estimate: **200,000 × 2 × 4 = 1,600,000 VND**, not an actual calendar-month invoice or net salary. D2’s three windows are not three purchased lessons. Record real test IDs rather than assuming a fixture already exists. Use isolated browser profiles for simultaneous roles.

### 1.4 Responsibilities and schedule

| Phase | Owner / dependency | Timing and required record |
| --- | --- | --- |
| Refine/understand cases | Anh Võ; human reviewer pending | Before execution; inspect each expected result and update ambiguous fixtures |
| Read-only UC-12/13 | Anh Võ | First execution batch; record actual date/time |
| UC-14 and UC-15 | Anh Võ | After approved accounts/data are available; use independent lifecycle records |
| UC-16/concurrency | Anh Võ + authorized Admin/Tutor participants | After public Pending application fixtures exist |
| Email integration | Hiền confirms provider; Anh Võ executes agreed boundary cases | Pending provider confirmation; no invented completion date |
| X6 staging | Anh Võ; Hiển confirms deployments | After identified deployment and permitted staging fixtures are ready |
| Fix/retest and human review | Relevant feature owner + Anh Võ/reviewer | After a reported fix; preserve the original failure and record a new run |

### 1.5 Entry and exit criteria

Entry: identify code/deployment revisions; working approved accounts and isolated disposable test data; required schema/RPCs through migration 25 available in the target environment; known defects recorded; test tools and evidence location prepared. Do not execute migrations, alter production clocks, transfer real money or access another person’s private data just to prepare a case. Missing prerequisites are recorded as Blocked when execution is attempted.

Email entry additionally requires Hiền to confirm provider, sender/domain, dispatch/retry setup, authorized test inboxes and delivery timing expectations. All EMAIL cases initially remain **Not run — awaiting Hiền’s provider confirmation**. Existing-account authentication is a separate prerequisite and must not be conflated with X5 transactional email.

Exit for a completed execution report: all planned applicable cases have actual dates/results/evidence; every Fail links to at least one complete bug report; no unresolved Critical/Major defect blocks the tested journey; deferred Minor defects have an explicit recorded decision; per-feature totals reconcile; the human reviewer has reviewed expected/actual results. Pending email/staging dependencies must remain visible and prevent a claim that those parts are complete. Do not label Not run or Blocked as Pass. The final submission needs English Markdown and a PDF generated after the results are finalized.

### 1.6 Execution and evidence rules

Each case defines one functional objective; where it lists variants, record every variant and mark the whole case Pass only when all were exercised successfully. Save the test ID, execution date/time, role, environment, revision, created record IDs, actual result and evidence. Use Pass/Fail for executed cases; Not run/Blocked are progress states only. Never prefill execution dates or results from code inspection.

Use screenshots named by case/run, e.g. `TC-UC12-01_R1_01.png`. Hide credentials/tokens/private evidence in shared material. For any failure, record severity and a Bug ID before finalizing the run. Retest uses a new run ID/date/revision and keeps the first failed record. Unit/mock/API-read-only results do not establish real email delivery or complete authenticated E2E.

### 1.7 Spec Kit (`003` / `007` / `008`) Test Refinements & Review of Earlier Cases

The initial functional scenarios derived from Spec Kits **`003-tuition-requests`**, **`007-pa5-tuition-ui-and-preferred-tutor`**, and **`008-pa5-direct-messaging-and-ratings`** were systematically audited and refined prior to live staging execution so every case reflects the finalized PA5 `main` contracts:

| Spec Kit / Earlier Issue | Refinement Applied in This Suite | Verification Disposition |
| --- | --- | --- |
| **Spec Kit `003` (`tuition-requests`) & 46-case Vietnamese checklist** | Split combined tutor-filter objectives into individually traceable English cases (`>= 10` per UC); enforced mandatory `student_information` & `tutor_requirements`, uniform fixed-slot duration, flexible capacity vs. payable 4-week estimate (`200k × 2 × 4 = 1,600,000 VND`), and Admin-only `UC-16` selection (Learner read-only). | Executed live on staging (`UC-12`–`UC-16`, `50/50` core E3 Pass). |
| **Spec Kit `007` (`tuition-ui-and-preferred-tutor`) — Old B7 nomination assumption** | Replaced public nomination-only assumptions with **Private Direct Tutor Registration (`#24`)** (`preferredTutorProfileId`, owner/target/Admin-only RLS, 7-day response window, `direct-accept`/`direct-decline`, and exclusion from ordinary apply & Admin selection). | Verified live on staging (`TC-UC13-08..10`, `TC-UC14-15`, `TC-UC15-12`, `TC-UC16-01`). |
| **Spec Kit `007` — Reapply (`#25`), Paginated Board (`#26`) & `/tutors` `limit=12`** | Separated first apply, duplicate guard, withdrawal, valid `Withdrawn -> Pending` reapply (`reapply_tuition_application` preserving original application ID), and ineligible reapply rejection; added live `#26` PostgreSQL Class Board pagination (`page_size=12`, reload persistence, filter reset) and reconciled `/tutors` `limit=12` (`/` `limit=10`). | Verified live on staging (`TC-UC12-09` R2, `TC-UC15-01` R6-Pag26, `TC-UC15-05..09`, `X6-02`, `X6-06`) + PGlite (`TC-UC15-10`). |
| **Spec Kit `007` — Admin polling & concurrency** | Upgraded Admin queue polling cases beyond naive row count to detect same-ID `Withdrawn -> Pending` transitions without overwriting open Admin DOM, verify modal-open polling pause, and assert HTTP `409` stale-withdrawal & 2-Admin concurrent selection rejection. | Verified live via 2-browser pairing on staging (`TC-UC16-06..10`, `X6-06`). |
| **Spec Kit `008` (`direct-messaging-and-ratings`) — Assigned-only boundary** | Added explicit `X6-08` staging smoke checks separating non-Assigned locks (`/messages` waiting banner, `/review` locked) from officially `Assigned` unlock (`/messages` live composer, cancelled-thread `"Lớp đã hủy · Đã xóa chat"` indicator, `/review` `"Đang mở đánh giá"`, 30-day/7-day windows, masked reviewer name). | Verified live read-only on staging (`X6-08` R6-Assigned Pass on `REQ-9A805C`). |
| **Automated vs. manual separation** | Retained offline supporting checks (`docs/test/tuition_automated_execution_2026-12-12.md`) strictly separate from manual live browser execution; refined only `TC-UC15-10` and `TC-UC16-05` explicitly as isolated automated contract checks. | Auditable separation preserved across Section 5 and Section 7. |

### 1.8 RUP Test Plan Alignment, Risks & Dependencies (Subsystem 3 Input to Master Test Plan)

The team-wide Master Test Plan (`PA5-04`) is coordinated by Thúy Hiền. To align Subsystem 3 (`E3` Tuition & `X6` Staging Smoke) with the official RUP Test Plan template (`rup_tstpln.dot`), the table below maps each applicable RUP area and explicitly documents out-of-scope techniques per `PA5-2026.pdf`:

| RUP Test Plan Area | Tuition (`E3`) & Staging (`X6`) Coverage | Exclusion / Dependency Note |
| :--- | :--- | :--- |
| **1–4. Introduction, Mission, Target Items & Inclusions/Exclusions** | §1.1–§1.2 target `UC-12`–`UC-16`, Direct Registration `#24`, Withdrawn Reapply `#25`, Paginated Class Board `#26`, and `X6` staging smoke (DB Migration `#27` & Spec Kit `009`). | Excludes full E4 Insurance/Payment, E5 cross-flow, and AI functional testing owned by Hiền/Nhân/Hiển. |
| **5. Test Approach (Applicable Techniques)** | **Data & DB Integrity** (PGlite migrations `#13`–`#25` + live RPCs incl. `#26` `list_public_classes`); **Function Testing** (`50/50` core E3 cases); **Business Cycle** (Public vs. Direct lifecycle, reapply, closure); **UI Testing** (`1440×900`, `390×844`, `720×450` 200% zoom, `Tab` focus); **Security & Access Control** (Guest/Learner/Tutor/Admin RLS, non-Admin `/admin` block, unapproved-origin CORS `400`); **Failover & Recovery** (stale-withdraw & 2-Admin concurrent `409` recovery, uncertain submit recovery). | **Performance Profiling, Load, Stress, Volume, and Installation Testing** are excluded—not required by `PA5-2026.pdf` manual functional scope and unsuited to shared free-tier staging. |
| **6–8. Entry/Exit Criteria, Deliverables & Workflow** | §1.5–§1.6 define entry/exit criteria and evidence rules; deliverables include English Markdown registers (`docs/test/tuition_e3_core50_execution.md`, `docs/test/tuition_e3_x6_test_plan_and_bugs.md`) aligned with `test-cases template-v1.1.xlsx` and `test-report template-v1.1.xlsx`, plus supporting offline log (`docs/test/tuition_automated_execution_2026-12-12.md`). | Live `EMAIL-01..05` inbox acceptance remains explicitly tracked under Thúy Hiền (`SCRUM-17` / `PA5-04`); `X6-01`–`X6-08` are all **Pass (`8/8`)**. |
| **9–11. Environment, Roles & Milestones** | §1.3–§1.4 specify staging URLs, isolated browser profiles (`L1`, `L2`, `T1`, `T2`, `TX`, `A1`/`A2`/`A3`), disposable `PA5-AV-*` cleanup, and execution milestones (`12/12` automated baseline; `16–17/12` live staging `R1`–`R6`). | Deployment & live provider mode confirmation (Migration `#27`, `EMAIL_PROVIDER=smtp`, `PAYMENT_PROVIDER_MODE=sepay`, Gemini AI) supplied by Quang Hiển (`PA5-01`). |
| **12–13. Risks, Dependencies & Defect Process** | Primary risks: single-profile browser session collision (mitigated via 2-browser live pairing), active-selection `422` close guard (mitigated by disposable `PA5-AV-*` prefix & 24h auto-expiry), baseline drift (`DEF-AV-06` / `AV-PA5-006`, resolved against finalized `main`). Consolidated defect IDs (`DEF-AV-01`–`DEF-AV-06`) & signoff in §6–§8. | Human peer review & Bug Report consolidation (`PA5-10`/`PA5-12`) with Trọng Nhân; final PDF packaging (`PA5-03`) with Quang Hiển. |

## 2. Functional Test Cases — E3

### UC-12 — 12 functional cases

#### TC-UC12-01 — Filter tutors by subject

**Use case:** UC-12 · **Priority:** P1

**Preconditions:** Guest or L1; at least one public verified tutor teaches Toán.

**Test data:** Subject: Toán; use T1 as a known positive fixture.

**Steps:**
1. Open Tìm gia sư and reset all filters.
2. Select Toán in Môn học; keep other filters at their defaults.
3. Inspect every displayed result; open a profile if its subject list is abbreviated.

**Expected results:**
- The subject control and URL represent Toán.
- Every returned tutor teaches Toán; no unrelated tutor appears.
- Results reflect actual public records.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC12-02 — Filter tutors by grade

**Use case:** UC-12 · **Priority:** P1

**Preconditions:** A public tutor supports Grade 10.

**Test data:** Grade: Lớp 10.

**Steps:**
1. Reset filters.
2. Select Lớp 10.
3. Inspect result profiles and their supported grades.

**Expected results:**
- Every result supports Grade 10; the selected grade is retained in the URL.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC12-03 — Search by public tutor name

**Use case:** UC-12 · **Priority:** P1

**Preconditions:** A known public tutor name exists.

**Test data:** Use the actual public name of T1, recorded before execution.

**Steps:**
1. Reset filters.
2. Enter the known public name and submit the search.
3. Compare returned public names with the search criterion.

**Expected results:**
- Matching public profiles appear; keyword and URL stay synchronized.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC12-04 — Filter using approved public gender

**Use case:** UC-12 · **Priority:** P1

**Preconditions:** A fixture has approved public gender.

**Test data:** Record the fixture and its approved public gender.

**Steps:**
1. Reset filters.
2. Select a gender with a known fixture.
3. Inspect results and public profile gender labels.

**Expected results:**
- Results use approved public gender, never private application gender.
- No undisclosed private gender is revealed.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC12-05 — Filter by school or training institution

**Use case:** UC-12 · **Priority:** P1

**Preconditions:** A known approved institution is available.

**Test data:** Use T1’s approved institution.

**Steps:**
1. Reset filters.
2. Select the fixture institution.
3. Open a returned profile and compare its approved institution.

**Expected results:**
- Displayed results match the selected institution.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC12-06 — Filter by teaching area

**Use case:** UC-12 · **Priority:** P1

**Preconditions:** At least one fixture serves Quận 5.

**Test data:** Area: Quận 5.

**Steps:**
1. Reset filters.
2. Select Quận 5.
3. Inspect the public teaching areas of returned profiles.

**Expected results:**
- All results satisfy the area filter, without exposing private addresses.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC12-07 — Filter by teaching format

**Use case:** UC-12 · **Priority:** P1

**Preconditions:** Known Online and in-person fixtures exist.

**Test data:** Format: Online.

**Steps:**
1. Reset filters.
2. Select Online.
3. Inspect returned teaching formats.

**Expected results:**
- Every result supports Online; in-person-only tutors are excluded.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC12-08 — Combine and reset filters

**Use case:** UC-12 · **Priority:** P1

**Preconditions:** A tutor satisfies both Toán and Grade 10.

**Test data:** Subject Toán; Grade 10.

**Steps:**
1. Apply Toán and Grade 10 together.
2. Inspect results.
3. Remove one active filter chip.
4. Use Đặt lại bộ lọc.

**Expected results:**
- Combined results satisfy both criteria.
- Removing a chip removes only that condition.
- Reset restores defaults and removes stale URL conditions.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC12-09 — Paginate tutor results

**Use case:** UC-12 · **Priority:** P1

**Preconditions:** More than ten matching public tutors exist.

**Test data:** A matching dataset with at least 11 tutors.

**Steps:**
1. Reset filters.
2. Record first-page profile IDs.
3. Open page 2 and inspect count and IDs.

**Expected results:**
- At most ten tutors appear per page.
- Page 2 is distinct and the URL identifies the selected page.
- If fixtures are insufficient, record Blocked rather than fabricate results.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC12-10 — Handle a search with no matches

**Use case:** UC-12 · **Priority:** P1

**Preconditions:** Guest or L1 can access search.

**Test data:** Keyword: AV-NOMATCH-20261212-918FB1.

**Steps:**
1. Reset filters.
2. Search for the unique non-matching keyword.
3. Clear the keyword.

**Expected results:**
- A meaningful empty state appears with filters still accessible.
- Clearing the keyword restores the available results.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC12-11 — Recover from a tutor-list loading failure

**Use case:** UC-12 · **Priority:** P2

**Preconditions:** A test browser can temporarily simulate offline networking.

**Test data:** Use browser-only offline simulation; do not stop shared services.

**Steps:**
1. Open search.
2. Set the test browser offline and request another result set.
3. Restore networking and use the recovery action.

**Expected results:**
- A recoverable error is shown, not fabricated results or an endless loader.
- Retry uses the current filters and loads real data.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC12-12 — Ignore stale search responses

**Use case:** UC-12 · **Priority:** P2

**Preconditions:** A controlled slow-network test environment is available.

**Test data:** A: Toán; B: a different supported subject.

**Steps:**
1. Apply filter A.
2. Before its response completes, select different filter B.
3. Allow both responses to complete in reverse order.

**Expected results:**
- The controls, URL and results all represent B.
- A late response or error from A cannot replace B.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

### UC-13 — 10 functional cases

#### TC-UC13-01 — Display the selected public tutor identity

**Use case:** UC-13 · **Priority:** P1

**Preconditions:** T1 has a public verified profile.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open T1 from search.
2. Compare name, tutor code, portrait and institution with the approved fixture.

**Expected results:**
- The correct profile is shown with a 3:4 portrait and approved public identity.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC13-02 — Display approved teaching information

**Use case:** UC-13 · **Priority:** P1

**Preconditions:** T1 has approved subjects, grades, formats and narrative fields.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open T1’s public profile.
2. Read supported subjects, grades, areas, formats and experience.

**Expected results:**
- Displayed information matches approved public data, not pending revisions.
- No tutor pricing or trial-booking action is invented.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC13-03 — Protect private tutor evidence

**Use case:** UC-13 · **Priority:** P1

**Preconditions:** Guest can view T1’s public profile.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. View the public profile as Guest.
2. Inspect displayed content and the public response using the authorized test tools.

**Expected results:**
- No identity-document images, private credential files, contact information or private address is disclosed.
- Record only sanitized evidence, never tokens.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC13-04 — Show an honest unrated state

**Use case:** UC-13 · **Priority:** P1

**Preconditions:** A public tutor has no active verified reviews.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open the unrated fixture profile.
2. Inspect the rating and review section.

**Expected results:**
- The page displays Chưa có đánh giá xác thực or the equivalent honest empty state.
- No fabricated stars, reviews or featured claim appears.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC13-05 — Read verified ratings and masked reviews

**Use case:** UC-13 · **Priority:** P1

**Preconditions:** A public tutor has known active reviews supplied by the UC-23 owner.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open the reviewed fixture.
2. Compare rating/count and review display with approved fixture expectations.

**Expected results:**
- Only valid published review data is displayed.
- Learner names are masked and private review ownership identifiers are not exposed.
- This case reads UC-23 data; it does not create a review.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC13-06 — Handle an unavailable profile safely

**Use case:** UC-13 · **Priority:** P1

**Preconditions:** An authorized missing or non-public profile fixture is supplied.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open its profile URL as Guest.
2. Use the provided return action.

**Expected results:**
- A clear unavailable state appears without private data.
- The user has a safe route back.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC13-07 — Return to the originating search context

**Use case:** UC-13 · **Priority:** P2

**Preconditions:** L1 has filters, page and scroll position set.

**Test data:** Record the original URL and scroll position.

**Steps:**
1. Open T1 from a filtered/scrolled result page.
2. Use the profile return link.

**Expected results:**
- Filters, page and scroll context are restored.
- An external/protocol-relative returnTo value does not redirect outside the application.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC13-08 — Start a direct request as Learner

**Use case:** UC-13 · **Priority:** P1

**Preconditions:** L1 views another public verified tutor.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open T1.
2. Click Đăng ký học với gia sư này.

**Expected results:**
- The request wizard opens for the correct tutor using preferredTutorProfileId.
- The page does not silently submit a request or assign the class.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC13-09 — Preserve direct-request intent across Guest sign-in

**Use case:** UC-13 · **Priority:** P1

**Preconditions:** Guest views T1; an existing verified L1 login is available.

**Test data:** Use an existing account; transactional X5 email setup is not assumed to control Supabase Auth.

**Steps:**
1. Click the direct-request CTA as Guest.
2. Complete normal sign-in using the existing account.

**Expected results:**
- The sign-in-required flow preserves the intended tutor and request destination.
- No request is created merely by signing in.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC13-10 — Apply role and self-profile CTA restrictions

**Use case:** UC-13 · **Priority:** P1

**Preconditions:** Approved fixtures exist for a dual-role account and an Admin.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. As a Tutor viewing another profile, click the direct CTA and cancel the mode-switch prompt.
2. Repeat and confirm the switch.
3. Inspect one’s own profile and an Admin selection profile context.

**Expected results:**
- Cancel keeps the current mode; confirmation switches to Learner before opening the intended wizard.
- The CTA is absent for Admin/Admin-selection context and one’s own profile.
- Record each variant separately; the case passes only when all variants are checked.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

### UC-14 — 16 functional cases

#### TC-UC14-01 — Publish a valid public request

**Use case:** UC-14 · **Priority:** P1

**Preconditions:** L1 is in Learner Mode; D1 is valid and no tutor is preselected.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open Đăng yêu cầu học.
2. Complete all three steps using D1.
3. Review and explicitly publish once.
4. Open the saved request list and reload.

**Expected results:**
- Exactly one public Available request belongs to L1 and persists after reload.
- The stored rate is per session and applying/assignment/payment is not triggered.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC14-02 — Require a non-empty title

**Use case:** UC-14 · **Priority:** P1

**Preconditions:** L1 edits a new otherwise valid D1 draft.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Leave the title empty or whitespace-only.
2. Attempt to continue.

**Expected results:**
- A specific title error blocks progression and retains other safe inputs.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC14-03 — Require subject, grade and teaching format

**Use case:** UC-14 · **Priority:** P1

**Preconditions:** L1 edits an otherwise valid draft.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Test each required selection missing in a fresh variant: main subject, grade and teaching format.
2. Attempt to continue for each variant.

**Expected results:**
- Each missing selection is identified and blocks progression.
- Record all three variant results; do not mark Pass if a variant was not exercised.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC14-04 — Require student information

**Use case:** UC-14 · **Priority:** P1

**Preconditions:** L1 edits an otherwise valid draft.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Leave Thông tin người học blank or whitespace-only.
2. Attempt to continue.

**Expected results:**
- The field is visibly required, rejected with a clear message, and other inputs remain available.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC14-05 — Require tutor requirements

**Use case:** UC-14 · **Priority:** P1

**Preconditions:** L1 edits an otherwise valid draft.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Leave Yêu cầu gia sư blank or whitespace-only.
2. Attempt to continue.

**Expected results:**
- The missing requirements are identified and progression is blocked.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC14-06 — Validate a positive session rate and 10,000 VND spinner step

**Use case:** UC-14 · **Priority:** P1

**Preconditions:** L1 has an otherwise valid draft.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Start with 20,000 VND and press the increment control twice.
2. Test zero and a negative amount.
3. Test a positive amount below 100,000 VND.

**Expected results:**
- The two increments produce 30,000 and 40,000 VND.
- Zero/negative values cannot be published.
- A valid positive amount is not rejected by an invented 100,000 VND minimum; the spinner step does not by itself mean every typed value must be a multiple of 10,000.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC14-07 — Require and compose an in-person address

**Use case:** UC-14 · **Priority:** P1

**Preconditions:** L1 uses D4 with an in-person request.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Try omitting each required address component.
2. Supply the complete address.
3. Compare Step 3 and the owner’s saved request.

**Expected results:**
- Missing required private address/street/district/city is identified.
- The owner sees the complete composed address; each street/district/city appears once.
- Public information excludes the house number.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC14-08 — Avoid duplicate address components

**Use case:** UC-14 · **Priority:** P1

**Preconditions:** L1 edits an in-person draft.

**Test data:** Use D4 and an authorized variant containing the full composed address.

**Steps:**
1. Use a private address already containing the street/district/city.
2. Review and save on disposable test data.
3. Compare owner and authorized candidate-queue views.

**Expected results:**
- Composition does not repeat the street, district or TP.HCM/TP. Hồ Chí Minh component.
- No private component is moved into public address fields.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC14-09 — Handle Online learning without leaking a previous address

**Use case:** UC-14 · **Priority:** P1

**Preconditions:** L1 has previously entered D4 in the draft.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Switch the format to Online.
2. Review and publish using D2.

**Expected results:**
- Physical address fields are not required for Online learning.
- Online is displayed instead of a physical location; the previous private address is not exposed.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC14-10 — Calculate a fixed schedule from either time endpoint

**Use case:** UC-14 · **Priority:** P1

**Preconditions:** L1 edits a fixed schedule with 90-minute duration.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Select a day and start at 18:30.
2. Change its end to 20:15.
3. Change duration to 75 minutes.

**Expected results:**
- Start 18:30 calculates end 20:00.
- End 20:15 calculates start 18:45.
- The last-edited endpoint is preserved when duration changes; all selected days use the same duration.
- The time picker offers 15-minute anchor steps.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC14-11 — Reject a fixed lesson crossing midnight

**Use case:** UC-14 · **Priority:** P1

**Preconditions:** L1 edits a fixed schedule.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Try start 23:30 with 90 minutes.
2. Try end 00:30 with 90 minutes.
3. Increase duration so a previously valid day overflows.

**Expected results:**
- Invalid choices are disabled or flagged and cannot be published.
- The system does not silently clamp to 23:59 or move the lesson to the next day.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC14-12 — Keep flexible windows distinct from payable lessons

**Use case:** UC-14 · **Priority:** P1

**Preconditions:** L1 uses D2.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Choose three availability windows but two intended sessions per week.
2. Review the estimate.
3. Try a variant with insufficient available capacity.

**Expected results:**
- The valid draft remains two sessions/week and estimates 1,600,000 VND for four weeks.
- Unused windows are not charged as additional sessions.
- An insufficient-capacity variant is blocked with an actionable error.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC14-13 — Preserve and intentionally discard the in-memory draft

**Use case:** UC-14 · **Priority:** P2

**Preconditions:** L1 has an edited unpublished draft.

**Test data:** Use a draft only; no data should be created by navigation.

**Steps:**
1. Move Next/Back through the wizard.
2. Try leaving; choose continue editing.
3. Then confirm leaving or reload the wizard.

**Expected results:**
- Step navigation and cancellation of leaving preserve the draft.
- Confirmed leaving/reload resets the in-memory draft and does not publish.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC14-14 — Reconcile an uncertain publication before retrying

**Use case:** UC-14 · **Priority:** P1

**Preconditions:** An approved test fixture can lose the publication response.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Submit a valid public request and lose its response.
2. Use the status-reconciliation action.
3. Exercise recorded-success and confirmed-absent variants using isolated fixtures.

**Expected results:**
- The draft/reference is retained and duplicate sending is blocked while uncertain.
- Recorded success opens the existing request.
- Confirmed absence permits explicit retry with the same publication reference.
- Do not infer success when the result remains unknown.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC14-15 — Publish a private direct registration for the intended tutor

**Use case:** UC-14 · **Priority:** P1

**Preconditions:** L1 starts from T1’s profile; D3 is valid.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open the targeted wizard.
2. Inspect the title and prefilled fields; change an editable field.
3. Review and publish.
4. Check visibility as T1, T2 and Guest; inspect the normal Admin selection list.

**Expected results:**
- The wizard identifies T1 without the redundant yellow summary/removal controls or obsolete subtitle.
- Prefill does not overwrite fields already edited.
- The saved direct request is private to the owner, target Tutor and authorized Admin access; T2/Guest cannot discover it.
- It is not listed for normal Admin candidate selection.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC14-16 — Manage owned requests, status labels and closure

**Use case:** UC-14 · **Priority:** P1

**Preconditions:** L1 has open, assigned, paused and closed test requests; L2 is unrelated.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Inspect the four list filters and short/long status pills.
2. As L2 attempt access to L1’s private request resources.
3. On an eligible open disposable request, cancel closure, then confirm closure with a reason.

**Expected results:**
- The four tabs and recorded statuses are correct; recruiting blue and assigned green remain text-labelled.
- Pause reasons are readable Vietnamese; no unnecessary raw request UUID is shown in the Learner list.
- L2 cannot access private ownership data.
- Cancel leaves the request unchanged; confirmed closure records the reason without executing a refund.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

### UC-15 — 15 functional cases

#### TC-UC15-01 — Filter public classes without mixing rate units

**Use case:** UC-15 · **Priority:** P1

**Preconditions:** T1 can browse D1/D2 and approved hourly legacy fixtures.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Apply subject, grade, area, schedule and per-session salary filters.
2. Compare cards and reset filters.

**Expected results:**
- Results satisfy the selected criteria; session-rate filters exclude hourly records.
- Reset clears all conditions; original rate/unit is preserved.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC15-02 — Ignore out-of-order class-filter responses

**Use case:** UC-15 · **Priority:** P2

**Preconditions:** A controlled slow-network environment is available.

**Test data:** Use distinct supported subject/schedule filters.

**Steps:**
1. Choose filter A then B before A completes.
2. Allow A to finish after B.

**Expected results:**
- Only the latest filter state controls displayed results/loading/errors.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC15-03 — Restore the class-list context after viewing a class

**Use case:** UC-15 · **Priority:** P2

**Preconditions:** A filtered/scrolled page 2 exists.

**Test data:** At least 13 public classes, or record Blocked for the page-2 portion.

**Steps:**
1. Open a class from page 2.
2. Use its return action.

**Expected results:**
- The safe originating list URL, filters, page and scroll position are restored.
- An external returnTo is not followed.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC15-04 — Display accurate public class details

**Use case:** UC-15 · **Priority:** P1

**Preconditions:** T1 or Guest opens D1 and D2.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Compare card and detail subject, grade, format, rate and duration.
2. Inspect fixed/flexible schedule sections and public location.

**Expected results:**
- The values match saved data; D1/D2 use the correct schedule heading and a single schedule presentation.
- No duplicated /buổi suffix or private house/contact details appear.
- The four-week estimate is clearly distinguished from an actual monthly bill.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC15-05 — Submit a first valid application

**Use case:** UC-15 · **Priority:** P1

**Preconditions:** T1 is verified, not suspended, in Tutor Mode and has never applied to D1.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open the application confirmation.
2. Inspect the rate and note; confirm once.
3. Open My Applications and reload.

**Expected results:**
- One Pending application is durable and belongs to T1/D1.
- There is no arbitrary proposed-rate override; applying does not select/assign the tutor, release contacts or collect fees.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC15-06 — Prevent a duplicate active application

**Use case:** UC-15 · **Priority:** P1

**Preconditions:** T1 already has a Pending application on D1.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Reopen D1.
2. Attempt a duplicate through the UI and the approved API fixture.

**Expected results:**
- The existing application is displayed and a second active record is not created.
- A conflict synchronizes the displayed state rather than leaving a misleading fresh apply form.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC15-07 — Enforce application eligibility

**Use case:** UC-15 · **Priority:** P1

**Preconditions:** Fixtures exist for Guest, owner, Learner Mode, unverified/suspended Tutor and a paused/closed class.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Attempt application using each ineligible actor/state.
2. Record each rejection and its recovery guidance.

**Expected results:**
- Guest must sign in with the intended destination preserved.
- Owner, wrong mode, unverified/suspended Tutor and unavailable class cannot apply.
- Backend authorization enforces the rules as well as the visible controls.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC15-08 — Withdraw a Pending application

**Use case:** UC-15 · **Priority:** P1

**Preconditions:** T1 owns a Pending application on a disposable open class.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open withdrawal confirmation and cancel.
2. Repeat and confirm withdrawal.
3. Reload My Applications.

**Expected results:**
- Cancel makes no change.
- Confirmation sets Withdrawn and removes Pending selection eligibility; the same application remains in history.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC15-09 — Reapply after withdrawal while preserving history

**Use case:** UC-15 · **Priority:** P1

**Preconditions:** T1’s application is Withdrawn; the public class remains open and unpaused.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open the class using the reapply guidance.
2. Confirm Ứng tuyển lại.
3. Reload both Tutor and Admin views; ask the authorized owner to inspect history if required.

**Expected results:**
- The original application ID returns to Pending; only one application row remains.
- Original applied_at/history is preserved, updated status is visible and an application_reapplied audit event supplements the withdrawal history.
- Retry/repeated confirmation does not create duplicate active rows.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC15-10 — Block reapplication when eligibility changes

**Use case:** UC-15 · **Priority:** P1

**Preconditions:** Withdrawn fixtures exist for closed/paused/direct requests and a Tutor without current eligibility.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open each ineligible fixture and attempt reapplication using the authorized test interface.

**Expected results:**
- Server and UI reject ineligible reapplication.
- No withdrawn row becomes Pending merely because its old ID is known.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC15-11 — Recover from an uncertain application response

**Use case:** UC-15 · **Priority:** P1

**Preconditions:** A test fixture can lose a response after first apply or reapply.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Send the request and lose the response.
2. Use Kiểm tra trạng thái đơn.
3. Exercise recorded-success and confirmed-not-recorded variants.

**Expected results:**
- The note is preserved and uncertain outcome is distinguished from definite failure.
- Server state is checked before retry; a recorded application is displayed without a duplicate.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC15-12 — Accept a targeted direct registration

**Use case:** UC-15 · **Priority:** P1

**Preconditions:** T1 is the target of active D3; T2 and Guest are not authorized viewers.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. As T1 open its pinned card and detail.
2. Verify another Tutor/Guest cannot read it.
3. Confirm Xác nhận dạy once.

**Expected results:**
- T1 sees direct-specific actions instead of ordinary apply.
- Unauthorized callers receive an appropriate denial without private details.
- Acceptance routes to the correct engagement fee-plan page; it does not claim payment or Assigned status.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC15-13 — Decline a targeted direct registration

**Use case:** UC-15 · **Priority:** P1

**Preconditions:** Use a fresh active D3 not used for acceptance.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open Từ chối dạy, then cancel.
2. Repeat and confirm.
3. Check the owner’s request view.

**Expected results:**
- Cancel makes no change.
- Confirmed decline closes the private request with a readable reason; it is not reopened as a public class.
- Email delivery is evaluated separately in EMAIL-04.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC15-14 — Enforce direct-registration expiry

**Use case:** UC-15 · **Priority:** P1

**Preconditions:** The lifecycle owner supplies disposable timed fixtures and an authorized clock/sweep interface.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Exercise a direct request beyond its seven-day response deadline.
2. Exercise another accepted direct request beyond its 24-hour unpaid deadline.
3. Inspect the resulting request and available actions.

**Expected results:**
- The correct private request is closed with the appropriate reason and late actions are rejected.
- The request is not reopened publicly.
- Do not alter production clocks/data or transfer money; mark Blocked if the controlled fixtures are unavailable.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC15-15 — Display application lifecycle and engagement handoff accurately

**Use case:** UC-15 · **Priority:** P1

**Preconditions:** T1 has approved fixtures for Pending, Withdrawn, Selected and Assigned, including a permitted missing-engagement recovery fixture.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Inspect My Applications for each state and a long class title.
2. Use the eligible engagement link or offered recovery action.

**Expected results:**
- Status text and alignment remain readable; only eligible Pending applications can be withdrawn.
- A withdrawn eligible class offers a route to reapply.
- Only server-authorized engagement context opens the matching transaction; missing context is not represented as paid/assigned.
- No private contact is shown merely from application status.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

### UC-16 — 12 functional cases

#### TC-UC16-01 — List public candidate-selection requests

**Use case:** UC-16 · **Priority:** P1

**Preconditions:** A is authenticated; public requests and a direct request exist.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open the Admin candidate-selection list.
2. Compare request statuses and total/Pending applicant counts.

**Expected results:**
- The normal selection list includes authorized public requests and excludes private direct registrations.
- Counts agree with persisted application states; identifiers remain available for authorized internal comparison.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC16-02 — Inspect a candidate and return to the same queue

**Use case:** UC-16 · **Priority:** P1

**Preconditions:** A views D1 with T1/T2 candidates.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open one candidate’s public profile.
2. Use the return link.

**Expected results:**
- The correct approved public profile is shown, and the return preserves the originating request queue.
- No unrelated nomination/application action appears in Admin selection context.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC16-03 — Cancel a selection confirmation

**Use case:** UC-16 · **Priority:** P1

**Preconditions:** A views an eligible Pending candidate.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Click Chọn gia sư.
2. Read the explanation and cancel.

**Expected results:**
- No candidate/engagement/request state changes; the queue remains usable.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC16-04 — Select one candidate while retaining reserves

**Use case:** UC-16 · **Priority:** P1

**Preconditions:** A views an open public class with T1/T2 Pending and no active selection.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Confirm selection of T1.
2. Reload the Admin queue, L1 tracking view and T1/T2 application views.

**Expected results:**
- T1 is Selected, not Assigned; T2 remains Pending/reserve.
- The owning Learner is unchanged and an authorized engagement/next-step context is available.
- The fee-window handoff does not itself prove payment or release private contact.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC16-05 — Reject unauthorized selection

**Use case:** UC-16 · **Priority:** P1

**Preconditions:** Guest, L1 and T1 are not Admin.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Inspect controls as Learner.
2. Attempt the protected selection endpoint using each unauthorized test actor.

**Expected results:**
- Learner tracking is read-only.
- Unauthorized requests are denied and no application or engagement changes.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC16-06 — Reject stale or ineligible selections

**Use case:** UC-16 · **Priority:** P1

**Preconditions:** A’s old view references an applicant now Withdrawn/suspended or a class now paused/closed.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Using controlled fixtures, change eligibility after the queue was read.
2. Attempt confirmation from the stale view.

**Expected results:**
- The backend rejects the stale action, shows actionable feedback and reloads current state.
- No ineligible candidate is selected and no contact is leaked.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC16-07 — Prevent concurrent active selections

**Use case:** UC-16 · **Priority:** P1

**Preconditions:** Two authorized Admin test sessions view the same open class.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Select different Pending candidates at nearly the same time.
2. Read the final application/engagement state in both sessions.

**Expected results:**
- At most one active selection succeeds.
- The losing session receives conflict/recovery feedback and does not create a second active engagement.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC16-08 — Detect a new applicant while the queue stays open

**Use case:** UC-16 · **Priority:** P1

**Preconditions:** A keeps a visible queue open; T2 has never applied to this public class.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Record the initial count.
2. In a separate session T2 applies successfully.
3. Observe at least one ten-second polling cycle plus response latency.
4. Use Cập nhật danh sách when offered.

**Expected results:**
- An update banner appears without overwriting Admin work mid-scan.
- Applying it shows the new candidate and accurate counts.
- Record actual waiting time and any network failures.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC16-09 — Detect reapplication without an increased row count

**Use case:** UC-16 · **Priority:** P1

**Preconditions:** A views a queue with a Withdrawn application; T1 can reapply.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Record the application ID/count.
2. T1 reapplies in another session.
3. Observe polling and apply the update banner.

**Expected results:**
- Withdrawn-to-Pending is detected even though application ID/total row count are unchanged.
- The candidate status and Pending count update accurately without duplicates.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC16-10 — Keep polling safe while a modal is open or the tab is hidden

**Use case:** UC-16 · **Priority:** P2

**Preconditions:** A is viewing a candidate queue; a second actor can change test data.

**Test data:** Keep a timestamped observation record.

**Steps:**
1. Open a selection/profile modal across a poll interval.
2. Hide the tab across another interval.
3. Return/close the modal and observe subsequent successful polling.

**Expected results:**
- Background polling does not disrupt the active modal.
- Hidden-tab polling is suppressed and updates resume appropriately when interaction is available.
- No stale snapshot silently replaces current selection context.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC16-11 — Render Admin status pills consistently for long content

**Use case:** UC-16 · **Priority:** P2

**Preconditions:** A has public classes with short/long titles, long locations and both status/active-selection labels.

**Test data:** Use the long-title fixtures represented in the existing AV-PA5-005 screenshot.

**Steps:**
1. Compare the list at desktop and mobile widths.
2. Inspect each pill, title, metadata and action button.

**Expected results:**
- At desktop widths requiring a top-right status layout, pills do not inconsistently drop below metadata.
- Long text wraps without clipping pills or actions; mobile layout is readable and consistent.
- If the known defect persists, record Fail and link AV-PA5-005 (Minor/Deferred), rather than hiding it.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

#### TC-UC16-12 — Respect downstream assignment and reserve-closing conditions

**Use case:** UC-16 · **Priority:** P1

**Preconditions:** The E4 owner supplies read-only Prepaid/Postpaid lifecycle fixtures.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Inspect Selected before full settlement.
2. Inspect Postpaid during deposit/initial teaching.
3. Inspect after verified full settlement records Assigned.

**Expected results:**
- Reserves stay Pending until the owning workflow legitimately records Assigned.
- Full prepaid settlement or the required full postpaid fee settlement closes reserves at the proper stage.
- The queue does not cause payment, refund or contact release by itself; email is tested separately.

**Initial execution state:** Not run. Record date, actual result, evidence and Pass/Fail in Section 5 after execution.

## 3. Email Integration Cases — Awaiting Hiền

All five cases are **Not run — awaiting Hiền’s provider confirmation**. Check actual inbox receipt independently of in-app bell/outbox creation. Once ready, record event time, delivery time, recipient, class/event ID and duplicate behavior, including spam-folder checks. If delivery prerequisites remain unavailable when attempted, record Blocked and the concrete dependency; never infer Pass from “code complete”.

### EMAIL-01 — Receive a matching-public-class alert

**Priority:** P1

**Preconditions:** Hiền confirms provider, sender/domain, dispatch and authorized recipient inboxes; matching/nonmatching Tutor fixtures exist.

**Test data:** Use separate authorized test records; record all event/record IDs.

**Steps:**
1. Publish a public test request.
2. Record event time and inspect the authorized recipient inboxes.
3. Open the link as the intended recipient.

**Expected results:**
- class_match_alert reaches only eligible matching Tutors, excluding the owner/nonmatches.
- The link targets the correct class and the email contains no private house/contact details.

**Status:** Not run — awaiting Hiền’s provider confirmation.

### EMAIL-02 — Receive only the targeted direct invitation

**Priority:** P1

**Preconditions:** Provider is confirmed; use a new direct request for T1.

**Test data:** Use separate authorized test records; record all event/record IDs.

**Steps:**
1. Publish the request.
2. Inspect T1 and T2 test inboxes.
3. Repeat the same event dispatch only through the owner’s approved retry mechanism.

**Expected results:**
- Only T1 receives direct_booking_invite; no class_match_alert broadcast goes to T2.
- The same logical event is not delivered as duplicate invitations; its link remains access-controlled.

**Status:** Not run — awaiting Hiền’s provider confirmation.

### EMAIL-03 — Notify the selected Tutor without prematurely closing reserves

**Priority:** P1

**Preconditions:** Provider is confirmed; a public class has T1/T2 Pending.

**Test data:** Use separate authorized test records; record all event/record IDs.

**Steps:**
1. Admin selects T1.
2. Check T1 and T2 mailboxes and recorded statuses.

**Expected results:**
- The intended selected-Tutor email reaches T1.
- T2 receives no reserve-closure email merely because of selection, deposit, initial teaching, expiry or reopening.

**Status:** Not run — awaiting Hiền’s provider confirmation.

### EMAIL-04 — Deliver request-closure and direct lifecycle notices

**Priority:** P1

**Preconditions:** Provider and lifecycle test fixtures are confirmed.

**Test data:** Use separate authorized test records; record all event/record IDs.

**Steps:**
1. Independently exercise public-request closure, direct decline and direct expiry/unpaid closure.
2. Inspect the recipients and content for each event.

**Expected results:**
- Public closure notifies the affected Pending applicants according to its contract.
- Direct lifecycle closure privately notifies the owning Learner with the correct reason, not unrelated Tutors.
- Record each event separately; do not mark the grouped case Pass with an untested variant.

**Status:** Not run — awaiting Hiền’s provider confirmation.

### EMAIL-05 — Deliver reserve closure only after valid assignment

**Priority:** P1

**Preconditions:** Provider and E4 fixtures for full prepaid/postpaid settlement are confirmed.

**Test data:** Use separate authorized test records; record all event/record IDs.

**Steps:**
1. Compare before and after the legitimate Assigned transition.
2. Inspect reserve-recipient inboxes.
3. Exercise an authorized repeated dispatch of the same event.

**Expected results:**
- Reserve closure emails occur only after the proper verified fee/Assigned transition.
- Recipients, content and class link are correct; no duplicate delivery occurs for a replay of the same event.
- Do not execute real payments or edit financial records to manufacture the outcome.

**Status:** Not run — awaiting Hiền’s provider confirmation.

## 4. Staging Smoke Cases — X6

These eight supplementary cases do not count toward the ten-per-UC minimum. No new staging execution is claimed. Use the confirmed deployment, never local results as staging evidence.

### X6-01 — Identify the staging release under test

**Priority:** P1

**Preconditions:** Hiển supplies approved frontend/backend URLs and deployed revisions.

**Test data:** Use separate authorized test records; record all event/record IDs.

**Steps:**
1. Record frontend URL/revision and backend URL/revision independently.
2. Confirm the release includes the finalized PA5 Tuition & Staging release changes (Migrations `#24`–`#27` and Spec Kit `009`).

**Expected results:**
- The release identity is recorded, not inferred from HTTP 200 or appearance.
- If revisions cannot be established, report that limitation and do not claim the intended release was fully verified.

**Initial execution state:** Not run; staging deployment confirmation is required.

### X6-02 — Load the public staging routes

**Priority:** P1

**Preconditions:** Release identification is recorded.

**Test data:** Use separate authorized test records; record all event/record IDs.

**Steps:**
1. Open homepage, tutor search/profile, class board/detail.
2. Check API/schema availability and browser errors.

**Expected results:**
- Required routes and data load without missing-deployment 404/5xx or blocking JavaScript errors.

**Initial execution state:** Not run; staging deployment confirmation is required.

### X6-03 — Connect the staging web to the correct API

**Priority:** P1

**Preconditions:** Authorized network inspection is available.

**Test data:** Use separate authorized test records; record all event/record IDs.

**Steps:**
1. Inspect web/API requests and required preflights.
2. Check an unapproved Origin using approved read-only tools.

**Expected results:**
- The web uses the staging API, not localhost.
- CORS allows required trusted requests and rejects an unapproved origin.
- No service-role secret is exposed to the browser.

**Initial execution state:** Not run; staging deployment confirmation is required.

### X6-04 — Smoke-check authenticated role boundaries

**Priority:** P1

**Preconditions:** Approved Guest/Learner/Tutor/Admin staging accounts exist.

**Test data:** Use separate authorized test records; record all event/record IDs.

**Steps:**
1. Open private routes as Guest.
2. Sign in with each authorized role.
3. Switch eligible Learner/Tutor mode; try Admin access as a non-Admin.

**Expected results:**
- Guest is guided to sign in and private APIs deny access.
- Navigation/content follows the role; mode switching returns home as designed.
- A non-Admin cannot execute Admin actions.

**Initial execution state:** Not run; staging deployment confirmation is required.

### X6-05 — Smoke-check the public Tuition journey

**Priority:** P1

**Preconditions:** The deployment owner authorizes disposable staging data.

**Test data:** Use separate authorized test records; record all event/record IDs.

**Steps:**
1. L1 creates a valid public request.
2. T1 applies.
3. Admin selects T1; reload relevant role views.

**Expected results:**
- One persistent request/application/selection is represented consistently.
- No unintended assignment, payment or contact release occurs.

**Initial execution state:** Not run; staging deployment confirmation is required.

### X6-06 — Smoke-check deployed reapplication and queue updates

**Priority:** P1

**Preconditions:** A disposable Withdrawn application and two role sessions exist.

**Test data:** Use separate authorized test records; record all event/record IDs.

**Steps:**
1. Reapply from the Tutor session.
2. Observe the Admin update banner and apply it.

**Expected results:**
- The deployed RPC exists and restores the original ID to Pending.
- Admin detects status change without requiring a new row count.

**Initial execution state:** Not run; staging deployment confirmation is required.

### X6-07 — Check staging status/address responsive presentation

**Priority:** P2

**Preconditions:** Approved long-title/long-address fixtures exist.

**Test data:** Include one/two badges and all observed long labels.

**Steps:**
1. Inspect at 1440x900, 390x844 and 200% zoom.
2. Use keyboard focus on the relevant controls.

**Expected results:**
- Status pills/text/actions remain readable and operable without page-wide overflow.
- Recruiting/Assigned are distinct and text-labelled.
- Private addresses compose without duplication and remain hidden from unauthorized viewers.

**Initial execution state:** Not run; staging deployment confirmation is required.

### X6-08 — Smoke-check the next-module handoffs

**Priority:** P1

**Preconditions:** E4/UC-20/UC-23 owners supply appropriate engagement fixtures.

**Test data:** Use separate authorized test records; record all event/record IDs.

**Steps:**
1. Open the eligible fee/transaction link.
2. For an Assigned fixture, open permitted Messages/Review routes.
3. Inspect denial when prerequisites are not met.

**Expected results:**
- The correct engagement route opens without missing-connection/Service error.
- Ineligible contexts remain restricted; no payment/message/review is submitted merely by navigation.
- This is a handoff smoke check, not the owners’ complete Insurance/Messaging/Review suite.

**Initial execution state:** Not run; staging deployment confirmation is required.

## 5. Execution Register

**Primary register delegation (17/12/2026):** Live/automated execution rows for the **50 selected core E3 functional cases** (`UC-12`–`UC-16`) are maintained in [tuition_e3_core50_execution.md](tuition_e3_core50_execution.md#5-execution-register) (**`50 Executed`: `50 Pass`, `0 Fail`, `0 Blocked`** — `100%` of core `UC-12`–`UC-16` verified on live staging through Migration `#27`, including `17/12/2026` Migration `#26` Class Board pagination). The 15 unselected supplementary functional rows below remain `Not run` design entries rather than a duplicate register. The **8 X6 staging smoke rows (`X6-01`–`X6-08`)** below are updated directly from the 16–17/12/2026 staging runs (`R1`–`R6`, **`8/8` Pass**). Add a new run row for retests; do not overwrite historical failed or blocked runs.

| Test case | Run | Execution date/time (UTC+7) / tester | Environment / FE+BE revisions / fixture IDs | Actual result | Status | Evidence / Bug ID |
| --- | --- | --- | --- | --- | --- | --- |
| TC-UC12-01 | R1 | — | — | Not executed. | Not run | — |
| TC-UC12-02 | R1 | — | — | Not executed. | Not run | — |
| TC-UC12-03 | R1 | — | — | Not executed. | Not run | — |
| TC-UC12-04 | R1 | — | — | Not executed. | Not run | — |
| TC-UC12-05 | R1 | — | — | Not executed. | Not run | — |
| TC-UC12-06 | R1 | — | — | Not executed. | Not run | — |
| TC-UC12-07 | R1 | — | — | Not executed. | Not run | — |
| TC-UC12-08 | R1 | — | — | Not executed. | Not run | — |
| TC-UC12-09 | R1 | — | — | Not executed. | Not run | — |
| TC-UC12-10 | R1 | — | — | Not executed. | Not run | — |
| TC-UC12-11 | R1 | — | — | Not executed. | Not run | — |
| TC-UC12-12 | R1 | — | — | Not executed. | Not run | — |
| TC-UC13-01 | R1 | — | — | Not executed. | Not run | — |
| TC-UC13-02 | R1 | — | — | Not executed. | Not run | — |
| TC-UC13-03 | R1 | — | — | Not executed. | Not run | — |
| TC-UC13-04 | R1 | — | — | Not executed. | Not run | — |
| TC-UC13-05 | R1 | — | — | Not executed. | Not run | — |
| TC-UC13-06 | R1 | — | — | Not executed. | Not run | — |
| TC-UC13-07 | R1 | — | — | Not executed. | Not run | — |
| TC-UC13-08 | R1 | — | — | Not executed. | Not run | — |
| TC-UC13-09 | R1 | — | — | Not executed. | Not run | — |
| TC-UC13-10 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-01 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-02 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-03 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-04 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-05 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-06 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-07 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-08 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-09 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-10 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-11 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-12 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-13 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-14 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-15 | R1 | — | — | Not executed. | Not run | — |
| TC-UC14-16 | R1 | — | — | Not executed. | Not run | — |
| TC-UC15-01 | R1 | — | — | Not executed. | Not run | — |
| TC-UC15-02 | R1 | — | — | Not executed. | Not run | — |
| TC-UC15-03 | R1 | — | — | Not executed. | Not run | — |
| TC-UC15-04 | R1 | — | — | Not executed. | Not run | — |
| TC-UC15-05 | R1 | — | — | Not executed. | Not run | — |
| TC-UC15-06 | R1 | — | — | Not executed. | Not run | — |
| TC-UC15-07 | R1 | — | — | Not executed. | Not run | — |
| TC-UC15-08 | R1 | — | — | Not executed. | Not run | — |
| TC-UC15-09 | R1 | — | — | Not executed. | Not run | — |
| TC-UC15-10 | R1 | — | — | Not executed. | Not run | — |
| TC-UC15-11 | R1 | — | — | Not executed. | Not run | — |
| TC-UC15-12 | R1 | — | — | Not executed. | Not run | — |
| TC-UC15-13 | R1 | — | — | Not executed. | Not run | — |
| TC-UC15-14 | R1 | — | — | Not executed. | Not run | — |
| TC-UC15-15 | R1 | — | — | Not executed. | Not run | — |
| TC-UC16-01 | R1 | — | — | Not executed. | Not run | — |
| TC-UC16-02 | R1 | — | — | Not executed. | Not run | — |
| TC-UC16-03 | R1 | — | — | Not executed. | Not run | — |
| TC-UC16-04 | R1 | — | — | Not executed. | Not run | — |
| TC-UC16-05 | R1 | — | — | Not executed. | Not run | — |
| TC-UC16-06 | R1 | — | — | Not executed. | Not run | — |
| TC-UC16-07 | R1 | — | — | Not executed. | Not run | — |
| TC-UC16-08 | R1 | — | — | Not executed. | Not run | — |
| TC-UC16-09 | R1 | — | — | Not executed. | Not run | — |
| TC-UC16-10 | R1 | — | — | Not executed. | Not run | — |
| TC-UC16-11 | R1 | — | — | Not executed. | Not run | — |
| TC-UC16-12 | R1 | — | — | Not executed. | Not run | — |
| EMAIL-01 | R1 | — | — | Awaiting Hiền’s provider confirmation; not executed. | Not run | — |
| EMAIL-02 | R1 | — | — | Awaiting Hiền’s provider confirmation; not executed. | Not run | — |
| EMAIL-03 | R1 | — | — | Awaiting Hiền’s provider confirmation; not executed. | Not run | — |
| EMAIL-04 | R1 | — | — | Awaiting Hiền’s provider confirmation; not executed. | Not run | — |
| EMAIL-05 | R1 | — | — | Awaiting Hiền’s provider confirmation; not executed. | Not run | — |
| X6-01 | R1 | 16/12/2026, 12:25 UTC+7 / Ức Nguyễn Anh Võ (AI-assisted browser) | Staging (`https://tutorbridge-web-chi.vercel.app` & `https://tutorbridge-api-lake.vercel.app`); FE/BE release identity unconfirmed at R1 | Partial read-only probe completed: `/openapi.json` returned HTTP 200 (`Tutor Bridge API 0.1.0`, **89 paths / 95 operations** — includes `/api/classes/{request_id}/direct-accept`, `/direct-decline`, `/api/requests/admin/queue`, `/api/messages/threads`, `/api/reviews/engagements/{engagement_id}`, `/api/notifications`); release identity not exposed via HTTP. Blocked at R1 pending Hiển's confirmation. | Blocked (historical R1) | Staging OpenAPI probe (16/12/2026 12:25 ICT) |
| X6-01 | R2 | 16–17/12/2026, 12:52 UTC+7 / Ức Nguyễn Anh Võ (confirmed with Quang Hiển) | Staging FE `tutorbridge-web` & BE `tutorbridge-api` = finalized PA5 `main`; DB `tutorbridge-pa3-dev` = **Migration `#27`** (`20261215120000_chat_inbox_preferences.sql`); live provider modes (`EMAIL_PROVIDER=smtp` Gmail SMTP+STARTTLS with `DISABLE_BACKGROUND_SWEEP=true`, `PAYMENT_PROVIDER_MODE=sepay`, live Gemini AI) | Release identity independently confirmed by deployment owner Quang Hiển and reconciled with observed OpenAPI (`89` paths / `95` operations, including `2` chat inbox preference/delete operations) and `/tutors` `limit=12` (`/` `limit=10`), covering Migrations `#24`–`#27` and Spec Kit `009`. | Pass | Quang Hiển confirmation (16–17/12/2026) + live OpenAPI probe (`95` ops) |
| X6-02 | R6-Pag26 | 16/12/2026 12:25 & 17/12/2026 19:23 UTC+7 / Ức Nguyễn Anh Võ (AI-assisted browser) | Staging (`tutorbridge-web-chi.vercel.app` + `tutorbridge-api-lake.vercel.app`, 95 ops, DB Migration `#27`); Guest (`1440×900`) | Public routes `/`, `/tutors`, `/classes`, `/sign-in`, `/register` all returned HTTP `200` with `0` blocking JS console errors; `/openapi.json` returned HTTP `200`; `/tutors` loaded `20` live public tutors. On `17/12/2026 19:23`, read-only Migration `#26` Class Board pagination verified `GET /api/classes?page=1&page_size=12` -> `?page=2&page_size=12` (HTTP `200`, `50 lớp học đang tuyển`, `Trang 1 / 5` `12` cards `REQ-649BF4`..`REQ-9FB083` vs. `Trang 2 / 5` `12` distinct cards `REQ-518072`..`REQ-9D13EE`, `0` overlap), reload persistence on `/classes?page=2`, subject filter `Toán` resetting to `Trang 1 / 2` (`17` classes), and `Đặt lại bộ lọc` restoring `50` classes (`Trang 1 / 5`, `0` console errors). | Pass | Live staging browser logs (16/12 & 17/12/2026) |
| X6-03 | R2-CLI | 16/12/2026, 12:25 & 15:59 UTC+7 / Ức Nguyễn Anh Võ (browser + read-only `curl.exe` CLI) | Staging web (`tutorbridge-web-chi.vercel.app`) + API (`tutorbridge-api-lake.vercel.app`, finalized `main`) | Browser verified staging web calls `https://tutorbridge-api-lake.vercel.app` directly with `0` `localhost:8000` calls and zero `service_role` secret exposed. CLI read-only `OPTIONS` preflights (`15:59:30 UTC+7`): approved origin `https://tutorbridge-web-chi.vercel.app` (`GET` & `DELETE` `/api/tutors`) returned `HTTP/1.1 200 OK` with `Access-Control-Allow-Origin: https://tutorbridge-web-chi.vercel.app` and `Access-Control-Allow-Methods: GET, PATCH, POST, DELETE, OPTIONS`; unapproved origin `https://evil.example.com` (`GET /api/tutors` & `POST /api/requests`) returned `HTTP/1.1 400 Bad Request` (`Disallowed CORS origin`) with zero `Access-Control-Allow-Origin` header. | Pass | Browser log (16/12/2026 12:25 ICT) + `curl.exe` CORS preflight log (16/12/2026 15:59 ICT) |
| X6-04 | R3-Admin | 16/12/2026, 13:20–14:11 UTC+7 / Ức Nguyễn Anh Võ (AI-assisted browser) | Live staging (DB `#27`); Guest, `L2`, `T1`, `T2`, `TX`, Admin `A1` & `A2` | All role boundaries verified: Guest `/account/settings` -> `/sign-in?next=...` and `/admin` -> `/`; `L2`/`T1`/`T2`/`TX` login succeeded; `T1` dual-role `Learner <-> Tutor` switch updated navigation cleanly; `T1` non-Admin `/admin` redirected to `/`; unverified `TX` mode switch returned HTTP `403`; Admin `A1` and `A2` signed in and accessed `/admin` 4-tab portal cleanly. | Pass | Live staging browser logs (16/12/2026 13:30, 13:58 & 14:15 ICT) |
| X6-05 | R3-Admin | 16/12/2026, 14:08–14:15 UTC+7 / Ức Nguyễn Anh Võ (AI-assisted browser) | Live staging (DB `#27`); `L2`, `T1`, `T2`, Admin `A2`; `PA5-AV-PUB-ADM-R1` (`247d4c3f-cd13-407b-be86-b1e592ef5189`) -> `engagementId`: `af9cacc4-13d5-4a1e-b22f-98dfa797bb07` | End-to-end public Tuition smoke verified: `L2` created `PA5-AV-PUB-ADM-R1`, `T1` (`75398161`) & `T2` (`a930230c`) applied, Admin `A2` selected `T1` (`HTTP 200`, `status: "selected"`, `released_contact: null`), and reloaded `A2`, `L2` (read-only), `T1` (`Đã được chọn`), and `T2` (`Đang chờ` reserve) views all reconciled without unintended assignment, payment, or contact leak. | Pass | Live staging browser log (16/12/2026 14:15 ICT) |
| X6-06 | R4-Concurrent | 16/12/2026, 14:38–14:46 UTC+7 / Ức Nguyễn Anh Võ (2-browser live pairing) | Live staging (DB `#27`); Admin `A2` + external `T1`/`T2`; `PA5-AV-POLL-R1` (`18c0a87f-...`, `T1` `19bfa9ec-...`) & `PA5-AV-FIX-R1` (`bfa17708-...`) | Verified end-to-end on live staging across two isolated browsers: deployed Migration `#25` `reapply_tuition_application` RPC restored `Withdrawn` rows (`bfa17708-...` and `19bfa9ec-...`) back to `Pending` with single row preserved across reload; Admin `A2`'s 10-second polling detected both `+1 ứng viên` (`T2` new apply + `T1` withdraw) and same-row-count `Withdrawn -> Pending` reapply (`T1` reapply keeping total `2`) via `"Cập nhật danh sách"` banner without silent DOM overwrite or duplicate rows, and paused (`0` polling requests over 12s) while confirmation modal was open. | Pass | Live 2-browser staging logs (16/12/2026 14:39 & 14:44 ICT) |
| X6-07 | R5-Zoom | 16/12/2026, 13:37–16:05 UTC+7 / Ức Nguyễn Anh Võ (AI-assisted browser) | Live staging (DB `#27`); `/tutors`, `/classes`, `/requests` (`L2`), `/applications` (`T1`), `/admin?view=selections` (`A2`) at `1440×900`, `390×844`, and `720×450` (WCAG 2.1 `200%` desktop zoom layout equivalent) | Zero page-wide horizontal overflow (`bodyBox.w: 704.8px / 720px`, `hScrollDeltaX: 0`, `overflowControls: []`) across all 5 routes at `1440×900`, `390×844`, and `720×450`; clean `Tab` keyboard focus traversal without traps on all 5 routes; distinct text-labelled status pills (`Đang tuyển` vs `Đã giao lớp`, `Đã được chọn`, `Đang chờ`, `Đã rút đơn`, `Đã đóng`) and single composed private D4 address hidden from public. Disclosed minor notes: known Minor deferred defect `DEF-AV-05` (`AV-PA5-005`, `"Đang tuyển"` pill wrapping below long titles/metadata on `/admin?view=selections`, e.g. `[Test #50]` at `1440×900` and `720×450`) remains reproducible without blocking operability; fixed bottom-right `Chat` FAB can sit over bottom-right card corners in `450px` height until scrolled past (`200%` zoom tested via `720×450` CSS layout viewport). | Pass (with deferred [DEF-AV-05 / AV-PA5-005](#av-pa5-005--admin-class-card-status-drops-below-long-metadata)) | Live staging browser logs (16/12/2026 13:39, 14:15 & 16:05 ICT) |
| X6-08 | R3-Admin | 16/12/2026, 13:36–14:15 UTC+7 / Ức Nguyễn Anh Võ (AI-assisted browser) | Live staging (DB `#27`); `L2`, `T1`; `Selected` engagements `b18521b0-...` & `af9cacc4-...` | Partial verified: eligible fee/transaction routes (`/transactions/b18521b0-.../plans` & `/transactions/af9cacc4-...`) opened cleanly without service errors or contact leaks, and non-Assigned gating was verified on `/messages` (`Chờ hoàn tất đóng phí giao lớp`) and `/bookings/af9cacc4-.../review` (`Chưa mở đánh giá` for `L2`; non-owner rejection for `T1`). Blocked at R3 solely on an active `Assigned` engagement fixture. | Blocked (historical R3) | Live staging browser logs (16/12/2026 13:39 & 14:15 ICT) |
| X6-08 | R6-Assigned | 17/12/2026, 19:16–19:18 UTC+7 / Ức Nguyễn Anh Võ (read-only live browser verification) | Live staging (DB `#27`); Learner `L1`; pre-existing `Assigned` engagement `REQ-9A805C` (`e8f48567-9e2c-405c-bf90-9d996f25d4d7`, *"Tìm gia sư Vật lý lớp 11 khu vực Quận 3"*, Tutor `Nguyễn Nhân`) | Read-only live verification completed with zero messages or reviews submitted: (1) `/messages` displayed unlocked live conversation thread for `REQ-9A805C` (`Nguyễn Nhân`) with active composer (`"Nhắn..."`) and Send control, while two cancelled engagements below displayed `"Lớp đã hủy · Đã xóa chat"`; (2) `/bookings/e8f48567-9e2c-405c-bf90-9d996f25d4d7/review` opened `"Đánh giá gia sư Nguyễn Nhân"` (`LỚP HỌC REQ-9A805C`) showing green `"Đang mở đánh giá"` badge, 1–5 star rating buttons, `0 / 1.000` comment input, masked public preview `"Ức N*** A*** V***"`, `Ngày nhận lớp: 07/12/2026`, 30-day review deadline (`06/01/2027`), and `7 ngày sau khi gửi` edit window; (3) negative ownership probe on a non-owned UUID returned `"Chỉ người học sở hữu lớp mới có quyền truy cập trang đánh giá gia sư."`. Combined with R3 fee-plan handoff and non-Assigned gating, all `X6-08` acceptance criteria pass. | Pass | User live staging screenshots (`17/12/2026 19:16–19:18 UTC+7`) + R3 logs |

## 6. Bug Reports and Historical Defects

Every executed failed case must reference at least one Bug ID. Bug status is separate from test status: Open, In progress, Fixed pending retest, Closed after verified retest, or Deferred. Critical blocks the system/causes severe data harm; Major blocks a key journey; Minor is a limited presentation/usability issue; enhancement requests are not automatically defects. Consolidated `DEF-AV-*` IDs are cross-referenced alongside original `AV-PA5-*` IDs for team Bug Report consolidation (`PA5-10`, Trọng Nhân).

### 6.0 Bug Report Summary Table (Instructor Template Columns)

| Defect ID | Defect Title | Defect Description | Function ID | Severity | Reported By | Date Reported | Status | Comment |
| --- | --- | --- | --- | :---: | --- | :---: | :---: | --- |
| DEF-AV-01 (`AV-PA5-001`) | Learner recruiting pill wraps inconsistently | Short/long cards on `/requests` showed a two-line recruiting pill instead of aligned single-line pills (see detailed steps below). | UC-14 (`TC-UC14-16`) | Low (Minor) | Ức Nguyễn Anh Võ | 12/12/2026 | Closed | Fix merged on finalized `main`; live staging retest Pass (`16/12/2026`, `TC-UC14-16` R2-Auth). |
| DEF-AV-02 (`AV-PA5-002`) | Pause reason exposes internal code `selection_expired` | Paused request displayed raw internal code `selection_expired` instead of human-readable Vietnamese reason (see detailed steps below). | UC-14 (`TC-UC14-16`) | Low (Minor) | Ức Nguyễn Anh Võ | 12/12/2026 | Open | Code fix supplied & verified in unit/component suite (`CandidateQueue.test.tsx`); no live paused fixture on `L2` during `16/12/2026` staging run. |
| DEF-AV-03 (`AV-PA5-003`) | Application status drops below metadata | Pending pill dropped to a new row below metadata on `/applications` card comparison (see detailed steps below). | UC-15 (`TC-UC15-15`) | Low (Minor) | Ức Nguyễn Anh Võ | 12/12/2026 | Closed | Fix merged; live staging retest Pass (`16/12/2026`, `TC-UC15-15` R2-Auth — single-row `33.6px` pills, `0px` overflow at `1440×900`/`390×844`/`720×450`). |
| DEF-AV-04 (`AV-PA5-004`) | Admin does not see newly submitted application until refresh | Keeping `/admin?view=selections` open did not signal newly submitted/reapplied candidates without manual refresh (see detailed steps below). | UC-16 (`TC-UC16-08`, `TC-UC16-09`) | High (Major) | Ức Nguyễn Anh Võ | 12/12/2026 | Closed | 10s status-fingerprint polling fix verified live on staging (`16/12/2026`, Run `R4-Concurrent` 2-browser live pairing — `TC-UC16-08/09/10` & `X6-06` Pass). |
| DEF-AV-05 (`AV-PA5-005`) | Admin class-card status drops below long metadata | `"Đang tuyển"` pill wraps below long titles/locations on `/admin?view=selections` cards instead of staying top-right (see detailed steps below). | UC-16 (`TC-UC16-11`, `X6-07`) | Low (Minor) | Ức Nguyễn Anh Võ | 12/12/2026 | Open | Deferred by Anh Võ; re-confirmed reproducible on live staging (`16/12/2026`, `X6-07` at `1440×900` & `720×450`); operability unaffected. |
| DEF-AV-06 (`AV-PA5-006`) | Staging `/tutors` displays 12 tutors/page instead of older baseline 10 | Staging requested `GET /api/tutors?limit=12&offset=0` and displayed 12 cards on Page 1 vs. older local `limit=10` (see detailed steps below). | UC-12 (`TC-UC12-09` R1) | Low (Minor) | Ức Nguyễn Anh Võ | 16/12/2026 | Closed | Closed — Not a Defect (Baseline Drift). Deployment owner confirmed finalized `main` intentionally updated `/tutors` to `limit=12` (`/` `limit=10`). Historical R1 Fail preserved; R2 Pass. |

### AV-PA5-001 — Learner recruiting pill wraps inconsistently

**Consolidated Bug Report ID (`PA5-10`):** `DEF-AV-01` · **Related case(s):** TC-UC14-16

**Steps to reproduce:** Compare short/long request cards in My Requests.

**Expected:** Short status pills should be aligned and readable.

**Actual historical observation:** The earlier supplied image shows a two-line pill on one card.

**Severity:** Minor

**Status:** Fix supplied on finalized `main`; live staging retest verified (`16/12/2026`, `TC-UC14-16` R2-Auth **Pass** — clean single-line blue `Đang tuyển` pill across `/requests` tabs).

**Historical evidence:** [User-supplied screenshot](../../outputs/pa5-manual-test-evidence/AV-PA5-001-status-badge-wrap.png).

**Observation date:** Reported in the 12 December 2026 working record; precise execution time/deployment revision was not independently captured. Do not fabricate missing metadata or pre-mark the linked new case Fail/Pass.

### AV-PA5-002 — Pause reason exposes an internal code

**Consolidated Bug Report ID (`PA5-10`):** `DEF-AV-02` · **Related case(s):** TC-UC14-16

**Steps to reproduce:** Open a paused request with selection_expired.

**Expected:** A human-readable Vietnamese reason is shown.

**Actual historical observation:** The earlier screenshot exposes selection_expired.

**Severity:** Minor

**Status:** Fix supplied; automated unit/component verification (`CandidateQueue.test.tsx` / `tuition_automated_execution_2026-12-12.md`) passed; live paused `selection_expired` fixture not present on `L2` during 16/12/2026 staging pass.

**Historical evidence:** [User-supplied screenshot](../../outputs/pa5-manual-test-evidence/AV-PA5-002-pause-reason-code.png).

**Observation date:** Reported in the 12 December 2026 working record; precise execution time/deployment revision was not independently captured. Do not fabricate missing metadata or pre-mark the linked new case Fail/Pass.

### AV-PA5-003 — Application status drops below metadata

**Consolidated Bug Report ID (`PA5-10`):** `DEF-AV-03` · **Related case(s):** TC-UC15-15

**Steps to reproduce:** Compare application cards with short/long metadata.

**Expected:** Status layout remains consistent for the chosen breakpoint.

**Actual historical observation:** The earlier screenshot shows one Pending pill on a new row.

**Severity:** Minor

**Status:** Fix supplied; live staging retest verified (`16/12/2026`, `TC-UC15-15` R2-Auth **Pass** — consistent single-row `33.6px` status pills on `/applications` at `1440×900` & `390×844` with `0` horizontal overflow).

**Historical evidence:** [User-supplied screenshot](../../outputs/pa5-manual-test-evidence/AV-PA5-003-application-badge-position.png).

**Observation date:** Reported in the 12 December 2026 working record; precise execution time/deployment revision was not independently captured. Do not fabricate missing metadata or pre-mark the linked new case Fail/Pass.

### AV-PA5-004 — Admin does not see a newly submitted application until refresh

**Consolidated Bug Report ID (`PA5-10`):** `DEF-AV-04` · **Related case(s):** TC-UC16-08; TC-UC16-09

**Steps to reproduce:** Keep Admin queue open, submit from another Tutor session, then compare before/after refresh.

**Expected:** An update signal reveals changed data without losing Admin context.

**Actual historical observation:** The user reported refresh was required; the earlier image shows the old queue.

**Severity:** Major (provisional; team review pending)

**Status:** **Closed after verified live retest (16/12/2026, live staging / DB `#27`).** Two-browser live staging execution (`TC-UC16-08`, `TC-UC16-09`, `TC-UC16-10`, `X6-06`, Run `R4-Concurrent`, 16/12/2026 14:39–14:44 UTC+7) confirmed the 10-second polling fix surfaces `"Có ứng viên mới hoặc thay đổi trong danh sách."` + `Cập nhật danh sách` for both new applications (`+1 ứng viên`) and same-row-count `Withdrawn -> Pending` reapplications without silently overwriting Admin DOM or disrupting open confirmation modals.

**Historical evidence:** [User-supplied screenshot](../../outputs/pa5-manual-test-evidence/AV-PA5-004-admin-stale-candidate-list.png).

**Observation date:** Reported in the 12 December 2026 working record; precise execution time/deployment revision was not independently captured. Do not fabricate missing metadata or pre-mark the linked new case Fail/Pass.

### AV-PA5-005 — Admin class-card status drops below long metadata

**Consolidated Bug Report ID (`PA5-10`):** `DEF-AV-05` · **Related case(s):** TC-UC16-11

**Steps to reproduce:** Open Admin class list with short and long titles/locations.

**Expected:** Desktop top-right status layout remains consistent; mobile remains readable.

**Actual historical observation:** User screenshot after merge shows labels on different rows.

**Severity:** Minor

**Status:** Deferred by Anh Võ (re-confirmed reproducible live on staging, `16/12/2026`, `X6-07` at `1440×900` [`x: 153.2`] and `720×450` 200% zoom layout [`y=1265` vs title `y=1172` on `[Test #50]`] — `"Đang tuyển"` pill stays inline on short titles but wraps below long titles/locations without blocking operability).

**Historical evidence:** [User-supplied screenshot](../../outputs/pa5-manual-test-evidence/AV-PA5-005-admin-status-badge-wrap.png).

**Observation date:** Reported in the 12 December 2026 working record; precise execution time/deployment revision was not independently captured. Do not fabricate missing metadata or pre-mark the linked new case Fail/Pass.

### AV-PA5-006 — Staging `/tutors` directory displays 12 tutors per page instead of documented 10

**Consolidated Bug Report ID (`PA5-10`):** `DEF-AV-06` · **Related case(s):** TC-UC12-09 (Run R1)

**Reported by / date and time:** Ức Nguyễn Anh Võ (AI-assisted browser verification) / 16/12/2026, 12:25 UTC+7

**Environment / viewport:** Live staging `https://tutorbridge-web-chi.vercel.app` + `https://tutorbridge-api-lake.vercel.app` (OpenAPI `89` paths / `95` operations); desktop `1440×900`; Guest session.

**Preconditions / sanitized record IDs:** Unfiltered `/tutors` directory on live staging containing `20` public verified tutors (`> 10` matching fixtures).

**Steps to reproduce:**
1. Open `https://tutorbridge-web-chi.vercel.app/tutors` as Guest with all filters reset.
2. Observe the outbound API request query string, rendered card count on Page 1, and pagination label.
3. Click Page 2 (`/tutors?page=2`) and count rendered cards.

**Expected result:** Per earlier `tuition_request_search_specifications.md` §2.4, `TC-UC12-09`, and the pre-finalization local snapshot (`PUBLIC_TUTORS_PAGE_SIZE = 10` in `PublicTutorDirectory.tsx`), at most **10** tutors appeared per page, with distinct Page 2 records and URL `?page=2`.

**Actual result:** Page 2 navigation worked cleanly (`?page=2`, zero overlapping profile IDs across all 20 tutors), **but** the staging frontend requested `GET /api/tutors?limit=12&offset=0` and displayed **12** tutor cards on Page 1 and **8** on Page 2 (`Trang 1 / 2 (20 gia sư)`).

**Severity / reproducibility:** Minor / 100% reproducible on live staging (16/12/2026).

**Evidence:** Live staging browser observation log (16/12/2026, 12:25 UTC+7) and comparison against the earlier local source snapshot (`PublicTutorDirectory.tsx:32` previously held `PUBLIC_TUTORS_PAGE_SIZE = 10`).

**Owner / status / decision:** **Closed — Not a Defect (Baseline Drift Resolved, 16/12/2026).** Deployment owner Quang Hiển confirmed that live staging (`tutorbridge-web` & `tutorbridge-api`) runs finalized PA5 `main` (with DB `tutorbridge-pa3-dev` at Migration `#27`), where `/tutors` page size was intentionally updated from `10` to `12` (keeping homepage `/` at `10`) so 1/2/3-column responsive grids fill even rows, and the `main` specification was updated accordingly. The discrepancy occurred only because the earlier local workspace predated that update.

**Fix revision / retest run-date / retest actual result / final status:** No code revert required (intentional finalized `main` contract). Historical R1 Fail is preserved in the execution register; `TC-UC12-09` R2 (16/12/2026, 12:52 UTC+7) reconciled against the finalized contract (`12` cards page 1, `8` distinct cards page 2, `?page=2`, `0` overlap) -> **Pass**. Status: **Closed (Not a Defect)**.

### 6.1 New bug record template

```text
Bug ID / linked failed case(s) / run ID:
Reported by / date and time:
Environment / FE and BE release state / viewport:
Preconditions / sanitized record IDs:
Steps to reproduce:
Expected result:
Actual result:
Severity / reproducibility:
Evidence:
Owner / status / deferral decision if applicable:
Fix / retest run-date / retest actual result / final status:
```

## 7. Coverage and Test Summary

**Tester:** Ức Nguyễn Anh Võ · **Date:** 17/12/2026 (UTC+7) · **Environment:** Live Staging (Finalized PA5 `main`, DB Migration `#27`)

Updated: **17 December 2026, 19:25 UTC+7**. Features planned for the primary suite: **five** (`UC-12`–`UC-16`). For the **50 selected core E3 cases**, the authoritative execution register is [tuition_e3_core50_execution.md](tuition_e3_core50_execution.md#7-current-execution-summary) (**`50 Executed`: `50 Pass`, `0 Fail`, `0 Blocked`** — `100%` of core `UC-12`–`UC-16` verified on live staging through Migration `#27`, including `17/12/2026` Migration `#26` Class Board pagination). The table below reconciles all **78** designed cases across core E3 (`50`), unselected supplementary E3 (`15`), Email (`5`), and X6 staging (`8`):

| Feature / use case | Planned cases | Executed | Pass | Fail | Blocked | Not run |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| UC-12 (10 core + 2 supp.) | 12 | 10 | 10 | 0 | 0 | 2 |
| UC-13 (10 core) | 10 | 10 | 10 | 0 | 0 | 0 |
| UC-14 (10 core + 6 supp.) | 16 | 10 | 10 | 0 | 0 | 6 |
| UC-15 (10 core + 5 supp.) | 15 | 10 | 10 | 0 | 0 | 5 |
| UC-16 (10 core + 2 supp.) | 12 | 10 | 10 | 0 | 0 | 2 |
| Email integration (awaiting Hiền) | 5 | 0 | 0 | 0 | 0 | 5 |
| X6 staging smoke | 8 | 8 | 8 | 0 | 0 | 0 |
| **Total (full 78-case library)** | **78** | **58** | **58** | **0** | **0** | **20** |

*Note:* The `58` executed counts (latest status) comprise `48` live staging browser core E3 cases (`100%` of manual core `UC-12`–`UC-16` on live staging / DB Migration `#27`, including 2-browser concurrent/polling verification `TC-UC16-06`..`10` and `17/12/2026` Migration `#26` Class Board pagination under `TC-UC15-01`), **`8` live X6 staging smoke cases (`X6-01`–`X6-08` — `100%` Pass**, including `X6-02` `#26` pagination, `X6-03` CLI CORS negative preflight rejection of `https://evil.example.com`, `X6-07` `1440×900`/`390×844`/`720×450` 200% zoom layout check, and `X6-08` `17/12/2026` read-only Assigned `/messages` + `/bookings/e8f48567-.../review` check on `REQ-9A805C`), and `2` refined automated contract cases (`TC-UC15-10`, `TC-UC16-05`). The `15` unselected supplementary functional cases and `5` Email cases remain `Not run`; **`0` cases remain `Blocked`**. Open blocking defects: `0`; verified closed live: `DEF-AV-01` (`AV-PA5-001`), `DEF-AV-03` (`AV-PA5-003`), `DEF-AV-04` (`AV-PA5-004`); closed non-defect baseline drift: `DEF-AV-06` (`AV-PA5-006`); open non-blocking/deferred Minor items: `DEF-AV-02` (`AV-PA5-002`, code fixed & unit-verified, no live paused fixture) and `DEF-AV-05` (`AV-PA5-005`, Deferred Minor — re-confirmed reproducible on staging). Do not count `Blocked` or `Not run` rows as Pass.

Update per-feature executed/pass/fail counts and list open/deferred defects after every run. Report email/staging dependencies explicitly. A complete final run may pass all tested cases while the Bug Report still records defects discovered and fixed earlier. Any accepted deferred issue remains disclosed; never change expected results solely to make a known defect pass.

## 8. Human Review and Finalization Checklist

- Review every case against the actual current implementation/specification; confirm fixture availability and understand what the case validates.
- Record the real human reviewer/editor in the top-of-file `Author | Reviewer | Editor` header (`Reviewer: Nguyễn Trần Trọng Nhân`) and complete independent peer review signoff (`PA5-12`).
- Execute cases and fill dates, actual results, Pass/Fail, evidence and linked bugs (`DEF-AV-*`); resolve/explicitly disclose Blocked and Not run items.
- Confirm X5 inbox acceptance with Hiền (`PA5-04`/`SCRUM-17`); deployment & migration parity through `#27` already confirmed with Hiển (`PA5-01`).
- Consolidate `DEF-AV-01`–`DEF-AV-06` into Trọng Nhân's team Bug Report (`PA5-10`) and confirm AI functional test coverage with respective owners.
- Reconcile coverage, execution summary and bug statuses; preserve earlier failures and retest history.
- Export the finalized English Markdown to PDF and visually verify it during final PA5 packaging (`PA5-03`). This document does not claim PDF export or instructor acceptance.
