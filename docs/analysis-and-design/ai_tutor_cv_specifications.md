# PA4 — UC-25 / AI-02: Tạo bản giới thiệu gia sư bằng AI

**Nguồn:** [Use-Case Model](use_case_model.md), UC-25 `Generate AI Profile Bio / CV`; [Vision §5.1.9](../requirements/vision_document.md) và [constitution §VI](../../src/.specify/memory/constitution.md). Ở PA3, UC-25 đã có trong sơ đồ và danh mục use case nhưng chưa có đặc tả chi tiết. Tài liệu này bổ sung cho PA4.

**Người phụ trách tài liệu:** Nguyễn Thúy Hiền (theo Use-Case Model PA3). **Đầu mối triển khai hồ sơ gia sư:** Nguyễn Nhân; hai người cần thống nhất API và vị trí tích hợp trước khi làm code.

## Mục tiêu và phạm vi

Gia sư nhập ghi chú thô về chuyên môn, môn dạy và cách dạy. AI hỗ trợ viết **bản nháp giới thiệu/CV dạng văn bản** để gia sư xem và chỉnh sửa trước khi lưu qua luồng hồ sơ UC-07 hoặc UC-10. Bản nháp AI không phải chứng nhận năng lực, không thay thế giấy tờ xác minh và không tự trở thành hồ sơ công khai. UC-25 không tạo PDF, không duyệt hồ sơ và không tự cập nhật database.

| Thành phần | Quy định |
| --- | --- |
| Tác nhân chính | Registered User đang đăng ký làm gia sư (Tutor Applicant) hoặc Tutor đã xác minh. Guest không dùng được. |
| Tác nhân phụ | Google Gemini API, **chỉ** được FastAPI backend gọi; Auth xác thực người dùng. |
| Tiền điều kiện | Phiên đăng nhập hợp lệ; người dùng đang ở hồ sơ/đơn đăng ký của chính mình; có ít nhất thông tin nguồn đủ để tạo đoạn giới thiệu. Không bắt buộc đã được Admin duyệt. |
| Kích hoạt | Người dùng chọn **Hỗ trợ viết giới thiệu bằng AI** trong bước viết giới thiệu của UC-07 hoặc phần giới thiệu của UC-10. |
| Kết quả thành công | Bản nháp được hiển thị để người dùng sửa. Chỉ khi người dùng chọn **Dùng bản này** thì văn bản mới được đưa vào trường giới thiệu hiện tại; vẫn phải dùng thao tác gửi/lưu của UC-07 hoặc UC-10 để ghi hồ sơ. |
| Kết quả không thành công | Giữ nguyên ghi chú và nội dung giới thiệu trước đó; không ghi dữ liệu, không làm mất bản nháp đang sửa. |

## Luồng chính

1. UC-07/UC-10 mở bảng hỗ trợ AI cho đúng hồ sơ của người dùng; điền trước các trường đã có nhưng cho phép chỉnh ghi chú nguồn trước khi gọi AI. Không gửi CCCD, ảnh giấy tờ, số điện thoại, email, địa chỉ hoặc thông tin người học sang Gemini.
2. Người dùng xem và nhập ghi chú: ngành/trường (nếu đã khai), môn/lớp nhận dạy, kinh nghiệm hoặc thành tích **do người dùng tự khai**, phương pháp giảng dạy và điểm mạnh. Chỉ gửi các trường cần cho đoạn giới thiệu. Thành tích chưa khai không được tự tạo.
3. Người dùng chọn **Tạo bản nháp**. Frontend kiểm tra dữ liệu tối thiểu, giới hạn độ dài, hiển thị trạng thái đang xử lý và gọi FastAPI bằng phiên người dùng. Backend xác thực quyền sở hữu/ngữ cảnh, lọc dữ liệu đầu vào, gọi Gemini bằng khóa bí mật phía server và kiểm tra đầu ra.
4. Hệ thống hiển thị nhãn **Bản nháp do AI hỗ trợ · Hãy kiểm tra thông tin**, cho phép so sánh ghi chú nguồn với đoạn được tạo, sửa văn bản và tạo lại nếu cần. Tạo lại không làm mất bản đang chỉnh nếu chưa xác nhận thay thế.
5. Người dùng chọn **Dùng bản này**. Chỉ trường giới thiệu trong form UC-07/UC-10 được cập nhật cục bộ; hệ thống không tự gửi đơn xác minh hoặc công bố hồ sơ. Người dùng tiếp tục quy trình lưu/gửi và xem lại toàn bộ thông tin của UC-07/UC-10.

## Luồng thay thế và lỗi

| Mã | Tình huống | Xử lý mong đợi |
| --- | --- | --- |
| A1 | Guest hoặc phiên hết hạn | Không gửi dữ liệu cho AI; dùng luồng đăng nhập chung, giữ ghi chú an toàn trong phiên theo chính sách UC-07/UC-10. |
| A2 | Thiếu thông tin/ghi chú chỉ có khoảng trắng | Báo trường cần bổ sung; không gọi Gemini. |
| A3 | AI timeout, hết quota hoặc dịch vụ lỗi | Báo chưa tạo được bản nháp, giữ nguyên form và cho thử lại; người dùng vẫn có thể tự viết giới thiệu. |
| A4 | AI trả nội dung rỗng, quá dài, sai định dạng hoặc chứa chỉ dẫn không liên quan | Backend từ chối đầu ra; không đưa vào hồ sơ, cho thử lại hoặc tự viết. |
| A5 | Bản nháp thêm bằng cấp, điểm số, kinh nghiệm hoặc lời cam kết không có trong dữ liệu nguồn | Không tự công bố; đánh dấu để người dùng rà soát/sửa. Backend giới hạn yêu cầu sinh nội dung theo dữ kiện nguồn, nhưng người dùng vẫn phải xác nhận. |
| A6 | Người dùng chỉnh ghi chú sau khi đã tạo bản nháp | Bản nháp cũ được giữ để tham khảo nhưng gắn nhãn có thể đã lỗi thời; chỉ tạo lại theo thao tác rõ ràng. |
| A7 | Người dùng hủy/đóng bảng hỗ trợ | Không thay đổi trường giới thiệu gốc; nếu bản nháp đã chỉnh nhưng chưa áp dụng, hỏi xác nhận trước khi bỏ. |
| A8 | Gọi tạo nhiều lần hoặc nhận kết quả không đúng thứ tự | Chỉ kết quả của lần gọi mới nhất được hiển thị; kết quả đến muộn không ghi đè văn bản đang chỉnh. |

## Dữ liệu, API và ranh giới tích hợp đề xuất

| Hạng mục | Đề xuất |
| --- | --- |
| API | `POST /api/ai/tutor-bio/draft`, yêu cầu access token; trả về `draft_text` và trạng thái, không lưu hồ sơ. Tên route là đề xuất cho Nhân/Hiển review. |
| Input | Ghi chú tự khai, môn/lớp dạy, ngành/trường, kinh nghiệm, phương pháp; các trường tùy chọn có thể trống. Giới hạn độ dài trên frontend **và** backend. |
| Output | Văn bản thuần, không HTML thực thi; có giới hạn độ dài và kiểm tra rỗng. Frontend hiển thị như text, không render Markdown/HTML không tin cậy. |
| Ghi dữ liệu | UC-25 không tự ghi. UC-07/UC-10 tiếp nhận văn bản chỉ sau khi người dùng chọn **Dùng bản này**, rồi áp dụng quy tắc lưu, quyền và xét duyệt sẵn có. |
| Quyền | Chỉ chủ hồ sơ đang đăng nhập được dùng. Không dùng `service_role` cho user API; khóa Gemini chỉ ở backend. Không cho AI sửa trạng thái xác minh hoặc trường bằng chứng. |
| Bằng chứng kiểm thử | Kiểm tra applicant chưa duyệt dùng được; guest bị chặn; thiếu dữ liệu, timeout, quota, đầu ra sai, sinh chi tiết không có nguồn, thao tác hủy và không tự lưu/công bố. |

## Tiêu chí chấp nhận

1. Applicant trước duyệt và Tutor đã xác minh đều có thể tạo bản nháp cho hồ sơ của mình; Guest không thể gọi API thành công.
2. AI chỉ nhận dữ liệu cần thiết để viết giới thiệu; không nhận ảnh bằng cấp/CCCD hay thông tin liên hệ riêng tư.
3. Kết quả chỉ là bản nháp có thể sửa; không cập nhật hồ sơ hoặc trạng thái xác minh trước thao tác rõ ràng của người dùng trong UC-07/UC-10.
4. Lỗi AI không làm mất nội dung người dùng đã nhập và không cản việc tự viết giới thiệu.
5. Nội dung hiển thị an toàn dưới dạng text; người dùng được cảnh báo kiểm tra mọi thành tích/khẳng định do AI soạn.

## Prototype

Mở [prototype-ai-tutor-cv.html](prototype-ai-tutor-cv.html) trực tiếp trong trình duyệt. Giao diện dùng [quy ước UI/UX chung](shared-ui-ux-guidelines.md), stylesheet `shared-ui/shared.css` và biểu tượng cây cầu của header chung. Đây là **mô phỏng cục bộ** có dữ liệu mẫu và các trạng thái lỗi để review UX; không gọi Gemini, không xác thực thật và không lưu hồ sơ. Khi triển khai, nút **Dùng bản này** phải bàn giao văn bản cho form UC-07/UC-10 thay vì ghi trực tiếp.

### Ảnh chụp các trạng thái

| Trạng thái | Ảnh chụp |
| --- | --- |
| Ban đầu, chưa tạo bản nháp | [Desktop](../images/ai-tutor-cv/initial-desktop.png) · [Màn hình hẹp](../images/ai-tutor-cv/initial-mobile.png) |
| Tạo bản nháp thành công, chờ người dùng đọc và sửa | [Desktop](../images/ai-tutor-cv/draft-desktop.png) · [Màn hình hẹp](../images/ai-tutor-cv/draft-mobile.png) |
| Thiếu ghi chú nguồn | [Desktop](../images/ai-tutor-cv/missing-desktop.png) |
| Dịch vụ AI chậm hoặc lỗi | [Desktop](../images/ai-tutor-cv/timeout-desktop.png) |
| Bản nháp có thành tích không có trong dữ liệu nguồn | [Desktop](../images/ai-tutor-cv/unsupported-desktop.png) |
| Người dùng chọn **Dùng bản này** | [Desktop](../images/ai-tutor-cv/applied-desktop.png) |

Các ảnh là trạng thái được mô phỏng để xem giao diện; chúng không chứng minh API, xác thực hay việc lưu hồ sơ đã hoạt động.
