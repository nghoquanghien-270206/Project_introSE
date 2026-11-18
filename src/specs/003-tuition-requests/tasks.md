# Tasks: Tuition Request & Search Frontend

- **Feature**: `003-tuition-requests` (Phân hệ 3 - Sàn yêu cầu tìm gia sư & Lịch rảnh)
- **Scope**: Tuition Request & Search Frontend Implementation (Notion Task)
- **Author**: Ức Nguyễn Anh Võ
- **Reviewer**: Nguyễn Trần Trọng Nhân
- **Status**: Completed (Ready for Verification)

---

## Task Checklist & Execution Status

- [x] **T001 - Tuân thủ Shared UI Guidelines**: Áp dụng layout tối đa 1.200px cho trang danh sách và 720px cho trang form theo quy định của Trọng Nhân (`shared-ui-ux-guidelines.md`). Đồng bộ bảng màu European Minimalist, font hệ thống và kích thước touch target 44px trên mobile.
- [x] **T002 - Xây dựng Component Form đăng yêu cầu học (`TuitionRequestForm.tsx`)**:
  - Nhập Môn học, Khối lớp, Số buổi/tuần, Mức học phí mong muốn ($\ge$ 100.000 ₫/buổi).
  - Chọn Hình thức học (Tại nhà / Trực tuyến Online), Địa chỉ và Quận/Huyện.
  - Ghi chú yêu cầu học lực và mục tiêu điểm số cho gia sư.
- [x] **T003 - Xây dựng Component Lưới chọn lịch rảnh hàng tuần (`WeeklyAvailabilityGrid.tsx`)**:
  - Ma trận 7 ngày trong tuần $\times$ 3 ca (Sáng, Chiều, Tối).
  - Validate bắt buộc chọn **tối thiểu 2 khung giờ rảnh/tuần** trước khi cho phép gửi form.
  - Hỗ trợ các nút chọn nhanh (Chọn các buổi tối, Chọn cuối tuần, Xóa tất cả).
- [x] **T004 - Xây dựng Component Thanh tìm kiếm & Bộ lọc (`SearchFilterBar.tsx`)**:
  - Ô tìm kiếm từ khóa theo tên, trường, môn học.
  - Bộ lọc đa tiêu chí: Môn học, Quận/Khu vực TP.HCM, Khoảng học phí, Hình thức dạy.
  - Hiển thị số lượng kết quả và nút Đặt lại bộ lọc (Reset filters).
- [x] **T005 - Xây dựng Component Danh sách thẻ gia sư (`TutorCardGrid.tsx`)**:
  - Hiển thị đầy đủ: Avatar/Initials, Họ tên, Trường Đại học & Chuyên ngành, Huy hiệu Verified.
  - Điểm đánh giá sao, Học phí định dạng chuẩn `200.000 ₫/buổi`, các môn phụ trách và khu vực.
  - Tích hợp Modal xem hồ sơ chi tiết (`TutorDetailModal.tsx`) và Modal đăng ký học thử (`TrialBookingModal.tsx`).
- [x] **T006 - Xử lý đầy đủ các trạng thái giao diện**:
  - **Loading skeleton**: Hiển thị hiệu ứng tải trang khung xương mượt mà.
  - **Empty state**: Hiển thị khi không có gia sư nào khớp bộ lọc kèm nút "Xóa bộ lọc".
  - **Error alert**: Thông báo lỗi kết nối kèm nút "Thử lại".
  - **Success toast**: Thông báo phản hồi tức thì khi đăng yêu cầu hoặc đăng ký học thử thành công.
- [x] **T007 - Xây dựng Trang Bảng tin lớp học (`src/frontend/src/app/requests/page.tsx`)**:
  - Cho phép gia sư duyệt danh sách các lớp học cần tìm gia sư.
  - Hiển thị số lượng ứng viên trong hàng chờ và hỗ trợ nộp đơn ứng tuyển đề xuất ca học thử (`UC-15`, `UC-16`).
