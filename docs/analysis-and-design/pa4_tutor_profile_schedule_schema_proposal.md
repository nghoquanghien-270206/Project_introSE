# PA4 — Đề xuất dữ liệu cho Tutor Profile, Academic Verification, Schedule & AI CV

**Người đề xuất:** Nguyễn Trần Trọng Nhân  
**Gửi:** Nguyễn Hồ Quang Hiển (X1 — schema dùng chung `DB-02`)  
**Đối chiếu cùng:** Ức Nguyễn Anh Võ (Tuition Requests), Nguyễn Thúy Hiền (Managing & Insurance)  
**Trạng thái:** Đề xuất để thống nhất X1; chưa phải migration SQL hoặc schema đã triển khai.

---

## 1. Phạm vi và nguồn đối chiếu

- **Luồng thuộc mảng này:** nộp hồ sơ gia sư 5 bước & minh chứng theo nhóm (`UC-07`, `UC-07.1`), theo dõi trạng thái xác minh (`UC-08`), Admin thẩm định phê duyệt/từ chối (`UC-09`, `UC-09.1`), quản lý hồ sơ giảng dạy & lưu hỗn hợp (`UC-10`), xem lịch học & đối chiếu giờ rảnh trong tháng theo dõi đầu (`UC-11`), và trợ lý tạo CV bằng AI (`AI-02`).
- **Căn cứ trên `main`:** `docs/analysis-and-design/tutor-profile-academic-verification-and-schedule-specifications.md`, `docs/policies/tutor-application-policy.md`, `docs/requirements/vision_document.md` (§5.1.2, §5.1.4, §5.1.9), `docs/analysis-and-design/pa4_insurance_schema_proposal.md`, và 2 migration Auth (`20261116090000`, `20261123180000`).
- **Nguyên tắc nền:** Mọi user ID tham chiếu `public.profiles(id)` — không tạo bảng tài khoản thứ hai, không ghi đè `display_name`/`avatar_url` của Auth. Không tạo bảng `trial_bookings` hay bảng lịch rảnh riêng của Tutor (`UC-11` chỉ đọc dữ liệu lịch từ các bảng của Võ và Hiền). Không áp ngưỡng tuổi, năm học hay GPA ở tầng DB.

---

## 2. Điểm nối khóa liên mảng để X1 tổng hợp

| Mảng liên quan | Dữ liệu trao đổi qua database dùng chung | Người xác nhận |
| --- | --- | --- |
| **Auth / Landing / Admin** (`HOME-01`, `AUTH-05`, `/admin`) | `public.profiles` (`id`, `is_tutor`, `is_admin`, `active_role`) và `public.public_tutor_identities` (`id`, `display_name`, `avatar_url`); RPC nâng quyền `is_tutor`; `public.public_tutors` cho Landing; `tutor_applications` / `tutor_profile_revisions` / `tutor_credentials` cho `/admin` và điều hướng `AUTH-05` | Quang Hiển |
| **Tuition Requests** (`UC-12`, `UC-14`, `UC-16`) | Đọc/lọc `public.public_tutors` theo môn, lớp, hình thức, khu vực, học phí; `UC-11` đọc lịch cố định và khung giờ rảnh từ `tuition_requests`, `availability_slots`, `class_applications` | Ức Nguyễn Anh Võ |
| **Managing & Insurance** (`UC-17a`–`UC-22`) | Đọc `profiles.is_tutor` + `tutor_profiles.verification_status` và `tutor_payout_accounts` (nếu chốt); `UC-11` đọc lịch đã báo cáo và trạng thái theo dõi từ `class_engagements`, `schedule_reports` | Nguyễn Thúy Hiền |
| **AI Smart Consultant (`AI-01` / `X4`)** | Chỉ được cấp quyền đọc `public.public_tutors` (tuyệt đối tách biệt khỏi CCCD, `tutor_applications`, `tutor_credentials`, `tutor_ai_cv_generations`) | Quang Hiển |
| **Email Notifications (`EXT-01` / `X5`)** | Nhận sự kiện kết quả duyệt/từ chối (`tutor_application_approved`, `tutor_application_rejected`, `tutor_revision_approved`, `tutor_revision_rejected`) qua `source_event_id` + `source_event_type` cho `email_notifications` | Quang Hiển |

### Trả lời trực tiếp 4 điểm hỏi từ đề xuất Managing & Insurance (PR #58)

1. **ID gia sư:** Các bảng ngoài tiếp tục dùng `public.profiles(id)` làm `tutor_id` (1:1 với `tutor_profiles.account_id`) để kiểm tra RLS trực tiếp theo `auth.uid()` và join `tutor_profiles` khi cần.
2. **Trạng thái xác minh:** Quyền hành nghề căn cứ `public.profiles.is_tutor = true` (đồng bộ nguyên tử với `tutor_profiles.verification_status = 'verified'`); hiển thị công khai kiểm tra thêm `is_public = true`. Bản sửa `pending`/`rejected` không làm mất trạng thái `verified` hiện tại.
3. **Nguồn lịch (`UC-11`):** Đọc gộp lịch cố định từ `tuition_requests` + `availability_slots` và lịch đã báo cáo từ `class_engagements` + `schedule_reports` (`status = 'submitted'`), kèm khung giờ rảnh `availability_slots` của lớp `flexible` chưa thống nhất lịch.
4. **Bảng payout account (`tutor_payout_accounts`):** Đề xuất sẵn bảng tùy chọn tách riêng (mục 3.6) để phục vụ `deposit_refunds.payout_destination_ref` mà không trộn thông tin ngân hàng vào hồ sơ dạy.

---

## 3. Bảng, View đề xuất & Nguồn dữ liệu lịch (`UC-11`)

Các bảng đều có `id uuid PK` (`gen_random_uuid()`), `created_at`/`updated_at timestamptz` (`now()`), tiền dùng **VND nguyên (`bigint`)**, phân loại/trạng thái dùng `text` + `CHECK`.

| Bảng / View | Cột nghiệp vụ tối thiểu | Quan hệ & ràng buộc chính |
| --- | --- | --- |
| `tutor_profiles` | `account_id`, `verification_status`, `current_application_id`, `verified_at`, `verified_by`, `is_public`, `hourly_rate_vnd`, `teaching_formats`, `teaching_areas`, `draft_teaching_areas`, `last_immediate_save_op_id`, `approved_applicant_group`, `approved_institution`, `approved_academic_details`, `approved_subjects`, `approved_grade_levels`, `approved_bio`, `approved_teaching_methods`, `approved_strengths`, `approved_has_experience`, `approved_experience_workplace`, `approved_experience_period`, `approved_experience_summary` | `account_id` `UNIQUE` FK → `profiles(id)`. Tách 3 trường áp dụng ngay (`hourly_rate_vnd`, `teaching_formats`, `teaching_areas` — rỗng khi chỉ `online`, giữ nháp ở `draft_teaching_areas`) và nội dung đã duyệt (`approved_*`). Nếu `approved_has_experience = false`, không tự sinh kinh nghiệm mẫu. |
| `tutor_applications` | `application_code`, `account_id`, `client_submission_id`, `declared_full_name`, `application_phone`, `application_email`, `gender`, `applicant_group`, `institution`, `academic_details`, `proposed_subjects`, `proposed_grade_levels`, `proposed_hourly_rate_vnd`, `teaching_formats`, `teaching_areas`, `bio`, `teaching_methods`, `strengths`, `has_experience`, `experience_workplace`, `experience_period`, `experience_summary`, `status`, `review_version`, `decision_operation_id`, `reviewer_id`, `reviewed_at`, `rejection_feedback` | `application_code` `UNIQUE`; `UNIQUE(account_id, client_submission_id)` đối soát `UC-07` 3c; tối đa 1 đơn `status = 'pending'` mỗi `account_id`. `declared_full_name`/`gender`/`phone`/`email` là dữ liệu khai báo CCCD riêng tư, không sửa `profiles`. Nhóm `professional` có `has_experience = true` bắt buộc có `experience_workplace` & `experience_period`. |
| `tutor_profile_revisions` | `tutor_profile_id`, `account_id`, `revision_kind`, `review_version`, `last_operation_id`, `proposed_applicant_group`, `proposed_declared_full_name`, `proposed_gender`, `proposed_institution`, `proposed_academic_details`, `proposed_subjects`, `proposed_grade_levels`, `proposed_bio`, `proposed_teaching_methods`, `proposed_strengths`, `proposed_has_experience`, `proposed_experience_workplace`, `proposed_experience_period`, `proposed_experience_summary`, `submitted_rate_snapshot_vnd`, `status`, `decision_operation_id`, `reviewer_id`, `reviewed_at`, `rejection_feedback` | Tối đa 1 bản `status = 'pending'` mỗi `tutor_profile_id`; dùng chung cho sửa 6 trường sư phạm (`UC-10`) và thay giấy tờ/đổi nhóm (`UC-07` 1e). `review_version` chống duyệt đè; `submitted_rate_snapshot_vnd` chỉ để xem lại phiên bản đã nộp tại `UC-08`, **không** ghi đè `tutor_profiles.hourly_rate_vnd` khi duyệt. |
| `tutor_credentials` | `account_id`, `application_id`, `revision_id`, `category`, `target_subjects`, `file_name`, `mime_type`, `file_size_bytes`, `checksum_sha256`, `storage_provider`, `storage_bucket`, `storage_path`, `upload_operation_id`, `is_active` | Bảng bất biến (`created_at` only). `application_id` XOR `revision_id`. Cho phép nhiều tệp mỗi `category`; `target_subjects` gắn môn mới cho `new_subject_proof`. `file_size_bytes` từ `1..10485760` (10 MB). `storage_path` `UNIQUE`, namespace `{account_id}/...`, không lưu public URL. |
| `tutor_ai_cv_generations` (`AI-02`) | `account_id`, `tutor_profile_id`, `application_id`, `revision_id`, `source_context`, `raw_notes`, `input_context`, `generated_output`, `model_name`, `prompt_version`, `status`, `error_code`, `error_message`, `latency_ms`, `token_usage`, `applied_at` | Lưu lịch sử AI CV Generator qua FastAPI + Gemini. `raw_notes` (10–5000 ký tự) không chứa CCCD/PII; `generated_output` (`jsonb`) là gợi ý cho phép sửa tay, không tự ghi vào `approved_*`. `latency_ms` đo SLA `NFR-06` (≤ 15s); `failed` hỗ trợ fallback nhập tay (`NFR-16`). |
| `tutor_payout_accounts` *(tùy chọn)* | `account_id`, `bank_code`, `bank_name`, `account_number_last4`, `account_number_ref`, `account_holder_name`, `verification_status`, `is_default` | Riêng tư cho hoàn cọc/chi hoàn ở Insurance; tối đa 1 tài khoản `is_default = true` mỗi `account_id`. |
| `public.public_tutors` *(Security Barrier View)* | `profile_id`, `account_id`, `display_name`, `avatar_url`, `approved_applicant_group`, `approved_institution`, `approved_academic_details`, `hourly_rate_vnd`, `teaching_formats`, `teaching_areas`, `approved_subjects`, `approved_grade_levels`, `approved_bio`, `approved_teaching_methods`, `approved_strengths`, `approved_has_experience`, `approved_experience_workplace`, `approved_experience_period`, `approved_experience_summary`, `verified_at`, `updated_at` | `WITH (security_invoker = false, security_barrier = true)`. Join `tutor_profiles` với `public.public_tutor_identities`, lọc `is_public = true AND verification_status = 'verified'`. Ẩn hoàn toàn CCCD, `declared_full_name`, `gender`, `phone`/`email`, `draft_teaching_areas`, `tutor_credentials`, `revisions`, `ai_cv`. |

### 3.1. Hợp đồng đọc cho Schedule (`UC-11`) từ database dùng chung

`UC-11` không tạo bảng ghi mới; đề xuất X1 cung cấp view/RPC chỉ đọc theo `tutor_id` (lọc theo `Asia/Ho_Chi_Minh`, UTC+7) tổng hợp từ các bảng của Võ và Hiền:
- **Từ `tuition_requests` + `availability_slots` + `class_applications` (Võ):** `request_id`, `title`, `learning_mode`, `schedule_type`, `sessions_per_week`, `session_minutes`, `day_of_week`, `start_time`, `end_time`, tên hiển thị người học (`profiles.display_name`, không lộ SĐT/địa chỉ riêng trước khi giải phóng liên hệ). Dùng cho lịch `fixed` và dropdown **Đối chiếu giờ rảnh** của lớp `flexible` chưa thống nhất lịch.
- **Từ `class_engagements` + `schedule_reports` (Hiền):** `engagement_id`, `status`, `payment_plan`, `commission_rate` (30%/35% snapshot), `official_start_date` (cơ sở tính khoảng theo dõi 30 ngày cho bộ lọc *Đang được theo dõi* / *Đã kết thúc theo dõi*), `report_kind`, `weekly_weekdays`, `first_trial_start_at`, `first_trial_end_at`, `schedule_reports.status` (`submitted` — bỏ qua `superseded`).
- **2 điểm cần X1 & Hiền chốt để `UC-11` hiển thị khớp prototype:**
  1. `schedule_reports` của Hiền hiện mới lưu `weekly_weekdays text[]` mà chưa có `start_time`/`end_time` cho buổi chính thức của lớp `flexible`: cần chốt bổ sung `weekly_slots` (`weekday`, `start_time`, `end_time`) trong `schedule_reports` hay hiển thị các buổi chính thức của lớp `flexible` ở dạng theo ngày (all-day) khi thiếu giờ.
  2. Prototype `UC-11` hiển thị buổi đã hủy (không chặn trùng giờ): hiện schema của Hiền mới có `class_engagements.status = 'cancelled'` ở mức cả lớp, chưa có trạng thái hủy ở mức từng buổi (`session`); cần chốt dùng trạng thái hủy mức engagement hay bổ sung bảng/cờ ngoại lệ buổi học.

---

## 4. Chiến lược lưu trữ tệp: Supabase Storage mặc định & Đề xuất Cloudflare cho hình ảnh

| Loại tệp | Nhà cung cấp | Cấu hình & Bảo mật (`NFR-10`) |
| --- | --- | --- |
| **Tài liệu không phải ảnh (`application/pdf`) & Mặc định hệ thống** | **Supabase Storage** *(Default)* | Bucket riêng tư `tutor-credentials` (`public = false`, max 10 MB), dùng Storage RLS theo `{account_id}/...` và `is_admin = true`, cấp quyền xem qua Signed URL ngắn hạn. Chạy mặc định ngay ở `DB-02`. |
| **Hình ảnh minh chứng riêng tư (`image/png`, `image/jpeg` — CCCD, thẻ SV, bảng điểm, chứng chỉ)** | **Đề xuất: Cloudflare R2 (Private Bucket)** *(fallback về Supabase Storage nếu chưa bật R2)* | Bucket R2 tắt Public Access và tắt R2.dev; lưu `storage_provider = 'cloudflare_r2'`. FastAPI kiểm tra `CurrentAccount` (chủ hồ sơ hoặc Admin) rồi mới sinh Presigned URL ngắn hạn. **Tuyệt đối không** đưa ảnh CCCD/PII lên Cloudflare Images công khai hoặc R2 Public CDN. |
| **Hình ảnh công khai không chứa PII** *(mở rộng tương lai nếu cần)* | **Đề xuất: Cloudflare Images / R2 + CDN** | Tự động tối ưu WebP/AVIF, miễn phí egress, đồng bộ hạ tầng Cloudflare Pages (`OPS-01`). |

*(Nhờ 3 cột `storage_provider`, `storage_bucket`, `storage_path`, chuyển đổi ảnh sang Cloudflare R2 ở `OPS-01` không cần sửa schema DB.)*

---

## 5. Giá trị phân loại và trạng thái đề xuất cho X1

| Bảng.cột | Giá trị hợp lệ (`text` + `CHECK`) |
| --- | --- |
| `tutor_profiles.verification_status` | `verified`, `suspended` |
| `tutor_profiles.teaching_formats` (phần tử mảng) | `online`, `in_person` *(đồng bộ `learning_mode` của Võ)* |
| `tutor_applications.applicant_group` | `student`, `professional` |
| `tutor_applications.gender` | `male`, `female`, `other`, `prefer_not_to_say` (`NULL` = chưa cung cấp) |
| `tutor_applications.status` | `pending`, `approved`, `rejected` |
| `tutor_profile_revisions.revision_kind` | `profile_update`, `credential_update`, `combined` |
| `tutor_profile_revisions.status` | `pending`, `approved`, `rejected` |
| `tutor_credentials.category` | `cccd_front`, `cccd_back`, `student_card`, `enrollment_cert`, `transcript`, `academic_material`, `degree_cert`, `employment_proof`, `experience_proof`, `new_subject_proof` |
| `tutor_credentials.mime_type` | `application/pdf`, `image/png`, `image/jpeg` |
| `tutor_credentials.storage_provider` | `supabase`, `cloudflare_r2` |
| `tutor_ai_cv_generations.source_context` | `onboarding`, `profile_edit` |
| `tutor_ai_cv_generations.status` | `pending`, `succeeded`, `failed`, `applied`, `discarded` |
| `tutor_payout_accounts.verification_status` | `pending`, `verified`, `rejected` |

---

## 6. Kiểu dữ liệu, khả năng NULL (`N` / `Ø`), Index & Ràng buộc chính

Quy ước: `N` = `NOT NULL`, `Ø` = nullable. Tất cả ID đều là `uuid` (`N` trừ khi ghi `Ø`).

| Bảng | Cột và kiểu (các cột không ghi `Ø` đều là `N`) |
| --- | --- |
| `tutor_profiles` | `account_id uuid`, `verification_status text`, `current_application_id uuid Ø`, `verified_at timestamptz Ø`, `verified_by uuid Ø`, `is_public boolean`, `hourly_rate_vnd bigint`, `teaching_formats text[]`, `teaching_areas text[]`, `draft_teaching_areas text[]`, `last_immediate_save_op_id uuid Ø`, `approved_applicant_group text`, `approved_institution text`, `approved_academic_details text`, `approved_subjects text[]`, `approved_grade_levels text[]`, `approved_bio text`, `approved_teaching_methods text`, `approved_strengths text`, `approved_has_experience boolean`, `approved_experience_workplace text Ø`, `approved_experience_period text Ø`, `approved_experience_summary text Ø` |
| `tutor_applications` | `application_code text`, `account_id uuid`, `client_submission_id uuid Ø`, `declared_full_name text`, `application_phone text`, `application_email text`, `gender text Ø`, `applicant_group text`, `institution text`, `academic_details text`, `proposed_subjects text[]`, `proposed_grade_levels text[]`, `proposed_hourly_rate_vnd bigint`, `teaching_formats text[]`, `teaching_areas text[]`, `bio text`, `teaching_methods text`, `strengths text`, `has_experience boolean`, `experience_workplace text Ø`, `experience_period text Ø`, `experience_summary text Ø`, `status text`, `review_version integer`, `decision_operation_id uuid Ø`, `reviewer_id uuid Ø`, `reviewed_at timestamptz Ø`, `rejection_feedback text Ø` |
| `tutor_profile_revisions` | `tutor_profile_id uuid`, `account_id uuid`, `revision_kind text`, `review_version integer`, `last_operation_id uuid Ø`, `proposed_applicant_group text Ø`, `proposed_declared_full_name text Ø`, `proposed_gender text Ø`, `proposed_institution text Ø`, `proposed_academic_details text Ø`, `proposed_subjects text[]`, `proposed_grade_levels text[]`, `proposed_bio text`, `proposed_teaching_methods text`, `proposed_strengths text`, `proposed_has_experience boolean`, `proposed_experience_workplace text Ø`, `proposed_experience_period text Ø`, `proposed_experience_summary text Ø`, `submitted_rate_snapshot_vnd bigint Ø`, `status text`, `decision_operation_id uuid Ø`, `reviewer_id uuid Ø`, `reviewed_at timestamptz Ø`, `rejection_feedback text Ø` |
| `tutor_credentials` | `account_id uuid`, `application_id uuid Ø`, `revision_id uuid Ø`, `category text`, `target_subjects text[]`, `file_name text`, `mime_type text`, `file_size_bytes integer`, `checksum_sha256 text Ø`, `storage_provider text`, `storage_bucket text`, `storage_path text`, `upload_operation_id uuid Ø`, `is_active boolean` |
| `tutor_ai_cv_generations` | `account_id uuid`, `tutor_profile_id uuid Ø`, `application_id uuid Ø`, `revision_id uuid Ø`, `source_context text`, `raw_notes text`, `input_context jsonb`, `generated_output jsonb Ø`, `model_name text`, `prompt_version text`, `status text`, `error_code text Ø`, `error_message text Ø`, `latency_ms integer Ø`, `token_usage jsonb Ø`, `applied_at timestamptz Ø` |
| `tutor_payout_accounts` *(tùy chọn)* | `account_id uuid`, `bank_code text`, `bank_name text`, `account_number_last4 text`, `account_number_ref text`, `account_holder_name text`, `verification_status text`, `is_default boolean` |

- **Index chiến lược đề xuất cho X1:**
  - Partial unique index: `tutor_applications (account_id) WHERE status = 'pending'`; `tutor_profile_revisions (tutor_profile_id) WHERE status = 'pending'`; `tutor_payout_accounts (account_id) WHERE is_default = true`.
  - Unique idempotency: `tutor_applications (account_id, client_submission_id)`, `tutor_profile_revisions (account_id, last_operation_id)`, `(id, decision_operation_id)`.
  - Tìm kiếm công khai (`NFR-04`): GIN index trên `tutor_profiles (approved_subjects)`, `(approved_grade_levels)`, `(teaching_formats)`, `(teaching_areas)`; B-tree index `tutor_profiles (hourly_rate_vnd) WHERE is_public = true AND verification_status = 'verified'`.
  - Hàng chờ Admin & AI CV: `(status, created_at ASC) WHERE status = 'pending'` trên `tutor_applications` và `tutor_profile_revisions`; `(account_id, created_at DESC)` trên `tutor_ai_cv_generations`.
- **Chính sách `ON DELETE`:** Dùng `ON DELETE RESTRICT` cho `reviewer_id`, `verified_by`, `current_application_id` để bảo toàn dấu vết kiểm toán (không làm mất lịch sử xét duyệt khi tài khoản Admin thay đổi).

---

## 7. Giao dịch đồng bộ (RPC), X5 Email & Quyền tối thiểu (RLS)

1. **Duyệt đơn đăng ký qua RPC `SECURITY DEFINER`:** Tự xác minh `is_admin = true`, khóa hàng `SELECT ... FOR UPDATE`, kiểm tra `status = 'pending'` và `review_version`, cập nhật `tutor_applications`, upsert `tutor_profiles`, và đặt `public.profiles.is_tutor = true` nguyên tử.
2. **Duyệt `tutor_profile_revisions`:** Chỉ ghi các cột `approved_*` (và nhóm/học vấn nếu thay giấy tờ), **bảo toàn** `hourly_rate_vnd`, `teaching_formats`, `teaching_areas` mới nhất của `tutor_profiles`.
3. **Lưu hỗn hợp `UC-10` trong 1 transaction:** Cập nhật ngay 3 trường tức thì vào `tutor_profiles` và upsert bản `tutor_profile_revisions` `pending` duy nhất (tăng `review_version`); chỉ sửa 3 trường tức thì thì giữ nguyên revision `pending` và tệp đã nộp.
4. **Phát sự kiện cho X5:** Các RPC duyệt/từ chối ghi event kết quả để worker `email_notifications` gửi thông báo cho ứng viên/gia sư theo `source_event_id`.
5. **RLS tối thiểu:** `anon`/`authenticated` chỉ đọc `public.public_tutors`; chủ sở hữu đọc/tạo/sửa nháp dữ liệu của chính mình khi hợp lệ (không tự sửa cột `status`/`approved_*`/`verification_status`); Admin đọc/duyệt toàn bộ hàng chờ và minh chứng.

---

## 8. Cần Hiển, Võ và Hiền xác nhận cho X1

- **Quang Hiển (X1 / Auth):** Chốt RPC `SECURITY DEFINER` nâng `profiles.is_tutor = true`, xác nhận dùng Supabase Storage mặc định ở `DB-02` và bật Cloudflare R2 Private cho ảnh ở `OPS-01`, và thứ tự tạo view đọc lịch cho `UC-11`.
- **Ức Nguyễn Anh Võ (Tuition Requests):** Xác nhận đồng bộ mã `teaching_formats` (`online`, `in_person`) và `grade_levels` (`grade_1`…`grade_12`, `university`, `other`) khớp với `tuition_requests`.
- **Nguyễn Thúy Hiền (Managing & Insurance):** Xác nhận `tutor_id = public.profiles(id)`, chốt 2 điểm dữ liệu `UC-11` (`weekly_slots` cho lớp flexible và trạng thái hủy buổi học), và quyết định đưa `tutor_payout_accounts` vào migration PA4.
