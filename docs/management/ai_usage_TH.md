# AI Usage Report - Sprint 3 (PA3)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Exempted | **Editor:** Nguyễn Thúy Hiền

---

## 1. AI Usage Declaration

Following the course AI usage guidelines (HCMUS Faculty of Information Technology - AI Usage Guidelines), Group 10 member **Nguyễn Thúy Hiền** (Project Coordinator & Documentation Lead / Subsystem Owner: Class Booking & 30-Day Insurance) declares that AI tools (ChatGPT, OpenAI) were used during **Sprint 3 (PA3)** to support:
- Coordinating project documentation, sprint task tracking, and updating the project plan following peer review feedback.
- Managing Git branches safely, switching branches for peer-reviewing teammates' deliverables, and isolating single-file commits to avoid merge conflicts.
- Performing safe file cleanups and repository hygiene on feature branches without impacting shared migrations or other members' work.
- Staging and pushing weekly Scrum management reports strictly to assigned feature branches.
- Refining business rules, financial workflows, refund triggers, and edge cases in the Use-Case Specifications for the Class Booking and 30-Day Insurance subsystem.

All AI responses, commands, and suggestions were critically reviewed, verified in local working directories, tested against project requirements, and manually checked before committing to the repository and submitting pull requests.

---

## 2. Detailed AI Usage Log (Nguyễn Thúy Hiền)

### 2.1. Git Branch Synchronization & Review Push for Project Plan

- **ChatGPT.** GPT-4o, OpenAI, accessed 16:30 on Nov 20, 2026, prompt: *"push laji cai nay sau khi hiển đã rv rồi push lại cho mình"*, used to push the updated `project_plan_sprint3.md` file to the remote branch `docs/update-project-plan-sprint3` after incorporating peer review feedback from Quang Hiển, ensuring only the target document was pushed without affecting other files; AI generated: *"Đã push lại `project_plan_sprint3.md` sau review lên nhánh `docs/update-project-plan-sprint3`. Commit mới: `ccf5558`. PR đang dùng nhánh này sẽ tự cập nhật, Hiển có thể review tiếp. Chỉ đưa file này lên; các file khác giữ nguyên."*, student verified the new commit hash on GitHub, ensured that the pull request updated automatically, and notified the reviewer to perform the final sign-off (`ai_TH_1`).

![Evidence ai_TH_1](../images/pa3-evidences/ai_TH_1.png)
<p align="center">Figure 1: AI usage evidence ai_TH_1.</p>

---

### 2.2. Isolated Migration Cleanup & Branch Integrity Protection

- **ChatGPT.** GPT-4o, OpenAI, accessed 16:50 on Nov 20, 2026, prompt: *"bạn tự chạy và xóa đi file đó được không, đảm bảo tất cả các file khác ko bị ảnh hưởng các nhánh của các bạn khác bảo toàn không tác động gì vào, ĐIỀU NÀY RẤT QUAN TRỌNG NÊN LÀM CHO CẨN THẬN"*, used to safely remove an unneeded SQL migration file (`20261117120000_create_booking_and_insurance.sql`) from the local working tree, isolate the removal to a dedicated fix branch (`fix/remove-booking-insurance-migration`), and confirm that specifications and uncommitted weekly reports remained strictly untouched; AI generated: *"Đã xóa đúng file `20261117120000_create_booking_and_insurance.sql`, commit `23d6799`, và push lên nhánh riêng `fix/remove-booking-insurance-migration`. Đã kiểm tra: Commit chỉ xóa 1 file SQL; đặc tả và các file khác nguyên vẹn. Các nhánh cũ giữ nguyên commit, không bị sửa hay push. File weekly report chưa commit giữ nguyên nội dung..."*, student checked `git status` and commit history to confirm that only the specific migration was deleted, preserving the integrity of active teammate branches (`ai_TH_2`).

![Evidence ai_TH_2](../images/pa3-evidences/ai_TH_2.png)
<p align="center">Figure 2: AI usage evidence ai_TH_2.</p>

---

### 2.3. Cross-Branch Checkout for Peer Reviewing Use-Case Model

- **ChatGPT.** GPT-4o, OpenAI, accessed 17:15 on Nov 20, 2026, prompt: *"giờ mình muốn chuyển qua nhánh của a võ để review file use_case_model.md chuyển giúp mình"*, used to safely switch the working environment to Anh Võ's remote documentation branch (`docs/pa3-usecase-spec-vo`) to conduct peer review on the system Use-Case Model diagrams, while preserving uncommitted local weekly report drafts; AI generated: *"Đã chuyển sang nhánh của Anh Võ `docs/pa3-usecase-spec-vo`, bản mới nhất ở commit `f476cb2`. Bạn mở `use_case_model.md` để xem nhé. File weekly report chưa commit của bạn vẫn được giữ nguyên."*, student opened `use_case_model.md`, reviewed the Mermaid diagram syntax, validated use-case relationships against functional requirements, and noted review comments for the peer review record (`ai_TH_3`).

![Evidence ai_TH_3](../images/pa3-evidences/ai_TH_3.png)
<p align="center">Figure 3: AI usage evidence ai_TH_3.</p>

---

### 2.4. Staging and Pushing Sprint 3 Weekly Report

- **ChatGPT.** GPT-4o, OpenAI, accessed 17:35 on Nov 20, 2026, prompt: *"mình muốn push file weekly này lên git tiếp"*, used to obtain precise terminal commands for staging only the completed `weekly-report-sprint3-week1.md` file, verifying staged diffs via `git diff --cached --name-only`, committing with a standard message, and pushing directly to the assigned feature branch (`feat/booking-insurance-db-thien`); AI generated: *"Bạn nhấn Ctrl + S lưu file, rồi chạy trong terminal hiện tại: `git add -- docs/management/weekly-reports/weekly-report-sprint3-week1.md`, `git diff --cached --name-only`, `git commit -m "docs: add sprint 3 week 1 report"`, `git push origin feat/booking-insurance-db-thien`. Sau lệnh thứ hai, kiểm tra danh sách chỉ có file weekly bạn muốn commit..."*, student executed the command sequence in VS Code terminal, verified that only the weekly report was staged, and confirmed successful delivery on GitHub (`ai_TH_4`).

![Evidence ai_TH_4](../images/pa3-evidences/ai_TH_4.png)
<p align="center">Figure 4: AI usage evidence ai_TH_4.</p>

---

### 2.5. Refining Business Logic & Edge Cases for Booking & Insurance Specification

- **ChatGPT.** GPT-4o, OpenAI, accessed 22:45 on Nov 20, 2026, prompt: *"giờ bạn sửa cho mình cái specification đoạn mà đóng học sau 35% ấy, thì nếu sinh viên chọn đóng sau thì sẽ đóng 100k cọc trước sau đó mới đưa thông tin phụ huynh cho đi dạy buổi đầu, sau buổi đầu nếu cả 2 đồng ý học và dạy tiếp tục thì sinh viên về nhà sẽ có deadline tới 23h59p ngày hôm đó để đóng phí 35%, nếu như mà ko đóng trước 23h59p tối thì coi như mất cọc và bị hủy lớp với phụ huynh, sau đó sáng hôm sau 8h sáng thì web sẽ tự động hoàn 100k cho gia sư khi đã nhận được 35% tiền phí của gia sư, còn nếu ko nhận được coi như hủy lớp, tụi mình chỉ áp dụng phương thức phí trả sau 35% này cho 2 tháng đầu tiên khi ra mắt web thôi, sau đó thì tụi mình sẽ luôn luôn lấy phí trước với mức phí 35%, bạn hỏi lại mình những thông tin nếu bạn chưa rõ về bát cứ vấn đề gì để không cần phải chỉnh lại lần nào nữa, viết lần này là siêu kỹ lần ccuoicunffg thoi"*, used to consult on structuring detailed business rules, alternative flows, and temporal triggers in the Use-Case Specification for the 30-Day Insurance and Class Booking module—specifically establishing rules for the 100,000 VND trial deposit, the 23:59 post-trial payment deadline, the 08:00 automated deposit refund schedule, and the 2-month promotional phase-out; AI generated: *"Mình đã gửi 10 câu hỏi cần chốt ở trên. Bạn trả lời theo số thứ tự; chỗ nào chưa quyết định cứ ghi 'bạn đề xuất'. Mình đã ghi nhận deadline mới nhất là 23:59 ngày diễn ra buổi đầu, và 08:00 sáng hôm sau hoàn cọc nếu đủ điều kiện. Mình chưa sửa file để tránh tự đoán các quy định về mất cọc, thanh toán trễ và kết thúc chương trình hai tháng..."*, student reviewed the clarification questionnaire, resolved the specific edge-case business rules, and integrated the complete flow and alternative flows into the final Use-Case Specification document (`ai_TH_5`).

![Evidence ai_TH_5](../images/pa3-evidences/ai_TH_5.png)
<p align="center">Figure 5: AI usage evidence ai_TH_5.</p>

---