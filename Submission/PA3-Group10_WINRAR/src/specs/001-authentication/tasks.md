# Tasks: Authentication Foundation (QH-03)

**Feature**: `001-authentication` | **Scope**: QH-03 Data Foundation & Backend Identity Contract  
**Feature Directory**: `specs/001-authentication`  
**Feature Branch**: `feat/pa3-auth-foundation`  
**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển  
**References**: [spec.md](spec.md), [plan.md](plan.md), [data-model.md](data-model.md), [contracts/auth-me.json](contracts/auth-me.json), [contracts/README.md](contracts/README.md), [quickstart.md](quickstart.md)

---

## Execution Status & Verification Tiers

- **Tier 1 (Local Mock Unit Tests)**: **ĐÃ CHẠY HOÀN TẤT** (`src/backend/test_auth.py` đạt 4/4 tests PASS qua `httpx.MockTransport`).
- **Tier 2 (PostgreSQL Nhúng / Local DB)**: **ĐÃ CHẠY HOÀN TẤT** (Bản migration nháp `20261116090000_create_account_profiles.sql` đã kiểm chứng đạt DDL, trigger, check constraint và RLS trên PostgreSQL nhúng).
- **Tier 3 (Remote Supabase Dev)**: **ĐÃ CHẠY HOÀN TẤT** (Bao gồm remote dry-run `supabase db push --dry-run`, apply migration thành công, và nghiệm thu toàn diện trên Supabase dev thật qua T010–T018).
- **Phase 5 (Bàn giao Downstream)**: **ĐÃ HOÀN TẤT** (T019–T021 hợp đồng và hướng dẫn tích hợp chi tiết đã sẵn sàng tại [contracts/README.md](contracts/README.md)).
- **Phạm vi UI & Phiên trình duyệt**: Phân bổ vào nhóm công việc **QH-04 / QH-05** (T022–T028).

---

## Dependencies & Phase Execution Flow

```
[Phase 1: Đối chiếu & Thẩm định Thiết kế (ĐÃ HOÀN TẤT)]
         |
         +---------------------------------------+
         |                                       |
         v                                       v
[Phase 2: Local Mock Tests]             [Phase 3a: Local Replay Migration]
  (4/4 FastAPI Mock PASS)                 (PostgreSQL nhúng ĐÃ ĐẠT)
         |                                       |
         +-------------------+-------------------+
                             |
                             v
              [Phase 3b: Cấu hình Email Auth]
              [Phase 3c: Google OAuth (Song song/Độc lập)]
                             |
                             v
              [Phase 3d: Remote db push --dry-run (PENDING)]
                             |
                             v
              [Phase 3e: Apply Migration lên Dev (PENDING)]
                             |
                             v
              [Phase 4: Kiểm thử Thực tế trên 2 Tài khoản Dev Thật (PENDING)]
              (Kiểm thử Email OTP, RLS đọc/sửa, từng cờ quyền, SC-007)
                             |
                             v
              [Phase 5: Bàn giao Hợp đồng cho Trọng Nhân, Anh Võ, Thúy Hiền]
              (Bàn giao profiles.id, CurrentAccount, Authenticated)
                             |
                             v
              [Phase 6: Giao diện Next.js & Quản lý Phiên (QH-04 / QH-05)]
```

---

## Phase 1: Setup & Codebase Reconciliation (QH-03)

**Mục đích**: Đối chiếu toàn bộ các file migration SQL, database triggers, RLS policies, column grants và backend helper hiện có với bộ hồ sơ thiết kế chi tiết để đảm bảo không sai lệch và không sinh file trùng.

- [x] T001 [P] Đối chiếu migration SQL `src/supabase/migrations/20261116090000_create_account_profiles.sql` với [data-model.md](data-model.md) (xác nhận bảng `public.profiles`, trigger `on_auth_user_created`, hàm `provision_account_profile()`, ràng buộc `profiles_authorized_role`, column grants chỉ cấp update cho `display_name`, `contact_phone`, `avatar_url`, `active_role`, RLS `profiles_read_self` / `profiles_update_self`, và view `public_tutor_identities`).
- [x] T002 [P] Đối chiếu backend helper `src/backend/auth.py` và route `src/backend/main.py` với [contracts/auth-me.json](contracts/auth-me.json) và [contracts/README.md](contracts/README.md) (xác nhận schema `CurrentUser`, dependency `CurrentAccount` / `Authenticated`, logic kiểm tra `email_confirmed_at`, và header `Cache-Control: private, no-store`).
- [x] T003 [P] Đối chiếu kịch bản kiểm thử trong `src/backend/test_auth.py` với hướng dẫn kiểm chứng trong [quickstart.md](quickstart.md).

---

## Phase 2: Local & Mock Testing (QH-03) - ĐÃ CHẠY HOÀN TẤT

**Mục đích**: Chạy kiểm thử tự động trên môi trường local sử dụng mock transport để đảm bảo hợp đồng xác thực, xử lý lỗi token, kiểm tra xác minh email và ánh xạ profile hoạt động chính xác 100%.

- [x] T004 Thực thi bộ unit test độc lập trong `src/backend/test_auth.py` bằng Python 3.12 (`uv run --python 3.12 --with-requirements backend\requirements.txt python -m unittest discover -s backend -p "test_*.py"`).  
  *Bằng chứng thực tế: 4/4 tests PASS (0.103s) gồm: `test_current_profile_and_no_token_in_output`, `test_missing_invalid_and_unconfirmed_sessions`, `test_missing_profile`, `test_mismatched_provider_profile_fails_closed`.*

---

## Phase 3: Supabase Dev Configuration, Replay & Dry-Run (QH-03)

**Mục đích**: Tách biệt rõ ràng giữa replay migration trên DB local/nhúng, cấu hình dịch vụ xác thực, kiểm tra dry-run remote và áp dụng chính thức.

- [x] T005 [P] Kiểm thử replay migration `src/supabase/migrations/20261116090000_create_account_profiles.sql` trên cơ sở dữ liệu PostgreSQL nhúng / local CLI (`supabase db reset --local`).  
  *Bằng chứng thực tế: Bản migration nháp đã chạy đạt thành công trên PostgreSQL nhúng; xác nhận cú pháp DDL, trigger function, constraint và RLS policies biên dịch hợp lệ.*
- [x] T006 Cấu hình nhà cung cấp Email Auth trên Supabase dev project theo [quickstart.md](quickstart.md): kích hoạt Email provider, cấu hình template "Confirm signup" chứa `{{ .Token }}` để gửi mã OTP khi đăng ký, thiết lập thời hạn token 3600s và cấu hình biến môi trường trong `src/backend/.env`.  
  *Bằng chứng thực tế: Email provider và Confirm email đã bật. Custom SMTP Gmail đã gửi thành công thư xác nhận. Template "Confirm signup" đã cấu hình mã OTP `{{ .Token }}`.*
- [ ] T007 [P] Cấu hình nhà cung cấp Google OAuth trên Google Cloud Console và Supabase Dashboard với Authorized Redirect URIs tương ứng cho môi trường development (Chạy song song, độc lập; không chặn quy trình test Email OTP và RLS).
- [x] T008 Thực hiện remote dry-run `supabase db push --dry-run` kết nối với Supabase development project để kiểm tra lịch sử migration, phát hiện diff và đảm bảo tính tương thích với remote schema trước khi apply.
- [x] T009 Áp dụng chính thức migration `src/supabase/migrations/20261116090000_create_account_profiles.sql` lên Supabase dev project khi có lệnh phê duyệt thực hiện.

---

## Phase 4: Live Dev Two-Account Verification (QH-03) - PENDING

**Mục đích**: Thực hiện quy trình nghiệm thu độc lập trên môi trường Supabase dev thật sử dụng hai tài khoản đại diện: **Tài khoản A** (Học viên / Phụ huynh: `learner.test@tutorbridge.vn`) và **Tài khoản B** (Ứng viên Gia sư: `tutor.test@tutorbridge.vn`) theo đúng 9 kịch bản trong [quickstart.md](quickstart.md).

- [x] T010 [US1] Kiểm tra đăng ký và Email OTP: Tạo Tài khoản A và B bằng email và mật khẩu qua Supabase Auth, kiểm tra mã OTP gửi đến hộp thư đăng ký, và xác nhận chỉ hoàn tất xác minh OTP mới kích hoạt được tài khoản trong `src/supabase/migrations/20261116090000_create_account_profiles.sql`.
- [x] T011 [US1] Kiểm tra khởi tạo profile mặc định: Xác minh sau khi đăng ký thành công, trigger `on_auth_user_created` tạo đúng 1 bản ghi profile trong `public.profiles` cho mỗi tài khoản với `active_role = 'learner'`, `is_parent = true`, `is_tutor = false`, `is_admin = false`.
- [x] T012 [US2] Kiểm tra cổng xác thực API: Gửi request đến `GET /api/auth/me` trong `src/backend/main.py`:
  - Trả về `401 Unauthorized` khi thiếu token hoặc token của tài khoản chưa xác minh email OTP.
  - Trả về `200 OK` kèm profile hợp lệ và header `Cache-Control: private, no-store` khi có bearer token hợp lệ.  
  *Bằng chứng thực tế: Live curl `GET /api/auth/me` khi thiếu token trả về 401 `{"detail":"Sign in with a verified account."}`. Live curl với Bearer token hợp lệ trả về HTTP 200 OK kèm header `Cache-Control: private, no-store` và payload profile chính xác.*
- [x] T013 [US4] Kiểm tra RLS đọc và sửa chéo tài khoản:
  - Dùng token Tài khoản A thử đọc profile Tài khoản B qua `GET /rest/v1/profiles?id=eq.<ID_B>` -> RLS `profiles_read_self` chặn, trả về `[]`.
  - Dùng token Tài khoản A thử sửa profile Tài khoản B bằng trường A được phép sửa trên hồ sơ của mình: `PATCH /rest/v1/profiles?id=eq.<ID_B>` với `{"display_name": "Hacked by A"}`.
  - Kiểm tra lại bằng token của Tài khoản B để xác nhận dữ liệu của B vẫn nguyên vẹn (HTTP PATCH trả về 0 dòng cập nhật do `profiles_update_self`).
- [x] T014 [US4] Kiểm tra chặn tự cấp quyền từng cờ riêng biệt:
  - Thử sửa riêng cờ `is_parent`: Dùng token Tài khoản A gửi PATCH `{"is_parent": false}` -> Bị từ chối, giá trị giữ nguyên `true`.
  - Thử sửa riêng cờ `is_tutor`: Dùng token Tài khoản A gửi PATCH `{"is_tutor": true}` -> Bị từ chối (thiếu Column Grant), giá trị giữ nguyên `false`.
  - Thử sửa riêng cờ `is_admin`: Dùng token Tài khoản A gửi PATCH `{"is_admin": true}` -> Bị từ chối (thiếu Column Grant), giá trị giữ nguyên `false`.
- [x] T015 [US3] Kiểm tra chặn chuyển mode trái phép: Sử dụng token của Tài khoản A gửi PATCH cập nhật `active_role = 'tutor'`; kiểm chứng hệ thống từ chối cập nhật do vi phạm ràng buộc kiểm tra `profiles_authorized_role`.
- [x] T016 [US3] Kiểm tra mở Tutor Mode sau duyệt và hoàn về Learner Mode khi thu hồi:
  - Dùng quyền quản trị riêng biệt (service role / Supabase Studio) cập nhật `is_tutor = true` cho Tài khoản B trong `public.profiles`.
  - Sử dụng token Tài khoản B đổi `active_role = 'tutor'`, xác minh thành công.
  - Dùng quyền quản trị riêng biệt thu hồi: cập nhật đồng thời `is_tutor = false` và `active_role = 'learner'`; xác minh Tài khoản B lập tức hoàn về `Learner Mode` và không thể tự chuyển lại `Tutor Mode`.  
  *Bằng chứng thực tế: Admin duyệt B bằng SQL Editor, B chuyển `active_role = tutor` thành công. Sau khi admin thu hồi bằng `is_tutor = false` và `active_role = learner`, live PATCH `active_role: tutor` bằng token B bị từ chối với HTTP 403 `{"detail":"Tutor mode requires approved tutor status."}`, xác nhận B không thể tự chuyển lại Tutor Mode.*
- [x] T017 [US4] Kiểm tra danh bạ gia sư công khai: Dưới vai trò khách vãng lai (unauthenticated / anon), truy vấn `GET /rest/v1/public_tutor_identities`; xác minh view chỉ trả về ID và tên hiển thị của Tài khoản B (khi đã duyệt), ẩn Tài khoản A và tuyệt đối không để lộ số điện thoại hay email.
- [x] T018 [US1, US5] Kiểm tra token hết hạn hoặc đã qua sử dụng (SC-007):
  - Thử submit mã Email OTP đăng ký đã hết hạn hoặc đã dùng trước đó -> Xác minh hệ thống từ chối kích hoạt.
  - Thử dùng liên kết reset mật khẩu đã qua sử dụng hoặc quá hạn -> Xác minh hệ thống từ chối thao tác đặt lại mật khẩu.  
  *Bằng chứng thực tế: Cả 4/4 ca kiểm chứng SC-007 đều đạt trên Supabase dev:*
  1. *OTP đăng ký đã dùng: gửi lại nhận HTTP 403 (`error_code: otp_expired`).*
  2. *Link reset đã dùng: xác minh lần 1 nhận HTTP 200, tái sử dụng token lần 2 nhận HTTP 403 (`error_code: otp_expired`).*
  3. *OTP đăng ký chưa từng dùng: gửi lần đầu tiên sau mốc hết hạn 1 giờ (sau 20:10:00) nhận HTTP 403 (`error_code: otp_expired`, msg: "Token has expired or is invalid").*
  4. *Link reset chưa từng dùng: gửi lần đầu tiên sau mốc hết hạn 1 giờ (sau 20:10:00) nhận HTTP 403 (`error_code: otp_expired`, msg: "Email link is invalid or has expired").*

---

**Supabase dev verification evidence:** The remote dry-run listed only the account profile migration, which was then applied to `tutorbridge-pa3-dev`. Both email signups were confirmed by OTP and produced a single default Learner profile. The signed-in account returned its own profile through FastAPI, and the request without a token was denied with 401. The live response header `Cache-Control: private, no-store` and profile payload were confirmed via live curl against FastAPI for T012. User-scoped tests showed zero cross-account reads and writes, unchanged data after three separate forbidden role-flag updates, and rejection of a mode switch by an unapproved account. B switched to Tutor Mode after approval and returned to Learner Mode after revocation; a subsequent live PATCH to tutor mode was rejected with HTTP 403. The public projection showed only B's ID and display name while approved and omitted B after revocation.

**T018 full evidence:** All 4 token reuse and expiration scenarios passed verification on Supabase dev: replaying the consumed signup OTP returned `403 otp_expired`; the recovery link verified B on the first request (`200`) and returned `403 otp_expired` on replay; the unused signup OTP and unused recovery link both returned `403 otp_expired` on their very first verification request executed after the 1-hour expiration deadline (checked at 20:11 UTC+7).
## Phase 5: Downstream Module Handover (QH-03)

**Mục đích**: Bàn giao khóa ngoại `public.profiles(id)`, dependency `CurrentAccount`, và dependency `Authenticated` (kèm `access_token` cho user-scoped client) cho các thành viên phụ trách các module nghiệp vụ kế tiếp theo phân công tại `src/README.md`.

- [x] T019 [P] Bàn giao khóa ngoại `public.profiles(id)`, dependency `CurrentAccount` và `Authenticated` cho **Nguyễn Trần Trọng Nhân** (Module Tutor Profile & Onboarding) để liên kết bảng `tutor_profiles.account_id` theo [contracts/README.md](contracts/README.md).  
  *Bằng chứng thực tế: Hợp đồng và hướng dẫn tích hợp chi tiết đã hoàn tất tại Section 5 của [contracts/README.md](contracts/README.md).*
- [x] T020 [P] Bàn giao khóa ngoại `public.profiles(id)`, dependency `CurrentAccount` và `Authenticated` cho **Ức Nguyễn Anh Võ** (Module Tuition Requests & Marketplace) để xác thực quyền đăng yêu cầu lớp của học viên theo [contracts/README.md](contracts/README.md).  
  *Bằng chứng thực tế: Hợp đồng và hướng dẫn tích hợp chi tiết đã hoàn tất tại Section 5 của [contracts/README.md](contracts/README.md).*
- [x] T021 [P] Bàn giao khóa ngoại `public.profiles(id)`, dependency `CurrentAccount` và `Authenticated` cho **Nguyễn Thúy Hiền** (Module Trial Bookings, Escrow & 30-Day Insurance) để quản lý lịch hẹn học thử và lưu vết thanh toán theo [contracts/README.md](contracts/README.md).  
  *Bằng chứng thực tế: Hợp đồng và hướng dẫn tích hợp chi tiết đã hoàn tất tại Section 5 của [contracts/README.md](contracts/README.md).*

---

## Phase 6: Frontend UI & Session Management (QH-04 / QH-05 Scope)

**Mục đích**: Xây dựng toàn bộ giao diện tương tác người dùng trên Next.js 15, kết nối các thao tác Auth/Profile/Mode thật và thiết lập quản lý phiên làm việc trên trình duyệt kèm kiểm thử End-to-End.

- [x] T022 [QH-04] Xây dựng các trang giao diện xác thực người dùng trong `src/frontend/src/app/`: Trang Đăng ký (`/register`), Trang Nhập mã Email OTP (`/verify`), Trang Đăng nhập (`/sign-in`) hỗ trợ Email/Mật khẩu và nút Google OAuth, Trang Quên mật khẩu (`/forgot-password`) và Đặt lại mật khẩu (`/reset-password`).
- [x] T023 [QH-04] Nối form UI với thao tác Auth thật: Tích hợp logic submit form với Supabase Auth (`signUp`, `verifyOtp`, `signInWithPassword`, `signInWithOAuth`, `resetPasswordForEmail`) kèm hiển thị thông báo lỗi trực quan (inline feedback) theo prototype QH-02.
- [x] T024 [QH-04] Xây dựng component chuyển đổi Mode (`Learner Mode <-> Tutor Mode`) trên thanh Navigation Header trong `src/frontend/src/components/navigation/Header.tsx`, kết nối thao tác cập nhật `active_role` qua FastAPI / Supabase và xử lý rollback UI nếu gặp lỗi constraint.
- [x] T025 [QH-04] Xây dựng màn hình cài đặt tài khoản cá nhân trong `src/frontend/src/app/account/settings/`, kết nối lưu dữ liệu `display_name`, `contact_phone`, và `avatar_url` qua API kèm xử lý validation.
- [x] T026 [QH-04] Tích hợp thao tác Đăng xuất (`signOut`) trên menu tài khoản, dọn dẹp authenticated state và điều hướng người dùng về trang chủ công khai kèm thông báo đã đăng xuất.
- [x] T026b [QH-05] Đồng bộ hóa session SDK và Context State, giữ trạng thái loading đến khi tải profile. `syncCookies` chỉ phục vụ demo local khi chưa cấu hình Supabase; cookie mô phỏng không cấp quyền trong cấu hình thật.
- [x] T027 [QH-05] Thiết lập cơ chế quản lý phiên trình duyệt Next.js 15 sử dụng `@supabase/ssr`: lưu trữ session cookie an toàn, vòng lặp tự động refresh token với Supabase Auth, và middleware bảo vệ các route yêu cầu đăng nhập (`src/frontend/src/middleware.ts` & `src/frontend/src/lib/supabaseServer.ts`).
- [ ] T028 [QH-05] Kiểm thử toàn trình các tích hợp Auth/session thật. Báo cáo tám ca cũ tại `docs/test/e2e_auth_session_report.md` chỉ là mô phỏng JavaScript. Kiểm tra trình duyệt UI mới đạt 10 ca trên demo local theo `docs/test/auth_ui_alignment_report.md`; Google OAuth, email delivery và refresh/revocation thật chưa được chứng nhận bởi đợt kiểm tra này.

---

## Requirements Coverage Matrix

### Shared UI/UX alignment follow-up

- [x] T029 Align AUTH-01 through AUTH-06 and the shared sign-in-required extension with the approved UI/UX guidelines.
- [x] T030 Align the Auth prototype, regenerate its screenshots and validate the document image references.
- [x] T031 Align the frontend header, account menu, typography, protected-action prompt and safe authentication return flow with the updated contract.
- [x] T032 Verify the changed browser flows, dialog keyboard behavior and responsive layout; build the frontend and record the limits in `docs/test/auth_ui_alignment_report.md`.
- [x] T033 Incorporate Public Landing Portal (HOME-01), balanced 2-button Hero layout, 4 Trust Commitments, and contextual SignInRequired triggers into Subsystem 1 deliverables.

| Yêu cầu đặc tả (Spec FR / SC) | Mức độ bao phủ | Task IDs liên quan | Trạng thái hiện tại |
| :--- | :---: | :--- | :---: |
| **HOME-01**: Cổng Trang chủ & Điều hướng vai trò | Đầy đủ | T030, T031, T033 | UI Hero 2 nút, Trust Bar, chặn khách: PASS |
| **FR-001, FR-002, FR-003**: Đăng ký & Email OTP | Đầy đủ | T006, T010, T022, T023 | T006 & T010: ĐÃ ĐẠT (Dev); T022, T023: ĐÃ ĐẠT (UI Build) |
| **FR-004, FR-005**: Đăng nhập Email / Google OAuth | Đầy đủ | T007, T011, T012, T022, T023 | T011 & T012: ĐÃ ĐẠT (Dev); T007: Pending dev; T022, T023: ĐÃ ĐẠT (UI Build) |
| **FR-006**: 1:1 Profile mặc định Learner | Đầy đủ | T001, T004, T005, T011 | Bằng chứng Dev cũ được giữ nguyên |
| **FR-007, FR-008, FR-009**: Dual-Role Mode Switching | Đầy đủ | T001, T005, T015, T016, T024, T031, T032 | UI chuyển hai chiều và chặn chưa duyệt: PASS local |
| **FR-010, FR-011**: Hồ sơ cá nhân và cách ly dữ liệu | Đầy đủ | T001, T005, T013, T025, T032 | UI crop/hủy: PASS local; avatar Storage còn cần tích hợp |
| **FR-012**: Chặn tự cấp quyền (`is_parent`, `is_tutor`, `is_admin`) | Đầy đủ | T001, T005, T014, T031 | Bằng chứng RLS Dev cũ; cookie demo không được dùng trong cấu hình thật |
| **FR-013, FR-014**: Password recovery & Anti-enumeration | Đầy đủ | T018, T022, T023, T028 | T018 giữ bằng chứng Dev cũ; browser/cloud đầy đủ còn pending |
| **FR-015**: Đăng xuất an toàn | Đầy đủ | T002, T026, T032 | UI và dọn state: PASS local; revocation thật cần xác minh riêng |
| **FR-016**: Danh bạ gia sư công khai (`public_tutor_identities`) | Đầy đủ | T001, T005, T017 | Bằng chứng Dev cũ được giữ nguyên |
| **SC-001 đến SC-006**: Tiêu chí bảo mật và truy cập | Đầy đủ | T004, T010 - T017 | T004, T010-T017: ĐÃ ĐẠT (Dev) |
| **SC-007**: Chặn mã OTP & link reset hết hạn hoặc đã dùng | Đầy đủ | T018, T023 | T018: ĐÃ ĐẠT (Dev 4/4 ca); T023: ĐÃ ĐẠT (UI Build) |
