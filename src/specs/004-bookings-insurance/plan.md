# Architecture & Implementation Plan: Bookings, 30-Day Insurance & AI Tools

**Feature**: `004-bookings-insurance` | **Module**: Functional Group 3 & AI Tools (Thúy Hiền)  
**Target Codebase**: FastAPI (`src/backend`) & Next.js 15 (`src/frontend`)  
**Database**: Supabase PostgreSQL (`tutor_profiles`, `tutor_applications`, `tutor_ai_cv_generations`, `class_engagements`, `schedule_reports`, `insurance_claims`, `support_tickets`, `public_tutors`, `get_released_engagement_contact`)

---

## 1. Technical Stack & Database Integration

- **Backend**: Python 3.12, FastAPI, Pydantic v2, `httpx.AsyncClient` (`request.app.state.supabase`) with user JWT (`Authorization: Bearer <access_token>`).
  - `POST /api/schedule-reports` & `GET /api/schedule-reports/{engagement_id}`: Đọc/ghi trực tiếp vào bảng `public.schedule_reports` với RLS theo `class_engagements`.
  - `POST /api/insurance/estimate`, `POST /api/insurance/claims`, `GET /api/insurance/claims/{engagement_id}`, `GET /api/insurance/engagements/{engagement_id}/released-contact`: Đọc `class_engagements`, gọi RPC `public.get_released_engagement_contact`, tạo `support_tickets` và đọc `insurance_claims` từ Supabase.
  - `POST /api/ai/tutor-search`: Truy vấn danh sách gia sư đã xác minh từ `public.public_tutors` kết hợp trích xuất tiêu chí ngôn ngữ tự nhiên.
  - `POST /api/ai/tutor-cv/generate`: Đọc trực tiếp dữ liệu hồ sơ gia sư từ `public.tutor_profiles` / `public.tutor_applications` (module Trọng Nhân, loại trừ PII nhạy cảm), ghi log vào `public.tutor_ai_cv_generations`, trả về cấu trúc tạo ảnh CV.
- **Frontend**: Next.js 15 (App Router), React 19, Tailwind CSS, Lucide Icons, HTML5 Canvas PNG export.
  - `/tutor/schedule-report`: Giao diện báo lịch học (UC-17a).
  - `/tutor/insurance`: Giao diện quản lý giao dịch & bảo hiểm 30 ngày (UC-18, UC-19, UC-21).
  - `/ai-assistant` & `AiAssistantLauncher`: Trợ lý tìm gia sư cho Khách/Người học (không hiển thị nút AI CV).
  - `/tutor/profile` (`TutorProfileWorkspace.tsx`) & `/tutor/ai-cv`: Nút **Tạo ảnh CV bằng AI** chỉ hiển thị khi `mode === "tutor"`, tự động đồng bộ thông tin từ hồ sơ của Nhân để xuất ảnh PNG CV.
