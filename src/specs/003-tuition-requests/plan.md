# Technical Implementation Plan: Tuition Request & Search

- **Feature**: `003-tuition-requests` (Phân hệ 3 - Sàn yêu cầu tìm gia sư & Lịch rảnh)
- **Author**: Ức Nguyễn Anh Võ
- **Reviewer**: Nguyễn Trần Trọng Nhân
- **Status**: Ready for Verification

---

## 1. Architecture & Component Decomposition

Hệ thống được xây dựng trên nền **Next.js 15 (App Router)** và **Tailwind CSS**, tích hợp trực tiếp với tầng cơ sở dữ liệu Supabase PostgreSQL:

```
[Trang Tìm gia sư (/tutors)]
       |
       +---> [SearchFilterBar] (Lọc từ khóa, môn, quận, giá, hình thức)
       +---> [TutorCardGrid] (Danh sách thẻ gia sư chuẩn giao diện)
       +---> [TutorDetailModal] (Xem hồ sơ & minh chứng xác minh)
       +---> [TrialBookingModal] (Đặt lịch học thử khớp ca rảnh)

[Trang Đăng yêu cầu (/requests/new)]
       |
       +---> [TuitionRequestForm] (Form max-width 720px chuẩn UI/UX)
                 |
                 +---> [WeeklyAvailabilityGrid] (Ma trận 7x3 ca rảnh)

[Trang Bảng tin lớp (/requests)]
       |
       +---> Danh sách các lớp học đang mở tuyển
       +---> Modal ứng tuyển nhận lớp cho gia sư
```

---

## 2. Database Schema Mapping (Supabase PostgreSQL)

Module sử dụng 3 bảng dữ liệu chính đã được triển khai trong bản migration `20261116110000_create_tuition_requests_and_availability.sql`:

1. **`public.tuition_requests`**:
   - `id`: UUID (Khóa chính).
   - `user_id`: UUID trỏ tới `public.profiles(id)` (Khóa ngoại).
   - `title`: VARCHAR (Tiêu đề yêu cầu).
   - `subject`, `grade`: VARCHAR (Môn học và Khối lớp).
   - `budget`: NUMERIC (Học phí, ràng buộc `budget >= 100000`).
   - `learning_mode`: VARCHAR (`offline` / `online`).
   - `location`: VARCHAR (Quận/Địa chỉ).
   - `status`: VARCHAR (`open`, `in_trial`, `assigned`, `closed`, `cancelled`).
   - `sessions_per_week`: INTEGER.
   - `student_notes`: TEXT.

2. **`public.availability_slots`**:
   - `id`: UUID.
   - `request_id`: UUID liên kết lớp học (hoặc `tutor_id` liên kết hồ sơ gia sư).
   - `day_of_week`: SMALLINT (0: CN, 1: T2, ..., 6: T7).
   - `shift`: VARCHAR (`morning`, `afternoon`, `evening`).
   - `start_time`, `end_time`: TIME.

3. **`public.class_applications`**:
   - `id`: UUID.
   - `request_id`: UUID liên kết lớp học.
   - `tutor_id`: UUID trỏ tới `public.profiles(id)`.
   - `status`: VARCHAR (`pending`, `trial_scheduled`, `assigned`, `closed_unselected`, `withdrawn`).
   - `proposed_slot_id`: UUID (Ca đề xuất dạy thử).
   - `cover_note`: TEXT (Lời nhắn ứng tuyển).

---

## 3. UI/UX Standards Compliance

- **Container**: Max width 1.200px trên Desktop, gutter 24px Desktop, 16px Mobile.
- **Form**: Max width 720px, canh giữa màn hình.
- **Color tokens**: Kế thừa trực tiếp biến CSS `--paper: #fbf4e8`, `--ink: #1d2943`, `--accent: #214aa5`, `--gold-line: #d5bf87`.
- **Định dạng tiếng Việt**: Tiền tệ `200.000 ₫/buổi`, ngày giờ `DD/MM/YYYY`, thời gian 24h.
- **States**: Đầy đủ Ready, Loading, Empty, Error có nút Retry.
