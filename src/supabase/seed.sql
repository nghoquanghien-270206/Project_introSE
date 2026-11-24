-- LOCAL / disposable test database only. Fictional users, no real credentials.
-- Replay after all migrations; do not run as a production data backfill.
begin;
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('a1111111-1111-4111-8111-111111111111','learner.one@example.test',now(),'{"display_name":"Người học mẫu"}'),
 ('a2222222-2222-4222-8222-222222222222','learner.two@example.test',now(),'{"display_name":"Người học khác"}'),
 ('b1111111-1111-4111-8111-111111111111','tutor.one@example.test',now(),'{"display_name":"Gia sư mẫu A"}'),
 ('b2222222-2222-4222-8222-222222222222','tutor.two@example.test',now(),'{"display_name":"Gia sư mẫu B"}'),
 ('b3333333-3333-4333-8333-333333333333','applicant@example.test',now(),'{"display_name":"Ứng viên chưa duyệt"}')
on conflict(id) do nothing;
update public.profiles set display_name='Người học mẫu',active_role='learner'
 where id in ('a1111111-1111-4111-8111-111111111111','a2222222-2222-4222-8222-222222222222');
update public.profiles set is_tutor=true,active_role='tutor',display_name='Gia sư đã xác minh'
 where id in ('b1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222');

-- Prices below 100k are valid. Multi-subject Grade 6, adult English, unequal
-- fixed durations, and the same two weekly lessons priced hourly/per session.
insert into public.tuition_requests(id,user_id,title,subject,additional_subjects,grade,budget,price_unit,
 schedule_type,sessions_per_week,session_minutes,learning_mode,public_street,district,student_information,tutor_requirements,student_notes)
values
 ('c1111111-1111-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111',
  'Củng cố Toán và Tiếng Anh lớp 6','Toán',array['Tiếng Anh'],'grade_6',80000,'session','fixed',1,null,
  'in_person','Nguyễn Văn Cừ','Quận 5','Học sinh lớp 6','Kiên nhẫn, giảng rõ','Củng cố kiến thức nền tảng'),
 ('c2222222-2222-4222-8222-222222222222','a2222222-2222-4222-8222-222222222222',
  'Tiếng Anh giao tiếp cho người đi làm','Tiếng Anh','{}','other',150000,'hour','flexible',2,90,
  'online','','','Người đi làm','Kinh nghiệm tiếng Anh công sở','Tự tin thuyết trình và trao đổi công việc'),
 ('c3333333-3333-4333-8333-333333333333','a1111111-1111-4111-8111-111111111111',
  'Toán lớp 12 tính học phí theo giờ','Toán','{}','grade_12',200000,'hour','fixed',2,null,
  'online','','','','','Luyện đề THPT'),
 ('c4444444-4444-4444-8444-444444444444','a1111111-1111-4111-8111-111111111111',
  'Toán lớp 12 tính học phí theo buổi','Toán','{}','grade_12',200000,'session','fixed',2,null,
  'online','','','','','Ôn tập kiến thức'),
 ('c5555555-5555-4555-8555-555555555555','a1111111-1111-4111-8111-111111111111',
  'Vật lý với thời lượng từng buổi khác nhau','Vật lý','{}','grade_11',200000,'hour','fixed',2,null,
  'in_person','Lý Thường Kiệt','Quận 10','','','Luyện giải bài tập')
on conflict(id) do nothing;
insert into public.tuition_request_private_details(request_id,full_address) values
 ('c1111111-1111-4111-8111-111111111111','Số nhà mẫu PRIVATE-101, Nguyễn Văn Cừ, Quận 5'),
 ('c5555555-5555-4555-8555-555555555555','Căn hộ mẫu PRIVATE-505, Lý Thường Kiệt, Quận 10')
on conflict(request_id) do nothing;
insert into public.availability_slots(request_id,day_of_week,start_time,end_time) values
 ('c1111111-1111-4111-8111-111111111111','monday','18:00','19:30'),
 ('c2222222-2222-4222-8222-222222222222','monday','18:00','21:00'),
 ('c2222222-2222-4222-8222-222222222222','wednesday','18:00','21:00'),
 ('c2222222-2222-4222-8222-222222222222','friday','18:00','21:00'),
 ('c3333333-3333-4333-8333-333333333333','tuesday','18:30','20:30'),
 ('c3333333-3333-4333-8333-333333333333','thursday','18:30','20:30'),
 ('c4444444-4444-4444-8444-444444444444','tuesday','18:30','20:30'),
 ('c4444444-4444-4444-8444-444444444444','thursday','18:30','20:30'),
 ('c5555555-5555-4555-8555-555555555555','tuesday','17:00','18:00'),
 ('c5555555-5555-4555-8555-555555555555','saturday','14:00','16:30')
on conflict do nothing;
insert into public.class_applications(request_id,tutor_id,proposed_rate,proposed_rate_unit,note) values
 ('c1111111-1111-4111-8111-111111111111','b1111111-1111-4111-8111-111111111111',80000,'session','Có kinh nghiệm kèm lớp 6'),
 ('c1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222',90000,'session','Có thể dạy theo lịch mong muốn')
on conflict(request_id,tutor_id) do nothing;
-- Demonstrate SELECTED, not trial/assignment; reserves stay pending.
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select public.select_tuition_candidate(id) from public.class_applications
 where request_id='c1111111-1111-4111-8111-111111111111' and tutor_id='b1111111-1111-4111-8111-111111111111';
commit;
