# Use-Case Specifications: Tutor Search, Tuition Requests & Class Applications
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

## 1. Scope & Deliverable Boundary
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

This document specifies only Anh Võ's four feature areas. Public tutor profiles and request schedules/candidate queues are subordinate screens of these areas, rather than additional modules.

| Feature area | Included use cases and screens |
| --- | --- |
| Tutor Search | UC-SRCH-01 / UC-12: search and non-rate filters; UC-SRCH-02 / UC-13: public tutor details with an honest review fallback. |
| My Tuition Requests & Admin Candidate Queue | UC-REQ-01 / UC-14: Learner request list, creation, and read-only status tracking; UC-REQ-02 / UC-14a–b: fixed schedule or flexible availability; UC-REQ-03 / UC-16: Administrator candidate selection and reserve display (distinct from UC-09 tutor verification). |
| Class Board | CLASS-01 / UC-15: browse public requests, inspect class details and submit a tutor application. |
| My Applications | CLASS-01 / UC-15: inspect the tutor's submitted applications and their recorded statuses. |

The scope is UC-12 through UC-16. The [shared UI/UX guidelines](../share-ui-ux-guidelines/shared-ui-ux-guidelines.md) and [shared visual reference](../share-ui-ux-guidelines/prototype-shared-ui-ux.html) govern presentation.

### 1.1. PA3 versus PA4
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

| Stage | Deliverable for these four feature areas |
| --- | --- |
| **PA3 - specification** | Use-case flows, alternative flows, preconditions/postconditions, business constraints, screen flow, a local HTML mockup, and desktop/mobile illustrations. All interactive results are fixture demonstrations. |
| **PA4 - implementation** | Production frontend screens/components and integration, backend services/APIs and authorization, database design/migrations/constraints, persistent storage and end-to-end tests for the four feature areas. |

The HTML is a disposable specification mockup, not the production frontend. No PA3 mock interaction demonstrates a deployed API, a database write, a delivered email or a completed payment. The future system behavior described below is a requirement for implementation in PA4; it is not a completion report.

### 1.2. External Preconditions & Interfaces
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

| Outside this feature specification | Boundary used here |
| --- | --- |
| Landing page, registration, sign-in/out and personal account management | An authenticated Learner or an approved Tutor is a precondition for the relevant action. The shared header retains the same role/account/sign-in entries as the other prototypes. Named cases supply the sample context; these entries lead to integration handoffs, not a separate authentication or account implementation. |
| Tutor onboarding and credential verification | Search/profile screens read public verification badges. Tutor approval is a precondition for application; this artifact does not approve profiles. |
| Calendar, messaging, schedule reporting, trial coordination, payments, insurance and administration | Keep the shared navigation entries and their destinations for later composition. These destinations show a named handoff rather than a feature workflow. The candidate queue may display an externally recorded In_Trial or Assigned result; it does not create that result. |
| Notifications after selection or official assignment | Specify the event and intended recipient at the interface boundary. Delivery belongs to the notification/assignment workflow; no email is sent by this mockup. |

## 2. Use-Case Specifications
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

### 2.1. UC-REQ-01 - Post Tuition Request / My Requests
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

On an unsuccessful submission, focus the visible alert above the review form. An uncertain result retains the publication key and presents “Kiểm tra trạng thái” while duplicate publication stays blocked.

[Mobile recovery after an uncertain submission](../images/tuition_request_search/publication-recovery.png)

**System ID:** UC-14. **Primary actor:** Learner. **Purpose:** Review owned requests and publish a clearly described tuition need to the Class Board.

**Preconditions:** The actor has a valid Learner session supplied by the authentication module. The request being inspected belongs to that Learner.

#### Basic Flow

| Step | Learner action | Required system behavior |
| --- | --- | --- |
| 1 | Open My Tuition Requests (`/requests`). | Show the Learner's requests with clean aligned top-right status pills (using distinct soft blue `--info` pills for **Đang tuyển** vs green `--success` pills for **Đã giao lớp**, and readable Vietnamese pause reasons via `formatRecruitmentPauseReason()`), subject/level, optional nominated preferred tutor summary, full composed private address on `in_person` records, schedule and recorded status across 4 status filter tabs (**Tất cả**, **Đang tuyển**, **Đã giao lớp**, **Đã đóng** — omitting a standalone **Đang học thử** tab while displaying any legacy `in_trial` record under **Tất cả** badged **Chờ cập nhật trạng thái**); omit redundant `Mã yêu cầu:` card footers; offer Create Tuition Request. Use a 30-second in-memory cache scoped by account, role, and session generation (never persisted to browser storage; invalidated on `?published=`, mutations, or `401`/`403`) with background refresh, and gate **Đóng yêu cầu** / confirmation actions until fresh server data arrives. |
| 2 | Enter a 5–200 character title for a new request (`/requests/new`, standalone or from `UC-SRCH-02` via `preferredTutorProfileId`), select a primary subject from the select-only dropdown, optionally enter comma-separated additional subjects, and choose a level. | Restrict primary subject (`Môn học chính`) to a `<select>` dropdown (`10` canonical subjects including `IELTS`, plus any approved subjects of a targeted Direct Registration tutor) while keeping `Môn học bổ sung (nếu có)` as a free-text comma-separated input. Offer Grade 1 through Grade 12 individually, University, and Other - Working adults / Additional learning. When launched with a valid verified, public, non-self `preferredTutorProfileId`, use the targeted heading **`Đăng ký học với gia sư [Tên gia sư]`** directly, omit redundant Step 1 subtitle/summary banner/**Bỏ đề xuất** controls, keep the implicit nomination validated through publication (`Step 3` check + private Direct Tutor Registration flow), prefill only untouched empty compatible fields (subject, grade, single-format learning mode), and show a clear Vietnamese warning on self/unavailable nominations while preserving normal public posting. |
| 3 | Enter tuition amount (`Học phí/buổi`), session duration, teaching format and location. | Require a positive per-session amount (`Học phí/buổi`, `'session'` / `₫/buổi`, `step=10000`, `min=0` while enforcing `> 0`) for all new requests; there is no fixed 100,000 VND floor, and Tutor hourly/per-session pricing filters are out of scope. Historical `'hour'` records remain readable as `₫/giờ` without silent conversion or automatic closure. Omit noisy `(công khai)` / `(công khai, tùy chọn)` label suffixes and remove the legacy ambiguous `Khu vực` label. For in-person learning, require public street name (`Tên đường`), `Quận / Huyện`, and `Thành phố *` (defaulting to `"TP. Hồ Chí Minh"`, stored in `public_area`) separately from the mandatory private full address (`Địa chỉ học riêng tư`), composing both creation and read-side views (`Step 3`, `/requests`, `/requests/[id]/applications`, released contact) into a single deduplicated `[Số nhà], [Tên đường], [Quận / Huyện], [Thành phố]` string. Online requests display their online format instead of a physical address. |
| 4 | Enter mandatory public student information (`Thông tin người học`), tutor requirements (`Yêu cầu gia sư`) and optional learning goals, then invoke UC-REQ-02. | Require both **Thông tin người học** and **Yêu cầu gia sư** (`*`, enforced by both Frontend and Backend validation) and preserve all entered information while collecting the desired schedule. For Other, allow needs such as workplace English or additional skills to be described in notes. |
| 5 | Continue to the review step. | Display title, subject/level, unit and amount, frequency/duration, four-week tuition estimate, public location, private address, student information, tutor requirements, learning goals, optional nominated preferred tutor summary, and all selected ranges. |
| 6 | Explicitly confirm publishing. | Register one Available request in the target system (persisting optional immutable `preferred_tutor_profile_id` after verifying verified/public/non-self eligibility at database and backend layers). Standard public requests expose only public fields on the Class Board. When `preferred_tutor_profile_id` is set, Migration `#24` sets `is_direct_booking = true` and `direct_booking_expires_at = created_at + 7 days`, restricting visibility strictly to the owning Learner, the single targeted Tutor, and Administrators without publishing onto public discovery. |
| 7 | Return to the request list (`/requests`). | Display the concise publish banner **`"Yêu cầu học của bạn đã được ghi nhận."`** (without exposing raw UUIDs or card-footer `Mã yêu cầu:` lines) and allow the Learner to track request status and read-only applicant counts while Administrators manage candidate selection under UC-REQ-03. |

#### Alternative & Exception Flows

* **Invalid fields:** Identify each missing field or invalid/non-positive amount beside the field and in a linked error summary; preserve safe input.
* **No owned requests:** Name the empty object and offer creation of a request.
* **Cancel or leave an edited draft:** Ask whether to continue editing or discard; canceling the dialog retains all fields.
* **Confirmed submission failure:** Show failure and retain safe input for an explicit retry.
* **Direct Tutor Registration Invitation & Matching-Class Alert (`UC-14` `direct_booking_invite` vs `class_match_alert`):** Immediately after a tuition request is durably published in `'available'` status (not paused or flagged for review), the shared Dual-Channel Notification Engine executes fault-isolated notifications without rolling back request creation if notification delivery fails:
  1. If `is_direct_booking = true` (`preferred_tutor_profile_id` set to a verified, public, non-self Tutor profile), enqueue exclusively one deduplicated `direct_booking_invite` (`target_area = 'tutor'`, `action_href = '/classes/{id}'`, zero Learner PII) to the targeted Tutor's **In-App Notification Bell** and **Email**, firing **zero** `class_match_alert` broadcasts to other tutors. If the Tutor declines (**Từ chối dạy**), fails to respond within 7 days (`direct_booking_expired`), or fails to settle the fee within 24 hours after accepting (`direct_booking_unpaid_cancelled`), the system closes the request to `status = 'cancelled'` with an explicit Vietnamese `closure_reason` and notifies the Learner privately (instead of reopening publicly).
  2. Otherwise (standard public request with `is_direct_booking = false`), evaluate all public, verified, non-suspended Tutor profiles (`verification_status = 'verified' AND is_public = true`, excluding the request owner) on normalized subject intersection, grade level, teaching format, and normalized in-person teaching district, and enqueue deduplicated `class_match_alert` notifications (`target_area = 'tutor'`, `action_href = '/classes/{id}'`) to both the **In-App Notification Bell** and **Email**.
* **Uncertain submission result:** Keep the request reference and draft, block duplicate sending, and check the recorded result first. Open an existing result if found; allow an explicit retry only when no record is confirmed; otherwise keep the outcome unknown.
* **Close an open request:** Require confirmation and a reason; record closure and specify the resulting applicant-notification event. No payment, trial cancellation or refund is performed by this use case.

**Postconditions:** Success creates one logical Available request; failure creates no confirmed result. An unknown outcome remains unresolved until checked. These are future-system requirements; PA3 records only the browser fixture outcome.

**Special requirements:** Public fields follow the CLASS-01 field contract below. The public street name is separate from the private full address: house/building/apartment numbers and contact details must never be included in the public projection. Learner information and tutor requirements are mandatory; goals are optional. Preview all three fields before publication; prompts discourage identifying or contact information. PA4 enforces this boundary beyond the mockup prompts. In the agreed PA4 scope, the authenticated wizard retains its draft only in React memory while moving between its three steps. Reloading or leaving the wizard resets the draft; no server draft API, database draft, or browser storage is used. Publishing remains duplicate-safe and reconciles uncertain results before allowing an explicit retry. The HTML prototype follows the same in-memory draft boundary.

### 2.2. UC-REQ-02 - Select Desired Schedule & Availability
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

**System IDs:** UC-14a / UC-14b. **Primary actor:** Learner. **Purpose:** Describe when learning is desired as part of a request, without booking a lesson.

**Precondition:** The Learner is editing a request through UC-REQ-01.

#### Basic Flow

| Step | Learner action | Required system behavior |
| --- | --- | --- |
| 1 | Select Fixed Schedule or Flexible Availability. | Keep the two meanings explicit. |
| 2a | For a fixed schedule, choose `1`–`7` weekly days and start or end times (`HH:mm`, 15-minute picker steps `00/15/30/45`). | Record the desired recurring lessons; support **bidirectional auto-calculation** (editing start computes `end = start + duration`; editing end computes `start = end − duration`), preserve each weekday's last-edited anchor in local wizard state when `session_minutes` changes (never serializing anchor state into API payloads), enforce same-day bounds (`00:00–23:59`) by disabling out-of-range picker options and clearing/blocking Step 2 on overflow without silent `23:59` clamping, and enforce one **uniform session duration (`Thời lượng/buổi`)** across all selected days (any positive integer duration such as `75` or `100` minutes remains valid). |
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
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

**System ID:** UC-16. **Primary actor:** Administrator (`is_admin = true`). **Secondary actors:** Learner (request owner, read-only status tracking), Applicant Tutor. **Purpose:** Review open class requests and applicant profiles in the Admin Portal, select one eligible Verified Tutor candidate, and preserve remaining applicants in reserve.

> **Boundary vs. `UC-09`:** `UC-09` governs Administrator verification of Tutor onboarding credentials (granting `Verified` status) and Tutor suspension/reinstatement. `UC-16` governs Administrator selection of one already-verified, non-suspended Tutor applicant for a specific open tuition request. The Learner remains the owner of the tuition request (`user_id`) and tracks outcomes in My Tuition Requests without directly selecting a tutor.

**Preconditions:** The actor is an authenticated Administrator (`is_admin = true`) accessing the Admin Portal candidate queue. The target tuition request is `available`, not paused (`recruitment_paused_at IS NULL`), has no active `selected`/`trial_scheduled`/`assigned` application, and the chosen applicant is a verified, non-suspended Tutor with a `pending` application.

#### Basic Flow

| Step | Administrator action | Required system behavior |
| --- | --- | --- |
| 1 | Open the Candidate Selection view in the Admin Portal (`/admin?view=selections`). | List open public tuition requests (`is_direct_booking = false` — private direct tutor registrations bypass Administrator selection and go directly to the targeted Tutor) with their status (pinned top-right beside long titles and locations without wrapping below metadata), schedule/tuition basis, and applicant counts; run 10-second silent visibility-aware polling comparing full list status fingerprints (catching status transitions even when total count stays unchanged) and show a top-of-list **`Cập nhật danh sách`** banner when changes arrive rather than overwriting Admin review mid-scan; allow opening a specific request's applicant queue without exposing raw engagement UUIDs in selection banners or status summaries. |
| 2 | Open a request's applicant queue and inspect candidates. | Show applicant names, public qualifications, proposed rates, recorded statuses, a distinct **Người học đề xuất** badge (icon + text, non-color-only) on any applicant matching the Learner's nominated tutor (plus request-header summary visible to Admin and Learner owner), and public profile links (`UC-SRCH-02` / `UC-13`) preserving Admin queue return context; run 10-second silent visibility- and modal-safe polling detecting per-application status/note/timestamp changes (such as `withdrawn -> pending` reapplications) and surfacing an inline **`Cập nhật danh sách`** banner without disrupting open selection or profile modals. |
| 3 | Choose one eligible `pending` applicant. | Ask for explicit confirmation; explain that selection records `Selected` (not `Assigned`), keeps other applicants `Pending` in reserve, and opens the 24-hour payment window for the selected Tutor. |
| 4 | Confirm selection. | Enforce Admin authorization in API, service, and database RPC (`select_tuition_candidate`); record `selected` status and the internal `candidate_selected` audit event in `tuition_request_events`, and keep other applications `Pending` in reserve. |
| 5 | Track subsequent lifecycle updates (Admin & Learner read-only view). | Display externally recorded status (`In_Trial` / `Assigned`). For prepaid classes, reserve applicants are closed (`closed_unselected`) and emailed only after verified full prepaid fee settlement records `Assigned`. For postpaid classes, reserves stay `Pending` through deposit payment and trial teaching, and are closed and emailed only after verified full 35% fee settlement records `Assigned`. |

#### Alternative & Exception Flows

* **Unauthorized actor (Guest, Learner, or Tutor):** Reject selection API and database RPC calls (`401`/`403` and DB exception `'Administrator privileges required'`). Learner views show read-only status tracking without selection controls.
* **No applications:** Show an appropriate empty state.
* **Cancel selection confirmation:** Leave the queue unchanged.
* **Stale state / concurrent selection / paused recruitment:** Reject duplicate active selections or selections on paused/closed requests (`409` / DB exception), refresh the latest queue state, and never create two simultaneous selections.
* **Ineligible applicant (withdrawn, non-pending, or unverified/suspended Tutor):** Reject selection at backend and database levels.
* **Reopening after cancellation/dispute:** If the owning workflow cancels/reopens recruitment, preserve remaining `Pending` candidates so an Administrator can select another candidate without recreating the request.

**Postconditions:** One candidate is `selected` (with `candidate_selected` logged internally in `tuition_request_events`) or the queue remains unchanged. Request ownership (`user_id`), Tutor identity, and downstream payment/insurance workflows remain unchanged. Selection never changes the class directly to `Assigned`.

**Special requirements:** `Pending`, `Selected`, `In_Trial`, and `Assigned` states must be distinguishable in words. No reserve email is sent at selection, deposit payment, trial teaching, selection expiry, or reopening.

### 2.4. UC-SRCH-01 - Search & Filter Tutors
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

**System ID:** UC-12. **Primary actor:** Visitor or Learner. **Purpose:** Find public verified tutor profiles matching a learning need.

**Precondition:** The user opens Tutor Search. Browsing public records does not require this feature to implement authentication.

#### Basic Flow

| Step | User action | Required system behavior |
| --- | --- | --- |
| 1 | Open search. | Show public verified tutors (12 per `/tutors` page, 10 on `/`), filters and deterministic default ordering over persisted public attributes. |
| 2 | Choose keyword (`q`), subject, grade, public gender (`approved_gender`), school/training institution, area/district, and teaching format. | Combine the selected criteria; provide 14 distinct levels: Grades 1–12 individually, University, and Other - Working adults / Additional learning. Display `"Chưa cung cấp"` when public gender is absent (`null`) and `"Không muốn chia sẻ"` for `prefer_not_to_say`, and never read private applicant gender. |
| 3 | *(Updated PA4 Scope — Non-Rate Search)* | Tutor pricing filtering, sorting, and public Tutor pricing/duration display are **dropped** from `UC-12`/`UC-13` (matching `20261130100000_deprecate_tutor_desired_hourly_rate.sql`, which removed `hourly_rate_vnd` from `public.public_tutors`); do not synthesize rates or price tiers. |
| 4 | Browse results and pages. | Show at most ten results per page and meaningful empty/loading/failure states. |
| 5 | Open a profile and return. | Invoke UC-SRCH-02 and retain filters, ordering and list/scroll position. |

**Alternative flows:** No matching result keeps filters visible with individual removal and clear-all controls. Failed loading offers retry without fabricating results. An Other/English filter returns representative tutors for adult additional-learning needs.

**Postconditions:** The user sees the public matches or a clear recovery state. No application, request, booking or payment is submitted by searching.

**Special requirements:** Display honest non-fabricated state (`Chưa có đánh giá xác thực`) until verified `UC-23` rating data exists in `public_tutors` and `public_tutor_reviews`. Once `UC-23` is enabled in PA5, `/tutors/[id]` (`UC-13`) and `/tutors` (`UC-12`) render persisted average ratings, review counts, `Gia sư nổi bật` badges (`>= 4.00` stars and `>= 1` active review), and partially masked Learner reviews while never exposing private addresses, Tutor pricing, or mock `Đặt học thử` buttons. AI search is a separate feature and is not implemented here.

### 2.5. UC-SRCH-02 - View Public Tutor Profile & Existing Reviews
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

**System ID:** UC-13. **Primary actor:** Visitor or Learner. **Purpose:** Read public information before deciding to create a request or inspect an applicant.

**Precondition:** The selected profile is public and administratively verified.

**Basic flow:** Open a profile from the embedded homepage directory, standalone `/tutors`, or the candidate queue (`profile_id` routing); display public biography, qualifications/verification badges, public gender (`approved_gender`; `"Chưa cung cấp"` when absent, `"Không muốn chia sẻ"` for `prefer_not_to_say`), subjects, exact supported levels, teaching area/format (omitting any duplicate right-hand `"Thông tin xác minh & quyền riêng tư"` summary box — with zero Tutor pricing). Directly beneath the profile narrative and **above** the Google Maps–style verified rating breakdown & masked Learner reviews (`UC-23`, or honest `"Chưa có đánh giá xác thực"` when empty), for Guests and Learners viewing another verified Tutor's profile outside Admin contexts (`!isAdmin`, `from !== "admin-selections"`, and non-self `account_id`), provide the primary CTA **Đăng ký học với gia sư này**: Guests open the shared `SignInRequired` dialog preserving `next=/requests/new?preferredTutorProfileId={id}`, Learners navigate directly to the prefilled wizard, and Tutors in Tutor Mode receive a one-step confirmation dialog to switch to Learner Mode before navigating. Return safely to the originating homepage (`Quay lại trang chủ`, preserving `/?...` filters, page, and embedded scroll position), `/tutors` (`Quay lại kết quả`), or candidate queue while rejecting protocol-relative/external `returnTo` values.

**Alternative flows:** A missing, hidden or inactive profile produces a clear unavailable state with a route back. Loading and failure states must not present private records as public.

**Postconditions:** Only public information has been viewed. The use case does not submit ratings, edit a teaching profile, verify credentials, start chat or book a trial.

### 2.6. CLASS-01 - Browse Class Board, Apply & View My Applications
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

**System ID:** UC-15. **Primary actor:** Verified Tutor. **Purpose:** Discover an open request, apply once, and inspect the submitted application.

**Preconditions:** Browsing uses public class fields (read-only for Guests). Submitting requires an authenticated, verified, non-suspended Tutor in Tutor Mode supplied by other modules and a request still accepting applications.

#### Basic Flow

| Step | Tutor action | Required system behavior |
| --- | --- | --- |
| 1 | Open the Tutor homepage or select **Bảng tin lớp** in the Guest/Learner/Tutor header. | Tutors see the cards immediately on `/`. Wait for authentication session resolution (`authLoading` settled) before restoring or fetching board data; once resolved, restore `sessionStorage`-cached **public** class cards on return or reload scoped by viewer, role, and query (filters, page, page size), then revalidate in the background (`AbortController` + sequence guard, stripping private items on bfcache restore or error retention). Never persist private direct invitations (`is_direct_booking = true`) in public caches or leak cached entries across accounts/sign-out, clear cache and scroll on viewer change, and invalidate cached pages on request/application mutations. Both `/` and `/classes` update the cards via database-level pagination (unchanged `/api/classes` API, with background direct-booking expiry handled by the active maintenance worker) as each subject, grade, area, schedule or session fee filter changes. Both views offer one reset action, label schedules **Lịch cố định** or **Lịch sắp xếp**, and persist applied filters in the URL. Preserve board scroll in `sessionStorage` keyed by board location (`home`/`classes`, not viewer), use safe `returnTo` detail navigation, and compact scannable Class Cards featuring a slim 1-line blue header bar (`MS: REQ-XXXXXX` · status & **Lịch cố định** / **Lịch sắp xếp**), inline `Label: Value` rows with icons displaying uniform 4-week monthly tuition (**Học phí: X ₫/tháng ước tính cho 4 tuần, chưa trừ phí nhận lớp (Y ₫/buổi or Y ₫/giờ)** computed via `sessions_per_week × 4`, or `× (session_minutes / 60)` for legacy hourly classes, without mutating backend fees or insurance formulas), optional clamped requirements (omitting empty placeholder lines, repeated per-card footers, calendar-month pickers, and board-top disclaimer banners), and zero **Đăng yêu cầu học** buttons. For the single targeted verified Tutor of live active direct registrations (`is_direct_booking = true`), pin those gold-badged **Đăng ký trực tiếp · Dành riêng cho bạn · Ghim đầu trang** cards at the top of page 1 (strictly invisible to Guests and all other Tutors and excluded from public cache persistence). |
| 2 | Open class details (`/classes/[id]`). | Show the same public field values as the board card without duplicating the inline schedule summary line above the slot tiles, using distinct headings (**Lịch học cố định** for fixed schedules vs **Giờ rảnh của người học** for flexible schedules), returning to the filtered board when available or `/classes` otherwise (restoring cached public cards, active filters/page, and saved scroll position while revalidating in the background), preserving address/contact privacy. When `GET /api/classes/{id}` and `/viewer-state` identify an active private direct booking (`is_direct_booking = true AND is_targeted_for_viewer = true`), render the **Đăng ký học trực tiếp dành riêng cho bạn** banner with **Xác nhận dạy** and **Từ chối dạy** instead of **Ứng tuyển nhận lớp**; non-targeted callers receive `404`/`403` and zero private details. |
| 3 | Choose Apply to Class (or respond to Direct Registration). | For normal public classes, show a streamlined confirmation modal with the request identity, class rate summary, prefilled optional note (`proposed_rate: null`, no proposed-rate override field), and authoritative suspended-tutor status alerts; if the Tutor previously withdrew (`withdrawn`) on an open non-paused public request, offer **`Ứng tuyển lại`** (`reason = 'can_reapply'`) via `reapply_tuition_application()`. State that application is not assignment; if a network timeout or `5xx` leaves submission uncertain (`TuitionOutcomeUnknownError`), retain the draft and present **`Kiểm tra trạng thái đơn`** to sync server state before allowing retry. For targeted direct registrations (`can_accept_direct`), clicking **Xác nhận dạy** invokes `POST /api/classes/{id}/direct-accept` and routes immediately to `/transactions/{engagementId}/plans` to select a fee plan, while clicking **Từ chối dạy** opens a confirmation modal (`POST /api/classes/{id}/direct-decline`), cancels the direct request cleanly (`status = 'cancelled'`), and notifies the Learner. |
| 4 | Confirm application (or reapplication). | Register one Pending application (or restore the existing `withdrawn` row back to `pending` via `reapply_tuition_application()`, preserving `applied_at`, `UNIQUE (request_id, tutor_id)`, and logging `'application_reapplied'` audit history) for this Tutor/request pair in the target system. |
| 5 | Open My Applications (`/applications`). | Show each submitted application once with aligned single-row top-right status pills (never dropping below metadata on compact viewports), its request link and recorded status (`pending`, `selected`, `trial_scheduled`, `assigned`, `withdrawn`, `closed_unselected`), omitting redundant raw `Mã đơn:` footer hex prefixes and rendering the card footer only when actions are available. Only verified full fee settlement confirming that another Tutor received the class (`Assigned`) closes pending reserves and displays Class Taken by Another Tutor. For `withdrawn` rows whose target class remains open and unpaused, guide the Tutor to **`Xem lớp / Ứng tuyển lại`** directly on the class detail page. For eligible active engagements, show the conditional read-only transaction link beside View Class. Use a 30-second in-memory cache scoped by account, role, and session generation (never persisted to browser storage; invalidated on mutations or `401`/`403`) with background refresh, and gate **Rút đơn ứng tuyển**, **Xác nhận rút đơn**, and **Khởi tạo kết nối lớp học** until fresh server data arrives. |
| 6 | Return to the same class. | Display the current application status when `pending`/`selected`/`trial_scheduled`/`assigned`/`closed_unselected`, or offer **`Ứng tuyển lại`** (`withdrawn -> pending`) if previously withdrawn while the class remains open and unpaused, preventing duplicate rows. |

#### Public Class Listing Field Contract

The board card and detail screen use the same public request data. The reference layout supplies information categories; it does not introduce a contact section, a brokerage banner or a payment workflow.

| Field | Required presentation |
| --- | --- |
| Teaching subjects | Main subject and any additional subjects declared for this request; show all of them. |
| Grade / level | One of Grades 1–12, University, or Other - Working adults / Additional learning, matching the request form and search levels. |
| Public location | For in-person learning, street name, district and city/general area only. Never display house/building/apartment numbers or the private full address. For online learning, display Online. |
| Tuition | The Learner's exact amount and stored unit: `VND/session` (`₫/buổi`) for new requests, or preserved `VND/hour` (`₫/giờ`) for historical legacy hourly records — displayed together with uniform `Thời lượng/buổi`. Never silently convert between `₫/buổi` and `₫/giờ` or mix units in filters; Tutor application proposed rates MUST match the target class's stored billing unit (`F6`). |
| Lesson frequency and duration | Sessions per week (`1`–`7`) and uniform `Thời lượng/buổi` (minutes per session). Even when Fixed Schedule days and start times vary, all sessions share the same `session_minutes`; for flexible requests, intended frequency/duration stays distinct from selectable availability windows. |
| Time preferences | Explicit Fixed Schedule or Flexible Availability label, weekly days and HH:mm start/end ranges. Availability windows are possibilities, not all purchased lessons. |
| Student information | Voluntarily supplied public learning context, such as school level, current proficiency or working-adult status. Show Not provided when omitted. |
| Tutor requirements | Public desired qualifications, experience or teaching approach. Show No additional requirements when omitted. |
| Learning goals | The Learner's public goals/notes; retain meaningful adult-learning needs. |
| Teaching format | In person (at home) or Online, as selected by the Learner. |

No contact field or contact action appears in either the board card or the public details, and unauthenticated visitors attempting to apply are guided cleanly via the shared `SignInRequired` (`Yêu cầu đăng nhập`) dialog preserving the class return path. The PA4-aligned HTML mockup creates new requests only in `session` units. Clearly labeled historical hourly fixtures remain read-only examples of legacy data.

* **Alternative & Uncertain Flows:** Cancel confirmation without change; show an empty applications list with a route to the Class Board; handle network/5xx application submission uncertainty with **`Kiểm tra trạng thái đơn`** (preserving the drafted note) and auto-sync `409` duplicate responses to live server state; reject ineligible applications on paused, direct, self-owned, or non-available classes; allow Tutor reapplication after withdrawal (`withdrawn -> pending` via `reapply_tuition_application()`) only while the target public class remains open and non-paused; show recoverable loading/failure feedback. A Tutor may withdraw an eligible pending application after confirmation; the target implementation must enforce eligibility and update the candidate queue (reflected in Admin queues within the 10-second live poll). Request creation/closure, application submission/withdrawal/reapplication, direct-booking accept/decline, and Admin candidate selection invalidate cached public Class Board pages (plus private 30-second in-memory `/requests` and `/applications` caches, whose mutating actions wait for fresh server data) so returning visitors refresh stale entries without cross-account leakage or persisted private invitations.

**Postconditions:** One logical Pending application exists, or the original state remains. Applying does not publish a class, collect a deposit, arrange a trial, perform payment or assign a class.

**Special requirements:** Production authorization, duplicate-safe persistence, record-change handling and withdrawal delivery are PA4 implementation requirements. The mockup's account and records are fixtures, not evidence of backend permissions.

## 3. Screen Flow & Scoped Prototype
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

The [single-file HTML prototype](prototype_tuition_request_search.html) embeds its CSS, JavaScript, two licensed Bridge Sans font weights and local fixture data. It needs no sibling resources, server or network. This specification uses English prose and screen names; the product mockup and its screenshots retain Vietnamese UI labels in accordance with the shared presentation contract. Its collapsible Scenario Menu has named cases under exactly the four feature areas above, with action instructions, expected results, replay/next-case controls and an opened-case counter. The counter is a viewing aid, not an automatic pass result.

The shared shell remains complete: logo/home destination, Public/Learner/Tutor/Admin navigation, Learner/Tutor mode control, the far-right Account menu, and compact mobile navigation follow the shared UI/UX contract. Only the four owned feature areas have business content in this file. Other entries retain their route and display a clearly named integration handoff, ready to be replaced by the owning member’s prototype when composed. A handoff can return to the previous owned screen without implementing that other module. Mode switching changes only the sample display context on the same fixture account; signing out clears private fixture state and shows the shared Guest shell. No real account, authentication or cross-module business operation is performed.

```mermaid
flowchart TD
    Search["Tutor Search: filters and results"] --> Profile["Public tutor details and review fallback"]
    Profile --> Search
    Requests["My Tuition Requests"] --> New["New tuition request"]
    New --> Schedule["Fixed schedule or flexible availability"]
    Schedule --> Review["Review details and tuition basis"]
    Review -->|Explicit publish| Requests
    Requests -->|Learner read-only tracking| Queue["Admin Portal: Candidate applications & reserve queue"]
    Queue --> Profile
    Queue -->|Admin confirms one Verified Tutor| Selected["Selected; not officially Assigned"]
    Board["Class Board"] --> Details["Public class details"]
    Details -->|Confirm application| Applications["My Applications: recorded application status"]
    Applications --> Details
```

## 4. Desktop & Mobile UI Evidence
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

The 23 embedded images below show the PA5 standalone prototype: 12 desktop and 11 mobile captures. They do not test the application, API or database. See the [test_plan_and_test_cases.md](../test/test_plan_and_test_cases.md) for application results. Desktop captures use 1,440 px width; mobile captures use 390 × 844 CSS px with full-page capture where needed. The [manifest](../images/tuition_request_search/manifest.json) records the case URL, image dimensions and browser layout checks. Historical images are not current acceptance evidence.

### 4.1. Tutor Search
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Search includes independent grade levels, school/area/format filters, public gender (`approved_gender`), pagination (`<= 10`/page), and honest unrated fallback (`Chưa có đánh giá xác thực`) without Tutor pricing filters/fields within the non-rate scope. Mobile illustrates English for adult additional-learning needs. The public tutor profile remains part of this feature.

**Desktop - search and filters**

Changing a filter keeps the draft keyword until the user submits the search. On mobile, subject and grade stay visible. **Bộ lọc khác** expands the four remaining filters and shows how many are active. The result count appears only after loading succeeds. A guest can dismiss the sign-in prompt and resume the same search, or sign in to start the request.

![Desktop tutor search](../images/tuition_request_search/search_filter_tutors.png)

**Mobile - filtered adult English results**

![Mobile tutor search for working adults](../images/tuition_request_search/search_mobile.png)

**Public tutor details**

![Public tutor profile and honest review fallback](../images/tuition_request_search/tutor_profile_modal.png)

### 4.2. My Tuition Requests
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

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
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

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
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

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
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

* Review all named cases for the four feature areas; inspect normal, empty, validation, failure and uncertain-result states. Check the complete shared shell separately: consistent menus, sample role/account controls, mobile navigation and clearly marked cross-module handoffs.
* Check that Grades 1–12, University and Other are distinct in both search and request creation, with relevant public fixture data.
* Compare board cards and details with the submitted public fields; verify per-hour/per-session units, all selected subjects, fixed/flexible duration, and the absence of private addresses and contact details.
* Check four-week tuition calculations and that available windows are not purchased lessons.
* Confirm that candidate selection is distinct from official assignment, and application submission is distinct from both.
* Inspect the embedded desktop/mobile illustrations and verify no horizontal page overflow at the tested widths.
* Treat all authorization, durable storage, API, database, notification and integration acceptance criteria as PA4 work, not completed PA3 implementation.

---

## 6. Functional Rules & Integration Limits
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

The rules below describe the current feature boundary. Local fixture examples and application tests do not prove live persistence, authorization or direct database enforcement.

### 6.1. Feature Documents & Verification Navigation
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ
The feature documents, contracts and verification commands are maintained under **`src/specs/003-tuition-requests/`**:
- [Specification (`spec.md`)](../src/specs/003-tuition-requests/spec.md) & [Requirements Checklist (`requirements.md`)](../src/specs/003-tuition-requests/checklists/requirements.md)
- [Implementation Plan (`plan.md`)](../src/specs/003-tuition-requests/plan.md) & [Research & Gap Audit (`research.md`)](../src/specs/003-tuition-requests/research.md)
- [Data Model (`data-model.md`)](../src/specs/003-tuition-requests/data-model.md) & [Task Breakdown (`tasks.md`)](../src/specs/003-tuition-requests/tasks.md)
- [API & UI Contracts (`contracts/README.md`)](../src/specs/003-tuition-requests/contracts/README.md), [OpenAPI Contract (`tuition-api.json`)](../src/specs/003-tuition-requests/contracts/tuition-api.json), and [Frontend Routes & UI Contract (`frontend-routes-and-ui.md`)](../src/specs/003-tuition-requests/contracts/frontend-routes-and-ui.md)
- [Verification Quickstart (`quickstart.md`)](../src/specs/003-tuition-requests/quickstart.md) & [E6 Demo Script (`demo-script-e6.md`)](../src/specs/003-tuition-requests/demo-script-e6.md)

### 6.2. Current Functional Rules
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ
1. **Public gender**: Public tutor profiles expose `approved_gender`. Absent values use `"Chưa cung cấp"`; `prefer_not_to_say` uses `"Không muốn chia sẻ"`. Private applicant gender must never be queried for discovery.
2. **Tutor discovery**: UC-12/UC-13 exclude tutor pricing fields, price filters and price sorting. Display an honest empty-review state until verified review data is available.
3. **Tuition units and schedules**: New requests use one class price per session (`VND/session`) and a uniform session duration across 1–7 weekly lessons. Fixed and flexible schedules describe official learning preferences without trial-slot booking. Legacy hourly records retain their stored unit; an application's proposed unit must match its target class.
4. **Shared UI & Typography Conformance**: Production routes (`/tutors`, `/tutors/[id]`, `/classes`, `/classes/[id]`, `/requests`, `/requests/new`, `/requests/[id]/applications`, `/applications`) reuse `Header.tsx`, `navigation.ts`, `SignInRequired.tsx` (including guest apply in `PublicClassDetail`), `PrivateArea.tsx`, `Dialog.tsx`, `Inter` typography via `next/font/google`, and `>= 14 px` labels/actions/statuses/progress steps per [shared-ui-ux-guidelines.md](../share-ui-ux-guidelines/shared-ui-ux-guidelines.md).

### 6.3. Functional Ownership & Unverified Integration
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ
| Boundary | Owner | Integration limit |
|---|---|---|
| **Schedule reporting (UC-17a), payments and insurance (UC-18–22)** | **Nguyễn Thúy Hiền** | Tuition displays external states. The read-only `/transactions/{engagementId}` handoff requires a selected/trial_scheduled/assigned application, nonblank server ID and known noncancelled server status (selected, awaiting_payment, trial_pending, awaiting_postpaid_fee, assigned, disputed). Missing/unknown/cancelled states and pending/withdrawn/closed applications get no link. Destination TutorAccessGuard and backend ownership/RLS decide all plan/payment/report actions. Opening a link never creates an engagement, pays, reports a schedule or releases contact. |
| **Tutor verification, profile and teaching calendar (UC-07–UC-11)** | **Nguyễn Trần Trọng Nhân** | Tuition reads authorized public profiles. It does not implement credential approval or the teaching calendar. |
| **Shared database enforcement** | **Shared data layer** | Migration 13 (`20261202150000_harden_tuition_schedule_and_unit_rules.sql`) enforces session defaults/fallbacks, equal fixed durations, and application unit parity. T009 tracks live verification on shared Supabase dev. |
| **Live acceptance** | **Tuition** | PA5 staging and DB/RPC functional acceptance (`UC-14`–`UC-16` & `X6`, `43/43` Pass, `5/5` Closed defects) is archived in [test_plan_and_test_cases.md](../test/test_plan_and_test_cases.md#27-uc-14--create-and-manage-tuition-requests-12-tcs); local fixtures and automated suites remain supporting evidence separate from live staging runs. |
| **Governance alignment** | **Full Team** | Constitution v1.1.0 alignment is source-verified; no constitution edit is required. Peer review, merge, tracking-board and live-acceptance DoD remain separate. |

### 6.4. Role-Tailored Homepage Integration
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

The homepage (`/`) gates role-specific layout rendering and discovery API fetches behind authentication session resolution (`isLoading === true` shows a stable loading state and fires zero public discovery requests) and renders three distinct role-appropriate experiences:

1. **Guest & Learner Homepage (`!isAdmin && mode !== "tutor"`):**
   - **Illustrated hero.** The title **Đúng gia sư / Vững từng bước** scales between 2 and 4 rem on desktop and 1.625 and 2.25 rem below 768 px. Keep protected action buttons (**Đăng yêu cầu học**, **Trở thành gia sư**, delegating Guests to `SignInRequired` preserving return destinations). Removes the legacy hero quick-search form, the 4-card platform commitment Trust Bar, the redundant below-hero `[Tìm gia sư | Bảng tin lớp]` tab switcher, and redundant section labels (`01 / Khám phá TutorBridge`, `Kết nối học tập`), moving **Tìm gia sư** (`/tutors`) and **Bảng tin lớp** (`/classes`) directly into the full-width global Header.
   - **Marketplace discovery.** After authentication resolves, guests and learners see the illustrated desk hero and a single scrolling directory. On desktop, a 240 px rail of up to six portraits stays beside the six filters and two-column results as the page scrolls. Short screens use normal page scrolling. On narrow screens, the portraits wrap below the filters. Each link shows the entire 3:4 registration portrait or framed initials and exposes the tutor name. The featured heading shows **n/6** portraits, independent of search results. With an applied search or filter, **Gia sư phù hợp** shows the matching total separately after a successful response. Loading and errors never imply zero matches. Keep one **Đặt lại bộ lọc** action at the right of the applied criteria row. It clears the draft, filters and pagination, preserves unrelated URL parameters and returns focus to search. With no matches, **Điều chỉnh bộ lọc** returns to search without clearing anything. Tutor mode displays class cards directly below the raised panel. Changing any of the five class filters updates the cards on `/` immediately. The **Bảng tin lớp** heading belongs only on `/classes`, reached from the header. Admin sees the banner without public listing requests. The directory preserves query parameters and restores scroll on return. Use **Tìm theo tên, mã số gia sư, trường học** as the muted hint on `/` and `/tutors`. Below 20 rem of field width, wrap the same text above the input. Keep entered text at full contrast. Let long filter values wrap without losing native selection, keyboard controls or visible focus. Below 16 rem in the hero, give the title the full row and hide the decorative desk.
2. **Tutor Mode Homepage (`!isAdmin && mode === "tutor"`):**
   - **Tìm lớp phù hợp / với lịch dạy của bạn** uses the same desk illustration and raised panel as learner discovery. The illustrated hero links to **Ứng tuyển của tôi** (`/applications`) and **Hồ sơ gia sư** (`/tutor/profile`). Show the existing class cards immediately below the raised panel, without a **Bảng tin lớp** heading. After authentication session resolution settles, restore `sessionStorage`-cached public class cards on return or reload scoped by viewer, role, and query (filters, page, page size) while running background revalidation (never persisting private invitations or leaking across accounts, invalidating on mutations, and preserving board scroll in `sessionStorage` keyed by board location `home`/`classes`, not viewer). Changing subject, grade, area, schedule or tuition per session immediately filters the database-paginated cards on `/`. Keep the four-week estimates, private invitations for their intended tutor, pagination and detail links. Do not fetch tutor profiles. Class details restore the supplied local list URL and filters when available. Otherwise, the board link opens `/classes`, as it does in **Ứng tuyển của tôi**.
3. **Administrator Homepage (`isAdmin`):**
   - Stays directly on `/` (without forced redirect to `/admin`), displays only the Administrator welcome banner alongside the standard 4-tab Admin Header navigation (logo linking to `/`), hides Featured Tutors, Tutor Directory, Class Board, and Learner/Tutor CTAs, and triggers **zero** `GET /api/tutors` or `GET /api/classes` fetches.

Legacy browse/action query parameters (`?view=tutors`, `?view=classes`, `?action=apply-class`, `?action=post-class`, `?action=tutor-onboard`) remain safely routed to real destinations without auto-submission. All screens reuse the shared `Header`, `Inter` typography, `>= 14 px` labels/badges, `16 px` mobile form inputs, `44 × 44 px` mobile touch targets (`36–38 px` compact desktop controls), and single `<main>` landmark contract.

## Current screen behavior
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Tutor home and `/classes` share five filters: subject, grade, area, schedule and **Học phí/buổi**. Below 640 px, **Bộ lọc khác** reveals the last three controls and counts their active values even when collapsed. Price ranges apply to session rates only. The monthly estimate covers four weeks before fees. Legacy hourly rates keep their unit and use session duration. Loading and failures never imply zero classes.

Step one groups class details, tuition and duration, location for in-person lessons, and learner and tutor requirements. The learner description and tutor requirements are required. Privacy guidance stays visible and is linked to the learner field alongside validation errors. After an uncertain publication, a failed lookup focuses the same alert. **Kiểm tra trạng thái** retries the lookup with the original key while publishing remains locked.

Application tabs use one keyboard stop. Left and Right wrap, Home and End jump to the first and last tab, and the active tab labels the results panel. The admin **Đang tuyển** filter includes paused requests with a separate badge.

Local browser examples with simulated responses show [the active filter count](../images/tuition_request_search/class-filter-active.jpg) and [a failed publication check](../images/tuition_request_search/publication-lookup-error.png).

An unfiltered empty list shows “Chưa có lớp học nào”. An empty filtered list shows “Không có lớp phù hợp với bộ lọc”. The filter bar has the only reset button. After a failed publication lookup, keep the reference visible and advise saving it before checking again. The selection queue highlights the pending count without reordering classes. Earlier list and polling responses cannot replace a newer filter. Once authentication resolves on `/` (Tutor Mode) or `/classes`, `sessionStorage`-cached public class cards restore on return or reload scoped by viewer, role, and query (never persisting private invitations; cleared on viewer change) while revalidating in the background; board scroll is keyed in `sessionStorage` by board location (`home`/`classes`, not viewer), mutations invalidate cached pages, `GET /api/classes` uses DB pagination, and active maintenance workers run direct-booking expiry asynchronously. Private `/requests` and `/applications` lists use a 30-second in-memory cache (`accountId`, `role`, `sessionGeneration`; never persisted) with background refresh, gating mutating actions until fresh server data arrives. For selection and transaction tabs, Left, Right, Home and End move focus. Enter or Space activates the focused tab and requests its data. The selected tab labels the results panel.

Step one requires a trimmed title of 5–200 characters and a whole session duration of 1–1,440 minutes. In-person requests require a city. Keep the duration through scheduling and show the title at review. For flexible lessons, sum the number of whole sessions that fit in each window; never combine fractional sessions across windows. **Sao chép mã** copies the publication reference only. When clipboard access fails, keep the reference selectable and explain manual copying.

Retain unsubmitted keywords when filters change and announce that search is pending until Enter or **Tìm kiếm**. Show only positive secondary filter counts. Display the session unit once per price chip, with Vietnamese thousands separators.

For a valid direct registration, show **Đăng ký học với gia sư [name]** and prefill only untouched compatible fields. At review, name the selected tutor, explain that the request stays off the public board and use **Gửi đăng ký trực tiếp**. The owner opens **Xem chi tiết đăng ký**. Ordinary requests use **Đăng lên bảng tin** and **Xem tin công khai**.

In the [offline prototype](prototype_tuition_request_search.html), use the [standard review](prototype_tuition_request_search.html?case=request-review), [direct review](prototype_tuition_request_search.html?role=learner&view=/requests/new&sample=1&direct=1&step=3), and [unresolved lookup](prototype_tuition_request_search.html?case=unknown-pending) to compare the three outcomes. These examples use local fixtures; they do not exercise live authorization or delivery.
