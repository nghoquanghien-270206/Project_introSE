# Architecture and Implementation Plan: Bookings and 30-Day Insurance

**Feature:** `004-bookings-insurance` | **Module:** Functional Group 3 (Thúy Hiền)

## Architecture

The Next.js 15 interface uses the existing Auth context and `PrivateArea` guard. Each request obtains a Supabase session access token and calls FastAPI with `Authorization: Bearer`. FastAPI validates the token through `Authenticated` and forwards the same User-JWT to Supabase PostgREST. No user-facing endpoint uses a service-role key. Supabase RLS and FastAPI ownership checks both limit reads and writes.

## Routes

| UI | API | Purpose |
| --- | --- | --- |
| `/bookings` | `GET /api/engagements` | Show the current Learner or Tutor's classes. |
| `/bookings/[engagementId]/schedule-report` | `GET /api/engagements/{engagement_id}/schedule-context`, `POST /api/schedule-reports` | Report a flexible weekly schedule and/or first trial time. |
| `/transactions` | `GET /api/engagements`, `POST /api/insurance/claims` | Show Tutor fees and submit a 30-day insurance claim. |
| `/admin?view=transactions` | `GET /api/admin/transactions` | Show payment and deposit refund records. |
| `/admin?view=disputes` | `GET /api/admin/disputes` | Show tickets, claims, decisions, and payouts. |

Other protected endpoints are `POST /api/insurance/estimate`, `GET /api/insurance/claims/{engagement_id}`, `GET /api/schedule-reports/{engagement_id}`, and `GET /api/engagements/{engagement_id}/released-contact`.

## Persistence and security

The X1 migrations define the shared engagement, schedule, payment, ticket, claim, and payout tables. X2 defines the final RLS role matrix. The follow-up `submit_insurance_claim` migration adds a User-JWT callable, atomic `SECURITY DEFINER` function. It locks the engagement, verifies Tutor Mode and reconciled fee, computes the refund from database snapshots, and inserts the ticket and claim in one transaction. The frontend cannot submit authoritative fee or commission values.

Admin decision and payout APIs use Admin User-JWT policies. Completing a payout records a manual transfer and its private-bucket proof; it does not initiate a bank transfer. The payment-session and webhook reconciliation workflow is shared with the Tuition module and requires separate end-to-end verification.

The `decide_support_ticket` RPC writes an Admin decision and updates the ticket and associated claim in one database transaction. The deposit arbitration payout path derives its amount from a matched deposit ledger, and it rejects an engagement already covered by an active `deposit_refunds` record. For a cancellation before the first official lesson, a zero-session claim uses the selection date as a provisional coverage anchor, subject to Admin review.
