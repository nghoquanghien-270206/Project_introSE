# Tasks: Bookings, 30-Day Insurance & AI Tools (Thúy Hiền)

**Feature**: `004-bookings-insurance`  
**Status**: Ready for Peer Review  

---

## Phase 1: Database & Backend Integration (FastAPI + Supabase)

- [x] **[BE-001]** Pure rules bảo hiểm 30 ngày (`insurance.py`) và unit tests (`test_insurance.py`).
- [x] **[BE-002]** Kết nối `routers/schedule_report.py` với Supabase PostgREST (`public.schedule_reports`).
- [x] **[BE-003]** Kết nối `routers/insurance.py` với Supabase PostgREST (`class_engagements`, `support_tickets`, `insurance_claims`, RPC `get_released_engagement_contact`).
- [x] **[BE-004]** Kết nối `routers/ai_assistant.py` với `public.public_tutors` (UC-24) và `public.tutor_profiles` / `public.tutor_applications` + `public.tutor_ai_cv_generations` (UC-25 tạo ảnh CV không cần nhập tay).

## Phase 2: Specs, Prototypes & Screenshots

- [x] **[DOC-001]** Cập nhật đặc tả `docs/analysis-and-design/ai_tutor_cv_specifications.md` (UC-25 lấy dữ liệu từ module Nhân, xuất ảnh CV, chỉ hiển thị ở giao diện Gia sư).
- [x] **[DOC-002]** Cập nhật `docs/analysis-and-design/prototype-ai-tutor-cv.html` và chụp lại toàn bộ ảnh trong `docs/images/ai-tutor-cv/`.

## Phase 3: Frontend Integration (Next.js 15)

- [x] **[FE-001]** Gỡ link AI CV khỏi `AiAssistantLauncher.tsx` (chỉ giữ Trợ lý tìm gia sư cho Người học/Khách).
- [x] **[FE-002]** Gắn nút **Tạo ảnh CV bằng AI** vào `TutorProfileWorkspace.tsx` (`/tutor/profile`), chỉ hiển thị khi `mode === "tutor"`.
- [x] **[FE-003]** Cập nhật `/tutor/ai-cv/page.tsx`: Chặn/ẩn ở chế độ Người học; ở chế độ Gia sư tự động lấy dữ liệu hồ sơ từ API của Nhân, sinh ảnh CV trực quan trên Canvas và cho tải xuống file PNG.

## Phase 4: Verification

- [x] **[QA-001]** Chạy unit test Backend (`test_insurance.py`, `test_schedule_report.py`, `test_ai_assistant.py` -> 11/11 PASS).
- [x] **[QA-002]** Kiểm tra `npx tsc --noEmit` Frontend và mở trực tiếp các trang trên `http://localhost:3000` để người dùng review trước khi push `main`.
