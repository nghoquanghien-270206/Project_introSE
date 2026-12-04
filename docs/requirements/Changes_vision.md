# Vision Document Change Report: TutorBridge
> **Course:** CSC13002 - Introduction to Software Engineering
> **Project:** TutorBridge (Group 10)
> **Deliverable:** PA3 - Detailed Vision Document
> **Author / Editor:** Ức Nguyễn Anh Võ

This report describes only the changes to the current [Vision Document](vision_document.md) compared with the [PA2 Vision baseline](../../Submission/PA2-Group10/vision_document/vision_document.md). It records the previous requirement, the revised requirement and the reason for the change.

---

## 1. Authentication, Email Verification & Password Recovery
**Vision sections:** 1.2, 3.3, 5.1.1 and 6.3 (NFR-08).

**Previous requirement:** Sign-in and email OTP verification were described together, leaving it unclear whether OTP was a login or password-recovery method.

**Revised requirements:**
* Everyday sign-in uses Email & Password or Google OAuth 2.0.
* Email/password registration requires a six-digit Email OTP to verify ownership before account activation.
* Password recovery uses an automated email reset link, not an OTP.
* Automated notifications cover payment receipts, class confirmations and dispute replies separately from registration verification.
* NFR-08 states these authentication methods consistently with the functional requirements.

**Reason:** Distinguish account activation, sign-in and password recovery so each requirement has a clear purpose.

## 2. Public Landing & Protected Role Entry
**Vision sections:** 1.2 and 5.1.1.

**Previous requirement:** Authentication and dual-role switching were described without defining how public visitors discover the platform and enter a role-specific journey.

**Revised requirements:**
* Provide a public landing page introducing featured verified tutors, open classes and four trust commitments: credential verification, 30-day insurance, one account with two roles, and AI assistance.
* Provide public navigation and entry actions for becoming a tutor or posting a tuition request.
* Guest actions requiring authentication preserve their intended destination or selected tutor context through sign-in, registration and required verification.
* Recheck permissions before resuming the destination; authentication does not submit the intended action automatically.
* Signing out clears the session and restores the guest state. Dual-role switching remains limited to eligible verified tutors.

**Reason:** Define public discovery and authenticated entry without losing the user's original task.

## 3. Tuition Inputs & Monthly Brokerage Basis
**Vision section:** 5.1.3.

**Previous requirement:** Tuition requests included budget and schedule details without an explicit lesson frequency, pricing unit or monthly calculation basis.

**Revised requirements:**
* Record tuition amount and unit (VND/session or VND/hour), required sessions/week and session duration for hourly pricing.
* Use four weeks per month: monthly tuition = price/session × sessions/week × 4; hourly pricing also multiplies by hours/session.
* If fixed sessions have unequal durations, calculate monthly tuition from total scheduled hours/week × hourly rate × 4.
* For flexible requests, record planned lesson frequency and duration separately from available windows; available windows do not all count as purchased lessons.
* Use this monthly tuition as the basis for the 30%/35% brokerage fee. For example, 200,000 VND/hour × 2 hours/session × 2 sessions/week × 4 = 3,200,000 VND/month, giving fees of 960,000 VND at 30% or 1,120,000 VND at 35%.

**Reason:** Make tuition and brokerage calculations explicit and prevent availability from being mistaken for teaching frequency.

## 4. Learner Selection, Class Assignment & Reserve Applications
**Vision sections:** 5.1.3, 5.1.4 and 5.2.2.

**Previous requirement:** The transition from tutor applications to class confirmation did not clearly distinguish the Learner selecting a tutor from official assignment.

**Revised requirements:**
* The Learner explicitly selects one applicant before that tutor proceeds to fee settlement.
* Email the selected tutor the class ID, monthly tuition basis, eligible plans, amount payable and deadline to open payment.
* Selection, a postpaid deposit and a trial lesson do not independently assign the class.
* Keep other applications Pending while awaiting the selected tutor and throughout a postpaid trial.
* Record Assigned and close/email reserve applications only after verified eligible full fee payment.
* After cancellation with a reason and reopening, the Learner can select another pending applicant without recreating the request.

**Reason:** Separate selection from assignment and preserve a clear fallback if the selected tutor does not continue.

## 5. Dated Fee Plans & Separate Commitment Deposit
**Vision sections:** 1.2, 2.1, 2.2, 3.2, 3.4, 3.5, 5.1.5 and 5.2.2.

**Previous requirement:** Tutors could choose 30% prepaid or 35% postpaid without a defined launch period; the postpaid description allowed contact release without an initial deposit.

**Revised requirements:**
* During 01/12/2026–31/01/2027 inclusive, Vietnam time, offer 30% prepaid or 35% postpaid with a separate 100,000 VND commitment deposit.
* From 01/02/2027, new commitments use 35% prepaid only. Valid deposits paid during the launch period retain their postpaid terms even if the first lesson occurs later.
* Prepaid full payment releases contact details and assigns the class without a trial.
* A verified postpaid deposit releases contact details but does not assign the class. The first trial lesson has normal tuition.
* The deposit is not deducted from the full 35% brokerage fee. After verification of timely full fee receipt, record the deposit-return obligation and its 24-hour deadline; the Administrator transfers the amount manually and records the transfer reference and private proof before marking it completed.
* Parent-fault cases and genuinely late transfers require administrator arbitration rather than the ordinary deposit-return process.

**Reason:** Define fee eligibility over time, protect contact access and distinguish deposit handling from brokerage charges.

## 6. Direct Coordination, Initial Schedule Reporting & Calendar Viewing
**Vision sections:** 2.1, 3.2, 3.4, 3.5, 5.1.4 and 5.2.2.

**Previous requirement:** The application supported a trial-booking process based on Learner availability and tutor-proposed slots, followed by Learner confirmation and schedule revisions.

**Revised requirements:**
* Remove in-app trial booking; Tutor and Learner coordinate directly after verified payment releases contact details.
* For prepaid flexible requests, agree and report the official recurring days and times within 24 hours of fee receipt. A fixed schedule already posted by the Learner requires no repeat report.
* For postpaid requests, report the first trial date/start/end within 24 hours of deposit receipt for both scheduling modes, plus the official recurring schedule if flexible. Retain the posted fixed recurring schedule.
* Initial reporting occurs before the trial and is separate from the 24-hour post-trial continuation or cancellation decision.
* Calendar viewing displays recorded appointments and published Learner availability; it does not edit availability, create a trial booking or assign a class.

**Reason:** Support direct coordination while retaining clear reporting responsibilities and distinct deadlines.

## 7. Payment Opening, QR Validity & Successful Transaction Time
**Vision sections:** 5.1.3, 5.1.4, 5.1.5 and 5.2.2.

**Previous requirement:** Payment timing was described broadly as before or after the trial, without a clear distinction between opening payment, transferring money and reconciling the receipt.

**Revised requirements:**
* Open the initial fee/deposit payment session within 24 hours of Learner selection.
* After the postpaid trial ends, confirm continuation and open the full fee session within 24 hours, or cancel with a mandatory reason.
* Each generated QR provides a full 15 minutes to transfer, even if it is opened at hour 23:59 of the preceding 24-hour window.
* The bank must record successful completion of the full required transfer within 15 minutes of QR creation. Initiating the transfer within that period is insufficient if actual success occurs after expiry.
* The session ends at the 15-minute expiry. Application notification and reconciliation may occur later, but do not change the bank-recorded success time, extend the session or reopen it.
* Example: QR at 10:00 ends at 10:15. Bank-recorded success at 10:14 with an application update at 10:16 is on time; bank-recorded success at 10:16 is late and requires administrator arbitration. Assignment and deposit refund remain subject to transaction verification.
* An uncertain bank response requires status reconciliation before further action, rather than duplicate payment or automatic assignment.

**Reason:** Distinguish actual successful transfer from the application updating its result. This clarification defines on-time payment; it does not extend the 15-minute session.

## 8. Insurance Coverage & End-to-End Requirement Consistency
**Vision sections:** 1.2, 2.2, 3.4, 3.5, 5.1.5 and 5.2.2.

**Previous requirement:** Insurance covered the first 30 days and refunded unused fees, without a precise end-of-day cutoff. The matching workflow still described in-app trial booking and older payment conditions.

**Revised requirements:**
* Insurance ends at 23:59 on the 30th calendar day after the official start date, Vietnam time.
* Calculate eligible refunds from the paid fee less commission on taught sessions; convert hourly tuition using the agreed duration per session.
* Update the product overview, positioning, user needs, comparison table and matching workflow to reflect the same fee, reporting, payment and assignment requirements.
* State the Vision requirements directly in business terms; omit references to downstream design documents and their identifiers.

**Reason:** Make the coverage boundary precise and keep the Vision self-contained as the source of product requirements.
