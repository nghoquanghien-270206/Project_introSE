# Feature Specification: Managing, Fee Settlement & 30-Day Class Insurance

**Feature Directory**: `specs/004-bookings-insurance`<br>
**Feature Baseline**: `main` (`specs/004-bookings-insurance`)<br>
**Created**: 2026-11-29<br>
**Status**: Implemented locally; live provider and staging end-to-end verification pending<br>
**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền<br>
**Input**: TutorBridge PA4 Managing & Insurance requirements (`UC-17`, `UC-17a`, `UC-17b`, `UC-17c`, `UC-18`, `UC-19`, `UC-21`, `UC-22`, plus shared transaction lists/details, history, notifications, UI/UX, and motion design) grounded in `constitution.md`, the linked requirements and design documents, HTML prototypes, and the ordered migration chain in `src/supabase/migrations/README.md`.

---

## Reference Sources & Verification Summary

All listed reference artifacts were verified in the workspace prior to drafting this specification:
- **Governance & Requirements**: [constitution.md](../../.specify/memory/constitution.md), [vision_document.md](../../../docs/requirements/vision_document.md) (§5.1.3–5.1.7, §5.2.2), [use_case_model.md](../../../docs/analysis-and-design/use_case_model.md) (§3, §5.4).
- **Feature & Schema Specifications**: [insurance-specifications.md](../../../docs/analysis-and-design/insurance-specifications.md), [pa4_insurance_schema_proposal.md](../../../docs/analysis-and-design/pa4_insurance_schema_proposal.md), [x1_shared_database_schema.md](../../../docs/analysis-and-design/architecture/x1_shared_database_schema.md), [x2_rls_access_control_audit.md](../../../docs/analysis-and-design/architecture/x2_rls_access_control_audit.md), [tuition_request_search_specifications.md](../../../docs/analysis-and-design/tuition_request_search_specifications.md) (UC-16 handoff), [tutor-profile-academic-verification-and-schedule-specifications.md](../../../docs/analysis-and-design/tutor-profile-academic-verification-and-schedule-specifications.md) (UC-11 handoff).
- **UI/UX & Prototypes**: [shared-ui-ux-guidelines.md](../../../docs/analysis-and-design/shared-ui-ux-guidelines.md), [shared-ui/README.md](../../../docs/analysis-and-design/shared-ui/README.md), [prototype-shared-ui-ux.html](../../../docs/analysis-and-design/prototype-shared-ui-ux.html) (with `shared-ui/shared.css` and `shared-ui/shared.js`), [prototype-schedule-report.html](../../../docs/analysis-and-design/prototype-schedule-report.html), [prototype-insurance.html](../../../docs/analysis-and-design/prototype-insurance.html).
- **Implementation baseline**: Read the current ordered migration list in `src/supabase/migrations/README.md`; the Insurance extension `20261129110000_extend_insurance_for_prestart_and_rpcs.sql` is Migration 10. Managing & Insurance routes, services, and tests now exist in `src/frontend/` and `src/backend/`; the local/mock verification history and remaining staging limits are recorded in [quickstart.md](quickstart.md). This does not assert that every hosted workflow has been verified.

---

## Clarifications

### Session 2026-11-29

- Q: When `initial_payment_open_due_at` (`selected_at + 24 hours`) expires with no remaining active 15-minute QR session and no pending/unreconciled on-time transfer, how should the system handle the expired selection and the Learner's request? (FR-013) → A: Automatically cancel the expired selection and notify both the Learner and Tutor, preserve remaining `Pending` reserve applications, and pause recruitment without auto-reopening until the Learner explicitly confirms reopening (`UC-16`).
- Q: Must a Tutor have a verified payout account (`tutor_payout_accounts.verification_status = 'verified'`) before selecting the Postpaid plan and opening the 100,000 VND deposit QR? (FR-018) → A: Yes; at least one verified `tutor_payout_accounts` record is required before selecting Postpaid and opening the deposit QR (if missing/unverified, block Postpaid selection with a direct link to verify the payout account while keeping Prepaid available).
- Q: How is `official_start_date` determined for Prepaid engagements and for cancellations prior to the first lesson (`19-A1`) under 30-day insurance? (FR-019) → A: (1) For Prepaid engagements, the Tutor declares the actual first delivered lesson date when submitting an insurance claim (the source schedule may suggest an expected date as a non-authoritative hint only) and Admin verifies it before approval; (2) for Postpaid engagements, the reported `first_trial_start_at` serves as reference only and must be verified as actually delivered (using the actual rescheduled date if changed); (3) for pre-start cancellations (`sessions_taught = 0`), no actual `official_start_date` exists — preserve the Tutor's right to submit a 100% paid-fee refund request under `19-A1` for Admin arbitration without fabricating an expected date or `assigned_at` into `official_start_date` to satisfy `NOT NULL`, and record the schema gap for resolution in `/speckit-plan`.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Brokerage Fee Plans, SePay Payment & Contact Release (Priority: P1)

*(Covers UC-18 / FEE-01, Transaction List/Detail views, and UC-16 handoff)*

After an Administrator selects one candidate Tutor in UC-16, the selected Tutor opens the class fee/transaction view to inspect the 4-week monthly tuition basis, applicable fee plan(s), and exact deadlines. During the launch promotion (`01/12/2026 00:00` inclusive to `01/02/2027 00:00` exclusive, `Asia/Ho_Chi_Minh`), the Tutor chooses either **Prepaid 30%** or **Postpaid 35%** (requiring a separate **100,000 VND** deposit first). From `01/02/2027 00:00` onward, new commitments offer **Prepaid 35%** only, while matches with a verified deposit received during the launch window keep their Postpaid 35% terms even if the trial or continuation occurs later.

Each payment QR session reconciled through SePay has a fixed **15-minute** window from QR creation (`qr_created_at`). Inbound bank settlement is verified automatically via payment webhook and reconciliation, distinguishing bank completion time (`bank_completed_at`) from application verification time (`payment_reconciled_at`). Learner contact details (`contact_phone` and `full_address`) remain strictly hidden until the applicable prepaid fee or postpaid deposit is verified as full, eligible, and timely. Selection alone never marks a class `Assigned`; only verified full brokerage fee payment marks the match `Assigned`, closes remaining `Pending` reserve applications, and dispatches assignment notices.

**Why this priority**: Core financial and privacy gate of TutorBridge; protects Learner PII from unvetted disclosure while enforcing deterministic fee policies, launch-window snapshots, and duplicate-safe payment reconciliation.

**Preconditions**:
- The Tutor is authenticated, verified (`is_tutor = true`, `verification_status = 'verified'`), and operating in `Tutor Mode` (`active_role = 'tutor'`).
- An Administrator selected this Tutor's application in UC-16 (`selected_at` recorded; reserve applications remain `Pending`).
- The tuition request records the agreed tuition per session (`session`), `sessions_per_week`, and one uniform `session_duration_minutes`. Fixed schedule slots with unequal durations are rejected under the PA4 rule.
- For Postpaid selection, the Tutor MUST already have at least one verified `tutor_payout_accounts` record (`verification_status = 'verified'`) as enforced in `FR-018`.

**Main Flow (Prepaid & Postpaid Initial Payment + Post-Trial Continuation)**:
1. The Tutor opens **Giao dịch** (or follows the selection email link) and inspects the engagement's 4-week monthly tuition calculation, unit/frequency/duration breakdown, policy snapshot, eligible plans, and `initial_payment_open_due_at` (`selected_at + 24 hours`).
2. **Prepaid branch**: The Tutor selects Prepaid (`30%` during launch, `35%` from `01/02/2027 00:00`) and generates the fee payment QR through SePay within `initial_payment_open_due_at`, starting a 15-minute session (`payment_due_at = qr_created_at + 15 minutes`). Upon verified, timely, full bank receipt, the system records one immutable matched ledger entry, marks the engagement `assigned`, releases Learner contact details, closes reserve `Pending` applications (`closed_unselected`), and triggers receipts/assignment notifications.
3. **Postpaid branch (launch period)**: The Tutor selects **Trả sau 35% · Cọc 100.000 ₫**, reviews their registered payout account, and generates the separate `100,000 VND` deposit payment QR through SePay within `initial_payment_open_due_at`. Upon verified, timely, full deposit receipt within the launch window, the system locks the Postpaid 35% policy snapshot, transitions the engagement to `trial_pending`, and releases Learner contact details while keeping reserve applicants `Pending`.
4. **Postpaid post-trial continuation (`UC-17b` handoff)**: Within `continuation_due_at` (`first_trial_end_at + 24 hours`), the Tutor confirms continuation in a modal warning that the `100,000 VND` deposit is **not** subtracted from the `35%` fee and generates the full `35%` fee payment QR through SePay (granting a full 15 minutes from QR creation).
5. Upon verified, timely, full `35%` fee receipt, the system marks the engagement `assigned`, closes and notifies reserve applicants, issues the fee receipt, and creates a separate deposit-return obligation (`return_due_at = payment_reconciled_at + 24 hours`) for manual Admin payout processing.

**Alternative Flows**:
- **Delayed reconciliation after on-time bank transfer (`18-B7`)**: If `bank_completed_at` falls within `[qr_created_at, payment_due_at]` even though `payment_reconciled_at` arrives after `payment_due_at`, treat the payment as on-time without extending the 15-minute QR window.
- **Unpaid, underpaid, overpaid, or wrong-reference transfer (`18-A2`, `18-A10`)**: Keep Learner contacts locked and reserve applicants `Pending`; record the ledger entry as `exception` with `underpaid` / `overpaid` / `wrong_reference` and route to Admin review (`UC-22`). Excess funds are never silently applied as a second fee.
- **QR creation failure, QR expiry, or uncertain status (`18-A3`, `18-A5`)**: Check the existing session/attempt before retrying; revisiting or refreshing an active QR never extends `payment_due_at`. When bank confirmation is pending/uncertain, show `Chưa xác định kết quả thanh toán` / `Chờ xác nhận thanh toán` and reconcile before classifying default or allowing a new attempt.
- **Expired initial QR-opening window (`initial_payment_open_due_at`)**: Never cancel a selection solely because `selected_at + 24 hours` has passed while a valid 15-minute QR session is still open or an on-time transfer is awaiting reconciliation. Once `initial_payment_open_due_at` has elapsed with no active QR session and no pending/matched transfer, automatically cancel the expired selection, notify both the Tutor and Learner, preserve remaining `Pending` reserve applications, and pause recruitment until the Learner explicitly confirms reopening (`UC-16`).
- **Actual late fee transfer (`18-A6`)**: When `bank_completed_at > payment_due_at`, mark the ledger `exception` (`late`) and keep the transaction in `Thanh toán trễ · Chờ Admin xử lý`; do not auto-assign, auto-reinstate, or auto-return the deposit.
- **Tutor cancels after trial (`18-A7` / `UC-17c`) or misses 24h post-trial confirmation (`18-A4`)**: `UC-17c` requires a mandatory reason and creates a `refusal` support ticket; missing `continuation_due_at` without an active dispute/cancellation expires the continuation window and records deposit forfeiture and Tutor match cancellation, preserving reserve applicants for Learner-authorized reopening via `UC-16`.
- **Quote changed before payment (`18-A12`)**: Withhold QR creation and ask the Tutor to review and refresh the updated quote before selecting a plan.
- **Duplicate callbacks or notification failure (`18-A10d`, `18-A13`)**: Deduplicate webhooks via unique `provider_transaction_id`; retry failed email notifications independently without re-running assignment, fee settlement, or refund creation.

**Postconditions**:
- *Success*: Immutable `payment_ledger` entry recorded, exact policy/tuition snapshot preserved, contacts released only when eligible, and at most one recognized brokerage-fee settlement and one deposit-return obligation per match.
- *Failure*: No unauthorized contact release, no duplicate financial ledger entry, and no premature `Assigned` status or false success banner.

**Independent Test**: Can be tested independently by taking a selected application through Prepaid (30% pilot & 35% post-pilot) and Postpaid (100k deposit -> trial report -> 35% full fee) payment sessions, verifying contact locking before reconciliation, 15-minute expiry boundaries, delayed-reconciliation timeliness, exception handling, and idempotent webhook replay.

**Acceptance Scenarios**:
1. **Given** a Tutor selected on `02/12/2026` for a class priced at `400,000 VND/session × 2 sessions/week`, with one uniform agreed session duration, **When** they open fee plans, **Then** the system displays a four-week tuition estimate of `3,200,000 ₫`, Prepaid `30%` (`960,000 ₫`), Postpaid `35%` (`1,120,000 ₫`) with separate `100,000 ₫` deposit, and keeps Learner phone/address locked.
2. **Given** a Tutor opens a deposit or fee QR at `23:59` of their 24-hour opening window (`18:59` when deadline is `19:00`), **When** the QR is created, **Then** the session receives a full 15 minutes (`payment_due_at = qr_created_at + 15m`), and reopening the screen does not reset the timer.
3. **Given** a QR session from `10:00` to `10:15` where the bank records full transfer completion at `10:14` and the webhook reconciles at `10:16`, **When** reconciliation completes, **Then** the payment is accepted as on-time, `bank_completed_at` and `payment_reconciled_at` are both shown distinctly in transaction details, and the match progresses normally.
4. **Given** a verified `100,000 VND` Postpaid deposit received on `31/01/2027` (`UTC+7`) for a trial ending on `03/02/2027`, **When** the Tutor opens continuation after `01/02/2027`, **Then** the engagement preserves its grandfathered Postpaid `35%` plan.
5. **Given** a Learner or a Tutor in `Learner Mode` attempts to view brokerage fee obligations, payment QR sessions, or deposit payouts, **When** the request is evaluated, **Then** access is denied and no Tutor-side financial records are exposed.
6. **Given** `initial_payment_open_due_at` (`selected_at + 24 hours`) has elapsed with no active 15-minute QR session and no pending or matched transfer, **When** expiry processing runs, **Then** the system cancels the expired selection, notifies both the Tutor and Learner, keeps reserve applications `Pending`, and does not reopen the request to `available` until the Learner explicitly confirms reopening.
7. **Given** a selected Tutor during the launch window has no `verified` `tutor_payout_accounts` record (missing, `pending`, or `rejected`), **When** viewing **Phương án phí nhận lớp**, **Then** the Postpaid `35% · Cọc 100.000 ₫` selection and deposit QR generation are disabled with clear Vietnamese guidance linking to payout-account verification, while the Prepaid option remains selectable.

---

### User Story 2 - Tutor Teaching Schedule & Postpaid First-Trial Reporting (Priority: P1)

*(Covers UC-17a / CONF-02 and UC-11 / UC-16 integration)*

After verified payment releases Learner contact details, Tutor and Learner agree directly on their schedule without an in-app trial booking wizard or Learner confirmation click. When required by the plan and schedule mode, the Tutor opens **Thông báo lịch học** for that authorized class to submit the agreed weekly weekdays and start/end times for each flexible-class session; Postpaid classes additionally report the separate first-trial date and start/end clock times.

**Why this priority**: Provides the authoritative `first_trial_end_at` anchor required for Postpaid's 24-hour continuation window (`UC-18`/`UC-17b`) and feeds confirmed schedules into the Tutor Calendar (`UC-11`). Flexible schedules include recurring weekdays and start/end times; Prepaid Fixed needs no repeat report.

**Preconditions**:
- The Tutor is signed in, verified, in `Tutor Mode`, and owns the non-cancelled engagement.
- Required initial payment (`prepaid_fee` or `postpaid_deposit`) is verified and Learner contact details are released (`contact_released_at` set).
- Opening the page does not reset or start any deadline.

**Main Flow**:
1. From the class/application entry (**Thông báo lịch học**), the system loads class context (class ID/title, Learner display name, committed payment plan, schedule mode, verified payment timestamp, and reporting deadline in `UTC+7`).
2. **Case handling**:
   - *Prepaid + Fixed*: Display the posted weekly weekdays read-only and deadline as **Không áp dụng**; no report submission is required.
   - *Prepaid + Flexible*: Render **Lịch học hàng tuần** with exactly `sessions_per_week` weekday selectors (`Buổi thứ 1` … `Buổi thứ N`) and a start/end time for each; weekdays come from the Learner's published `availability_slots`. Deadline is `fee_paid_at + 24 hours`.
   - *Postpaid + Fixed*: Display the posted weekly weekdays read-only and require `2. Buổi dạy đầu tiên` (calendar date, start time, end time). Deadline is `deposit_paid_at + 24 hours`.
   - *Postpaid + Flexible*: Require **Lịch học hàng tuần** (selected weekly slots with uniform `session_duration_minutes`, enforcing distinct weekdays whenever `available_weekdays.length >= sessions_per_week` and permitting multiple non-overlapping slots on the same weekday only when `available_weekdays.length < sessions_per_week` within published availability windows) and **2. Buổi dạy đầu tiên** (separate date, start time, end time). Deadline is `deposit_paid_at + 24 hours`.
3. For flexible weekday pickers, when `available_weekdays.length >= sessions_per_week`, already-selected weekdays in other sessions are marked **Đã chọn** and disabled (blocking duplicate weekdays both in the UI and with `422` on the backend); only when `available_weekdays.length < sessions_per_week` (valid under `UC-14b` capacity) are multiple non-overlapping slots on the same weekday permitted within posted Learner availability windows, while overlapping or identical time slots remain blocked.
4. Require each flexible weekly session to have start/end times with the agreed `session_duration_minutes`. For Postpaid first-trial validation, record the actual first-lesson date independently of the weekly schedule, require end after start and the same agreed duration. Time selectors use 15-minute increments.
5. The Tutor selects **Kiểm tra thông tin** to review a plain-language summary (with **Chỉnh sửa** returning to the populated form without losing inputs), then selects **Gửi thông báo lịch học**.
6. Upon server persistence, the system records the `schedule_reports` row (`status = 'submitted'`), notifies the Learner (without requiring an in-app confirmation click), exposes the recorded schedule to `UC-11` (`tutor_schedule_overview`), and displays the confirmed summary.

**Alternative Flows**:
- **Missing or duplicate weekdays (`17a-A1`)**: When `available_weekdays.length >= sessions_per_week`, mark already-chosen weekdays as **Đã chọn** and disable them, highlight missing/duplicate selector(s), preserve other choices, and block progression to review (rejecting duplicate weekdays with `422`). Only when `available_weekdays.length < sessions_per_week` may multiple non-overlapping slots reuse a weekday within published availability windows.
- **Invalid first-trial date/time (`17a-A2`)**: Identify the specific field (`end <= start`, missing date/time, or duration mismatch) inline and retain valid inputs.
- **Missing prerequisite, unverified payment, or expired reporting window (`17a-A4`)**: Do not invent a deadline or allow an unauthorized report; explain the missing prerequisite or route to payment/support.
- **Save failure or duplicate submit (`17a-A5`)**: Prevent double submission while saving, preserve all inputs on failure, and never notify the Learner if saving fails.
- **Change after submission (`17a-A6`)**: Disallow unilateral Tutor edits/cancellations once submitted; direct schedule-correction requests to Admin support while retaining report history.

**Postconditions**:
- *Success*: Exactly one active `submitted` schedule report is stored (superseding prior drafts/reports only if authorized), `UC-11` displays the updated schedule, and for Postpaid, `first_trial_end_at` anchors `continuation_due_at = first_trial_end_at + 24 hours`.
- *Failure*: No partial report or Learner notification is created; prior confirmed schedule data in `UC-11` remains intact.

**Independent Test**: Can be tested independently across all 4 matrix combinations (`Prepaid Fixed`, `Prepaid Flexible`, `Postpaid Fixed`, `Postpaid Flexible`) and varying `sessions_per_week` (`2`, `3`), checking duplicate-weekday disabling, keyboard listbox navigation, first-trial duration validation, and `UC-11` view reflection.

**Acceptance Scenarios**:
1. **Given** a `Prepaid + Fixed` engagement with verified fee payment, **When** the Tutor opens **Thông báo lịch học**, **Then** the posted weekly weekdays are displayed read-only with deadline `Không áp dụng` and no submit form is required.
2. **Given** a `Postpaid + Flexible` engagement with `3 sessions/week` and Learner availability on Tuesday and Saturday (where Saturday has two non-overlapping lesson slots), **When** the Tutor opens **Buổi thứ 1** through **Buổi thứ 3**, **Then** the Tutor can select non-overlapping weekly weekday and start/end time slots within published availability windows (rejecting overlaps or duplicate identical time slots).
3. **Given** a Postpaid engagement with `session_duration_minutes = 90` and weekly days Tuesday/Saturday, **When** the Tutor reports the first lesson on Sunday for 90 minutes, **Then** submission succeeds. A 60-minute interval or end at/before start remains invalid and preserves valid input.
4. **Given** a valid schedule report submission succeeds, **When** the Learner or `UC-11` views the schedule, **Then** the Learner receives an email notification without needing an in-app confirmation action, and `UC-11` displays the reported schedule.

---

### User Story 3 - 30-Day Class Insurance Eligibility & Refund Estimation (Priority: P2)

*(Covers UC-19 / FEE-02)*

When an assigned class stops early due to Learner-side reasons, a verified Tutor opens **Bảo hiểm lớp học** from the transaction detail to check whether the engagement is within the 30-day coverage window, see an exact-math rounded refund estimate (`Chưa được duyệt`), and launch a prelinked `Hoàn phí bảo hiểm` support ticket (`UC-21`).

**Why this priority**: Fulfills TutorBridge's core trust promise (Constitution Principle IV) by replacing opaque agency retention with transparent, formulaic pro-rata refunds while preventing duplicate claims or misuse of uncollected/deposit funds.

**Preconditions**:
- The Tutor is authenticated in `Tutor Mode` and owns the engagement.
- An identifiable settled brokerage fee exists in `payment_ledger` (`matched` `prepaid_fee` or `postpaid_fee`). A `100,000 VND` deposit alone or an unresolved late/mismatched transfer does not qualify as a settled brokerage fee.

**Main Flow**:
1. From transaction detail, the Tutor opens **Bảo hiểm lớp học**. The system displays the settled fee amount, snapshotted commission rate (`30%` or `35%`), separate deposit status, and start-date context:
   - *Postpaid*: Displays the reported `first_trial_start_at` date as reference only (subject to verification that the first lesson actually took place, or the actual rescheduled date if changed).
   - *Prepaid*: Displays any source-schedule expected date solely as a non-authoritative hint; the Tutor declares whether the class started and, if started, the actual date the first lesson was taught.
   - Where an `official_start_date` has been declared or verified, displays the inclusive coverage end (`official_start_date + 30 calendar days` at `23:59`, `UTC+7`).
2. The Tutor selects either that the class stopped before any lesson (`sessions_taught = 0`, pre-start branch `19-A1`) or enters/confirms the actual first-lesson date (when Prepaid or rescheduled), actual class stop date (`DD/MM/YYYY`), reason, and non-negative integer count of actual official lessons taught (`sessions_taught`).
3. When lessons have been taught (`sessions_taught >= 1`), the system validates that both the stop date and current submission timestamp (`UTC+7`) fall on or before the coverage deadline (before `00:00` on `official_start_date + 31 calendar days`), and computes the preliminary estimate:
   - Intermediate calculation: `raw_refund = fee_paid_vnd - (commission_rate * tuition_per_session_vnd * sessions_taught)` using exact decimal arithmetic and the agreed tuition per session. New PA4 requests have one uniform session duration; unequal fixed slots are rejected.
   - Final rounding & clamping: Round `raw_refund` to the nearest `1,000 VND` (remainder `>= 500` rounds up, `< 500` rounds down), bounded within `[0, fee_paid_vnd]`. (E.g., `700,000 - (0.35 * 250,000 * 1) = 612,500` → **`613,000 ₫`**).
4. The system labels the figure **Ước tính hoàn phí · Chưa được duyệt** alongside the formula and verified payout account summary. Selecting **Gửi yêu cầu hoàn phí** transitions into the prelinked `UC-21` ticket flow with category `insurance`.

**Alternative Flows**:
- **Pre-start cancellation (`19-A1`)**: If the assignment was confirmed and fee settled, and the class was cancelled before any official lesson took place (`sessions_taught = 0`), no actual `official_start_date` exists. Preserve the Tutor's right to request a `100%` refund of the settled brokerage fee (`fee_paid_vnd`) for Admin arbitration (`UC-22`) without substituting an expected schedule date or `assigned_at` as `official_start_date`.
- **Stop date or submission outside coverage (`19-A2`)**: Explain why coverage has expired (stopping inside coverage does not extend submission past day 30; timely submitted claims can still be reviewed/paid after expiry), disable insurance claim submission, and offer general support (`UC-21`).
- **Missing settled fee or unverified start date (`19-A3`)**: Explain that deposits are not brokerage fees (or show what is missing) and direct to deposit/payment support (`UC-21`) without fabricating an estimate.
- **Existing insurance claim (`19-A4`)**: Open the existing `insurance_claims` / `support_tickets` record rather than allowing a duplicate claim.
- **Postpaid first paid lesson delivered (`19-A5`)**: Verify whether the reported first lesson actually took place (and use the actual delivered date if rescheduled); count the delivered first lesson toward `sessions_taught` (never treat a taught paid first lesson as zero merely because it was called a trial).
- **Coexisting deposit & insurance (`19-A6`)**: Keep deposit return and brokerage-fee insurance strictly separate; an already-returned `100,000 VND` deposit is never added to an insurance refund.

**Postconditions**:
- *Success*: Tutor views an accurate preliminary estimate or navigates directly into one prelinked `insurance` ticket submission; no money moves in UC-19.
- *Failure*: Invalid dates/counts show inline errors without clearing valid input; out-of-window or unpaid matches cannot submit an insurance refund claim.

**Independent Test**: Can be tested independently by evaluating Prepaid actual start-date declaration (`19-B1`), Postpaid reference vs. rescheduled actual start date (`19-A5`), pre-start `100%` refund request with `sessions_taught = 0` and no fabricated `official_start_date` (`19-A1`), coverage boundary dates (`day 30 at 21:00` vs `day 31 at 00:00` UTC+7), half-up `1,000 VND` rounding (`612,500 -> 613,000`), zero-refund clamp, and duplicate-claim redirection.

**Acceptance Scenarios**:
1. **Given** an engagement with verified `official_start_date = 16/11/2026` (`UTC+7`), **When** the Tutor submits an insurance claim for a class that stopped on `16/12/2026 21:00`, **Then** it is accepted within coverage (`coverage_end_at = 16/12/2026 23:59 UTC+7`), whereas `17/12/2026 00:00` is rejected as out of coverage.
2. **Given** a settled Postpaid `35%` fee of `700,000 ₫` (`250,000 ₫/session × 2 × 4`) and `1` taught lesson (the delivered first lesson), **When** the estimate is computed, **Then** the system displays **`613,000 ₫`** (`612,500` rounded up at `500` to `1,000 VND`) labeled `Ước tính hoàn phí · Chưa được duyệt`.
3. **Given** an engagement that already has an active or completed `insurance_claims` record, **When** the Tutor opens **Bảo hiểm lớp học**, **Then** the system links directly to the existing ticket instead of rendering a new claim form.
4. **Given** a Prepaid engagement with settled fee where the source schedule suggests `05/12/2026` as expected start, **When** the Tutor opens **Bảo hiểm lớp học**, **Then** the system does not treat `05/12/2026` or `assigned_at` as a verified start date automatically; the Tutor either declares the actual first delivered lesson date (to be verified by Admin) or submits a pre-start cancellation (`sessions_taught = 0`, `100%` fee refund request) with `official_start_date` remaining unset.
5. **Given** a Postpaid engagement where `first_trial_start_at` was reported for `05/12/2026` but the first lesson was rescheduled and actually delivered on `07/12/2026` (or cancelled without delivery), **When** Admin arbitrates the claim, **Then** Admin verifies whether the lesson actually took place and anchors the 30-day window on `07/12/2026` (or treats `sessions_taught = 0` with no start date if never delivered).

---

### User Story 4 - Typed Dispute/Support Tickets & Evidence Supplementation (Priority: P2)

*(Covers UC-21 / DISP-01 and UC-17c)*

A Learner or verified Tutor participating in an engagement submits a typed support or refund ticket (`insurance`, `deposit`, `trial_dispute`, `payment`, or `general`) with factual details and optional private file attachments (`PDF`, `PNG`, `JPG/JPEG` up to `10 MB` each), reviews everything before submitting, tracks status (`Chờ thẩm định`, `Cần bổ sung`, `Đã duyệt · Chờ chuyển tiền`, `Đã hoàn tiền`, `Bị từ chối`, etc.), and supplements the same ticket when Admin requests clarification.

**Why this priority**: Central intake and evidence-vault boundary for all exceptions, cancellations (`UC-17c`), parent-fault deposit claims, late-payment reviews, and insurance claims (`UC-19`), ensuring idempotency, private evidence protection, and zero duplicate claims.

**Preconditions**:
- Actor is authenticated and is either `learner_id` or `tutor_id` of the linked `class_engagements` row.
- For `insurance` tickets opened via `UC-19`, the engagement has a settled fee and no existing insurance claim.

**Main Flow**:
1. Participant opens **Gửi yêu cầu hỗ trợ** (from transaction detail, `UC-19`, or `UC-17c` non-continuation cancellation) with the affected engagement/transaction linked at the top.
2. Participant selects/confirms the typed category (`Hoàn phí bảo hiểm`, `Hoàn cọc do phía người học`, `Không tiếp tục dạy`, `Hỗ trợ giao dịch`), enters mandatory reason/facts (plus stop date and `sessions_taught` for `insurance`), and optionally attaches private files (`PDF`, `PNG`, `JPG/JPEG`, `<= 10 MB`).
   - *Evidence rule*: Photos are **optional** for `general`, `insurance`, and `refusal`/`trial_dispute`. For `deposit` (parent-fault deposit return), either supporting evidence OR an Admin-verified parent-contact record is required before approval; a submitter without evidence may still submit to request clarification (`Cần bổ sung`), clearly informed that it is not yet evidence-complete.
3. Participant advances to **Kiểm tra yêu cầu** (step 2), reviews all entered values, stop/count metrics (if insurance), payout account, and attachment previews, then clicks **Gửi yêu cầu**.
4. System validates ownership, ticket/claim uniqueness, and private storage path namespace (`{auth.uid()}/...`), saves the ticket (`status = 'open'`) and linked `insurance_claims` row (if `insurance`, enforcing `UNIQUE(ticket_id)` and same `engagement_id`), and shows the saved ticket reference, status (`Chờ thẩm định`), and next actor (`Admin xem xét`).

**Alternative Flows**:
- **Invalid/oversized/unreadable attachment (`21-A1b/c`)**: Show inline error for wrong MIME type, `0 B` / unreadable header, or `> 10 MB`, and retain previously valid attachments when replacement fails or file dialog is cancelled.
- **Missing required fields (`21-A2`)**: Focus a linked error summary at the top of the form, display field-level inline errors, and preserve all valid input and files.
- **Uncertain save outcome (`21-A3`)**: Retain the operation reference and form draft, block duplicate submission, and provide **Kiểm tra trạng thái**; if lookup finds the saved ticket, open it instead of creating a second ticket; if confirmed absent, allow explicit retry with the same reference; if still inconclusive, keep retry disabled.
- **Admin requests clarification (`21-A4`)**: When ticket status is `awaiting_evidence` (**Cần bổ sung**), the participant opens the **same** ticket, supplements text/attachments (evidence insert allowed only when ticket status is `open`, `under_review`, or `awaiting_evidence`), and returns it to review without creating a second claim.
- **Session expired or unauthorized access (`21-A5`)**: Withhold private records/previews, prompt sign-in or show access denied (`Bạn không có quyền truy cập trang này`), and clear in-memory drafts/preview URLs upon sign-out or account switch.

**Postconditions**:
- *Success*: Exactly one typed ticket (and at most one linked `insurance_claims` row per insurance ticket/engagement) exists in `support_tickets`, with private evidence stored in `insurance-evidence`.
- *Failure*: No partial ticket or orphan claim is created; valid user draft and files remain intact during the active session.

**Independent Test**: Can be tested independently by submitting text-only `insurance` and `general` tickets, testing `deposit` evidence warnings and `awaiting_evidence` supplementation on the same ticket, validating attachment replacement recovery, and verifying lost-response reconciliation without duplicate ticket creation.

**Acceptance Scenarios**:
1. **Given** a Tutor submitting an ordinary `insurance` claim with valid reason, stop date, and `sessions_taught`, **When** no photo is attached, **Then** submission succeeds without blocking on a mandatory photo upload.
2. **Given** a Tutor attaches a valid `xac-nhan.png` (`< 10 MB`), then selects a `12 MB` or invalid `.txt` file, **When** validation rejects the new file, **Then** an inline file error is shown and `xac-nhan.png` remains attached.
3. **Given** a submission request loses network response after clicking **Gửi yêu cầu**, **When** the user runs **Kiểm tra trạng thái** and the server confirms the ticket was saved, **Then** the UI opens the original saved ticket instead of creating a duplicate.
4. **Given** a ticket is in `resolved` or `closed` state, **When** a participant attempts to upload additional evidence, **Then** evidence insertion is rejected.

---

### User Story 5 - Admin Dispute Arbitration, Exception Handling & Manual Payout Recording (Priority: P2)

*(Covers UC-22 / DISP-02 and Admin Queue/Detail views)*

An authorized System Administrator opens **Tranh chấp và hoàn phí** to filter pending tickets and payment/deposit exceptions, inspect authoritative timelines (`selected_at`, deadlines, `bank_completed_at`, `payment_reconciled_at`, snapshots, evidence, and Learner contact verification notes), record an immutable arbitration decision (`approve_insurance_refund`, `approve_deposit_refund`, `reject`, or `no_payout`), handle exceptional outcomes (late transfers, deposit-forfeiture reversals, Learner-authorized recruitment reopening), and **manually** record outward bank transfer execution and private proof before marking any refund or deposit return completed.

**Why this priority**: Enforces human-verified financial governance (Constitution Principle II & IV) while preventing premature "refunded" statuses, double payouts, or unauthorized recruitment reopening.

**Preconditions**:
- Actor is authenticated as an Administrator (`is_admin = true`) via standard User-JWT (no `service_role` bypass required for User-JWT Admin arbitration/payouts).
- Target ticket, deposit refund, or payment exception exists and is eligible for review.

**Main Flow**:
1. Admin opens **Tranh chấp và hoàn phí**, filters by type/status/search, and selects a case to inspect financial baselines, snapshots, deadlines, `bank_completed_at` vs. `payment_reconciled_at`, existing payouts, private evidence previews (short-lived signed URLs), and verified Tutor payout account (`tutor_payout_accounts`).
   - In the dispute queue and transaction ledger, a search starts 300 ms after typing stops. Enter applies the pending keyword immediately, once. Clearing the keyword or resetting filters takes effect immediately. Only the latest query may determine rows, count, loading or error feedback.
   - **Payout account verification:** If a review times out after 30 seconds, loses its response or returns a different account or decision, keep both actions locked for that account. **Kiểm tra trạng thái** reloads the current filter without submitting another decision. A pending or missing row does not prove success. Use **Tất cả** to inspect the recorded result. Clear the uncertainty when the server reports verified or rejected. Other accounts remain reviewable.
2. Admin contacts the Learner/parent off-platform if needed, logs the contact attempt/verification note (`Admin parent-contact record`), and verifies whether the first lesson actually took place, the actual start date (confirming or overriding the Tutor's declared Prepaid date or checking whether a Postpaid reported `first_trial_start_at` actually occurred or was rescheduled), actual `sessions_taught`, and root cause.
3. **Decision branching**:
   - *Request clarification (`22-A1`)*: Set ticket status to `awaiting_evidence` (**Cần bổ sung**) with participant-facing reason (keep internal verification notes private). Do not reject an ordinary insurance claim solely for lacking an optional photo.
   - *Reject or zero-refund resolution (`22-A2`)*: Record `arbitration_decisions` (`reject` or `no_payout`) with participant-facing reason, updating ticket/claim status (`Bị từ chối` for `reject`; `Đã xử lý · Không phát sinh hoàn tiền` when verified calculation equals `0 ₫`).
   - *Approve positive refund/deposit return*: Compute/verify exact `bigint` VND rounded to `1,000 VND`, review the summary modal, and record an immutable `arbitration_decisions` row (`approve_insurance_refund` or `approve_deposit_refund`) plus an authorized `payouts` obligation (`status = 'approved'`, shown as **Đã duyệt · Chờ chuyển tiền**).
   - *Late transfer review (`18-A6` / `22-A5c,d`)*: Either approve refunding the unapplied late money (without restoring the match) OR record an explicit reinstatement exception only if the Learner consents, the match is still eligible, and no replacement Tutor is assigned—preserving original late timestamps in the audit trail.
   - *Deposit-forfeiture reversal (`22-R2`)*: If Learner causation is verified after an earlier automatic forfeiture, record an explicit reversal and authorize at most **one** `100,000 VND` deposit return (blocked if a deposit return already succeeded via `deposit_refunds` or `payouts`).
   - *Severe Tutor violation referral (`22-A8`)*: Optionally submit an Admin-only suspension referral (`source_ticket_id`, `tutor_account_id`, `reason_summary`) to sibling `UC-09.2` (**Hồ sơ đề xuất tạm ngưng**) via `POST /api/tutors/admin/suspension-referrals` without auto-suspending the Tutor; reloading the `UC-22` ticket detail displays the recorded referral status (`pending` / `suspended` / `dismissed`) and a direct Admin link to `/admin?view=verification&referralId=<id>`.
4. **Manual Payout / Deposit Return Execution**:
   - Admin transfers the approved amount externally to the Tutor's verified `tutor_payout_accounts` destination.
   - While awaiting transfer or checking an in-flight manual transfer, the record stays **Đã duyệt · Chờ chuyển tiền** / **Đang xử lý** (`approved` / `processing`).
   - Admin marks the payout or `deposit_refunds` record `completed` **only** after providing: non-empty unique `transfer_reference`, private `proof_storage_path` uploaded to `insurance-evidence`, Admin `processed_by`, and `completed_at`. Completed records become immutable and display **Đã hoàn tiền** or **Đã hoàn cọc**.
5. **Conditional recruitment reopening (`22-A5`)**: Only if the prior match is validly terminated and the Learner explicitly consents to reopen recruitment does Admin trigger handoff to `UC-16` (`reopen_tuition_recruitment`), preserving `Pending` reserve applicants.

**Alternative Flows**:
- **Concurrent Admin conflict (`22-A3`)**: If another Admin saves a decision first, reject duplicate decision/payout creation, retain safe unsent internal notes, reload the latest decision/history, and disable the completed decision form.
- **Transfer failure or uncertain status (`22-A4`, `18-A11`)**: Mark payout `failed` or keep `processing`/uncertain while retaining the original `transfer_reference` and original `return_due_at` deadline; never shift deadlines forward or spawn a duplicate payout.
- **Queue load failure or permission loss (`22-A7`)**: Offer retry on load failure; immediately hide private queue/detail content and evidence if Admin session/permission is lost.
- **Notification failure (`22-A6`)**: Keep saved decision and payout status intact; allow separate email retry without repeating any payout.

**Postconditions**:
- *Success*: Immutable arbitration decision and audit trail stored; payout marked `completed` only with verified transfer reference and private proof; at most one completed refund per obligation/ticket/engagement kind.
- *Failure*: No duplicate payout or decision; completed payouts/decisions remain immutable; failed transfers remain uncompleted.

**Independent Test**: Can be tested independently by acting as User-JWT Admin through queue filtering, clarification request, `0 ₫` resolution, approval (`approved` state without `completed`), manual proof upload + `transfer_reference` completion, concurrent-Admin conflict rejection, and `deposit_refunds` vs `payouts` double-refund prevention.

**Acceptance Scenarios**:
1. **Given** an Admin approves a `613,000 ₫` insurance refund, **When** the decision is saved, **Then** a payout record is created in `approved` state (**Đã duyệt · Chờ chuyển tiền**) and is NOT labeled **Đã hoàn tiền** until Admin submits `transfer_reference`, private proof in `insurance-evidence`, and completion confirmation.
2. **Given** an Admin attempts to mark a payout or deposit refund `completed` without `proof_storage_path` or `transfer_reference`, **When** saved, **Then** the system rejects the completion and keeps the payout non-completed.
3. **Given** an engagement already has an `approved`, `processing`, or `completed` deposit return in `deposit_refunds`, **When** an Admin attempts to create a `deposit_refund` payout via arbitration (or vice versa), **Then** the system blocks the duplicate deposit refund.
4. **Given** a Tutor missed the 24h post-trial confirmation or paid late, **When** Admin has not obtained explicit Learner consent to reopen, **Then** recruitment is NOT automatically reopened in `UC-16`.

---

### User Story 6 - Shared UI/UX, Role Isolation & Motion Experience (Priority: P3)

*(Covers Cross-cutting UI/UX Guidelines, Accessibility, Responsive Breakpoints, and Motion/Animation Contract)*

Every screen in Managing & Insurance (**Lịch học / Thông báo lịch học**, **Giao dịch**, **Phương án phí**, **Thanh toán**, **Xác nhận tiếp tục**, **Bảo hiểm lớp học**, **Gửi yêu cầu hỗ trợ**, **Tranh chấp và hoàn phí**) renders inside the single shared TutorBridge application shell with **Inter** typography (`next/font/google`), shared design tokens, role-accurate header/navigation, full Vietnamese customer-facing copy, complete interactive feedback states, and calm, accessible motion that respects `prefers-reduced-motion`.

**Why this priority**: Ensures cohesive visual quality, zero horizontal overflow across devices, strict customer-facing copy hygiene, and responsive non-blocking feedback across every financial and scheduling interaction.

**Preconditions**:
- Root layout supplies the shared Auth provider, sticky header, `1,200 px` outer container, footer, overlay portal, and toast host.

**Main Flow & Acceptance Scenarios**:
1. **Given** any Managing & Insurance screen is rendered at `390 px`, `768 px`, `1,024 px`, `1,440 px`, or `200%` text zoom, **When** the user navigates, filters tables/cards, or reviews forms, **Then** content fits inside the `1,200 px` container (`720 px` for standard forms), narrow tables scroll inside a labeled region without page-wide horizontal overflow, and mobile hit areas remain at least `44 × 44 px`.
2. **Given** a user views any customer-facing screen, label, error, dialog, or toast, **When** inspecting text, **Then** all copy is natural Vietnamese using `DD/MM/YYYY`, `HH:mm (UTC+7)`, and `X.XXX ₫` formatting, with zero UC codes (`UC-18`, `UC-22`), API paths, developer notes, or prototype simulator controls exposed.
3. **Given** interactive controls (buttons, fee plan cards, tabs, weekday picker dropdowns, dialogs, accordions, step transitions, and detail panels) are operated, **When** hovering, pressing, opening, or transitioning, **Then** subtle motion responds within `120–200 ms` (controls) and `180–300 ms` (dialogs/content transitions) without blocking input or shifting layout during loading; when `prefers-reduced-motion: reduce` is enabled, non-essential animations and transitions are minimized or disabled.
4. **Given** a payment or refund is pending bank/Admin confirmation, **When** rendering status indicators, **Then** no fake animation or optimistic transition claims **Đã thanh toán**, **Đã hoàn tiền**, or **Đã hoàn cọc** before verified persistence.

---

### Edge Cases

- **Vietnam time boundary (`UTC+7`)**: Launch promotion cutoff (`2027-02-01 00:00:00+07:00`) and 30-day insurance end (`official_start_date + 30 days` at `23:59:59+07:00`) must evaluate strictly in `Asia/Ho_Chi_Minh`, never UTC server midnight.
- **Clock skew & QR opened at `23:59` of opening window**: Opening a QR 1 minute before `initial_payment_open_due_at` or `continuation_due_at` still grants a full 15 minutes (`qr_created_at + 15m`), and `bank_completed_at` inside those 15 minutes remains valid even if webhook reconciliation finishes after minute 15.
- **Rounding edge cases**: `100,499 VND -> 100,000 VND`; `100,500 VND -> 101,000 VND`; `612,500 VND -> 613,000 VND`; negative raw refund clamps to `0 VND`; refund never exceeds `fee_paid_vnd` (or source received amount for unapplied transfers).
- **Zero-refund insurance claim (`22-A2b`)**: When `sessions_taught` consumes 100% of the brokerage fee (e.g., 8 lessons on a 2/week × 4-week class), the verified calculation equals `0 VND` and resolves as `no_payout` (**Đã xử lý · Không phát sinh hoàn tiền**), creating no `payouts` row.
- **Cancelled engagement PII cutoff (`X2-DB-06`)**: Immediately upon `class_engagements.status = 'cancelled'`, the Tutor loses access to `get_released_engagement_contact()` even if `contact_released_at` was previously populated.
- **Suspended Tutor mid-flow (`X2-DB-04`, `X2-DB-05`)**: If a Tutor is suspended (`verification_status = 'suspended'`), `is_tutor` becomes `false` and `active_role` reverts to `'learner'`; Tutor-only schedule reporting and `tutor_schedule_overview` are blocked while historical engagements/tickets remain safely read-only or handled via Admin arbitration.
- **Dual-role mode isolation (`X2-DB-05`, `X2-DB-08`)**: A verified Tutor currently in `Learner Mode` (`active_role = 'learner'`) must be prompted to switch to `Tutor Mode` before accessing Tutor brokerage transactions or submitting `schedule_reports`.
- **Sign-out / account switch cleanup**: Signing out or switching accounts immediately clears in-memory form drafts, selected evidence files, object preview URLs, and ignores late in-flight responses from the previous session.

---

## Requirements *(mandatory)*

### Functional Requirements

#### Schedule Reporting (`UC-17a` & `UC-11` / `UC-16` Handoff)

- **FR-001**: System MUST allow only the authorized, verified Tutor in `Tutor Mode` (`is_tutor = true` and `active_role = 'tutor'`) of a non-cancelled engagement whose required initial payment (`prepaid_fee` or `postpaid_deposit`) has been reconciled (`contact_released_at` set) to submit a schedule report (`Thông báo lịch học`).
- **FR-002**: System MUST determine schedule-reporting applicability from the engagement's committed `payment_plan` and source `schedule_type`:
  - `Prepaid + Fixed`: Retain the Learner's posted fixed schedule read-only, display deadline `Không áp dụng`, and require no repeat report.
  - `Prepaid + Flexible`: Require weekly weekdays and start/end times within `fee_paid_at + 24 hours`; no first-trial fields apply.
  - `Postpaid + Fixed`: Retain posted weekly weekdays read-only and require first-trial calendar date, start time, and end time within `deposit_paid_at + 24 hours`.
  - `Postpaid + Flexible`: Require weekly weekdays and start/end times plus a separate first-trial calendar date, start time, and end time within `deposit_paid_at + 24 hours`.
- **FR-003**: For `flexible` schedules, the system MUST collect `sessions_per_week` weekly sessions restricted to the Learner's published availability windows (`availability_slots`), enforcing distinct weekdays (disabling already-chosen days with label **Đã chọn** and rejecting duplicates with `422`) whenever `available_weekdays.length >= sessions_per_week`, and permitting multiple non-overlapping slots on the same weekday only when `available_weekdays.length < sessions_per_week` while always rejecting overlapping or duplicate identical slots. Every weekly session requires start/end times matching the agreed duration; persist them in `weekly_slots`. Time selectors offer only 15-minute increments.
- **FR-004**: For `postpaid` engagements, the system MUST record the actual first-lesson date independently of the official weekly schedule and validate `first_trial_end_at > first_trial_start_at` and that the trial duration equals the snapshotted `session_duration_minutes`, preserving that duration for fee/insurance calculations. Display clock inputs as 24-hour hour/minute selectors without a timezone suffix; timestamps retain their timezone internally.
- **FR-005**: System MUST present a review summary (**Kiểm tra thông tin**) before final submission, support returning to edit without losing inputs, prevent duplicate submissions while saving, record the report without requiring any in-app Learner confirmation click, notify the Learner via email, and expose the latest `submitted` report to `UC-11` (`tutor_schedule_overview`).
- **FR-006**: After a schedule report is submitted, the system MUST prohibit unilateral editing/cancellation by the Tutor and direct modification requests to Admin support (`UC-21`), preserving report audit history.
- **FR-007**: When the 24-hour initial schedule-reporting window (`fee_paid_at + 24 hours` or `deposit_paid_at + 24 hours`) expires without a submitted report, the system MUST keep the paid engagement and released contact active, display an overdue reporting notice to the Tutor/Admin, and continue to permit submission (or Admin support follow-up) rather than automatically cancelling an already-paid match.

#### Fee Policy, SePay Settlement & Contact Release (`UC-18` & `UC-16` / `UC-17b` / `UC-17c`)

- **FR-008**: For new PA4 requests, system MUST accept tuition per session with one uniform session duration, reject unequal fixed schedule slot durations, and compute the four-week tuition estimate in `bigint` VND as `tuition_per_session_vnd * sessions_per_week * 4`. Compute brokerage fees using exact decimal rate multiplication with final half-up rounding to `1,000 VND` (`>= 500` rounds up, `< 500` rounds down). Historical `hour` records are handled only as legacy compatibility, as documented in [research.md](research.md).
- **FR-009**: System MUST enforce dated fee-plan eligibility in `Asia/Ho_Chi_Minh` (`UTC+7`):
  - From `2026-12-01 00:00:00+07:00` inclusive to `2027-02-01 00:00:00+07:00` exclusive: offer **Prepaid 30%** (`0.3000`) and **Postpaid 35%** (`0.3500`) with a separate `100,000 VND` deposit (`postpaid_deposit`).
  - From `2027-02-01 00:00:00+07:00` onward: new commitments offer **Prepaid 35%** (`0.3500`) only.
  - A Postpaid commitment whose full `100,000 VND` deposit has `bank_completed_at` inside the launch window and is reconciled as `matched` MUST retain its `35%` Postpaid plan even if the first trial or continuation fee occurs after `01/02/2027`.
- **FR-010**: System MUST snapshot `payment_plan`, `commission_rate`, `tuition_amount_vnd`, `tuition_unit`, `sessions_per_week`, `session_duration_minutes`, `monthly_tuition_vnd`, `fee_due_vnd`, and policy metadata on `class_engagements` and `payment_obligations` at commitment time so later listing edits or promotion expiry cannot alter committed obligations. If the underlying quote changes before payment commitment, withhold QR generation until the Tutor refreshes and accepts the current quote.
- **FR-011**: System MUST never subtract the `100,000 VND` Postpaid deposit from the `35%` brokerage fee and MUST explicitly display them as separate obligations in all UIs and receipts.
- **FR-012**: System MUST enforce `initial_payment_open_due_at = selected_at + 24 hours` for opening the initial Prepaid fee or Postpaid deposit QR, and `continuation_due_at = first_trial_end_at + 24 hours` for opening the Postpaid `35%` continuation fee QR (`UC-17b`) or submitting a mandatory-reason cancellation (`UC-17c`).
- **FR-013**: System MUST strictly separate the 24-hour QR-opening deadline (`initial_payment_open_due_at = selected_at + 24 hours`) from the 15-minute payment session (`payment_due_at = qr_created_at + 15 minutes`):
  - System MUST NOT cancel a selection solely because `selected_at + 24 hours` has elapsed while an opened QR session is still within its 15-minute window or a transfer completed within that 15-minute window is awaiting reconciliation.
  - Only once `initial_payment_open_due_at` has elapsed AND no active 15-minute QR session or pending/unreconciled transfer remains, the system MUST automatically cancel the expired selection (`cancelled`) — via both periodic background sweeps and reactive sweeps when participants access transaction, plan, QR, application, or booking endpoints — notify both the Tutor and Learner, preserve remaining `Pending` reserve applications, keep recruitment paused without auto-reopening until the Learner explicitly confirms reopening (`UC-16`), and hide or disable plan/payment action controls across Tutor transaction views.
- **FR-014**: Every created payment QR session (`payment_sessions`) MUST receive a full 15 minutes (`payment_due_at = qr_created_at + 15 minutes`), even if opened near the end of a 24-hour opening window; reopening or checking an existing session MUST NOT restart or extend `payment_due_at`.
- **FR-015**: Inbound transfers MUST be reconciled automatically via webhook and provider verification using unique `provider_transaction_id` idempotency, distinguishing `bank_completed_at` from `payment_reconciled_at`:
  - Timely, full, matching transfers (`qr_created_at <= bank_completed_at <= payment_due_at` and exact `amount_due_vnd` and valid reference and pilot eligibility) MUST record one `matched` `payment_ledger` entry regardless of delayed reconciliation.
  - Partial, overpaid, mismatched-reference, duplicate, or out-of-window (`bank_completed_at > payment_due_at`) transfers MUST be recorded as `exception` with explicit `exception_reason` (`underpaid`, `overpaid`, `wrong_reference`, `late`, `duplicate`, `unknown`) and routed to Admin review (`UC-22`) without auto-assigning or releasing contacts.
- **FR-016**: System MUST keep Learner PII (`contact_phone` and `full_address`) strictly locked (`contact_released_at IS NULL`) until the Prepaid fee or Postpaid deposit is reconciled as `matched`, and MUST revoke Tutor PII access via `get_released_engagement_contact()` immediately if `class_engagements.status` transitions to `cancelled`.
- **FR-017**: System MUST mark an engagement and source `class_applications` / `tuition_requests` as `assigned` (`UC-16` handoff), close remaining `Pending` applications (`closed_unselected`), and trigger reserve-applicant email notices **only** after full brokerage fee (`prepaid_fee` or `postpaid_fee`) is reconciled as `matched`. Postpaid deposit verification transitions engagement to `trial_pending` and keeps reserve applicants `Pending`.
- **FR-018**: System MUST require the Tutor to have at least one verified `tutor_payout_accounts` record (`verification_status = 'verified'`) before permitting selection of the Postpaid plan (`Trả sau 35% · Cọc 100.000 ₫`) or generation of the `100,000 VND` deposit payment QR through SePay (displaying clear Vietnamese guidance and a link to payout-account management/verification when missing or unverified, while keeping Prepaid available). Upon verified, timely full `postpaid_fee` settlement, the system MUST create one `deposit_refunds` obligation (`100,000 VND`, `return_due_at = payment_reconciled_at + 24 hours`) targeting that verified `tutor_payout_accounts` record.

#### 30-Day Class Insurance (`UC-19`)

- **FR-019**: System MUST restrict insurance claim eligibility to engagements with an identifiable `matched` brokerage fee (`prepaid_fee` or `postpaid_fee`), excluding deposits alone or unresolved exception transfers, and determine the start-date anchor strictly by actual delivery:
  - *Prepaid*: The Tutor declares the actual date of the first delivered lesson when submitting an insurance request (`UC-19`), and Admin verifies it before approval (`UC-22`); the source schedule may display a suggested expected date as non-authoritative context only and MUST NOT auto-confirm an actual `official_start_date`.
  - *Postpaid*: The reported `first_trial_start_at` serves as reference data only and MUST be verified as having actually taken place; if the session was rescheduled, the actual delivered date MUST be used.
  - *Pre-start cancellation (`19-A1`, `sessions_taught = 0`)*: No actual `official_start_date` exists yet; preserve the Tutor's right to request a `100%` refund of the settled fee via `19-A1` for Admin arbitration without writing an expected date or `assigned_at` as `official_start_date`.
- **FR-020**: For engagements with at least one delivered lesson (`sessions_taught >= 1`), the system MUST evaluate the 30-day insurance coverage window in `Asia/Ho_Chi_Minh` (`UTC+7`) from verified `official_start_date` through `23:59:59` on `official_start_date + 30 calendar days` (immediately prior to `00:00` on day +31), requiring both the actual stop date and the claim submission timestamp to fall within coverage. Pre-start cancellations (`sessions_taught = 0`) follow the `19-A1` branch for Admin review without requiring an `official_start_date`.
- **FR-021**: System MUST compute the preliminary refund using `raw = fee_paid_vnd - (commission_rate * tuition_per_session_vnd * sessions_taught)` (counting a delivered Postpaid first lesson as `1` official taught session), round only the final amount half-up to `1,000 VND`, clamp to `[0, fee_paid_vnd]`, and label it `Ước tính hoàn phí · Chưa được duyệt`.
- **FR-022**: System MUST enforce at most one active or completed `insurance_claims` record per engagement/ticket (`insurance_claims.ticket_id` unique, linked to a `support_tickets` row of category `insurance` in the same engagement) and open the existing ticket when one already exists.

#### Typed Support Tickets & Private Evidence (`UC-21` & `UC-17c`)

- **FR-023**: System MUST allow authenticated engagement participants (`learner_id` or `tutor_id`) to submit typed support tickets (`insurance`, `deposit`, `trial_dispute`, `payment`, `general`) with mandatory description/reason, inline validation, review step, and idempotent lost-response reconciliation (**Kiểm tra trạng thái**).
- **FR-024**: System MUST treat attachments as **optional** for `general`, `insurance`, and `trial_dispute`/`refusal` tickets. For parent-fault `deposit` claims, approval requires supporting evidence or an Admin-verified parent-contact record (a Tutor's uncorroborated statement alone is insufficient); submitting without evidence places/keeps the case in clarification (`awaiting_evidence` / `Cần bổ sung`) with clear explanation.
- **FR-025**: System MUST accept only `PDF`, `PNG`, and `JPG/JPEG` attachments up to `10 MB` (`10,485,760 bytes`) per file with non-empty readable content, retain prior valid attachments if replacement fails or is cancelled, store files strictly under `{auth.uid()}/...` in private bucket `insurance-evidence`, and permit evidence uploads only while the ticket is in `open`, `under_review`, or `awaiting_evidence`.
- **FR-026**: System MUST allow participants to supplement an existing `awaiting_evidence` (**Cần bổ sung**) ticket in place without creating a duplicate ticket or second insurance claim.

#### Admin Arbitration & Manual Outbound Payouts (`UC-22`)

- **FR-027**: System MUST provide an Admin-only (`is_admin = true` User-JWT) **Tranh chấp và hoàn phí** queue and detail workspace displaying source snapshots, authoritative timestamps (`bank_completed_at` vs. `payment_reconciled_at`), private evidence via short-lived signed access, Learner contact notes, and payout destination status, separating participant-facing decision reasons from internal Admin notes.
- **FR-028**: System MUST allow Admin to:
  - Request clarification (`awaiting_evidence` / **Cần bổ sung**) without rejecting ordinary insurance solely for missing optional photos;
  - Record immutable `arbitration_decisions` (`approve_insurance_refund`, `approve_deposit_refund`, `reject`, or `no_payout` when verified amount equals `0 ₫`), preventing duplicate decisions or silent overwrites on concurrent Admin actions;
  - Decide `late` payment exceptions (refund unapplied transfer vs. explicit reinstatement only with verified Learner consent and eligible un-reassigned match);
  - Reverse an automatic deposit forfeiture once upon verified Learner causation (`22-R2`), while strictly blocking duplicate deposit returns across both `deposit_refunds` and `payouts`.
- **FR-029**: All outbound disbursements (`deposit_refunds` and `payouts` for `insurance_refund` or `deposit_refund`) MUST be executed **manually** by Admin outside automated bank transfers, strictly separating `approved` (**Đã duyệt · Chờ chuyển tiền**), `processing`, and `completed` (**Đã hoàn tiền** / **Đã hoàn cọc**). Transition to `completed` MUST require a non-empty unique `transfer_reference`, a private `proof_storage_path` in `insurance-evidence`, Admin `processed_by`, and `completed_at`, after which the completed record is immutable.
- **FR-030**: Admin MUST NOT adjust `return_due_at` forward when a payout is `failed` or overdue; failed/uncertain payouts must preserve their existing reference for reconciliation before retry.
- **FR-031**: Conditional recruitment reopening (`UC-16` `reopen_tuition_recruitment`) MUST occur only after prior match termination and explicit recorded Learner consent; defaults, cancellations, or claims MUST NOT automatically reopen recruitment or displace another active Tutor.
- **FR-031a**: For confirmed serious Tutor violations during ticket arbitration (`22-A8`), Admin MAY submit an Admin-only referral (`{ source_ticket_id, tutor_account_id, reason_summary }` with `reason_summary` 10–1000 trimmed characters) to sibling `POST /api/tutors/admin/suspension-referrals` (deployed with `public.tutor_suspension_referrals` in Tutor-module Migration #16 `20261205180000_tutor_suspension_management.sql`, returning flat `TutorSuspensionReferralItem`: `201` on creation with `deduplicated: false`, `200` with `deduplicated: true` on pending repeat, `409` `ALREADY_SUSPENDED` / `REFERRAL_ALREADY_DECIDED`, and `422` `REASON_SUMMARY_INVALID` / `INVALID_REFERRAL_TARGET` when `tutor_account_id` does not match the ticket engagement). `GET /api/admin/disputes/{ticket_id}` MUST return `suspension_referral` (`null` or latest `public.tutor_suspension_referrals` record under Admin User-JWT RLS, invisible to Tutors and Learners prior to confirmed suspension) and support bidirectional Admin links (`/admin?view=verification&referralId=<id>` and sibling back-link `/admin/disputes/<source_ticket_id>?kind=ticket`). Submitting a ticket, issuing a refund, or creating a referral MUST NOT auto-suspend a Tutor; `UC-22` financial arbitration and `UC-09.2` suspension decisions MUST remain independently recorded and auditable.

#### Shared Notifications, Access Control & Financial Integrity

- **FR-032**: System MUST integrate with both the shared **In-App Notification Bell** (`public.user_notifications` + `mark_user_notifications_read(uuid)` RPC, via `GET /api/notifications`, `POST /api/notifications/{id}/read`, `POST /api/notifications/read-all`) and the `email_notifications` deduplication log (`UNIQUE(source_event_type, source_event_id, recipient_id, template_key)`, including `body_context`, `next_retry_at`, and `'abandoned'` outbox states) for candidate selection (issued by Administrator), payment receipts, reserve closure/assignment notices, pending-applicant closure notices when a Learner closes an unassigned request, role-separated 24h selection-expiry alerts (`selection_expired_cancelled_tutor` vs. `selection_expired_cancelled_learner` with zero Tutor fee/deposit leakage to Learners), schedule reports/overdue reminders (`/tutors/schedule`), ticket acceptance (`ticket_supplements` supported via `UC-21`), and role-separated arbitration outcomes (`arbitration_decided` sent to **both** engagement participants without exposing Tutor fee/deposit terms to Learners) plus payout results (`payout_accounts.py` & non-production `/sandbox-simulate` consolidated from stabilization wave `006`). Notification failures MUST NOT roll back verified financial/decision records or cause duplicate payments/payouts on retry.
- **FR-033**: System MUST enforce strict RLS and role-mode boundaries per X2: Learners and `Learner Mode` Tutors cannot view Tutor-only financial tables (`payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `payouts`); `service_role` is isolated to webhooks and notification/reopening workers and never used for standard user CRUD endpoints.

#### UI/UX, Accessibility & Motion Design (Mandatory)

- **FR-034**: All Managing & Insurance screens MUST adopt the shared TutorBridge UI/UX contract: `Inter` (`400`–`800` weights with Vietnamese glyph support), shared CSS tokens (`--paper`, `--surface`, `--warm`, `--ink`, `--accent`, `--error`, `--success`, `--warning`, radii, shadows, focus rings), single sticky shared header/footer/overlay portal/toast host, `1,200 px` outer container (`24 px` tablet/desktop gutters, `16 px` mobile gutters), and `720 px` max width for standard forms.
- **FR-035**: All customer-facing UI text MUST be clear Vietnamese (`DD/MM/YYYY`, `HH:mm (UTC+7)`, `X.XXX ₫`), with **zero** exposure of UC IDs (`UC-18`, `UC-22`), internal route/API paths, developer notes, or prototype simulation controls.
- **FR-036**: Every screen MUST explicitly handle and render `ready`, `loading` (stable layout skeleton/indicator, never sample data), `empty` (object-specific message), `no-results` (filters preserved), `validation-error` (inline + linked error summary), `submitting` (stable button dimensions, duplicate-click guard), `success` (only after server confirmation), `pending` (names next actor), `outcome-unknown` (**Chưa xác định được kết quả gửi** + **Kiểm tra trạng thái**), `data-changed`, `access-denied`, and `expired-session` (`SignInRequired` / safe return).
  - For fee-plan confirmation, lock plan selection, quote refresh and resubmission while sending or uncertain. Retain the plan and operation reference during authenticated in-app navigation. A failed or inconclusive lookup does not prove rejection. Confirming a plan does not verify a transfer or assign a class.
- **FR-037**: All forms MUST support blur + submit validation, review step prior to final submit/approval, private file preview/removal with keyboard navigation (including accessible weekday listbox keyboard support: `Enter`/`Space`/`ArrowDown`/`ArrowUp`/`Home`/`End`/`Escape`), and responsive rendering without page-wide horizontal overflow at `390 px`, `768 px`, `1,024 px`, `1,440 px`, and `200%` text zoom (`>= 44 × 44 px` mobile hit targets).
- **FR-038** *(New Design Default — Motion & Micro-Interaction)*: Feature interfaces MUST apply restrained, non-blocking UI motion:
  - Micro-animations (`120–200 ms`, ease-out) on button hover/press, fee-plan card selection, transaction filter tabs, dropdown/weekday-picker open/close, accordion expand/collapse, and inline feedback reveal.
  - Gentle content transitions (`180–300 ms`) when switching form steps, opening transaction/ticket/admin details, or opening/closing modal dialogs, avoiding jarring layout jumps or spatial disorientation.
  - Skeleton/loading indicators MUST preserve exact container dimensions to prevent cumulative layout shift, and MUST NEVER use fake progress/checkmark animations to imply a payment or refund has succeeded before verified backend confirmation.
  - All animations and transitions MUST honor `prefers-reduced-motion: reduce` by minimizing or disabling non-essential motion, keep focus rings clearly visible at all times, and never force users to wait for an animation to finish before interacting.

---

### State Models & Status Mapping

#### Engagement Lifecycle (`class_engagements.status`)
- `selected` → `awaiting_payment` → `assigned` (Prepaid timely verified full fee)
- `selected` → `awaiting_payment` → `trial_pending` (Postpaid verified pilot deposit; contacts released, reserves still `Pending`) → `awaiting_postpaid_fee` / `assigned` (Postpaid timely verified 35% fee)
- Any active pre-assignment/post-trial failure, Tutor refusal (`UC-17c`), or Admin-approved termination → `cancelled` (or `disputed` while active arbitration holds disposition)

#### Transaction, Schedule, Ticket & Payout Vietnamese Label Mapping

| Domain Record | Stored Value (`X1`/`X2` DB) | Vietnamese UI Label | Semantic Variant |
| :--- | :--- | :--- | :--- |
| `schedule_reports` | `submitted` (or N/A for Prepaid Fixed) | `Đã thông báo lịch học` / `Không áp dụng` | `success` / neutral |
| `payment_obligations` / `payment_sessions` | `pending`, `open`, `expired`, `paid`, `uncertain`, `exception` | `Chờ thanh toán`, `Chờ xác nhận thanh toán`, `Phiên QR đã hết hạn`, `Đã thanh toán phí môi giới`, `Chưa xác định kết quả thanh toán`, `Chờ Admin xử lý` | `warning` / `error` / `success` |
| `payment_ledger` | `received`, `matched`, `exception` (`late`/`underpaid`/`overpaid`/`wrong_reference`/`duplicate`/`unknown`), `reversed` | `Chờ xác nhận thanh toán`, `Đã đối soát`, `Thanh toán trễ · Chờ Admin xử lý` / `Thanh toán chưa khớp · Chờ Admin đối soát`, `Đã hoàn tác` | `warning` / `success` / `error` |
| `deposit_refunds` | `pending_review`, `approved`, `processing`, `completed`, `rejected`, `failed` | `Chờ hoàn cọc` / `Cần đối soát`, `Đã duyệt · Chờ chuyển tiền`, `Đang xử lý`, `Đã hoàn cọc`, `Mất cọc`, `Hoàn cọc chưa thành công` | `warning` / `success` / `error` |
| `support_tickets` / `insurance_claims` | `open`/`submitted`, `under_review`, `awaiting_evidence`, `resolved`/`approved`, `closed`/`rejected` | `Chờ thẩm định`, `Đang thẩm định`, `Cần bổ sung`, `Đã duyệt · Chờ chuyển tiền` / `Đã xử lý · Không phát sinh hoàn tiền`, `Bị từ chối` / `Đã đóng` | `warning` / `success` / `error` / neutral |
| `payouts` | `approved`, `processing`, `completed`, `failed`, `cancelled` | `Đã duyệt · Chờ chuyển tiền`, `Đang chuyển hoàn`, `Đã hoàn tiền` / `Đã hoàn cọc`, `Chuyển hoàn chưa thành công`, `Đã hủy` | `warning` / `success` / `error` |

---

### Cross-Module Boundaries & Schema Alignment Notes

- **UC-16 (`tuition_requests` & `class_applications`)**: UC-16 records selection (`selected_at`, `class_applications.status = 'selected'`) and emits `candidate_selected`. Only Managing & Insurance transitions `class_applications` to `assigned` (closing `Pending` reserves) upon verified full fee settlement, or invokes `reopen_tuition_recruitment()` upon Learner-consented reopening.
- **UC-17b / UC-17c**: Confirming continuation (`UC-17b`) and cancelling with mandatory reason (`UC-17c`) occur within `first_trial_end_at + 24 hours` inside the Managing & Insurance transaction/engagement flow, feeding `UC-18` (35% QR) or `UC-21`/`UC-22` (`refusal` ticket + arbitration).
- **UC-11 (`tutor_schedule_overview`)**: Read-only security-barrier view consumes `class_engagements` snapshots, the latest `submitted` `schedule_reports` (`weekly_weekdays`, required `weekly_slots` for flexible classes, `first_trial_start_at`, `first_trial_end_at`), and Learner `availability_slots`.
- **Tutor Payout Accounts (`tutor_payout_accounts`)**: Owned by Tutor Profile module (`20261126090000` + `review_tutor_payout_account()` in `20261128090000`); Managing & Insurance references verified payout accounts in `deposit_refunds` and displays masked verified bank details during plan selection, claims, and Admin payouts.
- **X5 Shared Email (`email_notifications` & `tuition_request_events`)**: Deduplicates outbound transactional emails across selection notices, payment receipts, reserve closures, schedule reports, and arbitration/payout results.
- **Deployed X1/X2 Schema Differences vs. `pa4_insurance_schema_proposal.md`**:
  1. `schedule_reports` includes optional `weekly_slots jsonb` (D1) and `updated_at`.
  2. `deposit_refunds` requires `payout_account_id uuid NOT NULL REFERENCES tutor_payout_accounts(id)` alongside `payout_destination_ref` (D3/D6), plus `guard_deposit_refund_integrity()` blocking cross-path double deposit returns against `payouts`.
  3. `insurance_claims` enforces `ticket_id UNIQUE`, composite FK `(ticket_id, engagement_id) -> support_tickets(id, engagement_id)`, and trigger `guard_insurance_claim_ticket_category()` enforcing `category = 'insurance'` and participant membership.
  4. `arbitration_decisions` (`outcome`, `ticket_id`, `decided_by`) and completed `payouts` / `deposit_refunds` are immutable via triggers (D8).
  5. Migration 7 (`20261128090000`) restricts `payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `payouts`, and `tutor_schedule_overview` away from Learners and Learner-mode/suspended Tutors, cuts off `get_released_engagement_contact()` when `status = 'cancelled'`, locks `ticket_evidence` inserts to active tickets and `{auth.uid()}/...` paths, and enables User-JWT Admin writes for `UC-22`.
  6. **Pre-Start Cancellation Schema Extension (`19-A1` — resolved by Migration 10)**: In initial migration `20261126092000_create_insurance_and_notifications_foundation.sql`, `insurance_claims.official_start_date` (`date NOT NULL`) and `insurance_claims.coverage_end_at` (`timestamptz NOT NULL`) did not allow `NULL`, whereas pre-start cancellations (`sessions_taught = 0`) have no actual start date and fabricating a date is prohibited (`FR-019`). Additive Migration 10 (`20261129110000_extend_insurance_for_prestart_and_rpcs.sql`, detailed in [plan.md](plan.md) and [data-model.md](data-model.md)) resolves this gap with `claim_kind = 'pre_start'` and nullable `official_start_date`/`coverage_end_at` when `sessions_taught = 0`.

---

### Contradictions Resolved

| Area | Earlier / Conflicting Source | Adopted Authoritative Decision in This Spec |
| :--- | :--- | :--- |
| **In-app Trial Booking** | `constitution.md` (Principle II, V) describes Tutor picking a slot in-app and Learner confirming the trial schedule. | No in-app booking wizard or Learner confirmation click (`insurance-specifications.md`, `use_case_model.md`, `pa4_insurance_schema_proposal.md`). Parties coordinate directly; `UC-17a` is a Tutor schedule report only. |
| **Schedule Report Inputs** | Earlier UC-17a fixtures collected weekdays only. | Flexible classes report distinct weekdays and a start/end time for every agreed weekly session; `weekly_slots` stores the time ranges. Postpaid also reports separate `first_trial_start_at` and `first_trial_end_at`. |
| **Outbound Payouts & Refunds** | Earlier project documents proposed automated outgoing refunds. | All outbound refunds (deposit returns and 30-day insurance refunds) are executed **manually** by Admin, separating `approved`, `processing`, and `completed` (requiring `transfer_reference`, private proof in `insurance-evidence`, and Admin confirmation). |
| **VND Rounding & `612.500` Example** | `insurance-specifications.md` (line 267) and `prototype-insurance.html` (`19-A5`) show `612.500 ₫` unrounded. | Store `bigint` integer VND; compute rates with exact decimals; round **only the final payable or refundable amount** half-up to `1,000 VND` (`>= 500` up, `< 500` down). `612,500 VND` becomes **`613,000 VND`**. |
| **Fee Schedule & Deposit Scope** | `constitution.md` lists static `30%`/`35%` without pilot dates, 100k deposit, or post-pilot transition. | Apply dated policy in `UTC+7`: `01/12/2026–31/01/2027` pilot (`30%` prepaid or `35%` postpaid + separate `100,000 VND` deposit not subtracted from fee); from `01/02/2027`, new commitments are `35%` prepaid only while verified in-window deposits retain Postpaid. |
| **Motion & Timing** | Shared CSS defines only spinner/pulse and `prefers-reduced-motion`; exact transition timings are not specified in group docs. | Added `120–200 ms` micro-interactions and `180–300 ms` dialog/content transitions explicitly labeled as a **New Design Default**, honoring `prefers-reduced-motion` and never simulating payment/refund completion. |

---

### Key Entities *(include if feature involves data)*

- **`class_engagements`**: Canonical match commitment linking `tuition_request_id`, `selected_application_id`, `learner_id`, and `tutor_id` via composite `ON DELETE RESTRICT` foreign keys; stores immutable tuition/policy snapshots (`payment_plan`, `commission_rate`, `tuition_amount_vnd`, `tuition_unit`, `sessions_per_week`, `session_duration_minutes`, `monthly_tuition_vnd`, `fee_due_vnd`), lifecycle `status`, `selected_at`, `contact_released_at`, `assigned_at`, and `official_start_date`.
- **`schedule_reports`**: Tutor-submitted `UC-17a` records linked to `class_engagements`, holding `report_kind` (`weekly_schedule`, `first_trial`, `weekly_and_first_trial`), `weekly_weekdays`, required `weekly_slots` for flexible classes, `first_trial_start_at`, `first_trial_end_at`, `reported_at`, `due_at`, and `status` (`submitted` / `superseded`).
- **`payment_obligations`**: Distinct payable obligations (`prepaid_fee`, `postpaid_deposit`, `postpaid_fee`) per engagement, with `amount_due_vnd`, `plan_snapshot`, `open_due_at`, and active uniqueness per `(engagement_id, kind)`.
- **`payment_sessions`**: Individual 15-minute payment QR sessions (`qr_created_at`, `payment_due_at > qr_created_at`, unique `reference`, `amount_vnd`, `status`).
- **`payment_ledger`**: Immutable inbound bank transaction records keyed by unique `provider_transaction_id`, recording `bank_completed_at`, `reconciled_at`, `amount_received_vnd`, `status` (`received`, `matched`, `exception`, `reversed`), and `exception_reason`, allowing at most one `matched` row per obligation.
- **`deposit_refunds`**: Ordinary Postpaid `100,000 VND` deposit return obligations linked to a `matched` `postpaid_deposit` ledger entry and verified `tutor_payout_accounts` row, tracking `return_due_at`, manual `transfer_reference`, private `proof_storage_path`, `processed_by`, and `completed_at`.
- **`support_tickets` & `ticket_evidence`**: Typed participant support/dispute cases (`insurance`, `deposit`, `trial_dispute`, `payment`, `general`) with private `{auth.uid()}/...` attachments stored in `insurance-evidence`.
- **`insurance_claims`**: 30-day insurance requests linked 1:1 to an `insurance` ticket in the same engagement, snapshotting `official_start_date` (nullable for pre-start `19-A1` as implemented in Migration 10), `coverage_end_at`, `sessions_taught`, `tuition_per_session_vnd`, `fee_paid_vnd`, `commission_rate`, and rounded `calculated_refund_vnd`.
- **`arbitration_decisions` & `payouts`**: Immutable Admin decisions per ticket (at most one payout-authorizing decision per ticket) linked 1:1 to manual `payouts` (`insurance_refund` or `deposit_refund`) with cross-path anti-double-deposit-refund protection and immutable `completed` proof constraints.
- **`email_notifications`**: Shared X5 transactional email outbox/deduplication log (`UNIQUE(source_event_type, source_event_id, recipient_id, template_key)`).

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001 (Zero Unauthorized PII or Financial Leakage)**: 100% of unauthorized attempts (unauthenticated users, wrong engagement owners, Learners, `Learner Mode` Tutors, suspended Tutors, or cancelled-engagement Tutors) to read protected Learner contact details, private evidence files, or Tutor-only brokerage/payout records are denied with zero exposed records.
- **SC-002 (Financial Calculation & Rounding Accuracy)**: 100% of monthly tuition quotes, 30%/35% brokerage fees, and 30-day insurance refund calculations produce exact `bigint` VND values rounded half-up to the nearest `1,000 VND` and bounded in `[0, source_eligible_amount]`, with `0` cases deducting the `100,000 VND` deposit from the `35%` Postpaid fee.
- **SC-003 (Idempotent Payment, Claim & Payout Integrity)**: Replaying identical inbound payment webhooks, retrying uncertain ticket/claim submissions, or attempting concurrent Admin decisions/refunds produces `0` duplicate `matched` fee settlements, `0` duplicate insurance claims, and `0` double deposit returns or double payouts.
- **SC-004 (Authoritative Time-Window Enforcement)**: 100% of 15-minute QR sessions (`qr_created_at + 15m`), 24-hour opening/reporting/continuation windows, `01/02/2027 00:00 (UTC+7)` promotion cutoffs, and 30-day insurance coverage deadlines (`day + 30 at 23:59:59 UTC+7`) classify timeliness by `bank_completed_at` / action time in `Asia/Ho_Chi_Minh` regardless of delayed reconciliation.
- **SC-005 (Manual Payout Verification Gate)**: 100% of `deposit_refunds` and `payouts` transitions to `completed` (**Đã hoàn tiền** / **Đã hoàn cọc**) require non-empty unique `transfer_reference`, private proof document in `insurance-evidence`, and Admin confirmation; `0` approved records appear as completed immediately upon decision approval.
- **SC-006 (UI/UX, Accessibility & Motion Compliance)**: All Managing & Insurance views pass visual/layout checks at `390 px`, `768 px`, `1,024 px`, `1,440 px`, and `200%` text zoom with zero page-wide horizontal overflow, `>= 44 × 44 px` mobile touch targets, full keyboard accessibility, `100%` clean Vietnamese customer-facing copy, and restrained motion (`120–200 ms` controls / `180–300 ms` dialogs) respecting `prefers-reduced-motion: reduce`.
- **SC-007 (End-to-End Task Completion)**: Verified Tutors can complete schedule reporting (`UC-17a`), fee plan payment setup (`UC-18`), or insurance estimation and ticket submission (`UC-19`/`UC-21`), and Admins can review and record an arbitration decision (`UC-22`) with all required fields and review confirmations in under 3 minutes per flow without hitting dead-end states.

---

## Assumptions

- **Existing Auth & Role Infrastructure**: User registration, Email OTP, Google OAuth, JWT validation, `profiles` dual-role switching (`active_role`), and Admin authorization (`is_admin`) are already implemented and reused from `specs/001-authentication` and migrations `20261116090000`–`20261128090000`.
- **Upstream & Peer Module Ownership**: Tutor verification and payout-account verification (`UC-07`–`UC-10`), Tutor calendar presentation (`UC-11`), Tuition requests/candidate selection/reopening (`UC-14`–`UC-16`), and AI features (`UC-24`–`UC-25`) remain owned by their respective modules; this specification defines only the integration contracts at their boundaries.
- **Inbound Payment vs. Manual Outbound Disbursement**: Incoming bank transfers reconciled through SePay use automated webhook + reconciliation verification (`service_role` worker boundary), whereas all outbound refunds (deposit returns and 30-day insurance refunds) are manually transferred by Admin and logged with transfer references and private proof documents (no automated outbound bank transfer API required).
- **Expired initial selection & overdue schedule reporting**: When `initial_payment_open_due_at` (`selected_at + 24 hours`) expires with no active QR session or pending transfer, the expired selection is automatically cancelled and the Learner explicitly confirms reopening (`FR-013`); overdue post-payment schedule reporting (`+ 24 hours`) remains non-destructive (`FR-007`).
- **Database Migration Order**: The seven original Auth/X1/X2 migrations are the historical baseline. Replay all later additive migrations in the documented timestamp order and confirm the hosted staging ledger separately; no new change may silently rewrite earlier migrations or break X1/X2 contracts.
