# Anh Võ's tuition request and search prototype

**Author / Editor:** Ức Nguyễn Anh Võ. UI reference: Nguyễn Trần Trọng Nhân's [shared guidelines](../shared-ui-ux-guidelines.md) and [shared prototype](../prototype-shared-ui-ux.html).

Open [prototype_tuition_request_search.html](../prototype_tuition_request_search.html) directly, keeping `shared-ui/` and `tuition-request-search/` beside it. For an HTTP preview, run `node docs/analysis-and-design/tuition-request-search/serve.cjs` from the repository root. This serves documentation assets only on `127.0.0.1:8766`.

The dark reviewer bar is separate from the customer navigation. Select an account, page and scenario; hide it for review. `capture=1` hides both reviewer controls in evidence images. The simulated verification code is **123456**. Use an example email only; authentication here creates no real account and uses no real password or provider.

## Migration and ownership

This prototype follows the four documents updated on PR #19: [model](../use_case_model.md), [diagrams](../use_case_diagrams.md), [Vision](../../requirements/vision_document.md) and [Changes](../../requirements/Changes.md). No shared stylesheet/script or another member's HTML/spec is modified.

| Previous issue | Current behavior |
| --- | --- |
| Reviewer screen tabs mixed with product navigation | Reviewer fixtures remain in a separate dark bar; customer links have real, distinct hash destinations. |
| Logo opens search; Learner calendar opens a posting form | Logo opens HOME-01; `/calendar` only displays recorded calendar data and Learner availability. |
| Tutor navigation has different labels and mixed actions | Uses the shared Tutor labels: Bảng tin lớp, Ứng tuyển của tôi, Lịch học, Tin nhắn, Giao dịch; Tutor profile belongs in Account. |
| Guest and session states absent | Public browsing, loading, expiry, contextual SignInRequired, registration return and sign-out are present. |
| Account action displays an unrelated modal/toast | Separate account, Tutor profile and verification routes; name is **Ức Nguyễn Anh Võ**, initials AV. |
| Any account can switch to Tutor Mode | Unverified applicants receive onboarding/status guidance; verified mode switches preserve the same account and submitted applications. |
| Direct in-app trial wizard and Learner-assigned classes | Trial CTA protects the selected tutor destination and explains the UC-17 handoff. Selection does not assign a class; Assigned is a recorded payment fixture. |
| Toast-only validation and false attendance/report/payment success | Three validated form steps, review, saved state in memory, errors and outcome reconciliation. Other modules show named empty/handoff screens. |
| Diverging embedded design system | Loads `../shared-ui/shared.css` and bundled fonts unchanged. `prototype.css` adds feature composition and a reviewer text-enlargement variant only. |

`prototype.js` maintains one navigation configuration for desktop and compact menus and one body-level dialog implementation. The shared specimen's JS is an isolated demo application, not an exported component library; loading it would render another application over this prototype. Production frontend integration must reuse the canonical shared components described in guidelines section 6.

## Routes and replay links

Paths below are prototype hash routes, not promises of production route implementation. `HOME-01`'s return destinations remain `/tutor/profile` and `/requests/new`. The selected tutor return path is `/tutors/tutor-N?action=trial`; it preserves context without creating a booking.

| Context | Local review link |
| --- | --- |
| Guest Landing | [Open](../prototype_tuition_request_search.html?role=guest#/) |
| Search | [Open](../prototype_tuition_request_search.html?role=learner#/tutors) |
| Price ascending | [Open](../prototype_tuition_request_search.html?role=learner&sort=price-asc#/tutors) |
| Combined filters | [Open](../prototype_tuition_request_search.html?role=guest&subject=Toán&grade=Lớp%2012#/tutors) |
| Example request, information | [Open](../prototype_tuition_request_search.html?role=learner&sample=1#/requests/new) |
| Fixed days with independent times | [Open](../prototype_tuition_request_search.html?role=learner&sample=1&step=2&days=0,2,4#/requests/new) |
| Flexible hours | [Open](../prototype_tuition_request_search.html?role=learner&sample=1&step=2&schedule=flexible&slots=4#/requests/new) |
| Full review | [Open](../prototype_tuition_request_search.html?role=learner&sample=1&step=3#/requests/new) |
| Save failure | [Open](../prototype_tuition_request_search.html?role=learner&sample=1&step=3&state=error#/requests/new) |
| Lost response, recorded | [Open](../prototype_tuition_request_search.html?role=learner&sample=1&step=3&state=unknown-saved#/requests/new) |
| Lost response, not recorded | [Open](../prototype_tuition_request_search.html?role=learner&sample=1&step=3&state=unknown-not-saved#/requests/new) |
| Lost response, unresolved | [Open](../prototype_tuition_request_search.html?role=learner&sample=1&step=3&state=unknown-unresolved#/requests/new) |
| Trial reserve queue | [Open](../prototype_tuition_request_search.html?role=learner&state=trial#/requests/REQ-104/applications) |
| Recorded assignment | [Open](../prototype_tuition_request_search.html?role=learner&state=assigned#/requests/REQ-104/applications) |
| Tutor class board | [Open](../prototype_tuition_request_search.html?role=tutor#/classes) |
| Tutor calendar | [Open](../prototype_tuition_request_search.html?role=tutor#/calendar) |
| Session loading / expired | [Loading](../prototype_tuition_request_search.html?role=loading#/requests/new), [expired](../prototype_tuition_request_search.html?role=expired#/requests/new) |
| 200% text enlargement | [Open](../prototype_tuition_request_search.html?role=learner&text=200#/tutors) |

`sample=1`, `step`, `days`, `slots`, `role` and `state` are reviewer fixtures. Customer navigation cannot use these controls to bypass validation. The text-enlargement fixture doubles each rendered text size from its computed baseline (for example 32→64 px headings and 14→28 px navigation); it is separate from browser/device zoom.

## Verification and limits

### PR #19 review follow-up · 21/11/2026

The request prototype explicitly uses **VND/hour**. Fixed schedules derive frequency and total hours from the chosen day ranges. Flexible schedules collect **sessions/week** and **hours/session** separately from availability windows, with validation for positive values and enough usable days. The schedule and full review show `hourly price × weekly teaching hours × 4`, the monthly tuition basis for 30%/35% brokerage fees, and the separate 100,000 VND postpaid deposit. The policy copy limits the two plans to 01/12/2026–31/01/2027 and retains valid pilot deposits; new commitments from 01/02/2027 use 35% prepaid.

Candidate selection explains the selected-tutor payment email and separates 24 hours to open a payment session from the full 15 minutes after QR creation. This is a handoff explanation; no email is sent and no QR/payment flow is implemented here. Only the recorded Assigned fixture represents completed payment.

Browser verification covered 200,000 × 2 hours × 2 sessions × 4 = 3,200,000 VND/month (960,000 / 1,120,000 VND fees), unequal fixed durations, four flexible windows with two intended lessons, edited frequency/duration, invalid or unavailable lesson counts, selection without assignment, and overflow at 390/768/1,024/1,440 px. The affected schedule/review screenshots were recaptured; the manifest also reads actual dimensions from PNG headers. All nine Mermaid blocks in the consolidated diagrams, current Vision and this feature's specification rendered successfully using Mermaid 10.9.3.

Evidence is in the [capture manifest](../../images/tuition_request_search/manifest.json) and the [updated UI specification](../tuition_request_search_specifications.md#32-prototype-screen-mockups--visual-artifacts). Screenshots omit reviewer controls. Legacy `direct_trial_booking_with_tutor.png` is historical and is no longer referenced; `trial_coordination_handoff.png` is the current evidence.

- Guest Hero protection, modal cancellation/focus restoration, sign-in and registration/verification return were exercised in the browser.
- Form steps validate required information, minimum hourly budget, at least one selected day, HH:mm format and end-after-start; all review fields remain visible. Discard confirmation preserves input when cancelled.
- Filter combination, ordering, monthly estimate, pagination, profile navigation and selected active links were checked against rendered content.
- Tutor application confirmation records one pending application; mode switching preserves account identity. Recorded assignment/reserve states are explicit fixtures, not simulated payment actions.
- Header and page overflow were inspected at 390, 768, 1,024 and 1,440 px. Compact menus are used early if a full Header cannot fit. Desktop and mobile 200% text-enlargement fixtures were inspected.
- Modal title/semantics, full-viewport overlay, scroll lock, focus loop, Escape, background isolation and restored trigger focus are implemented. Account/mobile menus use disclosure links, not ARIA menu widgets.
- Session loading/expiry, unverified Tutor access, unknown submission continuity and private-state clearance on sign-out are covered. Runtime checks are UI demonstrations, not security enforcement.

State, drafts, fixture submissions and application decisions reset on reload. Safe navigation preserves an uncertain submission and its reference; sign-out/change of reviewer account clears private state. Messages, support, account, onboarding, Admin and transactions are limited destination/empty-state specimens; this change does not implement their backend workflows, real authentication, emails, payment, attendance or UC-17 scheduling.
