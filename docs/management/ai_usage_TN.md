# AI Usage Report

## 2. Detailed AI Usage Log (By Team Member)

### 2.1. Member: Nguyễn Trần Trọng Nhân

#### Shared UI/UX Branch Isolation Guidance

- **ChatGPT.** Model 6.1 Sol, OpenAI, ChatGPT Desktop (Codex), access date/time not fully visible in the evidence, prompt: *"có vẻ như phần shared ui ux guidelines hiện tại đang bị không cụ thể về các vấn đề font chữ chung, và vị trí nút đăng nhập, hiện tại đang khá là loạn, hãy chỉ tôi cách dừng task hiện tại trong git, chuyển nhánh để tôi sửa phần shared"*, used to plan pausing Tutor Profile & Schedule work before correcting shared UI/UX guidelines. AI identified uncommitted changes and four new images, then suggested `git stash push -u`, checking `git status`, switching to `main`, and creating `fix/shared-ui-ux-guidelines`. The student identified inconsistent font and sign-in placement and requested a separate branch for shared work. The screenshot records guidance, not proof that these commands were executed (`ai_TN_01.jpg`).

![Evidence ai_TN_01](../images/pa3-envidences/ai_TN_01.jpg)
<p align="center">Figure 1: AI usage evidence ai_TN_01 — Preserving unfinished Tutor work before switching to a shared UI branch.</p>

#### Tutor Profile & Schedule Prototype Planning

- **ChatGPT.** Model 6.1 Sol, OpenAI, ChatGPT Desktop (Codex), access date/time not fully visible in the evidence, prompt: *"dựa vào file tutor-profile-spec và quy định ui ux chung, hãy tạo một prototype .html dựa trên layout là file san hoc tap có sẵn, lập kế hoạch để tôi duyệt trước khi làm"*, used to plan the Tutor Profile & Schedule HTML prototype using the existing sample layout and shared UI/UX guidelines; AI generated an initial plan covering the shared visual style, responsive layout, registration, verification status, Admin review, teaching profile, and calendar interactions. The student required approval before implementation and subsequently refined the form steps and module boundaries. This screenshot records the initial proposal, not the final approved scope (`ai_TN_02.jpg`).

![Evidence ai_TN_02](../images/pa3-envidences/ai_TN_02.jpg)
<p align="center">Figure 2: AI usage evidence ai_TN_02 — Tutor Profile & Schedule prototype planning.</p>

#### Git Workflow Guidance

- **ChatGPT.** Model 6.1 Sol, OpenAI, ChatGPT Desktop (Codex), access date/time not fully visible in the evidence, prompt: *"sau khi merge vào main, đồng đội muốn lấy các file này vào nhánh của họ thì phải làm sao"*, used to explain how teammates could obtain the merged shared UI resources on their current feature branches; AI generated a workflow using `git status`, an optional stash including untracked files, `git fetch origin`, and `git merge origin/main`, followed by restoring the saved work. The student then requested a Markdown guide so teammates could follow the instructions. The evidence records guidance, not execution of these Git commands (`ai_TN_03.jpg`).

![Evidence ai_TN_03](../images/pa3-envidences/ai_TN_03.jpg)
<p align="center">Figure 3: AI usage evidence ai_TN_03 — Synchronizing shared resources from main.</p>

- **ChatGPT.** Model 6.1 Sol, OpenAI, ChatGPT Desktop (Codex), access date/time not fully visible in the evidence, prompt: *"khi làm việc với file đặc tả thì cần cả file hình ảnh trong folder images và file prototype, không phải chỉ mỗi file .md. thư mục hiện tại tôi đang ở nhánh fix file đặc tả, hãy hướng dẫn tôi cách lấy các commit từ nhánh feat"*, used to plan a selective transfer of documentation changes between branches; AI identified that one source commit also contained implementation files and proposed transferring the specification Markdown, HTML prototype, supporting CSS/JavaScript, and related images by path. The proposal excluded UC-17 images to preserve another member's scope. The student explicitly required the complete specification asset set while keeping unrelated source code out of the documentation branch (`ai_TN_04.jpg`).

![Evidence ai_TN_04](../images/pa3-envidences/ai_TN_04.jpg)
<p align="center">Figure 4: AI usage evidence ai_TN_04 — Selective transfer of specifications and prototype assets.</p>

#### Use-Case Consistency & Module Boundary Review

- **ChatGPT.** Model 6.1 Sol, OpenAI, ChatGPT Desktop (Codex), access date/time not fully visible in the evidence, prompt: *"liệt kê các nội dung đang bị vi phạm với các UC, hoặc phần làm việc của người khác nằm ngoài phạm quyền và đề xuất cách giải quyết, ngoài ra trong phần điền thông tin có phần điền giới tính hay không ? Kiểm tra và xác định sau đó gửi cho tôi coi"*, used to review whether the Tutor Profile & Schedule prototype matched its use cases and stayed within the assigned module; AI generated findings concerning unknown save outcomes in UC-10, incomplete pending-update previews, UC-11 handoff data, and duplicate alternative-flow identifiers in UC-07. AI also reported that gender was not present in the form or required by the reviewed UC text. The student requested a review of use-case compliance, module boundaries, and whether gender was required before deciding on corrections (`ai_TN_05.jpg`).

![Evidence ai_TN_05](../images/pa3-envidences/ai_TN_05.jpg)
<p align="center">Figure 5: AI usage evidence ai_TN_05 — Use-case consistency and module ownership review.</p>
