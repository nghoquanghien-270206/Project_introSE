# Use-Case Specifications: Tutor Search, Tuition Requests & Class Applications
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

## 1. Scope & Deliverable Boundary

This document specifies only Anh Võ's four feature areas. Public tutor profiles and request schedules/candidate queues are subordinate screens of these areas, rather than additional modules.

| Feature area | Included use cases and screens |
| --- | --- |
| Tutor Search | UC-SRCH-01 / UC-12: search and non-rate filters; UC-SRCH-02 / UC-13: public tutor details with an honest review fallback. |
| My Tuition Requests | UC-REQ-01 / UC-14: request list and creation; UC-REQ-02 / UC-14a–b: fixed schedule or flexible availability; UC-REQ-03 / UC-16: candidate selection and reserve display. |
| Class Board | CLASS-01 / UC-15: browse public requests, inspect class details and submit a tutor application. |
| My Applications | CLASS-01 / UC-15: inspect the tutor's submitted applications and their recorded statuses. |

The scope is UC-12 through UC-16. The [shared UI/UX guidelines](shared-ui-ux-guidelines.md) and [shared visual reference](prototype-shared-ui-ux.html) govern presentation.

### 1.1. PA3 versus PA4

| Stage | Deliverable for these four feature areas |
| --- | --- |
| **PA3 - specification** | Use-case flows, alternative flows, preconditions/postconditions, business constraints, screen flow, a local HTML mockup, and desktop/mobile illustrations. All interactive results are fixture demonstrations. |
| **PA4 - implementation** | Production frontend screens/components and integration, backend services/APIs and authorization, database design/migrations/constraints, persistent storage and end-to-end tests for the four feature areas. |

The HTML is a disposable specification mockup, not the production frontend. No PA3 mock interaction demonstrates a deployed API, a database write, a delivered email or a completed payment. The future system behavior described below is a requirement for implementation in PA4; it is not a completion report.

### 1.2. External Preconditions & Interfaces

| Outside this feature specification | Boundary used here |
| --- | --- |
| Landing page, registration, sign-in/out and personal account management | An authenticated Learner or an approved Tutor is a precondition for the relevant action. The shared header retains the same role/account/sign-in entries as the other prototypes. Named cases supply the sample context; these entries lead to integration handoffs, not a separate authentication or account implementation. |
| Tutor onboarding and credential verification | Search/profile screens read public verification badges. Tutor approval is a precondition for application; this artifact does not approve profiles. |
| Calendar, messaging, schedule reporting, trial coordination, payments, insurance and administration | Keep the shared navigation entries and their destinations for later composition. These destinations show a named handoff rather than a feature workflow. The candidate queue may display an externally recorded In_Trial or Assigned result; it does not create that result. |
| Notifications after selection or official assignment | Specify the event and intended recipient at the interface boundary. Delivery belongs to the notification/assignment workflow; no email is sent by this mockup. |

## 2. Use-Case Specifications

### 2.1. UC-REQ-01 - Post Tuition Request / My Requests

**System ID:** UC-14. **Primary actor:** Learner. **Purpose:** Review owned requests and publish a clearly described tuition need to the Class Board.

**Preconditions:** The actor has a valid Learner session supplied by the authentication module. The request being inspected belongs to that Learner.

#### Basic Flow

| Step | Learner action | Required system behavior |
| --- | --- | --- |
| 1 | Open My Tuition Requests. | Show the Learner's requests with their IDs, subject/level, schedule and recorded status; offer Create Tuition Request. |
| 2 | Start a new request and select a main subject, optional additional subjects and level. | Offer Grade 1 through Grade 12 individually, University, and Other - Working adults / Additional learning. |
| 3 | Enter tuition amount (`Học phí/buổi`), teaching format and location. | Require a positive per-session amount (`Học phí/buổi`, `'session'` / `₫/buổi`) for all new requests; there is no fixed 100,000 VND floor, and Tutor hourly/per-session pricing filters are out of scope. Historical `'hour'` records remain readable as `₫/giờ` without silent conversion or automatic closure. For in-person learning, collect public street name, district and optional area separately from the private full address. Online requests display their online format instead of a physical address. |
| 4 | Enter public student information, tutor requirements and learning goals, then invoke UC-REQ-02. | Preserve the entered information and collect the desired schedule. For Other, allow needs such as workplace English or additional skills to be described in notes. |
| 5 | Continue to the review step. | Display subject/level, unit and amount, frequency/duration, four-week tuition estimate, public location, private address, student information, tutor requirements, learning goals and all selected ranges. |
| 6 | Explicitly confirm publishing. | Register one Available request in the target system and make only its public fields visible on the Class Board. In PA3, demonstrate this using an in-memory sample record only. |
| 7 | Return to the request list. | Show the published result and provide access to received applications through UC-REQ-03. |

#### Alternative & Exception Flows

* **Invalid fields:** Identify each missing field or invalid/non-positive amount beside the field and in a linked error summary; preserve safe input.
* **No owned requests:** Name the empty object and offer creation of a request.
* **Cancel or leave an edited draft:** Ask whether to continue editing or discard; canceling the dialog retains all fields.
* **Confirmed submission failure:** Show failure and retain safe input for an explicit retry.
* **Uncertain submission result:** Keep the request reference and draft, block duplicate sending, and check the recorded result first. Open an existing result if found; allow an explicit retry only when no record is confirmed; otherwise keep the outcome unknown.
* **Close an open request:** Require confirmation and a reason; record closure and specify the resulting applicant-notification event. No payment, trial cancellation or refund is performed by this use case.

**Postconditions:** Success creates one logical Available request; failure creates no confirmed result. An unknown outcome remains unresolved until checked. These are future-system requirements; PA3 records only the browser fixture outcome.

**Special requirements:** Public fields follow the CLASS-01 field contract below. The public street name is separate from the private full address: house/building/apartment numbers and contact details must never be included in the public projection. Optional student information, requirements and goals are identified as public at entry and previewed before publication; prompts discourage identifying or contact information. PA4 enforces this boundary beyond the mockup prompts. In the agreed PA4 scope, the authenticated wizard retains its draft only in React memory while moving between its three steps. Reloading or leaving the wizard resets the draft; no server draft API, database draft, or browser storage is used. Publishing remains duplicate-safe and reconciles uncertain results before allowing an explicit retry. The HTML prototype follows the same in-memory draft boundary.

### 2.2. UC-REQ-02 - Select Desired Schedule & Availability

**System IDs:** UC-14a / UC-14b. **Primary actor:** Learner. **Purpose:** Describe when learning is desired as part of a request, without booking a lesson.

**Precondition:** The Learner is editing a request through UC-REQ-01.

#### Basic Flow

| Step | Learner action | Required system behavior |
| --- | --- | --- |
| 1 | Select Fixed Schedule or Flexible Availability. | Keep the two meanings explicit. |
| 2a | For a fixed schedule, choose `1`–`7` weekly days and start/end times (`HH:mm`). | Record the desired recurring lessons; derive `sessions/week` and enforce one **uniform session duration (`Thời lượng/buổi`)** across all selected days in the request (weekdays and start times may vary; unequal daily durations are rejected rather than approximated). |
| 2b | For flexible availability, choose preferred weekly windows (`>= 1` day/week), intended sessions/week (`1`–`7`), and uniform `Thời lượng/buổi`. | Verify windows can accommodate intended sessions while keeping available windows separate from payable lessons; unused windows are not additional lessons. |
| 3 | Inspect the tuition estimate. | Compute the 4-week estimate as `Học phí/buổi × sessions/week × 4` for both fixed and flexible schedules (never counting flexible windows as payable sessions), labeled explicitly as an estimate alongside both `Học phí/buổi` and `Thời lượng/buổi`. |
| 4 | Continue to review. | Attach the valid schedule and tuition basis to the request; create no calendar appointment or trial. |

#### Alternative & Exception Flows

* No selected day/window prevents progression.
* Each range uses 24-hour HH:mm and an end after its start; highlight the specific range requiring correction.
* Frequency/duration must be positive and compatible with the available windows.
* Editing a day or range updates the preview while retaining the rest of the request.

**Postconditions:** The request has valid fixed or flexible preferences and a four-week estimate. No report to the center, trial date, payment or official assignment has occurred.

**Special requirements:** On mobile, stack the day cards and time fields without page-wide horizontal scrolling. A fixed `2 × 90-minute` weekly schedule at `200,000 VND/session` gives a 4-week estimate of `1,600,000 VND` (`200,000 × 2 × 4`). Official schedules start from `1` day/week and never collect separate trial-lesson availability or in-system trial booking dates; brokerage collection and fee-plan rules are outside this UI specification.

### 2.3. UC-REQ-03 - Manage Candidate Queue & Reserve Applications

**System ID:** UC-16. **Primary actor:** Learner. **Secondary actor:** Applicant Tutor. **Purpose:** Inspect applications for an owned request, select one candidate and understand reserve status.

**Preconditions:** The request belongs to the Learner and has received applications. The record's current status allows the action being offered.

#### Basic Flow

| Step | Learner action | Required system behavior |
| --- | --- | --- |
| 1 | Open the applications for an owned request. | Show applicant names, public qualifications, rates, recorded statuses and profile links. |
| 2 | Inspect an applicant. | Open the public profile through UC-SRCH-02 and preserve queue context for return. |
| 3 | Choose one eligible applicant. | Ask for confirmation; explain that selection does not itself assign the class. |
| 4 | Confirm selection. | Record the selected candidate and keep other applications Pending in reserve; identify the selection event for the next owning workflow. |
| 5 | Reopen the queue later. | Display the externally recorded class/application status. While In_Trial, reserves stay Pending; after official Assigned is received, display closed reserve applications and the assignment-notification outcome. |

#### Alternative & Exception Flows

* No applications: show an appropriate empty state.
* Cancel selection confirmation: leave the queue unchanged.
* Another process changes the record: show the latest status and re-evaluate eligible actions before another selection.
* If the owning workflow cancels/reopens recruitment, preserve remaining Pending candidates so the Learner can choose another without recreating the request.
* Closing the whole request is handled through My Requests, not a substitute for trial cancellation or financial arbitration.

**Postconditions:** One candidate is selected or the queue remains unchanged. Selection never changes the class directly to Assigned. Notification delivery, trial coordination, schedule reporting, payment verification and refunds are external to this use case.

**Special requirements:** Pending, selected, In_Trial and Assigned views must be distinguishable in words. In_Trial/Assigned in the prototype are supplied fixture states only; the Learner has no button that performs payment or official assignment.

### 2.4. UC-SRCH-01 - Search & Filter Tutors

**System ID:** UC-12. **Primary actor:** Visitor or Learner. **Purpose:** Find public verified tutor profiles matching a learning need.

**Precondition:** The user opens Tutor Search. Browsing public records does not require this feature to implement authentication.

#### Basic Flow

| Step | User action | Required system behavior |
| --- | --- | --- |
| 1 | Open search. | Show public verified tutors (`<= 10` per page), filters and deterministic default ordering over persisted public attributes. |
| 2 | Choose keyword (`q`), subject, grade, public gender (`approved_gender`), school/training institution, area/district, and teaching format. | Combine the selected criteria; provide 14 distinct levels: Grades 1–12 individually, University, and Other - Working adults / Additional learning. Display `"Chưa cung cấp"` when public gender is absent (`null`) and `"Không muốn chia sẻ"` for `prefer_not_to_say`, and never read private applicant gender. |
| 3 | *(Updated PA4 Scope — Non-Rate Search)* | Tutor pricing filtering, sorting, and public Tutor pricing/duration display are **dropped** from `UC-12`/`UC-13` (matching `20261130100000_deprecate_tutor_desired_hourly_rate.sql`, which removed `hourly_rate_vnd` from `public.public_tutors`); do not synthesize rates or price tiers. |
| 4 | Browse results and pages. | Show at most ten results per page and meaningful empty/loading/failure states. |
| 5 | Open a profile and return. | Invoke UC-SRCH-02 and retain filters, ordering and list/scroll position. |

**Alternative flows:** No matching result keeps filters visible with individual removal and clear-all controls. Failed loading offers retry without fabricating results. An Other/English filter returns representative tutors for adult additional-learning needs.

**Postconditions:** The user sees the public matches or a clear recovery state. No application, request, booking or payment is submitted by searching.

**Special requirements:** Display honest non-fabricated state (`Chưa có đánh giá xác thực`) while verified reviews (`UC-23`) are out of scope. Do not restore pricing or pricing duration into `public_tutors` or emit mock `Đặt học thử` trial-booking buttons. AI search is a separate feature and is not implemented here.

### 2.5. UC-SRCH-02 - View Public Tutor Profile & Existing Reviews

**System ID:** UC-13. **Primary actor:** Visitor or Learner. **Purpose:** Read public information before deciding to create a request or inspect an applicant.

**Precondition:** The selected profile is public and administratively verified.

**Basic flow:** Open a profile from search or the candidate queue (`profile_id` routing); display public biography, qualifications/verification badges, public gender (`approved_gender`; `"Chưa cung cấp"` when absent, `"Không muốn chia sẻ"` for `prefer_not_to_say`), subjects, exact supported levels, teaching area/format, and existing verified reviews (or honest `"Chưa có đánh giá xác thực"` when absent — with zero Tutor pricing). Return to the originating list or candidate queue with its context. An eligible Learner may navigate to request creation (`/requests/new`) without submitting it automatically.

**Alternative flows:** A missing, hidden or inactive profile produces a clear unavailable state with a route back. Loading and failure states must not present private records as public.

**Postconditions:** Only public information has been viewed. The use case does not submit ratings, edit a teaching profile, verify credentials, start chat or book a trial.

### 2.6. CLASS-01 - Browse Class Board, Apply & View My Applications

**System ID:** UC-15. **Primary actor:** Verified Tutor. **Purpose:** Discover an open request, apply once, and inspect the submitted application.

**Preconditions:** Guests browse public class fields read-only. Applying requires an authenticated, verified, non-suspended Tutor in Tutor Mode and a request still accepting applications. Guests are guided through SignInRequired; signing in alone does not grant application eligibility.

#### Basic Flow

| Step | Tutor action | Required system behavior |
| --- | --- | --- |
| 1 | Open Class Board. | Show the recruitment status, request ID and every public field in the contract below, using readable labeled values. |
| 2 | Open class details. | Show the same public field values as the board card and an application action; preserve address/contact privacy. |
| 3 | Choose Apply to Class. | Show a confirmation with the request identity; state that application is not assignment. |
| 4 | Confirm application. | Register one Pending application for this Tutor/request pair in the target system; PA3 demonstrates it only in memory. |
| 5 | Open My Applications. | Show the submitted application once, its request link and recorded status. Display exactly one application status: Waiting (yellow), Selected (green), or Class Taken by Another Tutor (red). Learner selection changes the displayed status to Selected; only external confirmation that another Tutor received the class shows Class Taken by Another Tutor; this closes the current applicant's consideration and never claims that this applicant received the class. For Selected, show Schedule Reporting and Payment entries beside View Class. |
| 6 | Return to the same class. | Display that the application already exists instead of offering an unqualified duplicate submission. |

#### Public Class Listing Field Contract

The board card and detail screen use the same public request data. The reference layout supplies information categories; it does not introduce a contact section, a brokerage banner or a payment workflow.

| Field | Required presentation |
| --- | --- |
| Teaching subjects | Main subject and any additional subjects declared for this request; show all of them. |
| Grade / level | One of Grades 1–12, University, or Other - Working adults / Additional learning, matching the request form and search levels. |
| Public location | For in-person learning, street name, district and optional general area only. Never display house/building/apartment numbers or the private full address. For online learning, display Online. |
| Tuition | The Learner's exact amount and stored unit: `VND/session` (`₫/buổi`) for new requests, or preserved `VND/hour` (`₫/giờ`) for historical legacy hourly records — displayed together with uniform `Thời lượng/buổi`. Never silently convert between `₫/buổi` and `₫/giờ` or mix units in filters; Tutor application proposed rates MUST match the target class's stored billing unit (`F6`). |
| Lesson frequency and duration | Sessions per week (`1`–`7`) and uniform `Thời lượng/buổi` (minutes per session). Even when Fixed Schedule days and start times vary, all sessions share the same `session_minutes`; for flexible requests, intended frequency/duration stays distinct from selectable availability windows. |
| Time preferences | Explicit Fixed Schedule or Flexible Availability label, weekly days and HH:mm start/end ranges. Availability windows are possibilities, not all purchased lessons. |
| Student information | Voluntarily supplied public learning context, such as school level, current proficiency or working-adult status. Show Not provided when omitted. |
| Tutor requirements | Public desired qualifications, experience or teaching approach. Show No additional requirements when omitted. |
| Learning goals | The Learner's public goals/notes; retain meaningful adult-learning needs. |
| Teaching format | In person (at home) or Online, as selected by the Learner. |

No contact field or contact action appears in either the board card or the public details, and unauthenticated visitors attempting to apply are guided cleanly via the shared `SignInRequired` (`Yêu cầu đăng nhập`) dialog preserving the class return path. The PA4-aligned HTML mockup creates new requests only in `session` units. Clearly labeled historical hourly fixtures remain read-only examples of legacy data.

**Alternative flows:** Cancel confirmation without change; show an empty applications list with a route to the Class Board; reject duplicate applications or a request no longer accepting applicants; show recoverable loading/failure feedback. A Tutor may withdraw an eligible pending application after confirmation; the target implementation must enforce eligibility and update the candidate queue.

**Postconditions:** One logical Pending application exists, or the original state remains. Applying does not publish a class, collect a deposit, arrange a trial, perform payment or assign a class.

**Special requirements:** Production authorization, duplicate-safe persistence, record-change handling and withdrawal delivery are PA4 implementation requirements. The mockup's account and records are fixtures, not evidence of backend permissions.

### 2.7. Shared Email and Event Handoff (UC-14–UC-16)

This section defines requirements for the shared X5 Email Service, not evidence that SMTP delivery or staging acceptance has completed. The event envelope and retry rules below form the shared email handoff contract. The [Insurance specification](insurance-specifications.md) owns fee-plan eligibility, payable amounts and payment deadlines; Tuition does not send financial receipts or verify payments.

- On committed selection, Tuition records `candidate_selected`; X5 notifies the selected Tutor with the class ID, four-week estimate, eligible fee plans, payable amounts and payment-opening deadline. Other pending applicants receive no email upon selection, payment waiting, a postpaid deposit/trial, expiry or reopening. UC-18 supplies authoritative assignment outcomes: notify/close reserves only after verified full prepaid fee settlement, or verified full 35% postpaid fee settlement, records Assigned. Withdrawn/closed applications are excluded from assignment notices.
- After a request is durably published and available for recruitment, X5 may enqueue `class_match_alert` for verified, public, non-suspended Tutors with confirmed email who match approved subjects, grades, teaching format and the district for in-person teaching. Exclude self-owned, paused and review-flagged requests. Use public/effective teaching areas, never a Tutor's private home address. The email links to the public class detail; it does not apply, reserve or assign a class.
- X5 resolves confirmed recipient email server-side. Email addresses, credentials, private full addresses and payout records are not added to public Tuition DTOs. Matching/delivery failure does not roll back publication or selection; retry notification separately without repeating the business action. Deduplicated outbox records do not establish exactly-once SMTP delivery.

#### Shared Email Event Contract

| Event or input | Minimum handoff data | Owner and outcome |
| --- | --- | --- |
| `candidate_selected` | Durable event ID, `request_id`, `application_id`; payload `tutor_id`, `selected_at`, `payment_open_by`, `tuition_amount`, `tuition_unit`, `sessions_per_week`, `monthly_tuition`. The legacy `monthly_tuition` key denotes the four-week estimate, not a calendar-month charge. | Tuition records the committed selection. X5 resolves the selected Tutor's confirmed email and obtains eligible plans/payable amounts from the authoritative Insurance quote. Email includes class ID, four-week estimate, eligible plans, payable amounts and the deadline to open payment. Do not infer settled payment from the selection event. |
| Verified assignment notice | Committed assignment identity, request/application references and UC-18 verified full-fee outcome. | X5 closes/notifies pending reserves only after full prepaid fee settlement or full 35% postpaid fee settlement records Assigned. No reserve email at selection, deposit, trial, expiry or reopening; preserve reserves until assignment. |
| `class_match_alert` | Published request ID and public matching fields: subject, grade, district, learning mode and available/unpaused/non-review-flagged status; eligible Tutor account ID. | X5 uses `source_event_type=tuition_request_published`, `source_event_id=request_id`, `recipient_id=tutor_account_id`, `template_key=class_match_alert`. Match verified, public, non-suspended Tutors with confirmed email by approved subject/grade, teaching format and in-person district; exclude the request owner. Link to `/classes/{id}` without auto-application or contact disclosure. |

- Preserve the existing `candidate_selected` payload names; this documentation does not rename DB columns or introduce a migration. Financial rendering must use validated authoritative data, not a fabricated quote or an unapproved fallback.
- Recipient email is resolved in the server-side X5 boundary, not supplied by a public client or exposed in public class/profile responses. Do not include private credentials, full learner addresses or bank proof in alerts.
- Use the shared notification deduplication key `(source_event_type, source_event_id, recipient_id, template_key)`. Retry delivery independently; never replay publication, selection, assignment or payout to resend mail. Do not claim exactly-once delivery without worker coordination.
- Acceptance must cover selected-recipient content, assignment-reserve recipients and absence of premature reserve emails, suspended/self/unmatched exclusion, duplicate events, SMTP failure preserving committed business state, and no automatic application/assignment. Mock tests and live delivery evidence must be reported separately.

## 3. Screen Flow & Scoped Prototype

The PA4-aligned [single-file HTML prototype](prototype_tuition_request_search.html) embeds its CSS, JavaScript, two licensed Bridge Sans font weights and local fixture data. It needs no sibling resources, server or network. This specification uses English prose and screen names; the product mockup and its screenshots retain Vietnamese UI labels in accordance with the shared presentation contract. Its collapsible Scenario Menu has named cases under exactly the four feature areas above, with action instructions, expected results, replay/next-case controls and an opened-case counter. The counter is a viewing aid, not an automatic pass result.

The shared shell remains complete: logo/home destination, Public/Learner/Tutor/Admin navigation, Learner/Tutor mode control, the far-right Account menu, and compact mobile navigation follow the shared UI/UX contract. Only the four owned feature areas have business content in this file. Other entries retain their route and display a clearly named integration handoff, ready to be replaced by the owning member’s prototype when composed. A handoff can return to the previous owned screen without implementing that other module. Mode switching changes only the sample display context on the same fixture account; signing out clears private fixture state and shows the shared Guest shell. No real account, authentication or cross-module business operation is performed.

```mermaid
flowchart TD
    Search["Tutor Search: filters and results"] --> Profile["Public tutor details and review fallback"]
    Profile --> Search
    Profile --> New["New tuition request"]
    Requests["My Tuition Requests"] --> New
    New --> Schedule["Fixed schedule or flexible availability"]
    Schedule --> Review["Review details and tuition basis"]
    Review -->|Explicit publish| Requests
    Requests --> Queue["Candidate applications and reserve"]
    Queue --> Profile
    Queue -->|Confirm candidate only| Selected["Selected; not officially Assigned"]
    Board["Class Board"] --> Details["Public class details"]
    Details -->|Confirm application| Applications["My Applications: recorded application status"]
    Applications --> Details
```

## 4. Desktop & Mobile UI Evidence

The screenshots below are local PA4-aligned mockup illustrations. They are not production frontend/backend/database test results. Desktop captures use 1,440 px width; mobile captures use 390 × 844 CSS px with full-page capture where needed. The [manifest](../images/tuition_request_search/manifest.json) records the case URL, image dimensions and browser layout checks. Historical images are not current acceptance evidence.

### 4.1. Tutor Search

Search includes independent grade levels, school/area/format filters, public gender (`approved_gender`), pagination (`<= 10`/page), and honest unrated fallback (`Chưa có đánh giá xác thực`) without Tutor pricing filters/fields within the non-rate scope. Mobile illustrates English for adult additional-learning needs. The public tutor profile remains part of this feature.

**Desktop - search and filters**

![Desktop tutor search](../images/tuition_request_search/search_filter_tutors.png)

**Mobile - filtered adult English results**

![Mobile tutor search for working adults](../images/tuition_request_search/search_mobile.png)

**Public tutor details**

![Public tutor profile and honest review fallback](../images/tuition_request_search/tutor_profile_modal.png)

### 4.2. My Tuition Requests

The list, three-step request form and candidate queue belong to this feature. Creation uses the same 14 levels as search and preserves learning goals for Other. New requests use per-session tuition, uniform session duration and a four-week estimate. Only historical hourly records retain their original hourly unit. Wizard drafts stay in memory and reset on reload.

**Desktop - owned request list**

![My requests desktop](../images/tuition_request_search/request_published.png)

**Mobile - owned request list**

![My requests mobile](../images/tuition_request_search/my_requests_mobile.png)

**Desktop - request information**

![Request information desktop](../images/tuition_request_search/request_information.png)

**Mobile - request information**

![Request information mobile](../images/tuition_request_search/request_information_mobile.png)

**Desktop - desired schedule**

![Fixed weekly schedule desktop](../images/tuition_request_search/post_tuition_request_schedule.png)

**Mobile - desired schedule**

![Fixed weekly schedule mobile](../images/tuition_request_search/schedule_mobile.png)

**Desktop - full review before publishing**

![Review request desktop](../images/tuition_request_search/request_review.png)

**Mobile - full review before publishing**

![Review request mobile](../images/tuition_request_search/request_review_mobile.png)

**Desktop - candidate queue and externally supplied trial status**

![Candidate queue desktop](../images/tuition_request_search/candidate_applications_queue.png)

**Mobile - candidate queue**

![Candidate queue mobile](../images/tuition_request_search/candidate_queue_mobile.png)

### 4.3. Class Board

The board and public details show subjects, grade, public street/district/area, the selected tuition unit, sessions and duration, fixed/flexible time preferences, student information, tutor requirements, learning goals and teaching format. They lead to a confirmation to apply. No payment, trial scheduling or class assignment controls appear.

**Desktop**

![Class board desktop](../images/tuition_request_search/tutor_mode_class_board.png)

**Mobile**

![Class board mobile](../images/tuition_request_search/class_board_mobile.png)

**Desktop - multi-subject class details, priced per session**

![In-person class details desktop](../images/tuition_request_search/class_details_desktop.png)

**Mobile - legacy adult English, hourly tuition and flexible availability**

![Online class details mobile](../images/tuition_request_search/class_details_mobile.png)

### 4.4. My Applications

The list shows a submitted application's recorded status and links back to its class. A Selected application additionally shows Schedule Reporting and Payment beside View Class. These remain disabled integration placeholders in the historical mockup. The production application list instead offers one read-only `Xem kết nối lớp học` link to `/transactions/{engagementId}` under the current contract in Section 6.3. The destination owns schedule/payment forms, action eligibility and outcomes; Tuition implements only navigation. A Waiting application does not show these entries. Selection never records payment or assignment. Use tutor-applied, tutor-selected and tutor-assigned to inspect the three separate statuses: Waiting (yellow), Selected (green), and Class Taken by Another Tutor (red). Never combine Waiting and Selected in one badge. The class-taken case is a read-only external-result fixture. Its class details show the same recruitment-closed status. The integration note below the controls is independent of the application status. Empty and duplicate-application cases remain within this feature.

**Desktop**

![My applications desktop](../images/tuition_request_search/tutor_applications.png)

**Mobile**

![My applications mobile](../images/tuition_request_search/applications_mobile.png)

**Selected application - integration entries, desktop and mobile**

![Selected application desktop](../images/tuition_request_search/applications_selected_desktop.png)

![Selected application mobile](../images/tuition_request_search/applications_selected_mobile.png)

**Class taken by another Tutor - red status, desktop and mobile**

![Class taken by another Tutor desktop](../images/tuition_request_search/applications_assigned_desktop.png)

![Class taken by another Tutor mobile](../images/tuition_request_search/applications_assigned_mobile.png)

## 5. PA3 Review Checklist

* Review all named cases for the four feature areas; inspect normal, empty, validation, failure and uncertain-result states. Check the complete shared shell separately: consistent menus, sample role/account controls, mobile navigation and clearly marked cross-module handoffs.
* Check that Grades 1–12, University and Other are distinct in both search and request creation, with relevant public fixture data.
* Compare board cards and details with the submitted public fields; verify per-hour/per-session units, all selected subjects, fixed/flexible duration, and the absence of private addresses and contact details.
* Check four-week tuition calculations and that available windows are not purchased lessons.
* Confirm that candidate selection is distinct from official assignment, and application submission is distinct from both.
* Inspect the embedded desktop/mobile illustrations and verify no horizontal page overflow at the tested widths.
* Treat all authorization, durable storage, API, database, notification and integration acceptance criteria as PA4 work, not completed PA3 implementation.

---

## 6. Functional Rules & Integration Limits

The rules below describe the current feature boundary. Local fixture examples and application tests do not prove live persistence, authorization or direct database enforcement.

### 6.1. Feature Documents & Verification Navigation
The feature documents, contracts and verification commands are maintained under **`src/specs/003-tuition-requests/`**:
- [Specification (`spec.md`)](../../src/specs/003-tuition-requests/spec.md) & [Requirements Checklist (`requirements.md`)](../../src/specs/003-tuition-requests/checklists/requirements.md)
- [Implementation Plan (`plan.md`)](../../src/specs/003-tuition-requests/plan.md) & [Research & Gap Audit (`research.md`)](../../src/specs/003-tuition-requests/research.md)
- [Data Model (`data-model.md`)](../../src/specs/003-tuition-requests/data-model.md) & [Task Breakdown (`tasks.md`)](../../src/specs/003-tuition-requests/tasks.md)
- [API & UI Contracts (`contracts/README.md`)](../../src/specs/003-tuition-requests/contracts/README.md), [OpenAPI Contract (`tuition-api.json`)](../../src/specs/003-tuition-requests/contracts/tuition-api.json), and [Frontend Routes & UI Contract (`frontend-routes-and-ui.md`)](../../src/specs/003-tuition-requests/contracts/frontend-routes-and-ui.md)
- [Verification Quickstart (`quickstart.md`)](../../src/specs/003-tuition-requests/quickstart.md) & [E6 Demo Script (`demo-script-e6.md`)](../../src/specs/003-tuition-requests/demo-script-e6.md)

### 6.2. Current Functional Rules
1. **Public gender**: Public tutor profiles expose `approved_gender`. Absent values use `"Chưa cung cấp"`; `prefer_not_to_say` uses `"Không muốn chia sẻ"`. Private applicant gender must never be queried for discovery.
2. **Tutor discovery**: UC-12/UC-13 exclude tutor pricing fields, price filters and price sorting. Display an honest empty-review state until verified review data is available.
3. **Tuition units and schedules**: New requests use one class price per session (`VND/session`) and a uniform session duration across 1–7 weekly lessons. Fixed and flexible schedules describe official learning preferences without trial-slot booking. Legacy hourly records retain their stored unit; an application's proposed unit must match its target class.
4. **Shared UI & Typography Conformance**: Production routes (`/tutors`, `/tutors/[id]`, `/classes`, `/classes/[id]`, `/requests`, `/requests/new`, `/requests/[id]/applications`, `/applications`) reuse `Header.tsx`, `navigation.ts`, `SignInRequired.tsx` (including guest apply in `PublicClassDetail`), `PrivateArea.tsx`, `Dialog.tsx`, real `Bridge Sans` weights (`400`/`700`), and `>= 14 px` labels/actions/statuses/progress steps per [shared-ui-ux-guidelines.md](shared-ui-ux-guidelines.md).

### 6.3. Functional Ownership & Unverified Integration
| Boundary | Owner | Integration limit |
|---|---|---|
| **Schedule reporting (UC-17a), payments and insurance (UC-18–22)** | **Nguyễn Thúy Hiền** | Tuition displays external states. The read-only `/transactions/{engagementId}` handoff requires a selected/trial_scheduled/assigned application, nonblank server ID and known noncancelled server status (selected, awaiting_payment, trial_pending, awaiting_postpaid_fee, assigned, disputed). Missing/unknown/cancelled states and pending/withdrawn/closed applications get no link. Destination TutorAccessGuard and backend ownership/RLS decide all plan/payment/report actions. Opening a link never creates an engagement, pays, reports a schedule or releases contact. |
| **Tutor verification, profile and teaching calendar (UC-07–UC-11)** | **Nguyễn Trần Trọng Nhân** | Tuition reads authorized public profiles. It does not implement credential approval or the teaching calendar. |
| **Shared database enforcement** | **Shared data layer** | Migration 13 (`20261202150000_harden_tuition_schedule_and_unit_rules.sql`) enforces session defaults/fallbacks, equal fixed durations, and application unit parity. T009 tracks live verification on shared Supabase dev. |
| **Live acceptance** | **Tuition** | Authenticated persistence and ownership/privacy checks against the shared environment remain unverified. Local fixtures and public/read-only checks do not constitute live acceptance. |
| **Governance alignment** | **Full Team** | Constitution v1.1.0 alignment is source-verified; no constitution edit is required. Peer review, merge, tracking-board and live-acceptance DoD remain separate. |

### 6.4. Public Homepage Integration

The warm yellow/blue homepage now reads at most three Tutor and three class previews from existing public APIs/DTOs. Public browsing stays available while auth resolves. Each list has explicit loading, empty and independent error/retry states, with no runtime fixture fallback. Tutor cards use profile_id routes, have no pricing and show honest unrated text; class cards open `/classes/[id]`, where real application authorization and confirmation occur.

Guest request/onboarding CTAs reuse SignInRequired with `/requests/new` and `/tutor/profile`; authenticated navigation retains destination authorization. School and university students can apply, with Admin approval required before public visibility/Tutor Mode. Legacy view/action URLs navigate to real routes without submission; old apply IDs lead to the class board. No local registration/approval, rate form, fake application success or trial booking remains. Shared Header/layout/Auth/Dialog are reused, with one root main landmark and >=44px / >=14px controls.

Local verification includes frontend/backend suites, the dedicated latest DB replay, an isolated build and nine Edge homepage/handoff groups. Shared Supabase and official live acceptance remain unverified. Postpaid first-trial reporting remains an external real workflow.
