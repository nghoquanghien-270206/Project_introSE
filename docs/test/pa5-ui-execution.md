# PA5 UI regression execution
> **Author:** TutorBridge team | **Reviewer:** TutorBridge team | **Editor:** TutorBridge team

Executed on 2026-12-14 with local fixtures. The component tests use Vitest. Browser checks use Edge, local application servers and simulated services. The standalone prototype has its own evidence below. These tests do not send a payment, submit a real identity document or contact anyone.

## Test plan and evidence
> **Author:** TutorBridge team | **Reviewer:** TutorBridge team | **Editor:** TutorBridge team

The TutorBridge team maintains the fixtures, runs these checks and retests defects against the same inputs. On 2026-12-14 the scope was search, publication, applications, fee settlement and refund administration, with additional verification and selection checks. Verify the expected result before closing a defect. Treat missing responses as uncertain rather than as success. The [use-case model](../analysis-and-design/use_case_model.md) defines the IDs. Payout-account checks under UC-22 cover the refund prerequisite shared with UC-18.

Run from `src/frontend` with project dependencies and Edge installed. Run the browser suites one at a time. The role-layout check also needs the local backend environment. The prototype command refreshes the screenshots and manifest.

| Check | Command | Result |
| --- | --- | --- |
| Components | `npm run test:components` | 178 passed in 16 files |
| Tuition rules | `npm run test:unit` | 13 passed |
| Insurance, account and fixture helpers | `node --test scripts/test-insurance-ui.test.mjs scripts/test-account-mutation.test.mjs scripts/test-home-integration-lifecycle.test.mjs` | 22 passed |
| Homepage integration | `npm run test:home-integration` | 9 passed |
| Request navigation | `npm run test:wizard-navigation` | 12 passed |
| Role layouts | `node scripts/verify-home-role-layout.mjs` | Four roles at seven widths, enlarged text at 390 and 1024 px, plus search on both routes at 320 px and 200% text |
| Standalone prototype | `npm run test:prototype` | Interaction checks passed, 23 desktop and mobile captures refreshed |

The production build generated 29 static pages. Edge reported no page or console errors in the role-layout run. An empty 200 response after an intercepted payout decision left both actions locked across reload. Selecting **Tất cả** showed the recorded verification with exactly one decision POST. The profile and editor both showed matching 1 px borders; canceling the editor left the profile unchanged.

The source scan found no pattern violations in 159 files. Eight rendered checks (home, directory, class board and sign-in page at 390 and 1440 px) reported twelve font or palette observations. Inter and the cream background are intentional design choices. TypeScript passed. The frontend lint run reported no errors and ten existing image-element warnings.

Manual assessment of the sampled screens: technical audit **16/20** and Nielsen heuristics **35/40**. No critical or high-priority issue remained in the tested paths. These are judgment scores, not automated accessibility certification. No screen reader, physical handset or field performance percentile was measured.

The case IDs below identify user-visible outcomes, not individual test functions. One test may check multiple outcomes. Do not add these counts to the suite totals.

| Case references | Evidence in `src/frontend` |
| --- | --- |
| UI-07, UI-15–23 | [Role layouts](../../src/frontend/scripts/verify-home-role-layout.mjs), [homepage](../../src/frontend/src/components/home/__tests__/HomePage.test.tsx), [tutor directory](../../src/frontend/src/components/tutors/__tests__/PublicTutorSearch.test.tsx) |
| UI-01–02, UI-24–31 | [Request wizard](../../src/frontend/src/components/requests/__tests__/RequestWizard.test.tsx), [navigation](../../src/frontend/scripts/verify-wizard-navigation.mjs) |
| UI-03–04, UI-08, UI-11, UI-32–37 | [Class board](../../src/frontend/src/components/classes/__tests__/ClassBoard.test.tsx), [applications](../../src/frontend/src/components/applications/__tests__/MyApplications.test.tsx) |
| UI-14, UI-38–46 | [Transactions and applications](../../src/frontend/src/components/__tests__/TransactionsAndApplications.test.tsx) |
| UI-05–06, UI-09, UI-47–53 | [Refund and dispute administration](../../src/frontend/src/components/__tests__/InsuranceSupportAndAdmin.test.tsx) |
| UI-10, UI-12–13 | [Verification status](../../src/frontend/src/components/tutors/__tests__/VerificationStatusView.test.tsx), [candidate queue](../../src/frontend/src/components/requests/__tests__/CandidateQueue.test.tsx) |

## Execution results
> **Author:** TutorBridge team | **Reviewer:** TutorBridge team | **Editor:** TutorBridge team

| Case | Use case | Preconditions | Steps | Expected | Actual | Date | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| UI-01 | UC-14 | Learner on step one | Type Lớp 9 in learner information and inspect its description | Privacy reminder persists | Linked reminder and fee hint present | 2026-12-14 | Pass |
| UI-02 | UC-14 | Valid online request at review | Publish with a delayed 503 then fail lookup twice | Lock publishing and retain the key and focus | One focused alert, two lookups with the same key, publish disabled | 2026-12-14 | Pass |
| UI-03 | UC-15 | Tutor at 390 px | Use Space to expand filters, choose first price range, collapse with Enter | Keep fee filter and count | Two visible selects, five expanded, one active secondary filter | 2026-12-14 | Pass |
| UI-04 | UC-15 | One pending application and one trial | Focus All, press Left, Right, End and Home then choose trial | Focus wraps and selected tab names panel | Focus returned to All, trial application shown with labelled panel | 2026-12-14 | Pass |
| UI-05 | UC-22 | Pending payout account | Verify, switch to ledger, resolve delayed success | No success notice or extra ledger fetch | No stale feedback, four calls including review | 2026-12-14 | Pass |
| UI-06 | UC-22 | Pending payout account | Verify, select verified accounts, return delayed 500 | No error on new list | No stale alert or extra fetch | 2026-12-14 | Pass |
| UI-07 | UC-12 | Six simulated portraits | Resize to 320, 390, 768, 1024, 1280, 1440 and 1920 px | All six fit at 3:4 | 48 × 64 or 72 × 96 px, contain sizing, no horizontal overflow | 2026-12-14 | Pass |
| UI-08 | UC-15 | Class list initially offline | Retry with a successful empty response | Zero appears only after success | Count absent on failure, zero after retry | 2026-12-14 | Pass |
| UI-09 | UC-22 | One pending account with a delayed approval | Verify, visit ledger, return to pending before success | Reconcile the visible list quietly | Pending row disappeared after the sixth call with no stale success | 2026-12-14 | Pass |
| UI-10 | UC-08 | Previous verification still loading | Switch accounts, fail new lookup, resolve old response, retry | Ignore old data and avoid redundant refresh | Three requests including explicit retry, no stale refresh | 2026-12-14 | Pass |
| UI-11 | UC-15 | Loaded class list | Select Tin học with no matching classes | Show a filter-specific message | Không có lớp phù hợp với bộ lọc displayed | 2026-12-14 | Pass |
| UI-12 | UC-16 | Opening queue slow | Choose Tất cả, resolve new list, reject first query | Latest result remains visible | No error from old filter | 2026-12-14 | Pass |
| UI-13 | UC-16 | Queue loaded | Focus Đang tuyển, press Right then Enter | Fetch only after activation | Focus changed without fetching, then one new request and a labelled panel | 2026-12-14 | Pass |
| UI-14 | UC-18 | Transaction list open | Focus first tab, press Left and Home | Wrap focus without changing selection | Last and first tabs focused in turn, All remained selected | 2026-12-14 | Pass |
| UI-15 | UC-12 | Guest on / and /tutors at 320 px | Enlarge text to 200%, focus search, press Down and Home on grade | Keep names visible and controls operable | Tên hoặc mã gia sư fit, Tất cả trình độ wrapped and keyboard selection matched the native option | 2026-12-14 | Pass |
| UI-16 | UC-12 | Six featured tutors on / | Filter to one match, then none | Keep the two counts distinct | Gia sư phù hợp changed from 1 to 0 while six featured links remained | 2026-12-14 | Pass |
| UI-17 | UC-12 | Directory with a draft keyword | Type Gia sư Lan and select Toán | Do not apply the draft implicitly | Keyword remained visible with a pending hint and no q in the URL | 2026-12-14 | Pass |
| UI-18 | UC-12 | Unsubmitted search text | Activate Tìm kiếm | Include the keyword in the results URL | The q parameter contained Gia sư Lan | 2026-12-14 | Pass |
| UI-19 | UC-12 | Offline directory | Load, fail and retry with an empty list | Show zero only after success | No zero during loading or error, then 0 kết quả | 2026-12-14 | Pass |
| UI-20 | UC-12 | Failed featured section with working directory | Retry only the featured section | Keep search results usable | Directory stayed visible and a featured link returned | 2026-12-14 | Pass |
| UI-21 | UC-12 | Empty featured and directory responses | Wait for both lists | Do not invent tutor profiles | No placeholder people appeared | 2026-12-14 | Pass |
| UI-22 | UC-12 | Unavailable portrait or name | Fail the image and test decomposed Vietnamese text and blank names | Use readable initials | Initials rendered, Đặng Thị Ánh yielded TÁ and a blank name yielded GS | 2026-12-14 | Pass |
| UI-23 | UC-12 | Directory with more than one page | Filter by subject, grade and area, then advance | Keep filters and page size | URL retained selections and the next query used a ten-record page | 2026-12-14 | Pass |
| UI-24 | UC-14 | Incomplete first step | Blur the title, correct it and continue | Describe the touched field, then all remaining errors | One invalid field on blur, linked errors on submission and the corrected title retained | 2026-12-14 | Pass |
| UI-25 | UC-14 | Draft with previous browser entry | Go back, continue editing, go back and discard | Keep the first draft, then navigate only once | History draft remained, then one traversal occurred | 2026-12-14 | Pass |
| UI-26 | UC-14 | Discard dialog over a draft | Dismiss with Escape, reopen and change account | Restore focus on dismissal and revoke the previous account’s draft | Focus returned, then the dialog and title cleared with no redirect | 2026-12-14 | Pass |
| UI-27 | UC-14 | In-person request | Clear city and leave learner and tutor details blank, then continue | Block all three omissions | City, learner information and tutor requirements each had an error | 2026-12-14 | Pass |
| UI-28 | UC-14 | Two weekly lessons at 250,000 ₫ each | Change the length to 120 minutes, then 400 and back to 90 | Recalculate anchored times and block overflow | Four-week estimate 2,000,000 ₫, invalid schedule blocked, valid times restored | 2026-12-14 | Pass |
| UI-29 | UC-14 | Publication in flight | Confirm leaving for the directory, then resolve the request | Ignore the late success | One publication call and only one navigation to /tutors | 2026-12-14 | Pass |
| UI-30 | UC-14 | Valid tutor profile for direct registration | Check prefill, review the recipient and send | Explain privacy and target the selected tutor | Physics, grade 11 and online prefilled, no public button, one targeted submission | 2026-12-14 | Pass |
| UI-31 | UC-14 | Unknown publication result | Copy the reference, then deny clipboard access and retry copy | Copy only the key or offer manual selection | Clipboard contained only the key, then a manual-copy hint appeared | 2026-12-14 | Pass |
| UI-32 | UC-15 | Session and legacy hourly listings | Inspect the public cards | Keep the supplied units and duration | 260,000 ₫ per session, 90 minutes and 200,000 ₫ per hour displayed separately | 2026-12-14 | Pass |
| UI-33 | UC-15 | Fixed and flexible listings | Compare the three projected incomes | Label a four-week estimate, not a monthly invoice | Estimates of 2,000,000, 2,400,000 and 1,760,000 ₫ appeared | 2026-12-14 | Pass |
| UI-34 | UC-15 | Guest on an open class | Apply and return from the prompt | Offer sign-in and registration with a return path | Prompt opened, sign-in linked back to the class and Quay lại closed it | 2026-12-14 | Pass |
| UI-35 | UC-15 | Verified tutor on a per-session class | Edit the note and confirm application | Keep the original pricing unit without bidding | Note submitted with null proposed rate and session unit | 2026-12-14 | Pass |
| UI-36 | UC-15 | Withdrawn application | Reapply, lose the response, then check status | Keep the edited note and prevent duplicate submission | Confirmation stayed disabled until the check showed a sent application | 2026-12-14 | Pass |
| UI-37 | UC-15 | Overlapping class searches | Choose Vật lý, complete the previous response late and open the class | Preserve the latest filter and list position | Only the newer result remained, URL updated and scroll position saved | 2026-12-14 | Pass |
| UI-38 | UC-18 | Payment plan ready | Double-click submit while the response is delayed | Lock plan choice and prevent a duplicate charge request | Controls disabled, one POST and one payment route for each plan tested | 2026-12-14 | Pass |
| UI-39 | UC-18 | Postpaid submission timed out | Return to plans, read inconclusive states, then match the original operation | Keep the lock until the exact operation matches | One POST, selected plan retained and a continuation link only after a match | 2026-12-14 | Pass |
| UI-40 | UC-18 | Quote conflict followed by a failed refresh | Try to continue, then reload plans | Do not reuse the stale offer | Continue was absent until a successful refresh returned the available offer | 2026-12-14 | Pass |
| UI-41 | UC-18 | Pending operation from an earlier session | Start a new authenticated session | Do not inherit previous payment state | Continue enabled and no old status action | 2026-12-14 | Pass |
| UI-42 | UC-18 | Ambiguous fee response | Return 408, 503 or an empty 200 and then read a cancellation | Do not redirect into a canceled payment | Continue removed and no navigation | 2026-12-14 | Pass |
| UI-43 | UC-18 | Changed quote | Return a conflict, explicitly accept the new amount, then expire the offer | Require a new operation for the new quote | New identifier with 630,000 ₫, no action after expiry | 2026-12-14 | Pass |
| UI-44 | UC-18 | Payment window expired | Open the plan selector after 24 hours | Explain the expiry and prevent QR creation | Expiry alert shown without the payment button | 2026-12-14 | Pass |
| UI-45 | UC-18 | Unpaid QR session | Wait for expiry and choose Tạo mã QR mới | Generate a fresh operation only on request | A second session used a different identifier | 2026-12-14 | Pass |
| UI-46 | UC-18 | Postpaid deposit awaiting confirmation | Advance the clock four seconds, then one more | Poll at five seconds and stop once matched | No early poll, one status read and a confirmation without QR or countdown | 2026-12-14 | Pass |
| UI-47 | UC-22 | Unavailable dispute, ledger or payout list | Fail the first load and refresh to an empty response | Distinguish failure from an empty list | Error appeared first, empty state only after successful refresh | 2026-12-14 | Pass |
| UI-48 | UC-22 | Second page of results | Type abcdef at 150 ms intervals, then enter a new query with Enter | Debounce for 300 ms and reset to page one | One request for abcdef on page one, one immediate request for the next query | 2026-12-14 | Pass |
| UI-49 | UC-22 | Lost payout review response | Disconnect or return 408 or 503, read pending, switch views and return | Keep both decisions unavailable without sending another review | Both actions stayed disabled while pending and only one POST was issued | 2026-12-14 | Pass |
| UI-50 | UC-22 | Review request never completes | Double-click verify, advance 30 seconds and reopen the queue | Offer a status read, not another decision | On remount both actions stayed disabled until the verified row appeared | 2026-12-14 | Pass |
| UI-51 | UC-22 | Review response names a different account | Remount the queue, then select Tất cả after the correct status changes | Ignore the mismatched response | Pending actions stayed locked, verified status cleared the check action, one POST | 2026-12-14 | Pass |
| UI-52 | UC-22 | Payment exception with an open and a settled entry | Inspect eligible entries and approve the open amount | Send only the unsettled entry and amount | A single decision referenced the open entry for 320,000 ₫ | 2026-12-14 | Pass |
| UI-53 | UC-22 | All payment exceptions settled | Open the admin decision form | Prevent an additional refund | No-payout default selected, refund option disabled and ledger selector absent | 2026-12-14 | Pass |

## Standalone prototype retests
> **Author:** TutorBridge team | **Reviewer:** TutorBridge team | **Editor:** TutorBridge team

These two cases use [local prototype fixtures](../../src/frontend/scripts/verify-pa4-prototype.mjs) rather than application data. See the [capture manifest](../images/tuition_request_search/manifest.json) for the full desktop and mobile set.

| Case | Preconditions | Steps | Expected | Actual | Date | Status |
| --- | --- | --- | --- | --- | --- | --- |
| PT-01 | Direct request sent to one tutor | Open owner detail and inspect the public board before and after filter reset | Only the owner detail includes the targeted request in these views | Detail opened, no REQ-105 in either public list | 2026-12-14 | Pass |
| PT-02 | Two flexible sessions of 120 minutes | Start with a short window, then extend to four hours | Reject insufficient capacity and accept two non-overlapping sessions | Short window blocked, review showed 1,600,000 ₫ for four weeks | 2026-12-14 | Pass |

## Defect log
> **Author:** TutorBridge team | **Reviewer:** TutorBridge team | **Editor:** TutorBridge team

Repeat the linked case with the same preconditions and steps to reproduce the original failure. The expected behavior is the corresponding Expected column above.

| Bug | Case | Original actual result | Severity | Retest |
| --- | --- | --- | --- | --- |
| UI-B01 | UI-01 | Privacy text disappeared after input | Medium | Fixed |
| UI-B02 | UI-02 | Two alerts competed for focus after a failed check | High | Fixed |
| UI-B03 | UI-03 | The secondary filter toggle was missing | Low | Fixed |
| UI-B04 | UI-04 | Arrow navigation did not move focus | Medium | Fixed |
| UI-B05 | UI-05 | Late approval refreshed an unrelated view | Medium | Fixed |
| UI-B06 | UI-06 | A delayed rejection surfaced in a different filter | Medium | Fixed |
| UI-B07 | UI-09 | Previously reviewed row remained actionable on return | High | Fixed |
| UI-B08 | UI-10 | Account switch kept the previous verification request active without loading the new account | High | Fixed |
| UI-B09 | UI-11 | Empty filtered result looked like an empty board | Medium | Fixed |
| UI-B10 | UI-12 | Late error replaced the active queue | Medium | Fixed |
| UI-B11 | UI-13 | Selection tab focus did not follow arrows | Medium | Fixed |
| UI-B12 | UI-14 | Transaction tab focus did not wrap | Medium | Fixed |
| UI-B13 | UI-15 | Search hint and grade selection clipped at narrow width with enlarged text | Medium | Fixed |
| UI-B14 | UI-16 | The featured count did not explain how many tutors matched the active search | Medium | Fixed |
| UI-B15 | UI-49 | A missing review response allowed another decision before verification | High | Fixed |
| PT-B01 | PT-01 | The standalone public list included a direct registration fixture | High | Fixed in prototype |
| PT-B02 | PT-02 | A single long availability window could not cover two sessions | Medium | Fixed in prototype |

## Summary
> **Author:** TutorBridge team | **Reviewer:** TutorBridge team | **Editor:** TutorBridge team

| Feature | Cases | Passed | Failed |
| --- | ---: | ---: | ---: |
| UC-12 Tutor search | 10 | 10 | 0 |
| UC-14 Request publication | 10 | 10 | 0 |
| UC-15 Class browsing and applications | 10 | 10 | 0 |
| UC-18 Fee settlement | 10 | 10 | 0 |
| UC-22 Refund administration | 10 | 10 | 0 |
| UC-08 Verification status | 1 | 1 | 0 |
| UC-16 Candidate selection | 2 | 2 | 0 |
| **Application total** | **53** | **53** | **0** |

The two prototype retests passed separately. This report does not evaluate AI output, live payments, external services or human sign-off.

## Homepage and chat follow-up, 2026-12-14
> **Author:** TutorBridge team | **Reviewer:** TutorBridge team | **Editor:** TutorBridge team

This rerun covers the subsequent homepage and chat changes. It does not add cases to the application total above. Run the role-layout script with `ROLE_QA_PRODUCTION=1` against a local build configured for its fixtures. Set `VISUAL_QA_DIR` to save the captures. The portraits below use simulated profiles and the initials fallback.

| Check | Observed result |
| --- | --- |
| Learner desktop | At 1280 × 720 the left rail was 240 px wide, with six 3:4 links in two columns and three rows. Its top stayed 76 px from the viewport edge at the start of the directory, after scrolling down 350 px and back to 120 px. Results occupied two columns. [Start](../images/shared-ui-ux/learner-rail-0.png) · [Scrolled](../images/shared-ui-ux/learner-rail-350.png) |
| Short and mobile screens | At 1280 × 550 the rail scrolled normally. At 390 × 844 the portraits followed the filters without a fixed overlay. [Mobile](../images/shared-ui-ux/learner-rail-mobile.png) |
| Guest and learner discovery | At 320 px with 200% text, both `/` and `/tutors` preserved a draft keyword until submission. The matching count changed from 1 to 0. The homepage still showed 6/6 featured portraits. Pressing Enter on the single reset button cleared the search and returned focus to the keyword field. [Applied filters](../images/shared-ui-ux/learner-rail-filters.png) |
| Tutor (earlier layout, superseded) | The home form previously handed off to `/classes`. The correction below restores results on the homepage. |
| Chat | Edge opened and closed the floating chat on the guest homepage at seven widths with 100% and 200% text. At 390 and 1280 px, focusing **Xem hồ sơ** moved the control clear of the launcher. Escape returned keyboard focus to the launcher. |
| Regression | 180 component tests in 16 files, 13 tuition checks, 22 helper checks and 9 Edge integration groups passed. Role-layout checks passed for all four roles at 320, 390, 768, 1024, 1280, 1440 and 1920 px with no page or console errors. TypeScript passed. The build generated 29 static pages. ESLint reported no errors and ten existing image-element warnings. |

The source scan covered 160 files. The 1440 × 900 homepage check flagged Inter and the cream background, both intentional design choices. These checks do not replace screen-reader or device testing.

### Tutor homepage correction · 2026-12-14

On the production build with local fixtures, Edge showed two class cards directly under the raised search panel on `/`. The panel overlapped the gold banner by 52 px. The header still opened `/classes`, with the board title and all five filters. The title did not repeat on the homepage.

In this earlier three-control version, selecting **Toán**, **Lớp 12** and **Thủ Đức** and pressing Enter returned one class without leaving `/`. Opening its details and returning restored the filters. Switching to **Tiếng Anh** returned no matches. Reset restored both classes and focused the subject control. The native grade control remained readable with 200% text at 320 px. All four roles passed the Edge layout run, all 181 component tests passed in 16 files, and the build produced 29 static pages.

### Tutor filter restoration · 2026-12-14

The five controls now match the original [desktop](../images/shared-ui-ux/market-tutor1440.jpg) and [mobile](../images/shared-ui-ux/market-tutor390.jpg) references. The raised placement and cards stay in place. Changing a filter refreshes results immediately, without a submit button. The local database fixture applies the grade, schedule and unit filters requested by the class service.

In Edge, the flexible schedule returned only the online English class. A fixed schedule above 400,000 ₫ per session returned no matches. **Toán**, **Lớp 12**, **Thủ Đức**, **Lịch cố định** and **200.000–300.000 ₫/buổi** returned one class. Returning from details restored all five selections. Removing the schedule preserved the fee range. Reset restored both cards and focused the subject control. The mobile disclosure counted three applied extra filters. The grade and fee values wrapped at 320 px with 200% text. The Tutor flow passed on the local production build. The four focused component suites passed all 62 tests.

[Desktop](../images/shared-ui-ux/market-tutor-home1440.png) · [Mobile](../images/shared-ui-ux/market-tutor-home390.png) · [Expanded filters](../images/shared-ui-ux/market-tutor-home-expanded390.png) · [One match](../images/shared-ui-ux/market-tutor-home-filtered1440.png) · [Standalone board](../images/shared-ui-ux/market-tutor-classes1440.png)

### Tutor directory pagination · 2026-12-14

In the local production build, a learner opened **Tìm gia sư** from the header and filtered 25 simulated profiles by grade. The first two pages showed 12 profiles each, in complete rows at 390, 768 and 1228 px. The final page showed the remaining profile and disabled **Trang sau**. All 25 appeared once in order. **Trang trước** restored page two with the grade filter and the profile link preserved the return URL. A two-result search returned to page one without pagination controls. The homepage kept its separate 10-profile page size.

[Page one, profiles 10–12](../images/shared-ui-ux/tutors-page-1.png) · [Page two, profiles 22–24](../images/shared-ui-ux/tutors-page-2.png)

### Class card restoration · 2026-12-14

Compare two local production builds in headless Edge with reduced motion enabled. Open the guest board with **Toán** selected. Return 12 public summaries after a fixed 800 ms delay on every list request. Measure until the first card enters the DOM, starting at navigation for reload and immediately before browser Back for the return from details. Wait for refresh to finish before the next navigation. Values are medians of three runs in milliseconds. These are browser fixture measurements, not hosted service latency.

| Viewport | Reload before | Reload after | Back before | Back after |
| --- | ---: | ---: | ---: | ---: |
| 1440 × 850 | 1,016 | 204 | 857 | 44 |
| 390 × 850 | 1,022 | 229 | 864 | 37 |

The first visit still waited for data. Single initial samples at desktop and mobile widths were 1,559 and 1,081 ms before, 1,635 and 1,106 ms after. They do not establish a first-load speedup. Each run made seven list requests per viewport, including the initial load. **Toán** remained selected, the detail link accepted focus, and neither layout overflowed horizontally or raised a page exception.

[Desktop refresh](../images/tuition_request_search/board_refresh_1440.png) · [Mobile refresh](../images/tuition_request_search/board_refresh_390.png) · [PA4 to PA5 changes](changes-ui-execution-pa5.md)

The component suite passed 204 tests, including delayed updates, cache invalidation during an outstanding request, private invitation exclusion, account changes and disabled actions on private previews. The tuition unit suite passed 13 tests. The standalone prototype completed 23 captures and its regression checks.

The backend passed 181 tests with simulated dependencies. The pagination test verified one listing RPC with schedules and no separate listing, tutor-profile or schedule reads. Authentication is separate. Four local PGlite suites passed 17 tests covering pagination, eligibility, schedules, permissions and selection. The browser role suite uses Next.js and FastAPI with a simulated Supabase service that reports the listing function as missing, exercising the compatibility path.

## Chat acceptance checks
> **Author:** TutorBridge team | **Reviewer:** TutorBridge team | **Editor:** TutorBridge team

These are acceptance criteria, not results from the earlier homepage run. Use separate learner and tutor sessions, two assigned classes and a non-participant. Repeat class interactions in the floating panel and on `/messages`. Use a disposable local database for persistence and access checks. See the [chat change index](../changes-chat-pa5.md).

| Scenario | Expected result |
| --- | --- |
| Keyboard | Enter sends exactly once. Shift+Enter adds a line. Confirming an IME candidate never sends. Keep the draft on error. Check the AI composer separately. |
| Unread total | Receive two messages in one class and one in another. Expect row counts 2 and 1 and a total of 3, not 2. Opening only the list changes nothing. Read the first class: total 1. Read the second: no badge. |
| Race and persistence | Read through a displayed message while a later one arrives. The later message remains unread. Reopening the page preserves state. A delayed older read cannot rewind the cursor. Marking unread must not fabricate a message. |
| Preferences | Pin and unpin a class, mute it, receive another message and unmute. Check ordering, unread count and suppression of new Bell alerts while muted. The other account must not inherit these preferences. |
| Slow or rejected save | Delay each pin and mute action. Check the menu closes and the icons and order update before the response. Refresh with a new message while saving. Reject a pin and verify the error and original order. Confirm a mute with an older preview and verify the new preview and count remain. |
| Deletion | Remove a sent message for the sender only; deny removal of a received message. Hide a conversation for one user. A new message brings it back without older hidden text. The other participant still sees their history. |
| Identity and access | Until the user opens the name menu, show only the participant name in the header. **Xem hồ sơ** opens the public tutor page only if eligible, otherwise a separate view containing the authorized name and role. An unrelated conversation yields no profile content. Deny guest and Administrator access to class data. |
| Inbox layout and popovers | On desktop start at the class list with the wider pane empty; on mobile keep the list-to-thread back action. Open the ellipsis and name menus with keyboard or touch. Check viewport boundaries, unchanged list/header dimensions, focus inside the popup, outside click and Escape (return focus), and both states of the **Tắt thông báo** switch. |
| Rendering | Send emphasis, a list, a line break and a long code span in human and AI chat. Check both sides. Literal HTML must not execute, unsafe links must not activate and remote images must not load. Test keyboard focus and wrapping on desktop and mobile. |
| Migration and lifecycle | Existing history starts read. Recheck a locked class, read-only disputed class and cancellation cleanup. Verify account changes clear inbox data. Do not infer database behavior from a mocked API. |

### Local chat verification

The preference update passed 215 frontend component tests and seven direct messaging API tests. The production build generated all 29 static pages. With a simulated 700 ms delay on each preference request, local Chrome observed the menu closing and the icon changing within 7–11 ms of a programmatic click across six trials. This measures the first animation frame with the expected DOM state. It does not measure hosted database latency. Component tests also verified rollback after a rejected pin and preservation of a newer preview and unread count after a successful mute.

| Desktop at rest | Pointer over the row |
| --- | --- |
| ![No options button at rest](../images/direct-messaging/threads-idle.png) | ![In-row options button](../images/direct-messaging/threads-hover.png) |
| **Pinned and muted** | **Touch emulation** |
| ![Pin and crossed-out bell](../images/direct-messaging/threads-preferences.png) | ![Touch controls and unread counts](../images/direct-messaging/threads-touch.png) |

Earlier chat verification runs covered the following checks.

- `npm run build` generated 29 static pages; component tests passed 210/210. The existing image-element advisories were unchanged.
- `node scripts/verify-chat-inbox.mjs` from `src/frontend` validates the built UI: Guest AI, Learner in both chat views, Tutor minimal counterpart identity, and Administrator exclusion. The browser uses local synthetic endpoints, including recorded read and preference requests; it does not claim hosted persistence.
- FastAPI passed 183/183 tests and the local PGlite replay passed 54/54 tests, including the six-role RLS audit and migration 27 tests for durable isolation, unread counts, mute, self-only hiding, and cancellation cleanup.
- No hosted database migration or deployment was run.

For the compact-menu follow-up, the local production build generated 29/29 static pages and Vitest passed 213/213. The Edge fixture verified anchored row and name menus at desktop 1440 px and mobile 390 px, including a 320 px / 200% text check for the row menu. It checked unchanged layout dimensions, dismissal and focus, mute state, the separate permitted identity view, and an unrelated thread returning no identity. These are local UI results, not a deployed-service or physical-device check.
