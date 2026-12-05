# Use-Case Model Changes: Application, Review and Dispute Emails

> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending peer review | **Editor:** Ức Nguyễn Anh Võ
>
> **Date:** 05/12/2026

## Purpose and scope

This document records a PA4 Use-Case Model update for reserve applicant emails, Tutor review decisions (UC-09), and dispute decisions/completed refunds (UC-22), including the serious-violation referral from UC-22 to UC-09. The comparison is between the preceding PA4 model and this proposed revision; it does not use the archived PA3 submission as its baseline.

The revised requirements are recorded in [use_case_model.md](use_case_model.md), in the inventory, system overview, Subsystems 2–4, and functional coverage matrix. The existing selection, payment and reserve rules are defined in the [Vision Document](../requirements/vision_document.md) and [Insurance specification](insurance-specifications.md).

## Before and after

| Change | Previous PA4 model | Revised PA4 model |
| --- | --- | --- |
| Selection notice | The selected Tutor receives the amount and payment-opening deadline; other applicants remain Pending without an explicit reserve-status email. | Retain the selected Tutor's email and also notify the other pending applicants for that request that they remain in reserve while another Tutor completes the required steps. |
| Confirmed selection expiry | Cancellation/reopening preserves pending applicants, but the model does not explicitly describe a reserve email when the selected Tutor fails to complete the payment requirements. | After UC-18 confirms expiry using the applicable deadline and authoritative payment checks, notify pending reserves that the selection has ended and their applications remain on record. The email does not announce that recruitment has reopened. |
| Official assignment | Verified eligible full fee settlement records Assigned, closes reserve applications and emails them. | Preserve this trigger and clarify that a postpaid deposit, opened QR, incomplete transfer or unverified payment cannot trigger reserve closure or assignment notices. |
| Authorized reopening | Learner-authorized reopening permits selection from the pending queue, without an explicit reopening email. | After authorized reopening, notify eligible pending applicants that the class is open for consideration again and their applications are retained; the Learner selects the replacement. |
| Module coordination | UC-16 models selection email and assignment notification, while UC-18 verifies payments. | Show the Email Service associations and conditional reserve notices in the overview and subsystem diagrams. UC-16 supplies committed queue events; UC-18 verifies payment/expiry outcomes. Retry failed delivery independently of the business transition. |
| Tutor review decision | UC-09 describes initial/revision decisions but does not explicitly connect their delivery to Email Service. | Email the applicant/profile owner after approval or rejection is saved, with feedback where applicable and a link to UC-08. Initial Admin approval grants Verified status; reading an email does not. Rejected revisions preserve existing Verified status. |
| Dispute decision and refund | The model mentions resolution/refund emails without separate diagram relationships for the saved decision and completed transfer. | Connect UC-22 to decision email and the refund branch to completed-refund email. Approval means awaiting transfer; only a verified, recorded outward transfer triggers the completed-refund message. |
| Serious-violation referral | The UC-22 inventory mentions possible Tutor suspension, without an explicit cross-subsystem diagram relationship. | Show the conditional UC-22 referral to UC-09. An authorized Admin records suspension; a ticket/referral alone does not suspend the Tutor. No reinstatement use case is added. |

## Preserved constraints

- Recipients are applicants to the affected request, not every Tutor on the platform. Reserve notices exclude withdrawn or closed applications.
- Selection is not assignment. Other applications remain Pending while payment is outstanding and throughout a postpaid trial.
- Missing callbacks, provider outages and unresolved reconciliation do not establish non-payment or authorize an expiry email.
- Expiry alone does not reopen recruitment or automatically assign a reserve Tutor. Reopening requires the Learner's authorization under the existing rules.
- Existing use-case identifiers, fee/deposit policies and payment deadlines are retained.
- Email delivery does not grant Verified status, revoke verification for a rejected revision, suspend a Tutor, or prove a refund. Private credentials, dispute attachments and payout proof are not included in emails.

## Follow-up outside this revision

The new selection-reserve, confirmed-expiry-reserve and reopening-reserve notices are requirement additions pending peer review. The Vision's existing selection/assignment policy does not itself establish that these additional emails were already specified or implemented.

After review, synchronize the [Tuition Use-Case specification](tuition_request_search_specifications.md), [Tuition Spec Kit](../../src/specs/003-tuition-requests/spec.md), Tutor/Insurance specifications and the shared X5 email contract/implementation with the responsible owners. This revision changes only the model and this change log; it is not evidence of completed SMTP delivery, deployment or live acceptance.
