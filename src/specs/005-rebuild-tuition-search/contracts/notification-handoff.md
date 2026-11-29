# Notification Handoff Agreement — Review Pending (T050)
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Notification / X5 & Financial owners (pending) | **Editor:** Ức Nguyễn Anh Võ

**Date:** 2026-11-29 | **Status:** Design & handoff proposal (not applied; no email sender implemented in Tuition).

## Purpose and Scope Boundaries

Tuition (UC-14 to UC-16) records transactional domain events into `public.tuition_request_events` inside existing X1 RPCs (`20261126091000_create_tuition_foundation.sql`). Actual email composition, template rendering, policy/plan calculation, and SMTP/provider delivery belong to the Notification (X5) and Financial/Managing owners (`20261126092000_create_insurance_and_notifications_foundation.sql`).

Outbox insertion (`tuition_request_events`) and email delivery (`email_notifications`) are distinct stages:
- A committed selection, closure, withdrawal, or assignment MUST NOT be rolled back or retried by the Tuition client because email delivery failed or is pending.
- Tuition never sends emails directly, never logs PII/addresses/contact phones into event payloads, and never claims email delivery from event creation alone (FR-035).

## Existing Event Types & Recipient Semantics

| Event type (`tuition_request_events.event_type`) | Source RPC / Trigger | Intended Recipients | Authoritative Meaning & Reserve Rule |
| --- | --- | --- | --- |
| `candidate_selected` | `select_tuition_candidate(p_application)` | Selected Tutor (`application.tutor_id`) | Learner selected one eligible candidate. **Reserves stay `pending`** during selection and trial; do NOT notify unselected candidates as rejected/closed here. |
| `class_assigned` | `record_tuition_application_result()` when `class_applications.status = 'assigned'` | Assigned Tutor (confirmation) + closed reserve Tutors (`status = 'closed_unselected'` where `id <> new.id`) | Official assignment occurred via external managing/payment workflow. Only here may reserve Tutors receive the "class assigned to another tutor" notification. |
| `request_closed` | `close_tuition_request(p_request, p_reason)` | Previously `pending` Tutors transitioned to `closed_unselected` | Ordinary Learner closure before selection. Distinct from `class_assigned`; notifications MUST state recruitment closed rather than claiming another Tutor received the class. |
| `application_withdrawn` | `withdraw_tuition_application(p_application)` | Learner owner (advisory) / audit trail | Verified Tutor withdrew a `pending` application. |
| `recruitment_reopened` | `reopen_tuition_recruitment(p_request)` | Re-eligible / affected parties per external workflow | Authorized external reopening after a selected/in-trial candidate fell through; remaining `pending` reserves become selectable again. |

## Legacy `candidate_selected` Payload Interpretation

In X1 (`20261126091000` lines 375–383), `select_tuition_candidate` inserts:

```json
{
  "tutor_id": "<uuid>",
  "selected_at": "<timestamptz>",
  "payment_open_by": "<selected_at + 24h>",
  "tuition_amount": "<tuition_requests.budget>",
  "tuition_unit": "<tuition_requests.price_unit ('hour'|'session')>",
  "sessions_per_week": "<smallint>",
  "monthly_tuition": "<tuition_monthly_estimate(r.id)>"
}
```

**Mandatory interpretation rules for X5 & Financial consumers:**
1. **`tuition_amount` is the original unit budget, NOT monthly tuition.** Consumers MUST read `tuition_unit` (`hour` vs `session`) alongside `tuition_amount`, and use `monthly_tuition` (4-week basis) as the monthly tuition basis — never treating `tuition_amount` as the 4-week total.
2. **`payment_open_by` is advisory legacy metadata, NOT current financial authority.** Commission plan choice (30% prepaid vs 35% postpaid), exact `fee_due_vnd`, and `open_due_at` belong strictly to `public.class_engagements` and `public.payment_obligations`.
3. **Unknown historical hourly flexible duration:** `tuition_monthly_estimate(r.id)` returns `NULL` when `price_unit = 'hour'`, `schedule_type = 'flexible'`, and `session_minutes IS NULL`. Consumers must handle `monthly_tuition = null` safely rather than dividing by zero or substituting `0`.

## Proposed Additive Event Enrichment (T051 Gate)

Do **not** redefine existing keys (`tuition_amount`, `payment_open_by`) in place. Once X5 and Financial owners sign off, an additive migration (`T051`) may add:
- `"event_version": 2`
- `"request_reference": r.id` (explicit labeled reference)
- `"schedule_type": r.schedule_type`, `"session_minutes": r.session_minutes`
- Recipient context snapshots on `class_assigned` / `request_closed` (or an X5 outbox query joining `class_applications` by `request_id` and `updated_at` / status) while deduplicating via `email_notifications_dedup_unique (source_event_type, source_event_id, recipient_id, template_key)`.

## Evidence Required Before Marking T050/T051 Complete

1. Signed-off review from X5 (Notification) and Financial owners confirming `event_version: 2` fields and recipient resolution queries.
2. Separate provider/delivery verification from X5 demonstrating idempotent processing of `tuition_request_events` into `email_notifications` without exposing learner phone/full address prior to `contact_released_at`.
