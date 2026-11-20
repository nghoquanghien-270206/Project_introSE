# Insurance and Transactions — Use-Case Specifications
**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển (pending peer review) | **Editor:** Nguyễn Thúy Hiền

**Scope:** UC-18, UC-19, UC-21 and UC-22, owned by Nguyễn Thúy Hiền. This focused deliverable documents Transactions, brokerage fees, deposits, insurance, support claims and Admin refunds. Booking screens are outside this change. First-lesson timestamps and assignment state remain integration dependencies.

**Artifacts:** [Interactive HTML prototype](prototype-insurance.html), [screenshot catalog below](#prototype-and-screenshot-catalog), [shared UI/UX standards](shared-ui-ux-guidelines.md). Screenshots are in `../images/insurance/`.

## UC-18 / FEE-01 · Settle Brokerage Fee via VietQR
**Author:** Nguyễn Thúy Hiền · **Reviewer:** Nguyễn Hồ Quang Hiển (pending review) · **Editor:** Nguyễn Thúy Hiền

**Actors:** Verified Tutor, Learner/learner, authorized Administrator for exceptions, inbound payment/reconciliation provider and configured outbound payout provider. VietQR supplies the inbound payment QR/reference; a QR image alone does not execute or verify a transfer.

**Description:** The Tutor settles the applicable brokerage fee for one selected match. During the two-month launch promotion, a Tutor choosing postpaid pays a separate deposit before contact release, confirms continuation within 24 hours after the first paid lesson ends, and has 15 minutes from that confirmation to pay the full 35% fee. The Learner pays no brokerage fee.

**Preconditions:** The Tutor is signed in, verified, selected for this match and authorized to pay for it. The match has an agreed lesson price and weekly session count. The match has an agreed official weekly timetable. The initial fee/deposit is collected BEFORE the first-lesson report; its stored end timestamp is required only before running post-lesson deadlines. Before taking a postpaid deposit, obtain the Tutor's registered, verified payout bank account so deposit return does not depend on whoever sent the inbound transfer. A payment attempt is permitted only for an eligible plan and the relevant obligation.

### Fee policy and launch eligibility

| Policy | Eligible period or condition | Brokerage fee | Deposit and contact release |
|---|---|---|---|
| Launch prepaid | 01/12/2026 00:00 inclusive to 01/02/2027 00:00 exclusive, Asia/Ho_Chi_Minh | 30% of first-month tuition, paid before contact release | No postpaid deposit. Release contact only after the full fee is reconciled and the match is still eligible. |
| Launch postpaid | The full 100.000 VND deposit is received during the launch period and is subsequently reconciled | Full 35% of first-month tuition, due after the Tutor confirms continuation | Collect the separate 100.000 VND deposit before releasing learner contact information. It is not an installment of the 35% fee. |
| Standard prepaid | New plan commitments from 01/02/2027 00:00, Asia/Ho_Chi_Minh | 35% of first-month tuition, paid before contact release | No postpaid option or postpaid deposit for a new commitment. |

- Launch availability is a platform launch period, not two months from each Tutor's registration or each class posting. The launch window covers December 2026 and January 2027.
- A launch-postpaid match whose deposit was received within that window keeps its 35% postpaid plan even if its first lesson, confirmation, payment or deposit return occurs after the window ends. Apply the verified bank receipt timestamp when reconciliation is delayed across the cutoff. A plan selection or unpaid QR alone does not reserve promotion eligibility.
- A previously settled launch-prepaid fee remains at its recorded 30% rate; do not retrospectively charge another 5%. An unpaid launch quote does not authorize new 30% prepaid or postpaid commitments after the cutoff. An expired quote must be refreshed and accepted before a new payment; a transfer against an ineligible/expired quote is reconciled for Admin review, not silently converted into another plan.
- Store the policy version, applicable rate, agreed lesson price, weekly lesson count, quoted tuition, quoted fee and qualifying payment timestamps on the match. Do not change an already committed plan or a payment obligation because the promotion ends or listing prices later change. A disputed quote goes to Admin review.
- First-month tuition = agreed price per lesson × agreed sessions per week × 4. Brokerage fee = applicable commission rate × first-month tuition. Show the calculation, whole-VND payable amount and applicable plan before the Tutor pays.
- Example: 250.000 VND per lesson × 2 lessons per week × 4 = 2.000.000 VND first-month tuition. Launch prepaid costs 600.000 VND. Launch postpaid costs a separate 100.000 VND deposit plus the full 700.000 VND fee; after a qualifying 100.000 VND deposit return, net brokerage cost is 700.000 VND. Standard prepaid costs 700.000 VND. Do not present the postpaid remainder as 600.000 VND.

### Authoritative timestamps and deadlines

| Timestamp | Definition and required behavior |
|---|---|
| `first_lesson_end_at` | End of the first confirmed paid lesson as stored in UC-17. It is not the Tutor's later click time, an unrecorded telephone arrangement, or the time a payment page was opened. A canceled appointment or an actively disputed no-show goes to the occurrence/cause review in 18-A9 rather than being assumed delivered. |
| `continuation_due_at` | `first_lesson_end_at + 24 hours`. The Tutor can record continuation at or before this timestamp. At the end of the lesson, show the exact deadline as well as the countdown. |
| `tutor_continued_at` | Server-recorded time of the Tutor's first valid **Tiếp tục nhận lớp** confirmation. An identical retry returns the existing confirmation; it does not start another payment window. |
| `commission_due_at` | `tutor_continued_at + 15 minutes`. This is a full 15-minute window even if confirmation occurs near the end of the 24-hour window. Returning to the screen or reissuing a QR does not restart it. |
| `commission_received_at` | Trusted timestamp when the receiving bank actually received the full fee under the correct payment reference. A qualifying payment is on time when this timestamp is at or before `commission_due_at`. A screenshot, payer-entered time or time of QR scanning is not proof of receipt. |
| `commission_reconciled_at` | Time TutorBridge verifies the payment's recipient, reference, full amount and bank receipt timestamp. A later callback or reconciliation does not turn an on-time payment into a late payment. |
| `deposit_return_due_at` | For the normal on-time payment flow, `commission_reconciled_at + 24 hours`. Automatically return the full 100.000 VND within this period to the Tutor's registered, verified payout account. This replaces the former fixed 08:00 next-day refund. |

**Timing example:** A first lesson ends at 19:00 on 05/12/2026. Continuation can be confirmed through 19:00 on 06/12/2026. If the Tutor confirms at 18:59 on 06/12, fee payment is allowed through 19:14 on 06/12. If the bank receives 700.000 VND at 19:13 but reconciliation completes at 19:20, payment is on time and deposit return is due by 19:20 on 07/12. A bank receipt at 19:15 is late and follows Admin review; the normal deposit return is not automatically authorized.

The 08:00 time is retained only for the Admin review of a Tutor's **Không tiếp tục dạy** report on the next Vietnam calendar day. It is not a replacement for the 24-hour confirmation window, the 15-minute payment window or the rolling 24-hour deposit-return deadline.

### Basic flow: launch-postpaid plan

1. From the selected match, the Tutor opens **Phương án phí nhận lớp**. TutorBridge shows the plan eligibility, tuition formula, fee of 35%, separate 100.000 VND deposit, contact gate, confirmation/payment deadlines, deposit-return conditions and default consequences. State explicitly that the first lesson is paid normally by the learner.
2. The Tutor selects **Trả sau 35% · Cọc 100.000 ₫** and reviews the payout bank account. TutorBridge creates a deposit obligation and VietQR attempt with the exact deposit amount and reference. Before receiving and reconciling that deposit, keep the learner's protected phone/address/contact fields locked.
3. The Tutor pays the deposit. TutorBridge verifies the bank result and promotion eligibility, records the deposit once as held, saves the postpaid policy snapshot and issues the deposit receipt. When the match/access checks also pass, release only the authorized learner contact information. An image of a transfer or **Tôi đã chuyển tiền** button cannot unlock it.
4. The confirmed first paid lesson takes place under UC-17. At `first_lesson_end_at`, TutorBridge displays **Chờ xác nhận tiếp tục dạy**, `continuation_due_at`, the 35% quote and both continuation choices. The learner can independently confirm continued learning; a missing learner click is not a payment blocker and is not treated as refusal.
5. Before or at `continuation_due_at`, the Tutor chooses **Tiếp tục nhận lớp**. Show a final confirmation explaining that this action starts the 15-minute payment window and that missing payment can forfeit the deposit and cancel the Tutor's assignment. On confirmation, record `tutor_continued_at` once, set `commission_due_at`, and create/open the fee QR. Do not let a reload, repeated confirmation, duplicate request or replacement QR extend that timestamp.
6. Show the full 35% amount, original payment reference, exact deadline and countdown. The Tutor transfers the full fee within the 15-minute window. The deposit is not subtracted from it. Pending transfer verification is displayed as **Chờ xác nhận thanh toán**, with a status-check action rather than an unsupported success message.
7. Reconcile the full amount and trusted bank receipt timestamp. If the payment is on time, record the brokerage fee once, issue its receipt, and send the appropriate continuation/payment handoff to UC-16. The learner's app confirmation is not a prerequisite for this payment, receipt or normal deposit return. A known learner refusal or existing support case remains visible for Admin resolution; it is not erased by the Tutor's payment.
8. Schedule the automatic return of the separate 100.000 VND deposit no later than `deposit_return_due_at`. Display **Chờ hoàn cọc**, the separate 100.000 ₫ amount, destination account and the exact return deadline. The destination is the Tutor's registered, verified payout account, not automatically the account that sent the deposit.
9. Execute the outward transfer with duplicate protection. Reconcile the payout result, store its reference and mark **Đã hoàn cọc** only after actual transfer success. A qualifying later brokerage-insurance claim is processed separately under UC-19/UC-22.

### Alternative flows and exception handling

- **18-A1 · Prepaid plan.** Show the applicable 30% launch or 35% standard prepaid quote and policy version. Collect and reconcile the full brokerage fee before releasing learner contact details. Do not collect the launch-postpaid deposit or impose the postpaid 15-minute payment window on an already prepaid match. learner-caused early termination of a paid match follows the applicable insurance/support rules.
- **18-A2 · Deposit not paid, mismatched or received after the promotion cutoff.** Keep contact details locked until an eligible full deposit is reconciled. A partial, mismatched or out-of-period transfer goes to transaction review. Do not label the Tutor eligible merely because a QR was generated while the promotion was open; do not silently keep a payment against an ineligible offer.
- **18-A3 · QR generation fails, QR expires or the payment response is uncertain.** Check the existing attempt before retry/reissue. Keep the same obligation/reference and any existing final payment deadline. A status check or reissued QR does not grant another 15 minutes. A request timeout does not prove failure; show **Chưa xác định kết quả thanh toán**, retain the reference and reconcile before inviting another transfer.
- **18-A4 · No continuation confirmation within 24 hours.** If no valid continuation or timely learner-caused dispute is recorded, expire the postpaid continuation opportunity, forfeit the deposit and cancel this Tutor's assignment. Notify both participants and record the cause. Do not silently renew the confirmation period. Keep the class posting/history and ask the learner whether to reopen recruitment through UC-16.
- **18-A5 · Tutor confirms but no on-time fee is received.** At `commission_due_at`, prevent further automatic progression and reconcile outstanding payment evidence before finalizing default. If the receiving bank confirms no qualifying on-time payment, forfeit the deposit and cancel the Tutor's assignment. If the bank/provider is temporarily unavailable, show a pending reconciliation state; do not forfeit a deposit solely because a callback has not arrived. This verification does not extend the bank-receipt deadline. A later verified on-time receipt follows the normal flow without an unjustified forfeiture.
- **18-A6 · Fee actually received after its 15-minute deadline.** Keep the full transfer in **Thanh toán trễ · Chờ Admin xử lý** and link it to the original obligation. No automatic receipt of compliant settlement, deposit return or restoration of a canceled assignment follows from the late transfer. Admin reviews payment timing, the current assignment and the learner's willingness to continue through UC-22. Continued teaching can be reinstated only by an explicit authorized decision with the learner's agreement and an eligible match. The late-transfer decision also records how the received money is applied or refunded. A late transfer alone does not reverse a deposit forfeiture; a disputed learner-caused cancellation is reviewed under 18-A8. Do not automatically reopen recruitment or displace another Tutor while deciding this exception.
- **18-A7 · Tutor chooses not to continue.** Require **Lý do không tiếp tục dạy**, record the submission and notify the learner that continuation with this Tutor is not proceeding. Schedule the Admin report for review at 08:00 on the next Vietnam calendar day. The Tutor's unilateral change of mind does not qualify for deposit return; the deposit is forfeited unless Admin verifies a learner-caused event under 18-A8. Do not create a 35% fee merely because a refusal form was submitted. If a payment already exists, retain it for the relevant transaction/insurance review rather than silently issuing another payment or refund.
- **18-A8 · learner-caused cancellation or refusal.** The learner reports refusal through the support form to Admin; the Tutor can also submit a deposit-return claim through UC-21. Require actual supporting evidence for deposit return, such as the learner's message, a relevant photo showing the inaccessible/closed lesson location, or an authorized record of the learner's support report to Admin. A bare written allegation is insufficient. Hold the disputed deposit while Admin verifies cause and evidence; do not automatically forfeit it while that review is pending. If verified, authorize full deposit return even when no brokerage fee has yet been collected. If the 35% fee was already paid, assess that fee separately under 30-day insurance, counting the delivered first lesson. The same protection applies when the Tutor paid without knowing the learner had already refused. If Admin rejects learner causation, apply the recorded Tutor/default outcome and provide reasons.
- **18-A9 · First appointment canceled or a participant does not attend.** Do not falsely mark a lesson as delivered or calculate a taught-session deduction for it. Require a support case so Admin can verify occurrence/cause and the deposit outcome. Do not run the normal delivered-lesson continuation/default path against a canceled appointment or finalize deposit forfeiture while its learner-cause report is actively under review. Keep the original timestamp and event history; a rejected claim is resolved against those recorded facts, not a newly invented payment window. learner-caused non-attendance follows 18-A8 with evidence; Tutor-caused non-attendance does not qualify for deposit return. A reported no-show is not an off-app rescheduling option and cannot reset a deadline by itself.
- **18-A10 · Partial, overpaid, wrong-reference or duplicate transfer.** Reconcile against the intended obligation and show the verified amount. A partial or mismatched transfer is not full 35% settlement; route exceptions to Admin. Duplicate provider callbacks create no additional receipt, settlement or deposit return. Record excess/duplicate money separately for reconciliation; never silently count it as a second fee.
- **18-A11 · Deposit payout fails or its result is uncertain.** Keep **Chờ hoàn cọc** or **Hoàn cọc chưa xác định**, retain the original outward-transfer reference and reconcile before retry. Escalate a failed/overdue payout to Admin; do not mark it successful, move the original due time forward or send a duplicate refund to hide a failure. Verify that the destination is the Tutor's authorized payout account and record any authorized correction.
- **18-A12 · Missing/changed quote or lost access.** Withhold a new payment until the participant, amount, plan and assignment are verified. Ask the Tutor to review a legitimately revised quote rather than changing the amount after confirmation. An expired session or another person's payment reference never exposes contact or payment data.
- **18-A13 · Notification fails.** Preserve the verified deposit, payment, default or refund result and its receipt/status in **Giao dịch**. Retry notification separately; it must not repeat the transfer, alter a deadline or change the recorded cause.

### Financial boundaries and recorded outcomes

| Event | Deposit outcome | Brokerage fee and assignment outcome |
|---|---|---|
| Full 35% received on time and reconciled | Return full 100.000 VND within 24 hours of reconciliation | Record one settled fee; continue through UC-16, subject to recorded learner-caused dispute/cancellation. |
| No Tutor confirmation within 24 hours, no qualifying dispute | Forfeit 100.000 VND | Cancel this Tutor's assignment; learner chooses whether to reopen recruitment. |
| Confirmation recorded, no qualifying on-time payment | Forfeit after authoritative reconciliation, unless a learner-caused case requires review | Cancel this Tutor's assignment; any actual late transfer is reviewed by Admin. |
| Verified learner-caused cancellation, no fee paid | Return full 100.000 VND after Admin approval | No uncollected 35% fee is treated as a refund. Record delivered tuition sessions separately. |
| Verified learner-caused cancellation, fee already paid | Return a still-held deposit once, or retain the existing completed return | Apply UC-19 to the paid brokerage fee; do not refund the deposit again as insurance. |
| Tutor declines or causes the no-show, without verified learner cause | Forfeit 100.000 VND | No automatic restoration or deposit return; any existing fee/transfer gets its own authorized review. |
| Fee received late | No automatic return or reversal of forfeiture | Admin reviews the late transfer and any reinstatement with the learner; no automatic assignment restoration. |

Deposit receipt, held amount, forfeiture decision, deposit-return obligation, outward-transfer attempts and brokerage-payment obligation are distinct records. At most one full deposit return and one recognized brokerage-fee settlement exist per match; a late settlement accepted by Admin retains its explicit exception label and original timestamps. A learner-cause dispute changes the entitlement only through an audited Admin decision; it cannot produce a second deposit return after one has already succeeded.

**Postconditions:** A reconciled prepaid fee or qualifying reconciled postpaid deposit controls contact release. A normal postpaid continuation has one stored 24-hour confirmation deadline and, after confirmation, one 15-minute fee deadline. Timely settled postpaid payment has one deposit-return obligation. Defaults, learner-caused disputes, late transfers and payout failures remain visible with their actual cause, money status and authorized next actor. Canceling a Tutor assignment does not delete the learner's posting or automatically reactivate reserve applicants.

**Special requirements:** Use trusted bank receipt times for incoming-payment timeliness, server timestamps for confirmation, and reconciled payout results for completed refunds. Store all deadlines with timezone-aware precision and display Vietnam time. Enforce checks and duplicate protection on the server and in background jobs, including campaign rollover and concurrent deadline/payment events. Automatic deposit return requires a configured outward-payment integration; generating a VietQR code or creating a job is not evidence that money was returned. A service outage keeps truthful pending/overdue states and requires escalation rather than a fictitious refund. Preserve an audit of the policy snapshot, event timestamps, evidence-based decisions, transaction references and notifications (NFR-07 and NFR-11).

**Interface behavior:** Use a feature-owned plan comparison/quote within the shared shell; the standard offer shows 35% prepaid only, while a grandfathered match shows its recorded postpaid eligibility. Identify every monetary line by type and unit; show both the full 35% fee and the separate deposit so no apparent 100.000 ₫ deduction is suggested. Explain contact locking before payment, show the current QR/reference and bank-copy controls, and expose the server-derived 24-hour/15-minute/return deadlines only where applicable. Distinguish the incoming bank receipt time from reconciliation time in transaction detail and late-transfer review. learner confirmation status is informational for the payment action, not an extra disabled-button condition. Unknown payment/return states retain a status-check link across permitted navigation; they do not trap the user on the QR screen or render **Đã thanh toán/Đã hoàn cọc** prematurely. A successful copy of bank information confirms only copying. Display an outgoing account's masked details and verified status with the authorized account-management route; changing that view does not amend an existing payout instruction silently.

**Prototype captures required:** Launch plan comparison; standard 35%-prepaid-only offer after cutoff; grandfathered postpaid match; separate deposit and 35% quote; verified payout account; locked/unlocked contact details; deposit QR/pending/receipt; paid-first-lesson explanation; 24-hour continuation countdown; refusal reason; 15-minute fee QR/countdown; on-time bank receipt with delayed reconciliation; confirmation/payment expiry; late-transfer Admin review; learner-cause evidence/pending review; deposit-return deadline, receipt and failed/uncertain payout; and learner-controlled reopening handoff.

## UC-19 / FEE-02 · Claim 30-Day Insurance Refund
**Author:** Nguyễn Thúy Hiền · **Reviewer:** Nguyễn Hồ Quang Hiển (pending review) · **Editor:** Nguyễn Thúy Hiền

**Actors:** Verified Tutor. **Description:** A Tutor checks whether a learner-caused early class stop or refusal to continue may qualify for a brokerage fee refund and submits one claim for review. A held-deposit return is a separate UC-18/UC-21 process.

**Preconditions:** The Tutor is signed in, owns the affected match/assignment, and TutorBridge can identify a settled brokerage payment and the official first-lesson date. A paid launch-postpaid fee is eligible for assessment even if the learner's refusal became known only after the Tutor paid, or the learner never clicked continuation in the app. A deposit alone and an unapplied late/mismatched transfer are not a settled brokerage fee.

**Basic flow**

1. From the class/match or its transaction, the Tutor opens **Bảo hiểm lớp học**. TutorBridge shows the first official lesson date, the last covered date and the settled brokerage fee. The first paid lesson arranged in UC-17 is the official start for coverage; paying the fee later or receiving a deposit return does not restart insurance.
2. The Tutor enters or reviews the date the class actually stopped, why it stopped, and the number of official lessons taught. TutorBridge checks the coverage date and shows any missing information.
3. If the dates and payment allow a claim, TutorBridge shows a preliminary estimate using the amount actually paid and the agreed rate per lesson. The estimate does not determine approval.
4. The Tutor selects **Gửi yêu cầu hoàn phí** and follows UC-21 to submit one ticket labeled **Hoàn phí bảo hiểm**. UC-22 verifies the facts and decides the outcome.

**Alternative flows**

- **19-A1 · Class canceled before its first official lesson.** If the assignment was confirmed, a fee was paid and zero official lessons were taught, show the full paid amount as a possible refund, subject to UC-22.
- **19-A2 · Stop date falls outside coverage.** Explain the deadline. The Tutor may still use the general UC-21 support route for a dispute. An insurance refund is not automatically authorized.
- **19-A3 · Payment or date cannot be verified.** Show what is missing. If no brokerage fee was collected, no amount can be refunded. Use UC-21 for help resolving a disputed payment or class record.
- **19-A4 · A claim already exists.** Open the existing ticket instead of creating another claim for a fee that already has an active or completed refund.
- **19-A5 · learner refuses after the first paid lesson.** Admin verifies learner causation and the actual lesson count through UC-22. Include the delivered first lesson in the deduction; do not pretend zero lessons were taught because it was called a trial. The Tutor's lack of knowledge of the learner's earlier refusal, or the absence of a learner continuation click, does not itself remove insurance protection.
- **19-A6 · Deposit and insurance requests coexist.** Link the records for review but calculate them separately. A still-held 100.000 VND deposit follows UC-18; a deposit already returned cannot be included in another payout. Deposit-return proof requirements do not change the ordinary insurance form's optional-attachment rule.

**Postconditions:** The Tutor gets a preliminary result or one recorded support ticket. No money moves in this use case.

**Special requirements:** Coverage ends immediately before 00:00 on the calendar day after the last covered date, using Vietnam time. The last covered date is the official start date plus 30 calendar days. Example: first official lesson on 16/11/2026 at 19:00. Coverage runs through the end of 16/12/2026. A stop at 21:00 that day is in time; one at 00:00 on 17/12 is outside coverage. The date tested is when the class actually stopped. The request must also be submitted inside this same coverage window. Stopping within coverage does not grant extra days to submit afterward. A timely saved claim may be reviewed and paid after expiry; reconcile an uncertain request against its original server receipt before retry.

**Refund calculation:** Refund = settled brokerage fee − (recorded commission rate × official lessons taught × agreed price per lesson), bounded between zero and the settled fee. Use the rate and lesson price recorded for that match: 30% for a settled launch-prepaid match, 35% for launch-postpaid or standard-prepaid. The deposit, forfeited deposit and already returned deposit are excluded from both the paid-fee base and the taught-session deduction. For an estimate, use the Tutor's reported count and label it provisional; the decision uses the count verified in UC-22.

**Example:** First-month tuition is 250.000 ₫ × 2 lessons/week × 4 = 2.000.000 ₫; the settled postpaid 35% fee is 700.000 ₫. If two official lessons were actually delivered, including the first lesson called a trial, the insurance refund is 700.000 − (35% × 2 × 250.000) = **525.000 ₫**. If only the first lesson was delivered, the result is **612.500 ₫**. Any entitled 100.000 ₫ deposit return is a separate payment, never part of either insurance amount. Only verified amounts are transferred by UC-22.

**Interface behavior:** Display the first official lesson date, inclusive coverage end date with UTC+7, source settled fee/rate and separate deposit status before the claim fields. Allow the Tutor to enter the reported stop facts and taught count; the saved fee/rate are source information, not editable calculator inputs that change entitlement. Validate invalid dates/counts inline without losing valid input. Show the formula and **Ước tính hoàn phí · Chưa được duyệt** next to the estimated amount, including a zero result with its explanation. **Gửi yêu cầu hoàn phí** opens the prelinked UC-21 ticket instead of claiming a completed refund. Expired coverage or a missing settled fee explains eligibility and offers the existing support route; an existing claim links to its saved status rather than a duplicate form.

**Prototype captures required:** Coverage detail, in-coverage estimate, pre-start cancellation, expired coverage, missing or unpaid transaction, and existing claim link.

## UC-21 / DISP-01 · Submit Dispute / Support Ticket
**Author:** Nguyễn Thúy Hiền · **Reviewer:** Nguyễn Hồ Quang Hiển (pending review) · **Editor:** Nguyễn Thúy Hiền

**Actors:** Learner or Verified Tutor. A Tutor initiates an insurance claim through UC-19.

**Description:** A participant reports a first-lesson/class issue, such as a no-show, refusal to continue, deposit entitlement, late transfer or early class stop. Use a typed ticket so an insurance refund, deposit return and unapplied-transfer review do not become indistinguishable or duplicate payouts. An insurance claim opened from UC-19 and its support form produce one ticket.

**Preconditions:** The actor is signed in and authorized to access the relevant match, first lesson or transaction. Link the correct deposit, settled brokerage fee or late/unapplied transfer for that ticket type. An ordinary support report does not require a settled fee. A claim opened through UC-19 links the settled fee and affected match.

**Basic flow**

1. The participant opens **Gửi yêu cầu hỗ trợ**, selects **Không tiếp tục dạy**, enters from UC-19, or opens a linked Admin support report. TutorBridge displays the ticket type and linked match/transaction. The learner's chat to Admin can start a learner-refusal review; the learner is not required to first approve continued teaching in the app.
2. The participant selects a reason and writes a factual explanation. **Không tiếp tục dạy** requires a reason. An insurance claim includes the stop date and official lessons taught; a screenshot of the learner's stop message is optional. A **Hoàn cọc do phía phụ huynh** claim requires actual evidence or an authorized reference to the learner's support report to Admin. Show examples without guaranteeing that an unverified attachment proves learner fault.
3. The participant reviews and submits. Validate the type-specific required information, ownership, linked amounts and duplicate claims. Record a complete case as **Chờ thẩm định**. A general support report or ordinary insurance claim may be text-only. A deposit-return allegation with no supporting evidence can be recorded for help/clarification but is not an approved or evidence-complete deposit-return request; show **Cần bổ sung** with the instruction **Cần bổ sung minh chứng**.
4. Show the ticket reference, saved status and next actor. Explain that Admin verifies the learner-caused event. A Tutor non-continuation report is queued for review at 08:00 on the following Vietnam calendar day. A deposit under active learner-cause review is held for a decision rather than automatically forfeited; submitting a claim does not itself prove entitlement or restart a payment clock.

**Alternative flows**

- **21-A1 · Attachment handling (step 2).** Show filenames and the purpose/category of each attachment. For an invalid or failed upload, explain the issue and allow retry, replacement or removal. A general support or insurance claim can remove an optional attachment and submit text alone. A learner-caused deposit-return claim still needs valid supporting evidence or a verified support-chat reference; removing its only evidence does not make it evidence-complete.
- **21-A2 · Required details are missing (step 3).** Mark the field and retain valid text. The applicant can correct the form and retry.
- **21-A3 · Save result is unclear (step 3).** Check whether a ticket already exists and open its details before offering another attempt. An identical retry does not create another refund ticket.
- **21-A4 · Administrator requests clarification.** Open the existing ticket, add the requested text and type-specific supporting evidence, and resubmit it into **Chờ thẩm định** when complete. Keep optional insurance attachments optional; a learner-caused deposit claim still needs its required evidence.
- **21-A5 · Session or access changes.** Request sign-in or deny access and keep the protected records hidden.

**Postconditions:** An authorized participant can find the submitted ticket and its status. A failed submission creates no partial ticket in the review queue.

**Special requirements:** Store attachments privately and associate them only with the intended ticket. Show evidence only to the authorized parties who need it for this case. Administrators review evidence supplied on the ticket and messages sent directly to the authorized Admin support channel; they do not inspect unrelated private chat history. Preserve bank event times and original deadlines when linking a payment dispute. An active learner-cause case needs an explicit verified outcome and cannot silently turn into either an approved refund or indefinite new payment eligibility.

**Interface behavior:** Show the selected ticket type and linked class/transaction at the top. Explain **Minh chứng không bắt buộc** for ordinary insurance/support, and the existing evidence requirement for a learner-caused deposit-return claim; do not add a mandatory image field to every ticket. Review includes the full entered reason, stop date/count where applicable, evidence names/previews and affected monetary type. Use a linked error summary plus field errors for missing details; an invalid replacement keeps a prior valid attachment. After submission, display ticket reference, **Chờ thẩm định** or the recorded clarification state, next actor and return-to-list link. Keep the Admin's request/rejection reason and the permitted supplementation action inline after a toast disappears. Updating a ticket supplements that ticket, not a new refund claim.

**Prototype captures required:** Ticket-type selection; Tutor refusal with required reason; learner report to Admin; text-only insurance/support submission; mandatory deposit evidence or support-message reference; optional/required attachment errors; pending deposit review; next-day 08:00 Admin review notice; late-transfer reference; receipt/status and clarification/resubmission.

## UC-22 / DISP-02 · Arbitrate Dispute & Approve Refund
**Author:** Nguyễn Thúy Hiền · **Reviewer:** Nguyễn Hồ Quang Hiển (pending review) · **Editor:** Nguyễn Thúy Hiền

**Actors:** Administrator, Learner/learner for verification, Verified Tutor as the affected party, inbound reconciliation provider and configured outbound payout provider for an approved transfer.

**Description:** The Administrator reviews the typed ticket, records the cause and financial disposition, and handles any approved transfer. This includes brokerage-insurance claims, evidence-based learner-caused deposit returns, Tutor non-continuation and late-payment exceptions. The normal on-time postpaid deposit return is automatic under UC-18 and does not wait for a discretionary Admin decision. For a reported class stop, the center asks whether the learner wants help finding a replacement Tutor.

**Preconditions:** The Administrator has review permission and can access the ticket and the correctly linked transaction. Insurance approval requires a settled brokerage fee. Deposit-return approval requires a verified deposit and evidence of learner causation, but not payment of a 35% fee that never became due. A late-transfer review requires a verified incoming bank transaction and its original deadline. A normal deposit-return job or completed payout must be checked before authorizing any exception payment.

**Basic flow**

1. The Administrator opens **Tranh chấp và hoàn phí**, filters by ticket type and opens a case. Show the match, confirmed first-lesson times, plan/policy snapshot, continuation/payment deadlines, trusted bank receipt times, deposit status, brokerage fee, previous payouts, reported facts and evidence. A Tutor non-continuation report appears in the next-day 08:00 review queue; no automatic approval follows from the scheduled review time.
2. For a reported learner-caused refusal/no-show/stop, the center contacts the learner and reviews the supplied evidence or direct support reports. Record whether the first lesson was actually delivered, whether/when lessons stopped, the cause and the learner's replacement preference. Missing an optional insurance screenshot is not itself a reason to deny insurance. learner-caused deposit return still requires supporting evidence and a verified cause.
3. Decide the relevant branch: **insurance** uses UC-19 with the actual official-lesson count, including the first paid lesson; **learner-caused deposit return** authorizes the full still-held/otherwise owed 100.000 VND once after verification; **Tutor-caused refusal/default** retains the deposit forfeiture and reason; **late transfer** records whether the fee can be accepted for continued teaching or must be handled as an unapplied/refundable amount. Keep these financial lines distinct. A deposit forfeiture can be reversed for subsequently verified learner causation; a Tutor's unilateral refusal or late transfer alone is not learner causation.
4. For a positive authorized refund, review its type, amount, source payment and verified payout account, enter the reason and approve. Record reviewer, time and decision; show **Đã duyệt · Chờ chuyển tiền**. If a late-transfer exception restores continuation, first record the learner's agreement and verify that the match is still available and no incompatible replacement assignment exists. Preserve the original lateness, deadlines and prior cancellation in the audit; do not rewrite the bank timestamp or silently restore the class.
5. Execute the approved outward transfer using the configured payout integration, reconcile its result and store the reference before marking **Đã hoàn tiền** or **Đã hoàn cọc**, as appropriate. Notify the parties and show the saved financial disposition. Generating a VietQR or scheduling a transfer is not completion of a refund.

**Alternative flows**

- **22-A1 · More information is needed (steps 2–3).** Specify what is missing and set **Cần bổ sung** when the submitter can provide it. If the center cannot reach the learner, keep **Chờ thẩm định** and record the contact attempt. Missing an optional insurance screenshot is not itself a rejection reason. A deposit-return claim with no qualifying evidence is not approved as learner-caused; request evidence and keep its actual review status visible.
- **22-A2 · Reject or resolve without a transfer (steps 3–4).** Record the reason and notify the parties. Show **Bị từ chối** for an actual rejection, with its saved participant-facing reason; do not use **Cần bổ sung** for a final rejection. Examples include a confirmed stop outside coverage or a case that falls outside the insurance policy. If the verified calculation is zero, explain that no transfer is due with **Đã xử lý · Không phát sinh hoàn tiền**, rather than claiming a completed transfer.
- **22-A3 · Another Administrator acts first or data changes (step 4).** Reload the latest ticket and recalculate where needed. Prevent duplicate decisions and transfers.
- **22-A4 · Transfer fails or is unconfirmed (step 5).** Keep the transfer pending or show the recorded failure without labeling it refunded. Reconcile the existing attempt before retrying so a delayed success cannot lead to a second transfer.
- **22-A5 · Reopen class and reactivate reserve pool (after step 2).** If the former assignment can be closed and the learner agrees to reopen recruitment, record the consent and hand off to UC-16. UC-16 restores eligible reserve applications without a new submission. A default, missed deadline, Tutor refusal or claim does not itself reopen recruitment. Cancel only the affected Tutor's assignment, retain the learner's posting/history and let the learner choose whether to recruit again. Reopening and any late-payment reinstatement must be coordinated so two Tutors cannot hold the same exclusive assignment. The reopening decision is separate from the refund outcome.
- **22-A6 · Notification fails (step 5).** Keep the saved decision and transaction status visible and retry the notification without repeating the payment.
- **22-A7 · Queue load fails or Admin access is lost.** Show retry for a read failure and withhold protected data/actions when session or permission has been lost. Retain the authoritative ticket state on the server; do not keep private queue/detail content visible to an unauthorized session. Return through the shared sign-in/access flow and recheck the current record before any decision.

**Postconditions:** Store the result and decision history. A refund is final only after successful transfer reconciliation. If authorized reopening took place, the class and reserve applications follow the recorded state in UC-16.

**Special requirements:** Keep learner contact notes and submitted evidence private. The external transfer is conditional on approval and a positive amount. Maintain a record of approval, transfer attempts and notification results (NFR-07 and NFR-11).

For a failed normal deposit return, inspect the existing UC-18 obligation and payout attempt; do not create another 100.000 VND entitlement. For a verified learner-caused event established after a default/forfeiture, record an explicit reversal and at most one deposit return. A late-payment review must state both the money's disposition and whether the assignment remains canceled or is reinstated with learner's agreement. Escalating a delayed payout never authorizes claiming that the original refund deadline was met when it was not.

**Interface behavior:** Reuse the Admin shell, shared filters/table components and detail-return behavior. Queue rows show record type, class/Tutor, text status and relevant amount; compare records in a labeled scroll region on small screens without moving the whole page sideways. Separate the participant-facing decision reason from private internal verification notes. Decision review identifies source transaction, verified amount, evidence and payout destination; approval, outward transfer and recruitment reopening have separate permitted actions and feedback. Pending transfers stay **Đã duyệt · Chờ chuyển tiền** until reconciled. A processed record reopens with the saved result/reason/history and no new decision form unless an existing use-case transition expressly permits one. If another Admin acts first, retain safe unsent notes, load the latest record and ask for review before a still-eligible action; do not silently overwrite the decision or repeat the transfer. The learner's reopening choice and any late-payment exception remain explicit recorded decisions, not checkbox defaults.

**Prototype captures required:** Typed Admin queue and detail; next-day 08:00 Tutor-refusal review; learner contact/evidence and replacement preference; separate deposit and insurance amounts; late bank receipt versus on-time receipt reconciled late; late-payment decision with learner's agreement where reinstated; calculation review; approval pending transfer; refunded receipt; forfeiture/reversal audit; clarification/rejection; failed or uncertain payout and learner-authorized reopening handoff.


## Prototype and screenshot catalog

Open [prototype-insurance.html](prototype-insurance.html) directly in a browser. Its Tutor entry is **Giao dịch** → transaction detail → **Bảo hiểm lớp học** → request → review → ticket. Admin decisions use **Tranh chấp và hoàn phí**. No server, npm installation or login account is needed for this documentation prototype; keep it beside the existing `shared-ui/` directory so the team's stylesheet and bundled fonts load.

The footer's **Công cụ xem prototype** selector opens each case below. A case link sets that fixture directly. Service outcomes are explicitly simulated in reviewer controls; clicking an end-user payment check does not itself prove receipt. Screenshots hide reviewer controls. All names, evidence, bank references and amounts are fictional; the payment-code illustration is deliberately non-payable and is not a genuine bank VietQR. No real payment, notification, stored claim or provider call occurs.

### Frontend alignment and validation

- Uses the team's existing `shared-ui/shared.css` and local Bridge Sans regular/bold assets unchanged. The supplied standards and all 32 shared reference images were reviewed.
- Uses the shared role-specific header, navigation, tokens, typography, controls, badges, alerts, dialogs, form widths and responsive behavior. Financial data and actions are withheld for unauthenticated or unauthorized fixtures.
- Review before submission, attachment validation/preview, safe retry, distinct pending/unknown/failed/refunded states, and separate approval versus payout reconciliation are demonstrated.
- Captured **107 cases and 214 PNGs** directly from this HTML's original scenario implementation: desktop width 1,440 px and mobile width 390 px. The restructured HTML retains the same code and visual assets; only their packaging changed.
- Coverage includes every named alternative in UC-18/19/21/22, their basic flows and common access/loading/error states. This is a finite inventory, not every possible combination of user, browser and service timing.
- Automated checks passed for interaction flows, font loading, missing images, JavaScript errors, horizontal overflow at the captured widths, representative 768/1,024 px layouts and 200% text enlargement of the insurance detail.
- Production identity, receipt timestamps, ownership, idempotency, durable storage and outbound payments require backend enforcement. This static prototype does not claim those integrations are implemented.

### How to review the images

Expand a case below for its caption and desktop/mobile PNGs. Both images link to their original full-resolution files. The case code matches the prototype selector; `TX-*` cases cover shared Transactions states. No Booking, chat, rating or AI screens are included here.

### Transactions — shared entry and access

<details>
<summary><strong>TX-01 — Danh sách giao dịch</strong></summary>

**Source:** Shared §4. **Caption:** Danh sách giao dịch.

[Open this scenario](prototype-insurance.html?case=TX-01)

**Desktop**

[![TX-01 — Danh sách giao dịch — Desktop](../images/insurance/shared-tx-01-desktop.png)](../images/insurance/shared-tx-01-desktop.png)

**Mobile**

[![TX-01 — Danh sách giao dịch — Mobile](../images/insurance/shared-tx-01-mobile.png)](../images/insurance/shared-tx-01-mobile.png)

</details>

<details>
<summary><strong>TX-02 — Lọc theo loại và trạng thái</strong></summary>

**Source:** Shared §3. **Caption:** Lọc theo loại và trạng thái.

[Open this scenario](prototype-insurance.html?case=TX-02)

**Desktop**

[![TX-02 — Lọc theo loại và trạng thái — Desktop](../images/insurance/shared-tx-02-desktop.png)](../images/insurance/shared-tx-02-desktop.png)

**Mobile**

[![TX-02 — Lọc theo loại và trạng thái — Mobile](../images/insurance/shared-tx-02-mobile.png)](../images/insurance/shared-tx-02-mobile.png)

</details>

<details>
<summary><strong>TX-03 — Không có giao dịch</strong></summary>

**Source:** Shared §10. **Caption:** Không có giao dịch.

[Open this scenario](prototype-insurance.html?case=TX-03)

**Desktop**

[![TX-03 — Không có giao dịch — Desktop](../images/insurance/shared-tx-03-desktop.png)](../images/insurance/shared-tx-03-desktop.png)

**Mobile**

[![TX-03 — Không có giao dịch — Mobile](../images/insurance/shared-tx-03-mobile.png)](../images/insurance/shared-tx-03-mobile.png)

</details>

<details>
<summary><strong>TX-04 — Bộ lọc không có kết quả</strong></summary>

**Source:** Shared §10. **Caption:** Bộ lọc không có kết quả.

[Open this scenario](prototype-insurance.html?case=TX-04)

**Desktop**

[![TX-04 — Bộ lọc không có kết quả — Desktop](../images/insurance/shared-tx-04-desktop.png)](../images/insurance/shared-tx-04-desktop.png)

**Mobile**

[![TX-04 — Bộ lọc không có kết quả — Mobile](../images/insurance/shared-tx-04-mobile.png)](../images/insurance/shared-tx-04-mobile.png)

</details>

<details>
<summary><strong>TX-05 — Đang tải giao dịch</strong></summary>

**Source:** Shared §10. **Caption:** Đang tải giao dịch.

[Open this scenario](prototype-insurance.html?case=TX-05)

**Desktop**

[![TX-05 — Đang tải giao dịch — Desktop](../images/insurance/shared-tx-05-desktop.png)](../images/insurance/shared-tx-05-desktop.png)

**Mobile**

[![TX-05 — Đang tải giao dịch — Mobile](../images/insurance/shared-tx-05-mobile.png)](../images/insurance/shared-tx-05-mobile.png)

</details>

<details>
<summary><strong>TX-06 — Lỗi tải danh sách và thử lại</strong></summary>

**Source:** Shared §10. **Caption:** Lỗi tải danh sách và thử lại.

[Open this scenario](prototype-insurance.html?case=TX-06)

**Desktop**

[![TX-06 — Lỗi tải danh sách và thử lại — Desktop](../images/insurance/shared-tx-06-desktop.png)](../images/insurance/shared-tx-06-desktop.png)

**Mobile**

[![TX-06 — Lỗi tải danh sách và thử lại — Mobile](../images/insurance/shared-tx-06-mobile.png)](../images/insurance/shared-tx-06-mobile.png)

</details>

<details>
<summary><strong>TX-07 — Đang kiểm tra phiên đăng nhập</strong></summary>

**Source:** Shared §3. **Caption:** Đang kiểm tra phiên đăng nhập.

[Open this scenario](prototype-insurance.html?case=TX-07)

**Desktop**

[![TX-07 — Đang kiểm tra phiên đăng nhập — Desktop](../images/insurance/shared-tx-07-desktop.png)](../images/insurance/shared-tx-07-desktop.png)

**Mobile**

[![TX-07 — Đang kiểm tra phiên đăng nhập — Mobile](../images/insurance/shared-tx-07-mobile.png)](../images/insurance/shared-tx-07-mobile.png)

</details>

<details>
<summary><strong>TX-08 — Khách mở giao dịch riêng</strong></summary>

**Source:** Shared §9. **Caption:** Khách mở giao dịch riêng.

[Open this scenario](prototype-insurance.html?case=TX-08)

**Desktop**

[![TX-08 — Khách mở giao dịch riêng — Desktop](../images/insurance/shared-tx-08-desktop.png)](../images/insurance/shared-tx-08-desktop.png)

**Mobile**

[![TX-08 — Khách mở giao dịch riêng — Mobile](../images/insurance/shared-tx-08-mobile.png)](../images/insurance/shared-tx-08-mobile.png)

</details>

<details>
<summary><strong>TX-09 — Phiên hết hạn</strong></summary>

**Source:** Shared §9. **Caption:** Phiên hết hạn.

[Open this scenario](prototype-insurance.html?case=TX-09)

**Desktop**

[![TX-09 — Phiên hết hạn — Desktop](../images/insurance/shared-tx-09-desktop.png)](../images/insurance/shared-tx-09-desktop.png)

**Mobile**

[![TX-09 — Phiên hết hạn — Mobile](../images/insurance/shared-tx-09-mobile.png)](../images/insurance/shared-tx-09-mobile.png)

</details>

<details>
<summary><strong>TX-10 — Không có quyền xem giao dịch</strong></summary>

**Source:** Shared §9. **Caption:** Không có quyền xem giao dịch.

[Open this scenario](prototype-insurance.html?case=TX-10)

**Desktop**

[![TX-10 — Không có quyền xem giao dịch — Desktop](../images/insurance/shared-tx-10-desktop.png)](../images/insurance/shared-tx-10-desktop.png)

**Mobile**

[![TX-10 — Không có quyền xem giao dịch — Mobile](../images/insurance/shared-tx-10-mobile.png)](../images/insurance/shared-tx-10-mobile.png)

</details>

<details>
<summary><strong>TX-11 — Đúng tài khoản nhưng đang ở chế độ Người học</strong></summary>

**Source:** Shared §9. **Caption:** Đúng tài khoản nhưng đang ở chế độ Người học.

[Open this scenario](prototype-insurance.html?case=TX-11)

**Desktop**

[![TX-11 — Đúng tài khoản nhưng đang ở chế độ Người học — Desktop](../images/insurance/shared-tx-11-desktop.png)](../images/insurance/shared-tx-11-desktop.png)

**Mobile**

[![TX-11 — Đúng tài khoản nhưng đang ở chế độ Người học — Mobile](../images/insurance/shared-tx-11-mobile.png)](../images/insurance/shared-tx-11-mobile.png)

</details>

<details>
<summary><strong>TX-12 — Ứng viên chưa được xác minh mở Giao dịch</strong></summary>

**Source:** Shared §9. **Caption:** Ứng viên chưa được xác minh mở Giao dịch.

[Open this scenario](prototype-insurance.html?case=TX-12)

**Desktop**

[![TX-12 — Ứng viên chưa được xác minh mở Giao dịch — Desktop](../images/insurance/shared-tx-12-desktop.png)](../images/insurance/shared-tx-12-desktop.png)

**Mobile**

[![TX-12 — Ứng viên chưa được xác minh mở Giao dịch — Mobile](../images/insurance/shared-tx-12-mobile.png)](../images/insurance/shared-tx-12-mobile.png)

</details>

### UC-18 — fee, deposit and payment handling

<details>
<summary><strong>18-B1 — Chọn phương án phí trong chương trình ra mắt</strong></summary>

**Source:** UC-18 basic 1. **Caption:** Chọn phương án phí trong chương trình ra mắt.

[Open this scenario](prototype-insurance.html?case=18-B1)

**Desktop**

[![18-B1 — Chọn phương án phí trong chương trình ra mắt — Desktop](../images/insurance/uc18-b1-desktop.png)](../images/insurance/uc18-b1-desktop.png)

**Mobile**

[![18-B1 — Chọn phương án phí trong chương trình ra mắt — Mobile](../images/insurance/uc18-b1-mobile.png)](../images/insurance/uc18-b1-mobile.png)

</details>

<details>
<summary><strong>18-B2 — Cọc riêng 100.000đ trước mở liên hệ</strong></summary>

**Source:** UC-18 basic 2. **Caption:** Cọc riêng 100.000đ trước mở liên hệ.

[Open this scenario](prototype-insurance.html?case=18-B2)

**Desktop**

[![18-B2 — Cọc riêng 100.000đ trước mở liên hệ — Desktop](../images/insurance/uc18-b2-desktop.png)](../images/insurance/uc18-b2-desktop.png)

**Mobile**

[![18-B2 — Cọc riêng 100.000đ trước mở liên hệ — Mobile](../images/insurance/uc18-b2-mobile.png)](../images/insurance/uc18-b2-mobile.png)

</details>

<details>
<summary><strong>18-B3 — Cọc đã nhận, mở thông tin liên hệ</strong></summary>

**Source:** UC-18 basic 3. **Caption:** Cọc đã nhận, mở thông tin liên hệ.

[Open this scenario](prototype-insurance.html?case=18-B3)

**Desktop**

[![18-B3 — Cọc đã nhận, mở thông tin liên hệ — Desktop](../images/insurance/uc18-b3-desktop.png)](../images/insurance/uc18-b3-desktop.png)

**Mobile**

[![18-B3 — Cọc đã nhận, mở thông tin liên hệ — Mobile](../images/insurance/uc18-b3-mobile.png)](../images/insurance/uc18-b3-mobile.png)

</details>

<details>
<summary><strong>18-B4 — Buổi đầu kết thúc, chờ xác nhận tiếp tục</strong></summary>

**Source:** UC-18 basic 4. **Caption:** Buổi đầu kết thúc, chờ xác nhận tiếp tục.

[Open this scenario](prototype-insurance.html?case=18-B4)

**Desktop**

[![18-B4 — Buổi đầu kết thúc, chờ xác nhận tiếp tục — Desktop](../images/insurance/uc18-b4-desktop.png)](../images/insurance/uc18-b4-desktop.png)

**Mobile**

[![18-B4 — Buổi đầu kết thúc, chờ xác nhận tiếp tục — Mobile](../images/insurance/uc18-b4-mobile.png)](../images/insurance/uc18-b4-mobile.png)

</details>

<details>
<summary><strong>18-B5 — Xác nhận bắt đầu 15 phút thanh toán</strong></summary>

**Source:** UC-18 basic 5. **Caption:** Xác nhận bắt đầu 15 phút thanh toán.

[Open this scenario](prototype-insurance.html?case=18-B5)

**Desktop**

[![18-B5 — Xác nhận bắt đầu 15 phút thanh toán — Desktop](../images/insurance/uc18-b5-desktop.png)](../images/insurance/uc18-b5-desktop.png)

**Mobile**

[![18-B5 — Xác nhận bắt đầu 15 phút thanh toán — Mobile](../images/insurance/uc18-b5-mobile.png)](../images/insurance/uc18-b5-mobile.png)

</details>

<details>
<summary><strong>18-B6 — QR toàn bộ phí 35%, không trừ cọc</strong></summary>

**Source:** UC-18 basic 6. **Caption:** QR toàn bộ phí 35%, không trừ cọc.

[Open this scenario](prototype-insurance.html?case=18-B6)

**Desktop**

[![18-B6 — QR toàn bộ phí 35%, không trừ cọc — Desktop](../images/insurance/uc18-b6-desktop.png)](../images/insurance/uc18-b6-desktop.png)

**Mobile**

[![18-B6 — QR toàn bộ phí 35%, không trừ cọc — Mobile](../images/insurance/uc18-b6-mobile.png)](../images/insurance/uc18-b6-mobile.png)

</details>

<details>
<summary><strong>18-B7 — Ngân hàng nhận đúng hạn, đối soát muộn</strong></summary>

**Source:** UC-18 basic 7. **Caption:** Ngân hàng nhận đúng hạn, đối soát muộn.

[Open this scenario](prototype-insurance.html?case=18-B7)

**Desktop**

[![18-B7 — Ngân hàng nhận đúng hạn, đối soát muộn — Desktop](../images/insurance/uc18-b7-desktop.png)](../images/insurance/uc18-b7-desktop.png)

**Mobile**

[![18-B7 — Ngân hàng nhận đúng hạn, đối soát muộn — Mobile](../images/insurance/uc18-b7-mobile.png)](../images/insurance/uc18-b7-mobile.png)

</details>

<details>
<summary><strong>18-B8 — Chờ hoàn đủ cọc trong 24 giờ</strong></summary>

**Source:** UC-18 basic 8. **Caption:** Chờ hoàn đủ cọc trong 24 giờ.

[Open this scenario](prototype-insurance.html?case=18-B8)

**Desktop**

[![18-B8 — Chờ hoàn đủ cọc trong 24 giờ — Desktop](../images/insurance/uc18-b8-desktop.png)](../images/insurance/uc18-b8-desktop.png)

**Mobile**

[![18-B8 — Chờ hoàn đủ cọc trong 24 giờ — Mobile](../images/insurance/uc18-b8-mobile.png)](../images/insurance/uc18-b8-mobile.png)

</details>

<details>
<summary><strong>18-B9 — Hoàn cọc thành công</strong></summary>

**Source:** UC-18 basic 9. **Caption:** Hoàn cọc thành công.

[Open this scenario](prototype-insurance.html?case=18-B9)

**Desktop**

[![18-B9 — Hoàn cọc thành công — Desktop](../images/insurance/uc18-b9-desktop.png)](../images/insurance/uc18-b9-desktop.png)

**Mobile**

[![18-B9 — Hoàn cọc thành công — Mobile](../images/insurance/uc18-b9-mobile.png)](../images/insurance/uc18-b9-mobile.png)

</details>

<details>
<summary><strong>18-A1a — Trả trước 30% trong thời gian ra mắt</strong></summary>

**Source:** 18-A1. **Caption:** Trả trước 30% trong thời gian ra mắt.

[Open this scenario](prototype-insurance.html?case=18-A1a)

**Desktop**

[![18-A1a — Trả trước 30% trong thời gian ra mắt — Desktop](../images/insurance/uc18-a1a-desktop.png)](../images/insurance/uc18-a1a-desktop.png)

**Mobile**

[![18-A1a — Trả trước 30% trong thời gian ra mắt — Mobile](../images/insurance/uc18-a1a-mobile.png)](../images/insurance/uc18-a1a-mobile.png)

</details>

<details>
<summary><strong>18-A1b — Sau hai tháng: chỉ trả trước 35%</strong></summary>

**Source:** 18-A1. **Caption:** Sau hai tháng: chỉ trả trước 35%.

[Open this scenario](prototype-insurance.html?case=18-A1b)

**Desktop**

[![18-A1b — Sau hai tháng: chỉ trả trước 35% — Desktop](../images/insurance/uc18-a1b-desktop.png)](../images/insurance/uc18-a1b-desktop.png)

**Mobile**

[![18-A1b — Sau hai tháng: chỉ trả trước 35% — Mobile](../images/insurance/uc18-a1b-mobile.png)](../images/insurance/uc18-a1b-mobile.png)

</details>

<details>
<summary><strong>18-A1c — Bảo lưu trả sau khi đã cọc trong chương trình</strong></summary>

**Source:** 18-A1. **Caption:** Bảo lưu trả sau khi đã cọc trong chương trình.

[Open this scenario](prototype-insurance.html?case=18-A1c)

**Desktop**

[![18-A1c — Bảo lưu trả sau khi đã cọc trong chương trình — Desktop](../images/insurance/uc18-a1c-desktop.png)](../images/insurance/uc18-a1c-desktop.png)

**Mobile**

[![18-A1c — Bảo lưu trả sau khi đã cọc trong chương trình — Mobile](../images/insurance/uc18-a1c-mobile.png)](../images/insurance/uc18-a1c-mobile.png)

</details>

<details>
<summary><strong>18-A2a — Chưa nhận đủ cọc, liên hệ vẫn khóa</strong></summary>

**Source:** 18-A2. **Caption:** Chưa nhận đủ cọc, liên hệ vẫn khóa.

[Open this scenario](prototype-insurance.html?case=18-A2a)

**Desktop**

[![18-A2a — Chưa nhận đủ cọc, liên hệ vẫn khóa — Desktop](../images/insurance/uc18-a2a-desktop.png)](../images/insurance/uc18-a2a-desktop.png)

**Mobile**

[![18-A2a — Chưa nhận đủ cọc, liên hệ vẫn khóa — Mobile](../images/insurance/uc18-a2a-mobile.png)](../images/insurance/uc18-a2a-mobile.png)

</details>

<details>
<summary><strong>18-A2b — Cọc thiếu tiền hoặc sai nội dung</strong></summary>

**Source:** 18-A2. **Caption:** Cọc thiếu tiền hoặc sai nội dung.

[Open this scenario](prototype-insurance.html?case=18-A2b)

**Desktop**

[![18-A2b — Cọc thiếu tiền hoặc sai nội dung — Desktop](../images/insurance/uc18-a2b-desktop.png)](../images/insurance/uc18-a2b-desktop.png)

**Mobile**

[![18-A2b — Cọc thiếu tiền hoặc sai nội dung — Mobile](../images/insurance/uc18-a2b-mobile.png)](../images/insurance/uc18-a2b-mobile.png)

</details>

<details>
<summary><strong>18-A2c — Cọc nhận sau khi hết chương trình</strong></summary>

**Source:** 18-A2. **Caption:** Cọc nhận sau khi hết chương trình.

[Open this scenario](prototype-insurance.html?case=18-A2c)

**Desktop**

[![18-A2c — Cọc nhận sau khi hết chương trình — Desktop](../images/insurance/uc18-a2c-desktop.png)](../images/insurance/uc18-a2c-desktop.png)

**Mobile**

[![18-A2c — Cọc nhận sau khi hết chương trình — Mobile](../images/insurance/uc18-a2c-mobile.png)](../images/insurance/uc18-a2c-mobile.png)

</details>

<details>
<summary><strong>18-A3a — Không tạo được mã thanh toán</strong></summary>

**Source:** 18-A3. **Caption:** Không tạo được mã thanh toán.

[Open this scenario](prototype-insurance.html?case=18-A3a)

**Desktop**

[![18-A3a — Không tạo được mã thanh toán — Desktop](../images/insurance/uc18-a3a-desktop.png)](../images/insurance/uc18-a3a-desktop.png)

**Mobile**

[![18-A3a — Không tạo được mã thanh toán — Mobile](../images/insurance/uc18-a3a-mobile.png)](../images/insurance/uc18-a3a-mobile.png)

</details>

<details>
<summary><strong>18-A3b — Mã QR hết hạn, hạn phí không đổi</strong></summary>

**Source:** 18-A3. **Caption:** Mã QR hết hạn, hạn phí không đổi.

[Open this scenario](prototype-insurance.html?case=18-A3b)

**Desktop**

[![18-A3b — Mã QR hết hạn, hạn phí không đổi — Desktop](../images/insurance/uc18-a3b-desktop.png)](../images/insurance/uc18-a3b-desktop.png)

**Mobile**

[![18-A3b — Mã QR hết hạn, hạn phí không đổi — Mobile](../images/insurance/uc18-a3b-mobile.png)](../images/insurance/uc18-a3b-mobile.png)

</details>

<details>
<summary><strong>18-A3c — Thanh toán chưa xác định kết quả</strong></summary>

**Source:** 18-A3. **Caption:** Thanh toán chưa xác định kết quả.

[Open this scenario](prototype-insurance.html?case=18-A3c)

**Desktop**

[![18-A3c — Thanh toán chưa xác định kết quả — Desktop](../images/insurance/uc18-a3c-desktop.png)](../images/insurance/uc18-a3c-desktop.png)

**Mobile**

[![18-A3c — Thanh toán chưa xác định kết quả — Mobile](../images/insurance/uc18-a3c-mobile.png)](../images/insurance/uc18-a3c-mobile.png)

</details>

<details>
<summary><strong>18-A4 — Quá 24 giờ không xác nhận: mất cọc</strong></summary>

**Source:** 18-A4. **Caption:** Quá 24 giờ không xác nhận: mất cọc.

[Open this scenario](prototype-insurance.html?case=18-A4)

**Desktop**

[![18-A4 — Quá 24 giờ không xác nhận: mất cọc — Desktop](../images/insurance/uc18-a4-desktop.png)](../images/insurance/uc18-a4-desktop.png)

**Mobile**

[![18-A4 — Quá 24 giờ không xác nhận: mất cọc — Mobile](../images/insurance/uc18-a4-mobile.png)](../images/insurance/uc18-a4-mobile.png)

</details>

<details>
<summary><strong>18-A5a — Quá 15 phút, không có phí đúng hạn</strong></summary>

**Source:** 18-A5. **Caption:** Quá 15 phút, không có phí đúng hạn.

[Open this scenario](prototype-insurance.html?case=18-A5a)

**Desktop**

[![18-A5a — Quá 15 phút, không có phí đúng hạn — Desktop](../images/insurance/uc18-a5a-desktop.png)](../images/insurance/uc18-a5a-desktop.png)

**Mobile**

[![18-A5a — Quá 15 phút, không có phí đúng hạn — Mobile](../images/insurance/uc18-a5a-mobile.png)](../images/insurance/uc18-a5a-mobile.png)

</details>

<details>
<summary><strong>18-A5b — Hết hạn nhưng ngân hàng chưa đối soát</strong></summary>

**Source:** 18-A5. **Caption:** Hết hạn nhưng ngân hàng chưa đối soát.

[Open this scenario](prototype-insurance.html?case=18-A5b)

**Desktop**

[![18-A5b — Hết hạn nhưng ngân hàng chưa đối soát — Desktop](../images/insurance/uc18-a5b-desktop.png)](../images/insurance/uc18-a5b-desktop.png)

**Mobile**

[![18-A5b — Hết hạn nhưng ngân hàng chưa đối soát — Mobile](../images/insurance/uc18-a5b-mobile.png)](../images/insurance/uc18-a5b-mobile.png)

</details>

<details>
<summary><strong>18-A6 — Tiền thực sự vào trễ, chờ Admin</strong></summary>

**Source:** 18-A6. **Caption:** Tiền thực sự vào trễ, chờ Admin.

[Open this scenario](prototype-insurance.html?case=18-A6)

**Desktop**

[![18-A6 — Tiền thực sự vào trễ, chờ Admin — Desktop](../images/insurance/uc18-a6-desktop.png)](../images/insurance/uc18-a6-desktop.png)

**Mobile**

[![18-A6 — Tiền thực sự vào trễ, chờ Admin — Mobile](../images/insurance/uc18-a6-mobile.png)](../images/insurance/uc18-a6-mobile.png)

</details>

<details>
<summary><strong>18-A7a — Gia sư không tiếp tục: bắt buộc lý do</strong></summary>

**Source:** 18-A7. **Caption:** Gia sư không tiếp tục: bắt buộc lý do.

[Open this scenario](prototype-insurance.html?case=18-A7a)

**Desktop**

[![18-A7a — Gia sư không tiếp tục: bắt buộc lý do — Desktop](../images/insurance/uc18-a7a-desktop.png)](../images/insurance/uc18-a7a-desktop.png)

**Mobile**

[![18-A7a — Gia sư không tiếp tục: bắt buộc lý do — Mobile](../images/insurance/uc18-a7a-mobile.png)](../images/insurance/uc18-a7a-mobile.png)

</details>

<details>
<summary><strong>18-A7b — Đã báo từ chối, chờ lượt xét 08:00</strong></summary>

**Source:** 18-A7. **Caption:** Đã báo từ chối, chờ lượt xét 08:00.

[Open this scenario](prototype-insurance.html?case=18-A7b)

**Desktop**

[![18-A7b — Đã báo từ chối, chờ lượt xét 08:00 — Desktop](../images/insurance/uc18-a7b-desktop.png)](../images/insurance/uc18-a7b-desktop.png)

**Mobile**

[![18-A7b — Đã báo từ chối, chờ lượt xét 08:00 — Mobile](../images/insurance/uc18-a7b-mobile.png)](../images/insurance/uc18-a7b-mobile.png)

</details>

<details>
<summary><strong>18-A8a — Hoàn cọc do phía người học: cần minh chứng</strong></summary>

**Source:** 18-A8. **Caption:** Hoàn cọc do phía người học: cần minh chứng.

[Open this scenario](prototype-insurance.html?case=18-A8a)

**Desktop**

[![18-A8a — Hoàn cọc do phía người học: cần minh chứng — Desktop](../images/insurance/uc18-a8a-desktop.png)](../images/insurance/uc18-a8a-desktop.png)

**Mobile**

[![18-A8a — Hoàn cọc do phía người học: cần minh chứng — Mobile](../images/insurance/uc18-a8a-mobile.png)](../images/insurance/uc18-a8a-mobile.png)

</details>

<details>
<summary><strong>18-A8b — Chờ xác minh lỗi phía người học, giữ cọc</strong></summary>

**Source:** 18-A8. **Caption:** Chờ xác minh lỗi phía người học, giữ cọc.

[Open this scenario](prototype-insurance.html?case=18-A8b)

**Desktop**

[![18-A8b — Chờ xác minh lỗi phía người học, giữ cọc — Desktop](../images/insurance/uc18-a8b-desktop.png)](../images/insurance/uc18-a8b-desktop.png)

**Mobile**

[![18-A8b — Chờ xác minh lỗi phía người học, giữ cọc — Mobile](../images/insurance/uc18-a8b-mobile.png)](../images/insurance/uc18-a8b-mobile.png)

</details>

<details>
<summary><strong>18-A8c — Chưa đóng 35% vẫn được hoàn cọc nếu đủ điều kiện</strong></summary>

**Source:** 18-A8. **Caption:** Chưa đóng 35% vẫn được hoàn cọc nếu đủ điều kiện.

[Open this scenario](prototype-insurance.html?case=18-A8c)

**Desktop**

[![18-A8c — Chưa đóng 35% vẫn được hoàn cọc nếu đủ điều kiện — Desktop](../images/insurance/uc18-a8c-desktop.png)](../images/insurance/uc18-a8c-desktop.png)

**Mobile**

[![18-A8c — Chưa đóng 35% vẫn được hoàn cọc nếu đủ điều kiện — Mobile](../images/insurance/uc18-a8c-mobile.png)](../images/insurance/uc18-a8c-mobile.png)

</details>

<details>
<summary><strong>18-A9a — Người học vắng mặt, không tính đã dạy</strong></summary>

**Source:** 18-A9. **Caption:** Người học vắng mặt, không tính đã dạy.

[Open this scenario](prototype-insurance.html?case=18-A9a)

**Desktop**

[![18-A9a — Người học vắng mặt, không tính đã dạy — Desktop](../images/insurance/uc18-a9a-desktop.png)](../images/insurance/uc18-a9a-desktop.png)

**Mobile**

[![18-A9a — Người học vắng mặt, không tính đã dạy — Mobile](../images/insurance/uc18-a9a-mobile.png)](../images/insurance/uc18-a9a-mobile.png)

</details>

<details>
<summary><strong>18-A9b — Gia sư hủy hoặc vắng mặt, mất cọc</strong></summary>

**Source:** 18-A9. **Caption:** Gia sư hủy hoặc vắng mặt, mất cọc.

[Open this scenario](prototype-insurance.html?case=18-A9b)

**Desktop**

[![18-A9b — Gia sư hủy hoặc vắng mặt, mất cọc — Desktop](../images/insurance/uc18-a9b-desktop.png)](../images/insurance/uc18-a9b-desktop.png)

**Mobile**

[![18-A9b — Gia sư hủy hoặc vắng mặt, mất cọc — Mobile](../images/insurance/uc18-a9b-mobile.png)](../images/insurance/uc18-a9b-mobile.png)

</details>

<details>
<summary><strong>18-A10a — Phí thiếu tiền, chưa đủ điều kiện hoàn cọc</strong></summary>

**Source:** 18-A10. **Caption:** Phí thiếu tiền, chưa đủ điều kiện hoàn cọc.

[Open this scenario](prototype-insurance.html?case=18-A10a)

**Desktop**

[![18-A10a — Phí thiếu tiền, chưa đủ điều kiện hoàn cọc — Desktop](../images/insurance/uc18-a10a-desktop.png)](../images/insurance/uc18-a10a-desktop.png)

**Mobile**

[![18-A10a — Phí thiếu tiền, chưa đủ điều kiện hoàn cọc — Mobile](../images/insurance/uc18-a10a-mobile.png)](../images/insurance/uc18-a10a-mobile.png)

</details>

<details>
<summary><strong>18-A10b — Chuyển thừa, phần thừa xử lý riêng</strong></summary>

**Source:** 18-A10. **Caption:** Chuyển thừa, phần thừa xử lý riêng.

[Open this scenario](prototype-insurance.html?case=18-A10b)

**Desktop**

[![18-A10b — Chuyển thừa, phần thừa xử lý riêng — Desktop](../images/insurance/uc18-a10b-desktop.png)](../images/insurance/uc18-a10b-desktop.png)

**Mobile**

[![18-A10b — Chuyển thừa, phần thừa xử lý riêng — Mobile](../images/insurance/uc18-a10b-mobile.png)](../images/insurance/uc18-a10b-mobile.png)

</details>

<details>
<summary><strong>18-A10c — Chuyển sai nội dung, chờ đối soát</strong></summary>

**Source:** 18-A10. **Caption:** Chuyển sai nội dung, chờ đối soát.

[Open this scenario](prototype-insurance.html?case=18-A10c)

**Desktop**

[![18-A10c — Chuyển sai nội dung, chờ đối soát — Desktop](../images/insurance/uc18-a10c-desktop.png)](../images/insurance/uc18-a10c-desktop.png)

**Mobile**

[![18-A10c — Chuyển sai nội dung, chờ đối soát — Mobile](../images/insurance/uc18-a10c-mobile.png)](../images/insurance/uc18-a10c-mobile.png)

</details>

<details>
<summary><strong>18-A10d — Kết quả trùng không tạo hoàn cọc lần hai</strong></summary>

**Source:** 18-A10. **Caption:** Kết quả trùng không tạo hoàn cọc lần hai.

[Open this scenario](prototype-insurance.html?case=18-A10d)

**Desktop**

[![18-A10d — Kết quả trùng không tạo hoàn cọc lần hai — Desktop](../images/insurance/uc18-a10d-desktop.png)](../images/insurance/uc18-a10d-desktop.png)

**Mobile**

[![18-A10d — Kết quả trùng không tạo hoàn cọc lần hai — Mobile](../images/insurance/uc18-a10d-mobile.png)](../images/insurance/uc18-a10d-mobile.png)

</details>

<details>
<summary><strong>18-A11a — Hoàn cọc thất bại, chưa đánh dấu đã hoàn</strong></summary>

**Source:** 18-A11. **Caption:** Hoàn cọc thất bại, chưa đánh dấu đã hoàn.

[Open this scenario](prototype-insurance.html?case=18-A11a)

**Desktop**

[![18-A11a — Hoàn cọc thất bại, chưa đánh dấu đã hoàn — Desktop](../images/insurance/uc18-a11a-desktop.png)](../images/insurance/uc18-a11a-desktop.png)

**Mobile**

[![18-A11a — Hoàn cọc thất bại, chưa đánh dấu đã hoàn — Mobile](../images/insurance/uc18-a11a-mobile.png)](../images/insurance/uc18-a11a-mobile.png)

</details>

<details>
<summary><strong>18-A11b — Chưa rõ kết quả hoàn cọc</strong></summary>

**Source:** 18-A11. **Caption:** Chưa rõ kết quả hoàn cọc.

[Open this scenario](prototype-insurance.html?case=18-A11b)

**Desktop**

[![18-A11b — Chưa rõ kết quả hoàn cọc — Desktop](../images/insurance/uc18-a11b-desktop.png)](../images/insurance/uc18-a11b-desktop.png)

**Mobile**

[![18-A11b — Chưa rõ kết quả hoàn cọc — Mobile](../images/insurance/uc18-a11b-mobile.png)](../images/insurance/uc18-a11b-mobile.png)

</details>

<details>
<summary><strong>18-A11c — Hoàn cọc quá hạn, chuyển Admin xử lý</strong></summary>

**Source:** 18-A11. **Caption:** Hoàn cọc quá hạn, chuyển Admin xử lý.

[Open this scenario](prototype-insurance.html?case=18-A11c)

**Desktop**

[![18-A11c — Hoàn cọc quá hạn, chuyển Admin xử lý — Desktop](../images/insurance/uc18-a11c-desktop.png)](../images/insurance/uc18-a11c-desktop.png)

**Mobile**

[![18-A11c — Hoàn cọc quá hạn, chuyển Admin xử lý — Mobile](../images/insurance/uc18-a11c-mobile.png)](../images/insurance/uc18-a11c-mobile.png)

</details>

<details>
<summary><strong>18-A12a — Báo giá thiếu hoặc đã thay đổi</strong></summary>

**Source:** 18-A12. **Caption:** Báo giá thiếu hoặc đã thay đổi.

[Open this scenario](prototype-insurance.html?case=18-A12a)

**Desktop**

[![18-A12a — Báo giá thiếu hoặc đã thay đổi — Desktop](../images/insurance/uc18-a12a-desktop.png)](../images/insurance/uc18-a12a-desktop.png)

**Mobile**

[![18-A12a — Báo giá thiếu hoặc đã thay đổi — Mobile](../images/insurance/uc18-a12a-mobile.png)](../images/insurance/uc18-a12a-mobile.png)

</details>

<details>
<summary><strong>18-A12b — Không đủ quyền mở tham chiếu thanh toán</strong></summary>

**Source:** 18-A12. **Caption:** Không đủ quyền mở tham chiếu thanh toán.

[Open this scenario](prototype-insurance.html?case=18-A12b)

**Desktop**

[![18-A12b — Không đủ quyền mở tham chiếu thanh toán — Desktop](../images/insurance/uc18-a12b-desktop.png)](../images/insurance/uc18-a12b-desktop.png)

**Mobile**

[![18-A12b — Không đủ quyền mở tham chiếu thanh toán — Mobile](../images/insurance/uc18-a12b-mobile.png)](../images/insurance/uc18-a12b-mobile.png)

</details>

<details>
<summary><strong>18-A13 — Thông báo thanh toán chưa gửi được</strong></summary>

**Source:** 18-A13. **Caption:** Thông báo thanh toán chưa gửi được.

[Open this scenario](prototype-insurance.html?case=18-A13)

**Desktop**

[![18-A13 — Thông báo thanh toán chưa gửi được — Desktop](../images/insurance/uc18-a13-desktop.png)](../images/insurance/uc18-a13-desktop.png)

**Mobile**

[![18-A13 — Thông báo thanh toán chưa gửi được — Mobile](../images/insurance/uc18-a13-mobile.png)](../images/insurance/uc18-a13-mobile.png)

</details>

### UC-19 — insurance and refund eligibility

<details>
<summary><strong>19-B1 — Phạm vi bảo hiểm và ước tính</strong></summary>

**Source:** UC-19 basic 1–3. **Caption:** Phạm vi bảo hiểm và ước tính.

[Open this scenario](prototype-insurance.html?case=19-B1)

**Desktop**

[![19-B1 — Phạm vi bảo hiểm và ước tính — Desktop](../images/insurance/uc19-b1-desktop.png)](../images/insurance/uc19-b1-desktop.png)

**Mobile**

[![19-B1 — Phạm vi bảo hiểm và ước tính — Mobile](../images/insurance/uc19-b1-mobile.png)](../images/insurance/uc19-b1-mobile.png)

</details>

<details>
<summary><strong>19-B2 — Kiểm tra yêu cầu hoàn phí</strong></summary>

**Source:** UC-19 basic 4. **Caption:** Kiểm tra yêu cầu hoàn phí.

[Open this scenario](prototype-insurance.html?case=19-B2)

**Desktop**

[![19-B2 — Kiểm tra yêu cầu hoàn phí — Desktop](../images/insurance/uc19-b2-desktop.png)](../images/insurance/uc19-b2-desktop.png)

**Mobile**

[![19-B2 — Kiểm tra yêu cầu hoàn phí — Mobile](../images/insurance/uc19-b2-mobile.png)](../images/insurance/uc19-b2-mobile.png)

</details>

<details>
<summary><strong>19-B3 — Đã gửi một yêu cầu bảo hiểm</strong></summary>

**Source:** UC-19 basic 4. **Caption:** Đã gửi một yêu cầu bảo hiểm.

[Open this scenario](prototype-insurance.html?case=19-B3)

**Desktop**

[![19-B3 — Đã gửi một yêu cầu bảo hiểm — Desktop](../images/insurance/uc19-b3-desktop.png)](../images/insurance/uc19-b3-desktop.png)

**Mobile**

[![19-B3 — Đã gửi một yêu cầu bảo hiểm — Mobile](../images/insurance/uc19-b3-mobile.png)](../images/insurance/uc19-b3-mobile.png)

</details>

<details>
<summary><strong>19-A1 — Lớp hủy trước buổi đầu, ước tính hoàn toàn bộ phí</strong></summary>

**Source:** 19-A1. **Caption:** Lớp hủy trước buổi đầu, ước tính hoàn toàn bộ phí.

[Open this scenario](prototype-insurance.html?case=19-A1)

**Desktop**

[![19-A1 — Lớp hủy trước buổi đầu, ước tính hoàn toàn bộ phí — Desktop](../images/insurance/uc19-a1-desktop.png)](../images/insurance/uc19-a1-desktop.png)

**Mobile**

[![19-A1 — Lớp hủy trước buổi đầu, ước tính hoàn toàn bộ phí — Mobile](../images/insurance/uc19-a1-mobile.png)](../images/insurance/uc19-a1-mobile.png)

</details>

<details>
<summary><strong>19-A2a — Ngày ngừng ngoài bảo hiểm</strong></summary>

**Source:** 19-A2. **Caption:** Ngày ngừng ngoài bảo hiểm.

[Open this scenario](prototype-insurance.html?case=19-A2a)

**Desktop**

[![19-A2a — Ngày ngừng ngoài bảo hiểm — Desktop](../images/insurance/uc19-a2a-desktop.png)](../images/insurance/uc19-a2a-desktop.png)

**Mobile**

[![19-A2a — Ngày ngừng ngoài bảo hiểm — Mobile](../images/insurance/uc19-a2a-mobile.png)](../images/insurance/uc19-a2a-mobile.png)

</details>

<details>
<summary><strong>19-A2b — Gửi yêu cầu sau khi hết bảo hiểm</strong></summary>

**Source:** 19-A2. **Caption:** Gửi yêu cầu sau khi hết bảo hiểm.

[Open this scenario](prototype-insurance.html?case=19-A2b)

**Desktop**

[![19-A2b — Gửi yêu cầu sau khi hết bảo hiểm — Desktop](../images/insurance/uc19-a2b-desktop.png)](../images/insurance/uc19-a2b-desktop.png)

**Mobile**

[![19-A2b — Gửi yêu cầu sau khi hết bảo hiểm — Mobile](../images/insurance/uc19-a2b-mobile.png)](../images/insurance/uc19-a2b-mobile.png)

</details>

<details>
<summary><strong>19-A3a — Chỉ có cọc, chưa có phí để hoàn bảo hiểm</strong></summary>

**Source:** 19-A3. **Caption:** Chỉ có cọc, chưa có phí để hoàn bảo hiểm.

[Open this scenario](prototype-insurance.html?case=19-A3a)

**Desktop**

[![19-A3a — Chỉ có cọc, chưa có phí để hoàn bảo hiểm — Desktop](../images/insurance/uc19-a3a-desktop.png)](../images/insurance/uc19-a3a-desktop.png)

**Mobile**

[![19-A3a — Chỉ có cọc, chưa có phí để hoàn bảo hiểm — Mobile](../images/insurance/uc19-a3a-mobile.png)](../images/insurance/uc19-a3a-mobile.png)

</details>

<details>
<summary><strong>19-A3b — Chưa xác minh được ngày đầu hoặc khoản phí</strong></summary>

**Source:** 19-A3. **Caption:** Chưa xác minh được ngày đầu hoặc khoản phí.

[Open this scenario](prototype-insurance.html?case=19-A3b)

**Desktop**

[![19-A3b — Chưa xác minh được ngày đầu hoặc khoản phí — Desktop](../images/insurance/uc19-a3b-desktop.png)](../images/insurance/uc19-a3b-desktop.png)

**Mobile**

[![19-A3b — Chưa xác minh được ngày đầu hoặc khoản phí — Mobile](../images/insurance/uc19-a3b-mobile.png)](../images/insurance/uc19-a3b-mobile.png)

</details>

<details>
<summary><strong>19-A4 — Đã có yêu cầu: mở lại, không tạo trùng</strong></summary>

**Source:** 19-A4. **Caption:** Đã có yêu cầu: mở lại, không tạo trùng.

[Open this scenario](prototype-insurance.html?case=19-A4)

**Desktop**

[![19-A4 — Đã có yêu cầu: mở lại, không tạo trùng — Desktop](../images/insurance/uc19-a4-desktop.png)](../images/insurance/uc19-a4-desktop.png)

**Mobile**

[![19-A4 — Đã có yêu cầu: mở lại, không tạo trùng — Mobile](../images/insurance/uc19-a4-mobile.png)](../images/insurance/uc19-a4-mobile.png)

</details>

<details>
<summary><strong>19-A5 — Người học dừng sau buổi đầu có tính phí</strong></summary>

**Source:** 19-A5. **Caption:** Người học dừng sau buổi đầu có tính phí.

[Open this scenario](prototype-insurance.html?case=19-A5)

**Desktop**

[![19-A5 — Người học dừng sau buổi đầu có tính phí — Desktop](../images/insurance/uc19-a5-desktop.png)](../images/insurance/uc19-a5-desktop.png)

**Mobile**

[![19-A5 — Người học dừng sau buổi đầu có tính phí — Mobile](../images/insurance/uc19-a5-mobile.png)](../images/insurance/uc19-a5-mobile.png)

</details>

<details>
<summary><strong>19-A6a — Hoàn cọc và hoàn bảo hiểm là hai khoản riêng</strong></summary>

**Source:** 19-A6. **Caption:** Hoàn cọc và hoàn bảo hiểm là hai khoản riêng.

[Open this scenario](prototype-insurance.html?case=19-A6a)

**Desktop**

[![19-A6a — Hoàn cọc và hoàn bảo hiểm là hai khoản riêng — Desktop](../images/insurance/uc19-a6a-desktop.png)](../images/insurance/uc19-a6a-desktop.png)

**Mobile**

[![19-A6a — Hoàn cọc và hoàn bảo hiểm là hai khoản riêng — Mobile](../images/insurance/uc19-a6a-mobile.png)](../images/insurance/uc19-a6a-mobile.png)

</details>

<details>
<summary><strong>19-A6b — Cọc đã hoàn không được cộng hoàn lần nữa</strong></summary>

**Source:** 19-A6. **Caption:** Cọc đã hoàn không được cộng hoàn lần nữa.

[Open this scenario](prototype-insurance.html?case=19-A6b)

**Desktop**

[![19-A6b — Cọc đã hoàn không được cộng hoàn lần nữa — Desktop](../images/insurance/uc19-a6b-desktop.png)](../images/insurance/uc19-a6b-desktop.png)

**Mobile**

[![19-A6b — Cọc đã hoàn không được cộng hoàn lần nữa — Mobile](../images/insurance/uc19-a6b-mobile.png)](../images/insurance/uc19-a6b-mobile.png)

</details>

### UC-21 — support and claim submission

<details>
<summary><strong>21-B1 — Chọn loại yêu cầu và nhập nội dung</strong></summary>

**Source:** UC-21 basic 1–2. **Caption:** Chọn loại yêu cầu và nhập nội dung.

[Open this scenario](prototype-insurance.html?case=21-B1)

**Desktop**

[![21-B1 — Chọn loại yêu cầu và nhập nội dung — Desktop](../images/insurance/uc21-b1-desktop.png)](../images/insurance/uc21-b1-desktop.png)

**Mobile**

[![21-B1 — Chọn loại yêu cầu và nhập nội dung — Mobile](../images/insurance/uc21-b1-mobile.png)](../images/insurance/uc21-b1-mobile.png)

</details>

<details>
<summary><strong>21-B2 — Kiểm tra thông tin và tệp trước khi gửi</strong></summary>

**Source:** UC-21 basic 3. **Caption:** Kiểm tra thông tin và tệp trước khi gửi.

[Open this scenario](prototype-insurance.html?case=21-B2)

**Desktop**

[![21-B2 — Kiểm tra thông tin và tệp trước khi gửi — Desktop](../images/insurance/uc21-b2-desktop.png)](../images/insurance/uc21-b2-desktop.png)

**Mobile**

[![21-B2 — Kiểm tra thông tin và tệp trước khi gửi — Mobile](../images/insurance/uc21-b2-mobile.png)](../images/insurance/uc21-b2-mobile.png)

</details>

<details>
<summary><strong>21-B3 — Yêu cầu đã lưu và người xử lý tiếp theo</strong></summary>

**Source:** UC-21 basic 4. **Caption:** Yêu cầu đã lưu và người xử lý tiếp theo.

[Open this scenario](prototype-insurance.html?case=21-B3)

**Desktop**

[![21-B3 — Yêu cầu đã lưu và người xử lý tiếp theo — Desktop](../images/insurance/uc21-b3-desktop.png)](../images/insurance/uc21-b3-desktop.png)

**Mobile**

[![21-B3 — Yêu cầu đã lưu và người xử lý tiếp theo — Mobile](../images/insurance/uc21-b3-mobile.png)](../images/insurance/uc21-b3-mobile.png)

</details>

<details>
<summary><strong>21-A1a — Minh chứng hợp lệ và xem trước</strong></summary>

**Source:** 21-A1. **Caption:** Minh chứng hợp lệ và xem trước.

[Open this scenario](prototype-insurance.html?case=21-A1a)

**Desktop**

[![21-A1a — Minh chứng hợp lệ và xem trước — Desktop](../images/insurance/uc21-a1a-desktop.png)](../images/insurance/uc21-a1a-desktop.png)

**Mobile**

[![21-A1a — Minh chứng hợp lệ và xem trước — Mobile](../images/insurance/uc21-a1a-mobile.png)](../images/insurance/uc21-a1a-mobile.png)

</details>

<details>
<summary><strong>21-A1b — Tệp sai loại, quá 10 MB hoặc không đọc được</strong></summary>

**Source:** 21-A1. **Caption:** Tệp sai loại, quá 10 MB hoặc không đọc được.

[Open this scenario](prototype-insurance.html?case=21-A1b)

**Desktop**

[![21-A1b — Tệp sai loại, quá 10 MB hoặc không đọc được — Desktop](../images/insurance/uc21-a1b-desktop.png)](../images/insurance/uc21-a1b-desktop.png)

**Mobile**

[![21-A1b — Tệp sai loại, quá 10 MB hoặc không đọc được — Mobile](../images/insurance/uc21-a1b-mobile.png)](../images/insurance/uc21-a1b-mobile.png)

</details>

<details>
<summary><strong>21-A1c — Hủy chọn hoặc thay tệp lỗi giữ tệp cũ</strong></summary>

**Source:** 21-A1. **Caption:** Hủy chọn hoặc thay tệp lỗi giữ tệp cũ.

[Open this scenario](prototype-insurance.html?case=21-A1c)

**Desktop**

[![21-A1c — Hủy chọn hoặc thay tệp lỗi giữ tệp cũ — Desktop](../images/insurance/uc21-a1c-desktop.png)](../images/insurance/uc21-a1c-desktop.png)

**Mobile**

[![21-A1c — Hủy chọn hoặc thay tệp lỗi giữ tệp cũ — Mobile](../images/insurance/uc21-a1c-mobile.png)](../images/insurance/uc21-a1c-mobile.png)

</details>

<details>
<summary><strong>21-A1d — Bảo hiểm thông thường được gửi không ảnh</strong></summary>

**Source:** 21-A1. **Caption:** Bảo hiểm thông thường được gửi không ảnh.

[Open this scenario](prototype-insurance.html?case=21-A1d)

**Desktop**

[![21-A1d — Bảo hiểm thông thường được gửi không ảnh — Desktop](../images/insurance/uc21-a1d-desktop.png)](../images/insurance/uc21-a1d-desktop.png)

**Mobile**

[![21-A1d — Bảo hiểm thông thường được gửi không ảnh — Mobile](../images/insurance/uc21-a1d-mobile.png)](../images/insurance/uc21-a1d-mobile.png)

</details>

<details>
<summary><strong>21-A1e — Hoàn cọc thiếu minh chứng, cần bổ sung</strong></summary>

**Source:** 21-A1. **Caption:** Hoàn cọc thiếu minh chứng, cần bổ sung.

[Open this scenario](prototype-insurance.html?case=21-A1e)

**Desktop**

[![21-A1e — Hoàn cọc thiếu minh chứng, cần bổ sung — Desktop](../images/insurance/uc21-a1e-desktop.png)](../images/insurance/uc21-a1e-desktop.png)

**Mobile**

[![21-A1e — Hoàn cọc thiếu minh chứng, cần bổ sung — Mobile](../images/insurance/uc21-a1e-mobile.png)](../images/insurance/uc21-a1e-mobile.png)

</details>

<details>
<summary><strong>21-A2 — Thiếu lý do hoặc thông tin bắt buộc</strong></summary>

**Source:** 21-A2. **Caption:** Thiếu lý do hoặc thông tin bắt buộc.

[Open this scenario](prototype-insurance.html?case=21-A2)

**Desktop**

[![21-A2 — Thiếu lý do hoặc thông tin bắt buộc — Desktop](../images/insurance/uc21-a2-desktop.png)](../images/insurance/uc21-a2-desktop.png)

**Mobile**

[![21-A2 — Thiếu lý do hoặc thông tin bắt buộc — Mobile](../images/insurance/uc21-a2-mobile.png)](../images/insurance/uc21-a2-mobile.png)

</details>

<details>
<summary><strong>21-A3a — Gửi yêu cầu mất phản hồi, cần đối chiếu</strong></summary>

**Source:** 21-A3. **Caption:** Gửi yêu cầu mất phản hồi, cần đối chiếu.

[Open this scenario](prototype-insurance.html?case=21-A3a)

**Desktop**

[![21-A3a — Gửi yêu cầu mất phản hồi, cần đối chiếu — Desktop](../images/insurance/uc21-a3a-desktop.png)](../images/insurance/uc21-a3a-desktop.png)

**Mobile**

[![21-A3a — Gửi yêu cầu mất phản hồi, cần đối chiếu — Mobile](../images/insurance/uc21-a3a-mobile.png)](../images/insurance/uc21-a3a-mobile.png)

</details>

<details>
<summary><strong>21-A3b — Đối chiếu đã có yêu cầu, mở bản gốc</strong></summary>

**Source:** 21-A3. **Caption:** Đối chiếu đã có yêu cầu, mở bản gốc.

[Open this scenario](prototype-insurance.html?case=21-A3b)

**Desktop**

[![21-A3b — Đối chiếu đã có yêu cầu, mở bản gốc — Desktop](../images/insurance/uc21-a3b-desktop.png)](../images/insurance/uc21-a3b-desktop.png)

**Mobile**

[![21-A3b — Đối chiếu đã có yêu cầu, mở bản gốc — Mobile](../images/insurance/uc21-a3b-mobile.png)](../images/insurance/uc21-a3b-mobile.png)

</details>

<details>
<summary><strong>21-A3c — Xác nhận chưa ghi nhận, cho thử lại</strong></summary>

**Source:** 21-A3. **Caption:** Xác nhận chưa ghi nhận, cho thử lại.

[Open this scenario](prototype-insurance.html?case=21-A3c)

**Desktop**

[![21-A3c — Xác nhận chưa ghi nhận, cho thử lại — Desktop](../images/insurance/uc21-a3c-desktop.png)](../images/insurance/uc21-a3c-desktop.png)

**Mobile**

[![21-A3c — Xác nhận chưa ghi nhận, cho thử lại — Mobile](../images/insurance/uc21-a3c-mobile.png)](../images/insurance/uc21-a3c-mobile.png)

</details>

<details>
<summary><strong>21-A3d — Đối chiếu vẫn chưa xác định</strong></summary>

**Source:** 21-A3. **Caption:** Đối chiếu vẫn chưa xác định.

[Open this scenario](prototype-insurance.html?case=21-A3d)

**Desktop**

[![21-A3d — Đối chiếu vẫn chưa xác định — Desktop](../images/insurance/uc21-a3d-desktop.png)](../images/insurance/uc21-a3d-desktop.png)

**Mobile**

[![21-A3d — Đối chiếu vẫn chưa xác định — Mobile](../images/insurance/uc21-a3d-mobile.png)](../images/insurance/uc21-a3d-mobile.png)

</details>

<details>
<summary><strong>21-A3e — Lưu thất bại được xác nhận, giữ nội dung</strong></summary>

**Source:** 21-A3. **Caption:** Lưu thất bại được xác nhận, giữ nội dung.

[Open this scenario](prototype-insurance.html?case=21-A3e)

**Desktop**

[![21-A3e — Lưu thất bại được xác nhận, giữ nội dung — Desktop](../images/insurance/uc21-a3e-desktop.png)](../images/insurance/uc21-a3e-desktop.png)

**Mobile**

[![21-A3e — Lưu thất bại được xác nhận, giữ nội dung — Mobile](../images/insurance/uc21-a3e-mobile.png)](../images/insurance/uc21-a3e-mobile.png)

</details>

<details>
<summary><strong>21-A4a — Admin yêu cầu làm rõ</strong></summary>

**Source:** 21-A4. **Caption:** Admin yêu cầu làm rõ.

[Open this scenario](prototype-insurance.html?case=21-A4a)

**Desktop**

[![21-A4a — Admin yêu cầu làm rõ — Desktop](../images/insurance/uc21-a4a-desktop.png)](../images/insurance/uc21-a4a-desktop.png)

**Mobile**

[![21-A4a — Admin yêu cầu làm rõ — Mobile](../images/insurance/uc21-a4a-mobile.png)](../images/insurance/uc21-a4a-mobile.png)

</details>

<details>
<summary><strong>21-A4b — Bổ sung vào cùng yêu cầu</strong></summary>

**Source:** 21-A4. **Caption:** Bổ sung vào cùng yêu cầu.

[Open this scenario](prototype-insurance.html?case=21-A4b)

**Desktop**

[![21-A4b — Bổ sung vào cùng yêu cầu — Desktop](../images/insurance/uc21-a4b-desktop.png)](../images/insurance/uc21-a4b-desktop.png)

**Mobile**

[![21-A4b — Bổ sung vào cùng yêu cầu — Mobile](../images/insurance/uc21-a4b-mobile.png)](../images/insurance/uc21-a4b-mobile.png)

</details>

<details>
<summary><strong>21-A5 — Hết phiên khi gửi yêu cầu</strong></summary>

**Source:** 21-A5. **Caption:** Hết phiên khi gửi yêu cầu.

[Open this scenario](prototype-insurance.html?case=21-A5)

**Desktop**

[![21-A5 — Hết phiên khi gửi yêu cầu — Desktop](../images/insurance/uc21-a5-desktop.png)](../images/insurance/uc21-a5-desktop.png)

**Mobile**

[![21-A5 — Hết phiên khi gửi yêu cầu — Mobile](../images/insurance/uc21-a5-mobile.png)](../images/insurance/uc21-a5-mobile.png)

</details>

<details>
<summary><strong>21-S1 — Đang gửi yêu cầu, chặn gửi trùng</strong></summary>

**Source:** Shared §10; UC-21 basic 3. **Caption:** Đang gửi yêu cầu, chặn gửi trùng.

[Open this scenario](prototype-insurance.html?case=21-S1)

**Desktop**

[![21-S1 — Đang gửi yêu cầu, chặn gửi trùng — Desktop](../images/insurance/uc21-s1-desktop.png)](../images/insurance/uc21-s1-desktop.png)

**Mobile**

[![21-S1 — Đang gửi yêu cầu, chặn gửi trùng — Mobile](../images/insurance/uc21-s1-mobile.png)](../images/insurance/uc21-s1-mobile.png)

</details>

### UC-22 — Admin decisions and payouts

<details>
<summary><strong>22-B1 — Hàng đợi Admin theo loại và trạng thái</strong></summary>

**Source:** UC-22 basic 1. **Caption:** Hàng đợi Admin theo loại và trạng thái.

[Open this scenario](prototype-insurance.html?case=22-B1)

**Desktop**

[![22-B1 — Hàng đợi Admin theo loại và trạng thái — Desktop](../images/insurance/uc22-b1-desktop.png)](../images/insurance/uc22-b1-desktop.png)

**Mobile**

[![22-B1 — Hàng đợi Admin theo loại và trạng thái — Mobile](../images/insurance/uc22-b1-mobile.png)](../images/insurance/uc22-b1-mobile.png)

</details>

<details>
<summary><strong>22-B2 — Đối chiếu hồ sơ và xác minh nguyên nhân</strong></summary>

**Source:** UC-22 basic 2–3. **Caption:** Đối chiếu hồ sơ và xác minh nguyên nhân.

[Open this scenario](prototype-insurance.html?case=22-B2)

**Desktop**

[![22-B2 — Đối chiếu hồ sơ và xác minh nguyên nhân — Desktop](../images/insurance/uc22-b2-desktop.png)](../images/insurance/uc22-b2-desktop.png)

**Mobile**

[![22-B2 — Đối chiếu hồ sơ và xác minh nguyên nhân — Mobile](../images/insurance/uc22-b2-mobile.png)](../images/insurance/uc22-b2-mobile.png)

</details>

<details>
<summary><strong>22-B3 — Kiểm tra quyết định hoàn tiền</strong></summary>

**Source:** UC-22 basic 4. **Caption:** Kiểm tra quyết định hoàn tiền.

[Open this scenario](prototype-insurance.html?case=22-B3)

**Desktop**

[![22-B3 — Kiểm tra quyết định hoàn tiền — Desktop](../images/insurance/uc22-b3-desktop.png)](../images/insurance/uc22-b3-desktop.png)

**Mobile**

[![22-B3 — Kiểm tra quyết định hoàn tiền — Mobile](../images/insurance/uc22-b3-mobile.png)](../images/insurance/uc22-b3-mobile.png)

</details>

<details>
<summary><strong>22-B4 — Đã duyệt, chưa chuyển tiền</strong></summary>

**Source:** UC-22 basic 4. **Caption:** Đã duyệt, chưa chuyển tiền.

[Open this scenario](prototype-insurance.html?case=22-B4)

**Desktop**

[![22-B4 — Đã duyệt, chưa chuyển tiền — Desktop](../images/insurance/uc22-b4-desktop.png)](../images/insurance/uc22-b4-desktop.png)

**Mobile**

[![22-B4 — Đã duyệt, chưa chuyển tiền — Mobile](../images/insurance/uc22-b4-mobile.png)](../images/insurance/uc22-b4-mobile.png)

</details>

<details>
<summary><strong>22-B5 — Chuyển hoàn đã đối soát thành công</strong></summary>

**Source:** UC-22 basic 5. **Caption:** Chuyển hoàn đã đối soát thành công.

[Open this scenario](prototype-insurance.html?case=22-B5)

**Desktop**

[![22-B5 — Chuyển hoàn đã đối soát thành công — Desktop](../images/insurance/uc22-b5-desktop.png)](../images/insurance/uc22-b5-desktop.png)

**Mobile**

[![22-B5 — Chuyển hoàn đã đối soát thành công — Mobile](../images/insurance/uc22-b5-mobile.png)](../images/insurance/uc22-b5-mobile.png)

</details>

<details>
<summary><strong>22-A1a — Yêu cầu thêm thông tin, giữ trạng thái cần bổ sung</strong></summary>

**Source:** 22-A1. **Caption:** Yêu cầu thêm thông tin, giữ trạng thái cần bổ sung.

[Open this scenario](prototype-insurance.html?case=22-A1a)

**Desktop**

[![22-A1a — Yêu cầu thêm thông tin, giữ trạng thái cần bổ sung — Desktop](../images/insurance/uc22-a1a-desktop.png)](../images/insurance/uc22-a1a-desktop.png)

**Mobile**

[![22-A1a — Yêu cầu thêm thông tin, giữ trạng thái cần bổ sung — Mobile](../images/insurance/uc22-a1a-mobile.png)](../images/insurance/uc22-a1a-mobile.png)

</details>

<details>
<summary><strong>22-A1b — Chưa liên hệ được người học, tiếp tục chờ xét</strong></summary>

**Source:** 22-A1. **Caption:** Chưa liên hệ được người học, tiếp tục chờ xét.

[Open this scenario](prototype-insurance.html?case=22-A1b)

**Desktop**

[![22-A1b — Chưa liên hệ được người học, tiếp tục chờ xét — Desktop](../images/insurance/uc22-a1b-desktop.png)](../images/insurance/uc22-a1b-desktop.png)

**Mobile**

[![22-A1b — Chưa liên hệ được người học, tiếp tục chờ xét — Mobile](../images/insurance/uc22-a1b-mobile.png)](../images/insurance/uc22-a1b-mobile.png)

</details>

<details>
<summary><strong>22-A2a — Bị từ chối, hiển thị lý do đã lưu</strong></summary>

**Source:** 22-A2. **Caption:** Bị từ chối, hiển thị lý do đã lưu.

[Open this scenario](prototype-insurance.html?case=22-A2a)

**Desktop**

[![22-A2a — Bị từ chối, hiển thị lý do đã lưu — Desktop](../images/insurance/uc22-a2a-desktop.png)](../images/insurance/uc22-a2a-desktop.png)

**Mobile**

[![22-A2a — Bị từ chối, hiển thị lý do đã lưu — Mobile](../images/insurance/uc22-a2a-mobile.png)](../images/insurance/uc22-a2a-mobile.png)

</details>

<details>
<summary><strong>22-A2b — Số tiền bằng 0, xử lý không phát sinh hoàn</strong></summary>

**Source:** 22-A2. **Caption:** Số tiền bằng 0, xử lý không phát sinh hoàn.

[Open this scenario](prototype-insurance.html?case=22-A2b)

**Desktop**

[![22-A2b — Số tiền bằng 0, xử lý không phát sinh hoàn — Desktop](../images/insurance/uc22-a2b-desktop.png)](../images/insurance/uc22-a2b-desktop.png)

**Mobile**

[![22-A2b — Số tiền bằng 0, xử lý không phát sinh hoàn — Mobile](../images/insurance/uc22-a2b-mobile.png)](../images/insurance/uc22-a2b-mobile.png)

</details>

<details>
<summary><strong>22-A3 — Admin khác đã xử lý trước</strong></summary>

**Source:** 22-A3. **Caption:** Admin khác đã xử lý trước.

[Open this scenario](prototype-insurance.html?case=22-A3)

**Desktop**

[![22-A3 — Admin khác đã xử lý trước — Desktop](../images/insurance/uc22-a3-desktop.png)](../images/insurance/uc22-a3-desktop.png)

**Mobile**

[![22-A3 — Admin khác đã xử lý trước — Mobile](../images/insurance/uc22-a3-mobile.png)](../images/insurance/uc22-a3-mobile.png)

</details>

<details>
<summary><strong>22-A4a — Chuyển hoàn lỗi, giữ lần chuyển hiện có</strong></summary>

**Source:** 22-A4. **Caption:** Chuyển hoàn lỗi, giữ lần chuyển hiện có.

[Open this scenario](prototype-insurance.html?case=22-A4a)

**Desktop**

[![22-A4a — Chuyển hoàn lỗi, giữ lần chuyển hiện có — Desktop](../images/insurance/uc22-a4a-desktop.png)](../images/insurance/uc22-a4a-desktop.png)

**Mobile**

[![22-A4a — Chuyển hoàn lỗi, giữ lần chuyển hiện có — Mobile](../images/insurance/uc22-a4a-mobile.png)](../images/insurance/uc22-a4a-mobile.png)

</details>

<details>
<summary><strong>22-A4b — Kết quả chuyển hoàn chưa xác định</strong></summary>

**Source:** 22-A4. **Caption:** Kết quả chuyển hoàn chưa xác định.

[Open this scenario](prototype-insurance.html?case=22-A4b)

**Desktop**

[![22-A4b — Kết quả chuyển hoàn chưa xác định — Desktop](../images/insurance/uc22-a4b-desktop.png)](../images/insurance/uc22-a4b-desktop.png)

**Mobile**

[![22-A4b — Kết quả chuyển hoàn chưa xác định — Mobile](../images/insurance/uc22-a4b-mobile.png)](../images/insurance/uc22-a4b-mobile.png)

</details>

<details>
<summary><strong>22-A5a — Người học đồng ý mở lại tuyển</strong></summary>

**Source:** 22-A5. **Caption:** Người học đồng ý mở lại tuyển.

[Open this scenario](prototype-insurance.html?case=22-A5a)

**Desktop**

[![22-A5a — Người học đồng ý mở lại tuyển — Desktop](../images/insurance/uc22-a5a-desktop.png)](../images/insurance/uc22-a5a-desktop.png)

**Mobile**

[![22-A5a — Người học đồng ý mở lại tuyển — Mobile](../images/insurance/uc22-a5a-mobile.png)](../images/insurance/uc22-a5a-mobile.png)

</details>

<details>
<summary><strong>22-A5b — Chưa có đồng ý: không tự mở lại tuyển</strong></summary>

**Source:** 22-A5. **Caption:** Chưa có đồng ý: không tự mở lại tuyển.

[Open this scenario](prototype-insurance.html?case=22-A5b)

**Desktop**

[![22-A5b — Chưa có đồng ý: không tự mở lại tuyển — Desktop](../images/insurance/uc22-a5b-desktop.png)](../images/insurance/uc22-a5b-desktop.png)

**Mobile**

[![22-A5b — Chưa có đồng ý: không tự mở lại tuyển — Mobile](../images/insurance/uc22-a5b-mobile.png)](../images/insurance/uc22-a5b-mobile.png)

</details>

<details>
<summary><strong>22-A5c — Tiền trễ: hoàn khoản chuyển, không phục hồi lớp</strong></summary>

**Source:** 18-A6; 22 basic 3–4. **Caption:** Tiền trễ: hoàn khoản chuyển, không phục hồi lớp.

[Open this scenario](prototype-insurance.html?case=22-A5c)

**Desktop**

[![22-A5c — Tiền trễ: hoàn khoản chuyển, không phục hồi lớp — Desktop](../images/insurance/uc22-a5c-desktop.png)](../images/insurance/uc22-a5c-desktop.png)

**Mobile**

[![22-A5c — Tiền trễ: hoàn khoản chuyển, không phục hồi lớp — Mobile](../images/insurance/uc22-a5c-mobile.png)](../images/insurance/uc22-a5c-mobile.png)

</details>

<details>
<summary><strong>22-A5d — Tiền trễ: ngoại lệ nhận phí sau khi người học đồng ý</strong></summary>

**Source:** 18-A6; 22 basic 3–4. **Caption:** Tiền trễ: ngoại lệ nhận phí sau khi người học đồng ý.

[Open this scenario](prototype-insurance.html?case=22-A5d)

**Desktop**

[![22-A5d — Tiền trễ: ngoại lệ nhận phí sau khi người học đồng ý — Desktop](../images/insurance/uc22-a5d-desktop.png)](../images/insurance/uc22-a5d-desktop.png)

**Mobile**

[![22-A5d — Tiền trễ: ngoại lệ nhận phí sau khi người học đồng ý — Mobile](../images/insurance/uc22-a5d-mobile.png)](../images/insurance/uc22-a5d-mobile.png)

</details>

<details>
<summary><strong>22-A6 — Quyết định đã lưu, thông báo bị chậm</strong></summary>

**Source:** 22-A6. **Caption:** Quyết định đã lưu, thông báo bị chậm.

[Open this scenario](prototype-insurance.html?case=22-A6)

**Desktop**

[![22-A6 — Quyết định đã lưu, thông báo bị chậm — Desktop](../images/insurance/uc22-a6-desktop.png)](../images/insurance/uc22-a6-desktop.png)

**Mobile**

[![22-A6 — Quyết định đã lưu, thông báo bị chậm — Mobile](../images/insurance/uc22-a6-mobile.png)](../images/insurance/uc22-a6-mobile.png)

</details>

<details>
<summary><strong>22-A7a — Không tải được hàng đợi Admin</strong></summary>

**Source:** 22-A7. **Caption:** Không tải được hàng đợi Admin.

[Open this scenario](prototype-insurance.html?case=22-A7a)

**Desktop**

[![22-A7a — Không tải được hàng đợi Admin — Desktop](../images/insurance/uc22-a7a-desktop.png)](../images/insurance/uc22-a7a-desktop.png)

**Mobile**

[![22-A7a — Không tải được hàng đợi Admin — Mobile](../images/insurance/uc22-a7a-mobile.png)](../images/insurance/uc22-a7a-mobile.png)

</details>

<details>
<summary><strong>22-A7b — Admin mất quyền: ẩn nội dung riêng</strong></summary>

**Source:** 22-A7. **Caption:** Admin mất quyền: ẩn nội dung riêng.

[Open this scenario](prototype-insurance.html?case=22-A7b)

**Desktop**

[![22-A7b — Admin mất quyền: ẩn nội dung riêng — Desktop](../images/insurance/uc22-a7b-desktop.png)](../images/insurance/uc22-a7b-desktop.png)

**Mobile**

[![22-A7b — Admin mất quyền: ẩn nội dung riêng — Mobile](../images/insurance/uc22-a7b-mobile.png)](../images/insurance/uc22-a7b-mobile.png)

</details>

<details>
<summary><strong>22-R1 — Gia sư từ chối, lượt xét 08:00 hôm sau</strong></summary>

**Source:** 18-A7; 22 basic 1. **Caption:** Gia sư từ chối, lượt xét 08:00 hôm sau.

[Open this scenario](prototype-insurance.html?case=22-R1)

**Desktop**

[![22-R1 — Gia sư từ chối, lượt xét 08:00 hôm sau — Desktop](../images/insurance/uc22-r1-desktop.png)](../images/insurance/uc22-r1-desktop.png)

**Mobile**

[![22-R1 — Gia sư từ chối, lượt xét 08:00 hôm sau — Mobile](../images/insurance/uc22-r1-mobile.png)](../images/insurance/uc22-r1-mobile.png)

</details>

<details>
<summary><strong>22-R2 — Đảo quyết định mất cọc khi xác minh lỗi người học</strong></summary>

**Source:** UC-22 special requirements. **Caption:** Đảo quyết định mất cọc khi xác minh lỗi người học.

[Open this scenario](prototype-insurance.html?case=22-R2)

**Desktop**

[![22-R2 — Đảo quyết định mất cọc khi xác minh lỗi người học — Desktop](../images/insurance/uc22-r2-desktop.png)](../images/insurance/uc22-r2-desktop.png)

**Mobile**

[![22-R2 — Đảo quyết định mất cọc khi xác minh lỗi người học — Mobile](../images/insurance/uc22-r2-mobile.png)](../images/insurance/uc22-r2-mobile.png)

</details>

<details>
<summary><strong>22-R3 — Hoàn cọc tự động chậm: không tạo quyền hoàn mới</strong></summary>

**Source:** UC-22 special requirements. **Caption:** Hoàn cọc tự động chậm: không tạo quyền hoàn mới.

[Open this scenario](prototype-insurance.html?case=22-R3)

**Desktop**

[![22-R3 — Hoàn cọc tự động chậm: không tạo quyền hoàn mới — Desktop](../images/insurance/uc22-r3-desktop.png)](../images/insurance/uc22-r3-desktop.png)

**Mobile**

[![22-R3 — Hoàn cọc tự động chậm: không tạo quyền hoàn mới — Mobile](../images/insurance/uc22-r3-mobile.png)](../images/insurance/uc22-r3-mobile.png)

</details>

<details>
<summary><strong>22-Q1 — Hàng đợi Admin trống</strong></summary>

**Source:** Shared §10; UC-22 basic 1. **Caption:** Hàng đợi Admin trống.

[Open this scenario](prototype-insurance.html?case=22-Q1)

**Desktop**

[![22-Q1 — Hàng đợi Admin trống — Desktop](../images/insurance/uc22-q1-desktop.png)](../images/insurance/uc22-q1-desktop.png)

**Mobile**

[![22-Q1 — Hàng đợi Admin trống — Mobile](../images/insurance/uc22-q1-mobile.png)](../images/insurance/uc22-q1-mobile.png)

</details>

<details>
<summary><strong>22-Q2 — Admin lọc không có hồ sơ phù hợp</strong></summary>

**Source:** Shared §10; UC-22 basic 1. **Caption:** Admin lọc không có hồ sơ phù hợp.

[Open this scenario](prototype-insurance.html?case=22-Q2)

**Desktop**

[![22-Q2 — Admin lọc không có hồ sơ phù hợp — Desktop](../images/insurance/uc22-q2-desktop.png)](../images/insurance/uc22-q2-desktop.png)

**Mobile**

[![22-Q2 — Admin lọc không có hồ sơ phù hợp — Mobile](../images/insurance/uc22-q2-mobile.png)](../images/insurance/uc22-q2-mobile.png)

</details>

<details>
<summary><strong>22-S1 — Đang lưu quyết định duyệt</strong></summary>

**Source:** Shared §10; UC-22 basic 4. **Caption:** Đang lưu quyết định duyệt.

[Open this scenario](prototype-insurance.html?case=22-S1)

**Desktop**

[![22-S1 — Đang lưu quyết định duyệt — Desktop](../images/insurance/uc22-s1-desktop.png)](../images/insurance/uc22-s1-desktop.png)

**Mobile**

[![22-S1 — Đang lưu quyết định duyệt — Mobile](../images/insurance/uc22-s1-mobile.png)](../images/insurance/uc22-s1-mobile.png)

</details>

<details>
<summary><strong>22-S2 — Đang chuyển hoàn, chưa được ghi đã hoàn</strong></summary>

**Source:** Shared §10; UC-22 basic 5. **Caption:** Đang chuyển hoàn, chưa được ghi đã hoàn.

[Open this scenario](prototype-insurance.html?case=22-S2)

**Desktop**

[![22-S2 — Đang chuyển hoàn, chưa được ghi đã hoàn — Desktop](../images/insurance/uc22-s2-desktop.png)](../images/insurance/uc22-s2-desktop.png)

**Mobile**

[![22-S2 — Đang chuyển hoàn, chưa được ghi đã hoàn — Mobile](../images/insurance/uc22-s2-mobile.png)](../images/insurance/uc22-s2-mobile.png)

</details>
