# Tuition: Bằng chứng tự động hỗ trợ PA5-07

Ngày chạy: 12/12/2026, khoảng 17:49–17:52 (UTC+7).

Mã nguồn: nhánh feat/pa5-008-direct-messaging-and-ratings, commit 2655237f3cf6; có các thay đổi tài liệu chưa commit trong workspace.

**Kết quả: 127 kiểm tra tự động pass, 0 fail, 0 skipped.** Đây là số kiểm tra do các runner báo cáo, không phải 127 kịch bản E2E độc lập. Chưa thực thi E2E trên Supabase thật; T009, T049 và T050 tiếp tục mở.

## Phạm vi và cách ly dữ liệu

Chạy các bộ test có sẵn, không sửa mã nguồn hoặc test case. API dùng httpx.MockTransport; frontend dùng Node/Vitest và jsdom; SQL/RLS chạy trên PGlite cục bộ. Tiến trình backend trỏ Supabase về địa chỉ loopback không phục vụ, đặt khóa công khai giả, xóa khóa đặc quyền khỏi môi trường tiến trình, tắt email và worker. Không đăng nhập tài khoản thật, không tạo dữ liệu Supabase thật và không chụp ảnh kiểm thử.

Môi trường: Windows, Python 3.13.14, Vitest 5.1.2, PGlite 0.6.1. Thư viện dùng từ môi trường/dependencies đã có của repo.

## Kết quả đã thực thi

| Nhóm kiểm tra | Kết quả | Phạm vi chính |
| --- | --- | --- |
| Backend Tuition | 29/29 pass | Đăng/đóng lớp, dữ liệu công khai, ứng tuyển/rút đơn, Admin chọn và giữ dự phòng |
| Frontend domain | 13/13 pass | Validation, ước tính học phí, lịch, đơn vị phí, ghép địa chỉ và nhãn trạng thái |
| Frontend Tuition components | 53/53 pass | Wizard, bảng tin, hàng đợi ứng viên và danh sách ứng tuyển |
| Frontend public tutor search | 6/6 pass | Tìm kiếm/lọc và hiển thị hồ sơ gia sư công khai |
| SQL hardening, Admin, X2 RLS | 25/25 pass | Quy tắc lịch/đơn vị phí, Admin-only selection và phân quyền; X2 replay tới Migration 25 |
| SQL engagement handoff | 1/1 pass | Suite Migration 17: chọn gia sư tạo engagement nguyên tử, gọi lại không tạo bản ghi trùng |

Các suite SQL có phạm vi replay khác nhau: hardening kiểm tra Migration 13, Admin selection kiểm tra tới Migration 15, handoff kiểm tra tới Migration 17, còn X2 kiểm tra chuỗi hiện tại tới Migration 25. Kết quả không xác nhận phiên bản migration đã áp dụng trên server.

<!-- pagebreak -->

## Điểm cần lưu ý và phần chưa xác minh

Không có test thất bại trong các lượt đã chạy. Backend có log cảnh báo thiếu cấu hình đặc quyền khi thử phát thông báo; đây là hệ quả của việc cố ý tắt quyền đặc quyền trong lượt offline. Chưa xác minh lưu thông báo thật hoặc giao email. jsdom báo chưa hỗ trợ điều hướng sang document khác; component pass không chứng minh điều hướng trên trình duyệt thật.

Script trình duyệt verify-tuition-m1-m3.mjs còn mô phỏng Learner chọn gia sư và dùng một số bước/form cũ. Không chạy script này để báo pass cho luồng Admin hiện tại. Không chạy production build, audit trình duyệt, thanh toán, báo lịch hoặc bảo hiểm trong lượt này.

| Mục nghiệm thu live | Trạng thái | Việc còn cần thực hiện |
| --- | --- | --- |
| T009 | Chưa xác minh live | Đối chiếu migration và quy tắc trên Supabase của bản đang test |
| T049 | Chưa chạy live | Người học đăng lớp cố định/linh hoạt, hai gia sư ứng tuyển, Admin chọn, kiểm tra dự phòng, riêng tư và reload |
| T050 | Chưa chạy live | Tìm/lọc gia sư, mở hồ sơ và quay lại kết quả trên trình duyệt thật |

## Bàn giao cho PA5-07

Đây là bằng chứng tham khảo cho PA5-07 (E3/X6), không phải task E2E PA4 riêng. Phiên kia quản lý bộ hồ sơ kịch bản, thực thi và bug report PA5-07. Ghi kết quả thực tế vào file; không yêu cầu ảnh theo phạm vi đã chốt.

Không chuyển kết quả tự động thành Pass cho case live. T009/T049/T050 là các tiêu chí nghiệm thu còn mở, được đối chiếu trong PA5-07 thay vì tạo thêm công việc trùng. Hướng dẫn E2E riêng vừa tạo đã được gỡ theo phân công task ngày 12/12/2026.

## Log và cách chạy lại

Log nằm trong outputs/pa4-tuition-check-20261212, gồm backend.log, frontend-unit.log, frontend-components.log, frontend-search.log, database.log và database-engagement.log.

Backend: từ src, chạy python -m unittest với bốn file test_tuition_requests.py, test_classes_and_apply.py, test_tutor_applications.py và test_candidate_selection.py trong backend/tests; dùng venv của backend và môi trường offline như mô tả ở trên.

Frontend: từ src/frontend, chạy npm run test:unit; chạy Vitest cho RequestWizard.test.tsx, CandidateQueue.test.tsx, ClassBoard.test.tsx, MyApplications.test.tsx và PublicTutorSearch.test.tsx.

Database: từ repo root, đặt NODE_PATH trỏ src/frontend/node_modules; chạy node --test với tuition_db_rules_hardening.test.mjs, tuition_admin_selection.test.mjs, rls_x2_audit.test.mjs và pa5_migration_17.test.mjs trong src/supabase/tests.
