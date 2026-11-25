# Tuition Request ↔ Insurance — X1 Integration Contract

**Author / Editor:** Ức Nguyễn Anh Võ. Updated 25/11/2026.

The complete four-part schema handoff (tables/columns, foreign keys, status codes and Storage/X4/X5 needs) is in [TUITION_X1_HANDOFF.md](TUITION_X1_HANDOFF.md).

This records Võ's agreement with [Hiển's PR22 review](https://github.com/nghoquanghien-270206/Project_introSE/pull/22#pullrequestreview-6059555169) and the [Insurance proposal in PR58](https://github.com/nghoquanghien-270206/Project_introSE/blob/63723e3320a0e4850c7ab354eabfc45c5c59bd9e/docs/analysis-and-design/pa4-insurance-schema-proposal.md). It is an integration contract, not an Insurance migration or a claim of deployment. Keep PR22 unmerged until Hiển consolidates the shared X1 migration after Auth with Tutor and Insurance dependencies.

## 1. References and preservation of financial history

Agreed source keys for the proposed `public.class_engagements` table:

| Engagement field | Source | Delete behavior to implement in X1 |
| --- | --- | --- |
| `tuition_request_id` | `public.tuition_requests.id` | `ON DELETE RESTRICT` |
| `selected_application_id` | `public.class_applications.id` | `ON DELETE RESTRICT` |
| `learner_id` | `public.tuition_requests.user_id` → `public.profiles.id` | Preserve referenced financial history; no cascading deletion of engagements. |
| `tutor_id` | `public.class_applications.tutor_id` → `public.profiles.id` | Preserve referenced financial history; no cascading deletion of engagements. |

X1 must verify that the selected application belongs to the same request and derive the Learner/Tutor IDs from these source rows. Two independent request/application foreign keys alone do not guarantee that relationship. The financial workflow must preserve its engagement, payment and audit records when recruitment closes or an account is deactivated.

PR22 already denies client DELETE on requests and applications. Its original parent-to-child cascades do **not** implement the future engagement restrictions: X1 must add the foreign keys above and verify that direct deletion and indirect deletion through `profiles`/`auth.users` fail while a referenced engagement remains. Do not change these future references to `CASCADE`, delete the engagement to bypass them, or silently discard financial history.

`close_tuition_request(request_id, reason)` is a logical closure of **unselected Available recruitment**; it retains request/application rows. It intentionally rejects selected, trial and assigned classes. Closing/cancelling a class with financial activity must go through the owning Insurance workflow and retain those rows; this agreement does not turn the recruitment RPC into a payment cancellation/refund endpoint.

## 2. Private address after verified contact release

Agreed location source: `public.tuition_request_private_details.full_address`, joined by `request_id = class_engagements.tuition_request_id`.

- Current PR22 behavior stays owner/service-only. Being Selected, `trial_scheduled` or Assigned does not by itself authorize a Tutor to read the address. PR22 has no payment verification or contact-release endpoint.
- X1/X2 will add the narrowly scoped RLS policy or RPC. It must require an authenticated caller whose `auth.uid()` equals the engagement's `tutor_id`, the matching request/application relationship, and `contact_released_at IS NOT NULL`. A pending reserve, unrelated Tutor or Guest must not gain access.
- Only the trusted financial workflow may write `contact_released_at`, after verifying the applicable prepaid fee or postpaid deposit. The browser cannot set that timestamp or substitute a different Tutor/request ID.
- Return only the authorized address fields. A Tutor must never receive `legacy_payload`, which may contain unclassified historical private data; do not expose `SELECT *` on the private-details table or a public join to implement this feature.
- The service role already bypasses RLS: any service-backed endpoint must enforce these caller checks itself before returning data. Keep the service key off the client.

## 3. Shared data and migration handoff

- `class_applications.selected_at` is the server selection timestamp. Selection remains distinct from verified assignment. Do not infer payment or `official_start_date` from selection; Insurance owns the official start date and payment evidence.
- `availability_slots` contains request-owned desired learning ranges only, for fixed or flexible schedules. Nhân owns the separate Tutor availability/calendar table; do not restore Tutor-owned slots here.
- Reuse `tuition_request_events` IDs as the source for notification deduplication. Financial amounts/policy and schedule terms need their own verified snapshot in the Insurance workflow.
- PR22's documented migration order is a standalone branch replay, not the final X1 deployment order. X1 must account for the Auth migration already on main (`20261123180000_fix_account_profiles_and_storage.sql`), the team's actual applied history and the new cross-module dependencies before running on Supabase dev. Do not rewrite applied migrations or run the isolated test harness against the shared database.

## 4. Verification boundary

PR22's SQL regression suite checks its existing boundaries: clients cannot hard-delete requests/applications, closing recruitment keeps its rows, and a Tutor still cannot directly read the private address after assignment. These checks do not exercise future `class_engagements` foreign keys or the future contact-release policy/RPC.

When X1/X2 implements those objects, integration tests must cover:

1. Referenced request/application deletion is rejected, including account-deletion cascades; logical workflow closure retains engagement, ledger and audit rows.
2. The exact engagement Tutor can read only the intended address after trusted contact release; the same Tutor before release, reserves, unrelated users and Guest cannot.
3. Forged caller/request/Tutor IDs, mismatched request/application pairs and client writes to release timestamps are rejected; `legacy_payload` stays private after release.
4. A clean replay after the actual Auth history and the reviewed dev upgrade both succeed. Financial cancellation and address-release behavior are verified against the implemented X1/X2 schema, not a mock engagement table.
