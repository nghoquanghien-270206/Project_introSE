# Feature Specification: Tuition Request, Marketplace Search & Availability

- **Feature**: `003-tuition-requests` (Phân hệ 3 - Sàn yêu cầu tìm gia sư & Lịch rảnh)
- **Scope**: Multi-criteria Tutor Search, Tuition Requests, Weekly Availability Matrix, and Candidate Queue Management
- **Author**: Ức Nguyễn Anh Võ (Product & Proposal Lead)
- **Reviewer**: Nguyễn Trần Trọng Nhân
- **Status**: Ready for Review / Implemented in Frontend

---

## 1. Overview & Business Goals

TutorBridge kết nối người học (phụ huynh/học sinh) với các gia sư sinh viên và giáo viên uy tín. Module này đảm nhận 2 nhiệm vụ cốt lõi:
1. **Tìm kiếm & Lọc gia sư (Marketplace Search)**: Giúp phụ huynh nhanh chóng tìm được gia sư phù hợp theo môn học, khu vực (quận/huyện tại TP.HCM), khoảng học phí và đánh giá uy tín.
2. **Đăng yêu cầu học & Chọn lịch rảnh (Tuition Request & Availability)**: Cho phép người học đăng tin tuyển gia sư với mức học phí mong muốn ($\ge$ 100.000 ₫/buổi), số buổi/tuần và đặc biệt là chọn trước **ma trận lịch rảnh hàng tuần ($\ge$ 2 ca rảnh)** để gia sư tiện đề xuất lịch học thử.
3. **Quy trình bảo lưu ứng viên (Trial Reserve Protocol)**: Khi có nhiều gia sư nộp đơn ứng tuyển một lớp, hệ thống cho phép người học chọn 1 gia sư để bắt đầu học thử, đồng thời **bảo lưu các hồ sơ còn lại ở trạng thái Chờ (Pending / Reserve Pool)**. Nếu buổi học thử không đạt, người học có thể chọn ngay gia sư kế tiếp mà không phải đăng lại bài.

---

## 2. User Stories

### US-1: Người học tìm kiếm gia sư
- **Là** một phụ huynh hoặc học sinh,
- **Tôi muốn** tìm kiếm và lọc danh sách gia sư theo môn học, khu vực, mức học phí và xem huy hiệu xác minh thẻ sinh viên / bằng cấp,
- **Để** chọn được người dạy phù hợp nhất với điều kiện và mong muốn của gia đình.

### US-2: Người học đăng yêu cầu tìm gia sư mới
- **Là** một người học,
- **Tôi muốn** tạo bài đăng yêu cầu lớp học chi tiết (môn học, khối lớp, học phí, hình thức học, địa chỉ) kèm lưới chọn lịch rảnh hàng tuần (tối thiểu 2 ca),
- **Để** các gia sư có thể đọc tin và chủ động nộp hồ sơ ứng tuyển kèm ca học thử tương thích.

### US-3: Gia sư duyệt bảng tin lớp & Ứng tuyển nhận lớp
- **Là** một gia sư đã xác minh,
- **Tôi muốn** xem các bài đăng lớp học mới, lọc theo môn dạy và khu vực di chuyển thuận tiện, sau đó bấm ứng tuyển và chọn một ca dạy thử phù hợp với lịch rảnh của phụ huynh,
- **Để** kết nối với học viên và nhận lớp dạy mới một cách minh bạch.

---

## 3. Functional Requirements (FR)

- **FR-01 (Multi-criteria Search)**: Hệ thống cung cấp thanh tìm kiếm từ khóa linh hoạt kết hợp bộ lọc đa tiêu chí: Môn học, Khu vực (Quận/Huyện TP.HCM), Khoảng giá học phí, Hình thức dạy (Tại nhà / Online).
- **FR-02 (Tutor Profile Cards)**: Hiển thị đầy đủ thông tin tóm tắt trên từng thẻ gia sư: Họ tên, Avatar, Trường ĐH & Chuyên ngành, Huy hiệu Verified, Học phí/buổi chuẩn định dạng Việt Nam Đồng, Đánh giá sao & số lượt nhận xét.
- **FR-03 (Tuition Request Form)**: Form nhập thông tin yêu cầu học với đầy đủ các trường: Môn học, Khối lớp, Mức học phí mong muốn (ràng buộc $\ge$ 100.000 ₫/buổi), Số buổi/tuần, Hình thức học, Địa chỉ cụ thể và Ghi chú học lực.
- **FR-04 (Weekly Availability Matrix)**: Ma trận lưới 7 ngày trong tuần $\times$ 3 ca (Sáng: 08:00–11:30, Chiều: 14:00–17:30, Tối: 18:30–21:00). Người học phải chọn **tối thiểu 2 ca rảnh/tuần** trước khi gửi yêu cầu.
- **FR-05 (Trial Reserve Protocol)**: Hỗ trợ hàng chờ ứng viên cho lớp học: Khi người học chọn 1 ứng viên để học thử (`status = in_trial`), các đơn ứng tuyển còn lại được lưu giữ ở trạng thái `pending` trong Reserve Pool.
- **FR-06 (Interface States)**: Xử lý mượt mà đầy đủ các trạng thái giao diện: Đang tải (Loading skeleton), Không có kết quả (Empty state kèm nút Xóa bộ lọc), Báo lỗi kết nối (Error alert kèm nút Thử lại) và Thông báo thành công (Success alert/toast).

---

## 4. Acceptance Criteria (Tiêu chí nghiệm thu)

1. **AC-01**: Bấm tìm kiếm theo từ khóa hoặc chọn filter môn/quận/giá cập nhật danh sách gia sư tức thì.
2. **AC-02**: Nhập học phí dưới 100.000 ₫/buổi hoặc chọn dưới 2 ca rảnh sẽ bị chặn submit và hiện thông báo lỗi tiếng Việt dễ hiểu.
3. **AC-03**: Khi bấm nút "Xem hồ sơ", modal chi tiết mở lên hiển thị đầy đủ giới thiệu, bảng điểm, các môn dạy và nút "Đăng ký học thử".
4. **AC-04**: Giao diện tuân thủ layout max-width 1.200px (desktop) và form max-width 720px theo chuẩn UI/UX của Trọng Nhân.
