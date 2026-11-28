# Architecture & Implementation Plan: Bookings & 30-Day Insurance

**Feature**: `004-bookings-insurance` | **Module**: Functional Group 3 (Thúy Hiền)  
**Target Codebase**: FastAPI (`src/backend`) & Next.js 15 (`src/frontend`)  
**Database**: Supabase PostgreSQL (`class_engagements`, `schedule_reports`, `insurance_claims`, `support_tickets`, `arbitration_decisions`, `payouts`)

---

## 1. Technical Stack & Architecture

- **Backend**: Python 3.12, FastAPI, Pydantic v2.
  - Endpoints:
    - `POST /api/schedule-reports`: Báo lịch học tuần và/hoặc thời gian học thử.
    - `GET /api/schedule-reports/{engagement_id}`: Lấy lịch học đã báo cáo.
    - `POST /api/insurance/estimate`: Tính ước lượng số tiền hoàn phí bảo hiểm thuần túy theo công thức.
    - `POST /api/insurance/claims`: Nộp yêu cầu bồi hoàn bảo hiểm và tạo ticket hỗ trợ.
    - `GET /api/insurance/claims/{engagement_id}`: Xem chi tiết yêu cầu bảo hiểm và trạng thái duyệt.
    - `GET /api/engagements/{engagement_id}/released-contact`: Giải phóng thông tin liên hệ học viên sau khi đối soát thành công.
- **Frontend**: Next.js 15 (App Router), React 19, Tailwind CSS, Lucide Icons, Shadcn UI patterns.
  - `src/frontend/src/app/tutor/schedule-report/page.tsx`: Giao diện báo cáo lịch học (UC-17a) hỗ trợ lớp linh hoạt (chọn thứ trong tuần) và lớp trả sau (chọn ngày/giờ học thử).
  - `src/frontend/src/app/tutor/insurance/page.tsx`: Giao diện quản lý phí nhận lớp, theo dõi thời hạn bảo hiểm 30 ngày, công cụ tính tiền hoàn và form nộp yêu cầu bồi hoàn bảo hiểm (UC-18, UC-19, UC-21).
