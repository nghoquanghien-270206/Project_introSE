# TutorBridge · PA3 Booking and Insurance Use-Case Specifications
**Author:** Nguyễn Thúy Hiền (assigned) · **Reviewer:** Pending team assignment · **Editor:** Pending team confirmation

**Status:** Review draft. Use-case IDs and module IDs follow the shared inventory. Business decisions that still require agreement are listed at the end.

A parent posts a Grade 9 mathematics class. Minh and Lan apply. The parent chooses Minh for a trial and sends available times. Minh selects one of those times, and the parent confirms it. When Minh officially takes the class after the trial, the other applications follow the reserve-pool rules in UC-16. If the parent later stops lessons with Minh, Minh can request a refund of the brokerage fee. The center checks the facts with the parent and offers help finding another tutor.

| Goal | Use case | Where the flow connects |
|---|---|---|
| Agree on a trial lesson time | UC-17 / BOOK-01 | UC-14 / UC-REQ-02 supplies Learner availability, UC-15 records the application, UC-16 identifies the selected Tutor, and UC-11 displays the calendar and opens the booking action. |
| Collect the Tutor's brokerage fee | UC-18 / FEE-01 | Uses the match from UC-16 or the trial from UC-17, depending on the plan. |
| Request a class insurance refund | UC-19 / FEE-02 | Uses the settled fee from UC-18 and submits one refund ticket through UC-21. |
| Submit a support or refund ticket | UC-21 / DISP-01 | Captures the report and optional evidence. UC-22 handles the decision. |
| Review a ticket and process an approved refund | UC-22 / DISP-02 | Uses VietQR for the transfer and may hand off to UC-16 to reopen the class with the parent's consent. |

**Scope:** UC-20 and UC-23 to UC-25 belong to the same subsystem but cover messaging, reviews and AI. They require their own specifications. UC-16 owns application and reserve-pool behavior. In this document, a parent acts in the existing Learner role.

**References:** Shared Use-Case Model §§3 and 5.4, Use-Case Diagrams §§4.3–4.4, Vision Document §§5.1.4–5.1.7 and 5.2.2, Project Proposal §4.6, the shared UI/UX guidelines, and the UC-11 handoff in the Tutor Profile and Schedule specification.

## Shared interface and access requirements
**Author:** Nguyễn Thúy Hiền (assigned) · **Reviewer:** Pending · **Editor:** Pending

- Use the shared responsive layout and Vietnamese user-facing labels. Use cards for individual appointments on narrow screens and a horizontally scrollable table where Administrators need to compare ticket states or amounts. Use a minimum 44 × 44 CSS px touch target for standalone mobile controls.
- Show dates as DD/MM/YYYY, times in 24-hour format, and scheduling and insurance dates in Vietnam time (Asia/Ho_Chi_Minh, UTC+7). Display amounts as, for example, `480.000 ₫`. Show the billing unit explicitly, for example `200.000 ₫/buổi`.
- Keep saved states such as **Chờ xác nhận**, **Chờ thẩm định**, and **Chờ chuyển tiền** visible after reload. Use a loading or submitting message only while an action is in progress. Disable duplicate submissions, identify errors in context, and offer retry or refresh where appropriate.
- Trial scheduling and support records are visible only to their authorized participants and Administrators. Keep payments, evidence, contact details, and internal review notes restricted (NFR-09 and NFR-11). Use in-app notifications for trial action prompts. For payment receipts, class confirmation, and complaint responses, follow the project notification rules and NFR-07.

## UC-17 / BOOK-01 · Book Trial Lesson
**Author:** Nguyễn Thúy Hiền (assigned) · **Reviewer:** Pending · **Editor:** Pending

**Actors:** Learner (parent or student), Verified Tutor.

**Description:** The Learner selects and sends two trial lesson options in one submission. TutorBridge preselects times from the class posting so that the trial can take place during a slot the Learner is likely to use for regular lessons. After submission, the two options are read-only. If the Learner needs to change the arrangement, follow UC-17b.

**Preconditions:** The Learner owns the class request and has selected a verified Tutor for the trial through UC-16. Both participants are signed in with the relevant role. The Learner has not already submitted trial options for this selection.

**Basic flow**

1. The Learner opens the selected Tutor's application and chooses **Cung cấp lịch học thử**. TutorBridge shows the schedule in the class posting and recommends using the same weekday and hours where practical.
2. TutorBridge shows **Buổi học thử 1** and **Buổi học thử 2**, with the upcoming dates and hours from the posting prefilled when available. For a class posted on Mondays and Thursdays, 18:00–20:00, the suggested options are the upcoming Monday and Thursday, both from 18:00 to 20:00. Each option displays the actual date as well as the weekday.
3. For each option, the Learner can keep the suggestion and select **Hoàn thành** or adjust the date, start time and end time using scroll wheels similar to the iPhone alarm picker. Changing a trial option does not change the schedule in the class posting. The posting supplies the defaults. The Learner may choose different trial times.
4. On the review screen, the Learner checks both date and time ranges and selects **Gửi lịch học thử**. TutorBridge validates and records both options together. The success screen shows the submitted options and the action **Tự sắp xếp lại với gia sư**. The actions to edit the options or send another set are no longer available.
5. Under the previously agreed confirmation flow, the selected Tutor sees **Chọn giờ học thử**, chooses one of the two complete options, and submits the selection. TutorBridge records **Chờ người học xác nhận** and notifies the Learner of the selected time.
6. The Learner opens the notification and selects **Xác nhận lịch học thử**. TutorBridge rechecks eligibility, the selected time and conflicts before recording **Đã xác nhận** in both calendars. Confirmation of the trial does not assign the class. UC-18 handles the fee plan and contact visibility.
7. After the trial, if both participants agree to continue and the Tutor officially takes the class, the flow returns to UC-16 for assignment and reserve-pool notifications. UC-18 presents the amount due for a confirmed postpaid match.

**Alternative flows**

- **17-A1 · Suggestions are missing or invalid (steps 1–3).** Let the Learner enter both options manually. Require two distinct future options with end times after their start times. The two-day rule from the Vision is a draft assumption pending confirmation. Explain invalid fields and allow corrections before submission.
- **17-A2 · Learner leaves before submission (steps 2–4).** The unfinished selection does not count as the one permitted submission. The Learner can return to the form while the selection is still eligible.
- **17-A3 · Save fails or result is uncertain (step 4).** Check whether the options were recorded before offering retry. If they were recorded, show the original receipt. If they were not recorded, retain the input and allow retry. A double tap or a repeat request never creates a second submission.
- **17-A4 · An option expires, conflicts, or is canceled after submission (steps 5–6).** Show why it can no longer be used. Allow selection only from the original options that remain valid and permitted. If no usable option remains, direct the Learner to UC-17b rather than reopening the form.
- **17-A5 · Learner wants to change the schedule after sending (steps 4–6).** Follow UC-17b whether there are two options awaiting Tutor selection, one time awaiting confirmation, or a future confirmed appointment. Use UC-17c for a cancellation without rescheduling.
- **17-A6 · Access or notification problem.** Deny an unauthorized or stale action and show the current state to authorized participants. If a notification fails, the saved state remains available from the application or calendar.
- **17-A7 · Trial does not lead to a regular class (step 7).** Keep the outcome without assigning the class and return to UC-16. A no-show or disagreement can be reported through UC-21.

**Postconditions:** At most one set of exactly two options is submitted for the selected Tutor's trial. A selected time remains pending until the Learner confirms it. An unsuccessful or stale action does not create an additional submission or appointment.

**Special requirements:** Enforce the one-submission rule on the server, including old links and retries. The two options are editable only before a successful submission. Use Vietnam local dates and 24-hour display. Provide a keyboard-accessible way to enter the same date and times. Apply UC-18 contact visibility rules.

**Prototype captures required:** Posted schedule and recommendation, both prefilled options, wheel picker with a manually changed time, review and submit, success with the adjustment action, Tutor selection, Learner confirmation, both calendars, and validation or duplicate-submit recovery.

### UC-17a · View Trial Calendar
**Author:** Nguyễn Thúy Hiền (assigned) · **Reviewer:** Pending · **Editor:** Pending

**Actors:** Learner and Verified Tutor. **Description:** View the current trial appointments and proposals. The Tutor calendar entry point is shared with UC-11. During the retention period, a canceled time remains in history with strikethrough and a text status; it is not an active appointment.

**Preconditions:** The user is signed in as an authorized participant. **Basic flow:** (1) Open **Lịch học**. (2) TutorBridge loads the user's trial records and shows time, status and permitted actions. (3) Open a record to see its current details.

**Alternative flows:** Show **Bạn chưa có lịch học thử** when empty. Offer **Thử lại** when loading fails. For an expired session, request sign-in. For another participant's record, deny access.

**Postconditions:** No booking changes. **Special requirements:** A date/time and a text status are available both in the desktop calendar and the mobile appointment list.

**Prototype captures required:** Calendar or mobile list, detail view, empty, retry and access states.

### UC-17b · Arrange a New Trial Time Directly
**Author:** Nguyễn Thúy Hiền (assigned) · **Reviewer:** Pending · **Editor:** Pending

**Actors:** Learner as the app action initiator, Verified Tutor as the other participant.

**Description:** After sending the two trial options, the Learner can cancel the old schedule and coordinate a new time directly with the Tutor. The Learner cannot edit the submitted options or send a second set through the booking form.

**Preconditions:** The Learner owns the class request, a trial-option submission exists for the selected Tutor, and the trial has not started. The submission or appointment has not already been withdrawn.

**Basic flow**

1. From the submission receipt or trial details, the Learner chooses **Tự sắp xếp lại với gia sư**. TutorBridge explains that any current appointment will be canceled, the sent options will become unavailable, and the parties must agree on a new time directly.
2. The Learner confirms. TutorBridge cancels any pending or confirmed appointment, releases a reserved time if applicable, and prevents any further selection or confirmation from the old options. Both participants see the canceled state, and the Tutor receives a notice.
3. TutorBridge shows the old appointment time crossed out with a text label such as **Đã hủy · Tự sắp xếp lại**. If neither option had become an appointment, show the two sent options crossed out instead. Keep the canceled scheduling entry in the restricted trial history until 10 days after the Learner originally submitted the two options.
4. The Learner contacts the Tutor by in-app message (UC-20), phone where already permitted by the contact rules, or another mutually available channel. Both parties agree on the replacement time directly. TutorBridge does not record that time as a new booking or add it to either calendar. The booking form stays locked.

**Alternative flows:** If the Learner leaves the confirmation dialog without proceeding, keep the previous state. If the cancellation cannot be saved, show the authoritative status and offer retry where allowed. If the parties cannot agree on a replacement, the old time stays canceled. A link to a canceled option or booking cannot confirm it again.

**Postconditions:** The old time is visibly canceled while the history is retained. The new time is agreed directly and no new appointment appears in the app. Deleting the temporary history does not reopen the submission form.

**Special requirements:** Use strikethrough plus a text status so the cancellation is apparent without relying on styling. Delete the canceled scheduling history automatically 10 days after the original submission, regardless of when the Learner switches to direct coordination. If the retention deadline has already passed when the Learner cancels, the old entry is no longer retained in history. This rule applies to canceled scheduling history. It does not remove an active appointment or separate fee or dispute records.

**Prototype captures required:** Submission success, adjustment confirmation, crossed-out old time with cancellation label, direct-contact action, and history after expiry.

### UC-17c · Cancel Trial Booking
**Author:** Nguyễn Thúy Hiền (assigned) · **Reviewer:** Pending · **Editor:** Pending

**Actors:** Learner and Verified Tutor. **Description:** Cancel a pending or confirmed trial appointment.

**Preconditions:** The actor is an authorized participant and the trial has not started, under the current draft cancellation rule. **Basic flow:** (1) Open the booking and choose cancellation. (2) Review the date and time and enter a reason. (3) Choose **Hủy lịch học thử**. (4) TutorBridge updates both calendars to **Đã hủy**, frees the confirmed time if reserved, and notifies the other participant.

**Alternative flows:** **Giữ lịch** closes the dialog without changes. If the trial has started, offer the UC-21 support route instead. If the booking has already changed or the save fails, show the latest state and allow retry when still eligible.

**Postconditions:** The appointment is canceled once. Canceling a trial does not reopen the submitted options, automatically assign the class, or issue a refund. **Special requirements:** The dialog initially focuses **Giữ lịch** and shows the appointment being canceled.

**Prototype captures required:** Confirmation dialog, canceled record, no longer eligible or retry state.

## UC-18 / FEE-01 · Settle Brokerage Fee via VietQR
**Author:** Nguyễn Thúy Hiền (assigned) · **Reviewer:** Pending · **Editor:** Pending

**Actors:** Verified Tutor, VietQR Gateway. **Description:** The Tutor chooses a brokerage fee plan and pays the amount due for a specific match. The Learner pays no brokerage fee.

**Preconditions:** The Tutor is signed in, is a participant in the relevant match, and the system has the agreed lesson price and weekly session count. A transaction can be started only when the selected plan is due.

**Basic flow**

1. The Tutor opens **Giao dịch** for the match. Before the trial, TutorBridge shows the two plans, the agreed lesson price, sessions per week, estimated first-month tuition, and fee. First-month tuition is lesson price × sessions per week × 4.
2. The Tutor selects **30% prepaid** or **35% postpaid**. The chosen plan and quoted amounts are stored for that match. In the prepaid flow, continue to payment before releasing Learner contact details. In the postpaid flow, allow contact according to the matching rules and continue to payment once the trial has finished and the class is formally accepted.
3. When payment is due, TutorBridge creates a pending payment attempt and displays its VietQR code, exact amount and reference. The Tutor transfers the amount.
4. TutorBridge reconciles the provider result against the payment reference and amount. Until reconciliation succeeds, the screen shows **Chờ xác nhận thanh toán**.
5. After reconciliation succeeds, TutorBridge records the fee once and sends a receipt. For prepaid, release the contact details when the matching and payment conditions are both met. A paid fee is available to UC-19 if a qualifying claim is later made.

**Alternative flows**

- **18-A1 · Postpaid match does not continue.** Under the draft interpretation of Vision §5.2.2, no postpaid charge becomes due when the trial ends without a class assignment.
- **18-A2 · Fee details are missing or changed.** Explain what needs confirmation and ask the Tutor to review the new quote before payment.
- **18-A3 · QR generation fails or QR expires.** Allow retry or reissue after checking the earlier attempt. Keep the same recorded payment if a late result already settled it.
- **18-A4 · Transfer delayed, incorrect, or repeated.** Keep delayed transfers pending. Flag a mismatched amount or reference for review. Duplicate gateway events do not record another fee or issue another receipt.
- **18-A5 · Receipt delivery fails.** Keep the verified transaction and receipt available in **Giao dịch** and retry the notification.
- **18-A6 · Prepaid trial canceled or match does not continue.** Keep the reconciled payment record and offer the UC-21 support route if a payment needs review. Apply the separate pre-start insurance rule only when its conditions are met.

**Postconditions:** Store at most one settled fee for the match with its reference, actual amount, plan, rate, and agreed lesson price. A pending or failed payment does not unlock prepaid contact access.

**Special requirements:** A client-side button or screenshot does not mark a transfer as paid. Restrict contact and payment data to authorized parties. Record and show the receipt from the verified transaction (NFR-07 and NFR-11).

**Prototype captures required:** Plan comparison, fee quote, prepaid QR and pending state, postpaid amount due after assignment, receipt, QR retry/expiry, and payment mismatch or reconciliation error.

## UC-19 / FEE-02 · Claim 30-Day Insurance Refund
**Author:** Nguyễn Thúy Hiền (assigned) · **Reviewer:** Pending · **Editor:** Pending

**Actors:** Verified Tutor. **Description:** A Tutor checks whether an early class stop may qualify for a brokerage fee refund and submits one claim for review.

**Preconditions:** The Tutor is signed in, owns the affected class assignment, and TutorBridge can identify the reconciled brokerage payment and the official start date. The claim concerns the stop of regular lessons, rather than cancellation of a trial appointment.

**Basic flow**

1. From the assigned class or its transaction, the Tutor opens **Bảo hiểm lớp học**. TutorBridge shows the official start date, the last covered date and the paid brokerage fee.
2. The Tutor enters or reviews the date the class actually stopped, why it stopped, and the number of official lessons taught. TutorBridge checks the coverage date and shows any missing information.
3. If the dates and payment allow a claim, TutorBridge shows a preliminary estimate using the amount actually paid and the agreed rate per lesson. The estimate does not determine approval.
4. The Tutor selects **Gửi yêu cầu hoàn phí** and follows UC-21 to submit one ticket labeled **Hoàn phí bảo hiểm**. UC-22 verifies the facts and decides the outcome.

**Alternative flows**

- **19-A1 · Class canceled before its first official lesson.** If the assignment was confirmed, a fee was paid and zero official lessons were taught, show the full paid amount as a possible refund, subject to UC-22.
- **19-A2 · Stop date falls outside coverage.** Explain the deadline. The Tutor may still use the general UC-21 support route for a dispute. An insurance refund is not automatically authorized.
- **19-A3 · Payment or date cannot be verified.** Show what is missing. If no brokerage fee was collected, no amount can be refunded. Use UC-21 for help resolving a disputed payment or class record.
- **19-A4 · A claim already exists.** Open the existing ticket instead of creating another claim for a fee that already has an active or completed refund.

**Postconditions:** The Tutor gets a preliminary result or one recorded support ticket. No money moves in this use case.

**Special requirements:** Coverage ends immediately before 00:00 on the calendar day after the last covered date, using Vietnam time. The last covered date is the official start date plus 30 calendar days. Example: first official lesson on 16/11/2026 at 19:00. Coverage runs through the end of 16/12/2026. A stop at 21:00 that day is in time; one at 00:00 on 17/12 is outside coverage. The date tested is when the class actually stopped. Any separate deadline for submitting the claim is a policy decision.

**Refund calculation:** Refund = paid brokerage fee − (commission rate × official lessons taught × agreed price per lesson), bounded between zero and the paid fee. For the estimate, use the Tutor's reported count and label the result provisional. For the decision, use the count verified in UC-22. Example: a fee of 480.000 ₫, a 30% rate, two lessons, and 200.000 ₫ per lesson gives 360.000 ₫. Only the verified amounts are used in UC-22.

**Prototype captures required:** Coverage detail, in-coverage estimate, pre-start cancellation, expired coverage, missing or unpaid transaction, and existing claim link.

## UC-21 / DISP-01 · Submit Dispute / Support Ticket
**Author:** Nguyễn Thúy Hiền (assigned) · **Reviewer:** Pending · **Editor:** Pending

**Actors:** Learner or Verified Tutor. A Tutor initiates an insurance claim through UC-19.

**Description:** A participant reports a class or trial issue, such as a no-show or early stop. The insurance claim and the support form produce one ticket.

**Preconditions:** The actor is signed in and authorized to access the relevant class, trial, or payment. For an insurance claim opened via UC-19, the payment and assignment are linked to the form.

**Basic flow**

1. The participant opens **Gửi yêu cầu hỗ trợ** or enters from UC-19. TutorBridge displays the ticket type and linked record.
2. The participant selects a reason and writes a factual explanation. For an insurance claim, the Tutor includes the class stop date and number of lessons taught. The Tutor may optionally attach a screenshot of a parent message confirming that lessons with that Tutor will stop.
3. The participant reviews and submits the form. TutorBridge validates the required fields, checks ownership and duplicate claims, and records the ticket as **Chờ thẩm định**. A written explanation can be submitted with no image.
4. TutorBridge shows the ticket reference and a link to its status. For an insurance claim, explain that the center will contact the parent to confirm the class stop.

**Alternative flows**

- **21-A1 · Optional attachment extension (step 2).** Show the selected filename. For an invalid or failed upload, explain the issue and allow retry, replacement, or removal. The participant can remove the optional file and submit the text explanation alone.
- **21-A2 · Required details are missing (step 3).** Mark the field and retain valid text. The applicant can correct the form and retry.
- **21-A3 · Save result is unclear (step 3).** Check whether a ticket already exists and open its details before offering another attempt. An identical retry does not create another refund ticket.
- **21-A4 · Administrator requests clarification.** Open the existing ticket, add the requested text or optional evidence, and resubmit it into **Chờ thẩm định**.
- **21-A5 · Session or access changes.** Request sign-in or deny access and keep the protected records hidden.

**Postconditions:** An authorized participant can find the submitted ticket and its status. A failed submission creates no partial ticket in the review queue.

**Special requirements:** Store attachments privately and associate them only with the intended ticket. Show evidence only to the authorized parties who need it for this case. Administrators review evidence supplied on the ticket and do not inspect private chat history.

**Prototype captures required:** Ticket type and form, text-only submission, optional attachment and upload error, required-field error, pending receipt/status, and clarification/resubmission.

## UC-22 / DISP-02 · Arbitrate Dispute & Approve Refund
**Author:** Nguyễn Thúy Hiền (assigned) · **Reviewer:** Pending · **Editor:** Pending

**Actors:** Administrator, Learner/parent for verification, Verified Tutor as the affected party, VietQR Gateway for an approved refund.

**Description:** The Administrator reviews the ticket, records the decision, and handles any approved transfer. For a reported class stop, the center also asks whether the parent wants help finding a replacement Tutor.

**Preconditions:** The Administrator has review permission and can access the ticket. An insurance refund requires a verified fee payment before approval.

**Basic flow**

1. The Administrator opens **Tranh chấp và hoàn phí**, filters the queue, and opens a ticket. TutorBridge shows the class and ticket details, payment where applicable, reported facts, and any submitted evidence.
2. For a reported class stop, the center contacts the Learner/parent whether or not a screenshot was supplied. The Administrator records whether lessons stopped, when they stopped, why, and whether the parent wants help finding another Tutor.
3. For an insurance refund, the Administrator verifies the eligible stop date, reason, payment, and number of official lessons actually taught. TutorBridge displays the recalculated amount using UC-19. For a general support ticket, the Administrator records its resolution and any follow-up.
4. If a positive refund is eligible, the Administrator reviews the amount and payment reference, enters the decision reason, and approves it. TutorBridge records the reviewer, decision, and time and changes the ticket to **Đã duyệt · Chờ chuyển tiền**.
5. The Administrator starts the refund transfer using VietQR. TutorBridge reconciles the result before storing the transfer reference and marking **Đã hoàn tiền**. Notify the authorized parties of the outcome and show the status on the ticket.

**Alternative flows**

- **22-A1 · More information is needed (steps 2–3).** Specify what is missing and set **Cần bổ sung** when the submitter can provide it. If the center cannot reach the parent, keep the ticket **Chờ thẩm định** and record the contact attempt. Missing an optional screenshot is not itself a rejection reason.
- **22-A2 · Reject or resolve without a transfer (steps 3–4).** Record the reason and notify the parties. Examples include a confirmed stop outside coverage or a case that falls outside the insurance policy. If the verified calculation is zero, explain that no transfer is due.
- **22-A3 · Another Administrator acts first or data changes (step 4).** Reload the latest ticket and recalculate where needed. Prevent duplicate decisions and transfers.
- **22-A4 · Transfer fails or is unconfirmed (step 5).** Keep the transfer pending or show the recorded failure without labeling it refunded. Reconcile the existing attempt before retrying so a delayed success cannot lead to a second transfer.
- **22-A5 · Reopen class and reactivate reserve pool (after step 2).** If the former assignment can be closed and the parent agrees to reopen recruitment, record that decision and hand off to UC-16. UC-16 restores eligible reserve applications without a new submission. The class should not reopen merely because the Tutor filed a claim. The reopening decision is separate from the refund outcome.
- **22-A6 · Notification fails (step 5).** Keep the saved decision and transaction status visible and retry the notification without repeating the payment.
- **22-A7 · Queue load fails or Admin access is lost.** Show retry for a read failure and deny protected data or writes when permission has been lost. Retain the last recorded ticket state.

**Postconditions:** Store the result and decision history. A refund is final only after successful transfer reconciliation. If authorized reopening took place, the class and reserve applications follow the recorded state in UC-16.

**Special requirements:** Keep parent contact notes and submitted evidence private. The external transfer is conditional on approval and a positive amount. Maintain a record of approval, transfer attempts and notification results (NFR-07 and NFR-11).

**Prototype captures required:** Admin queue and detail, parent contact and replacement preference, calculation review, approval pending transfer, refunded receipt, clarification, rejected or zero-refund outcome, transfer unconfirmed/retry, and class reopened with reserve-pool handoff.

## Decisions and submission checks
**Author:** Nguyễn Thúy Hiền (assigned) · **Reviewer:** Pending · **Editor:** Pending

1. **Selection state and candidate notices.** Agree with the UC-16 owner on the persisted state that means “selected for trial, no time chosen yet,” the point at which the assignment becomes official, and the exact reserve state and notification channel after assignment. Diagram §4.3 shows an email service; the Booking draft uses in-app status and notices. Confirm whether email is also required.
2. **Trial options and variants.** The Learner sends exactly two options in one submission. Confirm whether they must be on two different Vietnam calendar dates and align UC-11, UC-14 and UC-17. The draft retains the previously agreed confirmation sequence: Tutor chooses one offered time and Learner confirms. Confirm this sequence against the latest booking diagram. Align the umbrella diagram label for UC-17a with the traceability table, which lists viewing, rescheduling and cancellation separately. Confirm the cancellation cutoff and who records a completed or missed trial.
3. **Fee timing and insurance policy.** The draft follows Vision §5.2.2 by charging the postpaid fee after trial completion and formal assignment. Agree on the handling of prepaid fees if no assignment follows the trial, in addition to the existing rule covering a confirmed class canceled before the first official lesson. Confirm the list of eligible objective reasons and any separate claim submission deadline.
4. **Prototype and hand-in.** The capture lists specify the screens to place next to each use case in the final PA3 submission. Replace old prototype screens that show a Tutor proposing an arbitrary time, a second submission of trial options, an expiry at 19:00, or mandatory evidence photos. Capture any missing screens, including the fee plan, Admin verification and transfer states, and the agreed reserve-pool behavior. Verify every screenshot against the documented flow and fill in the actual reviewer and editor before exporting the Markdown to PDF.
