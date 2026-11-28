# Feature Specification: Schedule Reporting, Managing and 30-Day Class Insurance

**Feature Directory:** `specs/004-bookings-insurance`
**Feature Branch:** `feat/pa4-thien-bookings-insurance-ai`
**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền
**Scope:** Functional Group 3 (UC-17a, UC-18, UC-19, UC-21, UC-22)

**References:** `docs/analysis-and-design/insurance-specifications.md`, `docs/analysis-and-design/pa4_insurance_schema_proposal.md`, `src/.specify/memory/constitution.md`, and the X1/X2 Supabase migrations.

## User Story 1: Report the weekly schedule and first trial lesson (UC-17a)

An assigned Tutor reports agreed weekly weekdays for a flexible request and the first trial lesson date and time for a postpaid engagement.

- Prepaid + fixed: use the schedule on the original request; a new report is not applicable.
- Prepaid + flexible: report the agreed weekdays within 24 hours of the matched brokerage fee payment.
- Postpaid + fixed: report the first trial start and end within 24 hours of the matched 100,000 VND deposit.
- Postpaid + flexible: report both agreed weekdays and the first trial time within that window.
- A submitted report cannot be changed unilaterally. Only the assigned Tutor in Tutor Mode may submit it; the Learner and Admin may read it.

## User Story 2: Manage brokerage fees and release contact details (UC-18)

The prepaid brokerage rate is 30%; the postpaid rate is 35% with a 100,000 VND deposit. The deposit is tracked separately and returned within 24 hours after the 35% fee is paid. The Tutor can see the Learner's phone number and full address only after payment has been matched and contact release recorded. A cancelled engagement must not expose the contact details.

## User Story 3: Track 30-day class insurance (UC-19)

Coverage includes the 30th calendar day after `official_start_date` through 23:59 in Vietnam time. The estimate is `max(0, fee_paid - commission_rate × sessions_taught × tuition_per_session)` and is capped at the settled fee. Round to the nearest 1,000 VND, with remainders of at least 500 VND rounded upward. Client-supplied estimate inputs are informational, never authoritative claim data.

## User Story 4: Submit an insurance claim and dispute evidence (UC-21)

If the class stops within coverage, the assigned Tutor enters the reason, actual sessions taught, and stop date. The system reads the settled fee and class snapshot from the database, then atomically creates a support ticket and insurance claim. An active claim for the same engagement cannot be duplicated. Evidence files belong in the private `insurance-evidence` bucket, with only relative paths saved in `ticket_evidence`.

## User Story 5: Review and settle a refund (UC-22)

An Admin reviews the ticket, claim and evidence, records an immutable arbitration decision, and creates a payout when approved. The actual bank transfer is manual. A completed payout requires a transfer reference, private proof path, Admin identity and completion time. Database constraints prevent a duplicate active payout or reversal of a completed one.
