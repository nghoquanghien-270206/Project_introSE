# PA4 Tuition Request & Tutor Search Frontend — PR27

Author / Editor: Ức Nguyễn Anh Võ. Updated 27/11/2026.

## Contract and ownership

Targets backend PR32 (`64052d6`) and the final reviewed X1 schema (PR63). Backend and X1 must be available for real persistence. This branch changes frontend only and does not apply SQL, merge PR32/PR63, deliver email, verify payment or create trial bookings.

Shared Header, AuthProvider, Dialog and SignInRequired are reused. Main navigation now leads to /tutors, /requests (Learner requests), /classes (public board), /applications (Tutor history). The landing's legacy action return paths hand off to these screens instead of completing local mock request/booking/application flows. Landing sample display content remains owned by the Landing module.

## Implemented screen/API map

- /tutors: GET /api/tutors/search; keyword/name, subject, 14 level codes, district, school, hourly price bounds, name/price order and ten results/page. Filters and page are URL parameters; public Tutor details preserve return context. No fabricated ratings/reviews or unsupported gender/rating sort controls.
- /tutors/{account_id}: GET /api/tutors/{id}; approved public curriculum only, no phone/email or credentials. Link to request creation, not a trial booking wizard.
- /requests: GET /api/my/tuition-requests, Learner Mode only; paged list and creation entry.
- /requests/new (and /requests/create alias): explicit review/confirm, POST /api/tuition-requests. Positive hour/session price, exact levels, additional subjects, separate public location/private full address, custom fixed or flexible windows and four-week estimate.
- /requests/{id}: GET owner details including private address; GET paged applications queue; select Pending with PATCH /api/class-applications/{id}/status {status:selected}; close recruitment with POST /api/tuition-requests/{id}/close. Confirmation dialogs explain selection is not assignment and closure is not financial cancellation.
- /classes and /classes/{id}: GET public board/detail, same field presentation; authenticated approved Tutor in Tutor Mode may POST .../{id}/apply after confirmation. Guest receives shared SignInRequired with preserved destination.
- /applications: GET /api/my/applications; raw backend statuses get explicit Vietnamese labels; only Pending offers confirmed withdrawal via PATCH status:withdrawn.
- /applications/{application_id}: GET /api/my/applications/{id}/request; retains access to the request's public fields after class assignment/closure without exposing private address.

## Retry, privacy and session boundaries

Protected calls require a real configured Supabase session, matching account ID and bearer token. Demo cookies never authorize backend writes. Read requests abort/ignore late replies after navigation. Role/account changes remount private content. No mock success fallback is used when backend fails.

One publication_key UUID is retained per logical draft. Tab-local sessionStorage is account-scoped, not a backend draft-sync service; shared sign-out clears tb_ keys. On unknown publication result, freeze edits/submission, retain key/content across reload and offer owner lookup by publication_key. Found records open the authoritative saved result; absent records permit explicit retry with the same key. No automatic POST retries. Confirmed apply/close/select/withdraw errors refresh recorded state and direct users to inspect it before another action.

Public fields are labeled and previewed, with basic email/phone/copied-address validation mirrored from backend. This is not a comprehensive personal-data classifier. Private full address is shown only in Learner owner view/review; never Tutor board/history. Browser storage is local/tab-scoped and must not be described as durable cross-device persistence.

## Dependencies / remaining integration

Payment, schedule reporting and contact release stay with their owners. There are no local trial/payment-success claims. Full schedule-report/payment entries await their owning routes; this frontend does not send users to nonexistent booking/payment pages. Gender/rating/review data, backend durable draft sync and atomic editing of published requests remain dependent on shared contracts recorded in PR32 README.

## Validation

Run `node --test scripts/test-tuition.test.mjs` (Node with native TypeScript support, matching the existing account-mutation test runner) and `npm run build`. Unit checks exercise payload validation, levels, windows, four-week estimates, stable key transport, bearer/public request boundaries and no automatic write retry. Browser smoke checks use HTTP fixtures and do not prove live Supabase persistence. Real end-to-end verification needs merged X1 + running backend PR32 and real Learner/Tutor accounts.
