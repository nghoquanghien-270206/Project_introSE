# Tasks: Bookings & 30-Day Insurance (Thúy Hiền)

**Feature**: `004-bookings-insurance`  
**Status**: Completed  

---

## Phase 1: Backend Implementation (FastAPI)

- [x] **[BE-001]** Xây dựng pure rules & utility tính toán bảo hiểm 30 ngày (`insurance.py`): kiểm tra thời hạn bảo hiểm, làm tròn tiền VND đến hàng nghìn.
- [x] **[BE-002]** Xây dựng Pydantic Schemas cho Schedule Reports và Insurance (`schemas/insurance.py`, `schemas/schedule_report.py`).
- [x] **[BE-003]** Xây dựng router Báo lịch học (`routers/schedule_report.py`) cho UC-17a (POST & GET schedule reports).
- [x] **[BE-004]** Mở rộng router Bảo hiểm (`routers/insurance.py`) hỗ trợ tính estimate, nộp claim (`/api/insurance/claims`), và tra cứu claim.
- [x] **[BE-005]** Đăng ký router mới vào `src/backend/main.py`.
- [x] **[BE-006]** Viết unit tests kiểm thử logic báo lịch và tính bảo hiểm (`tests/test_insurance.py`, `tests/test_schedule_report.py`).

## Phase 2: Frontend Implementation (Next.js 15)

- [x] **[FE-001]** Xây dựng trang Báo lịch học cho Gia sư (`src/frontend/src/app/tutor/schedule-report/page.tsx`) theo prototype UC-17a.
- [x] **[FE-002]** Xây dựng trang Quản lý Giao dịch & Bảo hiểm 30 ngày (`src/frontend/src/app/tutor/insurance/page.tsx`) tích hợp xem chi tiết phí, hạn bảo hiểm, máy tính ước tính hoàn phí và form nộp claim.
- [x] **[FE-003]** Tích hợp điều hướng và liên kết trong menu/header gia sư.

## Phase 3: Verification & Quality Gates

- [x] **[QA-001]** Chạy kiểm thử Backend với `pytest`/`unittest` (7/7 tests PASS).
- [x] **[QA-002]** Kiểm tra build Frontend với `tsc --noEmit` (100% type-safe, 0 errors).
