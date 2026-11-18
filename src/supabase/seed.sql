-- Seed Data: TutorBridge Tuition Requests, Availability Slots & Candidate Applications
-- Designed for PA3 Testing & Table Editor Verification
-- Author: Ức Nguyễn Anh Võ | Reviewer: Nguyễn Trần Trọng Nhân

begin;

-- 1. Insert Mock Users into auth.users (if not already present)
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
values
  -- Learners
  ('a1111111-1111-4111-8111-111111111111', 'parent.lan@example.com', now(), '{"display_name": "Nguyễn Thị Lan"}'),
  ('a2222222-2222-4222-8222-222222222222', 'student.long@example.com', now(), '{"display_name": "Đỗ Hoàng Long"}'),
  -- Verified Tutors
  ('b1111111-1111-4111-8111-111111111111', 'tutor.vana@example.com', now(), '{"display_name": "Nguyễn Văn A"}'),
  ('b2222222-2222-4222-8222-222222222222', 'tutor.thib@example.com', now(), '{"display_name": "Trần Thị B"}'),
  ('b3333333-3333-4333-8333-333333333333', 'tutor.hoangc@example.com', now(), '{"display_name": "Lê Hoàng C"}')
on conflict (id) do nothing;

-- 2. Update/Upsert corresponding profiles
-- Note: is_parent = true for all profiles to satisfy profiles check constraint and permit switching to learner mode
insert into public.profiles (id, display_name, contact_phone, avatar_url, is_parent, is_tutor, is_admin, active_role)
values
  ('a1111111-1111-4111-8111-111111111111', 'Chị Lan (Phụ huynh bé Hoàng)', '0901234567', '', true, false, false, 'learner'),
  ('a2222222-2222-4222-8222-222222222222', 'Học viên Hoàng Long', '0912345678', '', true, false, false, 'learner'),
  ('b1111111-1111-4111-8111-111111111111', 'Nguyễn Văn A (HCMUS)', '0987654321', '', true, true, false, 'tutor'),
  ('b2222222-2222-4222-8222-222222222222', 'Trần Thị B (FTU)', '0976543210', '', true, true, false, 'tutor'),
  ('b3333333-3333-4333-8333-333333333333', 'Lê Hoàng C (HCMUT)', '0965432109', '', true, true, false, 'tutor')
on conflict (id) do update set
  display_name = excluded.display_name,
  is_parent = excluded.is_parent,
  is_tutor = excluded.is_tutor,
  active_role = excluded.active_role;

-- 3. Insert 5 Mock Tuition Requests
insert into public.tuition_requests (
  id, user_id, title, subject, grade, budget, learning_mode, location, status, sessions_per_week, student_notes
) values
  (
    'c1111111-1111-4111-8111-111111111111',
    'a1111111-1111-4111-8111-111111111111',
    'Tìm gia sư Toán 12 - Luyện thi tốt nghiệp THPT và Đại học',
    'Toán học',
    'Lớp 12',
    200000,
    'in_person',
    'Phường 4, Quận 5, TP.HCM',
    'in_trial',
    2,
    'Con đang yếu phần Hình học không gian và Tích phân, cần gia sư kiên nhẫn giảng kỹ bản chất để đạt mục tiêu 8.5+.'
  ),
  (
    'c2222222-2222-4222-8222-222222222222',
    'a1111111-1111-4111-8111-111111111111',
    'Kèm Tiếng Anh Giao tiếp & Luyện thi IELTS mục tiêu 6.5+',
    'Tiếng Anh',
    'IELTS / Sinh viên',
    250000,
    'online',
    'Học Online qua Google Meet',
    'available',
    3,
    'Tập trung luyện Speaking phản xạ và Writing Task 2. Ưu tiên gia sư Ngoại Thương có chứng chỉ 7.5+.'
  ),
  (
    'c3333333-3333-4333-8333-333333333333',
    'a2222222-2222-4222-8222-222222222222',
    'Cần gia sư Vật lý 10 kèm nâng cao và bồi dưỡng trường chuyên',
    'Vật lý',
    'Lớp 10',
    220000,
    'in_person',
    'Phường 14, Quận 10, TP.HCM',
    'available',
    2,
    'Em muốn theo khối A1 thi Bách Khoa, cần củng cố phương pháp giải nhanh phần Cơ học và Động học.'
  ),
  (
    'c4444444-4444-4444-8444-444444444444',
    'a1111111-1111-4111-8111-111111111111',
    'Tìm gia sư kèm Hóa học 9 ôn thi tuyển sinh vào lớp 10 công lập',
    'Hóa học',
    'Lớp 9',
    180000,
    'in_person',
    'Phường Linh Trung, TP. Thủ Đức',
    'available',
    2,
    'Cháu mất gốc phương trình hóa học hữu cơ và bài toán nồng độ mol. Cần dạy từ căn bản.'
  ),
  (
    'c5555555-5555-4555-8555-555555555555',
    'a2222222-2222-4222-8222-222222222222',
    'Kèm Ngữ văn 11 rèn kỹ năng viết văn nghị luận xã hội và văn học',
    'Ngữ văn',
    'Lớp 11',
    200000,
    'in_person',
    'Phường Tân Định, Quận 1, TP.HCM',
    'available',
    2,
    'Học sinh viết văn chưa có chiều sâu lập luận. Cần gia sư hỗ trợ mở rộng vốn từ và bố cục bài viết.'
  )
on conflict (id) do nothing;

-- 4a. Insert 7-Day Availability Slots for the Requests (Enforcing Minimum 2 Days Rule)
insert into public.availability_slots (request_id, day_of_week, shift, start_time, end_time)
values
  -- Class 1 (Toán 12): 4 distinct days (Tue, Thu, Sat, Sun)
  ('c1111111-1111-4111-8111-111111111111', 'tuesday', 'evening', '18:30:00', '20:30:00'),
  ('c1111111-1111-4111-8111-111111111111', 'thursday', 'evening', '18:30:00', '20:30:00'),
  ('c1111111-1111-4111-8111-111111111111', 'saturday', 'morning', '09:00:00', '11:00:00'),
  ('c1111111-1111-4111-8111-111111111111', 'sunday', 'morning', '09:00:00', '11:00:00'),

  -- Class 2 (Tiếng Anh IELTS): 3 distinct days (Mon, Wed, Fri)
  ('c2222222-2222-4222-8222-222222222222', 'monday', 'evening', '19:00:00', '21:00:00'),
  ('c2222222-2222-4222-8222-222222222222', 'wednesday', 'evening', '19:00:00', '21:00:00'),
  ('c2222222-2222-4222-8222-222222222222', 'friday', 'evening', '19:00:00', '21:00:00'),

  -- Class 3 (Vật lý 10): 2 distinct days (Sat, Sun)
  ('c3333333-3333-4333-8333-333333333333', 'saturday', 'afternoon', '14:30:00', '16:30:00'),
  ('c3333333-3333-4333-8333-333333333333', 'sunday', 'morning', '08:30:00', '10:30:00'),

  -- Class 4 (Hóa học 9): 2 distinct days (Wed, Sat)
  ('c4444444-4444-4444-8444-444444444444', 'wednesday', 'evening', '18:00:00', '20:00:00'),
  ('c4444444-4444-4444-8444-444444444444', 'saturday', 'afternoon', '15:00:00', '17:00:00'),

  -- Class 5 (Ngữ văn 11): 2 distinct days (Sat, Sun)
  ('c5555555-5555-4555-8555-555555555555', 'saturday', 'morning', '09:00:00', '11:00:00'),
  ('c5555555-5555-4555-8555-555555555555', 'sunday', 'afternoon', '14:00:00', '16:00:00')
on conflict do nothing;

-- 4b. Insert Tutor Availability Slots (Verified Tutors A & B)
insert into public.availability_slots (tutor_id, day_of_week, shift, start_time, end_time)
values
  ('b1111111-1111-4111-8111-111111111111', 'monday', 'evening', '18:00:00', '21:00:00'),
  ('b1111111-1111-4111-8111-111111111111', 'wednesday', 'evening', '18:00:00', '21:00:00'),
  ('b2222222-2222-4222-8222-222222222222', 'tuesday', 'evening', '19:00:00', '21:00:00'),
  ('b2222222-2222-4222-8222-222222222222', 'thursday', 'evening', '19:00:00', '21:00:00')
on conflict do nothing;

-- 5. Insert Mock Candidate Applications for Class 1 (Illustrating Trial Reserve Protocol)
insert into public.class_applications (request_id, tutor_id, proposed_hourly_rate, note, status)
values
  -- Candidate 1: Selected for trial
  (
    'c1111111-1111-4111-8111-111111111111',
    'b1111111-1111-4111-8111-111111111111',
    180000,
    'Em là sinh viên năm 3 khoa Toán Tin ĐH KHTN. Em từng kèm 4 học sinh lớp 12 đậu NV1 ĐHQG.',
    'trial_scheduled'
  ),
  -- Candidate 2: Preserved in reserve (Pending)
  (
    'c1111111-1111-4111-8111-111111111111',
    'b2222222-2222-4222-8222-222222222222',
    220000,
    'Em có phương pháp tóm tắt công thức trọng tâm và luyện đề theo ma trận của Bộ GD&ĐT.',
    'pending'
  ),
  -- Candidate 3: Preserved in reserve (Pending)
  (
    'c1111111-1111-4111-8111-111111111111',
    'b3333333-3333-4333-8333-333333333333',
    200000,
    'Em từng đạt giải Ba HSG Toán cấp Tỉnh, nhận dạy nhiệt tình kèm bài tập về nhà mỗi buổi.',
    'pending'
  )
on conflict (request_id, tutor_id) do nothing;

commit;
