# Public Discovery Source Agreement — Review Pending
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân and UC-23 owner (pending) | **Editor:** Ức Nguyễn Anh Võ

Prepared 2026-11-29. This is a review proposal, not evidence of owner approval. T011/T012/T019 remain open. No shared migration, new review table or private-field fallback has been introduced.

| Source / owner | Existing contract | Proposed addition / decision needed |
| --- | --- | --- |
| Approved Tutor profile / Nhân | `public_tutors` exposes a separate profile UUID and account UUID, approved teaching/academic fields, nullable hourly rate and current public visibility. | Publish an explicitly approved nullable gender field through the Tutor approval process: `male`, `female`, `other`, `prefer_not_to_say`, or null. Confirm consent/publicness, update/reapproval behavior and view/index ownership. Never derive it from a private account/application field. |
| Verified reviews / UC-23 owner | No approved public review relation or adapter exists in this feature baseline; rating/review_count are null. | Supply eligible published review source keyed by profile UUID, moderation/visibility rules, stable ordering, public reviewer label/score/text/date and aggregate rating/count. Private contacts, class/payment details and credential images must be excluded. |
| Discovery / Anh Võ | `/api/tutor-search` and `/api/tutor-search/profiles/{profile_id}` consume the current public view; the account-lookup compatibility route remains separate. | Implement real rating-default order and review paging only after the owning source is supplied. Hidden profiles must remain unavailable through both the profile and review paths. |

The independent monthly-budget addition uses only existing `hourly_rate_vnd`, with exact Decimal boundaries divided by eight and PostgREST filters applied before count/page. It requires no new shared source/schema. This does not resolve the gender or reputation dependency. Current UI explains unavailable review features; it neither invents ratings nor labels an unknown review history as zero reviews.

Acceptance for the agreed source must cover public-only projection, hidden/unverified/suspended profiles, nullable/missing data, actual PostgREST/RLS reads, verified-review eligibility, stable profile UUID ties and aggregate/list consistency. Fixture examples and HTTP mocks are insufficient for this acceptance. No teammate messages or approvals are asserted by this document.
