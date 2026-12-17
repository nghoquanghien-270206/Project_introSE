# Quickstart & End-to-End Validation Guide: Tutor Onboarding, Verification & Schedule (`002-tutor-profiles`)

**Feature Directory**: `specs/002-tutor-profiles`  
**Date**: 2026-12-05  
**Author**: Nguyễn Trần Trọng Nhân · **Reviewer**: Nguyễn Thúy Hiền · **Editor**: Nguyễn Trần Trọng Nhân  

References: [spec.md](spec.md) · [data-model.md](data-model.md) · [contracts/README.md](contracts/README.md) · [contracts/tutor-api.yaml](contracts/tutor-api.yaml)

---

## 1. Prerequisites

- **Supabase dev/local project** with the 14 existing baseline migrations applied (`20261116090000` through `20261204120000`) plus planned additive Migration `#15` (`YYYYMMDDHHMMSS_tutor_suspension_management.sql`).
- **Backend environment (`src/backend/.env`)**: copied from `src/backend/.env.example` with `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (or `SUPABASE_ANON_KEY`), and `FRONTEND_ORIGIN=http://localhost:3000` (no service-role key required).
- **Frontend environment (`src/frontend/.env.local`)**: configured with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or publishable key), and `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000`.
- **Test accounts**:
  - Account A: Verified Learner (`is_tutor = false`, `is_admin = false`) for onboarding & access-denial tests.
  - Account B: System Administrator (`is_admin = true`) for `UC-09 / UC-09.1`.
  - Account C: Secondary Learner (`is_tutor = false`, `is_admin = false`) for cross-account privacy & public discovery tests.

---

## 2. Local Run & Automated Verification Commands

### Backend (FastAPI + Unit/Contract Tests)

```powershell
# From src/backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pip install pytest python-multipart

# Run automated backend contract, RBAC, mixed-save, and UC-11 overlap tests
python -m pytest tests/test_auth.py tests/test_tutor_profiles.py tests/test_tutor_schedule.py -v

# Start local API server
uvicorn main:app --reload --port 8000
```

### Frontend (Next.js 15 Type Check, Tests & Dev Server)

```powershell
# From src/frontend
npm install

# Type-check without incremental build cache issues on Windows
npx tsc --noEmit --incremental false

# Run frontend pure TypeScript unit tests (native Node 22+/26 test runner, no extra packages)
node --test src/lib/tutors/__tests__/*.test.ts

# Start local frontend dev server
npm run dev
```

---

## 3. End-to-End Validation Scenarios

### Scenario A — UC-07 / UC-07.1 / UC-08: 5-Step Onboarding & Rejection/Resubmission
1. As a guest, open `/tutors/register` → confirm the shared **Yêu cầu đăng nhập** dialog blocks the form and preserves `next=/tutors/register`.
2. Sign in as Account A and open `/tutors/register` → confirm account display name is read-only and Step 1 accepts private CCCD identity + optional gender (`Chưa cung cấp` when blank) with zero GPA/age threshold.
3. In Step 2, toggle **Online**-only → verify teaching areas become disabled (`Không áp dụng`); re-enable **Trực tiếp** → confirm prior draft areas restore.
4. In Step 4, test invalid file (> 10 MB or `.txt`) → confirm inline error preserves prior valid file; upload required CCCD front/back + student or professional documents (and experience proof if declared).
5. In Step 5, confirm files appear directly under each category; submit → confirm `/verification-status` shows **Chờ xét duyệt** and **Xem hồ sơ đã gửi** opens private attachment previews.
6. Verify Account C cannot access Account A's `/api/tutors/verification-status` or signed URLs (`403`/`404`).

### Scenario B — UC-09 / UC-09.1: Admin Audit, Rejection Feedback, Approval & Optimistic Concurrency
1. Sign in as Account A and navigate to `/admin?view=verification` → confirm **Bạn không có quyền truy cập trang này** and zero queue records exposed.
2. Sign in as Account B (Admin), open `/admin?view=verification`, preview Account A's private documents via short-lived signed URLs, and submit **Từ chối** with blank feedback → confirm inline error blocks submission.
3. Reject with valid feedback → confirm Account A sees **Bị từ chối** (never **Cần bổ sung**) with feedback in `/verification-status`, then resubmits via `/tutors/register`.
4. Open Account A's new pending application in two Admin tabs: approve in Tab 1 (confirming `profiles.is_tutor = true` and `public_tutors` publication with **Chưa kê khai kinh nghiệm giảng dạy** if none declared); attempt approve in Tab 2 → confirm `409` conflict banner with zero duplicate write.

### Scenario C — UC-10: Two-Tier Immediate & Moderated Save, Multi-Experience & Step 2 Credential Gallery
1. Sign in as newly verified Account A, switch to **Gia sư** mode, and open `/tutor/profile` → confirm the 5-card View Mode paired with the private identity rail (`declared_full_name`, phone, email, `tutor_code`, Card 5 compact private credential rows with **Xem** modal preview, single **Chỉnh sửa hồ sơ** banner button, **Tạo CV bằng AI** → `/tutor/ai-cv`, zero `"liên hệ admin"` copy, and zero account avatar/name editor).
2. Open **Chỉnh sửa hồ sơ**, in Step 1 toggle **Quận 12**, add/remove a custom subject chip, update optional gender, and add 2 teaching experience milestones (`{workplace, period, summary}`). Advance to Step 3 and save once with no Step 2 edits → confirm `revision_id` is `null`, and `/tutors` + `/tutors/[id]` immediately show `Quận 12`, the updated subjects/gender, and both experience milestones.
3. Reopen **Chỉnh sửa hồ sơ**, go to Step 2 → confirm stored active image credentials auto-load inline thumbnails via short-lived signed URLs while PDFs render document tiles. Update `3:4` portrait, private CCCD full name, or institution, upload a `teaching_proof` file, and save → confirm a single `moderated_only` pending revision is created, `/verification-status` shows **Xác minh hiện tại: Đã xác minh** separately from **Yêu cầu cập nhật: Đang chờ duyệt**, and `/admin?view=verification` displays **Hiện đang áp dụng** vs **Đề xuất cập nhật** (highlighting `changed_fields` and keeping CCCD identity private).
4. While the revision is still pending, edit Step 1 bio/methods only and save → confirm public bio/methods update immediately without touching the pending revision; then as Admin (Account B), approve the revision → confirm moderated fields update while preserving the newer Step 1 bio/methods, subjects, gender, and multi-entry experience milestones.

### Scenario D — UC-11: Read-Only Tutor Schedule & Minute-Level Overlap Splitting
1. As verified Account A in **Gia sư** mode, open `/tutors/schedule`.
2. Verify Week & List views at `1440 px` and chronological date-grouped List view at `390 px` in `Asia/Ho_Chi_Minh` (UTC+7).
3. With seeded engagements (trial, official, overlapping lessons, cancelled lesson, unresolved class availability `18:00–21:00` overlapping `19:00–20:00`), select the unresolved class in **Đối chiếu giờ rảnh** → verify dashed window splits cleanly into `18:00–19:00` (free), `19:00–20:00` (conflict naming class), `20:00–21:00` (free); cancelled lessons do not block; endpoint-touching intervals do not conflict; entries are non-clickable with zero trial booking or report forms.
4. Switch filter to **Đã kết thúc theo dõi** → confirm historical records display read-only without projecting sessions past each class's 30-day monitoring window.

### Scenario E — Shared UI, Localization & Uncertain-Outcome Checks
1. Verify zero UC codes (`UC-07`..`UC-11`), API paths, or mock labels appear in any customer-facing screen.
2. Check Vietnamese diacritics (`Đ`, `đ`, `₫`), Bridge Sans 400/700, contrast ≥ 4.5:1, keyboard Tab/Escape focus trapping in dialogs, and mobile ≥ 44 × 44 px hit targets at `390`, `768`, `1024`, and `1440 px` plus 200% zoom.
3. Simulate network drop during submit/save → verify **Chưa xác định được kết quả** blocks blind duplicate submit and **Kiểm tra trạng thái** reconciles via `/api/tutors/operations/{operation_id}`.

### Scenario F — UC-09.2: Suspension Referrals, Suspension, Reinstatement & Confirmed-Email Privacy
1. As Admin, `POST /api/tutors/admin/suspension-referrals` with `{ source_ticket_id, tutor_account_id, reason_summary }` → returns `201` (`deduplicated: false`), keeps tutor `verified` and public, and repeats for the same pending `source_ticket_id` return `200` (`deduplicated: true`).
2. Navigate to `/admin?view=verification&referralId=<id>` → confirm **Hồ sơ đề xuất tạm ngưng** opens directly, displays dispute link `/admin/disputes/<source_ticket_id>?kind=ticket`, and does not expose pending referrals on `/verification-status` or `/tutors`.
3. Test **Không tạm ngưng** (`Xác nhận không tạm ngưng` with optional internal note) → referral closes as `dismissed`, tutor stays `verified` and public, and a second referral on that decided ticket returns `409`.
4. Test **Tạm ngưng gia sư** with blank reason → inline error keeps dialog open; submit valid reason → atomically sets `suspended`, hides public profile, sets `is_tutor = false` / `active_role = 'learner'`, blocks `UC-10`/`UC-11`/`UC-15`/`UC-25`/revision approval, renders `UC-08` `2g` (**Tạm ngưng**), displays **Tài khoản gia sư đang bị tạm ngưng** on `/tutor/profile` & `/tutors/schedule`, and enqueues `tutor_profile_suspended` to confirmed account email only with zero private attachments.
5. Reinstate via **Gỡ tạm ngưng** with internal note → restores `verified`, public profile visibility, and Tutor Mode eligibility while keeping internal notes hidden from public Learners.
