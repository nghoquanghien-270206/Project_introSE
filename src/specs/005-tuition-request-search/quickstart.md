# Verification Quickstart: Tuition Request & Tutor Search (`005-tuition-request-search`)

3. **Scope Hygiene on Shared Dev Supabase (`F5`)**:
   - Do **NOT** create new Auth test accounts or write synthetic/test Tuition rows onto the shared development Supabase project until the team & DB owner confirm the approved Tier 3 test-account & cleanup protocol.
   - Never treat Tier 1 mocked tests or Tier 2 PGlite tests as equivalent to live Supabase Auth/PostgREST verification.

---

## 1. Three-Tier Verification Matrix

| Tier | Scope & Mechanism | When to Run | Pass Criteria |
|---|---|---|---|
| **Tier 1: Mocked Unit & Component Tests** | Backend `pytest` with `httpx.MockTransport` for Supabase REST/RPC responses; Frontend component & Playwright/RTL tests with mocked FastAPI responses | Every milestone slice (offline-safe) | Validates schemas, `price_unit='session'` enforcement, equal `fixed` duration rejection (`422`), unit non-conversion, and `Header`/layout single-`<main>` structure. **Does NOT prove real SQL/RLS.** |
| **Tier 2: Isolated PGlite / Local Postgres RLS Replay** | Replay ordered migrations from `src/supabase/migrations/` (`20261116090000` through `20261129090000`, plus PR #68 `20261129100000` in separate branch test if verifying merged gender flow) in isolated ephemeral DB | Before marking Backend milestones complete | Confirms `publish_tuition_request`, `validate_tuition_schedule`, `tuition_monthly_estimate`, `guard_tuition_application`, `select_tuition_candidate`, `withdraw_tuition_application`, `close_tuition_request`, and `20261128090000` RLS hardening (`slots_read`, `applications_insert`, `get_released_engagement_contact`). **Tests detect SQL gaps (unequal fixed durations / `'hour'` default on direct PostgREST inserts); tests do NOT fix unpatched DB constraints.** |
| **Tier 3A: Live / Preview Acceptance (`M1–M3`: `UC-14`–`UC-16`)** | Run Next.js + FastAPI preview at PR #84 `HEAD` against shared dev Supabase **ONLY after Hiển supplies preview URLs, deployed SHAs, agreed safe test accounts (`1` Learner + `2` Tutors), and additive DB hardening PR readiness**; run `[TEST-PR84]` scenario in Section 4 | Pre-merge / post-Hiển readiness | Verifies end-to-end real Auth/PostgREST/RLS persistence, owner isolation, private data boundaries, and reserve retention using only `[TEST-PR84]` data. **Mock/PGlite runs do NOT satisfy Tier 3.** |
| **Tier 3B: Live / Preview Verification (`M4`: `UC-12`–`UC-13` non-rate)** | Verify `/tutors` & `/tutors/[id]` against preview staging + visual comparison with `prototype_tuition_request_search.html` & `shared-ui-ux-guidelines.md` | After Hiển provides preview matching PR #84 `HEAD` | Single `<main>`, `profile_id` routing, normalized filters (`q`, `subject`, `grade_level`, `gender`, `school`, `teaching_area`, `teaching_format`), honest `Chưa có đánh giá xác thực`, and zero Tutor pricing (per `2026-12-02` scope closure). |

---

## 2. Core Functional Verification Scenarios

1. **T1 — `UC-14` Fixed Schedule (1 day/week, Uniform Duration, Estimate Label)**:
   - Create request via 3-step `/requests/new` wizard with `schedule_mode = "fixed"`, `sessions_per_week = 1`, `session_minutes = 90`, `budget = 200000` (`Học phí/buổi`), 1 fixed slot of `90` minutes.
   - Verify draft survives Next/Back across steps 1–3 purely in React memory (zero backend draft requests; reload resets form cleanly).
   - Verify payload explicitly sends `price_unit = "session"` and stored DB row does NOT fall back to `'hour'`.
   - Verify UI renders `200.000 ₫/buổi`, `90 phút/buổi`, and `800.000 ₫` explicitly labeled **“Ước tính 4 tuần (không phải hóa đơn tháng thực tế)”**.

2. **T2 — `UC-14` Reject Unequal Fixed Slot Durations (`Q1: B`)**:
   - Attempt `POST /api/requests` with `schedule_mode = "fixed"`, `sessions_per_week = 2`, `session_minutes = 90`, slot 1 = `60` min and slot 2 = `90` min (or mismatched durations).
   - Verify API returns `422` without mutating or substituting first-session, average, or default durations.

3. **T3 — `UC-14` Flexible Schedule (Differing Start Windows, No Window-Count Billing)**:
   - Create request with `schedule_mode = "flexible"`, `sessions_per_week = 2`, `session_minutes = 90`, `budget = 180000`, and `4` selectable availability time windows across the week.
   - Verify `four_week_estimate_vnd = 180000 * 2 * 4 = 1440000` (uses `sessions_per_week = 2`, NEVER `4` availability windows).
   - Verify zero learner trial-availability inputs and zero trial-slot booking actions appear anywhere in the wizard or created detail view.

4. **T4 — `UC-15` & `UC-16` Apply, Select & Legacy `'hour'` Preservation (`Q3: A` & Confirmed `F6`)**:
   - Seed (in isolated test harness) one legacy Tuition Request with `price_unit = "hour"` (`status = "available"`) and one new request with `price_unit = "session"`.
   - Verify `/classes` and `/requests` show legacy item strictly with `₫/giờ` (NOT converted or auto-closed) and new item strictly with `Học phí/buổi` (`₫/buổi`).
   - Tutor applies to `'session'` request with `proposed_rate_unit = "session"`, applies to legacy `'hour'` request with `proposed_rate_unit = "hour"` (`₫/giờ`), and verifies cross-unit `proposed_rate_unit` mismatch returns `422`; Learner reviews applicant and selects candidate (`select_tuition_candidate`).

5. **T5 — `UC-12` & `UC-13` Non-Rate Public Tutor Search (`2026-12-02` Scope Closure Replacing `F1`)**:
   - Filter `/tutors` using `q`, `subject`, 14 `grade_level` choices (`other` distinct), `gender` (`approved_gender`), `school` (`approved_institution`), `teaching_area` (with `"TP. Thủ Đức"`/`"Thủ Đức"` normalization), and `teaching_format` (`in_person`/`online`), checking `10` cards/page pagination and URL/scroll preservation on `← Quay lại kết quả`.
   - Confirm Tutor cards and `/tutors/[id]` render zero pricing filters/fields (aligned with `20261130100000` and the `2026-12-02` decision dropping Tutor rate filter/sort from `UC-12`/`UC-13`), show `"Chưa cung cấp"` when undisclosed, and display `"Chưa có đánh giá xác thực"` instead of fabricated stars/reviews.
   - Confirm returning from `/requests/[id]/applications` preserves queue context and never renders nested `<main>`.

6. **T6 — Auth & Chrome Parity**:
   - Accessing `/requests/new`, `/requests`, `/requests/[id]/applications`, or `/applications` unauthenticated triggers `SignInRequired.tsx` / login redirect via `authReturn.ts`.
   - Accessing `/requests/[id]/applications` as another learner is denied by RLS.
   - Inspect DOM on `/`, `/tutors`, `/tutors/[id]`, `/classes`, and `/requests/new`: exactly one `<main>` element per page.

---

## 3. Reproducible Local Verification Commands (PowerShell from `src/`)

1. **Backend Unit & Mocked-Contract Tests (`M1–M3`)**:
   ```powershell
   & "D:\Hk1(3)\IntroSE\Project_introSE\src\backend\.venv\Scripts\python.exe" -m unittest backend/tests/test_auth.py backend/tests/test_tuition_requests.py backend/tests/test_classes_and_apply.py backend/tests/test_tutor_applications.py backend/tests/test_candidate_selection.py -v
   ```

2. **Frontend Domain Unit, React Component (Vitest + RTL) & TypeScript Checks**:
   ```powershell
   npm --prefix frontend run test:unit
   npm --prefix frontend run test:components
   frontend\node_modules\.bin\tsc.cmd --noEmit --incremental false -p frontend\tsconfig.json
   ```

3. **Tier 2 PGlite RLS & SQL-Invariant Replay (Isolated, Zero Dev-DB Writes)**:
   Install `@electric-sql/pglite` once in an isolated directory (do NOT install globally or modify `supabase/migrations/`):
   ```powershell
   $pgliteDir = Join-Path $env:TEMP "tutorbridge-pglite"
   npm --prefix $pgliteDir install --no-audit --no-fund @electric-sql/pglite
   $env:NODE_PATH = Join-Path $pgliteDir "node_modules"
   node --test supabase/tests/tuition_rls_and_invariants.test.mjs
   node --test supabase/tests/rls_x2_audit.test.mjs
   ```

4. **Local Interactive Browser Verification (`M1–M3` & `M4`, Isolated Local HTTP Stub + FastAPI + Next Dev)**:
   ```powershell
   npm --prefix frontend run test:e2e
   npm --prefix frontend run test:e2e:m4
   ```

---

## 4. Kịch bản nghiệm thu thật gọn (`[TEST-PR84]`) — Chờ đủ điều kiện từ Hiển

> **Gate thực thi (CHƯA CHẠY LUỒNG GHI THẬT):** Tuyệt đối không tạo tài khoản mới, không xóa dữ liệu dev chung, và không chạy luồng ghi thật trên Supabase dev cho tới khi DB owner / Hiển xác nhận đủ 4 điều kiện sau:
> 1. **URL Preview Frontend & Backend** đang chạy đúng `HEAD` commit của PR #84 (kèm SHA kiểm chứng).
> 2. **PR migration bổ sung của Hiển đã sẵn sàng** *(đã xác nhận phương án, chưa có PR/chưa triển khai)*: sửa fallback `publish_tuition_request` thành `coalesce(nullif(trim(p_details->>'price_unit'), ''), 'session')`, cập nhật cột `DEFAULT 'session'`, kiểm soát thời lượng `fixed`, kiểm khớp đơn vị giá ứng tuyển `F6`, bổ sung test thiếu đơn vị, và bảo toàn dữ liệu `'hour'` cũ.
> 3. **Bộ tài khoản test an toàn được cấp sẵn**: **1 Learner đã xác minh email** + **2 Tutor đã duyệt**.
> 4. **Quy ước dữ liệu test**: Mọi yêu cầu học tạo mới khi nghiệm thu bắt buộc dùng tiền tố **`[TEST-PR84]`**. *(Lưu ý: PR riêng đồng bộ `constitution.md` vẫn đi theo quy trình review/vote của nhóm.)*

### Kịch bản kiểm thử end-to-end (chỉ phạm vi Tuition `UC-14` → `UC-15` → `UC-16`)

1. **Learner đăng lớp (`UC-14`):** Đăng nhập bằng tài khoản Learner được cấp (chế độ `Người học`), vào `/requests/new` tạo yêu cầu học có tiêu đề `[TEST-PR84] ...`, nhập `price_unit = "session"`, `session_minutes` đồng nhất, lịch chính thức (`fixed`/`flexible`), và `full_address` riêng tư. Xác nhận hiển thị ở `/requests` và bản công khai xuất hiện ở `/classes` **không** lộ `full_address`, `user_id` hay SĐT.
2. **Hai Tutor ứng tuyển (`UC-15`):** Đăng nhập lần lượt bằng **Tutor 1** và **Tutor 2** (chế độ `Gia sư`), mở lớp `[TEST-PR84]` trên `/classes/[id]`, gửi đơn ứng tuyển hợp lệ khớp đơn vị `'session'`; kiểm tra cả hai đơn xuất hiện ở `/applications` của từng Tutor với trạng thái `Đang chờ`.
3. **Learner chọn 1 ứng viên & kiểm tra dữ liệu (`UC-16`):** Quay lại phiên Learner tại `/requests/[id]/applications`, kiểm tra quyền chủ sở hữu (Guest hoặc người khác/Tutor không xem/chọn được hàng đợi này; hồ sơ ứng viên chỉ hiện thông tin công khai), chọn **Tutor 1** (`selected`), xác nhận **Tutor 2** giữ nguyên trạng thái `Đang chờ` (`pending` dự phòng).
4. **Tải lại xác nhận bền vững & tách biệt phân hệ Hiền:** Tải lại (reload) `/requests`, `/requests/[id]/applications` (Learner) và `/applications` (Tutor 1 & Tutor 2) để xác nhận trạng thái đã lưu thật trên DB và chưa tự mở khóa liên hệ riêng tư hay giao lớp. Việc **báo lịch (`UC-17a` `/bookings/*`)** và **thanh toán (`UC-18` `/transactions/*`)** sau bước chọn thuộc module của Hiền, không gộp vào lượt nghiệm thu Tuition này.
