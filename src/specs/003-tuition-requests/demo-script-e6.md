# Demo Script E6 — Tuition Request & Class Board (`003-tuition-requests`)

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ
**Owner:** Ức Nguyễn Anh Võ | **Deliverable:** `PA4 Part E / E6 (DEMO-02)`
**Scope:** Tuition request, class discovery, application and candidate selection. **Run guide:** [quickstart.md](./quickstart.md) | **Screen contract:** [frontend-routes-and-ui.md](./contracts/frontend-routes-and-ui.md)

> **Current Status:** **PREPARATION SCRIPT (OFFICIAL DEMO RECORDING NOT YET STARTED).**
> **Reporting Honesty Rule:** Do NOT record the local HTTP fixture/stub runner (`test:e2e`, `test:e2e:m4`) and present it as live Supabase execution. All live read/write steps below remain marked **`[WAITING FOR ENVIRONMENT]`** until the live prerequisites in Section 1.1 are verified.

---

## 1. Prerequisites & `[TEST-TUITION]` Test Dataset

### 1.1. Required Prerequisites Before Recording Live (`[LIVE VERIFICATION PENDING]`)
1. **Shared data-layer hardening** (including non-null fixed session duration) is applied and independently verified in the test environment (fixing column `DEFAULT 'session'`, `publish_tuition_request` internal fallback, uniform `fixed` duration checks, `F6` application rate-unit parity, and preserving legacy `'hour'` rows).
2. **The agreed Frontend and Backend** are running the feature version under acceptance.
3. **Provisioned safe test accounts:** **1 email-verified Learner** (`Người học`) + **2 verified Tutors** (`Gia sư 1`, `Gia sư 2`) — never create unauthorized test accounts or delete shared dev rows.

### 1.2. Sample Input Dataset (`[TEST-TUITION]` Prefix Required)
- **Request title:** `[TEST-TUITION] Toán 12 ôn thi THPT Quốc gia`
- **Subjects & Grade:** `Toán` (additional subject `Vật lý`), `Lớp 12` (`grade_12`)
- **Format & Address (`Tại nhà`):**
  - Public location (visible on `/classes`): `Nguyễn Văn Cừ`, `Quận 5`, `TP.HCM`
  - Private full address (`full_address`, owner-only): `Số 123 Nguyễn Văn Cừ (riêng tư [TEST-TUITION])`
- **Tuition & Duration:** `250.000 ₫/buổi` (`price_unit = "session"`), uniform `90 phút/buổi` (`session_minutes = 90`)
- **Official Schedule:** `Lịch cố định`, `2` sessions/week (e.g., Tuesday `18:30–20:00`, Thursday `18:30–20:00`) → **4-week estimate** = `2.000.000 ₫`

---

## 2. Step-by-Step Walkthrough & Narration (~3–4 Minutes)

| Step | On-Screen Actions | Concise Narration Points (UI stays Vietnamese) | Expected Visible Result | Environment Status |
| :---: | :--- | :--- | :--- | :---: |
| **1** | **Search Verified Tutors & View Profile** (`/` → `/tutors` → `/tutors/[id]`)<br>1. Click `Tìm gia sư` in the header.<br>2. Filter by `Môn học` (`Toán`), `Khối lớp` (`Lớp 12`), `Khu vực` (`TP. Thủ Đức`), `Giới tính` / `Hình thức`.<br>3. Click `Xem hồ sơ`, then click `← Quay lại kết quả`. | Public visitors search verified tutors by subject, grade level, school, area, teaching format, and public gender (`approved_gender`). Within the current scope, Tutor search omits pricing filter/sort and fabricated reviews (`Chưa có đánh giá xác thực`), while preserving filters and scroll on return. | - At most `10` cards/page, single `<main>`, removable filter chips.<br>- Zero CCCD/phone/email leaks or `Đặt học thử` buttons.<br>- Shows `"Chưa cung cấp"` when absent and `"Không muốn chia sẻ"` for `prefer_not_to_say` and `"Chưa có đánh giá xác thực"`. | **`[LIVE VERIFICATION PENDING]`** |
| **2** | **Learner Posts `[TEST-TUITION]` Request** (`/requests/new` → `/requests` → `/classes/[id]`)<br>1. Sign in as **Learner** (`Người học`).<br>2. Click `Đăng yêu cầu học`, complete Steps 1–3 (`Thông tin lớp học` → `Lịch học mong muốn` → `Kiểm tra & đăng`).<br>3. Click `Đăng lên bảng tin`, verify `/requests`, then inspect public `/classes` & `/classes/[id]`. | Learners enter per-session tuition (`250.000 ₫/buổi`) paired with uniform session duration (`90 phút/buổi`) and an official schedule (`Lịch cố định` or `Giờ rảnh linh hoạt`). UI explicitly labels the monthly figure as **Ước tính 4 tuần (không phải hóa đơn tháng thực tế)**. Private `full_address` remains visible only in `/requests`, never on `/classes`. | - `[TEST-TUITION]` appears in `/requests` (`Học phí/buổi`, `Thời lượng/buổi`, private `full_address`).<br>- On `/classes` & `/classes/[id]`: **zero** `full_address`, `user_id`, phone, or email exposure. | **`[LIVE VERIFICATION PENDING]`** |
| **3** | **Two Verified Tutors Apply** (`/classes/[id]` → `/applications`)<br>1. Sign in as **Tutor 1** (`Gia sư`), open `[TEST-TUITION]`, click `Ứng tuyển nhận lớp` → `Xác nhận ứng tuyển` (`'session'` unit).<br>2. Open `/applications` to confirm status.<br>3. Switch to **Tutor 2** (`Gia sư`) and apply to the same `[TEST-TUITION]` class. | Verified Tutors in Tutor Mode submit at most one application per class. Proposed rates strictly enforce target class unit parity (`F6`: `'session'` for new requests, `'hour'` preserved for legacy requests). Confirmation dialog explicitly states applying neither assigns the class nor initiates payment. *(Guest apply triggers shared `Yêu cầu đăng nhập` modal.)* | - Both **Tutor 1** and **Tutor 2** submit cleanly.<br>- Each Tutor's `/applications` shows one `Đang chờ` (`pending`) badge and zero private contact PII. | **`[WAITING FOR PREVIEW + 2 VERIFIED TUTOR ACCOUNTS]`** |
| **4** | **Learner Reviews Queue & Selects One Candidate** (`/requests` → `/requests/[id]/applications`)<br>1. Return to **Learner** session, open `/requests` → `Xem ứng viên`.<br>2. Open an applicant's profile (`Xem hồ sơ`) and click `← Quay lại hàng đợi ứng viên`.<br>3. Select **Tutor 1**: click `Chọn gia sư` → `Xác nhận chọn gia sư`. | Only the request owner in Learner Mode may access the candidate queue. Selecting one Tutor transitions that candidate to `Đã được chọn` while preserving remaining applicants in `Đang chờ (dự phòng)` — without closing reserves, assigning the class, or unlocking unpaid private contact details. | - **Tutor 1** updates to `Đã được chọn` (`selected`).<br>- **Tutor 2** remains `Đang chờ` (`pending`).<br>- Guests and non-owners are denied access to `/requests/[id]/applications`. | **`[WAITING FOR PREVIEW + LIVE DB]`** |
| **5** | **Reload Persistence & `UC-17a`/Payment Boundary** (`/requests/[id]/applications` & `/applications`)<br>1. Reload (**F5**) Learner's queue.<br>2. Open `/applications` as **Tutor 1** and **Tutor 2** and reload (**F5**).<br>3. Point out the downstream handoff area on Tutor 1's `Đã được chọn` card (`Xem kết nối lớp học`, only with an eligible server engagement ID/status). | After browser reload, selection and reserve statuses persist cleanly from live PostgreSQL. Downstream **Schedule Reporting (`UC-17a`)** and **Payment (`UC-18`)** belong to Hiền's modules; Tuition strictly renders status, eligible handoffs, and externally persisted state updates. | - Persisted state matches across Learner and both Tutors after reload.<br>- Clear ownership boundary: Tuition (`UC-14`–`16` + `/tutors` search extensions, Võ); `UC-17a` + Payments (Hiền); `UC-11` `/tutors/schedule` (Nhân). | **`[WAITING FOR PREVIEW + LIVE DB]`** |

---

## 3. Post-Recording Cleanup & Verification Notes
- Record official **E6** only after all Section 1.1 prerequisites are verified; clean or isolate `[TEST-TUITION]` rows according to DB owner guidance.
- Local fixture runs (`npm --prefix frontend run test:e2e` / `test:e2e:m4`) remain for rehearsal/regression checks only and MUST NOT be labeled live Supabase execution.

Local migration-13 replay verifies defaults/fallback, fixed-slot equality, unit parity and legacy preservation; a null fixed session_minutes remains possible. Read-only transaction handoff and homepage previews have local regression evidence only. Official live recording prerequisites remain incomplete.
