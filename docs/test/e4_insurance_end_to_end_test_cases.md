# E4 — Insurance End-to-End Test Cases

**Owner:** Nguyễn Thúy Hiền
**Status:** Test cases prepared; no results from an integrated environment have been recorded.
**Scope:** Test Insurance using an existing class from Tuition: payment and schedule-reporting prerequisites → first lesson and class stop dates → insurance estimate and claim → Admin review and payout recording. Posting a tuition request, selecting a Tutor, and managing applicants are E3/Tuition test-data setup, not E4 test cases. There is no in-app trial-booking wizard.

## References and execution requirements

- [Insurance and schedule-reporting specifications](../analysis-and-design/insurance-specifications.md), especially UC-17a, UC-18, UC-19, UC-21, and UC-22.
- [Insurance C4 component map](../analysis-and-design/architecture/c4_insurance_component_map.md) and [Use-Case Model](../analysis-and-design/use_case_model.md).
- Run on **one integrated build** with engagements from Tuition, Tutor data, Insurance, relevant migrations, and Learner, verified Tutor, and Admin accounts. Use isolated test data and no real bank transfers. Label a Playwright run against mocked APIs **mock UI**, not integrated E2E Pass.
- Record frontend/backend commits and branches, environment URL, migration versions, test-data IDs, timestamps in `Asia/Ho_Chi_Minh`, redacted requests/responses, screenshots, and relevant database results. Use a separate `engagement_id` per case.
- A payment prerequisite means **successful backend reconciliation**: prepaid requires a settled brokerage fee; postpaid requires a valid deposit. Seeing a QR code or clicking a button does not establish payment.

## Shared test data

| Code | Required data |
| --- | --- |
| L1 | Learner with an existing grade 9 Mathematics request for two lessons per week, with agreed tuition and lesson duration. |
| T1 | Verified Tutor with suitable availability, an application selected by L1, and an associated class engagement. |
| T2 | Another Tutor used to check access control for T1's class. |
| A1 | Admin authorized to review and decide insurance cases. |
| P1 | Prepaid, flexible-schedule class with the brokerage fee reconciled and contact details released. |
| P2 | Postpaid, flexible-schedule class with the VND 100,000 deposit reconciled and contact details released. The deposit alone does **not** mean the brokerage fee has been collected. |
| P3 | Prepaid, fixed-schedule class whose schedule was already published; no repeat report is required. |

## Test case matrix

| ID | Category | Main assertion |
| --- | --- | --- |
| E4-01 | Success | An existing class permits schedule reporting only after P1 payment reconciliation. |
| E4-02 | Success | P1 flexible: two distinct weekdays produce one report visible to the Learner. |
| E4-03 | Success | P2 flexible: weekly weekdays and the first-lesson date/time are stored independently. |
| E4-04 | Success | P3 fixed: show the original schedule and “Not applicable”; create no duplicate report. |
| E4-05 | Success | Settled fee and an in-coverage stop: estimate → one ticket → Admin decision. |
| E4-06 | Duplicate schedule data | Duplicate weekdays in one report are rejected. |
| E4-07 | Duplicate submission | Submitting the schedule report twice creates no second record. |
| E4-08 | Schedule consistency | Duplicate data or resubmission for one class cannot corrupt the saved schedule. |
| E4-09 | Invalid data | Missing weekdays, weekdays outside availability, or an incorrect first-lesson duration are rejected. |
| E4-10 | Authorization/state error | A Learner, another Tutor, or a class without released contact details cannot submit a report. |
| E4-11 | Insurance prerequisite | A deposit without a settled brokerage fee cannot generate a brokerage-fee refund. |
| E4-12 | Insurance eligibility | An out-of-coverage or duplicate claim cannot create another refund request. |
| E4-13 | Network uncertainty | After a lost response, look up the record before retrying. |

## Steps and pass criteria

### E4-01 — Existing class: enable schedule reporting after reconciliation

**Preconditions:** Tuition has created a `class_engagements` record for L1 and T1; no brokerage fee is settled.

**Steps:** (1) T1 opens the transaction/class. (2) Attempt a schedule-report submission before payment. (3) Create a test payment session and reconcile an eligible payment through the sandbox mechanism. (4) Reload and open schedule reporting.

**Expected:** Before reconciliation, contact details remain locked and schedule-report POST is rejected. After reconciliation, backend-derived status and contact access update. The reporting screen receives the correct `engagement_id`, fee plan, weekly lesson count, and reporting deadline. Displaying a QR code alone is not treated as payment.

### E4-02 — Prepaid, flexible schedule

**Preconditions:** P1; two lessons per week; Learner availability permits Tuesday and Thursday.

**Steps:** (1) T1 opens **Report Teaching Schedule**. (2) Select Tuesday and Thursday. (3) Review the summary, edit a choice if needed, and restore the valid selection. (4) Submit. (5) Reload as T1 and inspect the class as L1.

**Expected:** No trial date/time is requested. One `schedule_reports` record of kind `weekly_schedule` stores exactly two weekdays and `reported_by=T1`. The schedule survives reload, and L1 sees the report/notification for the correct class. The deadline is based on `fee_paid_at`, not Tutor selection time.

### E4-03 — Postpaid, flexible schedule and first lesson

**Preconditions:** P2; agreed lesson duration is 120 minutes; availability includes Tuesday and Thursday.

**Steps:** (1) Select Tuesday and Thursday as recurring weekdays. (2) Enter a valid first lesson on Sunday, 19:00–21:00. (3) Submit and reload.

**Expected:** One `weekly_and_first_trial` report stores the weekdays and both first-lesson timestamps. Sunday need not match a recurring weekday. The 120-minute duration is retained. The reporting deadline is based on `deposit_paid_at`. The deposit does not become a settled brokerage fee. If the class continues, the separate 24-hour decision window uses the recorded first-lesson end time.

### E4-04 — Prepaid, fixed schedule

**Preconditions:** P3, with a published schedule and eligible settled payment.

**Steps:** Open schedule reporting as T1; also attempt a direct schedule-report POST.

**Expected:** The original schedule is read-only and the deadline says “Not applicable.” No repeat report is requested; POST is rejected; no unnecessary `schedule_reports` record is created.

### E4-05 — In-coverage insurance claim and review

**Preconditions:** An engagement has a **reconciled brokerage fee**, a known official start date, and a class stop and claim submission within coverage. Example: VND 250,000 per lesson, two lessons per week, VND 700,000 settled fee at 35%, and two lessons taught.

**Steps:** (1) T1 opens **Class Insurance** from the transaction. (2) Enter the actual stop date and taught-lesson count. (3) Review the estimate. (4) Submit the request. (5) A1 reviews the case and evidence and records a decision; record payout completion only with corresponding test transfer evidence.

**Expected:** The example estimate is VND 525,000 and marked **not yet approved**. Exactly one ticket/claim belongs to the engagement. Admin can inspect the original fee, schedule, taught count, and source records. Decision and payout confirmation are separate. Submitting or approving a claim does not itself transfer money. Any deposit is tracked separately.

### E4-06 — Duplicate weekdays

**Preconditions:** P1 or P2 requires two lessons per week.

**Steps:** Select Tuesday for both lessons in the UI; also submit a direct API request with duplicate `weekly_weekdays` values.

**Expected:** The UI shows an error, the API rejects invalid data, and no report is created. This tests duplicate weekdays **within one report**, not time overlap between different classes.

### E4-07 — Submit the schedule report twice

**Preconditions:** E4-02 or E4-03 has already saved a report.

**Steps:** Reload and submit the same report again, or repeat the POST directly.

**Expected:** The system says the schedule was already recorded. It creates neither a second report nor a duplicate notification. Changes to a saved schedule use the specified support process instead of silently overwriting it.

### E4-08 — Preserve a saved schedule after duplicate attempts

**Preconditions:** P1 or P2 has a valid saved schedule for the engagement.

**Steps:** Reload and compare the displayed schedule with the saved record; attempt another report with duplicate weekdays or resubmit the original report.

**Expected:** The saved schedule remains unchanged. Duplicate weekdays fail as in E4-06; resubmission fails as in E4-07. No duplicate record or notification appears. This checks Insurance flow consistency, not time-conflict detection across different classes.

### E4-09 — Invalid schedule data

**Preconditions:** P1 and P2.

**Steps:** In separate attempts, submit a flexible schedule missing a weekday, a weekday outside the Learner's availability, a first lesson missing a time, an end before the start, and a 90-minute first lesson where 120 minutes were agreed.

**Expected:** UI and backend reject each invalid request with an appropriate message. Valid fields remain available for correction. No report is created; payment status and deadlines remain unchanged.

### E4-10 — Wrong role or unmet prerequisite

**Preconditions:** A class without reconciled payment, plus L1 and T2 accounts.

**Steps:** Attempt report submission under each unauthorized role/state, then try a cancelled class.

**Expected:** The backend rejects every unauthorized or ineligible request, does not reveal private class details to an unauthorized account, and creates neither a report nor a false success email.

### E4-11 — No settled brokerage fee

**Preconditions:** P2 has only a valid deposit; its brokerage fee is unpaid.

**Steps:** Open Insurance and attempt to obtain an estimate and submit a claim.

**Expected:** The UI explains that there is no collected brokerage fee to refund. It does not use the VND 100,000 deposit as the insurance calculation base or create a brokerage-fee payout. Any deposit dispute follows the separate support/deposit flow.

### E4-12 — Expired coverage or duplicate claim

**Preconditions:** (A) A class stops or the claim is submitted after the final coverage date; (B) another class already has an open or completed claim.

**Steps:** T1 attempts a claim for A and repeats the claim for B.

**Expected:** A is not automatically approved under insurance and offers the ordinary support route. B links to the existing case or reports its existence; no duplicate claim, ticket, or payout is created. Use Vietnam calendar dates: the final covered date is the official start date plus 30 calendar days, through 23:59:59 on that date.

### E4-13 — Response lost after submission

**Preconditions:** A valid schedule report or claim; the connection can be interrupted after the server receives the request.

**Steps:** Submit, drop the browser response, reload, and look up the record using the engagement/operation ID before retrying.

**Expected:** The UI does not assert definite success or failure while the outcome is unknown. Lookup finds the existing record if the server processed it. Retrying creates no duplicate report, claim, or payout.

## Execution record template

Copy this template for each actual run. Do not mark a case Pass before collecting evidence.

| Field | Value |
| --- | --- |
| Test case ID / date and time (UTC+7) |  |
| Tester / reviewer |  |
| Frontend/backend branch and commit / migrations |  |
| Environment URL and data type (integrated or mock) |  |
| Test accounts and request/application/engagement IDs (PII redacted) |  |
| Steps actually performed and input data |  |
| Actual outcome / HTTP status / relevant database records |  |
| Screenshots, logs, video, or CI link |  |
| Pass / Fail / Blocked; bug ID if Fail |  |

**E4 completion criteria:** E4-01 through E4-13 have results and evidence from the integrated build. Every outstanding Fail has a bug report and owner. Mock results do not replace integrated evidence. Tuition request creation and applicant-selection tests belong to E3.
