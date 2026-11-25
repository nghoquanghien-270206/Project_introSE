# PA4 — Đề xuất dữ liệu cho Managing & Insurance

**Người đề xuất:** Nguyễn Thúy Hiền
**Gửi:** Nguyễn Hồ Quang Hiển (X1 — schema dùng chung)
**Trạng thái:** Đề xuất để thống nhất; chưa phải migration SQL hoặc schema đã triển khai.

## Phạm vi và nguồn đối chiếu

- Luồng thuộc mảng này: báo lịch học/giờ học thử (UC-17a), phí môi giới và tiền cọc (UC-18), yêu cầu hoàn phí bảo hiểm 30 ngày (UC-19), phiếu hỗ trợ/tranh chấp (UC-21), quyết định và chi hoàn của Admin (UC-22).
- Căn cứ nghiệp vụ: `docs/requirements/vision_document.md` §5.1.3–5.1.7 và `docs/analysis-and-design/insurance-specifications.md`.
- `auth.users` và `public.profiles` đã có trong migration Authentication; mọi ID người dùng ở các bảng mới phải tham chiếu `public.profiles(id)`, không tạo bảng tài khoản thứ hai.
- **Không tạo bảng “trial booking” hay luồng đặt lịch học thử trong app.** Người học và gia sư tự phối hợp sau khi thanh toán hợp lệ giải phóng liên hệ. Hệ thống chỉ lưu lịch/giờ học thử được báo cáo, trạng thái thanh toán, xác nhận tiếp tục và kết quả phân lớp.
- `src/specs/005-database-foundation/spec.md` hiện vẫn mô tả trial-booking wizard và một số trạng thái cũ; cần chỉnh lại trước khi biến spec đó thành migration.

## Quan hệ cần X1 thống nhất trước

| Đối tượng nguồn | Dữ liệu cần nhận | Người xác nhận |
| --- | --- | --- |
| Yêu cầu học của Learner | ID yêu cầu, Learner ID, học phí và đơn vị tính, số buổi/tuần, thời lượng buổi học, lịch cố định hoặc khung rảnh linh hoạt | Võ |
| Đơn ứng tuyển và lựa chọn gia sư | ID đơn, Tutor ID, yêu cầu học liên quan, `selected_at`, trạng thái `pending` / `selected` / `trial_scheduled` / `assigned` / `closed_unselected` / `withdrawn` và cơ chế ứng viên dự bị. `cancelled` thuộc `tuition_requests`, không thuộc đơn ứng tuyển (theo review PR #22 của Võ). | Võ |
| Hồ sơ và lịch của Tutor | Tutor ID, trạng thái xác minh, lịch đã công bố; dùng để kiểm tra quyền và xung đột lịch | Nguyễn Nhân |
| Tài khoản dùng chung | `public.profiles(id)` của Learner, Tutor, Admin | Quang Hiển |

**Khóa liên kết đề xuất:** một bản ghi thỏa thuận nhận lớp (`class_engagements`, tên tạm) tham chiếu **duy nhất** đơn ứng tuyển được chọn và yêu cầu học; `learner_id`/`tutor_id` lấy từ bản ghi nguồn, không cho client tự nhập khác với dữ liệu nguồn. Hiển và Võ thống nhất tên bảng/ID chính thức trước khi viết migration.

## Bảng và cột đề xuất

Các tên bảng dưới đây là **tên làm việc**. `id` dùng UUID; `created_at`/`updated_at` dùng `timestamptz` theo quy ước chung; tiền dùng đơn vị **VND nguyên (`bigint`)**. Số tiền cuối cùng phải thu hoặc hoàn được làm tròn đến 1.000 VND: phần dư từ 500 VND trở lên làm tròn lên, dưới 500 VND làm tròn xuống. Thời điểm dùng `timestamptz`, ngày bắt đầu chính thức dùng `date`; hiển thị và xét ngày bảo hiểm theo `Asia/Ho_Chi_Minh`.

| Bảng | Cột nghiệp vụ tối thiểu | Quan hệ / ràng buộc chính |
| --- | --- | --- |
| `class_engagements` | `tuition_request_id`, `selected_application_id`, `learner_id`, `tutor_id`, `selected_at`, `payment_plan`, `commission_rate`, `tuition_amount_vnd`, `tuition_unit`, `sessions_per_week`, `session_duration_minutes`, `monthly_tuition_vnd`, `fee_due_vnd`, `status`, `contact_released_at`, `assigned_at`, `official_start_date` | Khóa ngoại tới yêu cầu/đơn ứng tuyển và `profiles`; một đơn được chọn không sinh hai engagement còn hiệu lực. Chụp **snapshot** học phí, đơn vị, số buổi, thời lượng và chính sách phí tại lúc cam kết để lịch sử không đổi khi bài đăng sửa. Selection ≠ assignment. |
| `schedule_reports` | `engagement_id`, `reported_by`, `report_kind`, `weekly_weekdays`, `first_trial_start_at`, `first_trial_end_at`, `reported_at`, `due_at`, `status` | Chỉ Tutor đã được chọn được báo lịch. Lịch cố định dùng lịch nguồn, không buộc báo lại. Postpaid phải báo thời gian học thử đầu tiên; đây là **bản báo cáo**, không phải booking do hệ thống tạo hoặc Learner xác nhận. Lưu phiên bản/lịch sử khi điều chỉnh. |
| `payment_obligations` | `engagement_id`, `kind` (`prepaid_fee`, `postpaid_deposit`, `postpaid_fee`), `amount_due_vnd`, `plan_snapshot`, `open_due_at`, `status` | Tiền cọc 100.000 VND là nghĩa vụ **riêng**, không trừ khỏi phí 35%. Một nghĩa vụ có thể có nhiều lần mở QR nhưng chỉ một lần thanh toán hợp lệ được ghi nhận. |
| `payment_sessions` | `obligation_id`, `qr_created_at`, `payment_due_at`, `reference`, `amount_vnd`, `status` | `payment_due_at = qr_created_at + 15 phút`; reference duy nhất. Mở/xem lại cùng session không gia hạn. |
| `payment_ledger` | `obligation_id`, `session_id`, `provider_transaction_id`, `bank_completed_at`, `reconciled_at`, `amount_received_vnd`, `status`, `exception_reason` | Bản ghi giao dịch bất biến; `provider_transaction_id`/khóa idempotency duy nhất. Phân biệt **thời điểm ngân hàng hoàn tất** với thời điểm app đối soát. Chuyển thiếu, thừa, sai reference, trễ phải qua trạng thái xử lý ngoại lệ; không tự động Assigned. |
| `deposit_refunds` | `engagement_id`, `deposit_ledger_id`, `approved_amount_vnd`, `return_due_at`, `payout_destination_ref`, `status`, `transfer_reference`, `proof_storage_path`, `processed_by`, `completed_at` | Hoàn cọc thường sau khi xác minh phí postpaid đầy đủ, đúng hạn; hạn hoàn ≤ 24 giờ từ lúc xác minh. Không hoàn hai lần cùng khoản cọc. Tài khoản nhận là tài khoản payout đã xác minh của Tutor; chứng từ ở private bucket. |
| `insurance_claims` | `engagement_id`, `ticket_id`, `claimant_id`, `reason`, `official_start_date`, `coverage_end_at`, `sessions_taught`, `tuition_per_session_vnd`, `fee_paid_vnd`, `commission_rate`, `calculated_refund_vnd`, `status` | `ticket_id` tham chiếu `support_tickets.id` để hồ sơ yêu cầu bảo hiểm đi cùng ticket tranh chấp và bằng chứng. Chỉ áp dụng nếu đã có phí môi giới thực nhận và lớp ngừng trong thời hạn bảo hiểm. Lưu snapshot đầu vào phép tính; kết quả không âm/không vượt phí đã trả. Hạn bảo hiểm: **23:59 ngày lịch thứ 30 sau ngày bắt đầu chính thức, giờ Việt Nam**. |
| `support_tickets` / `ticket_evidence` | Ticket: `engagement_id`, `opened_by`, `category`, `description`, `status`; evidence: `ticket_id`, `storage_path`, `uploaded_by`, `created_at` | Learner/Tutor liên quan được tạo ticket; ảnh bằng chứng ở bucket private, không lưu URL công khai. Không cho xem dữ liệu của lớp khác. |
| `arbitration_decisions` / `payouts` | Decision: `ticket_id`, `decided_by`, `outcome`, `reason`, `decided_at`; payout: `decision_id`, `kind`, `amount_vnd`, `status`, `transfer_reference`, `proof_storage_path`, `processed_by`, `completed_at` | Chỉ Admin có quyền quyết định/duyệt chi. Quyết định, lệnh chi và xác nhận chuyển tiền là các mốc khác nhau. Chống chi trùng bằng `transfer_reference`/khóa nghiệp vụ; chứng từ ở private bucket, giữ audit lịch sử. |
| `email_notifications` | `source_event_id`, `source_event_type`, `recipient_id`, `recipient_email`, `template_key`, `status`, `attempt_count`, `last_attempt_at`, `sent_at`, `provider_message_id`, `last_error` | Log gửi email dùng chung cho X5. Duy nhất theo `(source_event_type, source_event_id, recipient_id, template_key)` để một sự kiện không tạo nhiều công việc gửi cùng loại cho cùng người nhận. Lưu `pending`/`sent`/`failed` và lỗi để thử lại, đối soát; không ghi `sent` trước khi dịch vụ email xác nhận. Hiển đối chiếu bảng outbox `tuition_request_events` của Võ để tái sử dụng ID sự kiện và tránh hai nguồn phát sự kiện trùng nhau. |

## Giá trị phân loại và trạng thái đề xuất cho X1

Các giá trị dưới đây là **giá trị lưu DB** (`text` có `CHECK` hoặc PostgreSQL enum, do X1 chọn một cách nhất quán). Không dùng nhãn giao diện tiếng Việt làm giá trị DB. Trạng thái chỉ chuyển khi có sự kiện và bằng chứng tương ứng.

| Bảng.cột | Giá trị hợp lệ |
| --- | --- |
| `class_engagements.payment_plan` | `prepaid`, `postpaid` |
| `class_engagements.status` | `selected`, `awaiting_payment`, `trial_pending`, `awaiting_postpaid_fee`, `assigned`, `cancelled`, `disputed` |
| `schedule_reports.report_kind` | `weekly_schedule`, `first_trial`, `weekly_and_first_trial` |
| `schedule_reports.status` | `submitted`, `superseded` |
| `payment_obligations.kind` | `prepaid_fee`, `postpaid_deposit`, `postpaid_fee` |
| `payment_obligations.status` | `pending`, `open`, `paid`, `expired`, `exception`, `cancelled` |
| `payment_sessions.status` | `open`, `expired`, `paid`, `uncertain` |
| `payment_ledger.status` | `received`, `matched`, `exception`, `reversed` |
| `payment_ledger.exception_reason` | `underpaid`, `overpaid`, `wrong_reference`, `late`, `duplicate`, `unknown` — `NULL` nếu không có ngoại lệ |
| `deposit_refunds.status` | `pending_review`, `approved`, `rejected`, `processing`, `completed`, `failed` |
| `insurance_claims.status` | `submitted`, `under_review`, `approved`, `rejected`, `closed` |
| `support_tickets.category` | `insurance`, `deposit`, `trial_dispute`, `payment`, `general` |
| `support_tickets.status` | `open`, `under_review`, `awaiting_evidence`, `resolved`, `closed` |
| `arbitration_decisions.outcome` | `approve_insurance_refund`, `approve_deposit_refund`, `reject`, `no_payout` |
| `payouts.kind` | `insurance_refund`, `deposit_refund` |
| `payouts.status` | `approved`, `processing`, `completed`, `failed`, `cancelled` |

`trial_pending` ở engagement chỉ là giai đoạn chờ buổi học thử **do hai bên tự sắp xếp và Tutor báo lịch**, không phải booking trong app. `cancelled` ở engagement là trạng thái thỏa thuận nhận lớp, khác `tuition_requests.cancelled`. Giá trị `payment_ledger.received` là webhook đã ghi nhận tiền, **chưa** chứng minh khoản thu hợp lệ; chỉ `matched` sau đối soát mới có thể mở chuyển trạng thái nghiệp vụ.

## Kiểu dữ liệu và khả năng NULL đề xuất cho X1

Quy ước: `N` = `NOT NULL`, `Ø` = nullable. Mỗi bảng có `id uuid N` (PK, mặc định tạo UUID), `created_at timestamptz N` (mặc định `now()`), `updated_at timestamptz N` (mặc định `now()`, cập nhật khi đổi bản ghi), trừ ledger/audit bất biến thì không cập nhật nội dung sau khi ghi. Mọi cột phân loại/trạng thái trong bảng trên là `text N`, riêng `exception_reason` là `text Ø`. Các ID liên kết là `uuid N` trừ khi ghi khác; tên bảng đích và FK cụ thể theo schema chung của X1.

| Bảng | Cột và kiểu (các cột không ghi Ø đều là N) |
| --- | --- |
| `class_engagements` | `tuition_request_id uuid`, `selected_application_id uuid`, `learner_id uuid`, `tutor_id uuid`, `selected_at timestamptz`, `payment_plan text`, `commission_rate numeric(5,4)`, `tuition_amount_vnd bigint`, `tuition_unit text`, `sessions_per_week smallint`, `session_duration_minutes smallint`, `monthly_tuition_vnd bigint`, `fee_due_vnd bigint`, `status text`; `contact_released_at timestamptz Ø`, `assigned_at timestamptz Ø`, `official_start_date date Ø` |
| `schedule_reports` | `engagement_id uuid`, `reported_by uuid`, `report_kind text`, `reported_at timestamptz`, `due_at timestamptz`, `status text`; `weekly_weekdays text[] Ø`, `first_trial_start_at timestamptz Ø`, `first_trial_end_at timestamptz Ø` |
| `payment_obligations` | `engagement_id uuid`, `kind text`, `amount_due_vnd bigint`, `plan_snapshot jsonb`, `open_due_at timestamptz`, `status text` |
| `payment_sessions` | `obligation_id uuid`, `qr_created_at timestamptz`, `payment_due_at timestamptz`, `reference text`, `amount_vnd bigint`, `status text` |
| `payment_ledger` | `obligation_id uuid`, `provider_transaction_id text`, `bank_completed_at timestamptz`, `amount_received_vnd bigint`, `status text`; `session_id uuid Ø`, `reconciled_at timestamptz Ø`, `exception_reason text Ø` |
| `deposit_refunds` | `engagement_id uuid`, `deposit_ledger_id uuid`, `approved_amount_vnd bigint`, `payout_destination_ref text`, `status text`; `return_due_at timestamptz Ø`, `transfer_reference text Ø`, `proof_storage_path text Ø`, `processed_by uuid Ø`, `completed_at timestamptz Ø` |
| `insurance_claims` | `engagement_id uuid`, `ticket_id uuid`, `claimant_id uuid`, `reason text`, `official_start_date date`, `coverage_end_at timestamptz`, `sessions_taught smallint`, `tuition_per_session_vnd bigint`, `fee_paid_vnd bigint`, `commission_rate numeric(5,4)`, `calculated_refund_vnd bigint`, `status text` |
| `support_tickets` | `engagement_id uuid`, `opened_by uuid`, `category text`, `description text`, `status text` |
| `ticket_evidence` | `ticket_id uuid`, `storage_path text`, `uploaded_by uuid`, `created_at timestamptz` |
| `arbitration_decisions` | `ticket_id uuid`, `decided_by uuid`, `outcome text`, `reason text`, `decided_at timestamptz` |
| `payouts` | `decision_id uuid`, `kind text`, `amount_vnd bigint`, `status text`; `transfer_reference text Ø`, `proof_storage_path text Ø`, `processed_by uuid Ø`, `completed_at timestamptz Ø` |
| `email_notifications` (nếu X5 triển khai) | `source_event_id uuid`, `source_event_type text`, `recipient_id uuid`, `recipient_email text`, `template_key text`, `status text`, `attempt_count integer` (mặc định 0); `last_attempt_at timestamptz Ø`, `sent_at timestamptz Ø`, `provider_message_id text Ø`, `last_error text Ø` |

`commission_rate` là tỷ lệ 0–1, ví dụ `0.3500`, có `CHECK (commission_rate >= 0 AND commission_rate <= 1)`. `tuition_unit` dùng `hour`/`session` (cần Võ xác nhận tên với nguồn). `weekly_weekdays` dùng `text[]` chỉ chứa `monday`…`sunday`, không trùng ngày; với lịch cố định không tạo báo cáo lại mà đọc lịch nguồn. Với lịch linh hoạt, báo lịch tuần phải có mảng ngày không rỗng; báo giờ học thử postpaid phải có cả hai mốc và `first_trial_end_at > first_trial_start_at`. `sessions_taught >= 0`; các khoản VND không âm. `official_start_date` ở engagement chỉ N sau khi ngày bắt đầu chính thức được xác nhận; snapshot trong claim luôn N. `processed_by` tham chiếu Admin và chỉ N khi xác nhận đã xử lý thủ công; `completed_at` chỉ N khi có chứng từ và xác nhận chuyển tiền. `return_due_at` chỉ N khi đã xác minh đủ điều kiện hoàn cọc.

**Liên kết đề xuất cho luồng bảo hiểm:** `insurance_claims → support_tickets → arbitration_decisions → payouts`, qua các khóa `insurance_claims.ticket_id → support_tickets.id`, `arbitration_decisions.ticket_id → support_tickets.id` và `payouts.decision_id → arbitration_decisions.id`. Ticket phải thuộc cùng `engagement_id` với claim và có `category = insurance`; ticket thường không bắt buộc có claim. Khi Admin duyệt chi, payout phải gắn với quyết định của chính ticket đó, không tạo khoản chi trực tiếp từ claim. Đã chốt với Hiển: `insurance_claims.ticket_id` là `UNIQUE`, tối đa một claim trên mỗi ticket bảo hiểm.

**Phạm vi xử lý tài chính PA4 đã chốt:** xác nhận thanh toán tự động từ webhook và đối soát theo `provider_transaction_id`/khóa idempotency; webhook trùng hoặc đến muộn không được tạo thêm lần thu hay tự chuyển Assigned nếu khoản tiền không hợp lệ. Nếu chưa có xác nhận đáng tin cậy hoặc dữ liệu không khớp, giữ trạng thái chờ/ngoại lệ để Admin xử lý. Chi hoàn do Admin duyệt và thực hiện **thủ công**; lưu riêng quyết định, lệnh chi, mã/chứng từ chuyển khoản và thời điểm xác nhận đã chuyển, không đánh dấu `completed` ngay khi vừa duyệt.

**Phạm vi bảng đề xuất triển khai và sử dụng ở PA4:** đủ 11 bảng nghiệp vụ `class_engagements`, `schedule_reports`, `payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `insurance_claims`, `support_tickets`, `ticket_evidence`, `arbitration_decisions`, `payouts`. Chúng phục vụ luồng nhận lớp → báo lịch → thu và xác nhận tiền → yêu cầu bảo hiểm/tranh chấp → Admin quyết định và chi hoàn. `payouts` vẫn cần thiết khi chuyển tiền thủ công để theo dõi khoản phải chi và chứng từ/kết quả chuyển. Đây là phạm vi **đề xuất cho X1 review**, chưa khẳng định các bảng hoặc luồng đã được triển khai trong code. `email_notifications` là bảng thứ 12 đề xuất cho X5: đưa vào migration chung nếu nhóm triển khai email ở PA4, sau khi Hiển đối chiếu outbox `tuition_request_events` để tránh trùng chức năng.

## Quy tắc trạng thái và quyền tối thiểu

1. Tutor được chọn vẫn **chưa Assigned**. Prepaid chỉ Assigned khi phí đầy đủ, đúng hạn được đối soát; postpaid chỉ giải phóng liên hệ sau cọc hợp lệ và chỉ Assigned sau phí 35% đầy đủ, đúng hạn. Các ứng viên dự bị giữ Pending trong giai đoạn học thử postpaid.
2. Chính sách phí phải lưu snapshot: giai đoạn 01/12/2026–31/01/2027 dùng prepaid 30% hoặc postpaid 35% với cọc riêng; từ 01/02/2027 cam kết mới dùng prepaid 35%. Cọc postpaid hợp lệ trong giai đoạn ưu đãi giữ điều kiện cũ dù buổi học xảy ra sau đó.
3. Refund bảo hiểm: `max(0, fee_paid_vnd - commission_rate × sessions_taught × tuition_per_session_vnd)`; đơn vị học phí theo giờ phải quy đổi bằng thời lượng buổi đã thỏa thuận. Tính tỷ lệ bằng phép toán thập phân chính xác; chỉ làm tròn **số tiền cuối cùng** của từng khoản phải thu/hoàn đến 1.000 VND (dư ≥ 500 VND thì lên, dư < 500 VND thì xuống), rồi lưu kết quả dưới dạng `bigint`. Ví dụ 100.499 → 100.000 VND; 100.500 → 101.000 VND. Lưu số tiền đã quyết định và các đầu vào tính toán để có thể đối chiếu.
4. Learner/Tutor chỉ xem dữ liệu engagement, lịch báo cáo, giao dịch và ticket của **mình** theo mức cần thiết; không tự sửa trạng thái đã xác minh, ledger, quyết định Admin hoặc payout. Trước khi thanh toán hợp lệ, liên hệ Learner không được lộ cho Tutor. `service_role` chỉ dùng trong tiến trình cô lập cho webhook đối soát và worker gửi email, **không dùng cho user API FastAPI**; API dùng quyền người dùng/RLS và đường Admin được kiểm tra riêng. Admin xử lý ngoại lệ/tranh chấp. X2 sẽ viết và test RLS chi tiết sau X1.
5. Không cascade xóa ledger, quyết định hoặc payout khi tài khoản/yêu cầu học bị xóa; giữ lịch sử tài chính và tranh chấp. Các thay đổi trạng thái quan trọng cần actor, thời điểm và audit trail.

## Cần Hiển, Võ và Nhân xác nhận

- Võ: tên bảng/ID thật của yêu cầu học và đơn ứng tuyển; trạng thái được chọn/Assigned; lớp linh hoạt lưu lịch ở đâu; ai là nguồn của `selected_at` và `official_start_date`.
- Nhân: ID hồ sơ gia sư, trạng thái xác minh, lịch nào là nguồn để phát hiện xung đột; bảng payout account đã có chưa.
- Hiển: quy ước migration và tên bảng chung; phương án transaction/locking chống chọn hoặc thanh toán trùng; bucket private cho evidence; ai được phép cập nhật ledger và chuyển trạng thái; cách dùng `tuition_request_events` làm nguồn cho `email_notifications` của X5.
- Cả nhóm: xác nhận phạm vi 11 bảng nghiệp vụ đề xuất ở trên và quyết định có triển khai `email_notifications` cho X5 trong PA4 hay không. Phương thức xác nhận thanh toán bằng webhook và chi hoàn thủ công đã thống nhất ở trên; schema chỉ ghi trạng thái đã có bằng chứng, không giả định giao dịch đã thành công.

**Đầu ra để review X1:** ba chủ mảng đồng ý các khóa liên kết và quy tắc trên; Hiển chuyển tên làm việc thành schema chung, migration và test trên Supabase dev. File này là đề xuất của mảng Insurance, chưa tự ý áp dụng database.
