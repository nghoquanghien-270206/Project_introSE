# Tuition Request Database — PA4 Spec Alignment

**Author / Editor:** Ức Nguyễn Anh Võ. **Review owner:** Nguyễn Trần Trọng Nhân (review requested; no new sign-off implied). Updated 25/11/2026.

This supersedes the old PA3 verification claims. It documents a PA4 database implementation, not a claim that the complete feature/backend/UI is finished or deployed.

## Sources and migration order

Compared with `origin/main` commit `84855c0` on 24/11/2026:

- [Feature specification](../../../docs/analysis-and-design/tuition_request_search_specifications.md), sections 1–2: four owned areas, positive tuition, exact levels, public/private field contract, fixed/flexible schedule and selection/reserve behavior.
- [Vision](../../../docs/requirements/vision_document.md), sections 5.1.3–5.1.5: four-week tuition basis; selection versus verified payment assignment; external trial/fee workflow.
- [Use-case model](../../../docs/analysis-and-design/use_case_model.md): UC-14/15/16 own request/application interactions; UC-11 views recorded data, UC-17/18 own trial/payment results.

Run migrations in timestamp order:

1. `20261116090000_create_account_profiles.sql` (existing prerequisite).
2. `20261118090000_create_tuition_requests.sql` (unchanged historical PA3 migration).
3. `20261124100000_align_tuition_request_spec.sql` (new forward migration, authoritative resulting schema).

The original migration is deliberately retained even though its intermediate schema has obsolete rules. Do not deploy only that file. Updating an applied SQL file does not update an existing database. This PR does **not** apply anything to the shared Supabase environment.

Per [Hiển's review on 25/11/2026](https://github.com/nghoquanghien-270206/Project_introSE/pull/22#pullrequestreview-6059555169), keep PR22 **unmerged pending X1 consolidation**. The order above describes this branch's isolated replay only. See the [Tuition–Insurance integration contract](TUITION_INSURANCE_INTEGRATION.md) for Võ's agreement to the proposed engagement `ON DELETE RESTRICT` references, future authorized contact release, and integration tests that remain owned by X1/X2. Current main also contains an Auth/Storage follow-up migration; X1 must reconcile the actual migration history rather than deploy this branch's list unchanged.

## Resulting data contract

| Area | Final contract |
| --- | --- |
| Request ownership | `tuition_requests.user_id` references the Learner profile. New requests are Available; client cannot supply lifecycle status, timestamps or ownership updates. |
| Subjects and level | `subject` is main subject, `additional_subjects` contains optional others. `grade_1`…`grade_12`, `university`, `other` are database level codes; API/UI map them to the approved labels. |
| Tuition | `budget > 0`, explicit `price_unit = hour / session`; no fixed 100,000 VND minimum. Application proposal uses `proposed_rate > 0` plus `proposed_rate_unit`. The old `proposed_hourly_rate` column is renamed. |
| Public location | `public_street`, `district`, `public_area`, plus `learning_mode`. Online does not need a physical address. No full-address field remains in the publicly readable request row. |
| Private location | `tuition_request_private_details.full_address`, readable only by owner or trusted service. Tutors/Guest/other Learners cannot read it directly. Contact release must use the owning verified-payment workflow, not a public join. |
| Public learning context | `student_information`, `tutor_requirements`, `student_notes` (learning goals/notes), all separate. They are intentionally public: backend validation and UI preview must prevent personal contact/house numbers being copied into public fields. Structural separation alone does not classify arbitrary user prose. |
| Desired schedule | `schedule_type = fixed / flexible`. Request-owned ranges store weekday and independent 24-hour times; no mandatory morning/afternoon/evening shifts or Tutor-owned editable availability. |
| Frequency | Fixed: sessions/week equals recorded ranges; per-day durations may differ. Flexible: sessions/week and `session_minutes` are independent of the possible windows. Total usable windows must fit the requested lessons. |
| Validation | At least one range, end after start, minute precision, no overlapping ranges on the same weekday. Deferred checks cover parent, slot and private-address changes and read final transaction state. |
| Publication retry | `publication_key`, unique per owner. Reuse the same key when retrying an uncertain publication; look up/open the existing result before sending another logical request. |

For in-person requests, a nonempty public street/district and separate private full address are required before publishing. Cancellation requires a nonempty reason. Closing recruitment cannot act as cancellation/refund of an already selected/trial/assigned class.

`tuition_monthly_estimate(request_id)` is a read-only, RLS-respecting estimate, rounded to two decimal places:

- Per session: `budget × sessions_per_week × 4`.
- Hourly fixed: `budget × sum(range durations in hours) × 4`.
- Hourly flexible: `budget × sessions_per_week × session_minutes / 60 × 4`.

Examples tested: 200k/hour with two 2-hour lessons → **3.2m/month**; 200k/session with two lessons → **1.6m/month**; unequal 1h + 2.5h at 200k/hour → **2.8m/month**. Three 3-hour flexible windows with only two intended 90-minute lessons at 150k/hour → **1.8m/month**, not the price of all nine available hours.

## Permissions and business boundaries

| Caller | Permitted operation |
| --- | --- |
| Guest | Read public active requests and their desired ranges; no private address, applications or outbox access. |
| Learner owner | Publish atomically, edit own uncommitted-to-candidate request fields/ranges, inspect own private address and candidate queue, select one pending candidate, close unselected recruitment with reason. |
| Approved Tutor in Tutor Mode | Apply to an Available request owned by somebody else, edit own pending note/proposal, withdraw an eligible pending application. Read own application history and its request's public fields even after recruitment closes. |
| Unapproved applicant | Cannot apply or use Tutor mutation policies. |
| Trusted service | After UC-17/18 validates the actual event, record trial/assignment or reopen recruitment. Read private details for authorized contact release and consume outbox events. The service key must never be given to the browser. |

Column grants protect immutable IDs, lifecycle status, timestamps and selection fields; RLS controls ownership/mode. A trigger also rejects retargeting `id`, `request_id`, `tutor_id` or `applied_at`. No self-equality expression pretends to compare OLD and NEW. Definer functions pin `search_path`, explicitly check ownership/mode where callable by users, and have PUBLIC execution revoked.

### Transactional RPCs

| RPC | Contract |
| --- | --- |
| `publish_tuition_request(key, details, slots, private_address)` | Authenticated Learner only. Inserts parent, private details and ranges in one transaction. Ignores client status/owner claims; `auth.uid()` owns the row. Reusing the same key returns its existing request ID without changing its content. API must return that recorded result rather than claim the new payload was saved. |
| `select_tuition_candidate(application_id)` | Learner owner only; locks request, re-reads application, checks approval/eligibility, records `selected` and `selected_at`, creates selection event. Repeating the same successful selection emits no duplicate event. |
| `withdraw_tuition_application(application_id)` | Approved Tutor in Tutor Mode, own pending application only. Repeating a withdrawal is a no-op. |
| `close_tuition_request(request_id, reason)` | Learner owner only, unselected Available recruitment. Records reason/time, closes pending applications and creates closure event. No physical client DELETE. |
| `reopen_tuition_recruitment(request_id)` | Service-only after owning workflow confirms cancellation. Retires active selected/trial candidate, returns request to Available, preserves pending reserves, records reopening event. Assigned/cancelled recruitment cannot use this shortcut. |

One partial unique index covers `selected`, `trial_scheduled` and `assigned` together: a request cannot have different candidates simultaneously in these active states. Pending reserves remain pending during selection/trial. A trusted assignment result updates request status and closes remaining pending candidates. Terminal applications cannot return to Pending through user operations.

`trial_scheduled` is retained as the historical stored name for an externally recorded trial state; it is **not** an in-app booking action or proof that a deposit was paid. The financial workflow owns payment evidence, QR expiry, eligibility, contact release, trial timestamps, fees/refunds and schedule reporting. This migration does not implement those tables or infer payment from Learner selection. Direct `service_role` writes are trusted integration operations, not a payment-validation API.

`tuition_request_events` is a durable service-only outbox: `candidate_selected`, `application_withdrawn`, `request_closed`, `recruitment_reopened`, `class_assigned`. A backend worker must resolve intended recipients, create payment-request/assignment email content and deliver idempotently using event ID. Set `delivered_at` only after real delivery. No email is sent by this SQL/test suite.

Selection payload captures the Tutor ID, server selection time, 24-hour payment-opening deadline and tuition basis/monthly estimate at that moment. It does not calculate an eligible fee plan or verify a transfer. The owning worker must reject obsolete selection events after cancellation/reopening rather than send an outdated payment request.

## Upgrading a database containing old PA3 data

- Existing request `location` is copied into private `full_address`; original request data is preserved in private `legacy_payload`. It is never copied into a public street field.
- Existing requests receive `needs_spec_review = true`: Guest cannot see them and they cannot be newly selected until trusted data review. New requests default false. Learners cannot clear this flag or write the audit payload.
- Legacy `Lớp N` labels map to exact grade codes; other legacy labels map to Other provisionally. Use `legacy_payload` to review ambiguous University/adult labels and original pricing/schedule meaning.
- Tutor-owned slots move into `legacy_tutor_availability_slots`, with access revoked from Guest/users. This is an archive, not a calendar API. Nothing is silently discarded.
- A reviewer must classify fixed/flexible meaning, confirm public/private address and tuition unit/duration, repair overlaps/frequency if needed, then clear `needs_spec_review` in a trusted transaction. Clearing it invokes full schedule/private-address validation. Do not use a blind mass UPDATE to republish rows.
- Historical `selected_at` is not invented from `applied_at`. Recover it from verified workflow/audit evidence before any deadline calculation. New selections use server time.
- If historical data contains a trial candidate and another Assigned candidate for the same request, the combined unique index rejects the upgrade. Reconcile that conflict using a reviewed data plan; do not delete records to make the migration pass.
- Renamed/dropped fields (`location`, `shift`, `tutor_id` on slots, `proposed_hourly_rate`) require coordinated updates to old backend/UI PRs. Those PRs must not be merged unchanged against this final schema.

Use a snapshot-backed local/dev clone and a migration transaction first. Database application, data reconciliation, notification worker and API integration are separate deployment work; none has been run on the team's live database by this change.

## Executed verification

`src/supabase/tests/tuition-spec.test.cjs` replays migrations into disposable **PGlite 0.3.14** (PostgreSQL in WASM). It supplies only an `auth.users`/`auth.uid()` harness; it does not mock RLS results. It runs real SQL under anon/authenticated/service roles, checks commit-time validation, and replays seed twice.

Executed result on 24/11/2026: **50/50 assertions passed**, including fresh replay, legacy-data upgrade, publication retry, private-address isolation, event snapshots and applicant schedule access after assignment. `node --check` and `git diff --check` also passed.

The 25/11/2026 review adds regression coverage for denied client hard deletion, retained rows after recruitment closure, and private-address isolation after assignment. Future engagement foreign keys and contact-release authorization remain unimplemented here and require the X1/X2 integration tests listed in the contract above.

Executed on 25/11/2026: **55/55 assertions passed** with PGlite 0.3.14, including those additional access/lifecycle checks. This replays PR22's own migration history only; it does not run the current main Auth/Storage follow-up or future Insurance migrations. `node --check` and `git diff --check` also passed.

PowerShell example, from repo root (install test dependency into a scratch directory, not the production frontend):

```powershell
npm install --prefix .review-tools/pr22 --no-audit --no-fund --package-lock=false @electric-sql/pglite@0.3.14
$env:PGLITE_MODULE = (Resolve-Path '.review-tools/pr22/node_modules/@electric-sql/pglite').Path
node src/supabase/tests/tuition-spec.test.cjs
```

Coverage: one-day/sub-100k publication, duplicate publication key, four-week estimates for both units and unequal/flexible ranges, private/public reads, identity/status spoofing, unapproved application denial, immutable application IDs, editable pending proposals, selection/retry/reserve limits, withdrawal, slot-only invalidation, closure, trusted trial/reopening/assignment, seed replay and forward data upgrade/archive.

**Limits:** PGlite does not reproduce Supabase REST/Auth/Storage configuration or true multi-connection concurrency. PA4 integration must still test competing selections and apply-versus-close from separate PostgreSQL connections, transaction retries/deadlocks, service payment verification, outbox delivery/retries, authenticated API/UI behavior, and a copy of the actual dev migration history. No production readiness or live Supabase test is claimed.
