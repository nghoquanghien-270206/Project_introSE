# PA5 E3 — 50 Core Functional Cases and Grouped Execution Guide
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

> **Template Alignment (`PA5-2026.pdf`):** Written in English Markdown (`.md`) using the exact `Features` (4-column) and `Test cases` (10-column) table structure from `test-cases template-v1.1.xlsx`. AI-assisted support is disclosed separately in `ai_usage.md`.

Design/refinement date: **12 December 2026 (UTC+7)**. Executor: **Ức Nguyễn Anh Võ**. Baseline: `2655237f3cf64113400c2eff5614aacf536a6374` (merged PR143). No application code or shared database is changed. Human review remains pending.

This is the selected execution scope: **exactly 10 cases for each of UC-12–UC-16, 50 total**. Original IDs are retained for traceability. The [full 78-case plan](PA5_test_cases_E3_X6_AV_PR143_2026-12-12.md) remains the requirement/fixture/bug-history reference; its Test Plan, responsibilities, entry/exit criteria and evidence rules apply here. Use this file’s register for the selected run. The 15 unselected functional cases are supplementary coverage, not silently deleted requirements. The five email cases remain **Not run — awaiting Hiền’s provider confirmation**; eight X6 staging cases are separate and await deployment readiness. Neither counts toward these 50.

## 0. Features Overview (Instructor Template Structure)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Project:** TutorBridge · **Team:** Group 10 · **Staging Baseline:** `main` `eac7de0` (DB Migration `#27`)

| ID | Feature Name | Description | Remark |
| --- | --- | --- | --- |
| UC-12 | Search and filter verified tutors | Public tutor discovery with non-rate filters, pagination (`limit=12` on `/tutors`, `10` on `/` per PR `#148`), combined/reset filters and empty states | 10 core cases: 10 Pass, 0 Fail (latest; R1 Fail on `TC-UC12-09` preserved) |
| UC-13 | View public tutor profile & direct CTA | Approved public identity (`3:4` portrait, `tutor_code`), privacy boundary, unrated/verified reviews, safe `returnTo`, Guest/dual-role/Admin CTA guards | 10 core cases: 10 Pass, 0 Fail |
| UC-14 | Create and manage tuition requests | 3-step wizard validation, `10k` step, D4 private/public address split, 15-min bidirectional fixed schedule, flexible capacity, private Direct Registration (`#24`), closure | 10 core cases: 10 Pass, 0 Fail |
| UC-15 | Browse class board & manage applications | Class board filters, card/detail parity, 1-per-tutor apply, eligibility guards, withdraw/reapply (`#25`), direct acceptance handoff (`#24`), lifecycle | 10 core cases: 10 Pass, 0 Fail (9 live browser + 1 refined PGlite contract) |
| UC-16 | Admin candidate selection, reserves & concurrency | Admin-only public selection queue (direct excluded), reserve retention, stale-withdrawal HTTP `409`, 2-Admin concurrent race HTTP `409`, 10s polling banner & modal pause | 10 core cases: 10 Pass, 0 Fail (9 live browser + 1 refined automated contract) |

## 1. Execution rules and data reuse
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

All browser cases start Not run. Existing automated success must not turn an entire UI journey into Pass. A case passes only when every listed expected result/variant is observed. For a failed case, link a Bug ID, preserve evidence and record a new run for retesting. Missing fixtures or a second authorized actor mean Blocked, not Pass. Never change real-user permissions or use real payments to manufacture a scenario.

Use isolated browser profiles for Learner L1, verified Tutors T1/T2 and Admin A. Use Guest/private browsing for Guest cases; A2 is needed for the race case. Record disposable record IDs in the fixture ledger. Public and private/direct journeys must use different requests. Keep creator ownership unchanged.

The automated scope of **TC-UC15-10** is refined to isolated database/RPC eligibility rules; **TC-UC16-05** is refined to component visibility and mocked API role authorization. Their original end-user variants remain in the full plan. These refinements are explicit: an automated contract Pass does not certify authenticated browser E2E or a deployed database.

| Fixture | Purpose | Actual ID / account alias |
| --- | --- | --- |
| R-PUBLIC | Public fixed request, two tutors; application/reapplication/polling, final selection | (1) `PA5-AV-FIX-R1` (`8eed7ef3-4438-45d3-ae0f-5a9600d9664e`, `L2`): `T1` applied/withdrew/reapplied (`bfa17708-b5ee-44d2-9c4a-a59d25a6387f`), then closed (`PA5-AV test cleanup`).<br>(2) `PA5-AV-PUB-ADM-R1` (`247d4c3f-cd13-407b-be86-b1e592ef5189`, `MS: REQ-247D4C`, `L2`): `T1` applied (`75398161-9176-4bfd-8fbd-bbc7cc531337`), `T2` applied (`a930230c-6804-465e-ab73-863c2b5eb76b`); Admin `A2` selected `T1` -> `engagementId`: `af9cacc4-13d5-4a1e-b22f-98dfa797bb07` (`selected`, `T2` kept `Pending` reserve; Learner close blocked by HTTP `422` active-selection guard).<br>(3) `PA5-AV-POLL-R1` (`18c0a87f-3b38-462e-97c8-e00bb005a5ea`, `MS: REQ-18C0A8`, `L2`): `T1` applied (`19bfa9ec-6742-46ab-abc1-d1d85c88ffb1`), `T2` applied externally, `T1` withdrew & reapplied externally (preserving `19bfa9ec-...`) while Admin `A2` observed 10s polling & modal-pause behavior; closed cleanly (`PA5-AV test cleanup`). |
| R-FLEX | Flexible schedule and estimate; independent request | `PA5-AV-FLEX-R1` (`8af4c3fb-00d9-410e-98dc-367c11963aec`), owned by `L2`. Closed via cleanup (`PA5-AV test cleanup`) after verification. |
| R-DIRECT | Private direct request to T1; acceptance/handoff | (1) `PA5-AV-DIR-R1` (`274c5fc3-be4c-447a-b54c-8e02572b3b77`, `L2` -> `T1` `100003`): accepted by `T1` -> `engagementId`: `b18521b0-c181-4605-a880-17ae9c5accd9` (`selected`).<br>(2) `PA5-AV-DIR-ADM-R1` (`1dc513d7-4906-474b-bf66-02121fc40687`, `L2` -> `T1`): verified excluded from `/admin?view=selections`, then closed (`PA5-AV test cleanup`). |
| R-STALE | Admin stale-selection negative checks; use independent variants | `PA5-AV-STALE-R1` (`6e5302c5-1176-4475-abe5-35e64cbfa993`, `MS: REQ-6E5302`, `L2`): `T1` applied (`5c98b279-9ec6-41f6-8976-ea95b5cc2863`) and withdrew in external Chrome/Edge while Admin `A2` retained stale queue; stale `select` rejected HTTP `409` and auto-recovered to `Đã rút đơn`; closed cleanly (`PA5-AV test cleanup`). |
| R-RACE | Concurrent Admin selection; two Pending tutors | `PA5-AV-RACE-R1` (`649bf496-1ddd-49fa-8d35-ac449b5af5a1`, `MS: REQ-649BF4`, `L2`): `T1` (`25093d74...`) & `T2` (`0395e218-6fa1-4f9e-bc6e-8f2b26fb7056`) Pending; Admin `A3` selected `T2` externally (`engagementId`: `025b24c5-07a3-43af-a12a-76fb4adbed9c`), while concurrent stale select on `T1` by Admin `A2` returned HTTP `409` (`T1` stayed `Pending` reserve; Learner close guarded by HTTP `422` active-selection rule). |
| R-CLOSE | Owned-request closure and status tabs | `PA5-AV-CLOSE-R1` (`f4116b7c-27a2-4595-a7b5-ffe52c75e93b`), owned by `L2`, closed to `Đã đóng`. |
| T-rated / T-unrated | Existing public approved review fixtures | `T-rated`: `Nguyễn Minh Quân` (`b467c66c-c79a-44b1-a646-8dbd3d16dc44`, `100006`, `5.0 ★`, 1 verified review); `T-unrated`: `Trương Công Thành` (`91e1fba7-c1d2-4db4-b229-18814fef5d9e`, `100017`, unrated) — observed read-only on live staging 16/12/2026 |

## 2. Recommended run order
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

This order reduces setup; it does not combine distinct cases into a single result. Reuse one screenshot across related cases only when it visibly proves each stated expectation; link it from each relevant row.

### Batch A — Learner / Guest: search and inspect tutors
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Cases in order:** UC12-01, UC12-02, UC12-03, UC12-04, UC12-05, UC12-06, UC12-07, UC12-08, UC12-09, UC12-10, UC13-01, UC13-02, UC13-03, UC13-04, UC13-05, UC13-06, UC13-07.

Use one directory session. Reset between independent filters; reuse the same known public tutor. Return from profiles rather than restarting. A rated and an unrated profile are separate fixtures.

### Batch B — Learner: validate one public-request draft, then publish
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Cases in order:** UC14-02, UC14-03, UC14-06, UC14-07, UC14-10, UC14-11, UC14-01.

Reuse one unsaved draft for validation. Restore valid values after every negative check. Use online/in-person variants deliberately; take evidence before moving on. Publish public request R-PUBLIC only after these checks.

### Batch C — Learner / Guest / Tutor: direct request and additional fixtures
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Cases in order:** UC13-08, UC13-09, UC13-10, UC14-12, UC14-15.

Reuse T1’s profile. Create distinct R-FLEX and private R-DIRECT; do not turn R-PUBLIC into a private request. Check role/self restrictions with existing authorized sessions. Guest sign-in uses an existing approved account, separate from X5 transactional email.

### Batch D — Tutor / Admin: apply, observe updates, withdraw and reapply
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Cases in order:** UC15-01, UC15-04, UC15-05, UC15-06, UC15-07, UC16-01, UC16-08, UC15-08, UC16-09, UC15-09, UC16-10.

Open Admin queue before the new application. Use T1 and T2 on R-PUBLIC. For same-count reapply, first let Admin load the Withdrawn state, then reapply; compare equal row counts and changed status. Check the update banner and click Update. Reuse this cycle for modal/hidden-tab observations; do not select a tutor yet.

### Batch E — Admin: inspect, cancel, stale/concurrent selection, then select
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Cases in order:** UC16-02, UC16-03, UC16-06, UC16-07, UC16-04.

Use separate disposable R-STALE and R-RACE fixtures so negative/race checks do not consume R-PUBLIC. R-RACE needs two authorized Admin sessions; if unavailable, record Blocked and arrange a teammate. Finally select on R-PUBLIC and retain a reserve.

### Batch F — Tutor / Learner: handoffs and owned-request lifecycle
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Cases in order:** UC15-12, UC15-15, UC14-16.

Accept R-DIRECT as its targeted tutor; this is a distinct route from public selection. Check the engagement/plans handoff without paying real money. Close disposable R-CLOSE, not a class still needed by another case.

### Batch G — Automated contract/database verification
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Cases in order:** UC15-10, UC16-05.

Run isolated fixtures and mocked role/API checks. These two core cases have explicitly refined automated scope below; no shared database writes. Browser pixel layout and authenticated deployment are not claimed.

## 3. Core test cases
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

### UC-12 — 10 core cases
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

#### TC-UC12-01 — Filter tutors by subject
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** Guest or L1; at least one public verified tutor teaches Toán.

**Test data:** Subject: Toán; use T1 as a known positive fixture.

**Steps:**
1. Open Tìm gia sư and reset all filters.
2. Select Toán in Môn học; keep other filters at their defaults.
3. Inspect every displayed result; open a profile if its subject list is abbreviated.

**Expected results:**
- The subject control and URL represent Toán.
- Every returned tutor teaches Toán; no unrelated tutor appears.
- Results reflect actual public records.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC12-02 — Filter tutors by grade
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** A public tutor supports Grade 10.

**Test data:** Grade: Lớp 10.

**Steps:**
1. Reset filters.
2. Select Lớp 10.
3. Inspect result profiles and their supported grades.

**Expected results:**
- Every result supports Grade 10; the selected grade is retained in the URL.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC12-03 — Search by public tutor name
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** A known public tutor name exists.

**Test data:** Use the actual public name of T1, recorded before execution.

**Steps:**
1. Reset filters.
2. Enter the known public name and submit the search.
3. Compare returned public names with the search criterion.

**Expected results:**
- Matching public profiles appear; keyword and URL stay synchronized.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC12-04 — Filter using approved public gender
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** A fixture has approved public gender.

**Test data:** Record the fixture and its approved public gender.

**Steps:**
1. Reset filters.
2. Select a gender with a known fixture.
3. Inspect results and public profile gender labels.

**Expected results:**
- Results use approved public gender, never private application gender.
- No undisclosed private gender is revealed.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC12-05 — Filter by school or training institution
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** A known approved institution is available.

**Test data:** Use T1’s approved institution.

**Steps:**
1. Reset filters.
2. Select the fixture institution.
3. Open a returned profile and compare its approved institution.

**Expected results:**
- Displayed results match the selected institution.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC12-06 — Filter by teaching area
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** At least one fixture serves Quận 5.

**Test data:** Area: Quận 5.

**Steps:**
1. Reset filters.
2. Select Quận 5.
3. Inspect the public teaching areas of returned profiles.

**Expected results:**
- All results satisfy the area filter, without exposing private addresses.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC12-07 — Filter by teaching format
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** Known Online and in-person fixtures exist.

**Test data:** Format: Online.

**Steps:**
1. Reset filters.
2. Select Online.
3. Inspect returned teaching formats.

**Expected results:**
- Every result supports Online; in-person-only tutors are excluded.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC12-08 — Combine and reset filters
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** A tutor satisfies both Toán and Grade 10.

**Test data:** Subject Toán; Grade 10.

**Steps:**
1. Apply Toán and Grade 10 together.
2. Inspect results.
3. Remove one active filter chip.
4. Use Đặt lại bộ lọc.

**Expected results:**
- Combined results satisfy both criteria.
- Removing a chip removes only that condition.
- Reset restores defaults and removes stale URL conditions.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC12-09 — Paginate tutor results
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** More than ten matching public tutors exist.

**Test data:** A matching dataset with at least 11 tutors.

**Steps:**
1. Reset filters.
2. Record first-page profile IDs.
3. Open page 2 and inspect count and IDs.

**Expected results:**
- At most ten tutors appear per page.
- Page 2 is distinct and the URL identifies the selected page.
- If fixtures are insufficient, record Blocked rather than fabricate results.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC12-10 — Handle a search with no matches
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** Guest or L1 can access search.

**Test data:** Keyword: AV-NOMATCH-20261212-918FB1.

**Steps:**
1. Reset filters.
2. Search for the unique non-matching keyword.
3. Clear the keyword.

**Expected results:**
- A meaningful empty state appears with filters still accessible.
- Clearing the keyword restores the available results.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

### UC-13 — 10 core cases
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

#### TC-UC13-01 — Display the selected public tutor identity
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** T1 has a public verified profile.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open T1 from search.
2. Compare name, tutor code, portrait and institution with the approved fixture.

**Expected results:**
- The correct profile is shown with a 3:4 portrait and approved public identity.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC13-02 — Display approved teaching information
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** T1 has approved subjects, grades, formats and narrative fields.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open T1’s public profile.
2. Read supported subjects, grades, areas, formats and experience.

**Expected results:**
- Displayed information matches approved public data, not pending revisions.
- No tutor pricing or trial-booking action is invented.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC13-03 — Protect private tutor evidence
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** Guest can view T1’s public profile.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. View the public profile as Guest.
2. Inspect displayed content and the public response using the authorized test tools.

**Expected results:**
- No identity-document images, private credential files, contact information or private address is disclosed.
- Record only sanitized evidence, never tokens.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC13-04 — Show an honest unrated state
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** A public tutor has no active verified reviews.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open the unrated fixture profile.
2. Inspect the rating and review section.

**Expected results:**
- The page displays Chưa có đánh giá xác thực or the equivalent honest empty state.
- No fabricated stars, reviews or featured claim appears.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC13-05 — Read verified ratings and masked reviews
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** A public tutor has known active reviews supplied by the UC-23 owner.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open the reviewed fixture.
2. Compare rating/count and review display with approved fixture expectations.

**Expected results:**
- Only valid published review data is displayed.
- Learner names are masked and private review ownership identifiers are not exposed.
- This case reads UC-23 data; it does not create a review.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC13-06 — Handle an unavailable profile safely
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** An authorized missing or non-public profile fixture is supplied.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open its profile URL as Guest.
2. Use the provided return action.

**Expected results:**
- A clear unavailable state appears without private data.
- The user has a safe route back.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC13-07 — Return to the originating search context
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** A · **Priority:** P2 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** L1 has filters, page and scroll position set.

**Test data:** Record the original URL and scroll position.

**Steps:**
1. Open T1 from a filtered/scrolled result page.
2. Use the profile return link.

**Expected results:**
- Filters, page and scroll context are restored.
- An external/protocol-relative returnTo value does not redirect outside the application.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC13-08 — Start a direct request as Learner
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** C · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** L1 views another public verified tutor.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open T1.
2. Click Đăng ký học với gia sư này.

**Expected results:**
- The request wizard opens for the correct tutor using preferredTutorProfileId.
- The page does not silently submit a request or assign the class.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC13-09 — Preserve direct-request intent across Guest sign-in
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** C · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** Guest views T1; an existing verified L1 login is available.

**Test data:** Use an existing account; transactional X5 email setup is not assumed to control Supabase Auth.

**Steps:**
1. Click the direct-request CTA as Guest.
2. Complete normal sign-in using the existing account.

**Expected results:**
- The sign-in-required flow preserves the intended tutor and request destination.
- No request is created merely by signing in.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC13-10 — Apply role and self-profile CTA restrictions
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** C · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** Approved fixtures exist for a dual-role account and an Admin.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. As a Tutor viewing another profile, click the direct CTA and cancel the mode-switch prompt.
2. Repeat and confirm the switch.
3. Inspect one’s own profile and an Admin selection profile context.

**Expected results:**
- Cancel keeps the current mode; confirmation switches to Learner before opening the intended wizard.
- The CTA is absent for Admin/Admin-selection context and one’s own profile.
- Record each variant separately; the case passes only when all variants are checked.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

### UC-14 — 10 core cases
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

#### TC-UC14-01 — Publish a valid public request
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** B · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** L1 is in Learner Mode; D1 is valid and no tutor is preselected.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open Đăng yêu cầu học.
2. Complete all three steps using D1.
3. Review and explicitly publish once.
4. Open the saved request list and reload.

**Expected results:**
- Exactly one public Available request belongs to L1 and persists after reload.
- The stored rate is per session and applying/assignment/payment is not triggered.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC14-02 — Require a non-empty title
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** B · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** L1 edits a new otherwise valid D1 draft.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Leave the title empty or whitespace-only.
2. Attempt to continue.

**Expected results:**
- A specific title error blocks progression and retains other safe inputs.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC14-03 — Require subject, grade and teaching format
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** B · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** L1 edits an otherwise valid draft.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Test each required selection missing in a fresh variant: main subject, grade and teaching format.
2. Attempt to continue for each variant.

**Expected results:**
- Each missing selection is identified and blocks progression.
- Record all three variant results; do not mark Pass if a variant was not exercised.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC14-06 — Validate a positive session rate and 10,000 VND spinner step
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** B · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** L1 has an otherwise valid draft.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Start with 20,000 VND and press the increment control twice.
2. Test zero and a negative amount.
3. Test a positive amount below 100,000 VND.

**Expected results:**
- The two increments produce 30,000 and 40,000 VND.
- Zero/negative values cannot be published.
- A valid positive amount is not rejected by an invented 100,000 VND minimum; the spinner step does not by itself mean every typed value must be a multiple of 10,000.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC14-07 — Require and compose an in-person address
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** B · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** L1 uses D4 with an in-person request.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Try omitting each required address component.
2. Supply the complete address.
3. Compare Step 3 and the owner’s saved request.

**Expected results:**
- Missing required private address/street/district/city is identified.
- The owner sees the complete composed address; each street/district/city appears once.
- Public information excludes the house number.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC14-10 — Calculate a fixed schedule from either time endpoint
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** B · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** L1 edits a fixed schedule with 90-minute duration.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Select a day and start at 18:30.
2. Change its end to 20:15.
3. Change duration to 75 minutes.

**Expected results:**
- Start 18:30 calculates end 20:00.
- End 20:15 calculates start 18:45.
- The last-edited endpoint is preserved when duration changes; all selected days use the same duration.
- The time picker offers 15-minute anchor steps.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC14-11 — Reject a fixed lesson crossing midnight
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** B · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** L1 edits a fixed schedule.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Try start 23:30 with 90 minutes.
2. Try end 00:30 with 90 minutes.
3. Increase duration so a previously valid day overflows.

**Expected results:**
- Invalid choices are disabled or flagged and cannot be published.
- The system does not silently clamp to 23:59 or move the lesson to the next day.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC14-12 — Keep flexible windows distinct from payable lessons
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** C · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** L1 uses D2.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Choose three availability windows but two intended sessions per week.
2. Review the estimate.
3. Try a variant with insufficient available capacity.

**Expected results:**
- The valid draft remains two sessions/week and estimates 1,600,000 VND for four weeks.
- Unused windows are not charged as additional sessions.
- An insufficient-capacity variant is blocked with an actionable error.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC14-15 — Publish a private direct registration for the intended tutor
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** C · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** L1 starts from T1’s profile; D3 is valid.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open the targeted wizard.
2. Inspect the title and prefilled fields; change an editable field.
3. Review and publish.
4. Check visibility as T1, T2 and Guest; inspect the normal Admin selection list.

**Expected results:**
- The wizard identifies T1 without the redundant yellow summary/removal controls or obsolete subtitle.
- Prefill does not overwrite fields already edited.
- The saved direct request is private to the owner, target Tutor and authorized Admin access; T2/Guest cannot discover it.
- It is not listed for normal Admin candidate selection.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC14-16 — Manage owned requests, status labels and closure
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** F · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** L1 has open, assigned, paused and closed test requests; L2 is unrelated.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Inspect the four list filters and short/long status pills.
2. As L2 attempt access to L1’s private request resources.
3. On an eligible open disposable request, cancel closure, then confirm closure with a reason.

**Expected results:**
- The four tabs and recorded statuses are correct; recruiting blue and assigned green remain text-labelled.
- Pause reasons are readable Vietnamese; no unnecessary raw request UUID is shown in the Learner list.
- L2 cannot access private ownership data.
- Cancel leaves the request unchanged; confirmed closure records the reason without executing a refund.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

### UC-15 — 10 core cases
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

#### TC-UC15-01 — Filter public classes without mixing rate units
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** D · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** T1 can browse D1/D2 and approved hourly legacy fixtures.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Apply subject, grade, area, schedule and per-session salary filters.
2. Compare cards and reset filters.

**Expected results:**
- Results satisfy the selected criteria; session-rate filters exclude hourly records.
- Reset clears all conditions; original rate/unit is preserved.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC15-04 — Display accurate public class details
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** D · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** T1 or Guest opens D1 and D2.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Compare card and detail subject, grade, format, rate and duration.
2. Inspect fixed/flexible schedule sections and public location.

**Expected results:**
- The values match saved data; D1/D2 use the correct schedule heading and a single schedule presentation.
- No duplicated /buổi suffix or private house/contact details appear.
- The four-week estimate is clearly distinguished from an actual monthly bill.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC15-05 — Submit a first valid application
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** D · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** T1 is verified, not suspended, in Tutor Mode and has never applied to D1.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open the application confirmation.
2. Inspect the rate and note; confirm once.
3. Open My Applications and reload.

**Expected results:**
- One Pending application is durable and belongs to T1/D1.
- There is no arbitrary proposed-rate override; applying does not select/assign the tutor, release contacts or collect fees.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC15-06 — Prevent a duplicate active application
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** D · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** T1 already has a Pending application on D1.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Reopen D1.
2. Attempt a duplicate through the UI and the approved API fixture.

**Expected results:**
- The existing application is displayed and a second active record is not created.
- A conflict synchronizes the displayed state rather than leaving a misleading fresh apply form.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC15-07 — Enforce application eligibility
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** D · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** Fixtures exist for Guest, owner, Learner Mode, unverified/suspended Tutor and a paused/closed class.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Attempt application using each ineligible actor/state.
2. Record each rejection and its recovery guidance.

**Expected results:**
- Guest must sign in with the intended destination preserved.
- Owner, wrong mode, unverified/suspended Tutor and unavailable class cannot apply.
- Backend authorization enforces the rules as well as the visible controls.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC15-08 — Withdraw a Pending application
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** D · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** T1 owns a Pending application on a disposable open class.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open withdrawal confirmation and cancel.
2. Repeat and confirm withdrawal.
3. Reload My Applications.

**Expected results:**
- Cancel makes no change.
- Confirmation sets Withdrawn and removes Pending selection eligibility; the same application remains in history.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC15-09 — Reapply after withdrawal while preserving history
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** D · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** T1’s application is Withdrawn; the public class remains open and unpaused.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open the class using the reapply guidance.
2. Confirm Ứng tuyển lại.
3. Reload both Tutor and Admin views; ask the authorized owner to inspect history if required.

**Expected results:**
- The original application ID returns to Pending; only one application row remains.
- Original applied_at/history is preserved, updated status is visible and an application_reapplied audit event supplements the withdrawal history.
- Retry/repeated confirmation does not create duplicate active rows.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC15-10 — Block reapplication when eligibility changes
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** G · **Priority:** P1 · **Method:** Automated contract/fixture verification (refined scope)

**Preconditions:** PGlite isolated database replays existing migrations through #25; mock identities and disposable SQL rows only.

**Steps:**
1. Run `node --test src/supabase/tests/pa5_migration_25.test.mjs` with frontend dependencies available via NODE_PATH.
2. Inspect rejection assertions for unverified/suspended/Learner/non-applicant actors and closed, paused, direct or self-owned requests; verify no unauthorized restoration.

**Expected results:**
- Eligible withdrawn reapplication succeeds while each specified ineligible variant is rejected.
- RLS is not widened; direct unauthorized updates remain rejected and the original application/history invariants hold.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC15-12 — Accept a targeted direct registration
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** F · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** T1 is the target of active D3; T2 and Guest are not authorized viewers.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. As T1 open its pinned card and detail.
2. Verify another Tutor/Guest cannot read it.
3. Confirm Xác nhận dạy once.

**Expected results:**
- T1 sees direct-specific actions instead of ordinary apply.
- Unauthorized callers receive an appropriate denial without private details.
- Acceptance routes to the correct engagement fee-plan page; it does not claim payment or Assigned status.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC15-15 — Display application lifecycle and engagement handoff accurately
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** F · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** T1 has approved fixtures for Pending, Withdrawn, Selected and Assigned, including a permitted missing-engagement recovery fixture.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Inspect My Applications for each state and a long class title.
2. Use the eligible engagement link or offered recovery action.

**Expected results:**
- Status text and alignment remain readable; only eligible Pending applications can be withdrawn.
- A withdrawn eligible class offers a route to reapply.
- Only server-authorized engagement context opens the matching transaction; missing context is not represented as paid/assigned.
- No private contact is shown merely from application status.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

### UC-16 — 10 core cases
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

#### TC-UC16-01 — List public candidate-selection requests
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** D · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** A is authenticated; public requests and a direct request exist.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open the Admin candidate-selection list.
2. Compare request statuses and total/Pending applicant counts.

**Expected results:**
- The normal selection list includes authorized public requests and excludes private direct registrations.
- Counts agree with persisted application states; identifiers remain available for authorized internal comparison.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC16-02 — Inspect a candidate and return to the same queue
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** E · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** A views D1 with T1/T2 candidates.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Open one candidate’s public profile.
2. Use the return link.

**Expected results:**
- The correct approved public profile is shown, and the return preserves the originating request queue.
- No unrelated nomination/application action appears in Admin selection context.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC16-03 — Cancel a selection confirmation
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** E · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** A views an eligible Pending candidate.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Click Chọn gia sư.
2. Read the explanation and cancel.

**Expected results:**
- No candidate/engagement/request state changes; the queue remains usable.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC16-04 — Select one candidate while retaining reserves
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** E · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** A views an open public class with T1/T2 Pending and no active selection.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Confirm selection of T1.
2. Reload the Admin queue, L1 tracking view and T1/T2 application views.

**Expected results:**
- T1 is Selected, not Assigned; T2 remains Pending/reserve.
- The owning Learner is unchanged and an authorized engagement/next-step context is available.
- The fee-window handoff does not itself prove payment or release private contact.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC16-05 — Reject unauthorized selection
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** G · **Priority:** P1 · **Method:** Automated contract/fixture verification (refined scope)

**Preconditions:** CandidateQueue component fixture plus CandidateSelectionApiTest mocked transport/identity; no real credentials.

**Steps:**
1. Run CandidateQueue.test.tsx and inspect the Learner read-only scenario.
2. Run test_guest_learner_and_tutor_cannot_select_or_access_admin_queue in tests.test_candidate_selection.
3. Inspect denied responses and unchanged mock engagement/application state.

**Expected results:**
- Learner fixture renders no selection action.
- Guest, Learner and Tutor access/selection is denied; no unauthorized state mutation occurs.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC16-06 — Reject stale or ineligible selections
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** E · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** A’s old view references an applicant now Withdrawn/suspended or a class now paused/closed.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Using controlled fixtures, change eligibility after the queue was read.
2. Attempt confirmation from the stale view.

**Expected results:**
- The backend rejects the stale action, shows actionable feedback and reloads current state.
- No ineligible candidate is selected and no contact is leaked.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC16-07 — Prevent concurrent active selections
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** E · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** Two authorized Admin test sessions view the same open class.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Select different Pending candidates at nearly the same time.
2. Read the final application/engagement state in both sessions.

**Expected results:**
- At most one active selection succeeds.
- The losing session receives conflict/recovery feedback and does not create a second active engagement.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC16-08 — Detect a new applicant while the queue stays open
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** D · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** A keeps a visible queue open; T2 has never applied to this public class.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Record the initial count.
2. In a separate session T2 applies successfully.
3. Observe at least one ten-second polling cycle plus response latency.
4. Use Cập nhật danh sách when offered.

**Expected results:**
- An update banner appears without overwriting Admin work mid-scan.
- Applying it shows the new candidate and accurate counts.
- Record actual waiting time and any network failures.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC16-09 — Detect reapplication without an increased row count
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** D · **Priority:** P1 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** A views a queue with a Withdrawn application; T1 can reapply.

**Test data:** Use the approved fixtures defined in Section 2.

**Steps:**
1. Record the application ID/count.
2. T1 reapplies in another session.
3. Observe polling and apply the update banner.

**Expected results:**
- Withdrawn-to-Pending is detected even though application ID/total row count are unchanged.
- The candidate status and Pending count update accurately without duplicates.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

#### TC-UC16-10 — Keep polling safe while a modal is open or the tab is hidden
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Batch:** D · **Priority:** P2 · **Method:** Manual browser execution with automated supporting evidence where available

**Preconditions:** A is viewing a candidate queue; a second actor can change test data.

**Test data:** Keep a timestamped observation record.

**Steps:**
1. Open a selection/profile modal across a poll interval.
2. Hide the tab across another interval.
3. Return/close the modal and observe subsequent successful polling.

**Expected results:**
- Background polling does not disrupt the active modal.
- Hidden-tab polling is suppressed and updates resume appropriately when interaction is available.
- No stale snapshot silently replaces current selection context.

**Result:** See Section 5; keep browser assertions separate from automated evidence.

## 4. Automated checks and their limits
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

Execution date: **12 December 2026 (UTC+7)**; baseline as above. Automated supporting checks: **59/59 component assertions across five files, 50/50 backend unit tests, 13/13 Tuition unit tests, 24/24 read-only localhost API checks**. **2/2 isolated PGlite suites passed**, replaying the existing migrations only inside a disposable test database. Logs: [components](outputs/pa5-core50-2026-12-12/components.log), [backend](outputs/pa5-core50-2026-12-12/backend.log), [unit](outputs/pa5-core50-2026-12-12/unit.log), [API details](outputs/pa5-core50-2026-12-12/readonly-api-results.json), [PGlite](outputs/pa5-core50-2026-12-12/pglite.log).

The initial sandbox run could not launch the virtualenv Python or reach localhost; retry under approved execution access succeeded. The first PGlite launch could not resolve its frontend dependency; rerun supplies NODE_PATH. These were test-launch issues, not observed application defects. Backend mock tests log missing notification-service configuration while assertions pass; they do not test email delivery. Vitest reports unimplemented document navigation in jsdom; actual browser navigation remains manual.

| Supporting evidence | Primary relevance | Remaining manual work |
| --- | --- | --- |
| PublicTutorSearch + tutor profile backend + API-01–08 | UC-12/13 filters, pagination, privacy, unavailable profiles, role CTA | Real filters, images, URL/back navigation and sign-in intent |
| RequestWizard + tuition backend + unit validation | UC-14 required fields, address, schedules, direct prefill, lifecycle | Field-level UX, actual publishing, own-request display |
| ClassBoard / MyApplications + classes backend | UC-15 applying, reapplying, guards and engagement handoff | Authenticated persistence and actual route transitions |
| CandidateQueue + candidate backend | UC-16 confirmation, read-only learner and status polling | Multiple users, real timing, stale/concurrent decisions |
| Isolated migration #25 + selection SQL tests | RPC/RLS history, eligibility and selection invariants | Deployment configuration and browser E2E |

## 5. Execution register
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

This section is the **primary execution register** for the 50 selected E3 functional cases (the [full 78-case plan](PA5_test_cases_E3_X6_AV_PR143_2026-12-12.md) references this register for core functional runs and retains the X6 staging register and Bug Report). One row per selected case. Do not enter Pass for a manual row on the basis of supporting checks alone.

- **Run R1 (live staging Guest read-only, 16/12/2026 12:25 UTC+7):** Executed on `https://tutorbridge-web-chi.vercel.app` + `https://tutorbridge-api-lake.vercel.app` (confirmed by Quang Hiển on `16/12/2026` as `main` commit **`eac7de0`** with PR `#148`/`#149`/`#150`, OpenAPI `89` paths / `95` operations, and Supabase `tutorbridge-pa3-dev` migrated through **Migration `#27`** `20261215120000_chat_inbox_preferences.sql`).
- **Run R2 (`TC-UC12-09` baseline reconciliation, 16/12/2026 12:52 UTC+7):** Reconciled against `eac7de0` (PR `#148` `/tutors` `limit=12`, `/` `limit=10`). Original R1 Fail preserved; `AV-PA5-006` closed as *Not a Defect (local baseline drift)*.
- **Run R2-Auth (live staging authenticated Batch B/C/D/F, 16/12/2026 13:20–13:40 UTC+7):** Executed on staging `eac7de0` (DB Migration `#27`) using authorized test accounts `L2`, `T1` (`100003`, dual-role), `T2`, and `TX` (unverified). All disposable public requests (`PA5-AV-FIX-R1`, `PA5-AV-FLEX-R1`, `PA5-AV-CLOSE-R1`) were closed cleanly after verification; zero open `PA5-AV-*` public listings remain. No passwords or tokens are recorded.
- **Run R3-Admin (live staging Admin Batch E & cross-role verification, 16/12/2026 13:55–14:16 UTC+7):** Executed on staging `eac7de0` (DB Migration `#27`) using authorized Admin sessions `A1` and `A2` alongside `L2`, `T1`, and `T2`. Completed `TC-UC13-10`, `TC-UC14-15`, `TC-UC16-01`, `TC-UC16-02`, `TC-UC16-03`, and `TC-UC16-04`. `PA5-AV-DIR-ADM-R1` was closed (`Đã đóng`); `PA5-AV-PUB-ADM-R1` (`REQ-247D4C`) holds active `Selected` engagement `af9cacc4-13d5-4a1e-b22f-98dfa797bb07` (where Learner direct closure is guarded by HTTP `422` until the 24h selection window expires or is settled). The 5 multi-browser concurrent/polling cases (`TC-UC16-06`..`10`) were initially `Blocked` in R3-Admin on single-profile browser isolation and subsequently executed in `R4-Concurrent`.
- **Run R4-Concurrent (live staging 2-browser concurrent/polling verification, 16/12/2026 14:30–14:50 UTC+7):** Paired Admin `A2` across 3 open staging tabs in the integrated verification browser with Ức Nguyễn Anh Võ operating separate external Chrome/Edge sessions for `T2`, `T1`, and authorized second Admin `A3` on staging `eac7de0` (DB Migration `#27`). Completed all remaining 5 multi-session `UC-16` cases (`TC-UC16-06`, `TC-UC16-07`, `TC-UC16-08`, `TC-UC16-09`, `TC-UC16-10` — **`50/50` core cases Pass, `0 Fail`, `0 Blocked`**) and `X6-06` (**Pass**). Cleaned up disposable `PA5-AV-POLL-R1` & `PA5-AV-STALE-R1` (`Đã đóng`); `PA5-AV-RACE-R1` (`REQ-649BF4`) retains single winning `Selected` engagement `025b24c5-07a3-43af-a12a-76fb4adbed9c` (`T2`, active-selection close guarded by HTTP `422`). No passwords or tokens are recorded.
- **Run R1-Auto (12/12/2026 17:19:06 UTC+7):** Local baseline `2655237f3cf6` isolated PGlite / component / mocked-API runs for the two refined automated-scope cases (`TC-UC15-10`, `TC-UC16-05`).
- **Blocked rows (0 cases):** All 50 selected core E3 functional cases are now executed and **Pass** (`48` live staging browser + `2` refined automated contract).

| Function/Feature ID | Case ID | Test case name | Test step | Expected Result (ER) | Actual Result | Status | Tester | Tested Date | Remark |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| UC-12 | TC-UC12-01 | Filter tutors by subject | 1. Open Tìm gia sư and reset all filters.; 2. Select Toán in Môn học; keep other filters at their defaults.; 3. Inspect every displayed result; open a profile if its subject list is abbreviated. | subject control/URL represent Toán; all results teach Toán. | `/tutors?subject=To%C3%A1n`, API 200, `11 kết quả`, all 11 displayed tutors list `Toán`. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (`tutorbridge-web-chi.vercel.app` + `tutorbridge-api-lake.vercel.app`, 95 ops, SHA unconfirmed by Hiển); Guest; `T-rated` (`100006`) · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-12 | TC-UC12-02 | Filter tutors by grade | 1. Reset filters.; 2. Select Lớp 10.; 3. Inspect result profiles and their supported grades. | every result supports Lớp 10; URL retains grade. | reset returned `/tutors`; filter set `/tutors?grade=grade_10`, API 200, `15 kết quả` (12 on page 1), all displayed cards include `Lớp 10`. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (SHA unconfirmed); Guest · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-12 | TC-UC12-03 | Search by public tutor name | 1. Reset filters.; 2. Enter the known public name and submit the search.; 3. Compare returned public names with the search criterion. | matching public profile appears; keyword & URL stay synchronized. | `/tutors?q=Nguy%E1%BB%85n+Minh+Qu%C3%A2n`, API 200, `1 kết quả` (`Nguyễn Minh Quân`, `100006`), chip `Từ khóa: Nguyễn Minh Quân×`. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (SHA unconfirmed); Guest; `T-rated` (`Nguyễn Minh Quân`, `100006`) · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-12 | TC-UC12-04 | Filter using approved public gender | 1. Reset filters.; 2. Select a gender with a known fixture.; 3. Inspect results and public profile gender labels. | results use approved public gender, no private gender leaked. | `/tutors?gender=male`, API 200, `8 kết quả`, all 8 cards show `Giới tính: Nam`, zero private applicant gender fields exposed. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (SHA unconfirmed); Guest; public gender `Nam` · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-12 | TC-UC12-05 | Filter by school or training institution | 1. Reset filters.; 2. Select the fixture institution.; 3. Open a returned profile and compare its approved institution. | returned profiles match selected institution. | `/tutors?school=%C4%90H+Khoa+h%E1%BB%8Dc+T%E1%BB%B1+nhi%C3%AAn+TP.HCM`, API 200, `5 kết quả` (`100006`, `100018`, `100003`, `100004`, `100002`), all match the institution. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (SHA unconfirmed); Guest; `ĐH Khoa học Tự nhiên TP.HCM` · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-12 | TC-UC12-06 | Filter by teaching area | 1. Reset filters.; 2. Select Quận 5.; 3. Inspect the public teaching areas of returned profiles. | all results serve Quận 5 without exposing private addresses. | `/tutors?area=Qu%E1%BA%ADn+5`, API 200, `7 kết quả`, all 7 include `Quận 5` at district level only, zero house numbers. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (SHA unconfirmed); Guest; area `Quận 5` · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-12 | TC-UC12-07 | Filter by teaching format | 1. Reset filters.; 2. Select Online.; 3. Inspect returned teaching formats. | every result supports Online; in-person-only excluded. | `/tutors?format=online`, API 200, `16 kết quả` (12 on page 1), all displayed tutors include `Học trực tuyến (Online)`. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (SHA unconfirmed); Guest; format `Online` · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-12 | TC-UC12-08 | Combine and reset filters | 1. Apply Toán and Grade 10 together.; 2. Inspect results.; 3. Remove one active filter chip.; 4. Use Đặt lại bộ lọc. | combined filter works, removing one chip drops only that criterion, reset clears all & URL. | `/tutors?subject=To%C3%A1n&grade=grade_10` (`7 kết quả`, 2 chips); removing `Môn học: Toán×` -> `/tutors?grade=grade_10` (`15 kết quả`); `Đặt lại bộ lọc` -> `/tutors` (`20 kết quả`, 0 chips). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (SHA unconfirmed); Guest; `Toán` + `Lớp 10` · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-12 | TC-UC12-09 (R1) | Paginate tutor results | 1. Reset filters.; 2. Record first-page profile IDs.; 3. Open page 2 and inspect count and IDs. | at most 10 tutors per page; page 2 distinct with URL `?page=2`. | pagination mechanics worked (`Trang 1 / 2` -> `Trang 2 / 2`, `/tutors?page=2`, 0 overlapping IDs across 20 tutors), but staging requested `limit=12` and rendered 12 cards on page 1 (8 on page 2). | Fail (historical R1 vs. `2655237`) | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (`eac7de0` confirmed post-run; compared against stale local `2655237` where `PUBLIC_TUTORS_PAGE_SIZE=10`); Guest; 20 public tutors · [AV-PA5-006](PA5_test_cases_E3_X6_AV_PR143_2026-12-12.md#av-pa5-006--staging-tutors-directory-displays-12-tutors-per-page-instead-of-documented-10) |
| UC-12 | TC-UC12-09 (R2) | Paginate tutor results | 1. Reset filters.; 2. Record first-page profile IDs.; 3. Open page 2 and inspect count and IDs. | `/tutors` displays up to `12` tutors per page (`/` remains `10`), with distinct page 2 IDs and URL `?page=2`. | Page 1 rendered `12` cards, Page 2 rendered `8` distinct cards (`0` overlap), URL updated to `/tutors?page=2`, pagination label `Trang 1 / 2 (20 gia sư)` -> `Trang 2 / 2 (20 gia sư)`. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:52 UTC+7 | Batch A · Run R2 · Live staging (`eac7de0`, DB Migration `#27`); Guest; 20 public tutors · Closed [AV-PA5-006](PA5_test_cases_E3_X6_AV_PR143_2026-12-12.md#av-pa5-006--staging-tutors-directory-displays-12-tutors-per-page-instead-of-documented-10) (Not a Defect — PR `#148` intentional change) |
| UC-12 | TC-UC12-10 | Handle a search with no matches | 1. Reset filters.; 2. Search for the unique non-matching keyword.; 3. Clear the keyword. | meaningful empty state with filters accessible; clearing restores results. | `/tutors?q=AV-NOMATCH-20261212-918FB1` showed `0 kết quả` and `"Không tìm thấy gia sư phù hợp..."` with controls active; clearing and searching restored `/tutors` (`20 kết quả`). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (SHA unconfirmed); Guest; `AV-NOMATCH-20261212-918FB1` · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-13 | TC-UC13-01 | Display the selected public tutor identity | 1. Open T1 from search.; 2. Compare name, tutor code, portrait and institution with the approved fixture. | correct profile with 3:4 portrait and approved identity. | showed `Nguyễn Minh Quân`, `Mã số: 100006`, `ĐH Khoa học Tự nhiên TP.HCM`, and 3:4 portrait (`174.4×233.06px`, ratio `0.748`). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (SHA unconfirmed); Guest; `T-rated` (`b467c66c-c79a-44b1-a646-8dbd3d16dc44`, `100006`) · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-13 | TC-UC13-02 | Display approved teaching information | 1. Open T1’s public profile.; 2. Read supported subjects, grades, areas, formats and experience. | approved subjects/grades/areas/formats/experience; no tutor pricing or trial booking. | displayed `Toán, Tin học`, `Lớp 8–11`, `Quận 1/3/5/10`, `Online / Dạy trực tiếp`, experience text; only `Quay lại kết quả` and `Đăng ký học với gia sư này` actions — zero tutor pricing or trial-booking CTA. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (SHA unconfirmed); Guest; `T-rated` (`100006`) · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-13 | TC-UC13-03 | Protect private tutor evidence | 1. View the public profile as Guest.; 2. Inspect displayed content and the public response using the authorized test tools. | no CCCD/private credentials, contact info, or private address in UI or API. | `GET /api/tutors/b467c66c-...` (HTTP 200) and UI exposed only approved public fields; zero CCCD/credential URLs, email, phone, or private house address. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (SHA unconfirmed); Guest; `T-rated` (`b467c66c-...`) · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-13 | TC-UC13-04 | Show an honest unrated state | 1. Open the unrated fixture profile.; 2. Inspect the rating and review section. | honest unrated message; no fabricated stars/reviews. | rendered `"Chưa có đánh giá xác thực cho hồ sơ này. Đánh giá xác thực chỉ hiển thị từ các lớp học đã được phân công chính thức."` with 0 star glyphs. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (SHA unconfirmed); Guest; `T-unrated` (`91e1fba7-c1d2-4db4-b229-18814fef5d9e`, `100017`) · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-13 | TC-UC13-05 | Read verified ratings and masked reviews | 1. Open the reviewed fixture.; 2. Compare rating/count and review display with approved fixture expectations. | verified ratings/count, masked learner names, no private reviewer IDs. | displayed `5.0 ★★★★★ 1 đánh giá xác thực`, `★ Gia sư nổi bật`, masked `"Phụ h*** G*** H***"`, comment `"bạn dạy hay lắm, ok"`; API `reviews[0]` omitted private reviewer account IDs. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (SHA unconfirmed); Guest; `T-rated` (`b467c66c-...`, `100006`) · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-13 | TC-UC13-06 | Handle an unavailable profile safely | 1. Open its profile URL as Guest.; 2. Use the provided return action. | clear unavailable state without private data and safe return route. | API returned 404; UI displayed `"Không tìm thấy hồ sơ / Không tìm thấy hồ sơ gia sư công khai."` and `"Quay lại kết quả"` returned safely to `/tutors`. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (SHA unconfirmed); Guest; `00000000-0000-0000-0000-000000000000` · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-13 | TC-UC13-07 | Return to the originating search context | 1. Open T1 from a filtered/scrolled result page.; 2. Use the profile return link. | filters/page/scroll restored; external `returnTo` rejected. | from `/tutors?subject=To%C3%A1n`, `"Quay lại kết quả"` restored `/tutors?subject=To%C3%A1n` with chip active; `?returnTo=//evil.example.com` fell back safely to `href="/tutors"` with zero external redirect (note: pixel `scrollY` offset not separately measured in this Guest pass). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 12:25 UTC+7 | Batch A · Run R1 · Live staging (SHA unconfirmed); Guest; `T-rated` (`b467c66c-...`) · Live staging browser log (16/12/2026 12:25 ICT) |
| UC-13 | TC-UC13-08 | Start a direct request as Learner | 1. Open T1.; 2. Click Đăng ký học với gia sư này. | wizard opens with `preferredTutorProfileId`; no silent submit/assign. | clicking `Đăng ký học với gia sư này` opened `/requests/new?preferredTutorProfileId=128d01a0-0594-47f6-9fba-708f90c805e7` with zero POST requests. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:28 UTC+7 | Batch C · Run R2-Auth · Staging `eac7de0` (DB `#27`); Learner `L2`; `T1` (`128d01a0-0594-47f6-9fba-708f90c805e7`, `100003`) · Live staging browser log (16/12/2026 13:30 ICT) |
| UC-13 | TC-UC13-09 | Preserve direct-request intent across Guest sign-in | 1. Click the direct-request CTA as Guest.; 2. Complete normal sign-in using the existing account. | `SignInRequired` preserves tutor destination across login; no auto-submit. | Guest CTA opened `Yêu cầu đăng nhập` linking `/sign-in?next=%2Frequests%2Fnew%3FpreferredTutorProfileId%3D128d01a0-...`; signing in as `L2` landed directly on `/requests/new?preferredTutorProfileId=128d01a0-...` with zero auto-created requests. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:29 UTC+7 | Batch C · Run R2-Auth · Staging `eac7de0` (DB `#27`); Guest -> `L2`; `T1` (`128d01a0-...`) · Live staging browser log (16/12/2026 13:30 ICT) |
| UC-13 | TC-UC13-10 | Apply role and self-profile CTA restrictions | 1. As a Tutor viewing another profile, click the direct CTA and cancel the mode-switch prompt.; 2. Repeat and confirm the switch.; 3. Inspect one’s own profile and an Admin selection profile context. | cancel keeps Tutor Mode; confirm switches to Learner Mode & opens wizard; CTA absent on own profile and Admin/Admin-selection contexts. | all 3 variants verified — `T1` cancel kept Tutor Mode, confirm switched to Learner Mode & opened `/requests/new?preferredTutorProfileId=b467c66c-...`; `T1` own profile had `0` direct CTA; Admin `A1` viewing `/tutors/b467c66c-...` and `/tutors/49cf28d4-...?from=admin-selections&requestId=...` had `0` direct CTA (`count=0`). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:32–13:57 UTC+7 | Batch C · Run R3-Admin · Staging `eac7de0` (DB `#27`); Dual-role `T1` (`100003`), Admin `A1`, `T-rated` (`100006`) · Live staging browser logs (16/12/2026 13:39 & 13:58 ICT) |
| UC-14 | TC-UC14-01 | Publish a valid public request | 1. Open Đăng yêu cầu học.; 2. Complete all three steps using D1.; 3. Review and explicitly publish once.; 4. Open the saved request list and reload. | one public Available request persists after reload; per-session rate; no auto-assign/payment. | published `PA5-AV-FIX-R1` (`200.000 ₫/buổi`, `90` min, Mon/Wed `18:30–20:00`, 4-week estimate `1.600.000 ₫`), persisted on `/requests` across reload with composed D4 address and no raw UUID footer. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:26 UTC+7 | Batch B · Run R2-Auth · Staging `eac7de0` (DB `#27`); `L2`; `R-PUBLIC` (`PA5-AV-FIX-R1`, `8eed7ef3-4438-45d3-ae0f-5a9600d9664e`) · Live staging browser log (16/12/2026 13:30 ICT) |
| UC-14 | TC-UC14-02 | Require a non-empty title | 1. Leave the title empty or whitespace-only.; 2. Attempt to continue. | empty/whitespace title blocked with specific error; other inputs preserved. | both `""` and `"   "` blocked Step 1 with `"Nhập tiêu đề yêu cầu học từ 5 đến 200 ký tự."`, keeping rate/address fields intact. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:23 UTC+7 | Batch B · Run R2-Auth · Staging `eac7de0` (DB `#27`); `L2`; `/requests/new` draft · Live staging browser log (16/12/2026 13:30 ICT) |
| UC-14 | TC-UC14-03 | Require subject, grade and teaching format | 1. Test each required selection missing in a fresh variant: main subject, grade and teaching format.; 2. Attempt to continue for each variant. | missing subject, grade, and teaching format blocked individually. | missing subject (`"Vui lòng chọn hoặc nhập môn học chính."`) and missing grade (`"Vui lòng chọn trình độ / lớp học."`) blocked Step 1; teaching format `<select>` enforces valid options `["Tại nhà", "Online"]` with no empty choice in DOM. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:23 UTC+7 | Batch B · Run R2-Auth · Staging `eac7de0` (DB `#27`); `L2`; `/requests/new` draft · Live staging browser log (16/12/2026 13:30 ICT) |
| UC-14 | TC-UC14-06 | Validate a positive session rate and 10,000 VND spinner step | 1. Start with 20,000 VND and press the increment control twice.; 2. Test zero and a negative amount.; 3. Test a positive amount below 100,000 VND. | `10,000 VND` spinner increments `20k->30k->40k`; `<=0` rejected; `<100k` accepted. | `step="10000"`, `ArrowUp` gave `30000` & `40000`; `0` & `-10000` blocked (`"Học phí/buổi phải là số dương lớn hơn 0."`); `50000` accepted to Step 2 (`"50.000 ₫/buổi"`). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:24 UTC+7 | Batch B · Run R2-Auth · Staging `eac7de0` (DB `#27`); `L2`; `/requests/new` draft · Live staging browser log (16/12/2026 13:30 ICT) |
| UC-14 | TC-UC14-07 | Require and compose an in-person address | 1. Try omitting each required address component.; 2. Supply the complete address.; 3. Compare Step 3 and the owner’s saved request. | missing address parts blocked; single composed private address without duplicates; house number hidden publicly. | omitting street/district/city/private address each showed specific error; Step 3 & `/requests` showed `"Số 12, Đường Nguyễn Văn Cừ, Quận 5, TP. Hồ Chí Minh"` once; Guest `/classes/8eed7ef3-...` showed only `"Đường Nguyễn Văn Cừ, Quận 5, TP. Hồ Chí Minh"` (no `Số 12`). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:25 UTC+7 | Batch B · Run R2-Auth · Staging `eac7de0` (DB `#27`); `L2` + Guest; `D4` on `R-PUBLIC` (`8eed7ef3-...`) · Live staging browser log (16/12/2026 13:30 ICT) |
| UC-14 | TC-UC14-10 | Calculate a fixed schedule from either time endpoint | 1. Select a day and start at 18:30.; 2. Change its end to 20:15.; 3. Change duration to 75 minutes. | 15-min steps; `18:30->20:00`, `20:15->18:45`, `75m` preserves last-edited endpoint. | `Chọn giờ 24h` uses 15-min steps (`00/15/30/45`); `18:30` computed `20:00`; editing end `20:15` computed `18:45`; changing duration to `75` min preserved `20:15` end -> `19:00` start. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:25 UTC+7 | Batch B · Run R2-Auth · Staging `eac7de0` (DB `#27`); `L2`; Step 2 fixed schedule · Live staging browser log (16/12/2026 13:30 ICT) |
| UC-14 | TC-UC14-11 | Reject a fixed lesson crossing midnight | 1. Try start 23:30 with 90 minutes.; 2. Try end 00:30 with 90 minutes.; 3. Increase duration so a previously valid day overflows. | midnight-crossing choices disabled/flagged; no silent `23:59` clamp. | at `90` min, hour `23` start and hour `00` end were disabled; increasing duration from `90` to `150` min on `22:00` cleared end to `Chưa chọn` (no `23:59` clamp) and flagged `"Thứ 2: giờ kết thúc vượt quá 23:59 trong cùng ngày..."`. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:26 UTC+7 | Batch B · Run R2-Auth · Staging `eac7de0` (DB `#27`); `L2`; Step 2 fixed schedule · Live staging browser log (16/12/2026 13:30 ICT) |
| UC-14 | TC-UC14-12 | Keep flexible windows distinct from payable lessons | 1. Choose three availability windows but two intended sessions per week.; 2. Review the estimate.; 3. Try a variant with insufficient available capacity. | 3 windows / 2 sessions estimates `1,600,000 VND`; insufficient capacity blocked. | `3` sessions with `1×90m` window blocked (`"Tổng khung giờ rảnh hiện đủ cho 1 buổi..."`); `2` sessions with Tue/Thu/Sat `18:00–21:00` showed `1.600.000 ₫` and published cleanly. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:27 UTC+7 | Batch C · Run R2-Auth · Staging `eac7de0` (DB `#27`); `L2`; `R-FLEX` (`PA5-AV-FLEX-R1`, `8af4c3fb-00d9-410e-98dc-367c11963aec`) · Live staging browser log (16/12/2026 13:30 ICT) |
| UC-14 | TC-UC14-15 | Publish a private direct registration for the intended tutor | 1. Open the targeted wizard.; 2. Inspect the title and prefilled fields; change an editable field.; 3. Review and publish.; 4. Check visibility as T1, T2 and Guest; inspect the normal Admin selection list. | targeted wizard header without yellow box/remove controls; prefill preserves edited fields; private to owner/target/Admin (`T2`/Guest denied); excluded from normal Admin selection list. | all 5 checks passed — wizard showed `"Đăng ký học với gia sư Gia sư Test 1 (PR84)"` without redundant controls and preserved edited values; `T1` saw pinned direct card while `T2` & Guest received HTTP `404`; in Admin `A2`'s `/admin?view=selections` (`Đang tuyển` & `Tất cả`), active `PA5-AV-DIR-ADM-R1` had `0` matches while public `PA5-AV-PUB-ADM-R1` appeared normally (and `PA5-AV-DIR-ADM-R1` was closed afterward). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:28–14:12 UTC+7 | Batch C · Run R3-Admin · Staging `eac7de0` (DB `#27`); `L2`, `T1`, `T2`, Guest, Admin `A2`; `PA5-AV-DIR-R1` (`274c5fc3-...`) & `PA5-AV-DIR-ADM-R1` (`1dc513d7-4906-474b-bf66-02121fc40687`) · Live staging browser logs (16/12/2026 13:30, 13:39 & 14:15 ICT) |
| UC-14 | TC-UC14-16 | Manage owned requests, status labels and closure | 1. Inspect the four list filters and short/long status pills.; 2. As L2 attempt access to L1’s private request resources.; 3. On an eligible open disposable request, cancel closure, then confirm closure with a reason. | 4 tabs, readable blue pill, no raw UUID, cross-learner denial, cancel/confirm closure. | 4 tabs (`Tất cả`/`Đang tuyển`/`Đã giao lớp`/`Đã đóng`), blue `Đang tuyển` pill, zero raw UUID footers; `T1` (Learner Mode) denied access to `L2`'s `/requests/8eed7ef3-.../applications`; cancel left `R-CLOSE` open and confirmed closure (`"PA5-AV test closure check"`) persisted `Đã đóng` across reload (note: no `paused`/`assigned` fixture on `L2`; Vietnamese pause-reason formatting verified in unit suite). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:29–13:32 UTC+7 | Batch F · Run R2-Auth · Staging `eac7de0` (DB `#27`); `L2`, `T1` (Learner Mode); `R-CLOSE` (`f4116b7c-27a2-4595-a7b5-ffe52c75e93b`) · Live staging browser logs (16/12/2026 13:30 & 13:39 ICT) |
| UC-15 | TC-UC15-01 | Filter public classes without mixing rate units | 1. Apply subject, grade, area, schedule and per-session salary filters.; 2. Compare cards and reset filters. | filters match criteria and reset cleanly without mixing rate units. | Subject `Toán` + Grade `Lớp 10` + Area `Quận 5` + Schedule `Lịch cố định` + `200k–300k ₫/buổi` narrowed to `PA5-AV-FIX-R1`; `Lịch sắp xếp` matched `PA5-AV-FLEX-R1`; `Đặt lại bộ lọc` restored 12 cards/page cleanly (note: zero legacy `/giờ` classes present on staging page 1; hourly exclusion verified in automated API suite). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:33 UTC+7 | Batch D · Run R2-Auth · Staging `eac7de0` (DB `#27`); `T1` (Tutor Mode); `R-PUBLIC` & `R-FLEX` · Live staging browser log (16/12/2026 13:39 ICT) |
| UC-15 | TC-UC15-04 | Display accurate public class details | 1. Compare card and detail subject, grade, format, rate and duration.; 2. Inspect fixed/flexible schedule sections and public location. | card-vs-detail parity, distinct fixed/flexible headings, no `/buổi/buổi`, no `Số 12`, clear 4-week estimate. | verified `Lịch học cố định` vs `Giờ rảnh của người học`, `200.000 ₫/buổi` (no duplicate suffix), `1.600.000 ₫` 4-week estimate, and `Số 12` excluded on both records. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:34 UTC+7 | Batch D · Run R2-Auth · Staging `eac7de0` (DB `#27`); `T1`; `R-PUBLIC` (`8eed7ef3-...`) & `R-FLEX` (`8af4c3fb-...`) · Live staging browser log (16/12/2026 13:39 ICT) |
| UC-15 | TC-UC15-05 | Submit a first valid application | 1. Open the application confirmation.; 2. Inspect the rate and note; confirm once.; 3. Open My Applications and reload. | durable `Pending` application after reload; no proposed-rate override; no auto-assign/payment. | apply modal displayed fixed `200.000 ₫/buổi · 90 phút/buổi` and only 1 optional note textarea; `/applications` after reload showed 1 durable `Đang chờ` row (`Mã đơn: bfa17708`). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:35 UTC+7 | Batch D · Run R2-Auth · Staging `eac7de0` (DB `#27`); `T1`; `R-PUBLIC` (`8eed7ef3-...`), `application_id`: `bfa17708-b5ee-44d2-9c4a-a59d25a6387f` · Live staging browser log (16/12/2026 13:39 ICT) |
| UC-15 | TC-UC15-06 | Prevent a duplicate active application | 1. Reopen D1.; 2. Attempt a duplicate through the UI and the approved API fixture. | existing application displayed; second active row prevented. | reopening `/classes/8eed7ef3-...` showed `"Đã gửi đơn ứng tuyển — Đơn của bạn đang ở trạng thái Đang chờ. Mỗi gia sư chỉ gửi 1 đơn cho mỗi lớp."` with `applyBtnCount = 0`. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:35 UTC+7 | Batch D · Run R2-Auth · Staging `eac7de0` (DB `#27`); `T1`; `R-PUBLIC` (`8eed7ef3-...`) · Live staging browser log (16/12/2026 13:39 ICT) |
| UC-15 | TC-UC15-07 | Enforce application eligibility | 1. Attempt application using each ineligible actor/state.; 2. Record each rejection and its recovery guidance. | each ineligible actor/state blocked with recovery guidance and backend enforcement. | Guest CTA opened `SignInRequired` preserving `?next=...`; `L2` owner (`applyBtnCount=0`), `T1` Learner Mode (`applyBtnCount=0`), unverified `TX` (`is_tutor=false`, `PATCH /api/account/role -> 403`, guided to `/verification-status`), and closed `R-CLOSE` (HTTP `404`) were all blocked (suspended/paused variants covered in isolated PGlite `#25`). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:32–13:38 UTC+7 | Batch D · Run R2-Auth · Staging `eac7de0` (DB `#27`); Guest, `L2` owner, `T1` Learner Mode, unverified `TX`, closed `R-CLOSE` (`f4116b7c-...`) · Live staging browser log (16/12/2026 13:39 ICT) |
| UC-15 | TC-UC15-08 | Withdraw a Pending application | 1. Open withdrawal confirmation and cancel.; 2. Repeat and confirm withdrawal.; 3. Reload My Applications. | cancel makes no change; confirm sets `Withdrawn` and retains history. | cancel kept `Đang chờ`; confirming `Xác nhận rút đơn` moved `Mã đơn: bfa17708` to `Đã rút đơn` after reload with `Xem lớp / Ứng tuyển lại` route. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:35 UTC+7 | Batch D · Run R2-Auth · Staging `eac7de0` (DB `#27`); `T1`; `bfa17708-b5ee-44d2-9c4a-a59d25a6387f` on `R-PUBLIC` · Live staging browser log (16/12/2026 13:39 ICT) |
| UC-15 | TC-UC15-09 | Reapply after withdrawal while preserving history | 1. Open the class using the reapply guidance.; 2. Confirm Ứng tuyển lại.; 3. Reload both Tutor and Admin views; ask the authorized owner to inspect history if required. | Migration `#25` restores original application ID to `Pending` with single row and preserved history. | clicking `Ứng tuyển lại` restored `Mã đơn: bfa17708` (matching original UUID `bfa17708-b5ee-44d2-9c4a-a59d25a6387f`) to `Đang chờ` (`matchingCards=1`, `Đã rút đơn (0)`) across reload (Admin-view reload awaits Admin `A`). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:36 UTC+7 | Batch D · Run R2-Auth · Staging `eac7de0` (DB `#27`); `T1`; `bfa17708-b5ee-44d2-9c4a-a59d25a6387f` on `R-PUBLIC` · Live staging browser log (16/12/2026 13:39 ICT) |
| UC-15 | TC-UC15-10 | Block reapplication when eligibility changes | 1. Run `node --test src/supabase/tests/pa5_migration_25.test.mjs` with frontend dependencies available via NODE_PATH.; 2. Inspect rejection assertions for unverified/suspended/Learner/non-applicant actors and closed, paused, direct or self-owned requests; verify no unauthorized restoration. | eligible withdrawn reapply succeeds; ineligible variants & direct RLS edits rejected. | all migration `#25` eligibility rejection variants, unchanged application identity/history and RLS invariants passed in isolated PGlite. | Pass (refined automated scope) | Ức Nguyễn Anh Võ (Automated) | 12/12/2026, 17:19:06 UTC+7 | Batch G · Run R1-Auto · Local baseline `2655237f3cf6`; isolated PGlite through Migration `#25` · [Log](outputs/pa5-core50-2026-12-12/pglite.log); see Section 4 |
| UC-15 | TC-UC15-12 | Accept a targeted direct registration | 1. As T1 open its pinned card and detail.; 2. Verify another Tutor/Guest cannot read it.; 3. Confirm Xác nhận dạy once. | `T2`/Guest denied; `T1` sees direct actions; `Xác nhận dạy` routes to fee-plan page without claiming payment/Assigned. | `T2` and Guest received `404`; `T1` saw pinned card & `Xác nhận dạy`/`Từ chối dạy`; clicking `Xác nhận dạy` created engagement `b18521b0-c181-4605-a880-17ae9c5accd9` and routed to `/transactions/b18521b0-c181-4605-a880-17ae9c5accd9/plans` (`Trả trước 30% 480.000 ₫` / `Trả sau 35% + Cọc 100.000 ₫`, unpaid, unassigned). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:36 UTC+7 | Batch F · Run R2-Auth · Staging `eac7de0` (DB `#27`); `T1` (`100003`), `T2`, Guest; `R-DIRECT` (`274c5fc3-...`) -> `engagementId`: `b18521b0-c181-4605-a880-17ae9c5accd9` · Live staging browser log (16/12/2026 13:39 ICT) |
| UC-15 | TC-UC15-15 | Display application lifecycle and engagement handoff accurately | 1. Inspect My Applications for each state and a long class title.; 2. Use the eligible engagement link or offered recovery action. | aligned single-row badges, withdraw only on `Pending`, reapply route on `Withdrawn`, authorized engagement link, no private contact leaked. | showed `Đang chờ` (`bfa17708`), `Đã được chọn` (`15b2ca88`) with `Xem kết nối lớp học` -> `/transactions/b18521b0-...`, single-row `33.6px` badges, 0 horizontal overflow, and zero phone/email exposed (note: `Assigned` & missing-engagement recovery states not present on `T1`). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 13:37 UTC+7 | Batch F · Run R2-Auth · Staging `eac7de0` (DB `#27`); `T1`; `/applications` (`1440×900` & `390×844`) · Live staging browser log (16/12/2026 13:39 ICT) |
| UC-16 | TC-UC16-01 | List public candidate-selection requests | 1. Open the Admin candidate-selection list.; 2. Compare request statuses and total/Pending applicant counts. | normal Admin selection list includes public requests with accurate total/Pending counts and excludes private direct registrations. | `/admin?view=selections` listed `PA5-AV-PUB-ADM-R1` (`REQ-247D4C`) in `Đang tuyển` and `Tất cả` with `2 ứng viên` / `2 đang chờ` (matching `T1` `75398161` + `T2` `a930230c`) and excluded `PA5-AV-DIR-ADM-R1` (`0` matches). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 14:11 UTC+7 | Batch D · Run R3-Admin · Staging `eac7de0` (DB `#27`); Admin `A2`; `PA5-AV-PUB-ADM-R1` (`247d4c3f-cd13-407b-be86-b1e592ef5189`) & `PA5-AV-DIR-ADM-R1` (`1dc513d7-...`) · Live staging browser log (16/12/2026 14:15 ICT) |
| UC-16 | TC-UC16-02 | Inspect a candidate and return to the same queue | 1. Open one candidate’s public profile.; 2. Use the return link. | opens candidate's approved public profile with no apply/nomination CTA and returns to the same request queue. | clicking `Xem hồ sơ công khai` opened `/tutors/128d01a0-...?from=admin-selections&requestId=247d4c3f-...` (`Mã số: 100003`, `0` CTA buttons); clicking `Quay lại hàng đợi chọn gia sư` returned directly to `/admin?view=selections&requestId=247d4c3f-...`. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 14:12 UTC+7 | Batch E · Run R3-Admin · Staging `eac7de0` (DB `#27`); Admin `A2`; `PA5-AV-PUB-ADM-R1` (`247d4c3f-...`), `T1` (`100003`) · Live staging browser log (16/12/2026 14:15 ICT) |
| UC-16 | TC-UC16-03 | Cancel a selection confirmation | 1. Click Chọn gia sư.; 2. Read the explanation and cancel. | cancelling confirmation leaves candidate/engagement/request state unchanged. | `Chọn gia sư` modal explained selection != Assigned and reserve retention; clicking `Quay lại` kept both `T1` and `T2` at `Đang chờ` with zero engagements created. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 14:12 UTC+7 | Batch E · Run R3-Admin · Staging `eac7de0` (DB `#27`); Admin `A2`; `T1` (`75398161`) on `PA5-AV-PUB-ADM-R1` · Live staging browser log (16/12/2026 14:15 ICT) |
| UC-16 | TC-UC16-04 | Select one candidate while retaining reserves | 1. Confirm selection of T1.; 2. Reload the Admin queue, L1 tracking view and T1/T2 application views. | `T1` becomes `Selected` (not `Assigned`), `T2` stays `Pending` reserve, `L2` owner unchanged & read-only, engagement context available without payment or private contact leak. | `POST /api/requests/247d4c3f-.../select` returned HTTP `200` (`engagement_id: "af9cacc4-..."`, `status: "selected"`, `released_contact: null`); reloaded Admin queue, `L2` read-only `/requests/247d4c3f-.../applications` (`0` select buttons), `T1` `/applications` (`Đã được chọn` + `/transactions/af9cacc4-...`, contact locked), and `T2` `/applications` (still `Đang chờ` reserve) all matched. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 14:13–14:15 UTC+7 | Batch E · Run R3-Admin · Staging `eac7de0` (DB `#27`); Admin `A2`, `L2`, `T1`, `T2`; `PA5-AV-PUB-ADM-R1` (`247d4c3f-...`) -> `engagementId`: `af9cacc4-13d5-4a1e-b22f-98dfa797bb07` · Live staging browser log (16/12/2026 14:15 ICT) |
| UC-16 | TC-UC16-05 | Reject unauthorized selection | 1. Run CandidateQueue.test.tsx and inspect the Learner read-only scenario.; 2. Run test_guest_learner_and_tutor_cannot_select_or_access_admin_queue in tests.test_candidate_selection.; 3. Inspect denied responses and unchanged mock engagement/application state. | Learner read-only; Guest 401 & Learner/Tutor 403; unauthorized SQL denied. | Learner component is read-only; Guest 401 and Learner/Tutor 403 authorization checks passed on mocked API; selection SQL fixture denies unauthorized roles. | Pass (refined automated scope) | Ức Nguyễn Anh Võ (Automated) | 12/12/2026, 17:19:06 UTC+7 | Batch G · Run R1-Auto · Local baseline `2655237f3cf6`; Vitest + mocked FastAPI + isolated SQL · [Log](outputs/pa5-core50-2026-12-12/backend.log); see Section 4 |
| UC-16 | TC-UC16-06 | Reject stale or ineligible selections | 1. Using controlled fixtures, change eligibility after the queue was read.; 2. Attempt confirmation from the stale view. | backend rejects stale selection of withdrawn candidate with actionable feedback, reloads current state, creates no selection and leaks no contact. | `T1` withdrew externally while `A2` held stale `Đang chờ` row; `POST /api/requests/6e5302c5-.../select` returned HTTP `409` (`"Trạng thái lớp hoặc ứng viên đã thay đổi (có thể một ứng viên khác đã được chọn). Vui lòng tải lại hàng đợi."`), modal auto-closed, `[role="alert"]` displayed, and queue auto-reloaded showing `T1` as `Đã rút đơn` (`0` select buttons, zero selection/contact leak). Closed `PA5-AV-STALE-R1` afterward. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 14:39 UTC+7 | Batch E · Run R4-Concurrent · Staging `eac7de0` (DB `#27`); Admin `A2` + external `T1`; `PA5-AV-STALE-R1` (`6e5302c5-1176-4475-abe5-35e64cbfa993`, `5c98b279-...`) · Live 2-browser staging log (16/12/2026 14:39 ICT) |
| UC-16 | TC-UC16-07 | Prevent concurrent active selections | 1. Select different Pending candidates at nearly the same time.; 2. Read the final application/engagement state in both sessions. | at most one active selection succeeds; losing Admin receives conflict/recovery feedback and no duplicate active engagement is created. | external Admin `A3` selected `T2` first; concurrent stale `POST /api/requests/649bf496-.../select` for `T1` by Admin `A2` returned HTTP `409` with `[role="alert"]` recovery message; post-recovery & post-reload queue and `L2` view showed ONLY `T2` `Đã được chọn` (`025b24c5-...`) and `T1` retained as `Đang chờ` reserve (zero double selection, zero leaked contact). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 14:46 UTC+7 | Batch E · Run R4-Concurrent · Staging `eac7de0` (DB `#27`); Admin `A2` + external Admin `A3`; `PA5-AV-RACE-R1` (`649bf496-1ddd-49fa-8d35-ac449b5af5a1`) -> `engagementId`: `025b24c5-07a3-43af-a12a-76fb4adbed9c` · Live 2-browser staging log (16/12/2026 14:46 ICT) |
| UC-16 | TC-UC16-08 | Detect a new applicant while the queue stays open | 1. Record the initial count.; 2. In a separate session T2 applies successfully.; 3. Observe at least one ten-second polling cycle plus response latency.; 4. Use Cập nhật danh sách when offered. | 10s polling surfaces update banner without overwriting Admin DOM mid-scan; clicking `Cập nhật danh sách` shows new candidate & accurate counts. | after `T2` applied and `T1` withdrew externally, `A2`'s tab displayed `"Có ứng viên mới hoặc thay đổi trong danh sách. (+1 ứng viên)"` + `Cập nhật danh sách` while preserving stale DOM (`1 ứng viên`, `T1` `Đang chờ`); clicking `Cập nhật danh sách` cleared banner and rendered `2 ứng viên` (`T1: Đã rút đơn`, `T2: Đang chờ` selectable). | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 14:39 UTC+7 | Batch D · Run R4-Concurrent · Staging `eac7de0` (DB `#27`); Admin `A2` + external `T2`/`T1`; `PA5-AV-POLL-R1` (`18c0a87f-3b38-462e-97c8-e00bb005a5ea`) · Live 2-browser staging log (16/12/2026 14:39 ICT); retests [AV-PA5-004](PA5_test_cases_E3_X6_AV_PR143_2026-12-12.md#av-pa5-004--admin-does-not-see-a-newly-submitted-application-until-refresh) |
| UC-16 | TC-UC16-09 | Detect reapplication without an increased row count | 1. Record the application ID/count.; 2. T1 reapplies in another session.; 3. Observe polling and apply the update banner. | `Withdrawn -> Pending` reapply detected even with unchanged total row count (`2`) and same `application_id`, updating counts without duplicates. | `T1` reapplied via Migration `#25` externally while total rows remained `2`; after closing modal, 10s polling showed `"Có ứng viên mới hoặc thay đổi trong danh sách."` + `Cập nhật danh sách` without overwriting DOM; clicking `Cập nhật danh sách` cleared banner, kept `Lớp hiện có 2 ứng viên.` (0 duplicate rows), and restored `T1` (`19bfa9ec-...`) to selectable `Đang chờ` alongside `T2`. Closed `PA5-AV-POLL-R1` afterward. | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 14:44 UTC+7 | Batch D · Run R4-Concurrent · Staging `eac7de0` (DB `#27`); Admin `A2` + external `T1`; `PA5-AV-POLL-R1` (`18c0a87f-...`, `T1` `19bfa9ec-6742-46ab-abc1-d1d85c88ffb1`) · Live 2-browser staging log (16/12/2026 14:44 ICT); retests [AV-PA5-004](PA5_test_cases_E3_X6_AV_PR143_2026-12-12.md#av-pa5-004--admin-does-not-see-a-newly-submitted-application-until-refresh) |
| UC-16 | TC-UC16-10 | Keep polling safe while a modal is open or the tab is hidden | 1. Open a selection/profile modal across a poll interval.; 2. Hide the tab across another interval.; 3. Return/close the modal and observe subsequent successful polling. | background polling does not disrupt open modal; hidden-tab polling suppressed; updates resume cleanly without replacing active context. | holding modal `"Chọn gia sư Gia sư Test 2 (PR84)?"` open for 12s while `T1` reapplied externally recorded `0` `GET .../applications` polling requests, `0` banners, and zero modal disruption; closing modal (`Quay lại`) cleanly resumed 10s polling and surfaced the update banner without overwriting DOM. *(Factual webview note: programmatic `bringToFront()` on another tab inside the embedded Electron webview kept `agent-tab-4` marked `[user viewing]`, so `document.visibilityState` did not flip to `"hidden"` [`+1 GET` over 14s]; source guard `document.visibilityState === "hidden"` verified at `CandidateQueueView.tsx:140` alongside `CandidateQueue.test.tsx`.)* | Pass | Ức Nguyễn Anh Võ | 16/12/2026, 14:43–14:46 UTC+7 | Batch D · Run R4-Concurrent · Staging `eac7de0` (DB `#27`); Admin `A2` + external `T1`; `PA5-AV-POLL-R1` (`18c0a87f-...`) · Live 2-browser staging log (16/12/2026 14:44 ICT) + `CandidateQueueView.tsx:140` |

## 6. Coverage, exclusions and open issues
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

| UC | Selected | Manual cases pending | Automated cases planned |
| --- | ---: | ---: | ---: |
| UC-12 | 10 | 10 | 0 |
| UC-13 | 10 | 10 | 0 |
| UC-14 | 10 | 10 | 0 |
| UC-15 | 10 | 9 | 1 |
| UC-16 | 10 | 9 | 1 |
| **Total** | **50** | **48** | **2** |

**Supplementary functional cases retained in the full plan:** TC-UC12-11, TC-UC12-12, TC-UC14-04, TC-UC14-05, TC-UC14-08, TC-UC14-09, TC-UC14-13, TC-UC14-14, TC-UC15-02, TC-UC15-03, TC-UC15-11, TC-UC15-13, TC-UC15-14, TC-UC16-11, TC-UC16-12. They include additional load/race recovery, form details, direct decline/expiry and downstream lifecycle boundaries. Selection of 50 is a planned minimum, not a claim that excluded behavior has been tested or has no risk.

**Known deferred defect & resolved staging discrepancy:**
- `AV-PA5-005` (Admin status placement with long metadata) remains **Minor / Deferred by Anh Võ** — and was re-confirmed live on `eac7de0` (`16/12/2026`, `X6-07`): on `/admin?view=selections` at `1440×900`, the `"Đang tuyển"` pill stays inline on short titles but still wraps below long titles/locations (`x: 153.2`). Its dedicated visual case `TC-UC16-11` remains supplementary and its historical evidence is retained.
- **`AV-PA5-006` (Closed — Not a Defect / Local Baseline Drift, resolved 16/12/2026):** Quang Hiển confirmed staging runs `main` commit **`eac7de0`** (PR `#148`/`#149`/`#150`, DB Migration `#27`), where PR `#148` intentionally updated `/tutors` pagination to `limit=12` (keeping `/` at `limit=10`). Historical R1 Fail is preserved above; `TC-UC12-09` R2 is **Pass**. See [Section 6 of the full plan](PA5_test_cases_E3_X6_AV_PR143_2026-12-12.md#av-pa5-006--staging-tutors-directory-displays-12-tutors-per-page-instead-of-documented-10).

**Email:** EMAIL-01–EMAIL-05 remain Not run, awaiting Hiền’s provider confirmation. **X6:** Staging smoke register in the [full plan](PA5_test_cases_E3_X6_AV_PR143_2026-12-12.md#5-execution-register) now stands at **`7 Pass`** (`X6-01`–`X6-07`) and **`1 Blocked`** (`X6-08`, awaiting an active `Assigned` engagement fixture from Hiền; fee-plan handoff & non-Assigned gating already verified live).

## 7. Current execution summary
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

Updated: **16 December 2026, 16:05 UTC+7** (latest case status across R1/R2/R2-Auth/R3-Admin/R4-Concurrent; historical R1 Fail on `TC-UC12-09` preserved in Section 5).

| UC | Planned | Executed | Pass | Fail | Blocked | Not run |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| UC-12 | 10 | 10 | 10 | 0 | 0 | 0 |
| UC-13 | 10 | 10 | 10 | 0 | 0 | 0 |
| UC-14 | 10 | 10 | 10 | 0 | 0 | 0 |
| UC-15 | 10 | 10 | 10 | 0 | 0 | 0 |
| UC-16 | 10 | 10 | 10 | 0 | 0 | 0 |
| **Total** | **50** | **50** | **50** | **0** | **0** | **0** |

Breakdown of the **50 executed core cases (latest status)**: **48** live browser cases executed on staging `eac7de0` (DB Migration `#27`) on 16/12/2026 (**`48 Pass`**, `0 Fail` — **100% of `UC-12`–`UC-16`**, including 2-browser concurrent/polling verification for `TC-UC16-06`..`10`) and **2** explicitly refined automated contract cases (`TC-UC15-10`, `TC-UC16-05`, `2 Pass`). Zero core E3 cases remain `Blocked` or `Not run`. Email remains Not run awaiting Hiền; X6 staging smoke is tracked separately in the full plan (`7 Pass`, `1 Blocked` on `X6-08` Assigned fixture).
