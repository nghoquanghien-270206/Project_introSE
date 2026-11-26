# Authentication Foundation | QH-03

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

## Supabase development setup

1. Apply the [profile migration](../supabase/migrations/20261116090000_create_account_profiles.sql) to the development database. Check for a pre-existing profile table or registration trigger before applying. The trigger provisions profiles when Auth creates identities, including before email confirmation. Signing in still requires a verified email.
2. Enable the Email provider and email confirmation in Supabase Auth. In the **Confirm signup** email template, include `{{ .Token }}` to send the verification code. The app will sign up with email and password, verify the signup code, and use password sign-in on later visits. Leave anonymous sign-ins disabled.
3. Enable the Google provider with the team's OAuth credentials. Allow the Supabase callback in Google Cloud and the chosen application callback and password-reset URLs in Supabase. Keep the reset-password email separate from signup verification and validate its destination against the chosen app origin.
4. Keep access tokens short-lived and enable refresh-token rotation. Supabase Auth issues and refreshes tokens. Next.js session storage and refresh wiring will be part of QH-04/QH-05. FastAPI accepts the access token only.
5. Copy `.env.example` to `.env` in this directory and set the development URL, project publishable key (or legacy anon key), and frontend origin. The public user-scoped endpoints require no privileged key.

Run from `src/backend`:

```powershell
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload
```

## Integration for Tutor Profile, Tuition Requests and Booking

Frontend modules use `GET /api/auth/me` with the Supabase access token in the `Authorization: Bearer <access_token>` header. It returns `id`, account details, eligibility flags and `active_role`. Treat 401 as a missing, invalid or unverified session, 409 as a missing profile and 503 as a provider outage. Keep tokens out of local logs. A frontend hook can wrap this endpoint after the shared session client is available.

In FastAPI, use the shared dependency in a protected endpoint:

```python
from auth import CurrentAccount

async def my_module(user: CurrentAccount):
    return {"account_id": user.id, "active_role": user.active_role}
```

Use `Authenticated` from the same module when an endpoint also needs the access token to make a user-scoped Supabase request. Never serialize that context or pass its access token in a response. Check ownership and relevant permissions independently on protected actions. `active_role` describes the selected workspace. `is_tutor` means an administrator has approved the tutor. `is_admin` authorizes admin-only actions. `is_parent` represents baseline Learner access for all accounts.

Reference `public.profiles(id)` for account ownership. Only the owner may read the private row and update granted personal fields or an eligible active mode. Public tutor discovery may read `public_tutor_identities`, which exposes only account IDs and display names for verified tutors. Tutor onboarding data remains in its own module. A trusted admin operation revoking tutor verification must set `is_tutor = false` and `active_role = 'learner'` together.

Before merging, verify the migration on a clean development database and test registration, Google sign-in, email delivery, private profile access with two accounts and tutor access before and after approval.

## Tuition Request & Tutor Search API — PA4 / PR32

Author: Ức Nguyễn Anh Võ. Updated 27/11/2026.

### Schema dependency and merge order

This backend targets the clean X1 schema in PR63 (reviewed source `f58b8e3`), not the PA3 database. Merge/deploy the final reviewed X1 migrations before enabling these endpoints. PR32 does not bundle or apply SQL migrations or seeds; obsolete copies of the PA3 Tuition migration/verification/seed have been removed from this backend branch to prevent duplicate table creation. PR22 remains the historical handoff. No shared Supabase database was changed by this update.

Auth changes on main are included. Pending PR59 Auth/CORS changes are not copied into this branch; when that PR merges, synchronize main normally.

### Endpoints

| Method | Path | Contract |
| --- | --- | --- |
| POST | `/api/tuition-requests` | Learner Mode; atomic `publish_tuition_request` RPC; returns the recorded owner result (HTTP 200 on first publication and replay). |
| GET | `/api/my/tuition-requests?publication_key=UUID` | Learner Mode; paged own requests, including closed records. Optional key checks an uncertain publication before retry. |
| GET | `/api/my/tuition-requests/{id}` | Learner owner details including the private full address. |
| GET | `/api/tuition-requests` | Guest Class Board: active, reviewed requests only; subject/grade/learning_mode filters, limit/offset. |
| GET | `/api/tuition-requests/{id}` | Same public projection as board; no private address or account ID. |
| POST | `/api/tuition-requests/{id}/close` | Learner owner; `{ "reason": "..." }`; calls logical closure RPC, not financial cancellation. |
| POST | `/api/tuition-requests/{id}/apply` | Approved Tutor in Tutor Mode; optional `proposed_rate`, `proposed_rate_unit`, `note`. DB supplies Pending. |
| GET | `/api/tuition-requests/{id}/applications` | Learner owner only; limit/offset queue, public applicant names and recorded statuses. |
| GET | `/api/my/applications` | Approved Tutor in Tutor Mode; limit/offset, scoped to own ID. |
| GET | `/api/my/applications/{id}/request` | Own application's public request/schedule, including after assignment/closure; never private address. |
| PATCH | `/api/class-applications/{id}/status` | Only `selected` (Learner owner via selection RPC) or `withdrawn` (Tutor owner via withdrawal RPC). No client Trial/Assigned transitions. |
| GET | `/api/tutors/search` | Real `public_tutors` view; q, subject, grade, district, university, min_price/max_price, sort=name/price_asc/price_desc, page, limit<=10. |
| GET | `/api/tutors/{account_id}` | Real approved public Tutor profile; hidden/missing profiles return 404. |

### Publication payload and retry

```json
{
  "publication_key": "55555555-5555-4555-8555-555555555555",
  "title": "English for working adults",
  "subject": "English",
  "additional_subjects": [],
  "grade": "other",
  "budget": "80000.00",
  "price_unit": "session",
  "learning_mode": "online",
  "schedule_type": "fixed",
  "sessions_per_week": 1,
  "slots": [{"day_of_week": "monday", "start_time": "18:00", "end_time": "19:30"}]
}
```

Keep a stable UUID per logical publication and retain it when the outcome is unknown. Query the owner list using the same key; retry with that key only. RPC replay returns the original recorded payload, never claims the new draft replaced it. No automatic write retries. A 503 can follow a committed write; preserve the key/input and reconcile. Application retries should check My Applications; duplicate inserts produce 409, never a second logical application.

In-person requests require separate `public_street`, `district` and `full_address`; optional `public_area` is public. Student context, tutor requirements and learning notes are explicitly public. The backend rejects copying the full private address, recognizable emails or phone numbers into those fields, but this is not a complete personal-data classifier; UI public-field prompts, preview and moderation remain necessary.

Tuition is positive with explicit `hour`/`session`, with no 100k floor. Levels are grade_1 through grade_12, university, other. Fixed lessons use independent HH:mm ranges (unequal durations allowed); flexible windows require sessions_per_week and session_minutes with sufficient capacity. One day is valid; overlapping, invalid or second-precision ranges are rejected. All monthly estimates use four weeks and exact Decimal arithmetic.

### Security, errors and integration boundaries

User JWT + publishable/anon key only; no service key. Public queries use an explicit projection and response model; no private address, publication key, legacy payload or private profile reads. Owned responses are private/no-store. RLS and the transactional RPCs remain authoritative for ownership, concurrent selection, closure and eligibility. Provider outages return 503 instead of an empty successful result. Safe 401/403/409/422 messages never return raw database errors.

Selection creates the SQL outbox event, not an email or payment. Notification delivery, verified payment/assignment, contact release and reopening belong to their owning workflows. No bypass endpoint was added for the outstanding engagement-integrity review on PR63.

X1 currently has no public gender, verified rating/review source, or durable draft table. Search explicitly rejects gender/rating-sort requests (422); rating/review_count return null, and name order is the temporary default. No fabricated reviews, academic records, rates or ratings are returned. Those search capabilities need an agreed shared data source before completion. Atomic editing of a published request's parent/private address/ranges likewise needs an X1 update RPC; this branch exposes publication/read/close, not an unsafe multi-call editing endpoint. Durable draft synchronization and frontend preview/retry UI remain separate PA4 work.

### Verification

Run from `src/backend`: `python -m unittest discover -s tests -v`.

The suite exercises validation, monetary estimates, public/private projection, publication RPC/replay, key lookup, roles, owner reads/queue, selection/withdrawal RPCs, rejected financial transitions, real-view search filters/pagination, and provider outage/unknown write outcomes. Supabase HTTP is mocked in API tests; Auth tests separately validate the shared authentication dependency. These are not live Supabase/PostgREST, migration, concurrent-transaction or browser E2E results. Final integration must run against the merged X1 schema and frontend PR27 after its payloads are updated.
