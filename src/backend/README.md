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

## Tuition Request & Tutor Search API — PA4 / combined PR27

Author: Ức Nguyễn Anh Võ. Updated 28/11/2026.

PR32's complete backend history through `1a6f97c` is consolidated into PR27 alongside its frontend. PR27 is the single review/update location; PR32 is retained as superseded review history. The backend approval covered `b8241dd`; the frontend approval on `cf4b45e` explicitly checked the later two integration additions at `1a6f97c`: profile-ID lookup and request summaries in My Applications.

### Schema dependency and merge order

This backend targets the final X1 schema merged through PR63 on main (`cd6a577`), including D6/D7/D8. The branch includes that main baseline and PR59 Auth/CORS hardening. Apply the official six-file migration chain to the target database before enabling these endpoints. No shared Supabase database was changed by this update. PR22 remains the historical handoff; obsolete PA3 Tuition SQL/seed copies are removed.

Tutor discovery owned by PR32 uses `/api/tutor-search` and `/api/tutor-search/{account_id}`. PR68 retains `/api/tutors` and `/api/tutors/{profile_id}`. These namespaces cannot shadow each other regardless of router registration order. `TutorCard.id` is the account ID; `profile_id` is the approved Tutor profile ID. Frontend PR27 must use the new Search namespace; do not interchange these IDs.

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
| GET | `/api/tuition-requests/{id}/applications` | Learner owner only; limit/offset queue, public name/avatar/qualifications/hourly rate/profile ID and recorded statuses. Missing or hidden public profiles yield null fields. |
| GET | `/api/my/applications` | Approved Tutor in Tutor Mode; limit/offset, scoped to own ID. |
| GET | `/api/my/applications/{id}/request` | Own application's public request/schedule, including after assignment/closure; never private address. |
| PATCH | `/api/class-applications/{id}/status` | Only `selected` (Learner owner via selection RPC) or `withdrawn` (Tutor owner via withdrawal RPC). No client Trial/Assigned transitions. |
| GET | `/api/tutor-search` | Real `public_tutors` view; q, subject, grade, district, university, min_price/max_price, sort=name/price_asc/price_desc, page, limit<=10. Text filters are trimmed; university matching is case-insensitive. |
| GET | `/api/tutor-search/{account_id}` | Real approved public Tutor profile; hidden/missing profiles return 404. Includes applicant group, academic details (text), approved experience fields and verification timestamp. |

### Publication payload and retry

Frontend review follow-up (28/11): `/tutors/{id}` frontend URLs use `profile_id`, matching PR68. `GET /api/tutor-search/profiles/{profile_id}` resolves that public ID through `public_tutors`; the existing account lookup remains separate. My Applications embeds only request title/subject/grade under the same user JWT and RLS, exposing `request_title`, `request_subject`, and `request_grade` without per-row queries or private addresses.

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

Online publication clears all four location fields before persistence. Application notes use the same contact detector; bare eight-digit monetary amounts are allowed. Additional subjects are limited to 20 distinct entries (2–100 characters each), excluding the primary subject; public location fields are limited to 1,000 characters each. The board matches both primary and additional subjects and returns `created_at`.

Tuition is positive with explicit `hour`/`session`, with no 100k floor. Levels are grade_1 through grade_12, university, other. Fixed lessons use independent HH:mm ranges (unequal durations allowed); flexible windows require sessions_per_week and session_minutes with sufficient capacity. One day is valid; overlapping, invalid or second-precision ranges are rejected. All monthly estimates use four weeks and exact Decimal arithmetic.

For fixed schedules, `session_minutes` is normalized to null; individual slot durations are authoritative. For legacy flexible hourly rows missing duration, `monthly_estimate` is null (unknown), rather than a fabricated zero or a server error. Owner request lists fetch private addresses in one batch after the owner-scoped request query (at most two data calls for a page).

### Security, errors and integration boundaries

User JWT + publishable/anon key only; no service key. Public queries use an explicit projection and response model; no private address, publication key, legacy payload or private profile reads. Owned responses are private/no-store. RLS and the transactional RPCs remain authoritative for ownership, concurrent selection, closure and eligibility. Provider outages return 503 instead of an empty successful result. Known X1 P0001 messages are classified as 403 (permission), 404 (missing application), 422 (invalid input/schedule), or 409 (lifecycle conflict), with safe generic response text. Unknown P0001 errors also return a generic 409; no raw database messages are exposed.

Selection creates the SQL outbox event, not an email or payment. Notification delivery, verified payment/assignment, contact release and reopening belong to their owning workflows. The final merged X1 engagement integrity constraints remain authoritative.

X1 currently has no public gender, verified rating/review source, or durable draft table. Search explicitly rejects gender/rating-sort requests (422); rating/review_count return null, and name order is the temporary default. No fabricated reviews, academic records, rates or ratings are returned. Those search capabilities need an agreed shared data source before completion. Atomic editing of a published request's parent/private address/ranges likewise needs an X1 update RPC; this branch exposes publication/read/close, not an unsafe multi-call editing endpoint. Durable draft synchronization and frontend preview/retry UI remain separate PA4 work.

### Verification

Run from `src/backend`: `python -m unittest discover -s tests -v`.

28/11/2026 review follow-up: 48/48 backend tests passed. Regression cases cover safe RPC error classification, a 50-row owner page with two data queries, note contact validation, stale online addresses, subject/location bounds, fixed-slot duration normalization, missing legacy estimates, queue public metadata, secondary-subject board filters, normalized search and Search/Profile route registration in both orders. The route-order test uses a minimal router representing PR68's public profile path; it is not a full PR68 integration test.

The suite exercises validation, monetary estimates, public/private projection, publication RPC/replay, key lookup, roles, owner reads/queue, selection/withdrawal RPCs, rejected financial transitions, real-view search filters/pagination, and provider outage/unknown write outcomes. Supabase HTTP is mocked in API tests; Auth tests separately validate the shared authentication dependency. These are not live Supabase/PostgREST, migration, concurrent-transaction or browser E2E results. Final integration must run against the merged X1 schema and frontend PR27 after its payloads are updated.
