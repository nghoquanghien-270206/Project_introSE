# US3: Three-Step Form and Draft Validation Increment
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

Recorded2026-11-28, baseline4993cd2 plus uncommitted changes. This increment implements local three-step presentation and backend draft input validation. It does not implement durable draft storage/routes, CAS or database transactions.

## Implemented behavior

- Form stages are learning details/public-private location, official fixed/flexible schedule, and review with a single explicit publish action. Stage1 checks its own fields without demanding a future schedule; stage2/review use the complete existing request validator. Hidden-stage controls are disabled. Error summaries link to the appropriate stage/field; back navigation preserves controlled values.
- Existing account-scoped sessionStorage now preserves stage as well as values. On reload, a saved stage2 is restored only if its details are valid. Copy explicitly says this is tab-only recovery; it never says saved to the server or available from another browser.
- Browser unload warns about entered content. In-app link navigation opens a discard confirmation; cancel keeps the form. During an uncertain publication result, in-app navigation is withheld with a recovery explanation. Existing guarded real-auth publication route and key reconciliation remain; no fixture implicitly submits a request.
- Review labels full address private and public text public; online transition clears the physical location. Fixed ranges show each duration; flexible review distinguishes intended lessons/duration from all possible windows. Trial appointment fields remain absent.
- `backend/schemas/drafts.py` defines private partial payload/save/discard/publish inputs. It reuses existing field constraints, forbids unknown/owner/publication/status/trial fields in payload, validates supplied schedule/privacy/subject values, normalizes online addresses and caps save envelopes at64KiB. Revision is a strict nonnegative bigint-range integer; step is strict1..3, schema version integer1. Omitted/null unfinished fields are not evidence of publication readiness; converting to publication invokes the full canonical schema.

## Verification

The new browser test first failed because the old form lacked the stage1 next action. Backend draft tests first failed because draft schemas did not exist. Seven new backend tests then passed, bringing the backend suite to64. All24 client tests and the production build/type check passed. Existing11 browser fixture regressions passed after adapting the expected stage transitions.

`npm run test:tuition:draft-browser` passed against a fresh sequential production build on127.0.0.1:3109. It exercises required-field gating, error link, back preservation, tab reload/stage recovery, missing duration, four viewport overflow checks, private review, cancel discard, header-link exit confirmation, online address clearing and zero implicit API writes. It uses simulated Auth/HTTP; no live database transaction or actual session is claimed.

Screenshots under ignored `frontend/test-results/tuition-three-step/`: step-1-mobile.png, step-2-390.png, step-2-768.png, step-2-1024.png, step-2-1440.png, step-3-review.png. Capture scroll is normalized to the top so the sticky Header does not appear in the middle of a full-page image. The form/official schedule mobile captures and final desktop review were visually inspected during development. All private values are visibly synthetic fixture labels.

## Remaining integration gates

T033 is complete for input schema validation. T029 remains open for API/RLS/CAS/transaction tests; T030 remains open for actual server-save/conflict/unknown-save fixture states; T036's three-step UI is implemented but remains open until durable draft integration is wired. T031 owner contract review, T032 shared migration, T034 routes/services, T035 transport/hook, T037 durable resume cards and T038 real two-browser/RLS/concurrency proof remain pending. No peer review, migration application, commit/push or complete-US3 acceptance is asserted.
