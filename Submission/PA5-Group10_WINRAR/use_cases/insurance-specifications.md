# Schedule Reporting, Insurance and Transactions — Use-Case Specifications
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

**Scope:** UC-17 (including UC-17a, UC-17b and UC-17c), UC-18, UC-19, UC-21 and UC-22, owned by Nguyễn Thúy Hiền. This deliverable documents schedule reporting and post-trial decisions, Transactions, brokerage fees, deposits, insurance, support claims and Admin refunds. The **Thông báo lịch học** form and reporting flow belong to Nguyễn Thúy Hiền's UC-17a; an entry point passes the authorized class context to that flow. Recorded first-trial times and assignment outcomes are integration inputs to the financial flows. This revision aligns with the [Use-Case Model, §§3 and 5.4](use_case_model.md) and [Vision Document, §§5.1.3–5.1.7 and 5.2.2](../vision_document/vision_document.md).

**Artifacts:** [Schedule-reporting HTML prototype](prototype-schedule-report.html), [Insurance HTML prototype](prototype-insurance.html), [screenshot catalog below](#prototype-and-screenshot-catalog), [shared UI/UX standards](../share-ui-ux-guidelines/shared-ui-ux-guidelines.md). Insurance screenshots are in `../images/insurance/`; schedule-reporting screenshots are in `../images/schedule-report/`.

## UC-17 / CONF-01 · Report Schedule & Confirm Class Assignment
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

**Actor:** Verified Tutor for the selected class. The Learner receives recorded schedule and assignment outcomes; Admin handles disputes under UC-22.

**Description:** UC-17 groups three conditional actions after UC-16 selects a Tutor: report the applicable teaching schedule (UC-17a), confirm postpaid continuation and settle the full brokerage fee (UC-17b), or cancel the postpaid match with a reason (UC-17c). Selection alone does not assign the class. UC-18 owns payment reconciliation and the resulting assignment/deposit-return state; UC-16 owns reserve-pool closure or learner-authorized reopening.

**Preconditions:** The Tutor is verified and authorized for the selected match. The committed payment plan and current engagement state determine which action is available. Schedule reporting requires the verified fee or postpaid deposit and released contact details; the post-trial decision additionally requires a recorded first-trial end.

**Basic flow:** Open the selected class, show its committed payment plan and current status, then offer only the applicable UC-17a reporting or UC-17b/UC-17c post-trial decision. Persist the selected action through its owning flow and display the resulting recorded status. Do not treat a submitted schedule, an opened QR or a continuation click as proof of full fee settlement or assignment.

**Alternative flows:** Prepaid fixed classes retain the posted schedule and have no UC-17a report. If payment/contact release or a recorded trial end is missing, withhold the dependent action and show the current status. An expired or disputed post-trial window follows UC-18/UC-22 without silently restarting a deadline.

**Postconditions:** UC-17a records the report, UC-17b may lead to assignment only after UC-18 verifies timely full payment, and UC-17c records cancellation with a reason. These outcomes remain separate in the audit history.

## UC-17a / CONF-02 · Report Teaching Schedule & First Trial Date
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

**Actors:** Verified Tutor; Learner receives the recorded-schedule notification.

**Description:** After the Tutor selects **Thông báo lịch học** in the source feature, open a dedicated page titled **Thông báo lịch học** for the same authorized class. For both prepaid and postpaid flexible classes, **Lịch học hàng tuần** collects each weekly weekday and its start/end time. Postpaid classes additionally report the first-trial date and start/end time so that the post-trial 24-hour decision window has a recorded anchor. Every editable time is selected in 15-minute increments (:00, :15, :30, :45); the service rejects off-grid values. The first trial is a normally paid teaching session.

**Preconditions:** The Tutor is authorized for the selected class; the applicable prepaid fee or postpaid deposit has been verified and Learner contact details released. Read the committed payment plan, schedule mode, purchased sessions/week, published availability, existing fixed schedule and payment timestamps from the owning modules. Opening this page does not restart a deadline or verify payment.

**Applicable cases:**
- **Prepaid + fixed:** Keep the posted schedule. No repeat report, report button or reporting deadline is required; display **Không áp dụng** rather than a missing-data error if this destination is opened directly. No trial fields apply.
- **Prepaid + flexible:** Report each weekly teaching weekday with its start and end time by `fee_paid_at + 24 hours`. No trial date/time fields apply.
- **Postpaid + fixed:** Keep the posted weekly schedule read-only. Report the first-trial date, start and end time by `deposit_paid_at + 24 hours`.
- **Postpaid + flexible:** Report each weekly teaching weekday with its start and end time, plus the separate first-lesson date, start and end time by `deposit_paid_at + 24 hours`.

**Basic flow:**
1. From **Thông báo lịch học**, open the reporting page with the original class context. Display class ID/title, Learner, committed payment plan, schedule mode, verified payment and applicable reporting deadline in Vietnam time.
2. For a flexible class, render **Lịch học hàng tuần** with a reference box showing the Learner's published availability windows (**Khung giờ rảnh người học đã đăng**) alongside the agreed session duration (**Thời lượng mỗi buổi**), plus exactly the recorded purchased number of sessions/week: two sessions produce **Buổi thứ 1–2**, three produce **Buổi thứ 1–3**. Selecting a start time automatically suggests the matching end time (`start + session_duration_minutes`, while allowing explicit 15-minute adjustment). The number of published availability windows does not determine the number of fields. This is not a limit of two or three sessions in the production contract; those counts are the current prototype fixtures.
3. Each required **Buổi thứ N** control initially displays **Chọn thứ**. Opening it lists the weekdays from the Learner's published availability windows. When `available_weekdays.length >= sessions_per_week`, weekdays already chosen in other sessions are disabled and labeled **Đã chọn** so every weekly session lands on a distinct weekday; only when `available_weekdays.length < sessions_per_week` (valid under `UC-14b` capacity) may another session reuse a weekday provided its time range fits non-overlappingly inside an available window on that weekday. Selecting an option updates the field and closes the list. For every flexible class, each selected weekday also requires a weekly start and end time.
4. For a fixed class, display the original weekly weekdays read-only; do not ask the Tutor to enter it again. For a postpaid class, additionally require the first-trial calendar date, start and end time; the actual first-lesson date is independent of the agreed weekly schedule (for example Sunday first lesson, then Tuesday/Thursday weekly classes). Display hours in 24-hour format without a visible timezone suffix. The postpaid flexible weekly schedule records both weekdays and start/end times; the fixed schedule remains read-only. Do not compare the first-trial clock times against a hardcoded weekly time range. Preserve the separately agreed lesson duration for the first trial and fee calculation. These first-lesson fields remain separate from the recurring weekly day/time fields.
5. Select **Kiểm tra thông tin**. Validate applicable required fields and show a summary of weekly weekdays and, for postpaid, the first-trial date/start/end. **Chỉnh sửa** returns to the populated form without losing selections.
6. Select **Gửi thông báo lịch học**. After successful persistence, record the report for the class, notify the Learner without requiring another Learner confirmation click and return its recorded schedule to UC-11. Show the saved result; do not show success before the owning service accepts the report. This operation does not settle a fee or independently change assignment/continuation status.

**Alternative flows and validation:**
- **17a-A1 · Missing, duplicate weekdays, or overlapping/duplicate time slots:** Require one scheduled entry per purchased weekly session. When `available_weekdays.length >= sessions_per_week`, enforce distinct weekdays across all sessions (marking already-chosen weekdays **Đã chọn** in the picker and rejecting duplicate weekdays). Only when `available_weekdays.length < sessions_per_week` are multiple non-overlapping lesson slots on the **same weekday** permitted (within published availability windows and with uniform duration); always reject missing entries, overlapping time ranges on the same day, or duplicate identical time slots. Identify the field needing correction and keep the other selections.
- **17a-A2 · Invalid schedule times:** For postpaid, require a first-trial date and both times, end after start, and consistency with agreed teaching terms. For all flexible classes, require a valid start/end time for every weekly session, with end after start and duration matching the agreed session duration. Keep the recorded duration for fee calculation.
- **17a-A3 · Not applicable:** Prepaid fixed classes use the existing schedule and **Không áp dụng** deadline; do not classify this as incomplete source data.
- **17a-A4 · Missing source data, unverified payment or expired reporting window:** Do not invent a deadline or allow a new reporting period from page load. Explain the unavailable prerequisite or expired window and route to the owning payment/support flow. In production, verify authorization and deadline again on submit. When the applicable reporting deadline is missed and reporting remains required, queue an overdue-report reminder alert (In-App Notification Bell + Email) to the responsible Tutor pointing to `/tutors/schedule` (prepaid fixed classes receive no report reminder); retry failed email delivery independently without altering schedule or payment state.
- **17a-A5 · Save failure or duplicate submission:** Preserve the form, allow retry and prevent repeated submissions while saving. A failed save must not create a success notification or a new report.
- **17a-A6 · Change after submission:** Do not provide unilateral schedule editing/cancellation. Direct correction requests to Admin support with a reason and retain the original report history.

**Shared UI requirements:** Reuse the shared **Inter** typography, shared tokens/header, the 1,200 px outer container and 720 px form width. Each day selector has a visible required label, an expanded state and keyboard support: Enter/Space or ArrowDown opens, arrow keys/Home/End move, Enter/Space selects, Escape closes and restores trigger focus, and leaving the picker closes it without trapping focus. Show the selected weekday as text. Keep meaningful labels/options at the shared type sizes and the controls usable on mobile.

**Traceability clarification:** Every flexible weekly report includes a weekday and time range for each session. The first-lesson date and time range remain separate and mandatory for postpaid classes. The HTML is a local interaction preview using sample class/payment records and in-memory submission. It does not implement real source-feature routing, payment callbacks, persistence or notification delivery.

### Schedule-reporting screens and selector examples
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền
Open [the reporting prototype](prototype-schedule-report.html). The review controls below the footer switch payment/schedule scenarios and the three-session fixture; these controls are hidden in report screenshots.

**Weekday selector detail:** lists all weekdays from the Learner's published availability windows inside **1. Lịch học hàng tuần** alongside **Khung giờ rảnh người học đã đăng** and the agreed session duration badge, auto-suggests matching end times (`+ session_duration`), disables already-chosen weekdays as **Đã chọn** when `available_weekdays.length >= sessions_per_week`, and rejects duplicate or overlapping time slots on the same weekday.

![Weekly schedule — weekday selector list](../images/schedule-report/weekday-picker-detail.png)

#### Postpaid · flexible schedule · 3 sessions/week


![Postpaid · flexible schedule · 3 sessions/week — desktop](../images/schedule-report/postpaid-flexible-3-desktop.png)

![Postpaid · flexible schedule · 3 sessions/week — mobile](../images/schedule-report/postpaid-flexible-3-mobile.png)


#### Postpaid · flexible schedule · 2 sessions/week


![Postpaid · flexible schedule · 2 sessions/week — desktop](../images/schedule-report/postpaid-flexible-2-desktop.png)

![Postpaid · flexible schedule · 2 sessions/week — mobile](../images/schedule-report/postpaid-flexible-2-mobile.png)


#### Prepaid · flexible schedule


![Prepaid · flexible schedule — desktop](../images/schedule-report/prepaid-flexible-desktop.png)

![Prepaid · flexible schedule — mobile](../images/schedule-report/prepaid-flexible-mobile.png)


#### Postpaid · fixed schedule


![Postpaid · fixed schedule — desktop](../images/schedule-report/postpaid-fixed-desktop.png)

![Postpaid · fixed schedule — mobile](../images/schedule-report/postpaid-fixed-mobile.png)


#### Prepaid · fixed schedule · Not applicable


![Prepaid · fixed schedule · Not applicable — desktop](../images/schedule-report/prepaid-fixed-desktop.png)

![Prepaid · fixed schedule · Not applicable — mobile](../images/schedule-report/prepaid-fixed-mobile.png)


#### Open weekday selector for session 1


![Open weekday selector for session 1 — desktop](../images/schedule-report/choose-day-1-desktop.png)

![Open weekday selector for session 1 — mobile](../images/schedule-report/choose-day-1-mobile.png)


#### Open weekday selector for session 2 · previously chosen weekday disabled


![Open weekday selector for session 2 · previously chosen weekday disabled — desktop](../images/schedule-report/choose-day-2-desktop.png)

![Open weekday selector for session 2 · previously chosen weekday disabled — mobile](../images/schedule-report/choose-day-2-mobile.png)


#### Open weekday selector for session 3 · previously chosen weekdays disabled


![Open weekday selector for session 3 · previously chosen weekdays disabled — desktop](../images/schedule-report/choose-day-3-desktop.png)

![Open weekday selector for session 3 · previously chosen weekdays disabled — mobile](../images/schedule-report/choose-day-3-mobile.png)


#### All weekdays selected for 3 sessions


![All weekdays selected for 3 sessions — desktop](../images/schedule-report/weekly-days-selected-desktop.png)

![All weekdays selected for 3 sessions — mobile](../images/schedule-report/weekly-days-selected-mobile.png)


#### Review schedule before submitting


![Review schedule before submitting](../images/schedule-report/review-desktop.png)


#### Recorded schedule result · simulated


![Recorded schedule result · simulated](../images/schedule-report/submitted-desktop.png)


## UC-17b / CONF-03 · Confirm Class Continuation & Settle Fee
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

**Actor:** Verified Tutor with a selected launch-postpaid match. UC-18 verifies the fee; UC-16 records assignment and closes reserve applications after verified full settlement.

**Preconditions:** The 100.000 VND deposit was verified, contacts were released, and UC-17a recorded the first-trial end. The postpaid commitment remains eligible, and the Tutor has not already cancelled or completed a continuation decision.

**Basic flow:**
1. By `first_trial_end_at + 24 hours`, the Tutor reviews the committed 35% brokerage fee, separate deposit and continuation deadline, then confirms continuation and opens the full-fee SePay QR. Confirmation and QR opening are recorded; neither alone assigns the class.
2. UC-18 gives that QR its full 15-minute payment window from creation. Reopening the same attempt does not reset its expiry. The Tutor pays the full fee without deducting the deposit.
3. UC-18 verifies the bank-recorded transfer amount, reference and completion time. Only eligible full payment completed within the QR window records the settled fee and Assigned outcome, closes/emails reserve applicants through UC-16 and creates the separate 100.000 VND deposit-return obligation due within 24 hours of verification.

**Alternative flows:** If the Tutor does not confirm/open the QR by the post-trial deadline, or no qualifying payment is verified within an opened session, retain the original times and follow UC-18's default, uncertain-result and late-transfer branches. An unresolved bank result is not success or an automatic forfeiture. A timely UC-17c cancellation is a separate action.

**Postconditions:** Successful continuation is recorded as Assigned only after verified full settlement. Admin later transfers an owed deposit manually and records its reference/private proof under UC-18; UC-17b does not execute that outward transfer.

## UC-17c / CONF-04 · Cancel Class Assignment with Reason
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

**Actor:** Verified Tutor with a selected launch-postpaid match.

**Preconditions:** UC-17a recorded the first-trial end, and the Tutor can still act within the post-trial decision window. No completed full-fee assignment or duplicate cancellation supersedes this action.

**Basic flow:**
1. By `first_trial_end_at + 24 hours`, the Tutor chooses not to continue and supplies a mandatory reason. Show the affected class and clarify that cancellation does not itself decide the deposit's fate.
2. Record the cancellation and reason once. Revoke the Tutor's access to released Learner contact details for the cancelled match. Preserve the trial, payment and reason history for Admin review under UC-21/UC-22.
3. Determine forfeiture or return of the separate deposit only after the applicable cause and bank records are reviewed. A Learner-caused claim requires evidence or a verified Admin parent-contact record. Reopening the class or choosing a reserve Tutor requires the Learner's preference and UC-16 handoff.

**Alternative flows:** Missing reason blocks submission. A concurrent continuation/payment result or uncertain bank record requires refreshing the match before a cancellation decision; do not create a second exclusive assignment or erase an on-time payment. A missed 24-hour decision window follows UC-18's expiry/default process rather than a backdated Tutor cancellation.

**Postconditions:** The Tutor's refusal and reason remain auditable; contact access is revoked for a cancelled match. Deposit disposition, refund and recruitment reopening remain separate decisions.

## UC-18 / FEE-01 · Settle Brokerage Fee via SePay
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

**Actors:** Verified Tutor, Learner, authorized Administrator for exceptions, and SePay for incoming payment QR codes and reconciliation. SePay supplies the inbound QR using TutorBridge's configured receiving bank account, amount and payment reference, with webhook notifications and transaction lookup for reconciliation. A QR image alone does not execute or verify a transfer; Administrators handle outgoing returns separately.

**Description:** The selected Tutor settles the applicable brokerage fee. During the launch promotion, postpaid requires a separate deposit before contact release, then continuation confirmation and opening of the full 35% fee QR by the reported trial end plus 24 hours. Every opened payment session has a full 15 minutes from QR creation. The Learner pays no brokerage fee.

**Preconditions:** The Tutor is signed in, verified, selected under UC-16 and authorized for the match. Selection is not assignment. The request records tuition per session, sessions per week and one agreed session duration, with a fixed recurring schedule or flexible availability. Flexible availability windows are not the number of lessons purchased. Agreed teaching terms must match the displayed fee basis or be agreed and recalculated before payment. The initial fee/deposit precedes UC-17a reporting; the recorded postpaid first-trial end is needed for the later continuation window. The Tutor has a registered, verified payout account for any deposit return.

**UC-16 selection email handoff:** After an Administrator selects a Tutor, UC-16 records `candidate_selected` and the selected Tutor receives an email identifying the class, the four-week tuition estimate (`tuition per session × sessions/week × 4`), eligible fee plan(s), each applicable payable amount and the deadline `selected_at + 24 hours` to open the initial QR. This email does not state that the class is already assigned or that payment succeeded. UC-16 supplies the selected match and committed quote; UC-18 supplies the fee-plan amounts and payment deadline; X5 delivers the email separately so a mail failure cannot undo selection.

### Fee policy and launch eligibility
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Policy | Eligible period or condition | Brokerage fee | Deposit and contact release |
|---|---|---|---|
| Launch prepaid | 01/12/2026 00:00 inclusive to 01/02/2027 00:00 exclusive, Asia/Ho_Chi_Minh | 30% of first-month tuition, paid before contact release | No postpaid deposit. Release contact only after the full fee is reconciled and the match is still eligible. |
| Launch postpaid | The full 100.000 VND deposit is received during the launch period and is subsequently reconciled | Full 35% of first-month tuition, due after the Tutor confirms continuation | Collect the separate 100.000 VND deposit before releasing learner contact information. It is not an installment of the 35% fee. |
| Standard prepaid | New plan commitments from 01/02/2027 00:00, Asia/Ho_Chi_Minh | 35% of first-month tuition, paid before contact release | No postpaid option or postpaid deposit for a new commitment. |

- Launch availability is a platform launch period, not two months from each Tutor's registration or each class posting. The launch window covers December 2026 and January 2027.
- A launch-postpaid match whose deposit was received within that window keeps its 35% postpaid plan even if its first lesson, confirmation, payment or deposit return occurs after the window ends. Apply the verified bank receipt timestamp when reconciliation is delayed across the cutoff. A plan selection or unpaid QR alone does not reserve promotion eligibility.
- A previously settled launch-prepaid fee remains at its recorded 30% rate; do not retrospectively charge another 5%. An unpaid launch quote does not authorize new 30% prepaid or postpaid commitments after the cutoff. An expired quote must be refreshed and accepted before a new payment; a transfer against an ineligible/expired quote is reconciled for Admin review, not silently converted into another plan.
- Store the policy version, applicable rate, agreed lesson price, weekly lesson count, quoted tuition, quoted fee and qualifying payment timestamps on the match. Do not change an already committed plan or a payment obligation because the promotion ends or listing prices later change. A disputed quote goes to Admin review.
- Four-week monthly tuition = tuition per session × sessions/week × 4. Brokerage fee = applicable commission rate × that four-week estimate. Show tuition per session, purchased frequency, agreed duration, applicable rate and payable amount before payment.
- Example: 400.000 VND/session × 2 sessions/week × 4 = 3.200.000 VND per four weeks. The brokerage fee is 960.000 VND at 30% or 1.120.000 VND at 35%. Launch postpaid requires a separate 100.000 VND deposit plus the full 1.120.000 VND fee; the deposit is not deducted from the fee.

### Authoritative timestamps and deadlines
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

All times use Asia/Ho_Chi_Minh (UTC+7). Bank-recorded successful completion and application reconciliation are separate events.

| Timestamp | Definition and required behavior |
|---|---|
| `selected_at` | Time UC-16 records the Administrator's selection. Email the selected Tutor the class ID, monthly tuition basis, eligible plans, initial amount payable and deadline to open payment. Other applicants remain Pending. |
| `initial_payment_open_due_at` | `selected_at + 24 hours`. Open the initial prepaid-fee or deposit QR within this period. Selection alone neither releases contacts nor records Assigned. |
| `qr_created_at` / `payment_due_at` | Each created QR session has a full 15 minutes: `payment_due_at = qr_created_at + 15 minutes`. This also applies to initial prepaid fees and deposits. Opening near the end of the 24-hour opening window still grants all 15 minutes; displaying or checking the same session does not restart it. |
| `bank_completed_at` | Trusted bank-recorded successful completion of the full required transfer to the correct recipient/reference. It is on time when completed within that QR's 15-minute session. Starting or scanning before expiry is insufficient if bank success is recorded afterward. |
| `payment_reconciled_at` | When the application verifies the actual recipient, reference, full amount and bank completion time. A delayed notification/reconciliation neither extends the expired session nor makes an on-time transfer late. Assignment and contact release wait for verification. |
| `fee_paid_at` / `deposit_paid_at` | Bank-recorded successful receipt of the verified prepaid fee or separate deposit. These anchor initial schedule-reporting deadlines, not the selection time or later report click. |
| Initial reporting due | Prepaid flexible: weekly teaching weekdays and start/end times by `fee_paid_at + 24 hours`; prepaid fixed: retain the posted schedule, no repeat report. Postpaid fixed/flexible: report first-trial date/start/end by `deposit_paid_at + 24 hours`, adding the official recurring weekday/time schedule for flexible requests and retaining the posted schedule for fixed requests. Reporting follows verified payment/contact release and occurs before the trial. |
| `first_trial_end_at` / `continuation_due_at` | End of the postpaid first trial recorded under UC-17a, then `continuation_due_at = first_trial_end_at + 24 hours`. Initial reporting and the post-trial decision are separate windows. |
| Post-trial fee opening | By `continuation_due_at`, record continuation and open the full 35% fee QR through UC-17b, or cancel with a mandatory reason through UC-17c. Its payment deadline is the fee QR's actual `qr_created_at + 15 minutes`, not the confirmation click or end of the 24-hour window. |
| `deposit_return_due_at` | Verification of timely full postpaid fee receipt + 24 hours. Return the separate 100.000 VND to the Tutor's registered, verified payout account within this period. |

**Timing examples:** A QR created at 10:00 expires at 10:15. Bank-recorded success at 10:14 with application reconciliation at 10:16 is on time; bank success at 10:16 is late. In both cases the session ended at 10:15. If the initial QR is opened 23 hours 59 minutes after selection, it still has a full 15-minute session. If a trial ends 05/12/2026 at 19:00 and the continuation fee QR is opened 06/12 at 18:59, its deadline is 19:14. If timely full fee receipt is verified at 19:20, the normal deposit return is due by 19:20 the next day.

### Basic flow: launch-postpaid plan
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

1. From the selected match and payment-request email, the Tutor opens **Phương án phí nhận lớp**. Show the fee basis/unit, plan eligibility, full 35% fee, separate 100.000 VND deposit, selected-at + 24-hour initial QR-opening deadline and full 15-minute payment session. State that postpaid has a first trial at normal tuition; prepaid has no trial.
2. The Tutor selects **Trả sau 35% · Cọc 100.000 ₫**, reviews the payout account and opens the deposit QR by `initial_payment_open_due_at`. Record its creation time, exact amount/reference and 15-minute expiry. Keep protected learner contacts locked until eligible full deposit receipt is verified.
3. The Tutor completes the deposit transfer within its 15-minute session. Verify bank success, amount/reference and pilot eligibility; record the held deposit and policy snapshot once, issue the in-app receipt and queue a payment-receipt email to the paying Tutor, then release authorized contacts. Do not record Assigned or close/email reserve applicants: they remain Pending throughout the trial. A screenshot or **Tôi đã chuyển tiền** button cannot unlock contacts.
4. After contact release, initial reporting follows UC-17a: report the first-trial date/start/end within `deposit_paid_at + 24 hours` for both schedule modes, with the recurring schedule also reported when flexible. The trial takes place at normal tuition. Its recorded end starts the separate 24-hour continuation/cancellation window. No in-app trial booking wizard or Learner confirmation step is required.
5. By `continuation_due_at`, the Tutor confirms continuation and opens the full 35% fee QR under UC-17b, or cancels with a mandatory reason under UC-17c. Before confirmation, explain the full fee, separate deposit and payment deadline. The opened QR starts a full 15 minutes from its recorded creation. Retrying or reopening the same attempt does not reset it.
6. Show the full 35% amount, payment reference, exact QR-session expiry and countdown. The bank must record successful completion of the full transfer within those 15 minutes. The deposit is not subtracted. While the bank result is being verified, show **Chờ xác nhận thanh toán**, not a payment or assignment success.
7. Reconcile the full amount and bank completion time. Only verified eligible timely full payment records the settled brokerage fee and Assigned outcome through UC-16, closes the other Pending applications and emails assignment notices to reserve applicants. Issue the in-app receipt and queue a payment-receipt email to the paying Tutor after verification. A known learner refusal or support case remains available for Admin resolution.
8. Create an obligation to return the separate 100.000 VND deposit no later than `deposit_return_due_at`. Display **Chờ hoàn cọc**, the separate 100.000 ₫ amount, destination account and the exact return deadline. The destination is the Tutor's registered, verified payout account, not automatically the account that sent the deposit.
9. An Administrator transfers the deposit manually to the verified payout account, records the transfer reference and private proof, and marks **Đã hoàn cọc** only after confirming the actual transfer. Then queue a deposit-return completion email to the Tutor; approval or an attempted transfer alone must not trigger a completion email. Protect against duplicate returns. A qualifying later brokerage-insurance claim is processed separately under UC-19/UC-22.

### Alternative flows and exception handling
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

- **18-A1 · Prepaid plan.** During the pilot use 30%; new commitments from 01/02/2027 use 35%. Open the initial full-fee QR by selection + 24 hours; its full 15-minute session starts at QR creation. Only verified eligible timely full payment records Assigned, releases contacts and closes/emails reserve applicants. No trial or postpaid deposit applies. Fixed requests retain the posted schedule; flexible requests report weekly teaching weekdays and start/end times under UC-17a by `fee_paid_at + 24 hours`. A later eligible early stop follows insurance/support rules.
- **18-A2 · Deposit not paid, mismatched or ineligible.** Keep contacts locked and reserve applicants Pending until an eligible full deposit, completed within its session, is verified. A partial, mismatched, actually late or out-of-pilot transfer goes to transaction/Admin review. Generating a QR during the pilot does not itself establish postpaid eligibility; a valid pilot deposit retains postpaid terms even if the first lesson occurs later.
- **18-A3 · Payment opening expires, QR generation fails, QR expires or the result is uncertain.** Enforce the initial selection + 24-hour opening deadline and the separate post-trial end + 24-hour opening deadline through both periodic background sweeps and reactive sweeps on Tutor/Learner transaction, application, and booking reads and plan-commit / QR-open attempts. Once `selected_at + 24 hours` (or `open_due_at`) elapses with no active 15-minute QR session and no `received`/`matched` transfer, transition pending/open obligations to `expired`, cancel `class_engagements` to `cancelled`, mark `class_applications` as `closed_unselected`, pause class recruitment (`selection_expired`) awaiting Learner confirmation, dispatch role-separated expiry notifications, and withhold plan/QR payment actions across all Tutor views. Display the **24-hour payment-opening expiry notice** **exclusively** when a selected match expired before a valid payment session, matched/received transfer, contact release, or subsequent arbitration decision; engagements cancelled later (post-trial continuation expiry, Tutor non-continuation, or Learner-caused / Admin-arbitrated cancellation) must display cause-accurate Vietnamese headings, saved review/decision reasons, and deposit/insurance status instead of misattributing the cancellation to a 24-hour payment timeout. For an opened QR within its window, retain its full 15-minute session and original reference; when those 15 minutes expire without reconciliation, show **Chưa xác định kết quả thanh toán** and reconcile actual bank completion before classifying the transfer or inviting another transfer.
- **18-A4 · No continuation confirmation within 24 hours.** Confirm expiry only after authoritative deadline and payment checks (not merely a missing callback), notify **both** the selected Tutor (`selection_expired_cancelled_tutor` → `/applications`, explaining 24h payment-opening expiry) and the Learner (`selection_expired_cancelled_learner` → `/bookings`, stating only that the candidate missed the confirmation deadline and inviting recruitment reopening, **strictly omitting all Tutor brokerage fee and deposit amounts** per `NFR-11`) via both In-App Notification Bell and Email, and record the default against this Tutor/match. Apply the deposit/default decision after checking outstanding records. Reserve applications remain Pending without notifying reserves; hand the cancelled match to UC-16 without automatically reopening recruitment (reserves are notified only upon verified full-fee assignment).
- **18-A5 · Tutor opens the continuation QR but no on-time full fee is verified.** At session expiry stop automatic progression. Reconcile bank records before finalizing default: no qualifying timely full payment means deposit forfeiture and cancellation of this Tutor/match; a provider outage or missing callback remains pending verification. Later verification of a transfer completed on time permits the normal Assigned/deposit-return outcome. Checking later does not extend the original transfer session.
- **18-A6 · Fee actually received after its 15-minute deadline.** Keep the full transfer in **Thanh toán trễ · Chờ Admin xử lý** and link it to the original obligation. No automatic receipt of compliant settlement, deposit return or restoration of a canceled assignment follows from the late transfer. Admin reviews payment timing, the current assignment and the learner's willingness to continue through UC-22. Continued teaching can be reinstated only by an explicit authorized decision with the learner's agreement and an eligible match. The late-transfer decision also records how the received money is applied or refunded. A late transfer alone does not reverse a deposit forfeiture; a disputed Learner-caused cancellation is reviewed under 18-A8. Do not automatically reopen recruitment or displace another Tutor while deciding this exception.
- **18-A7 · Tutor chooses not to continue.** By trial end + 24 hours, UC-17c records a mandatory cancellation reason for center arbitration. Do not open a 35% fee merely because a cancellation reason was submitted. Keep financial disposition separate: unilateral Tutor refusal does not qualify for deposit return unless Admin verifies learner causation. If a payment already exists, retain it for the relevant transaction/insurance review. Reopening and selecting another Pending applicant follow UC-16 and the Learner's replacement preference.
- **18-A8 · Learner-caused cancellation or refusal.** The Learner or Tutor submits a support ticket under UC-21. For parent-fault deposit return, require supporting evidence or an Admin parent-contact record, verified by Admin. The Tutor's unsupported assertion is not a verified Admin record. Hold the disputed deposit during cause review; if verified, authorize its full return even if no brokerage fee was collected. If the 35% fee was already paid, assess it separately under 30-day insurance and count any delivered first lesson. If learner causation is rejected, record the actual Tutor/default outcome and reasons.
- **18-A9 · Reported trial canceled or a participant does not attend.** Refer the occurrence/cause dispute to UC-21/22. Do not treat an undelivered lesson as taught or deduct its tuition commission. Do not finalize Learner-caused deposit entitlement or default while the cause is actively under review. Keep the reported times and audit history; a support report does not itself reset an opening/payment deadline or create a replacement booking. Learner-caused cases use evidence or a verified Admin parent-contact record; Tutor-caused absence does not qualify for deposit return.
- **18-A10 · Partial, overpaid, wrong-reference or duplicate transfer.** Reconcile against the intended obligation and show the verified amount. A partial or mismatched transfer is not full 35% settlement; route exceptions to Admin. Duplicate provider callbacks create no additional receipt, settlement or deposit return. Record excess/duplicate money separately for reconciliation; never silently count it as a second fee.
- **18-A11 · Deposit payout fails or its result is uncertain.** Keep **Chờ hoàn cọc** or **Hoàn cọc chưa xác định**, retain the original outward-transfer reference and reconcile before retry. Escalate a failed/overdue payout to Admin; do not mark it successful, move the original due time forward or send a duplicate refund to hide a failure. Verify that the destination is the Tutor's authorized payout account and record any authorized correction.
- **18-A12 · Missing/changed quote or lost access.** Withhold a new payment until the participant, amount, plan and assignment are verified. Ask the Tutor to review a legitimately revised quote rather than changing the amount after confirmation. An expired session or another person's payment reference never exposes contact or payment data.
- **18-A13 · Notification fails.** Preserve the verified deposit, payment, default or refund result and its receipt/status in **Giao dịch** and in the **In-App Notification Bell** (`public.user_notifications`). Retry outbound email delivery separately (up to maximum attempts with exponential backoff before marking `'abandoned'`); it must not repeat the transfer, alter a deadline or change the recorded cause.

### PA5 Dual-Channel Notifications, Exception Copy & Admin/Tutor Surface Refinements
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền
- **Dual-Channel Persistence (`28` Templates & `X5` Email Delivery):** Across the platform's `28` notification templates (`notifications.py`), all `UC-16` (`candidate_selected`, issued by Administrator), `UC-17a` (`schedule_report_submitted`, `schedule_report_overdue`), `UC-18` (`payment_receipt`, `class_assigned_reserve_closed`, role-split `selection_expired_cancelled_tutor`/`_learner`, `payout_completed`), `UC-21` (`ticket_submitted`), and `UC-22` (`arbitration_decided`, `payout_completed`) events enqueue simultaneously to `public.user_notifications` (In-App Bell) and `public.email_notifications` (`multipart/alternative` HTML + plain-text email dispatched via `SMTP+STARTTLS` or `Resend`, supporting `DISABLE_BACKGROUND_SWEEP=true` for immediate serverless Vercel dispatch). When an Administrator records a `UC-22` arbitration decision or clarification request, notifications are dispatched to **both** engagement participants (Tutor and Learner, using role-separated wording that omits Tutor brokerage fee and deposit details from Learner notifications); when a Learner closes an unassigned tuition request that still has pending Tutor applications, those pending applicants receive an in-app and email closure notice routed to **Ứng tuyển của tôi**.
- **Vietnamese Exception Labels (`UX-01`):** Ledger `exception_reason` codes (`underpaid`, `overpaid`, `wrong_reference`, `late`, `duplicate`, `unknown`) must render exclusively with standardized Vietnamese labels in customer-facing VietQR and Admin queues/details.
- **Admin Payout Account Verification & Full Beneficiary Visibility (`UC-18` / `UC-22`):** Administrators review pending Tutor refund/payout bank accounts inside the **Tài khoản nhận hoàn của gia sư** sub-tab on **Quản trị giao dịch** (`Giao dịch` menu), approving or rejecting (`Bị từ chối` with mandatory reason). Whereas Learner views never expose Tutor bank details and Tutor self-service views display masked `****last4`, authorized Admin transaction-monitor, refund-queue, case-detail, and manual-disbursement views must display the **full unmasked Tutor bank account number, bank name/code, and account holder name** so Administrators can verify and execute manual transfers accurately (using masked `****last4` only as a legacy fallback when no full account record exists). When a Tutor's active payout account is still awaiting verification (**Chờ duyệt**), Admin case-detail views still display its full unmasked bank name/code, account number, and holder name alongside a **Chờ xác minh tài khoản** warning and direct link to **Quản trị giao dịch** so an Administrator can verify the account before executing manual disbursement.
- **Admin Screen Separation & Simplified Tutor Transaction Header:** The top Admin menu keeps **Giao dịch** (page heading **Quản trị giao dịch**, preserving **Danh sách dòng tiền & nghĩa vụ** and **Tài khoản nhận hoàn của gia sư**) and **Tranh chấp và hoàn phí** (page heading **Bảo hiểm & tranh chấp**); both Admin screens keep **Làm mới dữ liệu** and omit the umbrella eyebrow label, umbrella description paragraph, and duplicate two-button view switcher without leaving blank header space. On the Tutor **Giao dịch** screen, display the **Giao dịch** title and **Làm mới** button directly above the category tabs, search/filter controls, and list items, omitting the introductory sentence and the four summary statistic cards (and their loading skeleton cards) while retaining all transaction data and rules.
- **Unambiguous Deposit vs. Brokerage Fee Status Badges (`UC-18` / `UC-22`):** Shared obligation status formatting (`getObligationStatusUi(kind, status)` in `insuranceStatus.ts`) renders unambiguous Vietnamese badges across Tutor transaction details and Admin transaction queues — **`Đã nộp tiền cọc`** for settled `postpaid_deposit` obligations and **`Đã thanh toán phí môi giới`** for settled `prepaid_fee` / `postpaid_fee` obligations — with responsive wrapping (`shrink-0 sm:whitespace-nowrap`) to prevent narrow-viewport wrapping glitches.
- **Readable Admin Queue & Case Metadata (`UC-22`):** Admin transaction monitor, dispute queue, and case detail views enrich cases via chunked lookups with `request_code`, `class_title` (and `tuition_request.title` on `AdminDisputeDetail` case detail views), `tutor_name`, and `provider_transaction_id`, displaying **`Lớp học liên quan`**, **`Gia sư`**, and **`Mã giao dịch ngân hàng`** (with readable `#XXXXXXXX` fallback) instead of raw internal UUIDs.

### Financial boundaries and recorded outcomes
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Event | Deposit outcome | Brokerage fee and assignment outcome |
|---|---|---|
| Full 35% completed on time and verified | Return full 100.000 VND within 24 hours of verification | Record one settled fee and Assigned outcome; close/email reserve applicants through UC-16. |
| No continuation/payment opening by trial end + 24h, no qualifying dispute | Apply deposit default after authoritative checks | Cancel the selected Tutor/match, retain reserves and use UC-16 for Learner-authorized reopening. |
| Continuation QR opened, no qualifying on-time full payment | Forfeit after authoritative reconciliation, unless a Learner-caused case requires review | No automatic Assigned outcome; any actually late transfer is reviewed by Admin. |
| Verified Learner-caused cancellation, no fee paid | Return full 100.000 VND after Admin approval | No uncollected 35% fee is treated as a refund. Record delivered tuition sessions separately. |
| Verified Learner-caused cancellation, fee already paid | Return a still-held deposit once, or retain the existing completed return | Apply UC-19 to the paid brokerage fee; do not refund the deposit again as insurance. |
| Tutor declines or causes the no-show, without verified learner cause | Forfeit 100.000 VND | No automatic restoration or deposit return; any existing fee/transfer gets its own authorized review. |
| Fee received late | No automatic return or reversal of forfeiture | Admin reviews the late transfer and any reinstatement with the learner; no automatic assignment restoration. |

Deposit receipt, held amount, forfeiture decision, deposit-return obligation, outward-transfer attempts and brokerage-payment obligation are distinct records. At most one full deposit return and one recognized brokerage-fee settlement exist per match; a late settlement accepted by Admin retains its explicit exception label and original timestamps. A learner-cause dispute changes the entitlement only through an audited Admin decision; it cannot produce a second deposit return after one has already succeeded.

**Postconditions:** Verified eligible timely full prepaid payment records Assigned, releases contacts and closes/notifies reserves without a trial. A verified eligible postpaid deposit releases contacts and starts initial reporting while reserves remain Pending; it is not assignment. Postpaid timely full fee settlement, once verified, records Assigned and starts the independent deposit return. Payment-opening, 15-minute transfer, initial-reporting, post-trial decision and deposit-return deadlines remain separate. Disputes, defaults, late transfers and payout failures keep their actual money state and authorized next actor.

**Special requirements:** Use trusted bank-recorded successful completion to classify incoming SePay payments and server QR-creation times to define each 15-minute session. Because SePay webhook timestamps can be truncated to minute precision (`HH:MM:00`), validate the incoming transfer lower bound against the minute-floored QR creation time with a 2-minute tolerance buffer (`qr_created_floor = minute_floor(qr_created) - 2 minutes`) while keeping the upper 15-minute `payment_due_at` deadline strict. Store timezone-aware timestamps and display Vietnam time. Verify amount/reference/eligibility before Assigned, contact release and reserve notices. An Administrator performs the ordinary deposit transfer manually and records its reference and private proof before marking completion; QR generation or a scheduled job does not prove a completed refund. Duplicate callbacks, delayed reconciliation and notification retries must not repeat assignment, fee settlement or deposit return (NFR-07, NFR-11 and NFR-15).

**Interface behavior:** Use a feature-owned plan comparison/quote within the shared shell; the standard offer shows 35% prepaid only, while a grandfathered match shows its recorded postpaid eligibility. Identify every monetary line by type and unit; show both the full 35% fee and the separate deposit so no apparent 100.000 ₫ deduction is suggested. Explain contact locking before payment, show the current QR/reference and bank-copy controls, and expose the server-derived 24-hour/15-minute/return deadlines only where applicable. Across all three payment types (`postpaid_deposit`, `prepaid_fee`, and `postpaid_fee`), once reconciliation succeeds (`matched` or already `paid`), immediately hide the VietQR image, countdown timer, and non-production sandbox controls and render a centered paid-confirmation card (**Thanh toán tiền cọc thành công** for deposit; **Đóng phí nhận lớp thành công** for prepaid and postpaid fees) with transaction summary and navigation back to **Chi tiết giao dịch**. When an engagement is cancelled, render a cause-specific Vietnamese banner distinguishing 24-hour initial opening-window expiry, post-trial continuation expiry, and Learner/Admin-arbitrated cancellation (showing the saved decision/review reason and next steps) rather than showing the 24-hour payment-opening timeout message unconditionally. Distinguish the incoming bank receipt time from reconciliation time in transaction detail and late-transfer review. Unknown payment/return states retain a status-check link across permitted navigation; they do not trap the user on the QR screen or render **Đã thanh toán/Đã hoàn cọc** prematurely. A successful copy of bank information confirms only copying. Display an outgoing account's masked details and verified status with the authorized account-management route; changing that view does not amend an existing payout instruction silently.

**Prototype captures required:** Pilot and standard offers; protected contacts; per-session tuition and four-week fee basis; separate deposit and full fee; initial 24-hour opening deadline; prepaid/deposit 15-minute QR sessions; reported schedule context; postpaid continuation/payment deadlines; timely bank success with delayed application reconciliation; actual late transfer; Assigned/reserve-notification outcome; evidence or verified Admin parent-contact record; separate deposit return and insurance; pending/failed/uncertain manual transfers.

## UC-19 / FEE-02 · Claim 30-Day Insurance Refund
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

**Actors:** Verified Tutor. **Description:** A Tutor checks whether a Learner-caused early class stop or refusal to continue may qualify for a brokerage fee refund and submits one claim for review. A held-deposit return is a separate UC-18/UC-21 process.

**Preconditions:** The Tutor is signed in, owns the affected match/assignment and has an identifiable settled brokerage fee and official start date. A deposit alone or unapplied late/mismatched transfer is not a settled brokerage fee. Prepaid has no trial; the delivered first postpaid trial is paid normally and counts as an official taught session for the insurance calculation.

**Basic flow**

1. From the class/match or transaction, open **Bảo hiểm lớp học**. Show the official start date, coverage through 23:59 on its 30th following calendar day (Vietnam time), and settled fee/rate. The first delivered paid session anchors coverage; later fee verification or deposit return does not restart it.
2. The Tutor enters or reviews the date the class actually stopped, why it stopped, and the number of official lessons taught. TutorBridge checks the coverage date and shows any missing information.
3. If the dates and payment allow a claim, TutorBridge shows a preliminary estimate using the amount actually paid and the agreed rate per lesson. The estimate does not determine approval.
4. The Tutor selects **Gửi yêu cầu hoàn phí** and follows UC-21 to submit one ticket labeled **Hoàn phí bảo hiểm**. UC-22 verifies the facts and decides the outcome.

**Alternative flows**

- **19-A1 · Class canceled before its first official lesson.** If the assignment was confirmed, a fee was paid and zero official lessons were taught, show the full paid amount as a possible refund, subject to UC-22.
- **19-A2 · Stop date falls outside coverage.** Explain the deadline. The Tutor may still use the general UC-21 support route for a dispute. An insurance refund is not automatically authorized.
- **19-A3 · Payment or date cannot be verified.** Show what is missing. If no brokerage fee was collected, no amount can be refunded. Use UC-21 for help resolving a disputed payment or class record.
- **19-A4 · A claim already exists.** Open the existing ticket instead of creating another claim for a fee that already has an active or completed refund.
- **19-A5 · Learner refuses after the first paid lesson.** Admin verifies learner causation and actual taught sessions. Include the normally paid postpaid first trial in the deduction; do not count it as zero merely because it was called a trial. The fee refund and deposit return remain separate.
- **19-A6 · Deposit and insurance requests coexist.** Link the records for review but calculate them separately. A still-held 100.000 VND deposit follows UC-18; a deposit already returned cannot be included in another payout. Deposit-return proof requirements do not change the ordinary insurance form's optional-attachment rule.

**Postconditions:** The Tutor gets a preliminary result or one recorded support ticket. No money moves in this use case.

**Special requirements:** Coverage ends immediately before 00:00 on the calendar day after the last covered date, using Vietnam time. The last covered date is the official start date plus 30 calendar days. Example: first official lesson on 16/11/2026 at 19:00. Coverage runs through the end of 16/12/2026. A stop at 21:00 that day is in time; one at 00:00 on 17/12 is outside coverage. The date tested is when the class actually stopped. The request must also be submitted inside this same coverage window. Stopping within coverage does not grant extra days to submit afterward. A timely saved claim may be reviewed and paid after expiry; reconcile an uncertain request against its original server receipt before retry.

**Refund calculation:** Refund = settled fee − commission rate × sessions taught × agreed tuition per session, bounded between zero and the settled fee, where `sessions_taught` must be an integer between `0` and `sessions_per_week × 4` (the four-week brokerage coverage ceiling). Retain the settled 30%/35% rate. Deposit, forfeited deposit and already returned deposit are excluded. Estimates use reported facts and remain provisional; UC-22 verifies the final amount.

**Example:** First-month tuition is 250.000 ₫ × 2 lessons/week × 4 = 2.000.000 ₫; the settled postpaid 35% fee is 700.000 ₫. If two official lessons were actually delivered, including the first lesson called a trial, the insurance refund is 700.000 − (35% × 2 × 250.000) = **525.000 ₫**. If only the first lesson was delivered, the raw calculation is 612.500 ₫, rounded half-up to the nearest 1.000 ₫ as **613.000 ₫**. Any entitled 100.000 ₫ deposit return is a separate payment, never part of either insurance amount. Only verified amounts are transferred by UC-22.

**Interface behavior:** Display the first official lesson date, inclusive coverage end date with UTC+7, source settled fee/rate and separate deposit status before the claim fields. Allow the Tutor to enter the reported stop facts and taught count via the UI selector (`0..maxSessions`, where `maxSessions = sessions_per_week × 4`); the saved fee/rate are source information, not editable calculator inputs that change entitlement. Validate invalid dates/counts inline without losing valid input, and enforce the four-week taught-session ceiling (`0 <= sessions_taught <= sessions_per_week × 4`) across both the UI selector and the backend estimate/claim endpoints (`POST /api/transactions/{engagement_id}/insurance/estimate` and `POST /api/transactions/{engagement_id}/insurance/claim`), which reject values exceeding the ceiling with HTTP `422` rather than returning a `0 VND` estimate or accepting an out-of-range claim. Show the formula and **Ước tính hoàn phí · Chưa được duyệt** next to the estimated amount, including a zero result with its explanation. **Gửi yêu cầu hoàn phí** opens the prelinked UC-21 ticket instead of claiming a completed refund. Expired coverage or a missing settled fee explains eligibility and offers the existing support route; an existing claim links to its saved status rather than a duplicate form.

**Prototype captures required:** Coverage detail, in-coverage estimate, pre-start cancellation, expired coverage, missing or unpaid transaction, and existing claim link.

## UC-21 / DISP-01 · Submit Dispute / Support Ticket
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

**Actors:** Learner or Verified Tutor. A Tutor initiates an insurance claim through UC-19.

**Description:** A participant reports a first-lesson/class issue, such as a no-show, refusal to continue, deposit entitlement, late transfer or early class stop. Use a typed ticket so an insurance refund, deposit return and unapplied-transfer review do not become indistinguishable or duplicate payouts. An insurance claim opened from UC-19 and its support form produce one ticket.

**Preconditions:** The actor is signed in and authorized to access the relevant match, first lesson or transaction. Link the correct deposit, settled brokerage fee or late/unapplied transfer for that ticket type. An ordinary support report does not require a settled fee. A claim opened through UC-19 links the settled fee and affected match.

**Basic flow**

1. The participant opens **Gửi yêu cầu hỗ trợ**, enters from UC-19 or follows UC-17c cancellation. Display the ticket type and affected match/transaction. Learners and Tutors can report problems; cancellation/refusal is recorded with its reason for Admin arbitration, independently of the money outcome.
2. The participant selects a reason and writes the facts. UC-17c cancellation requires a reason. Insurance includes the stop date and sessions taught; its photos are optional. A parent-fault deposit claim requires evidence or an Admin parent-contact record, verified by Admin. Identify any supplied record without treating the submitter's own statement as an Admin verification.
3. Review and submit the type-specific information. Check ownership, linked transactions and duplicate claims; save a complete case as **Chờ thẩm định**. General support or ordinary insurance may be text-only. A deposit allegation without evidence or an Admin parent-contact record may request assistance/clarification, but is not evidence-complete or approved; show the actual review/clarification status and what is missing.
4. Show the saved ticket reference, status and next actor. Admin verifies occurrence, cause and any deposit entitlement. An actively disputed learner-cause deposit stays held for a decision. Filing a ticket alone does not approve a refund, reset payment deadlines or automatically reopen the class. Queue a ticket-acceptance confirmation email to the submitting participant with a protected status link after durable persistence; retry failed delivery independently without rolling back ticket creation.

**Alternative flows**

- **21-A1 · Attachment handling (step 2).** Show filenames and purposes. Invalid/failed uploads allow retry, replacement or removal while preserving prior valid files. General support/insurance can omit optional photos. Deposit-return entitlement still requires supporting evidence or an Admin parent-contact record verified by Admin; a missing photo alone is not decisive when that verified record exists.
- **21-A2 · Required details are missing (step 3).** Mark the field and retain valid text. The applicant can correct the form and retry.
- **21-A3 · Save result is unclear (step 3).** Check whether a ticket already exists and open its details before offering another attempt. An identical retry does not create another refund ticket.
- **21-A4 · Administrator requests clarification.** Open and supplement the same ticket with requested facts and evidence, or the appropriate Admin parent-contact record. Return a complete case to **Chờ thẩm định**. Keep general-support/insurance photos optional and deposit entitlement subject to Admin verification.
- **21-A5 · Session or access changes.** Request sign-in or deny access and keep the protected records hidden.

**Postconditions:** An authorized participant can find the submitted ticket and its status. A failed submission creates no partial ticket in the review queue.

**Special requirements:** Store attachments privately and associate them only with the intended ticket. Show evidence only to the authorized parties who need it for this case. Administrators review evidence supplied on the ticket and messages sent directly to the authorized Admin support channel; they do not inspect unrelated private chat history. Preserve bank event times and original deadlines when linking a payment dispute. An active learner-cause case needs an explicit verified outcome and cannot silently turn into either an approved refund or indefinite new payment eligibility.

**Interface behavior:** Show the selected ticket type and linked class/transaction at the top. Explain **Minh chứng không bắt buộc** for ordinary insurance/support, and the existing evidence requirement for a Learner-caused deposit-return claim; do not add a mandatory image field to every ticket. Review includes the full entered reason, stop date/count where applicable, evidence names/previews and affected monetary type. Use a linked error summary plus field errors for missing details; an invalid replacement keeps a prior valid attachment. After submission, display ticket reference, **Chờ thẩm định** or the recorded clarification state, next actor and return-to-list link. Keep the Admin's request/rejection reason and the permitted supplementation action inline after a toast disappears. Updating a ticket supplements that ticket, not a new refund claim.

**Prototype captures required:** Ticket-type selection; Tutor refusal with required reason; learner report to Admin; text-only insurance/support submission; deposit evidence or an Admin parent-contact record; optional/required attachment errors; pending deposit review; late-transfer reference; receipt/status and clarification/resubmission.

## UC-22 / DISP-02 · Arbitrate Dispute & Complete Manual Refund
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

**Actors:** Administrator, Learner for verification, and Verified Tutor as the affected party. SePay only reconciles incoming payments and does not execute approved outgoing transfers.

**Description:** The Administrator reviews the typed ticket, records the cause and financial disposition, and handles any approved transfer. This includes brokerage-insurance claims, evidence-based Learner-caused deposit returns, Tutor non-continuation and late-payment exceptions. An on-time postpaid fee payment creates the ordinary deposit-return obligation under UC-18 without a discretionary refund decision; an Administrator still transfers the deposit manually. For a reported class stop, the center asks whether the learner wants help finding a replacement Tutor.

**Preconditions:** The Administrator has review permission and the correctly linked ticket/transaction. Insurance requires a settled fee. Parent-fault deposit return requires a verified deposit, evidence or an Admin parent-contact record and a verified cause, but not a 35% fee that was never collected. Late-transfer review preserves the actual bank completion time and session expiry. Check existing return obligations/payouts before authorizing an exception.

**Basic flow**

1. Open **Tranh chấp và hoàn phí**, filter by ticket type and inspect the match, reported first-trial times, fee-policy snapshot, payment-opening/session deadlines, actual bank success/verification times, deposit, settled fee, previous payouts and supplied evidence/contact records.
   - The dispute queue and transaction ledger apply a keyword after 300 ms without typing or immediately on Enter. Clearing the keyword resets the search immediately. Older responses cannot replace the current records, count or feedback. For disputes, transactions and payout accounts, a failed list request shows an error with refresh available. Show empty or no matching records only after a successful response. A failed review keeps the loaded rows.
2. Contact the parent/Learner and review evidence or an Admin parent-contact record. Verify whether the first session was delivered, when lessons stopped, actual taught sessions, cause and whether the Learner wants a replacement. Record contact attempts and their outcome. Optional insurance photos are not an independent eligibility condition; parent-fault deposit return needs evidence or a contact record and Admin verification.
3. Decide the relevant branch: **insurance** uses UC-19 with the actual official-lesson count, including the first paid lesson; **Learner-caused deposit return** authorizes the full still-held/otherwise owed 100.000 VND once after verification; **Tutor-caused refusal/default** retains the deposit forfeiture and reason; **late transfer** records whether the fee can be accepted for continued teaching or must be handled as an unapplied/refundable amount. Keep these financial lines distinct. A deposit forfeiture can be reversed for subsequently verified learner causation; a Tutor's unilateral refusal or late transfer alone is not learner causation.
4. For a positive authorized refund, review its type, amount, source payment and verified payout account, enter the reason and approve. Record reviewer, time and decision; show **Đã duyệt · Chờ chuyển tiền** and queue role-separated decision notifications (In-App Bell and Email) to **both** the Tutor and the Learner after the decision is saved (always omitting Tutor brokerage fee and deposit details from Learner notifications). If a late-transfer exception restores continuation, first record the learner's agreement and verify that the match is still available and no incompatible replacement assignment exists. Preserve the original lateness, deadlines and prior cancellation in the audit; do not rewrite the bank timestamp or silently restore the class.
5. The Administrator transfers the approved refund or deposit return manually to the verified payout account, then records the bank transfer reference and private proof before marking **Đã hoàn tiền** or **Đã hoàn cọc**, as appropriate. Queue a separate completion email to the recipient Tutor only after the actual transfer is confirmed and recorded. Show the saved financial disposition. When all payment exception ledgers on an engagement are finalized (`completed` manual disbursement or `apply_or_close_no_refund` leaving zero open exceptions), automatically transition open `payment` `support_tickets` on that engagement to `resolved` (`no_payout`); and when a paused Postpaid `in_trial` engagement is cancelled without Learner reopen consent, lower the tuition request status to `available` (preserving recruitment pause flags) so the Learner can either reopen recruitment or explicitly close the request. Generating a SePay QR, approving a claim or scheduling work does not prove that an outgoing transfer was completed.

**Alternative flows**

- **22-A1 · More information is needed (steps 2–3).** Record missing facts and request clarification. If the center cannot contact the parent, retain **Chờ thẩm định** and its contact attempts. Do not reject ordinary insurance just for lacking an optional photo. Parent-fault deposit return requires evidence or an Admin parent-contact record plus verified cause, not necessarily an uploaded image in every case.
- **22-A2 · Reject or resolve without a transfer (steps 3–4).** Record the reason and queue role-separated decision notifications (In-App Bell and Email) to **both** the Tutor and the Learner after persistence (without leaking Tutor financial terms to Learners); do not send a payout-completion notification when no money is transferred. Show **Bị từ chối** for an actual rejection, with its saved participant-facing reason; do not use **Cần bổ sung** for a final rejection. Examples include a confirmed stop outside coverage or a case that falls outside the insurance policy. If the verified calculation is zero, explain that no transfer is due with **Đã xử lý · Không phát sinh hoàn tiền**, rather than claiming a completed transfer.
- **22-A3 · Another Administrator acts first or data changes (step 4).** Reload the latest ticket and recalculate where needed. Prevent duplicate decisions and transfers.
- **22-A4 · Transfer fails or is unconfirmed (step 5).** Keep the transfer pending or show the recorded failure without labeling it refunded. The Administrator checks the existing bank transfer attempt before retrying so a delayed success cannot lead to a second transfer.
- **22-A5 · Reopen class and reactivate reserve pool (after step 2).** If the former assignment can be closed and the learner agrees to reopen recruitment, record the consent and hand off to UC-16. UC-16 preserves and restores eligible pending reserve applications for another selection without a new submission and without emailing reserve applicants (reserves are notified only when verified full-fee settlement records Assigned). A default, missed deadline, Tutor refusal or claim does not itself reopen recruitment. Cancel only the affected Tutor's assignment, retain the learner's posting/history and let the learner choose whether to recruit again. Reopening and any late-payment reinstatement must be coordinated so two Tutors cannot hold the same exclusive assignment. The reopening decision is separate from the refund outcome.
- **22-A6 · Notification fails (step 5).** Keep the saved decision and transaction status visible and retry the notification without repeating the payment.
- **22-A7 · Queue load fails or Admin access is lost.** Show retry for a read failure and withhold protected data/actions when session or permission has been lost. Retain the authoritative ticket state on the server; do not keep private queue/detail content visible to an unauthorized session. Return through the shared sign-in/access flow and recheck the current record before any decision.
- **22-A8 · Severe Tutor violation (after step 3).** If verified case facts indicate a serious Tutor violation, on actionable tickets without an existing referral the Administrator opts in via an unchecked checkbox inside **Biên bản quyết định của quản trị viên** to reveal the violation summary input (`10–1,000` characters) and submit both the `UC-22` decision and an independent Admin-only referral (`source_ticket_id`, `tutor_account_id`, `reason_summary`) into **Hồ sơ đề xuất tạm ngưng** inside **Xác minh gia sư** (`UC-09.2`) together in one submission (with inline retry recovery preserving the typed summary if the referral request fails after the decision is saved). Keep pending referrals Admin-only and completely invisible to Tutors and Learners prior to a confirmed suspension in `UC-09.2`, where an authorized Administrator opens the linked `UC-22` ticket evidence and explicitly decides either **Tạm ngưng gia sư** or **Không tạm ngưng**. Do not automatically suspend a Tutor merely because a ticket was filed, a refund was issued, or a referral was submitted. Keep the UC-22 financial decision and the UC-09.2 suspension decision independently recorded and auditable.

**Postconditions:** Store the result and decision history. A refund is final only after the Administrator verifies the completed bank transfer and records its reference and private proof. If authorized reopening took place, the class and reserve applications follow the recorded state in UC-16.

**Special requirements:** Keep learner contact notes and submitted evidence private. The external transfer is conditional on approval and a positive amount. Maintain a record of approval, transfer attempts and notification results (NFR-07 and NFR-11).

For a failed normal deposit return, inspect the existing UC-18 obligation and payout attempt; do not create another 100.000 VND entitlement. For a verified Learner-caused event established after a default/forfeiture, record an explicit reversal and at most one deposit return. A late-payment review must state both the money's disposition and whether the assignment remains canceled or is reinstated with learner's agreement. Escalating a delayed payout never authorizes claiming that the original refund deadline was met when it was not.

**Interface behavior:** Reuse the Admin shell, shared filters/table components and detail-return behavior. Queue rows show record type, class/Tutor, text status and relevant amount; compare records in a labeled scroll region on small screens without moving the whole page sideways. Separate the participant-facing decision reason from private internal verification notes. Decision review identifies source transaction, verified amount, evidence and **unmasked Tutor payout destination details** (bank name/code, full bank account number, and account holder name); approval, outward transfer and recruitment reopening have separate permitted actions and feedback. Pending transfers stay **Đã duyệt · Chờ chuyển tiền** until the Administrator verifies the bank transfer and saves its reference and private proof. Exclude already-finalized (`completed`) exception ledgers from the Admin exception-ledger selector (`#exception-ledger-select`); when no eligible exception ledger remains, disable `approve_unapplied_payment_refund` (enforced on submit) and default open `payment` tickets to `no_payout`. A processed record reopens with only its saved result, reason, history, and any still-pending outward transfer completion control: hide **Biên bản quyết định của quản trị viên** on `resolved`/`closed` tickets (including `payment` tickets auto-resolved once all exceptions finalize), decided/approved/`completed` deposit refunds (showing manual transfer retry or completion controls only on `failed` outward transfers), and already-resolved payment exceptions, keep the unsubmitted suspension-referral input opt-in inside **Biên bản quyết định của quản trị viên** for actionable tickets (excluding clarification-only requests), hide unsubmitted referral forms once a ticket is `resolved`/`closed` (leaving any persisted referral record read-only, or offering inline retry only if a referral submission failed immediately after saving the decision), and open `rejected` deposit refunds without an active decision form by default until the Administrator explicitly invokes the forfeiture-reversal action. If another Admin acts first, retain safe unsent notes, load the latest record and ask for review before a still-eligible action; do not silently overwrite the decision or repeat the transfer. The learner's reopening choice and any late-payment exception remain explicit recorded decisions, not checkbox defaults.

**Prototype captures required:** Typed Admin queue and detail; learner contact/evidence and replacement preference; separate deposit and insurance amounts; late bank receipt versus on-time receipt reconciled late; late-payment decision with learner's agreement where reinstated; calculation review; approval pending transfer; refunded receipt; forfeiture/reversal audit; clarification/rejection; failed or uncertain payout and learner-authorized reopening handoff.


## Prototype and screenshot catalog
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

### Specification clarification captures
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

These fresh local-fixture captures show the related screens at desktop (1,440 px) and mobile (390 px) widths. The email screens show message content without sending mail. The UC-09 screen records a local handoff state without suspending a Tutor or creating a production UC-09 case. No real transfer occurs.

#### UC-16/UC-18 — Selected match and fee-plan context

[Open this scenario](prototype-insurance.html?case=18-B1)

**Desktop**

![Selected match and fee-plan context — Desktop](../images/insurance/spec-clarification-18-b1-desktop.png)

**Mobile**

![Selected match and fee-plan context — Mobile](../images/insurance/spec-clarification-18-b1-mobile.png)

#### UC-17b — Continuation and full-fee payment opening

[Open this scenario](prototype-insurance.html?case=18-B5)

**Desktop**

![Continuation and full-fee payment opening — Desktop](../images/insurance/spec-clarification-18-b5-desktop.png)

**Mobile**

![Continuation and full-fee payment opening — Mobile](../images/insurance/spec-clarification-18-b5-mobile.png)

#### UC-17c — Refusal with mandatory reason

[Open this scenario](prototype-insurance.html?case=18-A7a)

**Desktop**

![Refusal with mandatory reason — Desktop](../images/insurance/spec-clarification-18-a7a-desktop.png)

**Mobile**

![Refusal with mandatory reason — Mobile](../images/insurance/spec-clarification-18-a7a-mobile.png)

#### UC-18 — Completed deposit return

[Open this scenario](prototype-insurance.html?case=18-B9)

**Desktop**

![Completed deposit return — Desktop](../images/insurance/spec-clarification-18-b9-desktop.png)

**Mobile**

![Completed deposit return — Mobile](../images/insurance/spec-clarification-18-b9-mobile.png)

#### UC-22 — Admin cause/evidence review

[Open this scenario](prototype-insurance.html?case=22-B2)

**Desktop**

![Admin cause/evidence review — Desktop](../images/insurance/spec-clarification-22-b2-desktop.png)

**Mobile**

![Admin cause/evidence review — Mobile](../images/insurance/spec-clarification-22-b2-mobile.png)

#### UC-22 — Tutor refusal review, potential UC-09 referral

[Open this scenario](prototype-insurance.html?case=22-R1)

**Desktop**

![Tutor refusal review — Desktop](../images/insurance/spec-clarification-22-r1-desktop.png)

**Mobile**

![Tutor refusal review — Mobile](../images/insurance/spec-clarification-22-r1-mobile.png)

#### UC-22 — Recorded payout result

[Open this scenario](prototype-insurance.html?case=22-B5)

**Desktop**

![Recorded payout result — Desktop](../images/insurance/spec-clarification-22-b5-desktop.png)

**Mobile**

![Recorded payout result — Mobile](../images/insurance/spec-clarification-22-b5-mobile.png)

#### UC-16/UC-18 — Selected Tutor email

[Open this scenario](prototype-insurance.html?case=18-E1)

**Desktop**

![Selected Tutor email — Desktop](../images/insurance/spec-clarification-18-e1-desktop.png)

**Mobile**

![Selected Tutor email — Mobile](../images/insurance/spec-clarification-18-e1-mobile.png)

#### UC-18 — Deposit receipt email

[Open this scenario](prototype-insurance.html?case=18-E2)

**Desktop**

![Deposit receipt email — Desktop](../images/insurance/spec-clarification-18-e2-desktop.png)

**Mobile**

![Deposit receipt email — Mobile](../images/insurance/spec-clarification-18-e2-mobile.png)

#### UC-18 — Full-fee receipt email

[Open this scenario](prototype-insurance.html?case=18-E4)

**Desktop**

![Full-fee receipt email — Desktop](../images/insurance/spec-clarification-18-e4-desktop.png)

**Mobile**

![Full-fee receipt email — Mobile](../images/insurance/spec-clarification-18-e4-mobile.png)

#### UC-18 — Completed deposit-return email

[Open this scenario](prototype-insurance.html?case=18-E3)

**Desktop**

![Completed deposit-return email — Desktop](../images/insurance/spec-clarification-18-e3-desktop.png)

**Mobile**

![Completed deposit-return email — Mobile](../images/insurance/spec-clarification-18-e3-mobile.png)

#### UC-22 — Approved decision email, before transfer

[Open this scenario](prototype-insurance.html?case=22-E1)

**Desktop**

![Approved decision email — Desktop](../images/insurance/spec-clarification-22-e1-desktop.png)

**Mobile**

![Approved decision email — Mobile](../images/insurance/spec-clarification-22-e1-mobile.png)

#### UC-22 — Rejected decision email

[Open this scenario](prototype-insurance.html?case=22-E3)

**Desktop**

![Rejected decision email — Desktop](../images/insurance/spec-clarification-22-e3-desktop.png)

**Mobile**

![Rejected decision email — Mobile](../images/insurance/spec-clarification-22-e3-mobile.png)

#### UC-22 — Completed refund email

[Open this scenario](prototype-insurance.html?case=22-E2)

**Desktop**

![Completed refund email — Desktop](../images/insurance/spec-clarification-22-e2-desktop.png)

**Mobile**

![Completed refund email — Mobile](../images/insurance/spec-clarification-22-e2-mobile.png)

#### UC-22 → UC-09.2 — Severe-violation referral form (before sending)

[Open this scenario](prototype-insurance.html?case=22-A8)

Requires a mandatory `10–1,000` character violation summary (`Tóm tắt căn cứ vi phạm`) and submits an Admin-only referral into **Hồ sơ đề xuất tạm ngưng · Xác minh gia sư** without suspending the Tutor.

**Desktop**

![Severe-violation referral form — Desktop](../images/insurance/spec-clarification-22-a8-desktop.png)

**Mobile**

![Severe-violation referral form — Mobile](../images/insurance/spec-clarification-22-a8-mobile.png)

#### UC-22 → UC-09.2 — Persisted referral status & verification handoff (after sending)

[Open this scenario](prototype-insurance.html?case=22-A8b)

After sending, `YC-0142` persists the **Chờ xem xét tạm ngưng** status, sent summary, and timestamp while keeping the Tutor active until an Admin confirms suspension inside **Xác minh gia sư** via **Mở hồ sơ bên Xác minh gia sư**.

**Desktop**

![Persisted severe-violation referral status — Desktop](../images/insurance/spec-clarification-22-a8b-desktop.png)

**Mobile**

![Persisted severe-violation referral status — Mobile](../images/insurance/spec-clarification-22-a8b-mobile.png)

Open [prototype-insurance.html](prototype-insurance.html) directly in a browser. Its Tutor entry is **Giao dịch** → transaction detail → **Bảo hiểm lớp học** → request → review → ticket. Admin decisions use **Tranh chấp và hoàn phí**. No server, npm installation or login account is needed for this documentation prototype; keep it beside the existing `shared-ui/` directory so the team's stylesheet and bundled fonts load.

The footer's **Công cụ xem prototype** selector opens each case below. A case link sets that fixture directly. Service outcomes are explicitly simulated in reviewer controls; clicking an end-user payment check does not itself prove receipt. Screenshots hide reviewer controls. All names, evidence, bank references and amounts are fictional; the payment-code illustration is deliberately non-payable and is not a genuine bank transfer QR. No real payment, notification, stored claim or provider call occurs.

### Frontend alignment and validation
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

- Uses the team's existing `shared-ui/shared.css` and local Bridge Sans regular/bold assets unchanged. The supplied standards and all 32 shared reference images were reviewed.
- Uses the shared role-specific header, navigation, tokens, typography, controls, badges, alerts, dialogs, form widths and responsive behavior. Financial data and actions are withheld for unauthenticated or unauthorized fixtures.
- Review before submission, attachment validation/preview, safe retry, distinct pending/unknown/failed/refunded states, and separate approval versus Admin-confirmed transfer completion are demonstrated.
- The original catalog covers **107 cases and 214 PNGs** at desktop width 1,440 px and mobile width 390 px. Nine additional cases show email content and the UC-09.2 referral handoff (before and after submission); the affected captures above and in the Admin/Claim catalog were refreshed from the revised HTML.
- Coverage includes every named alternative in UC-18/19/21/22, their basic flows and common access/loading/error states. This is a finite inventory, not every possible combination of user, browser and service timing.
- Automated checks passed for interaction flows, font loading, missing images, JavaScript errors, horizontal overflow at the captured widths, representative 768/1,024 px layouts and 200% text enlargement of the insurance detail.
- Production identity, receipt timestamps, ownership, idempotency, durable storage and outbound payments require backend enforcement. This static prototype does not claim those integrations are implemented.

### How to review the images
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

Each case below displays its caption and desktop/mobile PNGs directly. Select an image to open its original full-resolution file. The case code matches the prototype selector; `TX-*` cases cover shared Transactions states. No Booking, chat, rating or AI screens are included here.

### Transactions — shared entry and access
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

#### TX-01 — Transaction list


**Source:** Shared §4. **Caption:** Transaction list.

[Open this scenario](prototype-insurance.html?case=TX-01)

**Desktop**

[![TX-01 — Transaction list — Desktop](../images/insurance/shared-tx-01-desktop.png)](../images/insurance/shared-tx-01-desktop.png)

**Mobile**

[![TX-01 — Transaction list — Mobile](../images/insurance/shared-tx-01-mobile.png)](../images/insurance/shared-tx-01-mobile.png)


#### TX-02 — Filter by type and status


**Source:** Shared §3. **Caption:** Filter by type and status.

[Open this scenario](prototype-insurance.html?case=TX-02)

**Desktop**

[![TX-02 — Filter by type and status — Desktop](../images/insurance/shared-tx-02-desktop.png)](../images/insurance/shared-tx-02-desktop.png)

**Mobile**

[![TX-02 — Filter by type and status — Mobile](../images/insurance/shared-tx-02-mobile.png)](../images/insurance/shared-tx-02-mobile.png)


#### TX-03 — No transactions


**Source:** Shared §10. **Caption:** No transactions.

[Open this scenario](prototype-insurance.html?case=TX-03)

**Desktop**

[![TX-03 — No transactions — Desktop](../images/insurance/shared-tx-03-desktop.png)](../images/insurance/shared-tx-03-desktop.png)

**Mobile**

[![TX-03 — No transactions — Mobile](../images/insurance/shared-tx-03-mobile.png)](../images/insurance/shared-tx-03-mobile.png)


#### TX-04 — No matching filter results


**Source:** Shared §10. **Caption:** No matching filter results.

[Open this scenario](prototype-insurance.html?case=TX-04)

**Desktop**

[![TX-04 — No matching filter results — Desktop](../images/insurance/shared-tx-04-desktop.png)](../images/insurance/shared-tx-04-desktop.png)

**Mobile**

[![TX-04 — No matching filter results — Mobile](../images/insurance/shared-tx-04-mobile.png)](../images/insurance/shared-tx-04-mobile.png)


#### TX-05 — Loading transactions


**Source:** Shared §10. **Caption:** Loading transactions.

[Open this scenario](prototype-insurance.html?case=TX-05)

**Desktop**

[![TX-05 — Loading transactions — Desktop](../images/insurance/shared-tx-05-desktop.png)](../images/insurance/shared-tx-05-desktop.png)

**Mobile**

[![TX-05 — Loading transactions — Mobile](../images/insurance/shared-tx-05-mobile.png)](../images/insurance/shared-tx-05-mobile.png)


#### TX-06 — Transaction list load error and retry


**Source:** Shared §10. **Caption:** Transaction list load error and retry.

[Open this scenario](prototype-insurance.html?case=TX-06)

**Desktop**

[![TX-06 — Transaction list load error and retry — Desktop](../images/insurance/shared-tx-06-desktop.png)](../images/insurance/shared-tx-06-desktop.png)

**Mobile**

[![TX-06 — Transaction list load error and retry — Mobile](../images/insurance/shared-tx-06-mobile.png)](../images/insurance/shared-tx-06-mobile.png)


#### TX-07 — Checking sign-in session


**Source:** Shared §3. **Caption:** Checking sign-in session.

[Open this scenario](prototype-insurance.html?case=TX-07)

**Desktop**

[![TX-07 — Checking sign-in session — Desktop](../images/insurance/shared-tx-07-desktop.png)](../images/insurance/shared-tx-07-desktop.png)

**Mobile**

[![TX-07 — Checking sign-in session — Mobile](../images/insurance/shared-tx-07-mobile.png)](../images/insurance/shared-tx-07-mobile.png)


#### TX-08 — Guest opens private transactions


**Source:** Shared §9. **Caption:** Guest opens private transactions.

[Open this scenario](prototype-insurance.html?case=TX-08)

**Desktop**

[![TX-08 — Guest opens private transactions — Desktop](../images/insurance/shared-tx-08-desktop.png)](../images/insurance/shared-tx-08-desktop.png)

**Mobile**

[![TX-08 — Guest opens private transactions — Mobile](../images/insurance/shared-tx-08-mobile.png)](../images/insurance/shared-tx-08-mobile.png)


#### TX-09 — Session expired


**Source:** Shared §9. **Caption:** Session expired.

[Open this scenario](prototype-insurance.html?case=TX-09)

**Desktop**

[![TX-09 — Session expired — Desktop](../images/insurance/shared-tx-09-desktop.png)](../images/insurance/shared-tx-09-desktop.png)

**Mobile**

[![TX-09 — Session expired — Mobile](../images/insurance/shared-tx-09-mobile.png)](../images/insurance/shared-tx-09-mobile.png)


#### TX-10 — No permission to view transactions


**Source:** Shared §9. **Caption:** No permission to view transactions.

[Open this scenario](prototype-insurance.html?case=TX-10)

**Desktop**

[![TX-10 — No permission to view transactions — Desktop](../images/insurance/shared-tx-10-desktop.png)](../images/insurance/shared-tx-10-desktop.png)

**Mobile**

[![TX-10 — No permission to view transactions — Mobile](../images/insurance/shared-tx-10-mobile.png)](../images/insurance/shared-tx-10-mobile.png)


#### TX-11 — Correct account but currently in Learner Mode


**Source:** Shared §9. **Caption:** Correct account but currently in Learner Mode.

[Open this scenario](prototype-insurance.html?case=TX-11)

**Desktop**

[![TX-11 — Correct account but currently in Learner Mode — Desktop](../images/insurance/shared-tx-11-desktop.png)](../images/insurance/shared-tx-11-desktop.png)

**Mobile**

[![TX-11 — Correct account but currently in Learner Mode — Mobile](../images/insurance/shared-tx-11-mobile.png)](../images/insurance/shared-tx-11-mobile.png)


#### TX-12 — Unverified applicant opens Transactions


**Source:** Shared §9. **Caption:** Unverified applicant opens Transactions.

[Open this scenario](prototype-insurance.html?case=TX-12)

**Desktop**

[![TX-12 — Unverified applicant opens Transactions — Desktop](../images/insurance/shared-tx-12-desktop.png)](../images/insurance/shared-tx-12-desktop.png)

**Mobile**

[![TX-12 — Unverified applicant opens Transactions — Mobile](../images/insurance/shared-tx-12-mobile.png)](../images/insurance/shared-tx-12-mobile.png)


### UC-18 — fee, deposit and payment handling
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

#### 18-B1 — Select fee plan during launch pilot


**Source:** UC-18 basic 1. **Caption:** Select fee plan during launch pilot.

[Open this scenario](prototype-insurance.html?case=18-B1)

**Desktop**

[![18-B1 — Select fee plan during launch pilot — Desktop](../images/insurance/uc18-b1-desktop.png)](../images/insurance/uc18-b1-desktop.png)

**Mobile**

[![18-B1 — Select fee plan during launch pilot — Mobile](../images/insurance/uc18-b1-mobile.png)](../images/insurance/uc18-b1-mobile.png)

**Lost response during plan selection**

[Simulate a lost response](prototype-insurance.html?case=18-B1&response=lost). Choose a plan. While confirmation is pending, both choices stay locked. Select **Kiểm tra trạng thái** once to see an inconclusive lookup and again to confirm the original plan. Opening the QR is a separate action. Neither lookup verifies payment, releases contact details or changes the deadline.

[![Pending postpaid selection on desktop](../images/insurance/uc18-b1-unknown-desktop.png)](../images/insurance/uc18-b1-unknown-desktop.png)

[![Pending postpaid selection on mobile](../images/insurance/uc18-b1-unknown-mobile.png)](../images/insurance/uc18-b1-unknown-mobile.png)


#### 18-B2 — Separate 100,000 VND deposit before contact release


**Source:** UC-18 basic 2. **Caption:** Separate 100,000 VND deposit before contact release.

[Open this scenario](prototype-insurance.html?case=18-B2)

**Desktop**

[![18-B2 — Separate 100,000 VND deposit before contact release — Desktop](../images/insurance/uc18-b2-desktop.png)](../images/insurance/uc18-b2-desktop.png)

**Mobile**

[![18-B2 — Separate 100,000 VND deposit before contact release — Mobile](../images/insurance/uc18-b2-mobile.png)](../images/insurance/uc18-b2-mobile.png)


#### 18-B3 — Deposit received, contact details released


**Source:** UC-18 basic 3. **Caption:** Deposit received, contact details released.

[Open this scenario](prototype-insurance.html?case=18-B3)

**Desktop**

[![18-B3 — Deposit received, contact details released — Desktop](../images/insurance/uc18-b3-desktop.png)](../images/insurance/uc18-b3-desktop.png)

**Mobile**

[![18-B3 — Deposit received, contact details released — Mobile](../images/insurance/uc18-b3-mobile.png)](../images/insurance/uc18-b3-mobile.png)


#### 18-B4 — First trial lesson ended, awaiting continuation confirmation


**Source:** UC-18 basic 4. **Caption:** First trial lesson ended, awaiting continuation confirmation.

[Open this scenario](prototype-insurance.html?case=18-B4)

**Desktop**

[![18-B4 — First trial lesson ended, awaiting continuation confirmation — Desktop](../images/insurance/uc18-b4-desktop.png)](../images/insurance/uc18-b4-desktop.png)

**Mobile**

[![18-B4 — First trial lesson ended, awaiting continuation confirmation — Mobile](../images/insurance/uc18-b4-mobile.png)](../images/insurance/uc18-b4-mobile.png)


#### 18-B5 — Confirm start of 15-minute payment window


**Source:** UC-18 basic 5. **Caption:** Confirm start of 15-minute payment window.

[Open this scenario](prototype-insurance.html?case=18-B5)

**Desktop**

[![18-B5 — Confirm start of 15-minute payment window — Desktop](../images/insurance/uc18-b5-desktop.png)](../images/insurance/uc18-b5-desktop.png)

**Mobile**

[![18-B5 — Confirm start of 15-minute payment window — Mobile](../images/insurance/uc18-b5-mobile.png)](../images/insurance/uc18-b5-mobile.png)


#### 18-B6 — Full 35% fee QR, deposit not deducted


**Source:** UC-18 basic 6. **Caption:** Full 35% fee QR, deposit not deducted.

[Open this scenario](prototype-insurance.html?case=18-B6)

**Desktop**

[![18-B6 — Full 35% fee QR, deposit not deducted — Desktop](../images/insurance/uc18-b6-desktop.png)](../images/insurance/uc18-b6-desktop.png)

**Mobile**

[![18-B6 — Full 35% fee QR, deposit not deducted — Mobile](../images/insurance/uc18-b6-mobile.png)](../images/insurance/uc18-b6-mobile.png)


#### 18-B7 — Bank received on time, delayed reconciliation


**Source:** UC-18 basic 7. **Caption:** Bank received on time, delayed reconciliation.

[Open this scenario](prototype-insurance.html?case=18-B7)

**Desktop**

[![18-B7 — Bank received on time, delayed reconciliation — Desktop](../images/insurance/uc18-b7-desktop.png)](../images/insurance/uc18-b7-desktop.png)

**Mobile**

[![18-B7 — Bank received on time, delayed reconciliation — Mobile](../images/insurance/uc18-b7-mobile.png)](../images/insurance/uc18-b7-mobile.png)


#### 18-B8 — Awaiting full deposit return within 24 hours


**Source:** UC-18 basic 8. **Caption:** Awaiting full deposit return within 24 hours.

[Open this scenario](prototype-insurance.html?case=18-B8)

**Desktop**

[![18-B8 — Awaiting full deposit return within 24 hours — Desktop](../images/insurance/uc18-b8-desktop.png)](../images/insurance/uc18-b8-desktop.png)

**Mobile**

[![18-B8 — Awaiting full deposit return within 24 hours — Mobile](../images/insurance/uc18-b8-mobile.png)](../images/insurance/uc18-b8-mobile.png)


#### 18-B9 — Deposit returned successfully


**Source:** UC-18 basic 9. **Caption:** Deposit returned successfully.

[Open this scenario](prototype-insurance.html?case=18-B9)

**Desktop**

[![18-B9 — Deposit returned successfully — Desktop](../images/insurance/uc18-b9-desktop.png)](../images/insurance/uc18-b9-desktop.png)

**Mobile**

[![18-B9 — Deposit returned successfully — Mobile](../images/insurance/uc18-b9-mobile.png)](../images/insurance/uc18-b9-mobile.png)


#### 18-A1a — Prepaid 30%: open QR within 24h, pay within 15 minutes


**Source:** 18-A1. **Caption:** Prepaid 30%: open QR within 24h, pay within 15 minutes.

[Open this scenario](prototype-insurance.html?case=18-A1a)

**Desktop**

[![18-A1a — Prepaid 30%: open QR within 24h, pay within 15 minutes — Desktop](../images/insurance/uc18-a1a-desktop.png)](../images/insurance/uc18-a1a-desktop.png)

**Mobile**

[![18-A1a — Prepaid 30%: open QR within 24h, pay within 15 minutes — Mobile](../images/insurance/uc18-a1a-mobile.png)](../images/insurance/uc18-a1a-mobile.png)


#### 18-A1b — After launch period: 35% prepaid only


**Source:** 18-A1. **Caption:** After launch period: 35% prepaid only.

[Open this scenario](prototype-insurance.html?case=18-A1b)

**Desktop**

[![18-A1b — After launch period: 35% prepaid only — Desktop](../images/insurance/uc18-a1b-desktop.png)](../images/insurance/uc18-a1b-desktop.png)

**Mobile**

[![18-A1b — After launch period: 35% prepaid only — Mobile](../images/insurance/uc18-a1b-mobile.png)](../images/insurance/uc18-a1b-mobile.png)


#### 18-A1c — Retain postpaid terms when deposit paid during pilot


**Source:** 18-A1. **Caption:** Retain postpaid terms when deposit paid during pilot.

[Open this scenario](prototype-insurance.html?case=18-A1c)

**Desktop**

[![18-A1c — Retain postpaid terms when deposit paid during pilot — Desktop](../images/insurance/uc18-a1c-desktop.png)](../images/insurance/uc18-a1c-desktop.png)

**Mobile**

[![18-A1c — Retain postpaid terms when deposit paid during pilot — Mobile](../images/insurance/uc18-a1c-mobile.png)](../images/insurance/uc18-a1c-mobile.png)


#### 18-A2a — Full deposit not yet received, contact remains locked


**Source:** 18-A2. **Caption:** Full deposit not yet received, contact remains locked.

[Open this scenario](prototype-insurance.html?case=18-A2a)

**Desktop**

[![18-A2a — Full deposit not yet received, contact remains locked — Desktop](../images/insurance/uc18-a2a-desktop.png)](../images/insurance/uc18-a2a-desktop.png)

**Mobile**

[![18-A2a — Full deposit not yet received, contact remains locked — Mobile](../images/insurance/uc18-a2a-mobile.png)](../images/insurance/uc18-a2a-mobile.png)


#### 18-A2b — Underpaid deposit or mismatched transfer reference


**Source:** 18-A2. **Caption:** Underpaid deposit or mismatched transfer reference.

[Open this scenario](prototype-insurance.html?case=18-A2b)

**Desktop**

[![18-A2b — Underpaid deposit or mismatched transfer reference — Desktop](../images/insurance/uc18-a2b-desktop.png)](../images/insurance/uc18-a2b-desktop.png)

**Mobile**

[![18-A2b — Underpaid deposit or mismatched transfer reference — Mobile](../images/insurance/uc18-a2b-mobile.png)](../images/insurance/uc18-a2b-mobile.png)


#### 18-A2c — Deposit received after launch pilot ended


**Source:** 18-A2. **Caption:** Deposit received after launch pilot ended.

[Open this scenario](prototype-insurance.html?case=18-A2c)

**Desktop**

[![18-A2c — Deposit received after launch pilot ended — Desktop](../images/insurance/uc18-a2c-desktop.png)](../images/insurance/uc18-a2c-desktop.png)

**Mobile**

[![18-A2c — Deposit received after launch pilot ended — Mobile](../images/insurance/uc18-a2c-mobile.png)](../images/insurance/uc18-a2c-mobile.png)


#### 18-A3a — Unable to generate payment QR code


**Source:** 18-A3. **Caption:** Unable to generate payment QR code.

[Open this scenario](prototype-insurance.html?case=18-A3a)

**Desktop**

[![18-A3a — Unable to generate payment QR code — Desktop](../images/insurance/uc18-a3a-desktop.png)](../images/insurance/uc18-a3a-desktop.png)

**Mobile**

[![18-A3a — Unable to generate payment QR code — Mobile](../images/insurance/uc18-a3a-mobile.png)](../images/insurance/uc18-a3a-mobile.png)


#### 18-A3b — QR code expired, fee deadline unchanged


**Source:** 18-A3. **Caption:** QR code expired, fee deadline unchanged.

[Open this scenario](prototype-insurance.html?case=18-A3b)

**Desktop**

[![18-A3b — QR code expired, fee deadline unchanged — Desktop](../images/insurance/uc18-a3b-desktop.png)](../images/insurance/uc18-a3b-desktop.png)

**Mobile**

[![18-A3b — QR code expired, fee deadline unchanged — Mobile](../images/insurance/uc18-a3b-mobile.png)](../images/insurance/uc18-a3b-mobile.png)


#### 18-A3c — Payment outcome uncertain


**Source:** 18-A3. **Caption:** Payment outcome uncertain.

[Open this scenario](prototype-insurance.html?case=18-A3c)

**Desktop**

[![18-A3c — Payment outcome uncertain — Desktop](../images/insurance/uc18-a3c-desktop.png)](../images/insurance/uc18-a3c-desktop.png)

**Mobile**

[![18-A3c — Payment outcome uncertain — Mobile](../images/insurance/uc18-a3c-mobile.png)](../images/insurance/uc18-a3c-mobile.png)


#### 18-A4 — Past 24 hours without confirmation: deposit forfeited


**Source:** 18-A4. **Caption:** Past 24 hours without confirmation: deposit forfeited.

[Open this scenario](prototype-insurance.html?case=18-A4)

**Desktop**

[![18-A4 — Past 24 hours without confirmation: deposit forfeited — Desktop](../images/insurance/uc18-a4-desktop.png)](../images/insurance/uc18-a4-desktop.png)

**Mobile**

[![18-A4 — Past 24 hours without confirmation: deposit forfeited — Mobile](../images/insurance/uc18-a4-mobile.png)](../images/insurance/uc18-a4-mobile.png)


#### 18-A5a — Past 15 minutes, no timely fee payment


**Source:** 18-A5. **Caption:** Past 15 minutes, no timely fee payment.

[Open this scenario](prototype-insurance.html?case=18-A5a)

**Desktop**

[![18-A5a — Past 15 minutes, no timely fee payment — Desktop](../images/insurance/uc18-a5a-desktop.png)](../images/insurance/uc18-a5a-desktop.png)

**Mobile**

[![18-A5a — Past 15 minutes, no timely fee payment — Mobile](../images/insurance/uc18-a5a-mobile.png)](../images/insurance/uc18-a5a-mobile.png)


#### 18-A5b — Session expired while bank reconciliation is pending


**Source:** 18-A5. **Caption:** Session expired while bank reconciliation is pending.

[Open this scenario](prototype-insurance.html?case=18-A5b)

**Desktop**

[![18-A5b — Session expired while bank reconciliation is pending — Desktop](../images/insurance/uc18-a5b-desktop.png)](../images/insurance/uc18-a5b-desktop.png)

**Mobile**

[![18-A5b — Session expired while bank reconciliation is pending — Mobile](../images/insurance/uc18-a5b-mobile.png)](../images/insurance/uc18-a5b-mobile.png)


#### 18-A6 — Transfer genuinely arrived late, awaiting Admin review


**Source:** 18-A6. **Caption:** Transfer genuinely arrived late, awaiting Admin review.

[Open this scenario](prototype-insurance.html?case=18-A6)

**Desktop**

[![18-A6 — Transfer genuinely arrived late, awaiting Admin review — Desktop](../images/insurance/uc18-a6-desktop.png)](../images/insurance/uc18-a6-desktop.png)

**Mobile**

[![18-A6 — Transfer genuinely arrived late, awaiting Admin review — Mobile](../images/insurance/uc18-a6-mobile.png)](../images/insurance/uc18-a6-mobile.png)


#### 18-A7a — Tutor declines continuation: mandatory reason required


**Source:** 18-A7. **Caption:** Tutor declines continuation: mandatory reason required.

[Open this scenario](prototype-insurance.html?case=18-A7a)

**Desktop**

[![18-A7a — Tutor declines continuation: mandatory reason required — Desktop](../images/insurance/uc18-a7a-desktop.png)](../images/insurance/uc18-a7a-desktop.png)

**Mobile**

[![18-A7a — Tutor declines continuation: mandatory reason required — Mobile](../images/insurance/uc18-a7a-mobile.png)](../images/insurance/uc18-a7a-mobile.png)


#### 18-A7b — Cancellation submitted with reason, awaiting Admin review


**Source:** 18-A7. **Caption:** Cancellation submitted with reason, awaiting Admin review.

[Open this scenario](prototype-insurance.html?case=18-A7b)

**Desktop**

[![18-A7b — Cancellation submitted with reason, awaiting Admin review — Desktop](../images/insurance/uc18-a7b-desktop.png)](../images/insurance/uc18-a7b-desktop.png)

**Mobile**

[![18-A7b — Cancellation submitted with reason, awaiting Admin review — Mobile](../images/insurance/uc18-a7b-mobile.png)](../images/insurance/uc18-a7b-mobile.png)


#### 18-A8a — Deposit refund due to Learner fault: evidence required


**Source:** 18-A8. **Caption:** Deposit refund due to Learner fault: evidence required.

[Open this scenario](prototype-insurance.html?case=18-A8a)

**Desktop**

[![18-A8a — Deposit refund due to Learner fault: evidence required — Desktop](../images/insurance/uc18-a8a-desktop.png)](../images/insurance/uc18-a8a-desktop.png)

**Mobile**

[![18-A8a — Deposit refund due to Learner fault: evidence required — Mobile](../images/insurance/uc18-a8a-mobile.png)](../images/insurance/uc18-a8a-mobile.png)


#### 18-A8b — Awaiting Learner-fault verification, deposit held


**Source:** 18-A8. **Caption:** Awaiting Learner-fault verification, deposit held.

[Open this scenario](prototype-insurance.html?case=18-A8b)

**Desktop**

[![18-A8b — Awaiting Learner-fault verification, deposit held — Desktop](../images/insurance/uc18-a8b-desktop.png)](../images/insurance/uc18-a8b-desktop.png)

**Mobile**

[![18-A8b — Awaiting Learner-fault verification, deposit held — Mobile](../images/insurance/uc18-a8b-mobile.png)](../images/insurance/uc18-a8b-mobile.png)


#### 18-A8c — Deposit still refundable if eligible even without 35% fee


**Source:** 18-A8. **Caption:** Deposit still refundable if eligible even without 35% fee.

[Open this scenario](prototype-insurance.html?case=18-A8c)

**Desktop**

[![18-A8c — Deposit still refundable if eligible even without 35% fee — Desktop](../images/insurance/uc18-a8c-desktop.png)](../images/insurance/uc18-a8c-desktop.png)

**Mobile**

[![18-A8c — Deposit still refundable if eligible even without 35% fee — Mobile](../images/insurance/uc18-a8c-mobile.png)](../images/insurance/uc18-a8c-mobile.png)


#### 18-A9a — Learner absent, not counted as a taught session


**Source:** 18-A9. **Caption:** Learner absent, not counted as a taught session.

[Open this scenario](prototype-insurance.html?case=18-A9a)

**Desktop**

[![18-A9a — Learner absent, not counted as a taught session — Desktop](../images/insurance/uc18-a9a-desktop.png)](../images/insurance/uc18-a9a-desktop.png)

**Mobile**

[![18-A9a — Learner absent, not counted as a taught session — Mobile](../images/insurance/uc18-a9a-mobile.png)](../images/insurance/uc18-a9a-mobile.png)


#### 18-A9b — Tutor cancels or misses trial, deposit forfeited


**Source:** 18-A9. **Caption:** Tutor cancels or misses trial, deposit forfeited.

[Open this scenario](prototype-insurance.html?case=18-A9b)

**Desktop**

[![18-A9b — Tutor cancels or misses trial, deposit forfeited — Desktop](../images/insurance/uc18-a9b-desktop.png)](../images/insurance/uc18-a9b-desktop.png)

**Mobile**

[![18-A9b — Tutor cancels or misses trial, deposit forfeited — Mobile](../images/insurance/uc18-a9b-mobile.png)](../images/insurance/uc18-a9b-mobile.png)


#### 18-A10a — Underpaid fee, not yet eligible for deposit return


**Source:** 18-A10. **Caption:** Underpaid fee, not yet eligible for deposit return.

[Open this scenario](prototype-insurance.html?case=18-A10a)

**Desktop**

[![18-A10a — Underpaid fee, not yet eligible for deposit return — Desktop](../images/insurance/uc18-a10a-desktop.png)](../images/insurance/uc18-a10a-desktop.png)

**Mobile**

[![18-A10a — Underpaid fee, not yet eligible for deposit return — Mobile](../images/insurance/uc18-a10a-mobile.png)](../images/insurance/uc18-a10a-mobile.png)


#### 18-A10b — Overpayment transferred, excess handled separately


**Source:** 18-A10. **Caption:** Overpayment transferred, excess handled separately.

[Open this scenario](prototype-insurance.html?case=18-A10b)

**Desktop**

[![18-A10b — Overpayment transferred, excess handled separately — Desktop](../images/insurance/uc18-a10b-desktop.png)](../images/insurance/uc18-a10b-desktop.png)

**Mobile**

[![18-A10b — Overpayment transferred, excess handled separately — Mobile](../images/insurance/uc18-a10b-mobile.png)](../images/insurance/uc18-a10b-mobile.png)


#### 18-A10c — Wrong transfer reference, awaiting reconciliation


**Source:** 18-A10. **Caption:** Wrong transfer reference, awaiting reconciliation.

[Open this scenario](prototype-insurance.html?case=18-A10c)

**Desktop**

[![18-A10c — Wrong transfer reference, awaiting reconciliation — Desktop](../images/insurance/uc18-a10c-desktop.png)](../images/insurance/uc18-a10c-desktop.png)

**Mobile**

[![18-A10c — Wrong transfer reference, awaiting reconciliation — Mobile](../images/insurance/uc18-a10c-mobile.png)](../images/insurance/uc18-a10c-mobile.png)


#### 18-A10d — Duplicate verification does not create a second deposit return


**Source:** 18-A10. **Caption:** Duplicate verification does not create a second deposit return.

[Open this scenario](prototype-insurance.html?case=18-A10d)

**Desktop**

[![18-A10d — Duplicate verification does not create a second deposit return — Desktop](../images/insurance/uc18-a10d-desktop.png)](../images/insurance/uc18-a10d-desktop.png)

**Mobile**

[![18-A10d — Duplicate verification does not create a second deposit return — Mobile](../images/insurance/uc18-a10d-mobile.png)](../images/insurance/uc18-a10d-mobile.png)


#### 18-A11a — Deposit return failed, not marked as completed


**Source:** 18-A11. **Caption:** Deposit return failed, not marked as completed.

[Open this scenario](prototype-insurance.html?case=18-A11a)

**Desktop**

[![18-A11a — Deposit return failed, not marked as completed — Desktop](../images/insurance/uc18-a11a-desktop.png)](../images/insurance/uc18-a11a-desktop.png)

**Mobile**

[![18-A11a — Deposit return failed, not marked as completed — Mobile](../images/insurance/uc18-a11a-mobile.png)](../images/insurance/uc18-a11a-mobile.png)


#### 18-A11b — Deposit return outcome uncertain


**Source:** 18-A11. **Caption:** Deposit return outcome uncertain.

[Open this scenario](prototype-insurance.html?case=18-A11b)

**Desktop**

[![18-A11b — Deposit return outcome uncertain — Desktop](../images/insurance/uc18-a11b-desktop.png)](../images/insurance/uc18-a11b-desktop.png)

**Mobile**

[![18-A11b — Deposit return outcome uncertain — Mobile](../images/insurance/uc18-a11b-mobile.png)](../images/insurance/uc18-a11b-mobile.png)


#### 18-A11c — Deposit return overdue, escalated to Admin


**Source:** 18-A11. **Caption:** Deposit return overdue, escalated to Admin.

[Open this scenario](prototype-insurance.html?case=18-A11c)

**Desktop**

[![18-A11c — Deposit return overdue, escalated to Admin — Desktop](../images/insurance/uc18-a11c-desktop.png)](../images/insurance/uc18-a11c-desktop.png)

**Mobile**

[![18-A11c — Deposit return overdue, escalated to Admin — Mobile](../images/insurance/uc18-a11c-mobile.png)](../images/insurance/uc18-a11c-mobile.png)


#### 18-A12a — Fee quote missing or changed


**Source:** 18-A12. **Caption:** Fee quote missing or changed.

[Open this scenario](prototype-insurance.html?case=18-A12a)

**Desktop**

[![18-A12a — Fee quote missing or changed — Desktop](../images/insurance/uc18-a12a-desktop.png)](../images/insurance/uc18-a12a-desktop.png)

**Mobile**

[![18-A12a — Fee quote missing or changed — Mobile](../images/insurance/uc18-a12a-mobile.png)](../images/insurance/uc18-a12a-mobile.png)


#### 18-A12b — Insufficient permission to open payment reference


**Source:** 18-A12. **Caption:** Insufficient permission to open payment reference.

[Open this scenario](prototype-insurance.html?case=18-A12b)

**Desktop**

[![18-A12b — Insufficient permission to open payment reference — Desktop](../images/insurance/uc18-a12b-desktop.png)](../images/insurance/uc18-a12b-desktop.png)

**Mobile**

[![18-A12b — Insufficient permission to open payment reference — Mobile](../images/insurance/uc18-a12b-mobile.png)](../images/insurance/uc18-a12b-mobile.png)


#### 18-A13 — Payment notification could not be sent


**Source:** 18-A13. **Caption:** Payment notification could not be sent.

[Open this scenario](prototype-insurance.html?case=18-A13)

**Desktop**

[![18-A13 — Payment notification could not be sent — Desktop](../images/insurance/uc18-a13-desktop.png)](../images/insurance/uc18-a13-desktop.png)

**Mobile**

[![18-A13 — Payment notification could not be sent — Mobile](../images/insurance/uc18-a13-mobile.png)](../images/insurance/uc18-a13-mobile.png)


### UC-19 — insurance and refund eligibility
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

#### 19-B1 — Insurance coverage scope and refund estimate


**Source:** UC-19 basic 1–3. **Caption:** Insurance coverage scope and refund estimate.

[Open this scenario](prototype-insurance.html?case=19-B1)

**Desktop**

[![19-B1 — Insurance coverage scope and refund estimate — Desktop](../images/insurance/uc19-b1-desktop.png)](../images/insurance/uc19-b1-desktop.png)

**Mobile**

[![19-B1 — Insurance coverage scope and refund estimate — Mobile](../images/insurance/uc19-b1-mobile.png)](../images/insurance/uc19-b1-mobile.png)


#### 19-B2 — Review refund request


**Source:** UC-19 basic 4. **Caption:** Review refund request.

[Open this scenario](prototype-insurance.html?case=19-B2)

**Desktop**

[![19-B2 — Review refund request — Desktop](../images/insurance/uc19-b2-desktop.png)](../images/insurance/uc19-b2-desktop.png)

**Mobile**

[![19-B2 — Review refund request — Mobile](../images/insurance/uc19-b2-mobile.png)](../images/insurance/uc19-b2-mobile.png)


#### 19-B3 — Insurance refund request submitted


**Source:** UC-19 basic 4. **Caption:** Insurance refund request submitted.

[Open this scenario](prototype-insurance.html?case=19-B3)

**Desktop**

[![19-B3 — Insurance refund request submitted — Desktop](../images/insurance/uc19-b3-desktop.png)](../images/insurance/uc19-b3-desktop.png)

**Mobile**

[![19-B3 — Insurance refund request submitted — Mobile](../images/insurance/uc19-b3-mobile.png)](../images/insurance/uc19-b3-mobile.png)


#### 19-A1 — Class cancelled before first lesson, full fee refund estimate


**Source:** 19-A1. **Caption:** Class cancelled before first lesson, full fee refund estimate.

[Open this scenario](prototype-insurance.html?case=19-A1)

**Desktop**

[![19-A1 — Class cancelled before first lesson, full fee refund estimate — Desktop](../images/insurance/uc19-a1-desktop.png)](../images/insurance/uc19-a1-desktop.png)

**Mobile**

[![19-A1 — Class cancelled before first lesson, full fee refund estimate — Mobile](../images/insurance/uc19-a1-mobile.png)](../images/insurance/uc19-a1-mobile.png)


#### 19-A2a — Stop date outside insurance coverage window


**Source:** 19-A2. **Caption:** Stop date outside insurance coverage window.

[Open this scenario](prototype-insurance.html?case=19-A2a)

**Desktop**

[![19-A2a — Stop date outside insurance coverage window — Desktop](../images/insurance/uc19-a2a-desktop.png)](../images/insurance/uc19-a2a-desktop.png)

**Mobile**

[![19-A2a — Stop date outside insurance coverage window — Mobile](../images/insurance/uc19-a2a-mobile.png)](../images/insurance/uc19-a2a-mobile.png)


#### 19-A2b — Claim submitted after insurance period expired


**Source:** 19-A2. **Caption:** Claim submitted after insurance period expired.

[Open this scenario](prototype-insurance.html?case=19-A2b)

**Desktop**

[![19-A2b — Claim submitted after insurance period expired — Desktop](../images/insurance/uc19-a2b-desktop.png)](../images/insurance/uc19-a2b-desktop.png)

**Mobile**

[![19-A2b — Claim submitted after insurance period expired — Mobile](../images/insurance/uc19-a2b-mobile.png)](../images/insurance/uc19-a2b-mobile.png)


#### 19-A3a — Deposit only, no brokerage fee paid for insurance refund


**Source:** 19-A3. **Caption:** Deposit only, no brokerage fee paid for insurance refund.

[Open this scenario](prototype-insurance.html?case=19-A3a)

**Desktop**

[![19-A3a — Deposit only, no brokerage fee paid for insurance refund — Desktop](../images/insurance/uc19-a3a-desktop.png)](../images/insurance/uc19-a3a-desktop.png)

**Mobile**

[![19-A3a — Deposit only, no brokerage fee paid for insurance refund — Mobile](../images/insurance/uc19-a3a-mobile.png)](../images/insurance/uc19-a3a-mobile.png)


#### 19-A3b — Unable to verify first lesson date or paid fee


**Source:** 19-A3. **Caption:** Unable to verify first lesson date or paid fee.

[Open this scenario](prototype-insurance.html?case=19-A3b)

**Desktop**

[![19-A3b — Unable to verify first lesson date or paid fee — Desktop](../images/insurance/uc19-a3b-desktop.png)](../images/insurance/uc19-a3b-desktop.png)

**Mobile**

[![19-A3b — Unable to verify first lesson date or paid fee — Mobile](../images/insurance/uc19-a3b-mobile.png)](../images/insurance/uc19-a3b-mobile.png)


#### 19-A4 — Existing claim found: reopen instead of creating duplicate


**Source:** 19-A4. **Caption:** Existing claim found: reopen instead of creating duplicate.

[Open this scenario](prototype-insurance.html?case=19-A4)

**Desktop**

[![19-A4 — Existing claim found: reopen instead of creating duplicate — Desktop](../images/insurance/uc19-a4-desktop.png)](../images/insurance/uc19-a4-desktop.png)

**Mobile**

[![19-A4 — Existing claim found: reopen instead of creating duplicate — Mobile](../images/insurance/uc19-a4-mobile.png)](../images/insurance/uc19-a4-mobile.png)


#### 19-A5 — Learner stops after first paid session


**Source:** 19-A5. **Caption:** Learner stops after first paid session.

[Open this scenario](prototype-insurance.html?case=19-A5)

**Desktop**

[![19-A5 — Learner stops after first paid session — Desktop](../images/insurance/uc19-a5-desktop.png)](../images/insurance/uc19-a5-desktop.png)

**Mobile**

[![19-A5 — Learner stops after first paid session — Mobile](../images/insurance/uc19-a5-mobile.png)](../images/insurance/uc19-a5-mobile.png)


#### 19-A6a — Deposit return and insurance refund are separate amounts


**Source:** 19-A6. **Caption:** Deposit return and insurance refund are separate amounts.

[Open this scenario](prototype-insurance.html?case=19-A6a)

**Desktop**

[![19-A6a — Deposit return and insurance refund are separate amounts — Desktop](../images/insurance/uc19-a6a-desktop.png)](../images/insurance/uc19-a6a-desktop.png)

**Mobile**

[![19-A6a — Deposit return and insurance refund are separate amounts — Mobile](../images/insurance/uc19-a6a-mobile.png)](../images/insurance/uc19-a6a-mobile.png)


#### 19-A6b — Already-returned deposit is not refunded again


**Source:** 19-A6. **Caption:** Already-returned deposit is not refunded again.

[Open this scenario](prototype-insurance.html?case=19-A6b)

**Desktop**

[![19-A6b — Already-returned deposit is not refunded again — Desktop](../images/insurance/uc19-a6b-desktop.png)](../images/insurance/uc19-a6b-desktop.png)

**Mobile**

[![19-A6b — Already-returned deposit is not refunded again — Mobile](../images/insurance/uc19-a6b-mobile.png)](../images/insurance/uc19-a6b-mobile.png)


### UC-21 — support and claim submission
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

#### 21-B1 — Select request type and enter details


**Source:** UC-21 basic 1–2. **Caption:** Select request type and enter details.

[Open this scenario](prototype-insurance.html?case=21-B1)

**Desktop**

[![21-B1 — Select request type and enter details — Desktop](../images/insurance/uc21-b1-desktop.png)](../images/insurance/uc21-b1-desktop.png)

**Mobile**

[![21-B1 — Select request type and enter details — Mobile](../images/insurance/uc21-b1-mobile.png)](../images/insurance/uc21-b1-mobile.png)


#### 21-B2 — Review details and attachments before submitting


**Source:** UC-21 basic 3. **Caption:** Review details and attachments before submitting.

[Open this scenario](prototype-insurance.html?case=21-B2)

**Desktop**

[![21-B2 — Review details and attachments before submitting — Desktop](../images/insurance/uc21-b2-desktop.png)](../images/insurance/uc21-b2-desktop.png)

**Mobile**

[![21-B2 — Review details and attachments before submitting — Mobile](../images/insurance/uc21-b2-mobile.png)](../images/insurance/uc21-b2-mobile.png)


#### 21-B3 — Saved request and next reviewer details


**Source:** UC-21 basic 4. **Caption:** Saved request and next reviewer details.

[Open this scenario](prototype-insurance.html?case=21-B3)

**Desktop**

[![21-B3 — Saved request and next reviewer details — Desktop](../images/insurance/uc21-b3-desktop.png)](../images/insurance/uc21-b3-desktop.png)

**Mobile**

[![21-B3 — Saved request and next reviewer details — Mobile](../images/insurance/uc21-b3-mobile.png)](../images/insurance/uc21-b3-mobile.png)


#### 21-A1a — Valid evidence attachment and preview


**Source:** 21-A1. **Caption:** Valid evidence attachment and preview.

[Open this scenario](prototype-insurance.html?case=21-A1a)

**Desktop**

[![21-A1a — Valid evidence attachment and preview — Desktop](../images/insurance/uc21-a1a-desktop.png)](../images/insurance/uc21-a1a-desktop.png)

**Mobile**

[![21-A1a — Valid evidence attachment and preview — Mobile](../images/insurance/uc21-a1a-mobile.png)](../images/insurance/uc21-a1a-mobile.png)


#### 21-A1b — Unsupported file type, exceeds 10 MB, or unreadable file


**Source:** 21-A1. **Caption:** Unsupported file type, exceeds 10 MB, or unreadable file.

[Open this scenario](prototype-insurance.html?case=21-A1b)

**Desktop**

[![21-A1b — Unsupported file type, exceeds 10 MB, or unreadable file — Desktop](../images/insurance/uc21-a1b-desktop.png)](../images/insurance/uc21-a1b-desktop.png)

**Mobile**

[![21-A1b — Unsupported file type, exceeds 10 MB, or unreadable file — Mobile](../images/insurance/uc21-a1b-mobile.png)](../images/insurance/uc21-a1b-mobile.png)


#### 21-A1c — Cancelling or replacing an invalid file preserves previous file


**Source:** 21-A1. **Caption:** Cancelling or replacing an invalid file preserves previous file.

[Open this scenario](prototype-insurance.html?case=21-A1c)

**Desktop**

[![21-A1c — Cancelling or replacing an invalid file preserves previous file — Desktop](../images/insurance/uc21-a1c-desktop.png)](../images/insurance/uc21-a1c-desktop.png)

**Mobile**

[![21-A1c — Cancelling or replacing an invalid file preserves previous file — Mobile](../images/insurance/uc21-a1c-mobile.png)](../images/insurance/uc21-a1c-mobile.png)


#### 21-A1d — Ordinary insurance claim submitted without photo evidence


**Source:** 21-A1. **Caption:** Ordinary insurance claim submitted without photo evidence.

[Open this scenario](prototype-insurance.html?case=21-A1d)

**Desktop**

[![21-A1d — Ordinary insurance claim submitted without photo evidence — Desktop](../images/insurance/uc21-a1d-desktop.png)](../images/insurance/uc21-a1d-desktop.png)

**Mobile**

[![21-A1d — Ordinary insurance claim submitted without photo evidence — Mobile](../images/insurance/uc21-a1d-mobile.png)](../images/insurance/uc21-a1d-mobile.png)


#### 21-A1e — Deposit refund claim missing required evidence


**Source:** 21-A1. **Caption:** Deposit refund claim missing required evidence.

[Open this scenario](prototype-insurance.html?case=21-A1e)

**Desktop**

[![21-A1e — Deposit refund claim missing required evidence — Desktop](../images/insurance/uc21-a1e-desktop.png)](../images/insurance/uc21-a1e-desktop.png)

**Mobile**

[![21-A1e — Deposit refund claim missing required evidence — Mobile](../images/insurance/uc21-a1e-mobile.png)](../images/insurance/uc21-a1e-mobile.png)


#### 21-A2 — Missing mandatory reason or required details


**Source:** 21-A2. **Caption:** Missing mandatory reason or required details.

[Open this scenario](prototype-insurance.html?case=21-A2)

**Desktop**

[![21-A2 — Missing mandatory reason or required details — Desktop](../images/insurance/uc21-a2-desktop.png)](../images/insurance/uc21-a2-desktop.png)

**Mobile**

[![21-A2 — Missing mandatory reason or required details — Mobile](../images/insurance/uc21-a2-mobile.png)](../images/insurance/uc21-a2-mobile.png)


#### 21-A3a — Submission lost response, status reconciliation required


**Source:** 21-A3. **Caption:** Submission lost response, status reconciliation required.

[Open this scenario](prototype-insurance.html?case=21-A3a)

**Desktop**

[![21-A3a — Submission lost response, status reconciliation required — Desktop](../images/insurance/uc21-a3a-desktop.png)](../images/insurance/uc21-a3a-desktop.png)

**Mobile**

[![21-A3a — Submission lost response, status reconciliation required — Mobile](../images/insurance/uc21-a3a-mobile.png)](../images/insurance/uc21-a3a-mobile.png)


#### 21-A3b — Reconciliation found existing ticket, opening original record


**Source:** 21-A3. **Caption:** Reconciliation found existing ticket, opening original record.

[Open this scenario](prototype-insurance.html?case=21-A3b)

**Desktop**

[![21-A3b — Reconciliation found existing ticket, opening original record — Desktop](../images/insurance/uc21-a3b-desktop.png)](../images/insurance/uc21-a3b-desktop.png)

**Mobile**

[![21-A3b — Reconciliation found existing ticket, opening original record — Mobile](../images/insurance/uc21-a3b-mobile.png)](../images/insurance/uc21-a3b-mobile.png)


#### 21-A3c — Confirmed not persisted, retry allowed


**Source:** 21-A3. **Caption:** Confirmed not persisted, retry allowed.

[Open this scenario](prototype-insurance.html?case=21-A3c)

**Desktop**

[![21-A3c — Confirmed not persisted, retry allowed — Desktop](../images/insurance/uc21-a3c-desktop.png)](../images/insurance/uc21-a3c-desktop.png)

**Mobile**

[![21-A3c — Confirmed not persisted, retry allowed — Mobile](../images/insurance/uc21-a3c-mobile.png)](../images/insurance/uc21-a3c-mobile.png)


#### 21-A3d — Reconciliation outcome still uncertain


**Source:** 21-A3. **Caption:** Reconciliation outcome still uncertain.

[Open this scenario](prototype-insurance.html?case=21-A3d)

**Desktop**

[![21-A3d — Reconciliation outcome still uncertain — Desktop](../images/insurance/uc21-a3d-desktop.png)](../images/insurance/uc21-a3d-desktop.png)

**Mobile**

[![21-A3d — Reconciliation outcome still uncertain — Mobile](../images/insurance/uc21-a3d-mobile.png)](../images/insurance/uc21-a3d-mobile.png)


#### 21-A3e — Confirmed save failure, form draft preserved


**Source:** 21-A3. **Caption:** Confirmed save failure, form draft preserved.

[Open this scenario](prototype-insurance.html?case=21-A3e)

**Desktop**

[![21-A3e — Confirmed save failure, form draft preserved — Desktop](../images/insurance/uc21-a3e-desktop.png)](../images/insurance/uc21-a3e-desktop.png)

**Mobile**

[![21-A3e — Confirmed save failure, form draft preserved — Mobile](../images/insurance/uc21-a3e-mobile.png)](../images/insurance/uc21-a3e-mobile.png)


#### 21-A4a — Admin requests clarification


**Source:** 21-A4. **Caption:** Admin requests clarification.

[Open this scenario](prototype-insurance.html?case=21-A4a)

**Desktop**

[![21-A4a — Admin requests clarification — Desktop](../images/insurance/uc21-a4a-desktop.png)](../images/insurance/uc21-a4a-desktop.png)

**Mobile**

[![21-A4a — Admin requests clarification — Mobile](../images/insurance/uc21-a4a-mobile.png)](../images/insurance/uc21-a4a-mobile.png)


#### 21-A4b — Submit supplemental info on the same ticket


**Source:** 21-A4. **Caption:** Submit supplemental info on the same ticket.

[Open this scenario](prototype-insurance.html?case=21-A4b)

**Desktop**

[![21-A4b — Submit supplemental info on the same ticket — Desktop](../images/insurance/uc21-a4b-desktop.png)](../images/insurance/uc21-a4b-desktop.png)

**Mobile**

[![21-A4b — Submit supplemental info on the same ticket — Mobile](../images/insurance/uc21-a4b-mobile.png)](../images/insurance/uc21-a4b-mobile.png)


#### 21-A5 — Session expired while submitting request


**Source:** 21-A5. **Caption:** Session expired while submitting request.

[Open this scenario](prototype-insurance.html?case=21-A5)

**Desktop**

[![21-A5 — Session expired while submitting request — Desktop](../images/insurance/uc21-a5-desktop.png)](../images/insurance/uc21-a5-desktop.png)

**Mobile**

[![21-A5 — Session expired while submitting request — Mobile](../images/insurance/uc21-a5-mobile.png)](../images/insurance/uc21-a5-mobile.png)


#### 21-S1 — Submitting request, duplicate submission blocked


**Source:** Shared §10; UC-21 basic 3. **Caption:** Submitting request, duplicate submission blocked.

[Open this scenario](prototype-insurance.html?case=21-S1)

**Desktop**

[![21-S1 — Submitting request, duplicate submission blocked — Desktop](../images/insurance/uc21-s1-desktop.png)](../images/insurance/uc21-s1-desktop.png)

**Mobile**

[![21-S1 — Submitting request, duplicate submission blocked — Mobile](../images/insurance/uc21-s1-mobile.png)](../images/insurance/uc21-s1-mobile.png)


### UC-22 — Admin decisions and payouts
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

#### 22-B1 — Admin queue filtered by type and status


**Source:** UC-22 basic 1. **Caption:** Admin queue filtered by type and status.

[Open this scenario](prototype-insurance.html?case=22-B1)

**Desktop**

[![22-B1 — Admin queue filtered by type and status — Desktop](../images/insurance/uc22-b1-desktop.png)](../images/insurance/uc22-b1-desktop.png)

**Mobile**

[![22-B1 — Admin queue filtered by type and status — Mobile](../images/insurance/uc22-b1-mobile.png)](../images/insurance/uc22-b1-mobile.png)


#### 22-B2 — Review ticket record and verify root cause


**Source:** UC-22 basic 2–3. **Caption:** Review ticket record and verify root cause.

[Open this scenario](prototype-insurance.html?case=22-B2)

**Desktop**

[![22-B2 — Review ticket record and verify root cause — Desktop](../images/insurance/uc22-b2-desktop.png)](../images/insurance/uc22-b2-desktop.png)

**Mobile**

[![22-B2 — Review ticket record and verify root cause — Mobile](../images/insurance/uc22-b2-mobile.png)](../images/insurance/uc22-b2-mobile.png)


#### 22-B3 — Review refund decision


**Source:** UC-22 basic 4. **Caption:** Review refund decision.

[Open this scenario](prototype-insurance.html?case=22-B3)

**Desktop**

[![22-B3 — Review refund decision — Desktop](../images/insurance/uc22-b3-desktop.png)](../images/insurance/uc22-b3-desktop.png)

**Mobile**

[![22-B3 — Review refund decision — Mobile](../images/insurance/uc22-b3-mobile.png)](../images/insurance/uc22-b3-mobile.png)


#### 22-B4 — Approved, outward transfer pending


**Source:** UC-22 basic 4. **Caption:** Approved, outward transfer pending.

[Open this scenario](prototype-insurance.html?case=22-B4)

**Desktop**

[![22-B4 — Approved, outward transfer pending — Desktop](../images/insurance/uc22-b4-desktop.png)](../images/insurance/uc22-b4-desktop.png)

**Mobile**

[![22-B4 — Approved, outward transfer pending — Mobile](../images/insurance/uc22-b4-mobile.png)](../images/insurance/uc22-b4-mobile.png)


#### 22-B5 — Outward refund transfer verified and completed


**Source:** UC-22 basic 5. **Caption:** Outward refund transfer verified and completed.

[Open this scenario](prototype-insurance.html?case=22-B5)

**Desktop**

[![22-B5 — Outward refund transfer verified and completed — Desktop](../images/insurance/uc22-b5-desktop.png)](../images/insurance/uc22-b5-desktop.png)

**Mobile**

[![22-B5 — Outward refund transfer verified and completed — Mobile](../images/insurance/uc22-b5-mobile.png)](../images/insurance/uc22-b5-mobile.png)


#### 22-A1a — Request more information, keep awaiting-info status


**Source:** 22-A1. **Caption:** Request more information, keep awaiting-info status.

[Open this scenario](prototype-insurance.html?case=22-A1a)

**Desktop**

[![22-A1a — Request more information, keep awaiting-info status — Desktop](../images/insurance/uc22-a1a-desktop.png)](../images/insurance/uc22-a1a-desktop.png)

**Mobile**

[![22-A1a — Request more information, keep awaiting-info status — Mobile](../images/insurance/uc22-a1a-mobile.png)](../images/insurance/uc22-a1a-mobile.png)


#### 22-A1b — Learner unreachable, keep ticket under review


**Source:** 22-A1. **Caption:** Learner unreachable, keep ticket under review.

[Open this scenario](prototype-insurance.html?case=22-A1b)

**Desktop**

[![22-A1b — Learner unreachable, keep ticket under review — Desktop](../images/insurance/uc22-a1b-desktop.png)](../images/insurance/uc22-a1b-desktop.png)

**Mobile**

[![22-A1b — Learner unreachable, keep ticket under review — Mobile](../images/insurance/uc22-a1b-mobile.png)](../images/insurance/uc22-a1b-mobile.png)


#### 22-A2a — Rejected, displaying saved reason


**Source:** 22-A2. **Caption:** Rejected, displaying saved reason.

[Open this scenario](prototype-insurance.html?case=22-A2a)

**Desktop**

[![22-A2a — Rejected, displaying saved reason — Desktop](../images/insurance/uc22-a2a-desktop.png)](../images/insurance/uc22-a2a-desktop.png)

**Mobile**

[![22-A2a — Rejected, displaying saved reason — Mobile](../images/insurance/uc22-a2a-mobile.png)](../images/insurance/uc22-a2a-mobile.png)


#### 22-A2b — Zero refund amount, resolved without transfer


**Source:** 22-A2. **Caption:** Zero refund amount, resolved without transfer.

[Open this scenario](prototype-insurance.html?case=22-A2b)

**Desktop**

[![22-A2b — Zero refund amount, resolved without transfer — Desktop](../images/insurance/uc22-a2b-desktop.png)](../images/insurance/uc22-a2b-desktop.png)

**Mobile**

[![22-A2b — Zero refund amount, resolved without transfer — Mobile](../images/insurance/uc22-a2b-mobile.png)](../images/insurance/uc22-a2b-mobile.png)


#### 22-A3 — Already handled by another Administrator


**Source:** 22-A3. **Caption:** Already handled by another Administrator.

[Open this scenario](prototype-insurance.html?case=22-A3)

**Desktop**

[![22-A3 — Already handled by another Administrator — Desktop](../images/insurance/uc22-a3-desktop.png)](../images/insurance/uc22-a3-desktop.png)

**Mobile**

[![22-A3 — Already handled by another Administrator — Mobile](../images/insurance/uc22-a3-mobile.png)](../images/insurance/uc22-a3-mobile.png)


#### 22-A4a — Outward transfer failed, preserving existing payout record


**Source:** 22-A4. **Caption:** Outward transfer failed, preserving existing payout record.

[Open this scenario](prototype-insurance.html?case=22-A4a)

**Desktop**

[![22-A4a — Outward transfer failed, preserving existing payout record — Desktop](../images/insurance/uc22-a4a-desktop.png)](../images/insurance/uc22-a4a-desktop.png)

**Mobile**

[![22-A4a — Outward transfer failed, preserving existing payout record — Mobile](../images/insurance/uc22-a4a-mobile.png)](../images/insurance/uc22-a4a-mobile.png)


#### 22-A4b — Outward transfer outcome uncertain


**Source:** 22-A4. **Caption:** Outward transfer outcome uncertain.

[Open this scenario](prototype-insurance.html?case=22-A4b)

**Desktop**

[![22-A4b — Outward transfer outcome uncertain — Desktop](../images/insurance/uc22-a4b-desktop.png)](../images/insurance/uc22-a4b-desktop.png)

**Mobile**

[![22-A4b — Outward transfer outcome uncertain — Mobile](../images/insurance/uc22-a4b-mobile.png)](../images/insurance/uc22-a4b-mobile.png)


#### 22-A5a — Learner agrees to reopen recruitment


**Source:** 22-A5. **Caption:** Learner agrees to reopen recruitment.

[Open this scenario](prototype-insurance.html?case=22-A5a)

**Desktop**

[![22-A5a — Learner agrees to reopen recruitment — Desktop](../images/insurance/uc22-a5a-desktop.png)](../images/insurance/uc22-a5a-desktop.png)

**Mobile**

[![22-A5a — Learner agrees to reopen recruitment — Mobile](../images/insurance/uc22-a5a-mobile.png)](../images/insurance/uc22-a5a-mobile.png)


#### 22-A5b — No Learner consent: do not reopen recruitment automatically


**Source:** 22-A5. **Caption:** No Learner consent: do not reopen recruitment automatically.

[Open this scenario](prototype-insurance.html?case=22-A5b)

**Desktop**

[![22-A5b — No Learner consent: do not reopen recruitment automatically — Desktop](../images/insurance/uc22-a5b-desktop.png)](../images/insurance/uc22-a5b-desktop.png)

**Mobile**

[![22-A5b — No Learner consent: do not reopen recruitment automatically — Mobile](../images/insurance/uc22-a5b-mobile.png)](../images/insurance/uc22-a5b-mobile.png)


#### 22-A5c — Late transfer: refund amount without restoring class


**Source:** 18-A6; 22 basic 3–4. **Caption:** Late transfer: refund amount without restoring class.

[Open this scenario](prototype-insurance.html?case=22-A5c)

**Desktop**

[![22-A5c — Late transfer: refund amount without restoring class — Desktop](../images/insurance/uc22-a5c-desktop.png)](../images/insurance/uc22-a5c-desktop.png)

**Mobile**

[![22-A5c — Late transfer: refund amount without restoring class — Mobile](../images/insurance/uc22-a5c-mobile.png)](../images/insurance/uc22-a5c-mobile.png)


#### 22-A5d — Late transfer: exception to accept fee with Learner consent


**Source:** 18-A6; 22 basic 3–4. **Caption:** Late transfer: exception to accept fee with Learner consent.

[Open this scenario](prototype-insurance.html?case=22-A5d)

**Desktop**

[![22-A5d — Late transfer: exception to accept fee with Learner consent — Desktop](../images/insurance/uc22-a5d-desktop.png)](../images/insurance/uc22-a5d-desktop.png)

**Mobile**

[![22-A5d — Late transfer: exception to accept fee with Learner consent — Mobile](../images/insurance/uc22-a5d-mobile.png)](../images/insurance/uc22-a5d-mobile.png)


#### 22-A6 — Decision saved, notification delayed


**Source:** 22-A6. **Caption:** Decision saved, notification delayed.

[Open this scenario](prototype-insurance.html?case=22-A6)

**Desktop**

[![22-A6 — Decision saved, notification delayed — Desktop](../images/insurance/uc22-a6-desktop.png)](../images/insurance/uc22-a6-desktop.png)

**Mobile**

[![22-A6 — Decision saved, notification delayed — Mobile](../images/insurance/uc22-a6-mobile.png)](../images/insurance/uc22-a6-mobile.png)


#### 22-A7a — Unable to load Admin queue


**Source:** 22-A7. **Caption:** Unable to load Admin queue.

[Open this scenario](prototype-insurance.html?case=22-A7a)

**Desktop**

[![22-A7a — Unable to load Admin queue — Desktop](../images/insurance/uc22-a7a-desktop.png)](../images/insurance/uc22-a7a-desktop.png)

**Mobile**

[![22-A7a — Unable to load Admin queue — Mobile](../images/insurance/uc22-a7a-mobile.png)](../images/insurance/uc22-a7a-mobile.png)


#### 22-A7b — Admin permission revoked: private content hidden


**Source:** 22-A7. **Caption:** Admin permission revoked: private content hidden.

[Open this scenario](prototype-insurance.html?case=22-A7b)

**Desktop**

[![22-A7b — Admin permission revoked: private content hidden — Desktop](../images/insurance/uc22-a7b-desktop.png)](../images/insurance/uc22-a7b-desktop.png)

**Mobile**

[![22-A7b — Admin permission revoked: private content hidden — Mobile](../images/insurance/uc22-a7b-mobile.png)](../images/insurance/uc22-a7b-mobile.png)


#### 22-R1 — Tutor cancelled with reason, awaiting Admin arbitration


**Source:** 18-A7; 22 basic 1. **Caption:** Tutor cancelled with reason, awaiting Admin arbitration.

[Open this scenario](prototype-insurance.html?case=22-R1)

**Desktop**

[![22-R1 — Tutor cancelled with reason, awaiting Admin arbitration — Desktop](../images/insurance/uc22-r1-desktop.png)](../images/insurance/uc22-r1-desktop.png)

**Mobile**

[![22-R1 — Tutor cancelled with reason, awaiting Admin arbitration — Mobile](../images/insurance/uc22-r1-mobile.png)](../images/insurance/uc22-r1-mobile.png)


#### 22-R2 — Reverse deposit forfeiture after confirming Learner fault


**Source:** UC-22 special requirements. **Caption:** Reverse deposit forfeiture after confirming Learner fault.

[Open this scenario](prototype-insurance.html?case=22-R2)

**Desktop**

[![22-R2 — Reverse deposit forfeiture after confirming Learner fault — Desktop](../images/insurance/uc22-r2-desktop.png)](../images/insurance/uc22-r2-desktop.png)

**Mobile**

[![22-R2 — Reverse deposit forfeiture after confirming Learner fault — Mobile](../images/insurance/uc22-r2-mobile.png)](../images/insurance/uc22-r2-mobile.png)


#### 22-R3 — Delayed deposit return: does not create a duplicate refund right

**Source:** UC-22 special requirements. **Caption:** Delayed deposit return: does not create a duplicate refund right.

[Open this scenario](prototype-insurance.html?case=22-R3)

**Desktop**

[![22-R3 — Delayed deposit return: does not create a duplicate refund right — Desktop](../images/insurance/uc22-r3-desktop.png)](../images/insurance/uc22-r3-desktop.png)

**Mobile**

[![22-R3 — Delayed deposit return: does not create a duplicate refund right — Mobile](../images/insurance/uc22-r3-mobile.png)](../images/insurance/uc22-r3-mobile.png)


#### 22-Q1 — Admin queue empty


**Source:** Shared §10; UC-22 basic 1. **Caption:** Admin queue empty.

[Open this scenario](prototype-insurance.html?case=22-Q1)

**Desktop**

[![22-Q1 — Admin queue empty — Desktop](../images/insurance/uc22-q1-desktop.png)](../images/insurance/uc22-q1-desktop.png)

**Mobile**

[![22-Q1 — Admin queue empty — Mobile](../images/insurance/uc22-q1-mobile.png)](../images/insurance/uc22-q1-mobile.png)


#### 22-Q2 — Admin filter returns no matching records


**Source:** Shared §10; UC-22 basic 1. **Caption:** When no records match, the applied keyword remains visible for correction or clearing.

[Open this scenario](prototype-insurance.html?case=22-Q2)

**Desktop**

[![22-Q2 — Admin filter returns no matching records — Desktop](../images/insurance/uc22-q2-desktop.png)](../images/insurance/uc22-q2-desktop.png)

**Mobile**

[![22-Q2 — Admin filter returns no matching records — Mobile](../images/insurance/uc22-q2-mobile.png)](../images/insurance/uc22-q2-mobile.png)


#### 22-S1 — Saving approval decision


**Source:** Shared §10; UC-22 basic 4. **Caption:** Saving approval decision.

[Open this scenario](prototype-insurance.html?case=22-S1)

**Desktop**

[![22-S1 — Saving approval decision — Desktop](../images/insurance/uc22-s1-desktop.png)](../images/insurance/uc22-s1-desktop.png)

**Mobile**

[![22-S1 — Saving approval decision — Mobile](../images/insurance/uc22-s1-mobile.png)](../images/insurance/uc22-s1-mobile.png)


#### 22-S2 — Recording outward transfer, not yet marked completed


**Source:** Shared §10; UC-22 basic 5. **Caption:** Recording outward transfer, not yet marked completed.

[Open this scenario](prototype-insurance.html?case=22-S2)

**Desktop**

[![22-S2 — Recording outward transfer, not yet marked completed — Desktop](../images/insurance/uc22-s2-desktop.png)](../images/insurance/uc22-s2-desktop.png)

**Mobile**

[![22-S2 — Recording outward transfer, not yet marked completed — Mobile](../images/insurance/uc22-s2-mobile.png)](../images/insurance/uc22-s2-mobile.png)

---

### PA5 review remediation captures
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

The captures below illustrate the PA5 post-review behavior for unified VietQR paid confirmation (deposit and brokerage fee) and auto-resolved payment-exception ticket closure.

#### 18-PA5-PAID-DEPOSIT — Postpaid deposit paid confirmation (QR & sandbox hidden)

**Source:** UC-18 PA5 review remediation (`VietQrPaymentView`). **Caption:** Centered paid-confirmation card for `postpaid_deposit` with QR and countdown hidden.

[Open this scenario](prototype-insurance.html?case=18-PA5-PAID-DEPOSIT)

**Desktop**

[![18-PA5-PAID-DEPOSIT — Postpaid deposit paid confirmation — Desktop](../images/insurance/uc18-pa5-paid-deposit-desktop.png)](../images/insurance/uc18-pa5-paid-deposit-desktop.png)

**Mobile**

[![18-PA5-PAID-DEPOSIT — Postpaid deposit paid confirmation — Mobile](../images/insurance/uc18-pa5-paid-deposit-mobile.png)](../images/insurance/uc18-pa5-paid-deposit-mobile.png)

#### 18-PA5-PAID-FEE — Brokerage fee paid confirmation (QR & sandbox hidden)

**Source:** UC-18 PA5 review remediation (`VietQrPaymentView`). **Caption:** Centered paid-confirmation card for `prepaid_fee`/`postpaid_fee` with QR and countdown hidden.

[Open this scenario](prototype-insurance.html?case=18-PA5-PAID-FEE)

**Desktop**

[![18-PA5-PAID-FEE — Brokerage fee paid confirmation — Desktop](../images/insurance/uc18-pa5-paid-fee-desktop.png)](../images/insurance/uc18-pa5-paid-fee-desktop.png)

**Mobile**

[![18-PA5-PAID-FEE — Brokerage fee paid confirmation — Mobile](../images/insurance/uc18-pa5-paid-fee-mobile.png)](../images/insurance/uc18-pa5-paid-fee-mobile.png)

#### 22-PA5-EXC-CLOSED — Payment exception completed & linked payment ticket auto-resolved

**Source:** UC-22 PA5 review remediation (`AdminDisputeDetail` + Migration `#20`). **Caption:** Completed unapplied-transfer refund with linked payment ticket auto-resolved (`no_payout`) and decision/ledger controls hidden.

[Open this scenario](prototype-insurance.html?case=22-PA5-EXC-CLOSED)

**Desktop**

[![22-PA5-EXC-CLOSED — Payment exception completed & ticket auto-resolved — Desktop](../images/insurance/uc22-pa5-exc-closed-desktop.png)](../images/insurance/uc22-pa5-exc-closed-desktop.png)

**Mobile**

[![22-PA5-EXC-CLOSED — Payment exception completed & ticket auto-resolved — Mobile](../images/insurance/uc22-pa5-exc-closed-mobile.png)](../images/insurance/uc22-pa5-exc-closed-mobile.png)

## Current screen behavior
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

Only the latest query updates queue rows, totals, loading and errors. Typing waits 300 ms. Enter flushes pending input once. A failed read offers retry. A late payout decision cannot publish feedback into a different tab or filter. An unresolved fee plan retains its choice and operation identifier in the active view until reconciliation.

When a payout review succeeds after the reviewer returns to the payout list, refresh the visible list without replaying feedback from the previous view. Do not refresh an unrelated ledger. For selection and transaction tabs, Left, Right, Home and End move focus. Enter or Space activates the focused tab and requests its data. The selected tab labels the results panel.

If a review times out after 30 seconds, loses its response or returns a different account or decision, keep both actions locked for that account. **Kiểm tra trạng thái** reloads the current filter without submitting another decision. A pending or missing row does not prove success. Use **Tất cả** to inspect the recorded result. Clear the uncertainty when the server reports verified or rejected. Other accounts remain reviewable.

A same-tab session marker, keyed by administrator and payout account identifiers, protects the decision across navigation and reloads. It contains no bank details or rejection reason. If session storage is unavailable, the in-memory lock lasts only while the queue remains mounted. It does not coordinate separate browser tabs.
