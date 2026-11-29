# Feature Specification: Rebuild Tuition Request & Tutor Search
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Feature Branch**: `codex/tuition-speckit-rebuild`

**Created**: 2026-11-28

**Status**: Specify complete - scope clarified by Anh Võ; peer review pending

**Feature Directory**: `specs/005-rebuild-tuition-search`

**Input**: Re-specify Anh Võ's frontend and backend for UC-12 through UC-16, including fixed/flexible availability, public profiles, Class Board and My Applications. Match the approved prototype's composition and shared UI contract; require real persistence, privacy, authorization, error recovery and measurable acceptance. Specify only; do not implement.

This document describes target behavior, not completion. It retains the full approved feature scope even where the current system lacks support. The prior `003-tuition-requests` artifacts remain historical implementation evidence. The factual endpoint inventory and capability gaps are isolated in [current-contracts-and-gaps.md](current-contracts-and-gaps.md); they do not prescribe an implementation plan.

## User Scenarios & Testing *(mandatory)*
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

### User Story 1 - Find a suitable verified Tutor (Priority: P1)

As a Visitor or Learner, I can search public verified Tutors using combined criteria, compare clear prices and return to my results without losing context. This covers UC-12 / UC-SRCH-01.

**Why this priority**: Discovery is a public entry point and must provide a useful, truthful comparison before any private action.

**Independent Test**: Supply public verified profiles and some hidden/unverified profiles. Complete search, sorting, paging and return navigation without creating a request or application.

**Acceptance Scenarios**:

1. **Given** public verified Tutors, **When** search opens, **Then** the user sees the prototype's title/description/action row, white filter panel, results heading/count, three-column desktop cards and pagination, with at most ten Tutors per page.
2. **Given** subject, exact grade, gender, institution, area and budget criteria, **When** they are combined, **Then** each result satisfies all selected criteria, the count represents the full filtered set, and the user can remove one criterion or clear all.
3. **Given** sufficient verified ratings, **When** default order or a price order is used, **Then** results follow rating-descending or the chosen hourly-price order, with stable order for ties and explicit missing-data treatment; no score is invented.
4. **Given** a monthly comparison budget, **When** it is applied, **Then** the interface explains the prototype's eight-hours/month comparison basis; it does not change the Tutor's hourly price or the request's four-week tuition calculation.
5. **Given** a selected page and filters, **When** a profile is opened and the user returns, **Then** filters, ordering, page and list position are retained. Empty/error states keep filters available and never substitute sample results.

### User Story 2 - Inspect a public Tutor profile (Priority: P1)

As a Visitor or Learner, I can inspect an approved public profile and existing verified reviews before choosing whether to post a request. This covers UC-13 / UC-SRCH-02.

**Why this priority**: The public profile supplies evidence for a learning or candidate-selection decision.

**Independent Test**: Open a known public profile from search and from a seeded owned candidate queue; also attempt a hidden or nonexistent profile.

**Acceptance Scenarios**:

1. **Given** a public profile, **When** opened, **Then** the screen presents an avatar/initials, name, institution, verification badge and price in an introductory panel, followed by descriptive content and a teaching-information sidebar as in the prototype.
2. **Given** approved profile information, **When** displayed, **Then** subjects, all supported levels, academic details, biography, teaching methods, areas/formats, applicant group and applicable experience are shown without exposing credential images or private contact data.
3. **Given** recorded verified reviews, **When** the review section is opened, **Then** it displays those reviews and recorded reputation information; an absence of verified data is stated explicitly, never filled with fictional reviewers or scores.
4. **Given** a hidden/missing/inactive profile, **When** its link is opened, **Then** an unavailable/recovery state appears. A request-creation action preserves a safe destination and requires explicit review after sign-in; it never publishes or books automatically.

### User Story 3 - Prepare, recover and publish a tuition request (Priority: P1)

As a Learner, I can complete a three-step form, recover my own saved draft, review exactly what will become public and publish one request. This covers UC-14 / UC-REQ-01.

**Why this priority**: This is the source of the marketplace's class requests and requires trustworthy persistence and privacy.

**Independent Test**: Use two real Learner accounts. Prepare a draft, reopen it as its owner in a second browser, publish it and compare the owned and public views after reloading.

**Acceptance Scenarios**:

1. **Given** Learner Mode, **When** creation begins, **Then** the form uses the prototype's visible steps: `Thông tin lớp học`, `Lịch học mong muốn`, `Kiểm tra & đăng`; steps cannot bypass required validation.
2. **Given** request details, **When** the Learner fills step one, **Then** a title, main subject, optional additional subjects, exact level, positive tuition/unit, teaching format, appropriate location and optional public learning context are collected with required markers and field hints.
3. **Given** saved draft changes, **When** the same authenticated owner opens the draft in another browser, **Then** the last confirmed saved fields and progress are recoverable; another account cannot read it. Local-only edits must not be described as durably saved.
4. **Given** valid details and schedule, **When** review opens, **Then** all subjects, level, format, public/private location labels, amount/unit, frequency, individual durations/ranges, public learning text and monthly estimate appear before explicit publication.
5. **Given** publication succeeds, **When** the owner returns or reloads, **Then** exactly one recorded Available request appears in My Requests and the same public values appear on the Class Board. A draft never becomes a public request without confirmation.
6. **Given** an editable draft or open recruitment, **When** the Learner cancels/leaves or closes recruitment, **Then** unsaved-discard and closure confirmations describe their consequences; closure requires a reason and preserves recorded history. It performs no financial cancellation.

### User Story 4 - Describe fixed lessons or flexible availability (Priority: P1)

As a Learner, I can distinguish desired recurring lessons from possible windows for regular lessons and understand the resulting tuition estimate. These fields describe official learning preferences, never trial availability. This covers UC-14a/UC-14b / UC-REQ-02.

**Why this priority**: Availability and tuition feed later class workflows; a free window is not a purchased lesson.

**Independent Test**: Exercise fixed unequal durations and flexible windows with enough and insufficient capacity using a request draft; no trial/calendar appointment is needed.

**Acceptance Scenarios**:

1. **Given** fixed scheduling, **When** days and HH:mm ranges are chosen, **Then** sessions/week and each lesson's duration follow the actual ranges; different lesson lengths remain visible and are included in the estimate.
2. **Given** flexible scheduling, **When** possible windows, intended sessions/week and minutes/session are supplied, **Then** capacity must fit the intended lessons; spare window time does not increase tuition. More than seven non-overlapping windows can be represented, within the declared input limit.
3. **Given** missing, reversed, overlapping, unsupported overnight or invalid-precision ranges, **When** continuing, **Then** the offending range is identified, progression is blocked and unrelated safe values remain.
4. **Given** an otherwise valid fixed or flexible schedule on one distinct weekday, **When** the completed schedule is validated or published, **Then** it passes the minimum-day rule; an empty completed schedule fails, and multiple windows on the same weekday count as one day. An unfinished draft may be saved before a schedule exists, explicitly labeled incomplete rather than schedule-valid or ready to publish. Flexible capacity must still accommodate the intended lessons. Calendar viewing, trial booking and schedule reporting are not created by entering availability.
5. **Given** 200,000 ₫/hour and two two-hour weekly lessons, **When** reviewing tuition, **Then** the estimate is 3,200,000 ₫ per four weeks; the same schedule priced at 200,000 ₫/session gives 1,600,000 ₫.
6. **Given** a Learner creating or reviewing a request, **When** the schedule step is displayed or submitted, **Then** only regular-learning preferences are requested; there is no trial-availability field, trial-slot picker or trial-date prerequisite for saving, publication, application or candidate selection. The Tutor privately contacts the Learner to agree the trial date; this feature neither stores nor confirms that privately agreed appointment.

### User Story 5 - Browse classes and apply once (Priority: P1)

As a verified Tutor in Tutor Mode, I can browse public request details and confirm one application with optional proposal information. This covers UC-15 / CLASS-01.

**Why this priority**: Application is the bridge from a published request to the owner's candidate queue.

**Independent Test**: Publish a request with a real Learner; use a verified Tutor, an unverified applicant and another account in Learner Mode to exercise discovery and application eligibility.

**Acceptance Scenarios**:

1. **Given** eligible published requests, **When** browsing/filtering by subject, grade or format, **Then** primary and additional subjects are matched, filters persist in the navigation address, and cards/details show the same public field values, status and request reference.
2. **Given** a public class detail, **When** opened, **Then** class information occupies the main white panel and the eligibility/application action occupies a separate desktop sidebar; mobile stacks the same content in reading order.
3. **Given** a Guest, wrong active mode or unverified Tutor, **When** Apply is selected, **Then** Guest sign-in preserves the current screen/destination; eligible accounts can switch mode and unverified applicants can open verification status. No private action occurs merely because a control is visible.
4. **Given** an eligible Tutor, **When** Apply is confirmed with an optional positive proposed rate/unit and note, **Then** one Pending application is recorded and appears for both the Tutor and request owner. Contact information in the public application note is rejected.
5. **Given** a prior application, self-owned request, changed recruitment state or concurrent duplicate attempts, **When** applying, **Then** the existing result or an appropriate denial is shown; no duplicate application, payment or assignment is created.

### User Story 6 - Select a candidate and retain reserves (Priority: P1)

As the Learner owner, I can compare applicants, select one eligible candidate and interpret reserve status without performing another module's financial workflow. This covers UC-16 / UC-REQ-03.

**Why this priority**: One selection must remain consistent across the owner queue and applicant history.

**Independent Test**: Seed one owned request and multiple verified applications, perform competing selection attempts and then supply authorized external trial/assignment/reopening outcomes.

**Acceptance Scenarios**:

1. **Given** applications for an owned request, **When** opening its queue, **Then** white candidate rows display avatar/name, approved public qualifications, proposed or published rate, note, recorded status and public profile/action links; missing public information has an honest fallback.
2. **Given** an eligible candidate, **When** the owner confirms selection, **Then** one candidate is Selected, other pending applicants remain in reserve, the owner receives success feedback and the candidate's history reflects the recorded selection.
3. **Given** simultaneous selection or a role/status change, **When** confirmation occurs, **Then** at most one eligible selected candidate is retained; rejected attempts show the current recorded result rather than local success.
4. **Given** externally recorded In_Trial, Assigned or reopening, **When** the queue is refreshed, **Then** reserves remain Pending during trial, close only under the applicable authoritative outcome, and may be selected after an authorized reopening. No local selection button records Assigned.
5. **Given** a selection, recruitment closure or externally confirmed assignment, **When** its event is recorded, **Then** the appropriate notification handoff is identifiable. Event recording and actual email delivery are distinguished.

### User Story 7 - Track and withdraw my applications (Priority: P1)

As a verified Tutor in Tutor Mode, I can read my application history, inspect its retained class context and withdraw an eligible pending application. This is part of UC-15 / CLASS-01.

**Why this priority**: Tutors need an accurate result after applying and after recruitment changes.

**Independent Test**: Use an account with pending, selected, withdrawn and closed applications; compare it with a different Tutor account.

**Acceptance Scenarios**:

1. **Given** my applications, **When** history opens, **Then** cards show a useful class title/subject/level and recorded status, rather than a raw identifier as the title. Each has a retained class link and at most one primary application badge.
2. **Given** a Pending or Selected application, **When** displayed, **Then** it is clearly Waiting/yellow or Selected/green respectively. A red Class Taken by Another Tutor outcome requires evidence of another Tutor's assignment; closing recruitment alone is not that evidence.
3. **Given** a Selected application, **When** available actions are displayed, **Then** Schedule Reporting and Payment entries sit beside View Class; they hand off only to functioning authorized owning routes, otherwise remain disabled with an explanation and never simulate completion.
4. **Given** an eligible Pending application, **When** withdrawal is confirmed, **Then** the recorded Withdrawn status persists after reload and the Learner queue agrees; Selected/Assigned applications cannot be withdrawn through this action.
5. **Given** another Tutor's application or private address, **When** direct access is attempted, **Then** it is withheld. Owned historical request access retains only its permitted public fields.

### Edge Cases

- No verified Tutors, no reviews, zero owned requests/applicants/applications and no matching public classes each have an object-specific empty state and a usable next action.
- Hidden/deactivated Tutor profiles, suspended Tutors, self-application, role changes and account changes are re-evaluated at the action boundary. Late replies from an old account cannot populate the new account's screen.
- An unknown publication result preserves the original reference and payload, blocks blind resubmission and requires reconciliation; replay never claims that a changed draft replaced an already recorded request.
- Definitive permission, conflict, not-found or validation failures are distinct from unknown network/server outcomes. They do not permanently lock an otherwise eligible action.
- A class closed without assignment must not claim another Tutor received it. The Tutor who actually received an assignment must not see a badge claiming it went to someone else.
- An online request with stale physical-location input clears those location fields; copied private address/contact in remaining public text is still rejected.
- Eight-digit monetary text must not be mistaken for a phone number. Basic contact detection does not constitute comprehensive identity moderation.
- Missing duration in an incomplete historical request yields an explicit unavailable estimate, not a fabricated zero, guessed duration or broken screen.
- Unsupported source data, a delivery outage or an unavailable owning route must not be disguised with prototype fixtures or a success state.

## Requirements *(mandatory)*
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

### Functional Requirements

#### Scope, presentation and navigation

- **FR-001**: The feature MUST cover the seven journeys above under UC-12 through UC-16, including UC-14a/b. Shared authentication/account management, Tutor verification, UC-11 calendar viewing, UC-17 reporting, payments, insurance, messaging, review submission and AI search remain with their owners.
- **FR-002**: Pages MUST reuse the shared shell and match the named prototype compositions: white filter panels; three-column Tutor cards at 1,440 px; profile intro and information sidebar; three-step form; public-detail/application columns; candidate rows; and application-status cards. Data differences must not replace these layouts with unstructured text.
- **FR-003**: Shared typography, colors, control/card radii, spacing, focus, header and dialog rules MUST follow the shared UI guidelines. The 1,200 px outer container, 720 px form, 24 px desktop/tablet gutters and 16 px mobile gutters are preserved; pages do not add another shell.
- **FR-004**: At 390, 768, 1,024 and 1,440 px and 200% text enlargement, content/actions MUST remain readable and operable without page-wide horizontal overflow. Mobile stacks columns/actions without removing decision-critical fields. Touch targets are at least 44 px; statuses/progress labels are at least 14 px.
- **FR-005**: Search and queue return navigation MUST preserve the originating criteria/page and list position. Active navigation reflects nested screens and filters. Public profile links identify the same profile across search and queues; profile and account identities are not interchangeable.
- **FR-006**: Protected Guest actions MUST keep the current screen visible, show the shared sign-in-required modal, preserve a safe local destination and restore focus on cancel. After authentication the user reviews the action again. Wrong-mode and unverified states offer the appropriate mode/status action.
- **FR-007**: Loading, empty, validation, unavailable, confirmed success/failure and uncertain-result states MUST have distinct explanatory text and appropriate recovery actions. Success is announced as success; color alone does not communicate status.

#### Tutor search and public profile

- **FR-008**: Public discovery MUST include only administratively verified, currently public Tutors and support combined subject, exact level, gender, institution, district/area and budget criteria. Grades 1-12, University and Other are separate choices; Other supports adult/additional learning needs.
- **FR-009**: Search MUST provide rating-descending default order, ascending/descending hourly-price order, stable ties, total count and at most ten results per page. Missing ratings/rates must be explicitly absent and sorted after populated values for the affected criterion.
- **FR-010**: Search monthly budget tiers MUST be labeled as eight-hours/month comparisons, derived from hourly rates: below 1,000,000 ₫; 1,000,000-2,000,000 ₫ inclusive; over 2,000,000 through 3,000,000 ₫; over 3,000,000 through 4,000,000 ₫; over 4,000,000 through 5,000,000 ₫; and over 5,000,000 ₫ with no artificial upper cap. Profiles missing an hourly rate do not match an active budget tier. Comparison values MUST NOT be presented as actual tuition or commission amounts.
- **FR-011**: Results and public profiles MUST display approved name/avatar, verification, subjects, levels, institution, approved academic/teaching information, location/formats and declared hourly price. Missing images use initials/default avatars; missing data is not manufactured.
- **FR-012**: Profile review sections and search rating order MUST use existing verified review/reputation information from the owning source. This feature reads reviews; it does not create ratings, authorize verification or expose supporting credential images.

#### Request details, drafts and schedules

- **FR-013**: Creation MUST use three visible stages with a single explicit final publication action. Back navigation preserves the draft; validation gates forward movement and returns focus to a linked summary for failed submission.
- **FR-014**: A request MUST carry title, main/additional subjects, one exact level, positive tuition with hour/session unit, teaching format, declared learning text and valid availability. In-person requests require separate public street/district and private full address; online requests remove physical-location fields.
- **FR-015**: Optional student information, Tutor requirements and goals MUST be labeled as public at entry and review. Full house/building/apartment address and contact details MUST NOT enter the public listing or application note.
- **FR-016**: Fixed schedules MUST derive frequency and individual durations from recurring ranges. Flexible schedules MUST record possible windows separately from intended frequency/duration and validate the capacity of non-overlapping windows. Ranges use HH:mm, end after start, and no implicit overnight interval.
- **FR-017**: Tuition MUST use four weeks: price/session x sessions/week x 4, or price/hour x total weekly teaching hours x 4. Flexible tuition uses intended lessons, never all available window hours. Unequal fixed lesson durations are summed exactly and the basis is shown in review and class details.
- **FR-018**: Completed regular-learning preferences MUST allow one to seven distinct weekdays, with at least one valid time range, for both fixed and flexible schedules. An otherwise valid one-day schedule MUST NOT be rejected for lacking a second weekday; an empty completed schedule MUST be rejected at schedule-stage progression and publication. Multiple non-overlapping ranges on the same weekday count as one distinct day. An unfinished draft MAY omit the schedule and be saved as incomplete; present schedule groups still require validation and saving MUST NOT label the draft schedule-valid or publish-ready. Preserve intended-lesson counts, duration and capacity checks. Anh Võ confirmed the one-day scope decision on 2026-11-28 (D1).
- **FR-019**: Authenticated saved drafts MUST persist independently of one browser tab, remain private to their owner and recover confirmed fields/progress for the same account in another browser. Discarding a draft requires confirmation. Unconfirmed/failed saves must not be labeled saved; publication must not leave a resumable draft that silently creates a duplicate request.
- **FR-020**: Invalid edited fields MUST be identified on blur, corrected independently, and revalidated on progression/publication. Required markers, hint/error associations, controlled restored values and empty numeric values are preserved. Client validation must not substitute for authoritative enforcement.
- **FR-021**: Publication MUST record one logical request with its complete schedule and private details or no confirmed published result. The same logical publication reference MUST reconcile to the same saved result on retries, including after a lost response and a late completion.

#### Visibility, identity and authority

- **FR-022**: Public class cards and details MUST expose the same request reference, recruitment state, all subjects, level, public location/Online, original tuition/unit, frequency/duration, fixed/flexible ranges, public student context, Tutor requirements and goals. An omitted optional value has an explicit fallback.
- **FR-023**: Public class browsing MUST support subject (including additional subjects), grade and format filters with individual removal/clear-all. Closed, assigned or unreviewed legacy recruitment must not appear as an available public opportunity.
- **FR-024**: Private addresses, ownership/publication reconciliation secrets, private account data, credential files and historical payloads MUST be excluded from public/ordinary Tutor views. Private address is available only to its Learner owner or explicitly authorized administration/contact-release workflow.
- **FR-025**: Only the authenticated Learner owner in Learner Mode may manage owned requests, inspect the complete candidate queue, select a candidate or close recruitment. Tutor application and private history actions require verified Tutor eligibility and active Tutor Mode. General Admin read access does not grant these owner business actions.
- **FR-026**: Identity, eligibility, ownership, record state and privacy MUST be enforced for direct access and every write, including after a mode/account change. Client-supplied ownership/status values, demo account state and hidden controls are not authority.

#### Applications, selection and external outcomes

- **FR-027**: Application confirmation MUST identify the class, allow optional positive proposed tuition/unit and a non-contact note, and state that applying is not assignment. One Tutor/request pair has at most one logical application, including after withdrawal; an existing record is shown rather than silently resubmitted.
- **FR-028**: My Applications MUST show useful class title/subject/level, its retained class link, one recorded status and eligible actions. A Tutor cannot read another Tutor's private history.
- **FR-029**: The owner queue MUST display candidate names/avatars, approved public qualifications/rates, proposals/notes, statuses and links. Its pagination must not allow selecting another candidate when a previously selected candidate exists on another page; eligibility is authoritative across the whole request.
- **FR-030**: Confirmed selection MUST record one eligible Selected candidate, preserve remaining Pending applicants in reserve, and expose the same recorded outcome to both participants. Concurrent selections cannot create multiple active selections.
- **FR-031**: Trial scheduling, official assignment, commission collection and contact release MUST NOT be executed by a search, availability-entry, application or candidate-selection action. Queue/history may display authorized external results; selecting a candidate alone does not imply a trial, payment or Assigned class.
- **FR-031a**: Per the confirmed scope decision of 2026-11-28, Learners MUST NOT be asked to submit trial availability or choose a trial slot. The Tutor contacts the Learner privately to agree a trial date; no in-app trial booking, confirmation or new chat capability is required by this feature. Fixed/flexible regular-learning preferences, their validation and the four-week tuition estimate MUST remain. Private coordination alone MUST NOT be presented as an authoritative recorded trial outcome. This decision does not remove the trial itself or alter payment, commission or contact-access policies.
- **FR-032**: While an authoritative trial is in progress, remaining candidates MUST stay Pending. After official assignment elsewhere is confirmed, affected reserve applications display the appropriate closed outcome. An ordinary recruitment closure is visibly distinct from a class being assigned to another Tutor.
- **FR-033**: Only eligible Pending applications may be withdrawn after confirmation. Withdrawal, recruitment closure and external reopening MUST preserve history and refresh both participant views; only the owning external workflow may authorize reopening.
- **FR-034**: Selected applications MUST provide Schedule Reporting and Payment entries beside View Class. Enabled entries open actual authorized owning routes with the correct class/application context; unavailable integrations are disabled with a visible explanation, not a broken route or fake workflow.
- **FR-035**: Selection, closure and assignment MUST identify their appropriate notification event/recipient handoffs. Selected-candidate communications use the recorded request reference, monthly tuition basis and externally determined applicable plan/amount/deadline. Actual email delivery belongs to the notification owner and cannot be claimed from event creation alone.

#### Recovery and operational correctness

- **FR-036**: Unknown write results MUST preserve a stable reference and safe input, prevent blind automatic retry and allow read-only reconciliation. A replay returns the authoritative saved payload, never falsely confirms a newly edited payload.
- **FR-037**: Permission, missing-record, conflicting-state, invalid-input and service-unavailable outcomes MUST have distinct safe recovery semantics. Definitive rejections do not permanently lock valid actions; uncertain outcomes stay unresolved until checked. Raw internal errors are not shown.
- **FR-038**: Successful publication, application, selection, withdrawal and closure MUST survive reload and be observable through the other authorized participant's view. Sample/mock records, browser-only state or optimistic messages do not satisfy persistence acceptance.
- **FR-039**: Shared session expiry, account switching and sign-out MUST withhold stale private content, discard old in-memory action state and ignore late replies. Durable drafts remain protected owner records, not a mechanism for sharing data between accounts.
- **FR-040**: Existing completed-work claims MUST be distinguished from requirements. Each acceptance journey needs recorded evidence against the real integrated system; source inspection, generated tests and mocked responses alone are not end-to-end evidence.

### Key Entities *(include if feature involves data)*

- **Public Tutor Profile**: a public verified teaching identity, distinct from the account identity, with approved qualifications, areas, subjects, levels and rates.
- **Verified Review / Reputation**: feedback proven to originate from eligible delivered learning, with public display and rating-order information owned by the review module.
- **Tuition Draft**: owner-scoped saved progress and inputs that are not yet a publicly advertised request; saved confirmation and publication recovery context remain distinguishable.
- **Tuition Request**: the Learner-owned learning need, original tuition basis, public fields, private location association, recruitment state and publication reference.
- **Availability Range**: one weekly day/start/end option; fixed lessons and flexible possibilities have different billing meanings.
- **Class Application**: one Tutor/request relationship with optional proposal/note, recorded lifecycle, selected timing and retained class context.
- **Selection / External Class Outcome**: evidence of candidate choice versus authorized trial/assignment/reopening, including the reason needed to interpret closed applications truthfully.
- **Notification Handoff**: the event, recipient context and delivery state for selection/closure/assignment communications; it is distinct from a delivered email.

## Success Criteria *(mandatory)*
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

### Measurable Outcomes

- **SC-001**: All seven user journeys pass their acceptance scenarios using real owner/other-Learner, approved/unverified/suspended Tutor and Guest cases; each claimed outcome has recorded input, observed result and evidence. The confirmed one-day minimum is tested for both fixed and flexible regular-learning schedules.
- **SC-002**: All named feature layouts in FR-002 satisfy their visible structural anchors against the approved prototype at 1,440 px, and remain operable at 390, 768 and 1,024 px and 200% text enlargement, with zero page-wide horizontal overflow or inaccessible primary actions.
- **SC-003**: Main feature pages reach a usable state within three seconds; filtered search completes within two seconds for up to 1,000 public Tutor profiles. Verify the thresholds for at least 95% of measured journeys under the recorded normal-network test profile and a separate 100-concurrent-user basic-operation run (Vision NFR-03/04/05).
- **SC-004**: Repeated and concurrent publication/application attempts yield exactly one logical record for the same reference/pair. Competing candidate confirmations yield at most one active selected candidate. Reloaded participant views agree with the recorded outcome in every concurrency acceptance case.
- **SC-005**: Every negative-access acceptance case withholds private addresses, contact channels and credential images; no public page or response reveals those values. All attempted wrong-account/wrong-mode writes are rejected without changing the protected record.
- **SC-006**: Fixed-hour, fixed-session, unequal-fixed-duration and flexible-capacity examples produce the declared four-week tuition exactly. Unknown historical duration is labeled unavailable and never guessed as zero tuition.
- **SC-007**: The same authenticated owner recovers the last confirmed saved draft and stage from a second browser; a different account cannot retrieve it. Confirmed failures preserve safe editable input; unknown outcomes reconcile without another logical publication.
- **SC-008**: Waiting, Selected, Withdrawn, closed recruitment, trial and externally verified assignment outcomes remain distinguishable. No acceptance path records payment, contact release or Assigned solely through application/selection.

## Assumptions
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

- The scope remains Anh Võ's four feature areas. Restoring visual composition does not authorize changing HOME, authentication, Tutor verification, calendar, review submission or financial workflows owned by other members.
- Confirmed by Anh Võ on 2026-11-28: retain fixed/flexible schedules for official lessons and remove Learner trial-availability collection. Trial dates are arranged privately by the Tutor and Learner. This is not a decision to remove regular schedule input, abolish trials, add messaging, expose contact details or change fees. Any legacy trial-booking reference in a prototype or prior specification is not a target interaction for this rebuild.
- The feature use-case document and Vision define desired business behavior; the HTML supplies feature layout/interaction references, and the shared guidelines govern presentation. Fictional prototype records/ratings are illustrative and cannot become production fallback data. Constitution conflicts are reported, not silently overridden.
- Existing title (5-200 characters), subject (2-100 characters), up to 20 distinct additional subjects, 1,000-character free-text/location fields, one-to-seven intended weekly lessons, positive 1-1,440-minute duration and up to 100 ranges are retained as current validation-limit assumptions for planning. Fixed schedules use one-to-seven lesson ranges; multiple non-overlapping ranges on a day are allowed. The confirmed minimum is one distinct weekday for regular-learning preferences (D1).
- Monthly search comparison is eight teaching hours per month, while a particular request's monthly tuition always uses its own intended schedule over four weeks. These are separate user-facing quantities.
- Authoritative profile/review/identity sources, durable owner drafts, external outcome evidence, shared reporting/payment routes and notification delivery are dependencies. Their absence does not waive the requirements; the capability inventory records gaps for Plan.
- Durable draft recovery applies to confirmed saved fields for the same account, not passwords, uploaded identity files or unconfirmed keystrokes. A declared saved draft remains until its owner discards it or publication reconciles; future retention-policy changes require an explicit requirement decision.
- Stable tie ordering and placing missing ratings/prices after populated values are explicit product assumptions for consistent comparisons. The measured performance profile and fixture scale are recorded with evidence; this Specify run makes no performance or live-system completion claim.
- Published-request editing is not introduced by the supplied UC-14 creation/closure flows. It remains outside this baseline unless explicitly added; the current absence of an editing operation must not be hidden by composing unrelated partial writes.
- D1 is resolved by Anh Võ's explicit instruction to allow learning from one day per week. No requirement clarification remains. The constitution still contains the older two-day/trial-booking wording; record its reconciliation as a shared-document follow-up in Plan, without claiming that team ratification or a constitution amendment has already occurred. This specification changes neither the constitution nor shared data contracts.
