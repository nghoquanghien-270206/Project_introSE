# Use-Case Model Changes from PA3 to PA4: Email Notifications and Suspension Referral

> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending peer review | **Editor:** Ức Nguyễn Anh Võ
>
> **Date:** 05/12/2026

## Purpose and scope

This document compares the submitted PA3 Use-Case Model with the revised PA4 model for applicant emails (UC-16), Tutor review decisions (UC-09), selection expiry (UC-18), and dispute decisions/completed refunds (UC-22), including the serious-violation referral from UC-22 to UC-09.

- **PA3 baseline:** [submitted Use-Case Model](../../Submission/PA3-Group10_WINRAR/use_cases/use_case_model.md), archived in the PA3 release commit `283fad845c5f244777761271929dc3033dd96fb7` (21/11/2026). Section references in the PA3 column below refer to this submitted file.
- **PA4 revised version:** [current Use-Case Model](use_case_model.md), especially the inventory (§3), system overview (§4), Subsystems 2–4 (§5.2–§5.4), and coverage matrix (§6).
- **Supporting PA4 requirements:** [Vision Document](../requirements/vision_document.md) and [Insurance specification](insurance-specifications.md). These support the revised behavior; the comparison baseline remains the submitted PA3 model.

The table distinguishes behavior already present in PA3 from PA4 additions and clarifications within the email and suspension-referral scope above.

## Before and after

| Change | PA3 submitted model | PA4 revised model |
| --- | --- | --- |
| Selection notice (UC-16) | §3 and §5.3 already require emailing the selected Tutor the class, monthly tuition, eligible plans, payable amount and the selection + 24h QR-opening deadline. Other applications stay Pending; there is no explicit email telling those applicants that another Tutor has been selected. | **Retain and add:** retain the selected Tutor's payment-request email, using the PA4 four-week tuition estimate, and add an email to the other pending applicants for that request explaining that they remain in reserve. |
| Confirmed selection expiry (UC-18 → UC-16) | §3 and §5.4 define the 24-hour QR-opening deadline, full 15-minute transfer window and bank-recorded payment timeliness despite delayed reconciliation. They do not explicitly model a selection-expiry email to the selected Tutor or reserve applicants. | **Add and clarify:** UC-18 confirms expiry using the applicable deadline and authoritative payment checks, not a missing callback. Notify the selected Tutor of the cancelled selection and pending reserves that the selection has ended while their applications remain on record. The reserve email does not announce reopening. |
| Official assignment (UC-16 / UC-18) | §3, §5.3 and §5.4 already distinguish selection from assignment, keep other applications Pending through outstanding payment/postpaid trial, and close/email reserves only after verified eligible full fee settlement records Assigned. | **Retain and clarify:** preserve that trigger and explicitly exclude a postpaid deposit, opened QR, incomplete transfer or unverified payment from reserve closure and assignment notices. Assignment email is an existing PA3 requirement. |
| Authorized reopening (UC-22 → UC-16) | §5.3 permits another selection from the pending queue after reopening; §5.4 requires the Learner to want a replacement and links UC-22 reopening to UC-16. No separate reopening email is specified. | **Add and clarify:** after Learner-authorized reopening, email eligible pending applicants that the class is open for consideration again and their applications are retained. Expiry alone neither reopens recruitment nor assigns a replacement. |
| Module coordination and delivery | §5.3 connects selected-Tutor and assignment notices to Email Service; §5.4 connects verified full fee settlement to assignment notices. The §4 overview has email associations for registration and password reset, with no explicit queue/review/dispute email associations or independent retry rule. | **Expand:** show the queue, review and dispute Email Service associations across the overview and subsystem diagrams. UC-16 supplies committed queue events; UC-18 verifies payment/expiry outcomes. Retry delivery independently of selection, assignment, reopening and financial state transitions. |
| Tutor review decision (UC-09) | §3 and §5.2 describe application approval/rejection, Pending/Approved/Rejected tracking and rejection feedback. They do not explicitly separate initial application review from a Verified Tutor's reviewed-field revision, or connect review decisions to Email Service. | **Expand:** distinguish initial applications from reviewed-field revisions and email the owner after either approval or rejection is saved, including feedback where applicable and a link to UC-08. Initial Admin approval grants Verified status; revision rejection preserves existing verification. Email delivery does not determine verification. |
| Dispute decision and completed refund (UC-18 / UC-22) | §5.4 already requires resolution emails. The §3 inventory says UC-22 triggers a VietQR refund, the §5.4 diagram has an Approve VietQR Refund branch, and its text describes ordinary automatic deposit refunds. There is no separate email relationship for a saved decision versus a verified completed outward transfer. | **Revise and separate:** use manual Admin refunds with a recorded transfer reference and private proof. Email saved decisions, including rejection/no-transfer outcomes; describe approved refunds as awaiting transfer. Send the completed-refund email only after the outward transfer is verified and recorded. Connect these as separate email behaviors and keep private evidence out of messages. |
| Serious-violation referral (UC-22 → UC-09) | §3 and §5.2 model UC-09 credential review/rejection; §3 and §5.4 model UC-22 arbitration/refunds/reopening. Neither the inventory nor diagrams specify Tutor suspension or a UC-22 → UC-09 suspension referral. | **Add:** anchor Admin-managed Tutor suspension under UC-09 and show the conditional serious-violation referral from UC-22. An authorized Admin records the suspension decision; a ticket, referral or email alone does not suspend the Tutor. Suspended Tutors lose public visibility and cannot apply for new classes. |

## Constraints of the revised PA4 model

- Recipients are applicants to the affected request, not every Tutor on the platform. Reserve notices exclude withdrawn or closed applications.
- Selection is not assignment. Other applications remain Pending while payment is outstanding and throughout a postpaid trial.
- Missing callbacks, provider outages and unresolved reconciliation do not establish non-payment or authorize an expiry email.
- Expiry alone does not reopen recruitment or automatically assign a reserve Tutor. Reopening requires the Learner's authorization under the existing rules.
- Retain the 26 PA3 top-level use-case identifiers and five scheduling/confirmation variants. Retain the dated fee rates, separate deposit and payment deadlines described in PA3; PA4 changes refund handling to manual Admin transfers as recorded above.
- Email delivery does not grant Verified status, revoke verification for a rejected revision, suspend a Tutor, or prove a refund. Private credentials, dispute attachments and payout proof are not included in emails.

## Follow-up outside this revision

The selection-reserve, confirmed-expiry-reserve and reopening-reserve notices are PA4 requirement additions pending peer review. PA3's selected-Tutor and verified-assignment emails already existed, but do not establish that these additional notices were specified or implemented.

After review, synchronize the [Tuition Use-Case specification](tuition_request_search_specifications.md), [Tuition Spec Kit](../../src/specs/003-tuition-requests/spec.md), [Tutor specification](tutor-profile-academic-verification-and-schedule-specifications.md), Insurance specification and the shared X5 email contract/implementation with the responsible owners. This log records requirement/model differences from the submitted PA3 baseline to the revised PA4 model; it does not certify completed SMTP delivery, deployment or live acceptance.
