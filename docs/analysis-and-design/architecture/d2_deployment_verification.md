# D2 - Deployment Verification & Read-Only Staging Smoke Test (`X6`)

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

> **Task IDs:** `D2` (Deployment Verification against [d1_deployment_diagram.md](d1_deployment_diagram.md)) & `X6` (Staging Smoke Test — Read-Only Pass)  
> **Verification Window:** `02/12/2026 09:50–09:53 ICT` (`2026-12-02T02:50–02:53Z`)  
> **Verified Staging URLs:**
> - **Frontend Web (Vercel):** `https://tutorbridge-web-chi.vercel.app` (`tutorbridge-web`)
> - **Backend API (Vercel):** `https://tutorbridge-api-lake.vercel.app` (`tutorbridge-api`)
> - **Supabase Reference (via API / SSR):** `https://wxiagktdwuojjbstjarr.supabase.co` (`tutorbridge-pa3-dev` per `D1`)
>
> **Strict Read-Only Audit Constraints:** Kiểm thử ở lượt này chỉ thực hiện các thao tác **đọc (`GET` / `OPTIONS` / tải trang công khai)**. Không đăng nhập, không tạo tài khoản/gửi OTP, không tạo lớp/ứng tuyển/chọn ứng viên, không thanh toán/gọi webhook, không chạy migration, và không ghi dữ liệu lên Supabase dev chung. Không tự suy diễn commit SHA đã deploy lên Vercel khi không có quyền đọc Vercel Dashboard.

---

## 1. Executive Summary (`D2` Review & Scope của `X6`)

- **Trạng thái tổng hợp `D2` / `X6`:**
  - **D2 (Deployment Verification):** Đã có báo cáo đối chiếu hạ tầng/cấu hình và `4` ảnh bằng chứng chụp trực tiếp từ staging để review (`PASS` hạ tầng Vercel, OpenAPI công khai, CORS web ↔ API và chặn truy cập ẩn danh). Commit SHA / nguồn nhánh đang deploy trên Vercel và env nội bộ vẫn **chưa xác minh** do không có quyền truy cập Vercel Dashboard.
  - **X6 (Staging Smoke Test):** **Chỉ hoàn tất phần public / read-only** trên bản staging đang phục vụ tại `02/12/2026 09:50–09:53 ICT`. Các kịch bản **authenticated E2E** và **luồng Tuition PR #84** (`/classes`, `/requests*`, `/applications`, mở rộng `/tutors`, CORS `DELETE`) **chưa được kiểm chứng** trên staging.
- **Kết nối hạ tầng, CORS & công khai (`PASS`):** Cả `tutorbridge-web` và `tutorbridge-api` đều phục vụ HTTPS qua Vercel (`server: Vercel`). Trình duyệt khi mở `/tutors` và `/tutors/{id}` gọi trực tiếp `https://tutorbridge-api-lake.vercel.app/api/tutors*` với `Access-Control-Allow-Origin: https://tutorbridge-web-chi.vercel.app` (`200 OK`), trả về `2` hồ sơ gia sư công khai từ Supabase mà không lộ PII, không có lỗi console/JS exception và không vỡ layout ngang ở `1440x900` hay `390x844`.
- **Bảo mật truy cập ẩn danh (`PASS`):** Toàn bộ `7/7` endpoint riêng tư đã kiểm tra đều từ chối Guest với HTTP `401`; `/account/settings` và `/admin` đều redirect `307`; preflight CORS từ origin lạ (`https://evil.example.com`) bị từ chối `400` và không trả `Access-Control-Allow-Origin`.
- **Quan sát tập route & DOM đang phục vụ (`NOT RUN` đối với PR #84):** Qua `/openapi.json` (`53` paths), `OPTIONS` headers (`GET, PATCH, POST, OPTIONS`), DOM trang `/`, `/tutors`, và HTTP `404` trên `/classes`, `/requests*`, `/applications`, `/api/classes`, `/api/requests/mine`, `/api/applications/mine`, có thể kết luận **bản staging tại thời điểm kiểm tra chưa cung cấp các route/bộ lọc/CORS `DELETE` của PR #84**. Đây là giới hạn phạm vi bản deploy hiện hữu, không phải lỗi code local của PR #84 (và không tự suy diễn SHA hay nguồn deploy khi chưa đọc Vercel Dashboard).
- **Chưa kiểm chứng / bị chặn quyền (`BLOCKED`):** Toàn bộ luồng cần đăng nhập (Auth/OTP/OAuth, tạo lớp/ứng tuyển, `UC-17a`, `/admin`), webhook **SePay live** (`PAYMENT_PROVIDER_MODE=sandbox` theo `D1`), `GEMINI_API_KEY`, gửi email `X5`, và commit SHA deploy trên Vercel Dashboard.

---

## 2. Config & Deployment Alignment vs. `D1`

Đối chiếu cấu hình đọc từ repo (`src/frontend/next.config.mjs`, `src/backend/main.py`, [d1_deployment_diagram.md](d1_deployment_diagram.md)) với quan sát thực tế:

| Thành phần đối chiếu | Kỳ vọng theo `D1` & Config | Quan sát thực tế trên Staging (`02/12/2026`) | Kết luận |
| :--- | :--- | :--- | :---: |
| Web hosting & Next.js SSR | Vercel project `tutorbridge-web` tại `https://tutorbridge-web-chi.vercel.app` | Header `server: Vercel`, `x-vercel-id: sin1::...`; SSR middleware redirect hoạt động | **PASS** |
| API hosting & OpenAPI | Vercel project `tutorbridge-api` tại `https://tutorbridge-api-lake.vercel.app` | Header `server: Vercel`; `/docs` (`200`) & `/openapi.json` (`200`, `53` paths) khả dụng | **PASS** |
| Frontend → Backend API target | Frontend gọi `NEXT_PUBLIC_API_BASE_URL` = `https://tutorbridge-api-lake.vercel.app` | Browser network trace trên `/tutors` gọi đúng `.../api/tutors?limit=20&offset=0` | **PASS** |
| Backend CORS allowlist (`main.py`) | Cho phép `https://tutorbridge-web-chi.vercel.app`, từ chối origin ngoài danh sách | Origin staging nhận `200` + ACAO đúng; `https://evil.example.com` nhận `400` không ACAO | **PASS** |
| Deployed SHA, nguồn deploy & Vercel Env | `D1` mô tả env staging (`APP_ENV=staging`, payment `sandbox`, email `disabled`) | Quan sát route/DOM cho thấy các endpoint/UI Tuition PR #84 chưa xuất hiện trên staging; HTTP public không lộ Git SHA, nhánh deploy hay secret env | **BLOCKED** *(SHA/nguồn/env)* |

---

## 3. Kết quả chi tiết `X6` Read-Only Smoke Test

### 3.1. Backend API, OpenAPI, Security & CORS Checks (`https://tutorbridge-api-lake.vercel.app`)

| ID | Thời điểm (ICT) | URL / Endpoint | Thao tác | Kỳ vọng | Kết quả thực tế & Bằng chứng | Trạng thái |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| **API-01** | `09:50` | `GET /`, `GET /health` | Thăm dò root/health | Ghi nhận thực tế nếu API không bắt buộc route `/` hoặc `/health` | Cả `/` và `/health` trả `404 {"detail":"Not Found"}` (contract `main.py` hiện tại không định nghĩa `/` hay `/health`, không phải lỗi hỏng server; khả năng phục vụ được xác nhận qua `/docs` và `/openapi.json` ở `API-02`) | **NOT RUN** *(không có route contract; xem `API-02`)* |
| **API-02** | `09:50` | `GET /docs`, `GET /openapi.json` | Kiểm tra Swagger UI & schema OpenAPI | HTTP `200`, schema OpenAPI hợp lệ | `/docs` `200 text/html`; `/openapi.json` `200` (`Tutor Bridge API 0.1.0`, `53` paths gồm `auth`, `account`, `tutors`, `ai/tutor-cv`, `bookings`, `transactions`, `payments`, `support`, `admin`, `internal/jobs`, `webhooks/payments`) | **PASS** |
| **API-03** | `09:50` | `GET /api/tutors?limit=5` | Lấy danh sách gia sư công khai | HTTP `200`, `Cache-Control: public, max-age=30`, không lộ PII/rate | HTTP `200`, `cache-control: public, max-age=30`, `total=2`, trả đúng `21` field công khai (`profile_id..updated_at`), không có email/SĐT/`hourly_rate_vnd` | **PASS** |
| **API-04** | `09:50` | `GET /api/tutors/12627691-f39c-47bc-a0de-5b7118c78dc7` | Lấy chi tiết hồ sơ gia sư công khai đầu tiên | HTTP `200`, chỉ field công khai đã duyệt | HTTP `200`, `cache-control: public, max-age=30`, trả đúng `21` field công khai của hồ sơ `Hiền Nguyễn` | **PASS** |
| **API-05** | `09:50–09:52` | `/api/auth/me`, `/api/tutors/me/profile`, `/api/tutors/me/schedule`, `/api/tutors/admin/queue`, `/api/bookings/overview`, `/api/transactions`, `/api/ai/tutor-cv/quota` | `GET` ẩn danh (không Bearer token) | Từ chối Guest với `401` | Cả `7/7` endpoint đều trả `401 {"detail":"Sign in with a verified account."}` | **PASS** |
| **API-06** | `09:50` | `OPTIONS /api/tutors` (`Origin: https://tutorbridge-web-chi.vercel.app`) & (`Origin: https://evil.example.com`) | Preflight CORS hợp lệ và trái phép | Hợp lệ: `200` + ACAO matching; trái phép: từ chối không trả ACAO | Web origin: `200`, `access-control-allow-origin: https://tutorbridge-web-chi.vercel.app`, `allow-methods: GET, PATCH, POST, OPTIONS`; Evil origin: `400`, **không** có `access-control-allow-origin` | **PASS** |
| **API-07** | `09:50` | `GET /api/classes`, `GET /api/requests/mine`, `GET /api/applications/mine`, `OPTIONS /api/auth/me (DELETE)` | Kiểm tra endpoint & CORS `DELETE` của PR #84 | Ghi nhận có/chưa triển khai trên staging | Các GET trả `404 {"detail":"Not Found"}`; preflight `DELETE` trả `400` (`allow-methods` mới có `GET, PATCH, POST, OPTIONS`) → endpoint & CORS `DELETE` của PR #84 chưa có mặt trên staging | **NOT RUN** *(route PR #84 chưa có trên staging)* |

### 3.2. Frontend Browser Checks (`https://tutorbridge-web-chi.vercel.app`, Chromium CDP Read-Only)

| ID | Thời điểm (ICT) | URL / Viewport | Thao tác | Kỳ vọng | Kết quả thực tế & Bằng chứng | Trạng thái |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| **WEB-01** | `09:51` | `/` (`1440x900` & `390x844`) | Tải trang chủ, kiểm tra layout, nav & console/network | Tải `200`, không tràn ngang, 0 lỗi JS/console | HTTP `200`, `mainCount=1`, `overflow=false` (`1425<=1440`, `390<=390`), `consoleErrors=[]`, `pageExceptions=[]`. Lưu ý: `GET /favicon.ico` trả `404`; Header nav quan sát được vẫn trỏ `/?view=tutors#market`, `/?view=classes#market`. Evidence: `d2_x6_home_1440.png` | **PASS** *(lưu ý `favicon.ico` `404`)* |
| **WEB-02** | `09:51` | `/tutors` (`1440x900` & `390x844`) | Mở danh sách gia sư, ghi nhận XHR sang Backend & responsive | Gọi đúng API Vercel, hiển thị danh sách, không tràn ngang/lỗi console | Gọi `GET https://tutorbridge-api-lake.vercel.app/api/tutors?limit=20&offset=0` → `200` (`acao: https://tutorbridge-web-chi.vercel.app`), hiển thị `2` gia sư (`Hiền Nguyễn`, `nnn`), `consoleErrors=[]`, `failedNetwork=[]`, `overflow=false`. Quan sát DOM hiện có `mainCount=2` (nested `<main>`) và `4` bộ lọc cơ bản (chưa có mở rộng `grade`/`school`/`area` của PR #84). Evidence: `d2_x6_tutors_1440.png`, `d2_x6_tutors_390.png` | **PASS** *(nested `<main>` ở DOM đang phục vụ)* |
| **WEB-03** | `09:51` | `/tutors/12627691-f39c-47bc-a0de-5b7118c78dc7` (`1440x900`) | Mở trang chi tiết gia sư từ `/tutors` | Gọi API chi tiết `200`, hiển thị thông tin công khai sạch, không lỗi JS | Gọi `GET https://tutorbridge-api-lake.vercel.app/api/tutors/12627691-f39c-47bc-a0de-5b7118c78dc7` → `200`, `h1="Hiền Nguyễn"`, `overflow=false`, `consoleErrors=[]`; DOM đang phục vụ có `mainCount=2`. Evidence: `d2_x6_tutor_detail_1440.png` | **PASS** *(nested `<main>` ở DOM đang phục vụ)* |
| **WEB-04** | `09:51` | `/sign-in`, `/register` (`1440x900`) | Mở form đăng nhập / đăng ký (không submit/OTP) | Tải `200`, hiển thị đúng form, 0 lỗi JS | Cả 2 trang trả `200`, `mainCount=1`, `overflow=false`, `consoleErrors=[]`, `failedNetwork=[]` | **PASS** |
| **WEB-05** | `09:50–09:51` | `/account/settings`, `/admin` | Truy cập trực tiếp ở trạng thái Guest | Middleware SSR chặn & redirect hợp lệ | `/account/settings` redirect `307` → `/sign-in?next=%2Faccount%2Fsettings`; `/admin` redirect `307` → `/` | **PASS** |
| **WEB-06** | `09:50–09:51` | `/bookings`, `/transactions`, `/tutors/schedule` | Thăm dò HTTP `GET` ẩn danh | Route tồn tại (`200`); chưa kiểm chứng quyền truy cập/nghiệp vụ có xác thực | Cả `3/3` route đều trả HTTP `200` (**PASS ở mức route tồn tại**; kiểm chứng phân quyền client/API và nghiệp vụ có xác thực chưa chạy trong phiên chỉ đọc) | **PASS** *(mức route tồn tại)* |
| **WEB-07** | `09:50–09:51` | `/classes`, `/requests`, `/requests/new`, `/applications` | Kiểm tra route Tuition PR #84 trên staging | Ghi nhận có/chưa có trên staging | Tất cả `4/4` route đều trả HTTP `404` trên Vercel (`h1="404"`), xác nhận luồng Tuition PR #84 chưa hiện diện trên staging tại thời điểm kiểm tra | **NOT RUN** *(route PR #84 chưa có trên staging)* |

### 3.3. Hạng mục bị chặn quyền / ngoài phạm vi chỉ đọc (`BLOCKED`)

| ID | Nội dung kiểm tra | Lý do chưa chạy (`BLOCKED`) |
| :--- | :--- | :--- |
| **BLK-01** | Đăng nhập Email/Password, OTP, Google OAuth `/auth/callback`, đổi role `Learner <-> Tutor`, sửa `/account/settings` | Yêu cầu tài khoản test & thao tác ghi/xác thực lên Supabase dev chung (cấm trong phiên chỉ đọc) |
| **BLK-02** | Luồng E2E có xác thực trên staging cho Tuition (`UC-14`/`UC-15`/`UC-16`, `DELETE /api/applications/{id}`), `UC-17a` (`/bookings/*`), `/transactions/*`, `/tutors/schedule` | Yêu cầu đăng nhập & ghi dữ liệu vào Supabase dev chung; riêng các route Tuition PR #84 hiện chưa xuất hiện trên bản deploy staging (`WEB-07`/`API-07`) |
| **BLK-03** | Kiểm chứng **SePay live webhook**, **Google Gemini API (`GEMINI_API_KEY`)**, **Email `X5`**, và **Vercel commit SHA / nguồn deploy chính xác** | Theo `D1`, staging chạy `PAYMENT_PROVIDER_MODE=sandbox` và `EMAIL_PROVIDER=disabled`; không có quyền truy cập Vercel Dashboard/secrets |

---

## 4. Bằng chứng hình ảnh đính kèm

- Trang chủ Desktop (`1440x900`): [d2_x6_home_1440.png](../../images/pa4-evidences/d2_x6_home_1440.png)
- Danh sách gia sư Desktop (`1440x900`): [d2_x6_tutors_1440.png](../../images/pa4-evidences/d2_x6_tutors_1440.png)
- Danh sách gia sư Mobile (`390x844`): [d2_x6_tutors_390.png](../../images/pa4-evidences/d2_x6_tutors_390.png)
- Chi tiết gia sư Desktop (`1440x900`): [d2_x6_tutor_detail_1440.png](../../images/pa4-evidences/d2_x6_tutor_detail_1440.png)
