# Feature Specification: Schedule Reporting, Managing, 30-Day Insurance & AI Tools (UC-17a, UC-18, UC-19, UC-21, UC-22, UC-24, UC-25)

**Feature Directory**: `specs/004-bookings-insurance`  
**Feature Branch**: `feat/pa4-thien-bookings-insurance-ai`  
**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền  
**Scope:** Functional Group 3 (Schedule Reporting, Fees, 30-Day Insurance, Support Claims) & AI Tools (Tutor Search Chatbot & Tutor CV Image Generator).  
**References**:
- `docs/analysis-and-design/insurance-specifications.md`
- `docs/analysis-and-design/ai_tutor_cv_specifications.md`
- `docs/analysis-and-design/pa4_insurance_schema_proposal.md`
- `src/.specify/memory/constitution.md` (Principles I, II, IV, VI)
- Supabase Migrations: `20261126090000_create_tutor_foundation.sql`, `20261126092000_create_insurance_and_notifications_foundation.sql`

---

## 1. User Scenarios & Acceptance Criteria

### User Story 1 - Báo lịch dạy & Ngày học thử đầu tiên (UC-17a / CONF-02) - Priority: P1
Gia sư sau khi được chọn nhận lớp thực hiện báo cáo lịch học hàng tuần đối với lớp linh hoạt, và báo ngày giờ học thử đầu tiên đối với lớp trả sau (`postpaid`) lưu vào `public.schedule_reports`.

### User Story 2 - Quản lý phí nhận lớp & Giải phóng liên hệ (UC-18 / FEE-01) - Priority: P1
Phí môi giới (30% trả trước / 35% trả sau + cọc 100.000 ₫) và thông tin liên hệ người học được truy xuất an toàn qua RPC `public.get_released_engagement_contact`.

### User Story 3 - Theo dõi bảo hiểm lớp học 30 ngày & Nộp yêu cầu (UC-19, UC-21, UC-22) - Priority: P1
- Thời hạn bảo hiểm 30 ngày đến **23:59 ngày lịch thứ 30** giờ Việt Nam (`Asia/Ho_Chi_Minh`).
- Tính toán ước lượng và tạo `support_tickets` + `insurance_claims` khi lớp dừng sớm.

### User Story 4 - Trợ lý AI tìm gia sư (UC-24 / AI-01) - Priority: P2
Người học và khách vãng lai mô tả nhu cầu bằng ngôn ngữ tự nhiên để trích xuất bộ lọc và nhận danh sách gia sư đã xác minh từ DB (`public.public_tutors`).

### User Story 5 - Tạo hình ảnh CV gia sư bằng AI từ Hồ sơ (UC-25 / AI-02) - Priority: P2
- **Không yêu cầu nhập lại thông tin thủ công**: Dữ liệu CV được lấy tự động từ hồ sơ/đơn đăng ký của gia sư trong module của Trọng Nhân (`public.tutor_profiles` / `public.tutor_applications`, loại trừ CCCD/SĐT/email).
- **Chỉ hiển thị ở giao diện Gia sư**: Nút **Tạo ảnh CV bằng AI** chỉ xuất hiện trong giao diện chế độ Gia sư (`active_role = 'tutor'`) tại trang Hồ sơ gia sư (`/tutor/profile`), hoàn toàn không hiển thị ở giao diện Người học hay nút nổi trang chủ.
- **Kết xuất hình ảnh CV**: Sinh bố cục CV trực quan và xuất thành file ảnh PNG (`Tải ảnh CV (PNG)`), đồng thời lưu lịch sử vào `public.tutor_ai_cv_generations`.
