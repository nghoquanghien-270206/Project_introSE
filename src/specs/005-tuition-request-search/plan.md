# Implementation Plan: Tuition Request & Tutor Search (`005-tuition-request-search`)

**Branch**: `feat/pa4-tuition-vo-clean` (base `origin/main` `eae10c3`) | **Spec**: [spec.md](./spec.md)  
**Supporting Artifacts**: [research.md](./research.md) | [data-model.md](./data-model.md) | [contracts/README.md](./contracts/README.md) | [contracts/tuition-api.json](./contracts/tuition-api.json) | [contracts/frontend-routes-and-ui.md](./contracts/frontend-routes-and-ui.md) | [quickstart.md](./quickstart.md)

---

## Summary

Triển khai luồng web end-to-end cho **Tuition Request & Tutor Search (`UC-12`–`UC-16`)** trên kiến trúc **Next.js 15 → FastAPI (`httpx.AsyncClient` + forwarded user JWT) → Supabase RLS/RPC**, tái sử dụng Auth và Shared UI nền tảng trên `origin/main`, bám sát các quyết định đã Clarify:

- **Đơn vị học phí theo buổi (`Học phí/buổi`) & Q3: A + `F6`**: Mọi Tuition Request mới (`UC-14`) ghi rõ `price_unit = "session"`. Dữ liệu cũ `'hour'` (lớp legacy và `public_tutors.hourly_rate_vnd`) được đọc và hiển thị nguyên trạng (`₫/giờ`), không tự quy đổi, không trộn đơn vị khi lọc/sắp xếp, và không tự động đóng lớp `'hour'` cũ; khi gia sư ứng tuyển kèm giá đề xuất (`UC-15`), `proposed_rate_unit` **bắt buộc khớp đơn vị đã lưu của lớp** (lớp `'hour'` dùng `'hour'`, lớp `'session'` dùng `'session'`).
- **Thời lượng đồng nhất (`Q1: B`)**: Tất cả buổi chính thức trong cùng một yêu cầu có cùng `session_minutes` (`Thời lượng/buổi`), kể cả khi `Lịch cố định` khác ngày hoặc khác giờ bắt đầu; từ chối lịch cố định có thời lượng giữa các buổi không đều; luôn hiển thị đồng thời `Học phí/buổi` và `Thời lượng/buổi`.
- **Ước tính 4 tuần & lọc trực tiếp (`Q2: B`)**: `ước tính 4 tuần = Học phí/buổi × sessions_per_week × 4` cho cả `fixed` và `flexible` (không đếm các khoảng rảnh chọn thêm trong `flexible` thành buổi phải trả tiền), gắn nhãn rõ là **ước tính**, và lọc Tutor trực tiếp theo **`Học phí/buổi`** (không giả định `8 buổi/tháng` hoặc mốc `150.000`/`250.000`).
- **Quyết định phạm vi & luồng khác giữ nguyên**: Lịch chính thức `fixed`/`flexible` từ `1` ngày/tuần; không nhập lịch rảnh học thử và không chọn/xác nhận slot học thử trong hệ thống; nháp form 3 bước chỉ giữ trong bộ nhớ UI (không bảng/RPC nháp server); không làm module `UC-23` reviews hay tạo đánh giá giả; không mở rộng sang `UC-11` (View Calendar); không tự sửa phí, thanh toán hay quyền mở thông tin liên hệ.

---

## Technical Context

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS (`src/frontend/src/`). Reuses `AuthContext`, `lib/supabase.ts`, `authReturn.ts`, `accountMutation.ts`, `middleware.ts`, `Header.tsx`, `navigation.ts`, `layout.tsx`, `globals.css`, `tailwind.config.ts`, `SignInRequired.tsx`, `PrivateArea.tsx`, and `components/ui/Dialog.tsx`.
- **Backend**: Python FastAPI (`src/backend/`) using `dependencies/auth.py` and `httpx.AsyncClient` forwarding authenticated Bearer JWTs directly to Supabase PostgREST/RPCs with anon/publishable key (no `service_role` in backend runtime).
- **Database**: Shared Supabase migrations (`20261126090000_create_tutor_foundation.sql`, `20261126091000_create_tuition_foundation.sql`, `20261126092000_create_insurance_and_notifications_foundation.sql`, `20261128090000_harden_x2_rls_policies.sql`). Feature must NOT modify shared DB, run unapproved migrations, or write `tutor_applications` private reads.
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

## Shared UI & Tutor PR Audit (`git fetch origin` 2026-11-30)

1. **`origin/fix/shared-ui-ux-guidelines` (`771695c`)**: **ĐÃ MERGE** vào `origin/main` (`eae10c3`, PR #71). `Header.tsx`, `navigation.ts`, `layout.tsx`, `globals.css`, `tailwind.config.ts`, `SignInRequired.tsx`, `PrivateArea.tsx`, `Dialog.tsx` đã sẵn sàng tái sử dụng trực tiếp.
2. **Nhánh docs Shared UI mới — `origin/docs/pa4-shared-ui-tutor-schedule-and-motion`** (**CHƯA MERGE** vào `origin/main`):
   - Đề xuất đổi nhãn nav của riêng Tutor Mode từ `"Lịch học"` → `"Lịch dạy"` (`navigation.ts` sẽ sync ở PR code riêng) và bổ sung motion tokens `--motion-fast` (`150ms`), `--motion-base` (`200ms`), `--motion-slow` (`280ms`), `--ease-standard` + `@media (prefers-reduced-motion: reduce)` trong `shared-ui-ux-guidelines.md`. Không làm đổi nhãn nav của Learner hay mục `Bảng tin lớp` / `Ứng tuyển của tôi`.
3. **Tutor PR #68 — `origin/feat/tutor-onboarding-academic-verify-schedule` (`eced9d5`; `origin/pr-68` ở `3ed2d39`)**: **CHƯA MERGE** vào `origin/main`.
   - **0 thay đổi** ở `Header.tsx`, `navigation.ts`, `globals.css`, `layout.tsx`, `tailwind.config.ts`, hoặc `components/ui/`.
   - **Các file trùng lặp với `005-tuition-request-search`**:
     - Backend: `src/backend/main.py` (mount `tutor_profiles_router`), `src/backend/routers/tutor_profiles.py`, `src/backend/schemas/tutor_profiles.py`, `src/backend/services/tutor_profiles.py`.
     - Frontend: `src/frontend/src/app/tutors/page.tsx`, `src/frontend/src/app/tutors/[id]/page.tsx`, `src/frontend/src/components/tutors/PublicTutorDirectory.tsx`, `src/frontend/src/components/tutors/PublicTutorDetail.tsx`, `src/frontend/src/lib/tutors/api.ts`, `src/frontend/src/lib/tutors/types.ts`.
     - DB Migration: `src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql` (thêm `approved_gender` vào `public.public_tutors`, vẫn chỉ có `hourly_rate_vnd`).
   - **Các endpoint trùng trên router `/api/tutors`** (`routers/tutor_profiles.py`):
     - `GET /api/tutors` (`PublicTutorListResponse`)
     - `GET /api/tutors/{profile_id}` (`PublicTutorSummary`)
     - *(Cùng nhóm onboarding/schedule/admin của Nhân: `/credentials/upload`, `/credentials/{credential_id}/signed-url`, `/credentials/{credential_id}/deactivate`, `/applications`, `/verification-status`, `/operations/{operation_id}`, `/me/profile`, `/me/profile/save`, `/me/revisions/current/credentials`, `/me/schedule`, `/admin/*` — không chạm tới hoặc mở rộng sang `UC-11`.)*
   - **Lỗi lồng `<main>` ở PR #68**: `tutors/page.tsx` và `tutors/[id]/page.tsx` của PR #68 đang render `<main>` bên trong root `layout.tsx` (vi phạm `shared-ui-ux-guidelines.md` §4).
4. **Nhánh docs Tutor mới — `origin/docs/pa4-tutor-spec-remove-rate-gencv` (`F1` đã chốt giữ)**:
   - Nhánh docs chưa merge của Nhân đề xuất **gỡ bỏ hoàn toàn** `Học phí mong muốn` (`₫/giờ`) khỏi `UC-07`–`UC-10` và hoãn cập nhật `PublicTutorDirectory` / `PublicTutorDetail` / `hourly_rate_vnd`.
   - **Quyết định của Anh Võ (`F1`)**: **Giữ** yêu cầu lọc/sắp xếp/hiển thị gia sư theo **`Học phí/buổi` kèm `Thời lượng/buổi`** cho `UC-12`/`UC-13`, không bỏ theo nhánh docs chưa merge của Nhân và không đổi nhãn/quy đổi ngầm `hourly_rate_vnd`. Trạng thái hiện tại: **Anh Võ đã chọn giữ; chờ xác nhận hợp đồng liên module** từ Nhân / chủ DB.
5. **Đề xuất phân công phối hợp PR #68 & các điểm cần Nhân xác nhận *(CHƯA ĐƯỢC NHÂN XÁC NHẬN)***:
   - **Đề xuất phân công của Anh Võ**: Nhân phụ trách dữ liệu Tutor, onboarding và xét duyệt (`UC-07`–`UC-10`); Anh Võ kế thừa bộ `/tutors` của PR #68 để hoàn thiện tìm kiếm và giao diện theo prototype trên **một** bộ trang/API duy nhất (không tạo hai bộ cạnh tranh).
   - **File giao nhau với PR #68**: `src/backend/main.py`, `src/backend/routers/tutor_profiles.py` (`GET /api/tutors`, `GET /api/tutors/{profile_id}`), `src/backend/schemas/tutor_profiles.py`, `src/backend/services/tutor_profiles.py`, `src/frontend/src/app/tutors/page.tsx`, `src/frontend/src/app/tutors/[id]/page.tsx`, `src/frontend/src/components/tutors/PublicTutorDirectory.tsx`, `src/frontend/src/components/tutors/PublicTutorDetail.tsx`, `src/frontend/src/lib/tutors/api.ts`, `src/frontend/src/lib/tutors/types.ts`, và `src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql`.
   - **3 điểm cần Nhân xác nhận trước khi sửa các file giao nhau**:
     1. **Giá/buổi & Thời lượng/buổi công khai**: cấu trúc `session_rate_vnd` + `session_minutes` + `rate_unit` trên `tutor_profiles` / `public.public_tutors`, quy tắc hiển thị và xử lý hồ sơ thiếu giá theo buổi.
     2. **Gender công khai**: thời điểm merge `approved_gender` (`20261129100000`) lên `origin/main` và quy ước xử lý `prefer_not_to_say` / `null`.
     3. **Quyền chỉnh sửa file PR #68**: đồng thuận cho phép nhánh Tuition kế thừa/chỉnh trực tiếp bộ file `/tutors` và `routers/tutor_profiles.py` (bao gồm sửa lỗi nested `<main>` trên `app/tutors/page.tsx` và `app/tutors/[id]/page.tsx`).
6. **Giới hạn kiểm chứng remote**: `git fetch origin` đã cập nhật các ref tới `origin/main` (`eae10c3`), `origin/feat/tutor-onboarding-academic-verify-schedule` (`eced9d5`) và hai nhánh `docs/pa4-*` mới; chưa có `gh` CLI nên trạng thái mở/đóng/review chi tiết trên GitHub Web UI (số PR, reviewer approvals mới nhất) chưa kiểm tra được trực tiếp.

---

## SQL / RPC Formula Audit Across All Migrations (`20261116090000` .. `20261129090000`)

Đối chiếu theo đúng thứ tự toàn bộ 8 migration trên `origin/main` (trọng tâm `20261126090000`, `20261126091000`, `20261126092000` và `20261128090000_harden_x2_rls_policies.sql`):

1. **Khớp sẵn & đã được siết ở các migration sau**:
   - `sessions_per_week between 1 and 7` trong `tuition_requests` & `validate_tuition_schedule(p_request)` (`20261126091000`): hỗ trợ từ **1 ngày/tuần**.
   - `tuition_monthly_estimate(p_request)` (`20261126091000`): nhánh `when r.price_unit = 'session' then r.budget * 4 * r.sessions_per_week` khớp hoàn toàn công thức `Q2: B` cho cả `fixed` và `flexible`.
   - `class_engagements.session_duration_minutes` (`20261126092000`): yêu cầu `NOT NULL (1..1440)`, nên bắt buộc `session_minutes` đồng nhất ở cả `fixed` và `flexible` tránh thiếu dữ liệu khi downstream Insurance/`UC-18` tạo engagement.
   - **`20261128090000_harden_x2_rls_policies.sql` (đã vá từ migration nền)**: `slots_read` đã bổ sung `(not r.needs_spec_review and r.status in ('available', 'in_trial'))`; `applications_insert` đã thêm `and not needs_spec_review`; `get_released_engagement_contact()` đã chặn rò rỉ PII khi engagement `'cancelled'`; bổ sung admin SELECT policies qua `is_current_user_admin()`.
2. **Khoảng thiếu còn tồn tại sau cả 8 migrations (chưa được DB bảo đảm)**:
   - **Gap 1 — Uniform Fixed Duration & Direct Table Grants**: `validate_tuition_schedule(p_request)` ở nhánh `fixed` mới kiểm `n = r.sessions_per_week`, **chưa kiểm `(end_time - start_time)` bằng nhau giữa các slot** và **chưa bắt buộc `session_minutes IS NOT NULL`**. Vì `authenticated` vẫn còn quyền `GRANT INSERT/UPDATE` trực tiếp trên `tuition_requests` & `availability_slots` (`20261126091000` chưa bị thu hồi ở `20261128090000`), mọi lệnh ghi trực tiếp qua PostgREST bỏ qua FastAPI vẫn lọt vào DB.
   - **Gap 2 — Default `'hour'` & Unchecked `proposed_rate_unit`**: Cột `price_unit`, `proposed_rate_unit` và hàm `publish_tuition_request` đang `default 'hour'` / `coalesce(..., 'hour')`; trigger `guard_tuition_application` không kiểm tra `proposed_rate_unit` có khớp `tuition_requests.price_unit` hay `'session'`.
   - **Gap 3 — Flexible Window Counting**: `validate_tuition_schedule` nhánh `flexible` dùng `sum(floor(slot_minutes / r.session_minutes)) >= r.sessions_per_week`; FastAPI/UI giữ tương thích RPC nhưng ước tính luôn chỉ tính theo `sessions_per_week`.
   - **Nguyên tắc xử lý & giới hạn của kiểm thử**: FastAPI + Frontend bắt buộc chặn mọi ca vi phạm (`422`) và truyền tường minh `'session'`. Các test trực tiếp Supabase/PGlite (`T008`, `T017`) chỉ dùng để **phát hiện và đo khoảng thiếu**, **không đồng nghĩa lỗ hổng DB đã được khắc phục** — để bảo đảm tuyệt đối ở tầng DB cần phối hợp DB owner (`@nghoquanghien-270206`) bổ sung additive migration hoặc thu hồi direct insert/update ở pha sau.

---

## Separation: Feature Gate vs Module Blockers vs Owner-Blocked Work

> **Phân biệt bắt buộc**: **Constitution Gate (`T001`) hiện đang CHẶN toàn bộ việc triển khai code (`WP-1` đến `WP-4`)**; các cột bên dưới phân biệt phần tự chủ kỹ thuật *sau khi `T001` được tháo* với các phần vẫn bị chặn thêm bởi hợp đồng ngoài.

| Work Package | Prerequisite Gates | Blocking Dependency / Owner |
|---|---|---|
| **WP-1: Core Learner Request Flow (`UC-14`)** (`/requests/new`, `POST /api/requests`, `by-publication`, in-memory 3-step draft, uniform `session_minutes`, `>= 1` day/week `fixed`/`flexible`, `price_unit='session'`, Landing cleanup) | **Chờ Gate chung `T001`**. Sau khi `T001` được chốt → triển khai độc lập trên `origin/main` | **Nhóm (`>= 3/4`)**: sửa/đồng bộ Constitution Principles II & V (`T001`) |
| **WP-2: Open Class Discovery, Apply & Candidate Selection (`UC-15`, `UC-16`)** (`/classes`, `/classes/[id]`, `/requests`, `/requests/[id]/applications`, `/applications`, public/private field separation, match target class `price_unit` on apply per confirmed `F6`) | **Chờ Gate chung `T001`**. Sau khi `T001` được chốt → triển khai độc lập trên `origin/main` | **Nhóm (`T001`)** (Sửa Constitution Principles II & V; `F6` đã được Anh Võ chốt giữ đơn vị ứng tuyển khớp đơn vị lớp) |
| **WP-3: Tutor Directory Shell & Honest Fallbacks (`UC-12`, `UC-13`)** (`/tutors`, `/tutors/[id]`, `profile_id` vs `account_id`, single `<main>`, `Chưa có đánh giá xác thực`, `₫/giờ` cho `hourly_rate_vnd`) | **Chờ Gate chung `T001`** + xác nhận đề xuất kế thừa PR #68 | **Nhân**: xác nhận đề xuất phân công của Anh Võ cho phép kế thừa/chỉnh sửa chung bộ file PR #68 (`app/tutors/*`, `routers/tutor_profiles.py`), chưa tự sửa trước khi chốt |
| **WP-4A: Gender Filter & Display (`UC-12`, `UC-13`)** | **Chờ Gate `T001`** + **[BLOCKED]** merge `approved_gender` | **Nhân / DB owner**: xác nhận hợp đồng & merge Migration #9 (`20261129100000`) đưa `approved_gender` lên `public.public_tutors` |
| **WP-4B: Filter & Sort by `Học phí/buổi` kèm `Thời lượng/buổi` (`UC-12`, `UC-13`)** | **Chờ Gate `T001`** + **[BLOCKED — `F1`: Anh Võ đã chọn giữ]** | **Nhân / DB owner**: xác nhận hợp đồng liên module & migration bổ sung `session_rate_vnd` + `session_minutes` công khai trên `public.public_tutors` (không bỏ theo nhánh docs chưa merge, không quy đổi `hourly_rate_vnd`) |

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
   - Frontend `/requests/[id]/applications` confirmation modal (`Dialog.tsx`), keeping reserve `'pending'`, emitting `candidate_selected` event, and displaying released contact / downstream engagement status read-only via `get_released_engagement_contact` (class_engagements creation remains downstream in Insurance/`UC-18`).
   - **Verify**: Tier 1 + Tier 2 PGlite cross-user RLS negative tests + verification of `applications_one_active_candidate`, `tuition_request_events` (`candidate_selected`), and read-only `get_released_engagement_contact` isolation; Tier 3 live verification cho `M1–M3` chạy tách biệt khỏi `M4`/PR #68 **chỉ sau khi** nhóm/DB owner thống nhất quy ước tài khoản & dữ liệu test trên Supabase dev chung.
4. **M4 — Public Tutor Search & Detail Reconciliation (`UC-12`, `UC-13`)**:
   - Reconcile with PR #68 merge state on `origin/main` (fix nested `<main>`, synchronize subject/area normalization, add `grade`/`school` query params).
   - Keep `[BLOCKED]` filters (`gender`, `min_session_rate_vnd`/`max_session_rate_vnd`) gated behind external Tutor/Product/DB resolution; show honest `₫/giờ` (or unrated) fallbacks without conversion.
   - **Verify**: Tier 1 + Tier 2 + Tier 3 live Supabase check riêng cho `/tutors` & `/tutors/[id]` và đối chiếu giao diện với `prototype_tuition_request_search.html`.

---

## Notes Before Entering Implementation (Constitution & External Dependencies)

1. **Governance Alignment (Constitution Gate STILL `FAIL / BLOCKED`)**: Nhóm chưa phê duyệt đồng bộ **Principle II** (`>= 1` day/week) và **Principle V** (bỏ trial slot booking trong hệ thống) trong `constitution.md`; toàn bộ bước viết code bị chặn bởi gate chung `T001` cho tới khi nhóm thống nhất sửa `constitution.md`.
2. **PR Sync & Anti-Duplication Check**: Đã chạy `git fetch origin` ngày `2026-11-30`; cần phối hợp với Nhân để thống nhất merge/kế thừa PR #68 (`app/tutors/*`, `routers/tutor_profiles.py`) trước khi đụng vào `UC-12`/`UC-13`, tuyệt đối không tạo bộ `/tutors` hoặc `/api/tutors` thứ hai cạnh tranh.
3. **Cross-Module Confirmation for Tutor `Học phí/buổi` + `Thời lượng/buổi` & `Gender` (`F1` Kept by Anh Võ, Still Blocked Externally)**: Anh Võ đã chốt **giữ** lọc/sắp xếp/hiển thị `Học phí/buổi` kèm `Thời lượng/buổi` trên `UC-12`/`UC-13` (không bỏ theo nhánh docs chưa merge của Nhân và không quy đổi `hourly_rate_vnd`); hiện vẫn **chờ xác nhận hợp đồng liên module** từ Nhân / DB owner cho `session_rate_vnd` + `session_minutes` và `approved_gender` (`20261129100000`) trên `public.public_tutors`.
4. **Confirmed Legacy `'hour'` Class Application Rule (`F6`)**: Đã chốt: giá đề xuất khi ứng tuyển dùng đúng `price_unit` đã lưu của lớp (lớp `'hour'` dùng `'hour'`, lớp `'session'` dùng `'session'`), không tự quy đổi ngầm và không tự động đóng lớp `'hour'` cũ.
5. **Shared Dev Supabase Test Protocol (`F5`)**: Không tự ý tạo tài khoản Auth hay ghi dữ liệu test lên Supabase dev chung trong Tier 3 cho tới khi nhóm & DB owner thống nhất tài khoản dùng test, phạm vi cô lập và cơ chế dọn dữ liệu; kết quả Mock (`httpx.MockTransport` / RTL) và PGlite không được tính là kiểm chứng Supabase thật.
6. **CORS `allow_methods` in `src/backend/main.py`**: Hiện `origin/main` chỉ cấu hình `["GET", "PATCH", "POST", "OPTIONS"]`; cần bổ sung `"DELETE"` (hoặc dùng endpoint `POST` withdraw) khi triển khai `UC-15` rút đơn.

## Complexity Tracking

No extra architecture layers, draft tables, or custom auth subsystems introduced; complexity remains constrained within the existing Next.js → FastAPI → Supabase stack.
