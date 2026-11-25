# Bàn giao database Tuition Request cho X1

**Người phụ trách:** Ức Nguyễn Anh Võ. **Ngày:** 25/11/2026.

Tài liệu đáp ứng bốn mục Hiển yêu cầu để chốt X1 trước 27/11. Nguồn là PR22, nhánh `feat/tuition-request-db-vo`, tại commit `c7bc629`: migration PA3 `20261118090000_create_tuition_requests.sql` cộng migration chuyển tiếp `20261124100000_align_tuition_request_spec.sql`. Phải đọc kết quả sau **cả hai file**, vì file PA3 riêng lẻ còn tên cột và quy tắc cũ.

Đã replay migration của PR22 trên PGlite 0.3.14 và đối chiếu `information_schema`, khóa/ràng buộc PostgreSQL ngày 25/11/2026. Đây là schema trên nhánh, chưa phải schema đã triển khai ở Supabase dev. PR22 tiếp tục **chưa merge**, chờ Hiển tổng hợp migration chung X1.

## 1. Danh sách bảng và cột cốt lõi

`NN` = `NOT NULL`; `NULL` = cho phép thiếu giá trị. `NN` không tự có nghĩa chuỗi phải khác rỗng. Tất cả bảng nghiệp vụ nằm trong schema `public`. Các giá trị trạng thái là `text` + `CHECK`, chưa tạo PostgreSQL enum type dùng chung.

### `tuition_requests` — Yêu cầu học của Learner

| Cột | Kiểu | Null / khóa / mặc định hoặc quy tắc |
| --- | --- | --- |
| `id` | `uuid` | NN, PK, mặc định `gen_random_uuid()` |
| `user_id` | `uuid` | NN, FK tới `profiles.id`; chủ yêu cầu |
| `publication_key` | `uuid` | NN, mặc định UUID; `UNIQUE(user_id, publication_key)` chống đăng trùng khi retry |
| `title` | `text` | NN, 5–200 ký tự |
| `subject` | `text` | NN, môn chính, 2–100 ký tự |
| `additional_subjects` | `text[]` | NN, mặc định `{}`; môn bổ sung |
| `grade` | `text` | NN, mã cấp/lớp ở mục 3; CHECK độ dài 2–50 |
| `budget` | `numeric(12,2)` | NN, `> 0`; không có mức sàn 100.000 VND |
| `price_unit` | `text` | NN, mặc định `hour`; `hour` hoặc `session` |
| `learning_mode` | `text` | NN, mặc định `in_person`; `in_person` hoặc `online` |
| `status` | `text` | NN, mặc định `available`; danh sách ở mục 3 |
| `schedule_type` | `text` | NN, mặc định `fixed`; `fixed` hoặc `flexible` |
| `sessions_per_week` | `smallint` | NN, mặc định 2, từ 1 đến 7 |
| `session_minutes` | `integer` | NULL; nếu có: 1–1440; lịch flexible bắt buộc có qua validation |
| `public_street` | `text` | NN, mặc định `''`; tên đường công khai, không chứa địa chỉ đầy đủ |
| `district` | `text` | NN, mặc định `''` |
| `public_area` | `text` | NN, mặc định `''` |
| `student_information` | `text` | NN, mặc định `''`, tối đa 1000 ký tự |
| `tutor_requirements` | `text` | NN, mặc định `''`, tối đa 1000 ký tự |
| `student_notes` | `text` | NN, mặc định `''`, tối đa 1000 ký tự |
| `closure_reason` | `text` | NN, mặc định `''`; RPC đóng tuyển yêu cầu lý do 1–1000 ký tự sau trim |
| `closed_at` | `timestamptz` | NULL; thời điểm đóng tuyển |
| `needs_spec_review` | `boolean` | NN, mặc định false cho yêu cầu mới; dữ liệu PA3 cũ bị đánh dấu true chờ rà soát |
| `created_at`, `updated_at` | `timestamptz` | Cả hai NN, mặc định `now()` |

Học trực tiếp phải có tên đường/quận công khai và `full_address` riêng trong cùng giao dịch. Trường công khai không được dùng để lưu số nhà/liên hệ riêng. Ước tính học phí dùng 4 tuần/tháng; lịch flexible tính theo số buổi dự định và thời lượng buổi, không cộng toàn bộ khung rảnh. Đây là học phí nguồn; số tiền/phí cuối cùng và snapshot tài chính thuộc Insurance.

### `availability_slots` — Lịch mong muốn của yêu cầu học

| Cột | Kiểu | Null / khóa / quy tắc |
| --- | --- | --- |
| `id` | `uuid` | NN, PK, mặc định UUID |
| `request_id` | `uuid` | NN, FK tới `tuition_requests.id` |
| `day_of_week` | `text` | NN; `monday`…`sunday` |
| `start_time`, `end_time` | `time without time zone` | Cả hai NN; `end_time > start_time`, chính xác tới phút |
| `created_at` | `timestamptz` | NN, mặc định `now()` |

Unique index `(request_id, day_of_week, start_time, end_time)`. Deferred validation ngăn các khoảng chồng nhau cùng ngày và yêu cầu ít nhất một khoảng hợp lệ. Lịch fixed: số khoảng bằng `sessions_per_week`; lịch flexible: tổng sức chứa các khung phải đủ số buổi với `session_minutes`. Không còn quy tắc bắt buộc hai ngày rảnh khác nhau.

Bảng này **không phải lịch rảnh của Tutor hoặc lịch học đã xác nhận**. Nhân tạo bảng lịch Tutor riêng; việc báo lịch thực tế thuộc Insurance. Không còn cột `tutor_id` hoặc `shift` trong bảng hoạt động này.

### `class_applications` — Đơn ứng tuyển và hàng đợi dự bị

| Cột | Kiểu | Null / khóa / quy tắc |
| --- | --- | --- |
| `id` | `uuid` | NN, PK, mặc định UUID |
| `request_id` | `uuid` | NN, FK tới `tuition_requests.id` |
| `tutor_id` | `uuid` | NN, FK tới `profiles.id` |
| `proposed_rate` | `numeric(12,2)` | NULL; nếu có phải `> 0`; tên cũ `proposed_hourly_rate` đã đổi |
| `proposed_rate_unit` | `text` | NN, mặc định `hour`; `hour` hoặc `session` |
| `note` | `text` | NN, mặc định `''`, tối đa 1000 ký tự |
| `status` | `text` | NN, mặc định `pending`; danh sách ở mục 3 |
| `applied_at`, `updated_at` | `timestamptz` | Cả hai NN, mặc định `now()` |
| `selected_at` | `timestamptz` | NULL trước khi được chọn; RPC chọn ghi giờ máy chủ |

`UNIQUE(request_id, tutor_id)`. Partial unique index trên `request_id` với `status IN ('selected','trial_scheduled','assigned')`: tối đa một ứng viên hoạt động trong cả ba trạng thái này cho cùng yêu cầu. `id`, `request_id`, `tutor_id`, `applied_at` không được đổi qua thao tác sửa đơn.

### `tuition_request_private_details` — Địa chỉ riêng

| Cột | Kiểu | Null / khóa / quy tắc |
| --- | --- | --- |
| `request_id` | `uuid` | NN, PK đồng thời FK tới `tuition_requests.id`; quan hệ tối đa một bản ghi/yêu cầu |
| `full_address` | `text` | NN, mặc định `''`, tối đa 1000 ký tự |
| `legacy_payload` | `jsonb` | NULL; bản lưu dữ liệu PA3 chưa phân loại, không đưa cho Tutor |

Hiện chỉ chủ yêu cầu hoặc trusted service đọc được. X1/X2 bổ sung quyền/RPC chỉ trả địa chỉ cho đúng Tutor của engagement sau `contact_released_at IS NOT NULL`; không mở quyền đọc toàn bộ hàng vì có `legacy_payload`.

### `tuition_request_events` — Outbox cho X5

| Cột | Kiểu | Null / khóa / quy tắc |
| --- | --- | --- |
| `id` | `uuid` | NN, PK, mặc định UUID; khóa nguồn để chống gửi trùng |
| `request_id` | `uuid` | NN, FK tới `tuition_requests.id` |
| `application_id` | `uuid` | NULL, FK tới `class_applications.id` |
| `event_type` | `text` | NN, các giá trị ở mục 3 |
| `payload` | `jsonb` | NN, mặc định `{}` |
| `created_at` | `timestamptz` | NN, mặc định `now()` |
| `delivered_at` | `timestamptz` | NULL cho tới khi gửi thật thành công |

Chỉ trusted service truy cập. `candidate_selected` chụp Tutor ID, thời điểm chọn, hạn mở thanh toán 24 giờ và cơ sở học phí/ước tính tháng. Payload hiện không phải snapshot đầy đủ lịch/chính sách phí cho Insurance. Bảng không tự gửi email và chưa có trạng thái/attempt log của nhà cung cấp email.

### Bảng lưu trữ khi nâng cấp PA3

`legacy_tutor_availability_slots` chỉ phục vụ bảo toàn dữ liệu lịch Tutor cũ. Các cột: `id uuid`, `request_id uuid`, `tutor_id uuid`, `day_of_week text`, `shift text`, `start_time time`, `end_time time`, `created_at timestamptz`.

Bảng được tạo bằng `CREATE TABLE AS SELECT`: các cột đều nullable, không kế thừa PK/FK/UNIQUE/default. Guest và user không có quyền; service có quyền đọc. Đây không phải bảng nghiệp vụ mới để Tutor/API ghi lịch. X1 chỉ cần xử lý archive nếu nâng cấp dữ liệu PA3 thật; không dùng nó thay bảng lịch Tutor của Nhân.

## 2. Khóa ngoại và các điểm nối liên mảng

### Đã có trong PR22

| Khóa ngoại | Bảng đích | Khi xóa cha |
| --- | --- | --- |
| `tuition_requests.user_id` | `public.profiles.id` của Auth | `CASCADE` |
| `class_applications.tutor_id` | `public.profiles.id` của Auth | `CASCADE` |
| `class_applications.request_id` | `public.tuition_requests.id` | `CASCADE` |
| `availability_slots.request_id` | `public.tuition_requests.id` | `CASCADE` |
| `tuition_request_private_details.request_id` | `public.tuition_requests.id` | `CASCADE` |
| `tuition_request_events.request_id` | `public.tuition_requests.id` | `NO ACTION` mặc định |
| `tuition_request_events.application_id` | `public.class_applications.id` | `NO ACTION` mặc định |

Auth hiện dùng tên thật **`public.profiles`**, không phải `account_profiles` trong ví dụ của tin nhắn. Không tạo thêm bảng tài khoản. PR22 kiểm tra `profiles.is_tutor` và `active_role`; hiện không có FK sang `tutor_profiles` hoặc `bookings`, không tạo bảng booking học thử. Các cascade đang có không có nghĩa được phép xóa lịch sử tài chính; client không có DELETE trên yêu cầu/đơn ứng tuyển.

### X1 sẽ bổ sung cho Insurance, chưa có trong migration PR22

| Tham chiếu dự kiến | Đích nguồn đã chốt với Võ |
| --- | --- |
| `class_engagements.tuition_request_id` | `tuition_requests.id`, `ON DELETE RESTRICT` |
| `class_engagements.selected_application_id` | `class_applications.id`, `ON DELETE RESTRICT` |
| `class_engagements.learner_id` | Lấy từ `tuition_requests.user_id`, tham chiếu `profiles.id` |
| `class_engagements.tutor_id` | Lấy từ `class_applications.tutor_id`, tham chiếu `profiles.id` |

Phải bảo đảm application thuộc đúng request và không cho client tự thay Learner/Tutor. `selected_at` lấy từ đơn được chọn; `official_start_date`, thanh toán và giải phóng liên hệ do Insurance sở hữu. Hai FK độc lập không tự bảo đảm application/request khớp nhau. X1 phải kiểm tra cả xóa gián tiếp qua tài khoản để giữ lịch sử.

Chi tiết quyền địa chỉ, giới hạn đóng tuyển và các bài kiểm tra X1/X2 nằm trong [Tuition–Insurance integration contract](TUITION_INSURANCE_INTEGRATION.md).

## 3. Giá trị enum/status để DB–BE–FE dùng thống nhất

| Trường | Giá trị lưu chính xác | Ý nghĩa / ranh giới |
| --- | --- | --- |
| `tuition_requests.status` | `available`, `in_trial`, `assigned`, `cancelled` | Đang tuyển; đang trong giai đoạn thử do workflow ngoài ghi nhận; đã phân lớp; đã đóng tuyển/hủy theo workflow |
| `class_applications.status` | `pending`, `selected`, `trial_scheduled`, `assigned`, `closed_unselected`, `withdrawn` | Đang chờ; được chọn nhưng chưa phân lớp; trạng thái thử đã ghi nhận; được phân lớp; đóng đơn không chọn; Tutor rút đơn pending |
| `learning_mode` | `in_person`, `online` | Trực tiếp / trực tuyến |
| `schedule_type` | `fixed`, `flexible` | Lịch buổi cố định / khung rảnh để phối hợp |
| `price_unit`, `proposed_rate_unit` | `hour`, `session` | Theo giờ / theo buổi |
| `grade` | `grade_1`…`grade_12`, `university`, `other` | Mã DB; FE hiển thị nhãn đã thống nhất |
| `day_of_week` | `monday`, `tuesday`, `wednesday`, `thursday`, `friday`, `saturday`, `sunday` | Ngày trong tuần |
| `profiles.active_role` (Auth sở hữu) | `learner`, `tutor` | Thao tác yêu cầu/chọn ứng viên cần Learner Mode; ứng tuyển/rút đơn cần Tutor Mode và `is_tutor = true` |
| `tuition_request_events.event_type` | `candidate_selected`, `class_assigned`, `request_closed`, `application_withdrawn`, `recruitment_reopened` | Mã nguồn sự kiện cho worker/X5 |

Quy tắc chuyển trạng thái hiện có:

- Đơn mới là `pending`; `pending → selected / withdrawn / closed_unselected`; `selected → trial_scheduled / assigned / closed_unselected`; `trial_scheduled → assigned / closed_unselected`. Không cho Tutor tự chuyển sang Selected/Assigned hay đổi lớp.
- Chọn ứng viên ghi `selected_at`, giữ request là `available`, giữ ứng viên dự bị `pending`. `trial_scheduled` là tên lưu lịch sử của trạng thái thử, không phải hành động booking trong app và không tự chứng minh đã thanh toán.
- Trusted workflow ghi thử thì request thành `in_trial`; ghi phân lớp thì request thành `assigned` và đóng các đơn còn pending. `reopen_tuition_recruitment` chỉ service gọi sau kiểm tra workflow, không dùng cho request Assigned/Cancelled.
- `close_tuition_request` chỉ đóng tuyển Available chưa có ứng viên Selected/Trial/Assigned; lưu lý do, thời điểm và giữ các hàng dữ liệu. Hủy lớp có giao dịch/hoàn phí dùng workflow Insurance.
- UI có thể dùng nhãn tiếng Việt, nhưng API/DB giữ đúng các mã trên. Không dùng chung một mã `cancelled` cho mọi loại đơn, không đổi `selected` thành `assigned` khi Learner vừa chọn gia sư.

## 4. Phát sinh PA4: Storage, X4 và X5

| Hạng mục | Xác nhận của mảng Võ |
| --- | --- |
| Storage bucket mới | Không yêu cầu bucket mới cho Tuition Request hiện tại. Địa chỉ riêng lưu trong bảng có phân quyền; không cần upload giấy tờ/ảnh trong luồng này. Bucket xác minh Tutor của Nhân và bằng chứng bảo hiểm của Hiền do hai mảng đó bàn giao. |
| Cột cho X4 | Hiện không yêu cầu cột/bảng riêng cho X4 trong schema của Võ; không thêm metadata AI chưa có hợp đồng dữ liệu. Nếu X4 cần đọc dữ liệu, chỉ cấp đúng dữ liệu/quyền đã thống nhất, không mở private address hoặc archive. |
| Dữ liệu nguồn cho X5 | Đã có `tuition_request_events` và `delivered_at`; X5 tái sử dụng ID sự kiện để chống gửi trùng, kiểm tra sự kiện chọn đã lỗi thời sau hủy/mở lại. |
| Bảng gửi email dùng chung | Nếu triển khai `email_notifications` theo đề xuất Insurance, Hiển tổng hợp ở X1/X5; Võ không tạo bảng log gửi riêng trùng chức năng. Log provider/attempt/retry và idempotency thuộc worker/bảng dùng chung, không được suy ra đã gửi từ việc SQL chỉ tạo outbox. |

## Xác nhận để Hiển tổng hợp

Hai migration Tuition Request trên nhánh PR22 là bản schema mới nhất của Võ tại mốc nguồn nêu trên; các commit bàn giao tiếp theo bổ sung tài liệu/kiểm tra, không thay hợp đồng cột. Không cần thêm cột cho Tutor trực tiếp vào bảng request/slot hoặc thêm cột Insurance vào đơn ứng tuyển ở bước này: Insurance nối qua request/application ID và tạo các bảng của mình ở X1. Nhu cầu X5 đã có outbox nguồn; lịch Tutor, chính sách phí, contact release và log email vẫn theo chủ mảng tương ứng.

Các kết quả kiểm thử và giới hạn môi trường xem [Tuition database verification](TUITION_DATABASE_VERIFICATION.md). Tài liệu này không xác nhận deployment hoặc hoàn tất tích hợp X1/X2/X4/X5.
