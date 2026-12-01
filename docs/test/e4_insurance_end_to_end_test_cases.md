# E4 — Test cases end-to-end cho Insurance

**Người phụ trách:** Nguyễn Thúy Hiền
**Trạng thái:** Kịch bản đã soạn; chưa ghi nhận kết quả chạy trên môi trường tích hợp.
**Phạm vi:** Kiểm thử luồng Insurance trên một lớp đã có từ Tuition: điều kiện thanh toán và báo lịch → ngày học đầu tiên/ngày dừng lớp → ước tính và gửi yêu cầu bảo hiểm → Admin xét duyệt và ghi nhận chi trả. Chọn gia sư, đăng yêu cầu học và quản lý ứng viên là dữ liệu đầu vào, thuộc E3/Tuition, không phải ca kiểm thử chính của E4. Không có wizard đặt lịch học thử trong ứng dụng.

## Căn cứ và điều kiện chạy

- [Đặc tả Insurance và báo lịch](../analysis-and-design/insurance-specifications.md), đặc biệt UC-17a, UC-18, UC-19, UC-21, UC-22.
- [C4 Insurance](../analysis-and-design/architecture/c4_insurance_component_map.md) và [Use-Case Model](../analysis-and-design/use_case_model.md).
- Chạy trên **một bản tích hợp** có lớp/engagement từ Tuition, dữ liệu Tutor, Insurance, migration tương ứng và tài khoản Learner, Tutor đã xác minh, Admin. Dùng dữ liệu thử riêng; không dùng giao dịch ngân hàng thật. Nếu chỉ chạy Playwright với API mock, ghi kết quả là **mock UI**, không ghi E2E tích hợp là Pass.
- Ghi lại commit/branch, URL môi trường, phiên bản migration, mã dữ liệu thử, thời điểm theo `Asia/Ho_Chi_Minh`, request/response đã che token và thông tin cá nhân, ảnh màn hình và kết quả truy vấn DB liên quan. Mỗi ca dùng `engagement_id` riêng để không ảnh hưởng ca khác.
- Tiền đề thanh toán là **đã đối soát thành công ở backend**: trả trước cần phí môi giới đã thanh toán; trả sau cần cọc hợp lệ. Chỉ nhìn thấy mã QR hoặc bấm nút ở frontend không được coi là đã thanh toán.

## Dữ liệu thử chung

| Ký hiệu | Dữ liệu cần chuẩn bị |
| --- | --- |
| L1 | Learner có yêu cầu học Toán lớp 9, 2 buổi/tuần, giá và thời lượng buổi học đã thống nhất. |
| T1 | Tutor đã xác minh, có lịch rảnh phù hợp, nộp đơn và được L1 chọn. |
| T2 | Tutor khác dùng để kiểm tra quyền truy cập lớp của T1. |
| A1 | Admin có quyền xem và quyết định hồ sơ bảo hiểm. |
| P1 | Lớp trả trước, lịch linh hoạt, đã đối soát phí môi giới và mở thông tin liên hệ. |
| P2 | Lớp trả sau, lịch linh hoạt, đã đối soát cọc 100.000 ₫ và mở thông tin liên hệ; phí môi giới **chưa** được coi là đã thu chỉ vì có cọc. |
| P3 | Lớp trả trước, lịch cố định đã được đăng; không phải nộp lại lịch. |

## Ma trận ca kiểm thử

| ID | Nhóm | Kết quả trọng tâm |
| --- | --- | --- |
| E4-01 | Thành công | Lớp đã có: Insurance chỉ mở quyền báo lịch sau đối soát P1. |
| E4-02 | Thành công | P1 linh hoạt: báo đủ 2 thứ khác nhau, lưu một báo cáo và Learner xem được. |
| E4-03 | Thành công | P2 linh hoạt: lưu thứ hằng tuần và ngày/giờ buổi đầu độc lập. |
| E4-04 | Thành công | P3 cố định: hiện lịch gốc và “Không áp dụng”, không tạo báo cáo lặp. |
| E4-05 | Thành công | Phí đã quyết toán và lớp dừng trong hạn: ước tính → một ticket → Admin quyết định. |
| E4-06 | Trùng lịch/dữ liệu | Chọn trùng thứ trong một báo cáo bị từ chối. |
| E4-07 | Trùng báo cáo | Gửi báo lịch lần hai không tạo bản ghi thứ hai. |
| E4-08 | Trùng lịch | Lịch báo cho cùng lớp có thứ bị trùng hoặc bị gửi lại: không tạo bản ghi lịch không hợp lệ. |
| E4-09 | Lỗi dữ liệu | Thiếu thứ, chọn thứ ngoài khung rảnh, hoặc sai thời lượng buổi đầu bị từ chối. |
| E4-10 | Lỗi quyền/trạng thái | Learner, Tutor khác, hoặc lớp chưa mở liên hệ không thể nộp lịch. |
| E4-11 | Lỗi bảo hiểm | Chỉ có cọc, chưa có phí môi giới đã thu: không tạo khoản hoàn phí. |
| E4-12 | Lỗi bảo hiểm | Ngoài hạn 30 ngày hoặc yêu cầu trùng: không tạo yêu cầu hoàn phí thứ hai. |
| E4-13 | Lỗi mạng | Phản hồi gửi yêu cầu không rõ kết quả: tra cứu bản ghi trước khi thử lại. |

## Các bước và tiêu chí Pass

### E4-01 — Lớp đã có, mở quyền báo lịch sau đối soát

**Tiền điều kiện:** Một lớp/`class_engagements` đã được tạo từ Tuition cho L1 và T1; chưa ghi nhận phí môi giới.
**Bước:** (1) T1 mở giao dịch/lớp. (2) Thử nộp báo lịch trước thanh toán. (3) Tạo phiên thanh toán thử và dùng cơ chế sandbox đối soát khoản phí hợp lệ. (4) Tải lại và mở báo lịch.
**Mong đợi:** Trước đối soát, thông tin liên hệ bị khóa và POST báo lịch bị từ chối; sau đối soát, trạng thái và quyền xem liên hệ cập nhật từ backend; màn báo lịch nhận đúng `engagement_id`, phương án phí, số buổi/tuần và hạn báo lịch. Không tính việc nhìn thấy QR là đã thanh toán.

### E4-02 — Trả trước, lịch linh hoạt

**Tiền điều kiện:** P1; yêu cầu 2 buổi/tuần và khung rảnh cho phép thứ Ba, thứ Năm.
**Bước:** (1) T1 mở **Thông báo lịch học**. (2) Chọn thứ Ba và thứ Năm. (3) Kiểm tra bản xem trước, sửa một lựa chọn rồi chọn lại nếu cần. (4) Gửi. (5) Tải lại trang bằng T1 và xem lớp bằng L1.
**Mong đợi:** Màn hình không yêu cầu ngày/giờ “học thử”; một `schedule_reports` loại `weekly_schedule` lưu đúng hai thứ và `reported_by=T1`; lịch hiển thị lại không mất dữ liệu; Learner thấy thông báo/lịch của đúng lớp. Hạn báo lịch được tính từ `fee_paid_at`, không từ thời điểm chọn gia sư.

### E4-03 — Trả sau, lịch linh hoạt và buổi đầu

**Tiền điều kiện:** P2; thời lượng đã thống nhất là 120 phút; khung rảnh có thứ Ba và thứ Năm.
**Bước:** (1) Chọn thứ Ba, thứ Năm làm lịch hằng tuần. (2) Nhập buổi đầu vào Chủ nhật 19:00–21:00 trong điều kiện hợp lệ. (3) Gửi và tải lại.
**Mong đợi:** Một báo cáo loại `weekly_and_first_trial` lưu thứ hằng tuần và hai mốc thời gian của buổi đầu; Chủ nhật không bị ép trùng thứ hằng tuần; thời lượng 120 phút được giữ. Hạn báo lịch dựa vào `deposit_paid_at`. Cọc không tự biến thành phí môi giới đã thu; nếu tiếp tục sau buổi đầu, cửa sổ quyết định 24 giờ dựa trên thời điểm kết thúc buổi đầu đã ghi nhận.

### E4-04 — Trả trước, lịch cố định

**Tiền điều kiện:** P3, lịch đã đăng và thanh toán hợp lệ.
**Bước:** Mở trang báo lịch bằng T1; thử gửi POST báo lịch trực tiếp.
**Mong đợi:** Hiển thị lịch gốc ở chế độ chỉ đọc và hạn “Không áp dụng”; không yêu cầu báo lại; POST bị từ chối; không sinh `schedule_reports` thừa.

### E4-05 — Bảo hiểm trong hạn, xét duyệt

**Tiền điều kiện:** Một engagement có phí môi giới **đã đối soát**, ngày bắt đầu chính thức đã xác định, dừng lớp và gửi yêu cầu trong hạn. Tạo dữ liệu ví dụ: học phí 250.000 ₫/buổi, 2 buổi/tuần, phí đã thu 700.000 ₫ với tỷ lệ 35%, thực dạy 2 buổi.
**Bước:** (1) T1 mở **Bảo hiểm lớp học** từ giao dịch. (2) Nhập ngày dừng và số buổi đã dạy. (3) Xem ước tính. (4) Gửi yêu cầu. (5) A1 xem hồ sơ, kiểm tra chứng cứ và ghi quyết định; chỉ xác nhận chuyển tiền sau khi có bằng chứng chuyển khoản thử tương ứng.
**Mong đợi:** Ước tính là 525.000 ₫ theo dữ liệu ví dụ và có nhãn **chưa được duyệt**; chỉ một ticket/claim gắn đúng engagement; Admin thấy phí gốc, lịch, số buổi và nguồn dữ liệu; quyết định được lưu riêng với xác nhận chi tiền. Gửi claim hoặc duyệt claim không tự chuyển tiền. Cọc nếu có được theo dõi riêng.

### E4-06 — Chọn trùng thứ

**Tiền điều kiện:** P1 hoặc P2, cần 2 buổi/tuần.
**Bước:** Chọn thứ Ba cho cả hai buổi; thử ở UI và gửi trực tiếp API với `weekly_weekdays` chứa giá trị trùng.
**Mong đợi:** UI báo lỗi; API từ chối dữ liệu không hợp lệ; không có báo cáo mới. Đây là ca **trùng thứ trong cùng báo cáo**, khác với giao thoa lịch giữa hai lớp ở E4-08.

### E4-07 — Gửi báo lịch lần hai

**Tiền điều kiện:** E4-02 hoặc E4-03 đã lưu thành công.
**Bước:** Tải lại trang rồi gửi cùng báo cáo hoặc POST trực tiếp lần nữa.
**Mong đợi:** Hệ thống báo lịch đã ghi nhận, không tạo bản ghi thứ hai và không gửi thông báo trùng. Việc chỉnh lịch đã lưu phải theo quy trình hỗ trợ được đặc tả, không âm thầm ghi đè.

### E4-08 — Giữ tính nhất quán khi lịch bị trùng

**Tiền điều kiện:** P1 hoặc P2, đã có lịch hợp lệ cho cùng engagement.
**Bước:** Tải lại trang, đối chiếu lịch hiển thị với bản đã lưu; thử gửi thêm một lịch có hai buổi chọn cùng thứ hoặc gửi lại báo cáo cũ.
**Mong đợi:** Lịch đã lưu vẫn đúng; dữ liệu trùng thứ bị từ chối như E4-06, nộp lặp bị từ chối như E4-07; không có bản ghi hoặc thông báo trùng. Ca này kiểm tính nhất quán của luồng Insurance, không kiểm thuật toán tránh trùng giờ giữa nhiều lớp của Tutor.

### E4-09 — Dữ liệu lịch không hợp lệ

**Tiền điều kiện:** P1 và P2.
**Bước:** Lần lượt gửi lịch linh hoạt thiếu một thứ, thứ ngoài khung rảnh Learner, buổi đầu thiếu thời gian, giờ kết thúc trước giờ bắt đầu, và buổi đầu 90 phút khi thời lượng đã thỏa thuận là 120 phút.
**Mong đợi:** Mỗi yêu cầu bị từ chối ở UI và backend với thông báo tương ứng; dữ liệu hợp lệ đã nhập còn để sửa; không có báo cáo mới và không thay đổi hạn hoặc trạng thái thanh toán.

### E4-10 — Sai quyền hoặc chưa đủ điều kiện

**Tiền điều kiện:** Lớp chưa đối soát, thêm tài khoản Learner và Tutor khác.
**Bước:** Gửi lịch bằng từng tài khoản/trạng thái, rồi thử lớp đã hủy.
**Mong đợi:** Backend từ chối tất cả yêu cầu trái quyền/trạng thái; không lộ chi tiết lớp cho người không có quyền; không tạo báo cáo hoặc email thành công giả.

### E4-11 — Chưa có phí môi giới đã thu

**Tiền điều kiện:** P2 mới có cọc hợp lệ, chưa thanh toán phí môi giới.
**Bước:** Mở Insurance, thử lấy ước tính và gửi claim.
**Mong đợi:** Giải thích chưa có khoản phí môi giới để hoàn; không lấy 100.000 ₫ cọc làm cơ sở tính bảo hiểm; không tạo payout hoàn phí. Tranh chấp cọc nếu có đi theo luồng hỗ trợ/cọc riêng.

### E4-12 — Hết hạn hoặc trùng claim

**Tiền điều kiện:** (A) Lớp dừng hoặc yêu cầu nộp sau ngày cuối bảo hiểm; (B) lớp khác đã có claim đang mở hoặc đã xử lý.
**Bước:** T1 thử gửi claim cho A và gửi lại claim cho B.
**Mong đợi:** A không được duyệt tự động dưới bảo hiểm và có đường sang hỗ trợ chung; B mở hồ sơ cũ hoặc báo đã tồn tại, không tạo claim/ticket hay khoản chi trùng. Hạn tính theo ngày Việt Nam: ngày bắt đầu chính thức + 30 ngày lịch, kết thúc 23:59:59 ngày cuối.

### E4-13 — Mất phản hồi sau khi gửi

**Tiền điều kiện:** Có một báo lịch hoặc claim hợp lệ; có thể mô phỏng mất kết nối sau khi server đã nhận yêu cầu.
**Bước:** Gửi yêu cầu, làm mất phản hồi tới trình duyệt, tải lại và tra cứu bằng ID lớp/operation ID trước khi gửi lại.
**Mong đợi:** UI không tuyên bố chắc chắn thất bại hoặc thành công khi chưa biết; tra cứu hiện bản ghi đã tạo nếu server đã xử lý; thao tác lại không tạo báo cáo, claim hoặc payout trùng.

## Phiếu ghi kết quả cho từng ca

Sao chép mẫu này khi chạy thực tế; không điền Pass trước khi có bằng chứng.

| Trường | Giá trị |
| --- | --- |
| Test case ID / ngày giờ (UTC+7) |  |
| Người chạy / reviewer |  |
| Branch + commit frontend/backend / migration |  |
| URL môi trường và loại dữ liệu (tích hợp hoặc mock) |  |
| Tài khoản thử và ID yêu cầu/đơn/lớp (đã ẩn PII) |  |
| Các bước thực chạy và dữ liệu nhập |  |
| Kết quả thực tế / HTTP status / bản ghi DB liên quan |  |
| Ảnh, log, video hoặc link CI |  |
| Pass / Fail / Blocked, mã bug nếu Fail |  |

**Tiêu chí đóng E4:** E4-01 đến E4-13 có kết quả cùng bằng chứng trên bản tích hợp. Mọi Fail còn mở phải có bug và người phụ trách; không dùng kết quả mock để thay bằng chứng tích hợp. Các test tạo yêu cầu học/chọn ứng viên của Tuition thuộc E3.
