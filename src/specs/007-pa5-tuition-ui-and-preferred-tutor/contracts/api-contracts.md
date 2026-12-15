# Backend REST & Notification API Contracts: Wave 007 (B7 Preferred Tutor Nomination)

**Date**: 2026-12-10 | **Spec**: [../spec.md](../spec.md) | **Data Model**: [../data-model.md](../data-model.md)  
**Author:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

---

## 1. Shared Cross-Endpoint Invariants

- **Endpoint Count**: Remains **15 routers / 85 HTTP endpoints** (Wave 007 extends existing tuition/class/queue contracts strictly via backward-compatible optional fields; zero breaking changes to existing callers).
- **Zero-Secret & User-JWT Rule**: All user and admin request/queue/viewer-state operations run via User-JWT PostgREST/RPC (`auth_headers(auth.access_token)`). `privileged_client` (`SUPABASE_SERVICE_ROLE_KEY`) is restricted exclusively to fault-isolated background notification dispatch and safe Admin/Learner fallback hydration when a previously nominated tutor was later suspended.
- **No Raw Technical Codes**: Every validation or DB-guard rejection maps through `SUPABASE_ERROR_MAP` (`src/backend/services/supabase_proxy.py`) into natural Vietnamese messages without SQLSTATE codes, UC numbers, or spec IDs.

---

## 2. Extended Tuition Request Endpoints (`src/backend/routers/tuition_requests.py`)

### 2.1. `POST /api/requests` (`LearnerAccount`, `201 Created`)

- **Request Body (`CreateTuitionRequestPayload`)**:
  - Retains all existing fields (`publication_key`, `title`, `subject`, `additional_subjects`, `grade`, `learning_mode`, `public_street`, `district`, `public_area`, `full_address`, `schedule_type`, `sessions_per_week`, `session_minutes`, `budget`, `price_unit: "session"`, `student_information`, `tutor_requirements`, `student_notes`, `schedule_slots`).
  - Adds optional field: `preferred_tutor_profile_id: UUID | null = null`.
- **Server-Side Validation (`publish_tuition_request`)**:
  - Passes `preferred_tutor_profile_id` (as string or omitted when `None`) inside `p_details` to `POST /rest/v1/rpc/publish_tuition_request`.
  - Database trigger `trg_tuition_request_preferred_tutor_guard` atomically enforces:
    - Tutor profile exists in `public.tutor_profiles` with `verification_status = 'verified'` and `is_public = true` → otherwise `422`: `"Gia sư được đề xuất hiện chưa được xác minh hoặc không còn công khai."`
    - `tutor_profiles.account_id <> auth.uid()` → otherwise `422`: `"Bạn không thể tự đề xuất chính hồ sơ gia sư của mình cho yêu cầu học này."`
  - Idempotent replay by `(user_id, publication_key)` returns the already-created `OwnedTuitionRequest`; any re-invoked background notification dispatch is safely deduplicated by the database unique keys on `public.user_notifications` and `public.email_notifications` (`(source_event_type, source_event_id, recipient_id, template_key)`).
- **Response Body (`OwnedTuitionRequest`)**:
  - Includes `preferred_tutor_profile_id: UUID | null` and `preferred_tutor: PreferredTutorSummary | null` (`{ profile_id, display_name, avatar_url }`).
- **Background Side Effects (`BackgroundTasks`)**:
  - Runs `_dispatch_class_match_alerts(request, created_snapshot)`:
    1. If `preferred_tutor_profile_id` is non-null: resolves the nominated tutor's `account_id` (checking `verification_status == "verified"`, `is_public is True`, `account_id != user_id`), enqueues `preferred_tutor_invite` (`source_event_type="preferred_tutor_invite"`, `source_event_id=str(request_id)`, `recipient_id=preferred_account_id`, `recipient_email=""`, `template_key="preferred_tutor_invite"`, `deliver_now=False`), and adds `preferred_account_id` to `exclude_account_ids`.
    2. Invokes `notify_matching_tutors(request, tuition_snapshot, exclude_account_ids=...)` so all other matching verified public tutors receive standard `class_match_alert` while the nominated tutor never receives a duplicate alert.
    3. Any error (including missing `SUPABASE_SERVICE_ROLE_KEY`) is caught and logged; request creation never fails.

### 2.2. `GET /api/requests/mine`, `GET /api/requests/by-publication/{publication_key}`, `PATCH /api/requests/{request_id}/close` (`LearnerAccount`)

- Returns `OwnedTuitionRequest` (or `{ items: OwnedTuitionRequest[] }`) with hydrated `preferred_tutor_profile_id` and `preferred_tutor`.
- **Hydration & Post-Suspension Resilience**:
  - Batch-fetches matching rows from `public.public_tutors` using `profile_id=in.(...)`.
  - If a previously nominated tutor is no longer in `public.public_tutors` (e.g., suspended or hidden after publication), gracefully resolves non-PII `display_name` / `avatar_url` via `public.tutor_profiles` + `public.public_tutor_identities` (or falls back to `{ profile_id, display_name: "Gia sư đã đề xuất", avatar_url: "" }`) so `GET /api/requests/mine` never fails with `500`/`503`.
- Stored `status = "in_trial"` remains unchanged in API responses; UI filtering (B6) is purely client-side presentation.

### 2.3. `GET /api/requests/admin/queue` (`AdminAccount`)

- Returns `AdminTuitionQueueListResponse` where each `AdminTuitionQueueItem` adds:
  - `preferred_tutor_profile_id: UUID | null = null`
  - `preferred_tutor: PreferredTutorSummary | null = null`
- Hydrates `preferred_tutor` in batch (preferring `public.public_tutors`, with Admin fallback to `tutor_profiles` + `profiles` `display_name`/`avatar_url` so suspended nominated tutors still display clearly without PII).

### 2.4. `GET /api/requests/{request_id}/applications` (`Authenticated`: Owning Learner in Learner Mode OR Admin)

- Returns `CandidateQueueResponse` extended with:
  - `preferred_tutor_profile_id: UUID | null = null`
  - `preferred_tutor: PreferredTutorSummary | null = null`
  - On each entry in `items` (`CandidateQueueApplicant`): `is_preferred_tutor: bool = False`, set to `True` strictly when `applicant.tutor_profile_id is not None and req_preferred_tutor_profile_id is not None and str(applicant.tutor_profile_id) == str(req_preferred_tutor_profile_id)`.
- `POST /api/requests/{request_id}/select` (`AdminAccount`) remains **strictly unchanged** (`UC-16` Administrator-only selection).

---

## 3. Public Class & Viewer-State Endpoints (`src/backend/routers/classes.py`)

### 3.1. `GET /api/classes` and `GET /api/classes/{request_id}` (Public / Anonymous or Authenticated)

- The list returns the exact visible total even for an empty page. The database applies eligibility, filters and ordering before pagination and includes the selected schedules. When the pagination function is missing, the service uses its earlier query path. Other database errors remain errors.
- Active background maintenance handles expiry. Reads still exclude expired invitations between runs. With no active worker, class reads retain the expiry check.
- **Strict Non-Disclosure Contract**: `PUBLIC_CLASS_SELECT`, `PublicClassSummary`, and `PublicClassDetail` MUST NOT include `preferred_tutor_profile_id` or `preferred_tutor`. No guest or competing tutor can learn whether another tutor was nominated.

### 3.2. `GET /api/classes/{request_id}/viewer-state` (`Authenticated`)

- Returns `ClassViewerState` extended with:
  - `is_preferred_tutor: bool = False`
- **Evaluation Rule (`_evaluate_tutor_eligibility` in `src/backend/services/classes.py`)**:
  - Selects `preferred_tutor_profile_id` alongside existing request columns.
  - Sets `is_preferred_tutor = True` **strictly** when:
    1. Caller is NOT the request owner (`str(req["user_id"]) != str(auth.user.id)`),
    2. Caller has a verified `tutor_profiles` row (`tutor_profile_id` non-null and `tutor_verified is True`), AND
    3. `req.get("preferred_tutor_profile_id")` equals `tutor_profile_id`.
  - Note: Evaluates `is_preferred_tutor` for a verified tutor even if they currently opened `/classes/{id}` while in Learner Mode (`reason == "not_tutor_role"`), so the UI can show their invitation banner alongside the prompt to switch to Tutor Mode to apply.
  - For guests, non-tutors, unverified/suspended tutors, owners, and all other verified tutors, `is_preferred_tutor` is strictly `False`.

---

## 4. SQL-to-HTTP Error Mapping Additions (`src/backend/services/supabase_proxy.py`)

Add the following entries to `SUPABASE_ERROR_MAP`:

| PostgreSQL Error Substring (lowercased) | HTTP Status | Natural Vietnamese Response `detail` |
| :--- | :---: | :--- |
| `"cannot prefer your own tutor profile"` | `422` | `"Bạn không thể tự đề xuất chính hồ sơ gia sư của mình cho yêu cầu học này."` |
| `"preferred tutor must be a verified public tutor"` | `422` | `"Gia sư được đề xuất hiện chưa được xác minh hoặc không còn công khai."` |
| `"preferred tutor selection is immutable"` | `409` | `"Thông tin gia sư đề xuất không thể thay đổi sau khi yêu cầu học đã được đăng."` |

---

## 5. Dual-Channel Notification Contract (`src/backend/services/notifications.py`)

- Adds `preferred_tutor_invite` to `build_notification_content(...)` (total `19` templates):
  - `title`: `"Người học đề xuất mời bạn ứng tuyển lớp mới"`
  - `body`: `"Một người học vừa đăng yêu cầu học mới và đề xuất mời bạn ứng tuyển. Mở chi tiết lớp để xem lịch học, học phí và gửi đơn ứng tuyển nếu phù hợp."`
  - `action_href`: `f"/classes/{safe_id}" if safe_id else "/classes"`
  - `target_area`: `"tutor"`
- Preserves existing `class_match_alert` unchanged for all non-nominated matching verified public tutors, and preserves `.local` email blocking (`FR-029`) and `EMAIL_PROVIDER=disabled` early-return behavior (`FR-029`).


---

## 6. Review Refinements (`R5`, `R6`, `R9` — Migration `#22` & Backend Conflict Hygiene)

### 6.1. Tutor Registration, Profile Workspace & Public Discovery Extensions (`R5`, `R6`)
- **`POST /api/tutors/applications` (`SubmitApplicationRequest`)**: accepts optional `tutor_avatar_url: str | None = None` (validated identically to `auth.py`: empty string, `https://...`, or `http://localhost|127.0.0.1...`, max `2048` chars; forwarded into `submit_tutor_application` RPC).
- **`POST /api/tutors/me/profile/save` (`ImmediateProfileChanges`)**: accepts optional `tutor_avatar_url: str | None = None` (same URL validator; saved immediately via `save_tutor_profile_changes` RPC).
- **`TutorProfileRecord`, `ApplicationRecord`, `PublicTutorSummary`**:
  - `ApplicationRecord`: adds `tutor_avatar_url: str | None = None`.
  - `TutorProfileRecord`: adds `tutor_code: str | None = None` and `tutor_avatar_url: str | None = None`.
  - `PublicTutorSummary`: adds `tutor_code: str | None = None` and `tutor_avatar_url: str | None = None`; `avatar_url` continues returning `coalesce(nullif(btrim(tp.tutor_avatar_url), ''), pti.avatar_url)` from `public.public_tutors`.
- **`GET /api/tutors` (`list_public_tutors`)**: keyword search `q` also matches `tutor_code.ilike.*{clean_q}*` alongside `display_name`, `approved_institution`, and `approved_bio`.

### 6.2. PostgREST `on_conflict` Duplicate-Key Hygiene (`R9`)
- `src/backend/services/notifications.py` (`enqueue_notification`):
  - `POST /rest/v1/user_notifications` passes `params={"on_conflict": "source_event_type,source_event_id,recipient_id,template_key"}` alongside `Prefer: resolution=ignore-duplicates,return=representation`.
  - `POST /rest/v1/email_notifications` passes `params={"on_conflict": "source_event_type,source_event_id,recipient_id,template_key"}` alongside `Prefer: resolution=ignore-duplicates,return=representation`.
- `src/backend/routers/payments.py` (`_reconcile_paid_obligation` postpaid deposit refund insert):
  - `POST /rest/v1/deposit_refunds` passes `params={"on_conflict": "deposit_ledger_id"}` alongside `Prefer: resolution=ignore-duplicates`.
