# X5 — Transactional email handoff

**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền. This document describes the code in `src/backend/services/notifications.py` and `class_match_notifications.py`.

## Events

| Group | Template keys | Recipient |
| --- | --- | --- |
| Class and schedule | `candidate_selected`, `schedule_report_submitted`, `schedule_report_overdue`, `selection_expired_cancelled`, `class_assigned_reserve_closed` | Relevant learner or tutor |
| Payment and support | `payment_receipt`, `payout_completed`, `ticket_submitted`, `arbitration_decided` | Relevant account; payout goes to the tutor, not the Admin who recorded it |
| New matching class | `class_match_alert` | Verified, public tutors with confirmed email who match the published request |

`class_match_alert` checks approved subject and grade, teaching format, and district for in-person classes. Subject and area aliases are normalized; paused requests, requests pending specification review, and self-owned requests are excluded. It never uses a tutor's private home address. Match fanout only enqueues mail; the dispatch job sends it. The notification is keyed by `(source_event_type, source_event_id, recipient_id, template_key)`; publishing the same request again does not create another row for the same tutor.

## Configuration and operation

Copy the X5 names from `src/backend/.env.example` into a local, ignored `.env`. For Gmail SMTP use `EMAIL_PROVIDER=smtp`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASSWORD` (App Password), and `EMAIL_FROM` matching the sender account. Keep all secrets out of Git. `EMAIL_PROVIDER=disabled` records pending mail without sending. `FRONTEND_ORIGIN` supplies the first non-localhost web origin for email links, or the local origin while developing.

The internal `POST /api/internal/jobs/notifications-dispatch` endpoint requires `X-Cron-Secret`. It retries `pending` and `failed` rows up to five attempts; it does not send `sent` rows again. On staging, configure `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, SMTP settings, and a trusted scheduler before expecting mail delivery. Existing authentication OTP and password-reset mail are handled by Supabase Auth, outside X5.

SMTP and Supabase failures are logged without rolling back payment, class, or payout state. The existing unique key prevents duplicate outbox records, but there is no exactly-once guarantee if concurrent dispatchers send the same pending row or the process stops between SMTP success and storing `sent`. Do not run overlapping workers until a claim/lease mechanism is added.

## Verification

Run `python -m unittest discover -s src/backend/tests -t src/backend -v`. The tests mock Supabase and SMTP; no external email is sent. A real-mail staging check requires the project SMTP account and scheduler configured by DevOps. Record the delivery result without publishing email addresses or credentials in the PR.
