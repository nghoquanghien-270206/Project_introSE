# API & Interface Contracts: Tutor Onboarding, Verification & Read-Only Schedule (`002-tutor-profiles`)

**Feature Directory**: `specs/002-tutor-profiles`  
**OpenAPI Specification**: [tutor-api.yaml](tutor-api.yaml)  
**Author**: Nguyễn Trần Trọng Nhân · **Reviewer**: Nguyễn Thúy Hiền · **Editor**: Nguyễn Trần Trọng Nhân  

---

## 1. Conventions & Security Headers

- **Base Mount & Route Ordering**: Tutor routes live in `src/backend/routers/tutor_profiles.py` with prefix `/api/tutors`, registered in `src/backend/main.py` (`GET /api/tutors/{profile_id}` MUST be registered **last**). Companion `UC-25` AI CV endpoints live in `src/backend/routers/tutor_cv.py` with prefix `/api/ai/tutor-cv`.
- **HTTP Verbs**: Strictly `GET`, `POST`, and `PATCH` (matching existing `main.py` CORS `allow_methods`).
- **Cache Control**: Every authenticated or private endpoint sets `Cache-Control: private, no-store`. Public directory/detail endpoints (`GET /api/tutors`, `GET /api/tutors/{profile_id}`) use `Cache-Control: public, max-age=30`.
- **Authentication & Authorization**:
  - Public endpoints: no Bearer token required (read exclusively from `public.public_tutors`).
  - Owner endpoints (`UC-07`, `UC-08`, credential upload/preview): require `Authenticated` (`dependencies/auth.py` — valid Supabase JWT + confirmed email + provisioned profile).
  - Verified Tutor Mode endpoints (`UC-10` mutations, `UC-11` schedule): require `Authenticated` AND `user.is_tutor == True` AND `user.active_role == "tutor"` (returns `403` otherwise; `UC-10` read of own profile also verifies `is_tutor == True`).
  - Admin endpoints (`UC-09`, `UC-09.1`): require `Authenticated` AND `user.is_admin == True` (returns `403` otherwise, independently re-verified by Admin RPCs in PostgreSQL).
- **Zero PII Leakage**: Public endpoints never return `declared_full_name`, `application_phone`, `application_email`, `gender`, `tutor_credentials`, or `tutor_profile_revisions`.

---

## 2. Endpoint Inventory & Access Matrix

| Use Case | Method & Path | Access Gate | Idempotency / Concurrency |
| :--- | :--- | :--- | :--- |
| UC-10 (Public) | `GET /api/tutors` | Public (Anon/Auth) | Read-only filter/pagination over `public_tutors` |
| UC-10 (Public) | `GET /api/tutors/{profile_id}` | Public (Anon/Auth) | Read-only single verified tutor from `public_tutors` |
| UC-07.1 | `POST /api/tutors/credentials/upload` | Signed-in Owner | `upload_operation_id` + magic-byte & ≤10 MB validation |
| UC-07.1 / UC-08 / UC-09 | `POST /api/tutors/credentials/{credential_id}/signed-url` | Owner OR Admin | Short-lived signed preview URL (120s TTL) |
| UC-07.1 (X2) | `PATCH /api/tutors/credentials/{credential_id}/deactivate` | Signed-in Owner (pending only) | Soft-deactivates (`is_active = false`) + optional storage cleanup |
| UC-07 | `POST /api/tutors/applications` | Signed-in Owner | `client_submission_id` idempotency; rejects duplicate pending (`409`) |
| UC-08 | `GET /api/tutors/verification-status` | Signed-in Owner | Returns separate `current_verification` & `update_revision` + receipts |
| UC-07 / UC-09 / UC-10 | `GET /api/tutors/operations/{operation_id}` | Signed-in Owner / Admin | Uncertain-outcome reconciliation (`recorded` vs `not_found`) |
| UC-10 | `GET /api/tutors/me/profile` | Verified Tutor | Returns effective profile + active pending revision + retained evidence |
| UC-10 | `POST /api/tutors/me/profile/save` | Verified Tutor (`Tutor Mode`) | `operation_id` idempotency; atomic immediate/reviewed/mixed save |
| UC-10 | `POST /api/tutors/me/revisions/current/credentials` | Verified Tutor (`Tutor Mode`) | `upload_operation_id` idempotency; attaches evidence & bumps `review_version` |
| UC-11 | `GET /api/tutors/me/schedule` | Verified Tutor (`Tutor Mode`) | Read-only UTC+7 week/list projection + minute-level overlap calculation |
| UC-09 | `GET /api/tutors/admin/queue` | System Admin (`is_admin`) | Separate pending initial applications & pending profile revisions |
| UC-09 | `GET /api/tutors/admin/applications/{application_id}` | System Admin (`is_admin`) | Full private application details + categorized active credentials |
| UC-09 | `POST /api/tutors/admin/applications/{application_id}/approve` | System Admin (`is_admin`) | `review_version` optimistic lock + `decision_operation_id` |
| UC-09.1 | `POST /api/tutors/admin/applications/{application_id}/reject` | System Admin (`is_admin`) | Mandatory `rejection_feedback` + `review_version` + `decision_operation_id` |
| UC-09 | `GET /api/tutors/admin/revisions/{revision_id}` | System Admin (`is_admin`) | Side-by-side approved vs proposed diff + credentials |
| UC-09 | `POST /api/tutors/admin/revisions/{revision_id}/approve` | System Admin (`is_admin`) | `review_version` + `decision_operation_id` (preserves immediate fields) |
| UC-09.1 | `POST /api/tutors/admin/revisions/{revision_id}/reject` | System Admin (`is_admin`) | Mandatory `rejection_feedback` + `review_version` + `decision_operation_id` |
| UC-09.2 | `GET /api/tutors/admin/suspension-referrals` | System Admin (`is_admin`) | Lists `UC-22 -> UC-09.2` serious-violation referrals |
| UC-09.2 | `POST /api/tutors/admin/suspension-referrals` | System Admin (`is_admin`) | Idempotent referral creation (`source_ticket_id` unique) |
| UC-09.2 | `POST /api/tutors/admin/suspension-referrals/{referral_id}/dismiss` | System Admin (`is_admin`) | Dismisses referral with `review_version` & `operation_id` |
| UC-09.2 | `POST /api/tutors/admin/{profile_id}/suspend` | System Admin (`is_admin`) | Mandatory `reason`, `suspension_version`, `operation_id`; emits In-App + Email alert |
| UC-09.2 | `POST /api/tutors/admin/{profile_id}/reinstate` | System Admin (`is_admin`) | `suspension_version`, `operation_id`, optional note; emits In-App + Email alert |
| UC-25 | `GET /api/ai/tutor-cv/quota` | Verified Tutor (`Tutor Mode`) | Remaining quota (`3` succeeded max) & saved CV generations |
| UC-25 | `POST /api/ai/tutor-cv/generate` | Verified Tutor (`Tutor Mode`) | Advisory-locked slot reservation + distinct layout PNG JSON (`three-templates-v1`) |

---

## 3. Error Envelope & Conflict Semantics

All `4xx`/`5xx` JSON responses use a structured error envelope so frontend forms can render Vietnamese inline field errors and stale-version banners cleanly without exposing raw SQL/PostgREST internals:

```json
{
  "detail": {
    "code": "REVIEW_VERSION_CONFLICT",
    "message": "Hồ sơ đã được cập nhật hoặc xử lý bởi một thao tác khác. Vui lòng tải lại phiên bản mới nhất.",
    "field_errors": {}
  }
}
```

Key status codes:
- `400` / `422`: Validation error with `field_errors` keyed by form field/category.
- `401`: Missing, invalid, expired, or unverified session token.
- `403`: Authenticated but lacks required ownership, `is_tutor`, `active_role == 'tutor'`, or `is_admin`.
- `404`: Target record does not exist or is invisible under RLS.
- `409`: Duplicate pending application (`ALREADY_PENDING`), stale `review_version` (`REVIEW_VERSION_CONFLICT`), or already-decided record (`ALREADY_DECIDED`).
- `413`: Uploaded file exceeds 10 MB (`10485760` bytes).
- `415`: Unsupported or corrupted/unreadable file type (not valid PDF/PNG/JPEG).
- `503`: Upstream Supabase/Storage temporarily unavailable (triggers uncertain-outcome reconciliation when occurring after a mutating request).

---

## 4. Frontend Route & Component Wiring Contract

| URL Route | Owner Folder / Wrapper | Access Guard | Target Feature Component |
| :--- | :--- | :--- | :--- |
| `/tutors` | `frontend/src/app/tutors/page.tsx` | Public | `PublicTutorDirectory` (UC-10 public) |
| `/tutors/[id]` | `frontend/src/app/tutors/[id]/page.tsx` | Public | `PublicTutorDetail` (UC-10 public) |
| `/tutors/register` | `frontend/src/app/tutors/register/page.tsx` | `PrivateArea` (signed-in) | `TutorRegistrationWizard` (UC-07 / UC-07.1) |
| `/tutors/schedule` | `frontend/src/app/tutors/schedule/page.tsx` | `PrivateArea` + Verified Tutor Mode guard | `TutorScheduleCalendar` (UC-11 read-only) |
| `/tutor/profile` | `frontend/src/app/tutor/profile/page.tsx` *(thin wrapper for Header)* | `PrivateArea` | `TutorProfileWorkspace` (UC-10 if verified; onboarding/status CTA otherwise) |
| `/verification-status` | `frontend/src/app/verification-status/page.tsx` *(thin wrapper for Header)* | `PrivateArea` | `VerificationStatusView` (UC-08) |
| `/admin` | `frontend/src/app/admin/page.tsx` *(updated shell)* | `PrivateArea` (session/sign-in) + local `isAdmin` check rendering `"Bạn không có quyền truy cập trang này"` | `AdminVerificationPortal` for `?view=verification` (default); preserves placeholders for `transactions` & `disputes` |
