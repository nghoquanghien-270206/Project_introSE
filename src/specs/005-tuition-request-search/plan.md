# Implementation Plan: Tuition Request & Tutor Search (`005-tuition-request-search`)

**Branch**: `feat/pa4-tuition-vo-clean` (integrated with `origin/main` `77d486e` via `1a9c626`; Draft PR `#84`) | **Spec**: [spec.md](./spec.md)  
**Supporting Artifacts**: [research.md](./research.md) | [data-model.md](./data-model.md) | [contracts/README.md](./contracts/README.md) | [contracts/tuition-api.json](./contracts/tuition-api.json) | [contracts/frontend-routes-and-ui.md](./contracts/frontend-routes-and-ui.md) | [quickstart.md](./quickstart.md)

---

## Summary

Triển khai luồng web end-to-end cho **Tuition Request & Tutor Search (`UC-12`–`UC-16`)** trên kiến trúc **Next.js 15 → FastAPI (`httpx.AsyncClient` + forwarded user JWT) → Supabase RLS/RPC**, tái sử dụng Auth và Shared UI nền tảng trên `origin/main`, bám sát các quyết định đã Clarify:

- **Đơn vị học phí theo buổi (`Học phí/buổi`) & Q3: A + `F6`**: Mọi Tuition Request mới (`UC-14`) ghi rõ `price_unit = "session"`. Dữ liệu lớp/ứng tuyển `'hour'` legacy được đọc và hiển thị nguyên trạng (`₫/giờ`), không tự quy đổi, không trộn đơn vị khi lọc/sắp xếp, và không tự động đóng lớp `'hour'` cũ; khi gia sư ứng tuyển kèm giá đề xuất (`UC-15`), `proposed_rate_unit` **bắt buộc khớp đơn vị đã lưu của lớp** (lớp `'hour'` dùng `'hour'`, lớp `'session'` dùng `'session'`). *(Lưu ý: `20261130100000_deprecate_tutor_desired_hourly_rate.sql` đã merge lên `origin/main` và gỡ `hourly_rate_vnd` khỏi view `public.public_tutors`, nên không còn đọc/lọc `hourly_rate_vnd` trên `public_tutors`.)*
- **Thời lượng đồng nhất (`Q1: B`)**: Tất cả buổi chính thức trong cùng một yêu cầu có cùng `session_minutes` (`Thời lượng/buổi`), kể cả khi `Lịch cố định` khác ngày hoặc khác giờ bắt đầu; từ chối lịch cố định có thời lượng giữa các buổi không đều; luôn hiển thị đồng thời `Học phí/buổi` và `Thời lượng/buổi`.
- **Ước tính 4 tuần & Bỏ lọc/sắp xếp giá Tutor (`Q2: B` & Chốt phạm vi `2026-12-02` thay thế `F1`)**: `ước tính 4 tuần = Học phí/buổi × sessions_per_week × 4` cho cả `fixed` và `flexible` (không đếm các khoảng rảnh chọn thêm trong `flexible` thành buổi phải trả tiền), gắn nhãn rõ là **ước tính**. Về phía gia sư (`UC-12`/`UC-13`), **chốt bỏ yêu cầu lọc/sắp xếp theo giá Tutor** và **không** bổ sung lại giá hay thời lượng định giá vào `public.public_tutors` (nhất quán với `20261130100000`), chỉ giữ học phí theo buổi trên yêu cầu học (`UC-14`) và ứng tuyển (`UC-15` + `F6`).
- **Quyết định phạm vi & phân định ranh giới lịch học (giữ nguyên)**:
  - **Nhập lịch học chính thức trong form đăng yêu cầu (`UC-14`, `/requests/new`)**: do **Anh Võ** phụ trách (`fixed`/`flexible` từ `1` ngày/tuần; không nhập lịch rảnh học thử và không chọn/xác nhận slot học thử trong hệ thống).
  - **Thông báo lịch học (`UC-17a`) và luồng/form/API báo lịch cho lớp đã nhận**: do **Nguyễn Thúy Hiền** phụ trách. Phân hệ Tuition của Anh Võ **không** tạo lại hoặc chỉnh sửa luồng/form/API báo lịch này; Tuition chỉ (a) hiển thị trạng thái ứng tuyển, (b) cung cấp điểm bàn giao sang module báo lịch của Hiền khi đủ điều kiện theo hợp đồng của module Hiền, và (c) đọc trạng thái bên ngoài để cập nhật giao diện.
  - **Xem lịch Tutor (`UC-11`, `Lịch dạy` `/tutors/schedule`)**: do **Nguyễn Trần Trọng Nhân** phụ trách (không thuộc phạm vi Tuition).
  - Nháp form 3 bước chỉ giữ trong bộ nhớ UI (không bảng/RPC nháp server); không làm module `UC-23` reviews hay tạo đánh giá giả; không tự sửa phí, thanh toán hay quyền mở thông tin liên hệ.

---

## Technical Context

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS (`src/frontend/src/`). Reuses `AuthContext`, `lib/supabase.ts`, `authReturn.ts`, `accountMutation.ts`, `middleware.ts`, `Header.tsx`, `navigation.ts`, `layout.tsx`, `globals.css`, `tailwind.config.ts`, `SignInRequired.tsx`, `PrivateArea.tsx`, and `components/ui/Dialog.tsx`.
- **Backend**: Python FastAPI (`src/backend/`) using `dependencies/auth.py` and `httpx.AsyncClient` forwarding authenticated Bearer JWTs directly to Supabase PostgREST/RPCs with anon/publishable key (no `service_role` in backend runtime).
- **Database**: Shared Supabase migrations (`20261116090000` through `20261201090000` — 12 ordered files on `origin/main`, notably `20261126090000`..`20261201090000`). Feature must NOT modify shared DB, run unapproved migrations, or write `tutor_applications` private reads.
- **Verification**: Split cleanly across Tier 1 (`pytest` + `httpx.MockTransport` / UI unit tests), Tier 2 (isolated PGlite RLS replay), and Tier 3 (live Supabase + browser visual comparison against `prototype_tuition_request_search.html` & `shared-ui-ux-guidelines.md`).

---

## Constitution Check & Proposed Amendment Draft

**Gate Status: `FAIL / BLOCKED ON GOVERNANCE ALIGNMENT`** *(Giữ nguyên trạng thái chưa giải quyết; tài liệu này không tự sửa `.specify/memory/constitution.md` và không tuyên bố nhóm đã phê duyệt amendment.)*

| Principle | Constitution Text (`v1.0.0`) | Spec (`005-tuition-request-search`) | Alignment Status |
|---|---|---|---|
| **Principle II** (`L38-39`) | Yêu cầu Learner chọn tối thiểu `2` ngày rảnh/tuần và Tutor chọn slot học thử trong hệ thống | Cho phép lịch chính thức `fixed` và `flexible` từ **`1` ngày/tuần**; bỏ thu lịch rảnh & đặt slot học thử trong app | **FAIL / CONFLICT** |
| **Principle IV** (`L60-62`) | Ghi `First Month Tuition = Fee per Session * Sessions per Week * 4`, phí `30%`/`35%`, bảo hiểm 30 ngày | Giữ nguyên công thức `Học phí/buổi × sessions_per_week × 4`, phí `30%`/`35%`, bảo hiểm; cần làm rõ `Học phí/buổi` + `Thời lượng/buổi` | **PARTIAL / ALIGN WITH PROPOSAL** |
| **Principle V** (`L73, L75`) | Bắt buộc Learner nhập >= 2 ngày rảnh, Tutor chọn slot đặt lịch học thử, state `Availability Posted -> Tutor Slot Selected -> Learner Confirmed -> Completed` | Lịch học chính thức `fixed`/`flexible` >= 1 ngày/tuần (đồng nhất `Thời lượng/buổi`); hai bên tự trao đổi ngày học thử ngoài hệ thống | **FAIL / CONFLICT** |
| **Principles I, III, VI, VII** | Kiến trúc 3 tầng, PII/RLS, AI bounds, Review & DoD | Forwarded JWT + Supabase RLS, tách PII, không đánh giá giả, tái sử dụng `Header`/`AuthContext` | **PASS** |

### Căn cứ quy định Gate `T001` & phân biệt phát triển local vs phê duyệt/merge

1. **Quy định trích từ `.specify/memory/constitution.md` (`v1.0.0`)**:
   - **Governance §1 (`L183–185`)**: *"This Constitution represents the supreme architectural and procedural authority for project TutorBridge... All Spec Kit plans (`plan.md`), task decompositions (`tasks.md`), and feature specifications (`spec.md`) MUST verify compliance with these principles at every quality gate."*
   - **Principle VII (`L94–96`) & Development Workflow §1 (`L163–167`)**: Cấm commit trực tiếp lên `main`; mọi phát triển diễn ra trên nhánh riêng (`feat/*`); mọi code triển khai và tài liệu governance dùng chung (gồm `constitution.md`) phải có ít nhất `1` approving peer review comment trước khi merge vào `main`; không cá nhân nào được tự ý sửa governance hoặc bỏ qua review check.
   - **Definition of Done (`L98–103`)**: Một task chỉ tính là `Done` khi hoàn tất peer review / PR approval (nếu bắt buộc) và merge sạch vào `main`.
   - **Governance §2 (`L187–190`)**: Mọi sửa đổi `constitution.md` phải đề xuất bằng PR riêng sửa file này, thảo luận trong Scrum và đạt **đa số tán thành (tối thiểu `3/4` thành viên)** (PM Nguyễn Thúy Hiền giữ phiếu quyết định nếu hòa), kèm tăng `CONSTITUTION_VERSION` và `LAST_AMENDED_DATE`.
   - **Compliance §4 (`L197–199`)**: Rà soát tuân thủ thực hiện tại Sprint Review của từng mốc PA; các sai lệch được giải trình tại mục Constitution Check của `plan.md`.
2. **Phân biệt rõ phạm vi ảnh hưởng của Gate `T001` (không tự thêm điều kiện ngoài hiến pháp)**:
   - **Đối với phê duyệt, DoD và merge lên `main`**: Vì `spec.md`, `plan.md` và `tasks.md` đang xung đột trực tiếp với Principles II & V của `constitution.md` hiệu lực, **Gate `T001` bắt buộc giữ trạng thái `FAIL`**. Không có PR triển khai nào (kể cả `M1`) đạt Constitution Gate / DoD hoặc được phép merge vào `main` trước khi nhóm thông qua PR sửa `constitution.md` (`>= 3/4` phiếu + `>= 1` review).
   - **Đối với nhánh phát triển local `feat/pa4-tuition-vo-clean`**: Hiến pháp quy định phát triển trên nhánh `feat/*` trước khi review/merge lên `main`, nhưng `Governance §1 (L185)` đồng thời ràng buộc `plan.md`/`tasks.md` ngay tại mọi quality gate. Vì vậy trong kế hoạch này Gate `T001` giữ nguyên trạng thái **chưa đạt / đang chặn toàn bộ bước Implement** (không tự bật xanh hoặc tự mở khóa triển khai code khi chưa có quyết định của nhóm).

### Đề xuất nội dung đồng bộ Constitution *(DRAFT — CHƯA ĐƯỢC NHÓM PHÊ DUYỆT)*

> Mục này chuẩn bị sẵn nội dung để nhóm đưa vào PR sửa `.specify/memory/constitution.md` khi họp Scrum; tuyệt đối **không** tự sửa file `.specify/memory/constitution.md` tại đây và **không** coi là đã được phê duyệt.

1. **Principle II — Learners & Tutors bullets (`L38–39`)**:
   - **Đoạn hiện tại (`constitution.md` L38–39)**:
     > `- **Learners**: May search verified tutor profiles, post tuition requests to the class marketplace along with their weekly available time slots (requiring a minimum of 2 free days and specific hours), confirm trial lesson dates selected by tutors, exchange messages with matched tutors, and submit ratings/reviews post-lesson.`
     > `- **Tutors**: May submit academic credentials, format bios with the AI CV assistant, browse tuition listings, view learner weekly availability to select a slot and schedule a single trial lesson, select commission plans (30% prepaid or 35% postpaid), and submit cancellation/refund tickets.`
   - **Đoạn thay thế đề xuất**:
     > `- **Learners**: May search verified tutor profiles, post tuition requests priced per session (`Học phí/buổi`) with uniform session duration (`Thời lượng/buổi`) and an official weekly schedule (`fixed` or `flexible`, starting from 1 day/week), select a tutor candidate from applicants, coordinate any trial lesson date directly with the matched tutor outside in-system slot booking, exchange messages with matched tutors, and submit ratings/reviews post-lesson.`
     > `- **Tutors**: May submit academic credentials, format bios with the AI CV assistant, browse tuition listings, apply to open requests, coordinate any trial lesson date directly with matched learners outside in-system slot selection, select commission plans (30% prepaid or 35% postpaid), and submit cancellation/refund tickets.`
   - **Lý do**: Cho phép lịch học chính thức `fixed`/`flexible` từ `1` ngày/tuần, phản ánh học phí theo buổi kèm thời lượng/buổi, và loại bỏ việc thu lịch rảnh / đặt slot học thử trong app trong khi vẫn giữ nguyên quyền hạn các vai trò và chính sách phí/thanh toán.

2. **Principle IV — Financial Consistency & Tuition Calculation (`L60–62`)**:
   - **Đoạn hiện tại (`constitution.md` L60–62)**:
     > `2. **Postpaid Option (35%)**: Tutor pays 35% of the first month's tuition after successfully completing the single (1) trial lesson with the learner.`
     > `- **Tuition Calculation Formula**:`
     > `  First Month Tuition = Fee per Session * Sessions per Week * 4`
   - **Đoạn thay thế đề xuất (giữ nguyên tỷ lệ phí & công thức 4 tuần, làm rõ đơn vị mới)**:
     > `2. **Postpaid Option (35%)**: Tutor pays 35% of the first month's tuition after successfully completing the single (1) trial lesson with the learner (where the trial date is arranged directly between learner and tutor, and reported/verified per platform rules).`
     > `- **Tuition Calculation Formula (Per-Session Basis)**:`
     > `  First Month Tuition Estimate (4 weeks) = Fee per Session (Học phí/buổi) * Sessions per Week * 4`
     > `  (New tuition requests specify per-session tuition paired with a uniform session duration; existing legacy hourly records remain preserved in their stored unit without silent conversion.)`
   - **Lý do**: Khẳng định **giữ nguyên hoàn toàn** chính sách phí `30%`/`35%`, quy tắc thanh toán, mở khóa liên hệ và công thức bảo hiểm 30 ngày; chỉ làm rõ việc chuyển giá mới sang theo buổi (`Học phí/buổi`) có `Thời lượng/buổi` rõ ràng và ước tính 4 tuần theo `sessions/week`.

3. **Principle V — Learner Availability & Status Progression (`L73, L75`)**:
   - **Đoạn hiện tại (`constitution.md` L73, L75)**:
     > `- **Learner Availability & Trial Scheduling**: When creating a class request or booking a trial, learners/parents MUST input their weekly free time slots (requiring at least 2 available days and specific hours). These slots are displayed on the tutor interface so the tutor can select a compatible slot and schedule the trial lesson date, after which the platform notifies the learner/parent to confirm the trial schedule.`
     > `- **Status Progression**: Booking and trial states MUST follow deterministic state transitions: Availability Posted -> Tutor Slot Selected -> Learner Confirmed (or Rejected) -> Completed (or Rescheduled / Cancelled).`
   - **Đoạn thay thế đề xuất**:
     > `- **Official Class Schedule (Fixed & Flexible)**: When creating a tuition request, learners specify their official learning schedule using either fixed weekly sessions or flexible weekly availability preferences starting from 1 to 7 days/week with a uniform session duration (`Thời lượng/buổi`) across all sessions in that request. Learners do not submit separate trial-lesson availability, and the system does not provide in-system trial-slot selection or confirmation; learners and tutors coordinate any trial lesson date directly.`
     > `- **Status Progression**: Application and class matching states follow deterministic transitions: Request Available -> Candidate Selected (reserve stays Pending) -> Trial Scheduled / Reported -> Assigned (after fee/payment conditions are satisfied) -> Completed / Rescheduled / Cancelled.`
   - **Lý do**: Xóa mâu thuẫn `>= 2` ngày rảnh và luồng `Availability Posted -> Tutor Slot Selected -> Learner Confirmed`, thay bằng lịch chính thức `fixed`/`flexible` từ `1` ngày/tuần + trao đổi ngày học thử trực tiếp + giữ nguyên hàng đợi ứng viên và ranh giới thanh toán/mở khóa liên hệ.

4. **Financial Policies §3 — Standardized Trial Lesson Policy (`L138–140`)**:
   - **Đoạn hiện tại (`constitution.md` L138–140)**:
     > `- TutorBridge strictly enforces exactly one (1) initial trial lesson per match.`
     > `- Under the Postpaid Option (35%), the commission fee is due immediately upon the completion of this single trial lesson if both learner and tutor agree to proceed with regular classes.`
   - **Đoạn bổ sung làm rõ đề xuất**:
     > *(Giữ nguyên cả hai câu trên về số buổi học thử và thời điểm thu phí Postpaid `35%`; chỉ bổ sung ghi chú rằng ngày diễn ra buổi học thử do hai bên tự trao đổi trực tiếp, không qua bước chọn/xác nhận slot học thử trong hệ thống.)*
   - **Lý do**: Bảo đảm không làm thay đổi chính sách phí `30%`/`35%`, thanh toán hay điều kiện mở khóa liên hệ.

---

## Shared UI & Tutor PR Audit (`git fetch origin` 2026-12-01, `origin/main` `77d486e` merged via `1a9c626`)

1. **Shared UI & Navigation (`PR #71`, `PR #77`, `PR #79`, `PR #82`)**: **ĐÃ MERGE** vào `origin/main` và đã tích hợp vào `feat/pa4-tuition-vo-clean` (`1a9c626`). `Header.tsx`, `navigation.ts` (`Bảng tin lớp` → `/classes`, Tutor Mode `"Lịch dạy"` → `/tutors/schedule`), `layout.tsx`, `globals.css`, `tailwind.config.ts`, `SignInRequired.tsx`, `PrivateArea.tsx`, `Dialog.tsx`, `ToastProvider`, và motion tokens đã sẵn sàng trên nhánh.
2. **Tutor Onboarding, Verification, Schedule & AI CV (`PR #68` / `20245a0`, `PR #64` / `77d486e`, `PR #81` / `82cef72`, `PR #76`, `PR #82` / `2fc0bf6`)**: **ĐÃ MERGE** vào `origin/main` (`77d486e`) và kế thừa trực tiếp trên `feat/pa4-tuition-vo-clean` (`1a9c626`, Draft PR `#84`) — **không tạo bộ `/tutors` hoặc `/api/tutors` cạnh tranh**:
   - **Files đã có sẵn từ `main`**:
     - Backend: `src/backend/main.py` (mount `tutor_profiles_router`, `tutor_cv_router`, `tuition_requests_router`, `classes_router`, `applications_router`, CORS gồm `DELETE`), `src/backend/routers/tutor_profiles.py`, `src/backend/schemas/tutor_profiles.py`, `src/backend/services/tutor_profiles.py`.
     - Frontend: `src/frontend/src/app/tutors/page.tsx`, `src/frontend/src/app/tutors/[id]/page.tsx`, `src/frontend/src/components/tutors/PublicTutorDirectory.tsx`, `src/frontend/src/components/tutors/PublicTutorDetail.tsx`, `src/frontend/src/lib/tutors/api.ts`, `src/frontend/src/lib/tutors/types.ts`.
     - DB Migrations mới từ Tutor/Insurance trên `origin/main`:
       - `20261129100000_tutor_workflow_helpers_gender_and_guard.sql`: **đã thêm `approved_gender` vào `public.public_tutors`**.
       - `20261129110000_create_insurance_payments_foundation.sql`: Insurance/Payments & `recruitment_paused_at`.
       - `20261130100000_deprecate_tutor_desired_hourly_rate.sql`: nới `NOT NULL` trên `proposed_hourly_rate_vnd`/`hourly_rate_vnd` và **gỡ cột `hourly_rate_vnd` khỏi view `public.public_tutors`**.
       - `20261201090000_limit_tutor_cv_generations.sql`: RPC `reserve_tutor_cv_generation` cho AI CV.
   - **Contract `/api/tutors` hiện có sẵn trên nhánh (`routers/tutor_profiles.py` & `services/tutor_profiles.py`)**:
     - `GET /api/tutors` (`PublicTutorListResponse`, `limit` mặc định `20`, max `50`) đã hỗ trợ lọc `subject` (`approved_subjects`), `grade_level` (`approved_grade_levels`), `teaching_format` (`teaching_formats`), `teaching_area` (`teaching_areas`), **`gender`** (`approved_gender`, `"male" | "female" | "other"`), và `q` (`ilike` trên `display_name`, `approved_institution`, `approved_bio`).
     - `GET /api/tutors/{profile_id}` (`PublicTutorSummary`) truy vấn trực tiếp `public.public_tutors`.
   - **Khoảng chênh lệch còn lại so với prototype/spec `005-tuition-request-search` (không cần sửa DB)**:
     - `app/tutors/page.tsx` và `app/tutors/[id]/page.tsx` từ `main` vẫn đang bọc thẻ `<main>` lồng bên trong `layout.tsx` (vi phạm `shared-ui-ux-guidelines.md` §4).
     - `PublicTutorDirectory.tsx` mới có filter `q`, `subject`, `gender`, `format` (thiếu dropdown `grade_level`, `teaching_area`, `school`, chuẩn hóa alias `TP. Thủ Đức`/`Thủ Đức`, `10` thẻ/trang, đồng bộ URL/scroll khi bấm `← Quay lại kết quả`, nhãn `Chưa có đánh giá xác thực`, và CTA `Đăng yêu cầu học` → `/requests/new`).
     - `PublicTutorDetail.tsx` thiếu giữ filter tìm kiếm trên nút quay lại, ngữ cảnh quay lại `/requests/[id]/applications`, `Chưa có đánh giá xác thực`, và CTA `Đăng yêu cầu học`.
     - M3B compatibility (`candidate_queue.py`): đã bỏ chọn `hourly_rate_vnd` khi hydrate `public_tutors` vì `20261130100000` đã bỏ cột này khỏi `public.public_tutors`.
3. **Giải quyết `F1` bằng thay đổi phạm vi (`2026-12-02`)**:
   - Hướng bỏ giá Tutor đã được merge lên `origin/main` (`PR #76` + `20261130100000`, gỡ cả `hourly_rate_vnd` khỏi `public.public_tutors`).
   - **Quyết định chốt phạm vi (`2026-12-02`, thay thế `F1`)**: **Bỏ yêu cầu lọc/sắp xếp theo giá Tutor trong `UC-12`/`UC-13`** và **không** bổ sung lại giá hay thời lượng định giá vào `public_tutors`. Giữ học phí theo buổi (`Học phí/buổi` / `'session'`) trong yêu cầu học (`UC-14`) và ứng tuyển (`UC-15` + `F6`), không tự khôi phục giá Tutor hay tạo giá/đánh giá giả.
4. **Trách nhiệm còn chờ từ DB owner (`Nguyễn Hồ Quang Hiển`) — CHƯA ĐÁNH DẤU HOÀN TẤT**:
   - **PR migration bổ sung (của Hiển, KHÔNG tự viết migration cạnh tranh):** vá mặc định `'session'`, thời lượng `fixed` đồng nhất/`session_minutes IS NOT NULL`, và khớp đơn vị giá ứng tuyển `F6` trong `guard_tuition_application`, đồng thời bảo toàn dữ liệu `'hour'` cũ. *(Khi có PR DB của Hiển, bắt buộc đối chiếu **cả fallback bên trong `publish_tuition_request`** chứ không chỉ `DEFAULT` của cột!)*
   - **Môi trường Preview & Nghiệm thu (`[TEST-PR84]`):** cung cấp URL preview Frontend/Backend cùng `HEAD` PR #84, và bộ tài khoản test thống nhất (**1 Learner xác minh email + 2 Tutor đã duyệt**); mọi yêu cầu học test dùng tiền tố `[TEST-PR84]`.
   - **PR riêng đồng bộ `constitution.md`:** chờ review/vote theo quy trình nhóm.

---

## SQL / RPC Formula Audit Across All 12 Migrations (`20261116090000` .. `20261201090000`)

Đối chiếu theo đúng thứ tự toàn bộ **12 migration** trên `origin/main` (bao gồm `20261126090000`, `20261126091000`, `20261126092000`, `20261128090000_harden_x2_rls_policies.sql`, `20261129100000_tutor_workflow_helpers_gender_and_guard.sql`, `20261129110000_create_insurance_payments_foundation.sql`, `20261130100000_deprecate_tutor_desired_hourly_rate.sql`, `20261201090000_limit_tutor_cv_generations.sql`):

1. **Khớp sẵn & đã được cập nhật qua các migration mới**:
   - `sessions_per_week between 1 and 7` trong `tuition_requests` & `validate_tuition_schedule(p_request)` (`20261126091000`): hỗ trợ từ **1 ngày/tuần**.
   - `tuition_monthly_estimate(p_request)` (`20261126091000`): nhánh `when r.price_unit = 'session' then r.budget * 4 * r.sessions_per_week` khớp hoàn toàn công thức `Q2: B` cho cả `fixed` và `flexible`.
   - `class_engagements.session_duration_minutes` (`20261126092000`): yêu cầu `NOT NULL (1..1440)`, nên bắt buộc `session_minutes` đồng nhất ở cả `fixed` và `flexible` tránh thiếu dữ liệu khi downstream Insurance/`UC-18` tạo engagement.
   - **`20261128090000_harden_x2_rls_policies.sql`**: `slots_read` đã bổ sung `(not r.needs_spec_review and r.status in ('available', 'in_trial'))`; `applications_insert` đã thêm `and not needs_spec_review`; `get_released_engagement_contact()` đã chặn rò rỉ PII khi engagement `'cancelled'`; bổ sung admin SELECT policies qua `is_current_user_admin()`.
   - **`20261129100000` & `20261130100000` (Tutor public view)**: `public.public_tutors` đã có `approved_gender` nhưng đã bỏ `hourly_rate_vnd`; không làm đổi schema `tuition_requests` hay `class_applications`.
   - **`20261129110000` (Insurance/Payments)**: bổ sung `recruitment_paused_at` và hạ tầng thanh toán/gắn kết downstream; `class_engagements` giữ contract đọc trạng thái qua `get_released_engagement_contact`.
2. **Khoảng thiếu còn tồn tại sau cả 12 migrations (chưa được DB bảo đảm)**:
   - **Gap 1 — Uniform Fixed Duration & Direct Table Grants**: `validate_tuition_schedule(p_request)` ở nhánh `fixed` mới kiểm `n = r.sessions_per_week`, **chưa kiểm `(end_time - start_time)` bằng nhau giữa các slot** và **chưa bắt buộc `session_minutes IS NOT NULL`**. Vì `authenticated` vẫn còn quyền `GRANT INSERT/UPDATE` trực tiếp trên `tuition_requests` & `availability_slots` (`20261126091000` chưa bị thu hồi ở `20261128090000`), mọi lệnh ghi trực tiếp qua PostgREST bỏ qua FastAPI vẫn lọt vào DB.
   - **Gap 2 — Default `'hour'` Fallback in `publish_tuition_request` & Unchecked `proposed_rate_unit`**: Cột `price_unit`, `proposed_rate_unit` **và cả nhánh fallback `coalesce(..., 'hour')` bên trong hàm `publish_tuition_request`** đang mặc định `'hour'`; trigger `guard_tuition_application` chưa kiểm tra `proposed_rate_unit` khớp `tuition_requests.price_unit` (`'session'` hoặc legacy `'hour'`). *(Phương án đã được DB owner `Nguyễn Hồ Quang Hiển` xác nhận, **chưa có PR / chưa đánh dấu đã triển khai**: sửa fallback trong `publish_tuition_request` thành `coalesce(nullif(trim(p_details->>'price_unit'), ''), 'session')`, vá cột `DEFAULT`, bổ sung test thiếu đơn vị, và bảo toàn dữ liệu `'hour'` cũ; không tự viết migration thay Hiển.)*
   - **Gap 3 — Flexible Window Counting**: `validate_tuition_schedule` nhánh `flexible` dùng `sum(floor(slot_minutes / r.session_minutes)) >= r.sessions_per_week`; FastAPI/UI giữ tương thích RPC nhưng ước tính luôn chỉ tính theo `sessions_per_week`.
   - **Nguyên tắc xử lý & giới hạn của kiểm thử**: FastAPI + Frontend bắt buộc chặn mọi ca vi phạm (`422`) và truyền tường minh `'session'`. Các test trực tiếp Supabase/PGlite (`T008`, `T017`) chỉ dùng để **phát hiện và đo khoảng thiếu**, **không đồng nghĩa lỗ hổng DB đã được khắc phục** — để bảo đảm tuyệt đối ở tầng DB cần phối hợp DB owner (`@nghoquanghien-270206`) bổ sung additive migration hoặc thu hồi direct insert/update ở pha sau.

---

## Separation: Feature Gate vs Module Blockers vs Owner-Blocked Work

> **Phân biệt bắt buộc**: **Constitution Gate (`T001`) hiện đang CHẶN toàn bộ việc triển khai code (`WP-1` đến `WP-4`)**; các cột bên dưới phân biệt phần tự chủ kỹ thuật *sau khi `T001` được tháo* với các phần vẫn bị chặn thêm bởi hợp đồng ngoài.

| Work Package | Prerequisite Gates | Blocking Dependency / Owner |
|---|---|---|
| **WP-1: Core Learner Request Flow (`UC-14`)** (`/requests/new`, `POST /api/requests`, `by-publication`, in-memory 3-step draft, uniform `session_minutes`, `>= 1` day/week `fixed`/`flexible`, `price_unit='session'`, Landing cleanup) | **Chờ Gate chung `T001`**. Sau khi `T001` được chốt → triển khai độc lập trên `origin/main` | **Nhóm (`>= 3/4`)**: sửa/đồng bộ Constitution Principles II & V (`T001`) |
| **WP-2: Open Class Discovery, Apply & Candidate Selection (`UC-15`, `UC-16`)** (`/classes`, `/classes/[id]`, `/requests`, `/requests/[id]/applications`, `/applications`, public/private field separation, match target class `price_unit` on apply per confirmed `F6`) | **Chờ Gate chung `T001`**. Sau khi `T001` được chốt → triển khai độc lập trên `origin/main` | **Nhóm (`T001`)** (Sửa Constitution Principles II & V; `F6` đã được Anh Võ chốt giữ đơn vị ứng tuyển khớp đơn vị lớp) |
| **WP-3: Tutor Directory Shell, Prototype Filters & Honest Fallbacks (`UC-12`, `UC-13`)** (`/tutors`, `/tutors/[id]`, `profile_id` vs `account_id`, single `<main>`, `grade_level`/`teaching_area`/`school`/alias normalization, `10`/page + URL/scroll sync, `Chưa có đánh giá xác thực`, `Đăng yêu cầu học` CTA) | **Code/DB contract đã sẵn trên `origin/main` (`1a9c626`)**; Gate chung `T001` vẫn chi phối DoD/merge | **Kế thừa PR #68 đã merge trên `main`** (chỉnh chung `/tutors` & `routers/tutor_profiles.py`, không tạo bản cạnh tranh; không hiện giá vì `20261130100000` đã bỏ `hourly_rate_vnd`) |
| **WP-4A: Gender Filter & Display (`UC-12`, `UC-13`)** | **[ĐÃ MỞ KHÓA Ở MỨC DB/API]** (`20261129100000` đã merge lên `main`, `GET /api/tutors` + UI đã nối `approved_gender`); Gate `T001` vẫn chi phối merge | Cần rà nhãn `"Chưa cung cấp"` / `prefer_not_to_say` và bổ sung test unit/RTL/PGlite (`T045`) |
| **WP-4B: Filter & Sort by Tutor Pricing (`UC-12`, `UC-13`)** | **[SUPERSEDED / DROPPED BY SCOPE DECISION `2026-12-02`]** | **Resolved without implementation (`F1` replaced):** Bỏ yêu cầu lọc/sắp xếp theo giá Tutor trong `UC-12`/`UC-13` và không bổ sung lại giá/thời lượng định giá vào `public_tutors` (thống nhất với `20261130100000`). |

### Điều kiện chính xác để bắt đầu `M1` (`UC-14` Đăng & quản lý yêu cầu học)

1. **KHÔNG phụ thuộc Tutor Search (`M4`)**: `M1` (`UC-14`: `/requests/new`, `/requests`, `POST /api/requests`, `GET /api/requests/mine`, `by-publication`, `close`) chạy hoàn toàn trên nền tảng Auth + Shared UI + SQL Tuition đã có sẵn trên `origin/main`, nên **KHÔNG** bị chặn bởi PR #68, `approved_gender`, hay hợp đồng `Học phí/buổi` + `Thời lượng/buổi` của hồ sơ Tutor (`F1`).
2. **Điều kiện bắt buộc để mở khóa `M1`**:
   - **Tháo Gate chung `T001` (Constitution)**: Nhóm thảo luận Scrum, đạt tối thiểu `3/4` phiếu tán thành PR sửa `.specify/memory/constitution.md` (Principles II, IV, V & Financial Policies §3 theo bản đề xuất ở trên) kèm `>= 1` approving peer review comment và merge bản sửa constitution.
   - *(Lưu ý bổ sung cho riêng bước kiểm thử thật `Tier 3` của `M1`)*: Chỉ chạy ghi lên Supabase dev chung khi nhóm & DB owner thống nhất tài khoản và quy trình dọn dữ liệu test (`F5`); kiểm thử Unit/Contract (`Tier 1`) và PGlite RLS replay (`Tier 2`) chạy cục bộ độc lập không cần ghi lên DB dev chung.

---

## Project Structure

### Documentation (this feature)
```text
src/specs/005-tuition-request-search/
├── spec.md                              # Feature specification (clarified)
├── checklists/requirements.md           # Spec quality checklist (16/16 complete)
├── plan.md                              # This file
├── research.md                          # Architecture, PR #68 audit, billing unit & SQL gap research
├── data-model.md                        # Entities, identity rules, Q1:B/Q2:B/Q3:A invariants
├── quickstart.md                        # Verification tiers & end-to-end test scenarios
└── contracts/
    ├── README.md
    ├── tuition-api.json                 # FastAPI OpenAPI / JSON Schema contract
    └── frontend-routes-and-ui.md        # Routes, PR #68 reconciliation, copy & layout contract
```

### Target Source Footprint (No changes created yet in Plan phase)
- **Backend (`src/backend/`)**: New routers/schemas/services for `requests` (`UC-14`/`UC-16`), `classes` & `applications` (`UC-15`), plus reconciled `tutor_profiles` / `tutors` router (`UC-12`/`UC-13`) preserving `httpx.AsyncClient` + forwarded JWT + existing `dependencies/auth.py`.
- **Frontend (`src/frontend/src/`)**: Reuses `Header.tsx`, `navigation.ts` (synced active links), `layout.tsx`, `SignInRequired.tsx`, `PrivateArea.tsx`, `Dialog.tsx`; minimal edit on `app/page.tsx` removing `Đặt học thử`; new pages under `app/classes/*`, `app/requests/*`, `app/applications/*`, and reconciled `app/tutors/*` (fixing nested `<main>` if PR #68 merges).

---

## Testable Implementation Milestones

1. **M1 — Foundation & Request Creation (`UC-14`, First Verifiable Vertical Slice)**:
   - Backend `POST /api/requests` with `price_unit='session'`, uniform `session_minutes` validator, and explicit `publish_tuition_request` call.
   - Frontend `/requests/new` 3-step in-memory wizard + `/requests` read list + minimal Landing CTA cleanup.
   - **Verify**: Tier 1 unit/component tests (`fixed` 1 day/week pass, unequal `fixed` slots `422` fail, 4-week estimate label) + Tier 2 PGlite RLS replay on `publish_tuition_request`.
2. **M2 — Tutor Discovery of Classes & Application Flow (`UC-15`)**:
   - Backend `GET /api/classes`, `GET /api/classes/{id}`, `POST /api/classes/{id}/apply` (`proposed_rate_unit` strictly matches target class `price_unit`: `'session'` for `'session'` classes, `'hour'` for legacy `'hour'` classes per confirmed `F6`), `GET /api/applications/mine`, `DELETE /api/applications/{id}`.
   - Frontend `/classes`, `/classes/[id]`, `/applications` rendering `Học phí/buổi`, `Thời lượng/buổi`, 4-week estimate disclaimer, and read-only legacy `'hour'` badges (`₫/giờ`, never auto-closed/converted).
   - **Verify**: Tier 1 unit tests (including `422` cross-unit rejection) + Tier 2 PGlite replay for `guard_tuition_application` & `withdraw_tuition_application`.
3. **M3 — Candidate Review, Selection & Close (`UC-16`)**:
   - Backend `GET /api/requests/mine`, `PATCH /api/requests/{id}/close`, `GET /api/requests/{id}/applications`, `POST /api/requests/{id}/select`.
   - Frontend `/requests/[id]/applications` confirmation modal (`Dialog.tsx`), keeping reserve `'pending'`, emitting `candidate_selected` event, and displaying released contact / downstream engagement status read-only via `get_released_engagement_contact` (`UC-17a` Thông báo lịch học & `UC-18` tạo `class_engagements`/thanh toán đều do module của Hiền phụ trách; Tuition chỉ hiển thị trạng thái, bàn giao khi đủ điều kiện và đọc trạng thái ngoài để cập nhật UI).
   - **Verify**: Tier 1 + Tier 2 PGlite cross-user RLS negative tests + verification of `applications_one_active_candidate`, `tuition_request_events` (`candidate_selected`), and read-only `get_released_engagement_contact` isolation; Tier 3 live verification cho `M1–M3` chạy tách biệt khỏi `M4`/PR #68 **chỉ sau khi** nhóm/DB owner thống nhất quy ước tài khoản & dữ liệu test trên Supabase dev chung.
4. **M4 — Public Tutor Search & Detail Reconciliation (`UC-12`, `UC-13` non-rate)**:
   - Inherit merged PR #68 on `origin/main` (`1a9c626`): fix nested `<main>`, synchronize subject/area normalization (`TP. Thủ Đức` / `Thủ Đức`), wire `grade_level`/`teaching_area`/`school` & `approved_gender` parity (already exposed by `20261129100000`), URL filter/scroll preservation (`10`/page), `Chưa có đánh giá xác thực`, and `Đăng yêu cầu học` CTA.
   - Tutor pricing filter/sort/display (`T046`/`F1`) is **dropped by the `2026-12-02` scope decision** (not restored to `public_tutors`, matching `20261130100000`); never synthesize rates or reviews.
   - **Verify**: Tier 1 + Tier 2 + Tier 3 live/preview non-rate check for `/tutors` & `/tutors/[id]` once Hiển confirms preview URLs/SHAs, and visually compare with `prototype_tuition_request_search.html`.

---

## Notes Before Entering Implementation (Constitution & External Dependencies)

1. **Governance Alignment (Constitution PR Pending Team Review)**: Nhóm chưa phê duyệt đồng bộ **Principle II** (`>= 1` day/week) và **Principle V** (bỏ trial slot booking trong hệ thống) trong `constitution.md`; PR riêng đồng bộ `constitution.md` vẫn đi theo quy trình review/vote của nhóm (`>= 3/4` phiếu).
2. **PR Sync & Anti-Duplication Check**: Đã merge `origin/main` (`77d486e`, đã bao gồm PR #68, PR #64/#81, PR #69/#78, PR #76, PR #77/#79/#82) vào `feat/pa4-tuition-vo-clean` (`1a9c626`, Draft PR `#84`); toàn bộ cập nhật `UC-12`/`UC-13` chỉnh trực tiếp trên bộ `/tutors` & `routers/tutor_profiles.py` dùng chung, tuyệt đối không tạo bộ cạnh tranh.
3. **Finalized `UC-12`/`UC-13` Pricing Scope Decision (`2026-12-02`, Replacing `F1`)**: `PR #76` + `20261130100000` đã gỡ `hourly_rate_vnd` khỏi `public.public_tutors`. Anh Võ chốt **bỏ yêu cầu lọc/sắp xếp theo giá Tutor trong `UC-12`/`UC-13`** và **không** bổ sung lại giá/thời lượng định giá vào `public_tutors` (`T046` đóng theo hướng thay đổi phạm vi, không triển khai tính năng lọc giá).
4. **Confirmed Legacy `'hour'` Class Application Rule (`F6`)**: Đã chốt giữ giá theo buổi trong yêu cầu học (`UC-14`) và ứng tuyển (`UC-15`), trong đó giá đề xuất khi ứng tuyển bắt buộc khớp `price_unit` đã lưu của lớp (lớp `'hour'` dùng `'hour'`, lớp `'session'` dùng `'session'`), không tự quy đổi ngầm và không tự động đóng lớp `'hour'` cũ.
5. **Hiển's Pending Deliverables & Live Test Protocol (`[TEST-PR84]`, NOT Completed)**: Không viết migration cạnh tranh với DB owner; chờ Hiển hoàn tất: (a) PR migration bổ sung *(đã xác nhận phương án nhưng PR chưa được cung cấp — chưa triển khai)*: sửa fallback trong `publish_tuition_request` thành `coalesce(nullif(trim(p_details->>'price_unit'), ''), 'session')`, cập nhật cột `DEFAULT`, thời lượng `fixed`, khớp đơn vị `F6` trong `guard_tuition_application`, bổ sung test thiếu đơn vị, đồng thời bảo toàn `'hour'` cũ, (b) preview frontend/backend cùng `HEAD` PR #84, và (c) bộ tài khoản test gồm **1 Learner xác minh email + 2 Tutor đã duyệt** với quy ước tiền tố `[TEST-PR84]` (không tự tạo tài khoản hay xóa dữ liệu dev). Chưa chạy luồng ghi thật cho tới khi các điều kiện này sẵn sàng.
6. **CORS `allow_methods` in `src/backend/main.py`**: Đã cấu hình gồm `"DELETE"` trên nhánh tích hợp (`1a9c626`), hỗ trợ `DELETE /api/applications/{id}` của `UC-15`.

## Complexity Tracking

No extra architecture layers, draft tables, or custom auth subsystems introduced; complexity remains constrained within the existing Next.js → FastAPI → Supabase stack.
