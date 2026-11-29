# US2 — Public Tutor Profile Increment
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

Recorded 2026-11-29, baseline `4993cd2` plus local changes. T018/T021 are complete; T020 remains partial because no approved verified-review adapter/list is supplied.

The prototype `profile` anchor is restored as an identity/verification/price intro, a main biography/method/qualification/experience/review area and a teaching-information/privacy/action sidebar. Below1024px the sidebar stacks. Shared shell, Bridge Sans, spacing and color tokens remain in control. Missing avatar uses initials, missing price never becomes zero, and unknown applicant classification is not guessed to be a student. Review unavailability is distinguished from a known zero-review history.

The existing `/tutors/[id]` page passes its profile UUID into `/api/tutor-search/profiles/{id}`. Account lookup compatibility remains separate. Candidate queue links still pass `tutor_profile_id`. Safe return context accepts the existing local search/owner-queue contract; external destinations fall back to `/tutors`. No credential images or private contact/address fields are displayed. The create-request CTA is protected by the existing shared sign-in dialog for Guest, preserving `next=/requests/new`; it does not book a trial or submit a request.

`test-tuition-profile-browser.mjs` passed responsive intro/sidebar checks at390/768/1024/1440px, public qualification fields, missing avatar/rate/classification, honest review-unavailable state, Guest sign-in destination, Escape/focus restoration, safe return, hidden404/error/retry and distinct profile/account UUID routing. Existing backend profile-identity tests passed as part of the78-test suite. Fixtures are synthetic HTTP, not live review/RLS evidence.

Ignored fixture screenshots in `frontend/test-results/tuition-tutor-pages/`: `tutor-profile-{390,768,1024,1440}.png`, `profile-loading.png`, `profile-missing-data.png`, `profile-hidden.png`, `profile-guest-protection.png`. Together with US1 there are16 current discovery/profile captures. Desktop/mobile profile and Guest modal images were inspected. No full enlarged-text/keyboard audit is claimed.

Reproduce using the isolated fixture build in [main-flow.md](main-flow.md), `TUITION_SNAPSHOT_DIR=./test-results/tuition-tutor-pages`, then `node scripts/test-tuition-profile-browser.mjs`. Final production build and real public board/search/Guest smoke passed; actual hidden-profile/review-source/privacy acceptance still belongs to T017/T019/T022 and the source agreement. No shared migration or live authenticated write was executed.
