<div align="center">

  <!-- BADGES (CĂN GIỮA & PHÓNG TO) -->
  <p align="center">
    <img src="https://img.shields.io/badge/HCMUS-FIT%20%7C%2024C02-1b5e20?style=for-the-badge&logo=google-classroom&logoColor=white" alt="HCMUS 24C02" height="34" />
    <img src="https://img.shields.io/badge/Course-Nhập%20môn%20CNPM-0056D2?style=for-the-badge&logo=bookstack&logoColor=white" alt="Intro to SE" height="34" />
    <img src="https://img.shields.io/badge/License-MIT-6f42c1?style=for-the-badge" alt="License" height="34" />
  </p>

  <p align="center">
    <img src="https://img.shields.io/badge/Status-Completed%20(PA1%E2%80%93PA5)-success?style=flat-square&logo=checkmarx&logoColor=white" alt="Project Completed" height="24" />
    <img src="https://img.shields.io/badge/Commits-895-blue?style=flat-square&logo=git&logoColor=white" alt="895 Commits" height="24" />
    <img src="https://img.shields.io/badge/Last%20Updated-20%2F12%2F2026-brightgreen?style=flat-square&logo=github&logoColor=white" alt="Last Updated 20/12/2026" height="24" />
    <img src="https://img.shields.io/badge/Tests-146%2F146%20Pass-success?style=flat-square&logo=checkmarx&logoColor=white" alt="146/146 Manual TCs Pass" height="24" />
  </p>

  <p align="center">
    <img src="https://img.shields.io/badge/Next.js%2015-000000?style=flat-square&logo=next.js&logoColor=white" alt="Next.js 15" height="22" />
    <img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" height="22" />
    <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" height="22" />
    <img src="https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white" alt="Vercel" height="22" />
    <img src="https://img.shields.io/badge/Google%20Gemini%20API-8E75C2?style=flat-square&logo=google-gemini&logoColor=white" alt="Gemini API" height="22" />
    <img src="https://img.shields.io/badge/Google%20Antigravity-4285F4?style=flat-square&logo=google&logoColor=white" alt="Antigravity IDE" height="22" />
  </p>

  <br/>

  <h1>🎓 Tutor Bridge </h1>
  <p><b>Đồ Án Nhập Môn Công Nghệ Phần Mềm – Lớp 24C02 – Nhóm 10</b></p>
  <p><i>Trường Đại học Khoa học Tự nhiên, ĐHQG-HCM – Khoa Công nghệ Thông tin</i></p>

</div>

---

> 📌 **Giai đoạn hoàn thiện:** **Đã hoàn thành toàn bộ dự án (PA01 – PA05)** — Đã chốt code, đồng bộ kiến trúc C4, hoàn tất kiểm thử PA5 (`146/146` Pass), demo sản phẩm cuối kỳ và báo cáo Reflective Report  
> 🕒 **Cập nhật lần cuối:** **15:10 – 20/12/2026**

---

## 💡 GIỚI THIỆU DỰ ÁN (PROJECT OVERVIEW)

**Tutor Bridge** là nền tảng web kết nối trực tiếp giữa phụ huynh, học sinh (người học) và gia sư (sinh viên, giáo viên). Dự án tập trung giải quyết các bài toán thực tế của việc dạy và học thêm hiện nay:

* **Xác thực hồ sơ gia sư:** Kiểm duyệt CCCD 2 mặt cùng thẻ sinh viên, văn bằng hoặc giấy xác nhận giảng dạy/công tác theo từng nhóm ứng viên nhằm đảm bảo thông tin học thuật chính xác, minh bạch, kết hợp cơ chế tạm ngưng/gỡ tạm ngưng (`UC-09.2`) do Quản trị viên kiểm soát.
* **Bảo hiểm lớp học 30 ngày:** Hỗ trợ phương án phí nhận lớp 30% trả trước hoặc 35% trả sau (kèm cọc riêng 100.000đ trong giai đoạn ra mắt) với đối soát chuyển khoản đến qua **SePay** và hoàn tiền/hoàn cọc thủ công minh bạch qua Quản trị viên. Nếu lớp bị dừng sớm trong 30 ngày kể từ buổi học có trả phí đầu tiên, hệ thống tính phí theo số buổi thực dạy và hoàn phần chênh lệch (hoặc hoàn 100% qua trọng tài Admin nếu hủy trước buổi học đầu).
* **Hỗ trợ bằng AI:** Tích hợp **AI Smart Consultant (`UC-24`)** hỗ trợ người học tìm gia sư đã xác minh bằng ngôn ngữ tự nhiên (nhóm gia sư, môn, lớp, khu vực) và giải đáp chính sách nền tảng; cùng **AI Tutor CV Generator (`UC-25`)** giúp gia sư đã xác minh tạo và tải ảnh CV định dạng PNG từ hồ sơ đã duyệt (kèm cơ chế fallback model tự động khi quá tải).
* **Nhắn tin trực tiếp, Đánh giá xác thực & Thông báo kép:** Tích hợp **Direct In-App Messaging (`UC-20`)** qua `FloatingChatDock` và `/messages` (cô lập tuyệt đối Admin theo `NFR-11`), **Verified Ratings & Featured Tutor (`UC-23`)**, đăng ký gia sư trực tiếp riêng tư (`Migration #24`), và **28 mẫu thông báo** (`24` dual-channel In-App Bell + Email `X5` và `4` chỉ In-App cho chat/đánh giá).

---

## 📅 NHẬT KÝ HỌP NHÓM (MEETINGS LOG)

| Buổi | Ngày họp | Nội dung chính | Trạng thái |
| :-: | :-: | :--- | :-: |
| **01** | **15/10/2026** | Xác định chủ đề dự án (Tutor Bridge); phác thảo 8–10 nhóm chức năng, tính năng AI cốt lõi và khảo sát các nền tảng đối thủ tương tự. |  Hoàn thành |
| **02** | **19/10/2026** | Phân chia vai trò (Lead Roles), phân rã task trên Notion; tinh chỉnh lại danh mục tính năng theo góp ý của Giảng viên sau buổi Meeting 1. |  Hoàn thành |
| **03** | **22/10/2026** | Họp tập trung: trao đổi, rà soát đối chiếu và tiếp tục hoàn thiện các task được giao trong PA01. Làm phần review cho sprint hiện tại và planning cho sprint tiếp theo. |  Hoàn thành |
| **04** | **31/10/2026** | **Họp khởi động Sprint 2 (PA02):** Chỉnh lại format bảng phân rã task trên Notion; phân chia và gán chi tiết các task (A1–D2) cho từng thành viên; chính thức bắt đầu thực hiện các hạng mục PA02. |  Hoàn thành |
| **05** | **04/11/2026** | **Họp chuẩn bị báo cáo tiến độ (Giảng viên: Thầy Thanh):** Cả nhóm chuẩn bị nội dung theo yêu cầu (rà soát sơ đồ Use Case, xây dựng đặc tả Use Case, thiết kế UI Prototype ban đầu); hoàn thiện Weekly Report cho Tuần 1 của PA02; hoàn tất và kiểm thử bản Web HTML Prototype tương tác đầy đủ để trình bày trước lớp. |  Hoàn thành |
| **06** | **07/11/2026**  | **Làm việc tập trung cao độ chốt PA02 (Sprint 2):** Cả nhóm làm việc hết công suất trong 2 ca liên tục để hoàn thiện toàn bộ các task (A1–D2), chéo nhau review và merge các Pull Request (`Project Plan`, `Vision Document`, `Spec Kit`), tổng hợp bộ ảnh minh chứng AI & Spec Kit Training, viết báo cáo `PA2 Review`, `PA3 Planning`, `Weekly Report`, trích xuất `Git Log`, xuất PDF và đóng gói nộp bài. |  Hoàn thành |
| **07** | **09/11/2026** | **Họp khởi động sớm Sprint 3 (PA03):** Tổ chức họp chia việc ngay đầu tuần thứ nhất của Sprint; phân rã và giao đầy đủ các task PA03 trên Notion cho 4 thành viên theo từng lát cắt Full-Stack (Spec, Prototype, Database, Frontend, Backend, Verification); thống nhất cấu trúc lại nhánh `main`.|  Hoàn thành |
| **08** | **19/11/2026** | **Họp tháo gỡ vướng mắc UI/UX & Chính sách phí:** Trao đổi, tháo gỡ các bất cập và thống nhất quy định chung về Shared UI/UX Guidelines (PR #30); chuẩn hóa lại phương án tính phí nhận lớp/tiền cọc của gia sư và cơ chế bảo hiểm 30 ngày; các thành viên tiếp tục hoàn thiện task cá nhân và tiến hành review chéo tài liệu/Pull Request cho nhau. |  Hoàn thành |
| **09** | **20/11/2026 – 21/11/2026** | **Họp làm việc tập trung thâu đêm (16:00 20/11 – 05:00 21/11):** Cả nhóm làm việc xuyên đêm cùng nhau, trao đổi trực tiếp, cùng nhau gỡ rối (troubleshooting), review chéo các Pull Request (đặc tả Use Case, UI Prototype, DB migration, backend API), chuẩn hóa dữ liệu và hoàn thiện các hạng mục kỹ thuật cốt lõi cho PA03. | Hoàn thành |
| **10** | **21/11/2026** | **Họp tổng kết và chốt nộp bài PA03 (11:00 – 18:00 21/11):** Cả nhóm tập trung làm việc cùng nhau, cùng nhau gỡ rối các phát sinh phút chót, trao đổi, review PR và check chéo toàn bộ deliverables, nghiệm thu video demo, xuất bản 26 file PDF hoàn chỉnh, kiểm thử gói nộp và chính thức hoàn thành nộp bài PA03. | Hoàn thành |
| **11** | **22/11/2026** | **Họp online khởi động Sprint 4 – PA4 (30 phút):** Chia chi tiết toàn bộ danh mục task PA4 trên Notion cho 4 thành viên (`B1`–`B4`, `C1`–`C4`, `D1`–`D2`, `E1`–`E7`, `F1`–`F4`, `X1`–`X6`) và thống nhất lộ trình hoàn tất các hạng mục chuyển tiếp từ PA3. | Hoàn thành |
| **12** | **28/11/2026** | **Họp offline xử lý task trễ PA3:** Cả nhóm làm việc tập trung trực tiếp để chốt nền tảng database dùng chung (`X1`), rà soát phân quyền RLS (`X2`) và dồn lực hoàn thành các phần hiện thực chuyển tiếp từ PA3 (Tuition Request & Search, Tutor Profile & Schedule, Managing & Insurance). | Hoàn thành |
| **13** | **03/12/2026** | **Họp tập trung triển khai task PA4:** Cả nhóm phối hợp thực hiện và rà soát song song hệ thống sơ đồ kiến trúc C4 (`B1`–`D2`), các gói Spec Kit (`E1`–`E2`), tích hợp 2 tính năng AI (`X3` Chatbot AI, `X4` AI Tutor CV) và đồng bộ tài liệu với source code thực tế. | Hoàn thành |
| **14** | **05/12/2026 – 06/12/2026** | **Họp ngày deadline hoàn thiện, review chéo & quay video PA4 (13:30 05/12 – 01:30 06/12):** Cả nhóm làm việc liên tục để xử lý các lỗi phút chót, review chéo tài liệu và Pull Request cho nhau, quay và nghiệm thu 2 video demo thuyết minh (**Tuition Request & Tutor Search** và **AI Search Assistant**), chốt `Changes.md`, xuất đầy đủ 79 file PDF kèm sơ đồ Mermaid và hoàn tất đóng gói nộp bài PA4. | Hoàn thành |
| **15** | **07/12/2026** | **Họp tập trung rà soát & sửa lỗi tồn đọng sau PA4:** Cả nhóm ngồi làm việc cùng nhau để tổng kiểm tra mã nguồn tích hợp, review chéo Pull Request, điều chỉnh giao diện, đồng bộ tài liệu nền và khắc phục các lỗi còn tồn đọng sau đợt nộp PA4 trước khi chuyển sang giai đoạn kiểm thử PA5. | Hoàn thành |
| **16+** | **08/12/2026 – 20/12/2026** | **Các buổi họp bổ sung trong Sprint 5 (khoảng 2–4 buổi chưa ghi nhận ngày giờ cụ thể):** Trao đổi chốt phạm vi kiểm thử PA5 (`146` test cases), tích hợp các migration cuối (`#23`–`#29`) và thông báo `X5`, review chéo tài liệu kiến trúc C4 (`#152`, `#156`, `#164`, `#165`), chuẩn bị & tập dợt demo 15 phút, tổng hợp Reflective Report (`#166`), AI Usage, Git Log và đóng gói hoàn tất bài nộp cuối kỳ. | Hoàn thành |

---

## 👥 DANH SÁCH THÀNH VIÊN & PHÂN CÔNG VAI TRÒ (GROUP 10)

| STT | Họ và Tên | MSSV | Vai trò chính (Lead Role) | Email | AI Coding Tool |
| :-: | :--- | :-: | :--- | :--- | :---: |
| **1** | **Nguyễn Thúy Hiền** | `24127364` | **Team Leader / PM & BA Lead** | `nthien2433@clc.fitus.edu.vn` | Gemini Pro (Verified) |
| **2** | **Ức Nguyễn Anh Võ** | `24127592` | **Product & Proposal Lead** | `unavo2413@clc.fitus.edu.vn` | Gemini Pro (Verified) |
| **3** | **Nguyễn Hồ Quang Hiển** | `24127366` | **Technical & DevOps Lead** | `nhqhien2429@clc.fitus.edu.vn` | Gemini Pro (Verified) |
| **4** | **Nguyễn Trần Trọng Nhân** | `24127092` | **Research & UI/UX Lead** | `nttnhan2413@clc.fitus.edu.vn` | Gemini Pro (Verified) |

---

## 🛠️ CÔNG NGHỆ & QUY TRÌNH PHÁT TRIỂN (TECH STACK & WORKFLOW)

* **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS.
* **Backend:** Python FastAPI (REST API — `17` routers, `95` HTTP endpoints / `89` OpenAPI paths, `24` services, `12` schemas).
* **Database & BaaS:** Supabase (PostgreSQL — `29` SQL migrations / `33` bảng có bật RLS / `5` public views [`4` `security_barrier` + `1` `security_invoker`] / `3` Storage buckets, Supabase Auth).
* **Notifications & Integrations:** SePay / VietQR (đối soát phí nhận lớp), `28` mẫu thông báo (`24` dual-channel In-App Bell + Email `X5` qua SMTP+STARTTLS / Resend, `4` In-App-only cho chat/đánh giá).
* **Cloud Hosting & Deployment:** Vercel (`tutorbridge-web` & `tutorbridge-api` staging projects) kết nối Supabase (`tutorbridge-pa3-dev`).
* **AI Engine:** Google Gemini API (`UC-24` AI Smart Consultant & `UC-25` AI Tutor CV với model fallback).
* **Spec-Driven Development:** `9` bộ Spec Kit (`001`–`009`) và `constitution.md` trong `src/`.
* **AI Coding Environment:** Google Antigravity IDE (Gemini Pro, gói khuyến mãi 18 tháng Reliance Jio).
* **Quy trình làm việc nhóm:**
  * Áp dụng quy trình Scrum xuyên suốt dự án, mỗi PA tương ứng một Sprint (2 tuần).
  * Làm việc nhóm tập trung trực tiếp 2 buổi/tuần (4 giờ/buổi) để thảo luận, lập trình và rà soát tài liệu.
  * 100% nhiệm vụ được tạo, phân công và theo dõi tiến độ trên Notion.
  * Quy tắc Git: không commit trực tiếp vào `main`; sử dụng nhánh chuyên biệt (`feat/*`, `docs/*`, `fix/*`, `test/*`, `refactor/*`, `chore/*`) và mọi Pull Request phải có ít nhất 1 thành viên review và phê duyệt trước khi merge.

---

## 🗺️ KẾ HOẠCH CÁC GIAI ĐOẠN DỰ ÁN (PROJECT ROADMAP)

Dự án được triển khai theo mô hình Scrum qua 5 Sprints (mỗi Sprint kéo dài 2 tuần, tương ứng 5 Project Assignments của môn học):

- [x] **PA01 – Sprint 1 (12/10/2026 – 24/10/2026): Đề xuất dự án & Thiết lập môi trường** *(Đã hoàn thành)*
  - [x] Đề xuất ý tưởng Tutor Bridge (9 nhóm chức năng, 2 tính năng AI cốt lõi).
  - [x] Khảo sát các nền tảng tương tự (Gia sư Ánh Sao, Gia sư Thành Tài).
  - [x] Thiết lập Team Contract, phân công vai trò, cấu trúc Git repo và xác thực công cụ AI coding.

- [x] **PA02 – Sprint 2 (25/10/2026 – 07/11/2026): Kế hoạch dự án, Vision Document & Khởi tạo Spec Kit** *(Đã hoàn thành)*
  - **1. Hạng mục bắt buộc PA2 (Mandatory PA2 Deliverables):**
    - [x] **Part A – Project Plan:** Giới thiệu dự án, mục tiêu, phạm vi, phân công vai trò, quản lý rủi ro, lịch trình 5 Sprints và kế hoạch 5 bản build (`Build 0` – `Build 4`).
    - [x] **Part B – Vision Document:** Problem Statement, Product Position, Stakeholders, so sánh đối thủ, mô tả 9 nhóm chức năng, sơ đồ Mermaid Workflow và 17 Non-Functional Requirements.
    - [x] **Part C – Spec Kit Initialization:** Khởi tạo Spec Kit trong thư mục `/src`, thiết lập `constitution.md` và hoàn thành khóa tự học YouTube tutorial cho cả 4 thành viên.
    - [x] **Part D – AI Usage Report & Weekly Report:** Ghi nhận toàn bộ lịch sử prompt AI, biên bản họp Scrum, báo cáo `PA2 Review`, `PA3 Planning`, `Git Log` và ảnh chụp bảng Notion.
  - **2. Công việc làm thêm trong Sprint 2 (Extra Work We Did in Sprint 2):**
    - [x] **Reviewed Use Cases:** Rà soát lại toàn bộ các Use Cases từ PA1 để đảm bảo tính hợp lý và đồng bộ.
    - [x] **Wrote Basic Use Case Drafts:** Viết nháp kịch bản các bước tương tác của người học và gia sư trên hệ thống.
    - [x] **Built an Interactive HTML Prototype (`Build 0`):** Xây dựng bản mẫu HTML tương tác hoàn chỉnh để kiểm thử luồng màn hình và báo cáo với Giảng viên.

- [x] **PA03 – Sprint 3 (08/11/2026 – 21/11/2026): Use-Case Modeling, UI Prototype & Hiện thực cốt lõi (`Build 1 – Alpha`)** *(Đã hoàn thành)*
  - **1. Hạng mục bắt buộc PA3 (Mandatory PA3 Deliverables):**
    - [x] **Part A – Revised Project Plan:** Cập nhật kế hoạch dự án và lịch trình theo góp ý của TA, kèm file `Changes.md`.
    - [x] **Part B – Detailed Vision Document:** Cập nhật yêu cầu sản phẩm và phân tích đối thủ trong file `Changes.md`.
    - [x] **Part C – Use-Case Model:** Vẽ sơ đồ Use Case bằng Mermaid bao phủ toàn bộ tính năng hệ thống và ma trận phân quyền.
    - [x] **Part D – Use-Case Specification & UI Prototype:** Viết đặc tả chi tiết 4 nhóm Use Case (Authentication, Insurance, Tutor Profile/Schedule, Tuition Request Search) và bộ 5 HTML UI Prototype tương tác kèm Shared UI/UX Guidelines.
    - [x] **Part E – Implement 1 Functional Group using Spec Kit:** Hiện thực full-stack nhóm chức năng **Authentication & Hiển thị trang chủ** (Home Page, Header điều hướng, Guest & Role views), quay video demo YouTube có thuyết minh (voice) và nộp code kèm các file Spec Kit (`plan.md`, `research.md`, `data-model.md`, `spec.md`, `tasks.md`, `quickstart.md`, API contracts).
    - [x] **Part F – AI Usage Report & Weekly Report:** Ghi chép biên bản họp Scrum Sprint 3, Weekly Report và báo cáo sử dụng công cụ AI.
  - **2. Công việc làm thêm hoàn thành trong Sprint 3 (Extra Work Completed in Sprint 3):**
    - [x] **Shared UI/UX Design System:** Xây dựng hệ thống component dùng chung, bảng màu chuẩn, typography và prototype tương tác chung cho toàn nhóm (`share-ui-ux-guidelines/`).
    - [x] **System Integration & Build 1 Stabilization:** Tích hợp bộ khung giao diện đa chức năng, cấu hình Next.js 15 & FastAPI, đảm bảo 0 lỗi build (11 static pages compiled thành công).

- [x] **PA04 – Sprint 4 (22/11/2026 – 05/12/2026): Kiến trúc phần mềm C4, Triển khai Staging & Hiện thực Full-Stack / AI (`Build 2 – Beta`)** *(Đã hoàn thành)*
  - **1. Hạng mục bắt buộc PA4 (Mandatory PA4 Deliverables):**
    - [x] **Part A – Revised Use-Case Model, Specifications & `Changes.md`:** Cập nhật toàn bộ Use-Case Model, Vision Document, Constitution `v1.1.0`, Project Plan, các bộ đặc tả & HTML prototype (gồm bổ sung `UC-17`/`17b`/`17c`, `UC-09.2`, `UC-20`, `UC-23`, `UC-24`, `UC-25`) và hợp nhất đầy đủ `Changes.md` (Sections A–M) so với mốc PA3.
    - [x] **Part B – System Context Architecture (`B1`–`B4`):** Kiểm kê thực tế Frontend, Backend/DB/Auth/Storage, Cloud/Dịch vụ ngoài và vẽ sơ đồ C4 Level 1 System Context bằng Mermaid.
    - [x] **Part C – Container & Component Diagrams (`C1`–`C4`):** Vẽ sơ đồ C4 Level 2 Container và ghép 2 sơ đồ C4 Level 3 (Frontend & Backend) đồng bộ 100% với code thực tế bằng Mermaid.
    - [x] **Part D – Deployment Diagram & Verification (`D1`–`D2`):** Biểu diễn kiến trúc triển khai thực tế trên 2 project Vercel (`tutorbridge-web`, `tutorbridge-api`) & Supabase và đối chiếu bản staging đang chạy.
    - [x] **Part E – Implement Functional Groups via Spec Kit:** Hiện thực Full-Stack kèm 5 gói Spec Kit (`001`–`005`) và 43 file test tự động cho Tuition Request & Search (`UC-12`–`UC-16` chuyển quyền chọn gia sư sang Admin), Tutor Onboarding/Verification/Suspension/Schedule (`UC-07`–`UC-11`, `UC-09.2`), Managing & 30-Day Insurance (`UC-17a`–`UC-22`, `UC-22 -> UC-09.2`) và nộp 2 video demo thuyết minh (**Tuition Request & Tutor Search** và **AI Search Assistant**).
    - [x] **Part F – AI Usage Report, Weekly Scrum Reports & Git Log:** Hoàn thiện nhật ký sử dụng AI của cả 4 thành viên (`20` minh chứng), báo cáo Scrum Tuần 1–2, `PA4 Review`, `PA5 Planning`, `Git Log` và ảnh chụp tiến độ bảng Notion.
  - **2. Hạng mục tích hợp & chuyển tiếp hoàn thành trong Sprint 4 (Completed Carryover & Extra Tasks):**
    - [x] **Shared Database Schema (`X1`) & RLS Audit (`X2`):** Hoàn thiện chuỗi `16` SQL migrations (`26` base tables, `3` views, `3` Storage buckets) kèm kiểm định phân quyền RLS và `6` bộ test PGlite.
    - [x] **AI Smart Search Assistant (`X3` – `UC-24`):** Tích hợp Chatbot AI tư vấn tìm gia sư không thiên vị & giải đáp chính sách nền tảng với guardrail lọc PII và chặn câu hỏi ngoài phạm vi.
    - [x] **AI Tutor CV Generator (`X4` – `UC-25`):** Tích hợp công cụ tạo ảnh CV định dạng PNG từ hồ sơ gia sư đã duyệt với giới hạn 3 lần tạo thành công theo 3 bố cục khác nhau.
    - [x] **Cloud Staging Setup:** Triển khai và kết nối bản staging trên Vercel (`tutorbridge-web`, `tutorbridge-api`) và Supabase (`tutorbridge-pa3-dev`).

- [x] **PA05 – Sprint 5 (06/12/2026 – 20/12/2026): Kiểm thử toàn diện, Báo cáo tổng kết & Live Demo (`Build 3 RC & Build 4 Final`)** *(Đã hoàn thành)*
  - **1. Hạng mục bắt buộc PA5 (Mandatory PA5 Deliverables):**
    - [x] **Part A – Test Plan & Test Cases:** Hoàn thiện Master Test Plan (`docs/test/test-plan.md`), rà soát/tinh chỉnh test cases từ Spec Kit (`001`–`009`), viết và chạy thực tế **`146/146` test cases Pass** (`UC-02`, `UC-20`, `UC-07`, `UC-09`, `UC-24`, `UC-14`–`UC-16`, `UC-18`, `UC-19`, `UC-25`, `UC-17` & `X6`) kèm bảng Defect/Bug Report chi tiết.
    - [x] **Part B – Final Product Live Demo:** Demo trực tiếp toàn bộ website TutorBridge hoàn chỉnh trong 15 phút trên lớp (giới thiệu, 3 luồng demo thực tế và Technical Overview kiến trúc C4 + Spec Kit) với sự tham gia của cả 4 thành viên.
    - [x] **Part C – Reflective Report:** Hoàn tất và merge báo cáo tổng kết `docs/management/reflective_report.md` (PR `#166`) gồm Team Experience, Spec Kit Experience, AI Tools Usage, SDLC Feedback và đóng góp cá nhân của cả 4 thành viên.
    - [x] **Part D – Final Submission:** Đồng bộ toàn bộ tài liệu kiến trúc C4 (`#152`, `#156`, `#164`, `#165`), specs, AI Usage, Git Log và chuẩn bị đóng gói cuối cùng (`Group10.zip` & `PA5-Group10.zip`).
  - **2. Công việc làm thêm & Hạng mục chuyển tiếp từ PA4 (Extra Work & Carryover Tasks from PA4):**
    - [x] **Final Feature & Migration Completion (`#23`–`#29`):** Hoàn thiện `UC-20` Direct Messaging & hộp thư cá nhân (`#27`), `UC-23` Verified Ratings & ẩn tên theo vai trò (`#29`), đăng ký gia sư trực tiếp riêng tư (`#24`), ứng tuyển lại đơn đã rút (`#25`), phân trang bảng tin lớp `list_public_classes` (`#26`) và hồ sơ gia sư linh hoạt nhiều kinh nghiệm (`#28`).
    - [x] **`E3` — Test end-to-end Tuition** *(Chuyển tiếp từ PA4)*: Hoàn tất kiểm thử E2E luồng `UC-14`–`UC-16` (`35/35` core TCs + `8/8` `X6` = `43/43` Pass, `5/5` Closed defects).
    - [x] **`E4` — Test end-to-end Insurance** *(Chuyển tiếp từ PA4)*: Hoàn tất kiểm thử luồng `UC-17`, `UC-18`, `UC-19`, `UC-25` (`45/45` Pass) kèm sửa lỗi validate số buổi tối đa 4 tuần và timer polling VietQR.
    - [x] **`E5` — Kiểm tra dữ liệu xuyên hai luồng** *(Chuyển tiếp từ PA4)*: Kiểm tra tính nhất quán dữ liệu, trạng thái và phân quyền RLS xuyên suốt Tuition, Tutor (`UC-07`/`UC-09`/`UC-24`, `38/38` Pass) và Insurance.
    - [x] **`X5` — Dual-Channel Notifications (Email & In-App Bell)** *(Chuyển tiếp từ PA4)*: Hoàn thiện `28` mẫu thông báo (`24` dual-channel In-App Bell + Email `X5` qua SMTP+STARTTLS / Resend và `4` chỉ In-App cho chat/đánh giá).
    - [x] **`X6` — Smoke test bản staging** *(Chuyển tiếp từ PA4)*: Kiểm thử trên URL staging Vercel (`tutorbridge-web`, `tutorbridge-api`) và xác nhận parity chuỗi `29` migrations trên Supabase (`tutorbridge-pa3-dev`).
    - [x] **Test AI Edge Cases:** Đã kiểm thử tình huống biên, lọc PII và fallback cho AI Chatbot (`UC-24`) và AI Tutor CV (`UC-25`).
    - [x] **Practice the Demo:** Đã chốt kịch bản 15 phút (`docs/demo/pa5_live_demo_plan.md`) và hoàn thành buổi demo cuối kỳ.
    - [x] **Fix UI Bugs:** Đã sửa và kiểm chứng lại các lỗi giao diện/responsive phát sinh trước bản chốt cuối (`DEF-QH-*`, `DEF-TN-*`, `DEF-AV-*`, `DEF-TH-*`).

---

## 📜 GIẤY PHÉP (LICENSE)

Dự án được phân phối dưới giấy phép mã nguồn mở **MIT License**. Xem chi tiết tại [LICENSE](./LICENSE).

<div align="center">
  <sub>FIT @ HCMUS – Lớp 24C02 – Nhóm 10 • 2026</sub>
</div>
