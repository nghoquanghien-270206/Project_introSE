# Feature Specification: Schedule Reporting, Managing & 30-Day Class Insurance (UC-17a, UC-18, UC-19, UC-21, UC-22)

**Feature Directory**: `specs/004-bookings-insurance`  
**Feature Branch**: `feat/booking-insurance-db-thien`  
**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền  
**Scope:** Functional Group 3 (UC-17a, UC-18, UC-19, UC-21, UC-22).  
**References**:
- `docs/analysis-and-design/insurance-specifications.md`
- `docs/analysis-and-design/pa4_insurance_schema_proposal.md`
- `src/.specify/memory/constitution.md` (Principles I, II, IV)
- Supabase Migration: `20261126092000_create_insurance_and_notifications_foundation.sql`

---

## 1. User Scenarios & Acceptance Criteria

### User Story 1 - Báo lịch dạy & Ngày học thử đầu tiên (UC-17a / CONF-02) - Priority: P1
Gia sư sau khi được chọn nhận lớp (Engagement ở trạng thái `awaiting_payment` hoặc đã thanh toán) thực hiện báo cáo lịch học hàng tuần đối với lớp linh hoạt, và báo ngày giờ học thử đầu tiên đối với lớp trả sau (`postpaid`).
- **Lớp trả trước + cố định**: Sử dụng lịch nguồn từ yêu cầu học, không cần báo lại (`Không áp dụng`).
- **Lớp trả trước + linh hoạt**: Báo các thứ trong tuần (`weekly_weekdays`) trong vòng 24 giờ sau khi đóng phí.
- **Lớp trả sau + cố định**: Báo ngày bắt đầu học thử, giờ bắt đầu và kết thúc (`first_trial_start_at`, `first_trial_end_at`) trong vòng 24 giờ sau khi cọc 100.000 VND.
- **Lớp trả sau + linh hoạt**: Báo cả thứ trong tuần và thời gian học thử đầu tiên.

### User Story 2 - Quản lý phí nhận lớp & Giải phóng liên hệ (UC-18 / FEE-01) - Priority: P1
- Phí môi giới nhận lớp được xác định theo cam kết: Trả trước 30% (`prepaid`) hoặc Trả sau 35% (`postpaid` + cọc 100.000 VND).
- Tiền cọc 100.000 VND được quản lý riêng và được hoàn trả trong vòng 24 giờ sau khi gia sư hoàn tất nộp phí 35%.
- Thông tin liên hệ của học viên (SĐT, địa chỉ chi tiết) chỉ được giải phóng cho gia sư sau khi khoản phí hợp lệ được ghi nhận và đối soát (`matched`).

### User Story 3 - Theo dõi bảo hiểm lớp học 30 ngày (UC-19 / INS-01) - Priority: P1
- Thời hạn bảo hiểm có hiệu lực: Đến **23:59 ngày lịch thứ 30** sau ngày bắt đầu chính thức (`official_start_date`), tính theo múi giờ `Asia/Ho_Chi_Minh` (GMT+7).
- Hệ thống cung cấp công cụ tính toán ước lượng hoàn phí (Insurance Estimate):
  $$\text{Refund} = \max\left(0, \text{FeePaid} - \text{CommissionRate} \times \text{SessionsTaught} \times \text{TuitionPerSession}\right)$$
- Số tiền hoàn được làm tròn đến hàng nghìn VND (dư $\ge 500$ làm tròn lên, $< 500$ làm tròn xuống).

### User Story 4 - Nộp yêu cầu bồi hoàn bảo hiểm & Tranh chấp (UC-21 / CLAIM-01) - Priority: P2
- Khi lớp học dừng sớm trong thời hạn 30 ngày, gia sư gửi yêu cầu hỗ trợ bồi hoàn bảo hiểm (`insurance_claims` gắn với `support_tickets`).
- Gia sư cung cấp: lý do lớp dừng, số buổi thực dạy, ngày dừng học, bằng chứng (ảnh chụp tin nhắn/biên bản tải lên private bucket `insurance-evidence`).

### User Story 5 - Thẩm định và Xử lý hoàn phí (UC-22 / REFUND-01) - Priority: P2
- Admin xem xét ticket và yêu cầu bảo hiểm, ra quyết định trọng tài (`arbitration_decisions`) và phê duyệt lệnh chi hoàn (`payouts`).
- Lệnh chi hoàn được kiểm soát chống trùng (`transfer_reference`), có chứng từ đính kèm và lưu audit log.
