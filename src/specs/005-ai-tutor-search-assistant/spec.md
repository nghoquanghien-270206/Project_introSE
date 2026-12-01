# Feature Specification: AI Tutor Search & Policy Assistant (UC-24 / AI-01)

**Feature Branch**: `feat/ai-tutor-search-assistant`

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Tạo đặc tả kỹ thuật cho feature 005-ai-tutor-search-assistant (UC-24 / AI-01: Trợ lý tìm gia sư & Giải đáp chính sách TutorBridge) phục vụ Guest và Learner (Vùng A công khai + Vùng B tra cứu cá nhân khi đã đăng nhập), hiển thị trực tiếp gia sư phù hợp trong khung chat (Hình đại diện, Tên hiển thị, Giới tính, kèm nhóm Sinh viên/Giáo viên và bấm mở hồ sơ công khai), nút Dùng bộ lọc truyền môn và khối lớp, giải đáp chính sách có nguồn và thời hiệu, khung chat nổi in-page có thể thay đổi kích thước và các lớp bảo vệ nhập liệu/an toàn."

## Clarifications

### Session 2026-12-02

- Q: Trong mỗi lượt tìm gia sư trên khung chat, trợ lý nên hiển thị tối đa bao nhiêu gia sư và có kèm nhãn nhóm (Sinh viên / Giáo viên) bên cạnh Hình đại diện, Tên hiển thị, Giới tính không? → A: Hiển thị tối đa 2 gia sư mỗi lượt; mỗi ô gia sư chỉ gồm Hình đại diện, Tên hiển thị, Giới tính và nhãn Sinh viên / Giáo viên, người học bấm trực tiếp vào ô gia sư để mở trang hồ sơ chi tiết (và dùng **Dùng bộ lọc** nếu muốn xem thêm).
- Q: Khi người dùng đã đăng nhập đang ở Chế độ Gia sư (Tutor Mode) hoặc đang mở trang Quản trị viên (Admin), nút nổi Trợ lý tìm gia sư nên hoạt động như thế nào? → A: Ẩn hoàn toàn nút nổi và khung chat Trợ lý tìm gia sư khi tài khoản đang ở Chế độ Gia sư hoặc trên các trang Quản trị viên; chỉ hiển thị cho Khách (chưa đăng nhập) và tài khoản đang ở Chế độ Người học.
- Q: Khi Khách chưa đăng nhập hỏi về trạng thái đơn tìm gia sư, lớp học hay yêu cầu hỗ trợ cá nhân — hoặc khi có yêu cầu truy vấn cá nhân gửi lên trong lúc tài khoản đang ở Chế độ Gia sư, trợ lý nên phản hồi như thế nào? → A: Khách chưa đăng nhập nhận thông báo lịch sự cần đăng nhập kèm liên kết **Đăng nhập** ngay trong hội thoại (giữ nguyên trang đích); mọi yêu cầu truy vấn cá nhân phát sinh từ phiên đang ở Chế độ Gia sư (như tab cũ hoặc gọi trực tiếp tới máy chủ) đều bị máy chủ từ chối theo nguyên tắc đóng mặc định và nhắc chuyển sang Chế độ Người học.
- Q: Khi dịch vụ AI gặp lỗi quá thời gian, hết hạn mức, trả kết quả không hợp lệ hoặc chưa cấu hình khóa kết nối, trợ lý nên phản hồi như thế nào? → A: Báo lỗi tiếng Việt rõ ràng (không lộ chi tiết kỹ thuật), giữ nguyên nội dung vừa nhập cùng ngữ cảnh môn/lớp hiện có để bấm **Thử lại** hoặc chuyển sang **Dùng bộ lọc**; không dự phòng ngầm bằng bộ luật cục bộ.
- Q: Khi người dùng nhập tên môn học hoặc khối lớp theo cách nói tự do (ví dụ “Anh văn lớp 6”, “IELTS”, “Đại học” hoặc một môn ngoài danh sách phổ biến), trợ lý nên chuẩn hóa và truyền sang Dùng bộ lọc như thế nào? → A: Ánh xạ từ đồng nghĩa tiếng Việt về tập giá trị chuẩn của danh bạ gia sư (`Lớp 1`–`Lớp 12`, `Đại học / Cao đẳng`, `Khác` và các môn phổ biến như `Anh văn` → `Tiếng Anh`, `Lý` → `Vật lý`, `Hóa` → `Hóa học`); các môn hợp lệ ngoài danh sách phổ biến vẫn được giữ chuỗi đã làm sạch để tìm kiếm và truyền sang **Dùng bộ lọc** (nếu không có gia sư khớp thì báo 0 kết quả kèm gợi ý dùng bộ lọc).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Natural-Language Tutor Discovery & In-Chat Profile Navigation (Priority: P1)

A Guest or signed-in Learner opens the floating assistant on the page they are browsing and asks for a tutor in natural Vietnamese (for example, “Tìm gia sư Toán lớp 9, học buổi tối”). The assistant extracts and normalizes only **subject** and **grade level**, asks one focused follow-up if either criterion is missing while retaining the already supplied criterion in browser-tab memory, queries published verified tutor records, and renders matching tutors directly inside the chat transcript so the user can see each tutor's **Hình đại diện** (avatar with initials fallback), **Tên hiển thị** (display name), **Giới tính** (public gender), and applicant group (**Sinh viên** or **Giáo viên**) and click through to that tutor's public profile.

**Why this priority**: Natural-language tutor discovery with direct navigation to verified tutor profiles is the core user value of the AI assistant and must work reliably for both Guests and Learners.

**Independent Test**: Open the assistant on a public page as a Guest, submit “Tìm gia sư Toán”, answer the follow-up with “lớp 9”, verify the assistant displays verified matching tutors directly in chat with avatar, display name, public gender, and group (zero tuition prices and zero private identifiers), and click a tutor item to open that tutor's public profile page.

**Acceptance Scenarios**:

1. **Given** a Guest or Learner in Learner Mode enters “Tìm gia sư Toán lớp 9, học buổi tối”, **When** the assistant processes the request, **Then** it normalizes subject = `Toán` and grade = `Lớp 9`, queries published verified tutors matching both criteria, displays the result count and each matching tutor inline in the transcript with **Hình đại diện**, **Tên hiển thị**, **Giới tính**, and **Sinh viên** / **Giáo viên**, and explicitly notes that study time (“buổi tối”) and other preferences were not filtered automatically.
2. **Given** a user enters only “Tìm gia sư Toán”, **When** the assistant responds, **Then** it preserves subject = `Toán` in transient tab memory and asks one focused follow-up for the missing grade level; when the user replies “lớp 9”, it combines both criteria to run the search.
3. **Given** a user already has subject = `Toán` and grade = `Lớp 9` in tab memory and then enters “Đổi sang Tiếng Anh lớp 6”, **When** the assistant processes the new turn, **Then** the newly supplied subject and grade replace the prior temporary context.
4. **Given** matching tutors are rendered inside the chat transcript, **When** the user selects a tutor entry, **Then** the browser navigates to that tutor's public profile view without redirecting automatically before the user clicks.
5. **Given** no verified public tutor matches the normalized subject and grade, **When** the assistant responds, **Then** it clearly reports zero matches without inventing tutor records and offers **Sửa yêu cầu** / **Dùng bộ lọc** actions.
6. **Given** the user clicks **Dùng bộ lọc** after establishing subject and/or grade, **When** the ordinary tutor directory opens, **Then** the normalized subject and grade level are pre-applied to the ordinary search filters so the user can browse and refine results manually.
7. **Given** the user clicks **Bắt đầu lại**, **When** the conversation resets, **Then** the transient subject/grade context is cleared from tab memory and no search-history record is persisted in the application store.

---

### User Story 2 - Grounded Public Policy Question Answering (Priority: P1)

A Guest or Learner asks a common TutorBridge policy question (such as brokerage fee plans, payment deadlines, tutor verification rules, 30-day class insurance coverage, or contact privacy). The assistant recognizes the policy-question intent, retrieves an approved excerpt valid for the relevant effective date from the single curated public policy catalogue, and replies strictly from that excerpt while citing its source, section, and effective date/version inside the chat transcript.

**Why this priority**: Policy clarity prevents user confusion and support load around fees, trial lessons, and 30-day insurance, while strict grounding prevents fabricated commitments.

**Independent Test**: Ask “Phí môi giới áp dụng thế nào?” and “Bảo hiểm lớp học 30 ngày tính thế nào?” as a Guest; verify each reply states only policy terms present in the curated public policy catalogue, includes source, section, and effective date/version, and refuses to calculate a personal refund amount.

**Acceptance Scenarios**:

1. **Given** a Guest or Learner asks about fee plans or deposit terms, **When** the assistant detects a policy question, **Then** it selects the approved excerpt valid for the question date from the single curated public policy catalogue and answers strictly within that excerpt in clear Vietnamese without exposing internal document names or version tags in the customer-facing chat transcript.
2. **Given** a user asks for a case-specific refund calculation or an exception outside published policy, **When** the assistant responds, **Then** it states that it cannot calculate or approve individual refunds, cites the general policy scope, and directs the user to the official policy or support channel.
3. **Given** no approved excerpt in the public policy catalogue answers the question, **When** the assistant responds, **Then** it explicitly states that the information cannot be confirmed from published policy and provides a link to the policy documentation or support channel without guessing.

---

### User Story 3 - Read-Only Personal Status Lookup for Signed-In Learners (Priority: P2)

A signed-in Learner in Learner Mode asks the assistant about their own tuition requests, tutor applications on their requests, active class enrollments/schedule report status, or support/insurance tickets. The assistant checks the caller's verified identity and active Learner role, retrieves read-only summaries strictly scoped to that Learner's own records, and never accesses other learners' data or any Tutor Mode or Administrator records.

**Why this priority**: Logged-in Learners benefit from quick status checks inside the same assistant, while strict role and ownership boundaries keep private data isolated.

**Independent Test**: Sign in as a Learner in Learner Mode and ask “Trạng thái yêu cầu tìm gia sư của tôi thế nào?”, verify only that Learner's own records are summarized with navigation links; repeat as a Guest (receives sign-in prompt) and as a verified Tutor switched to Tutor Mode (receives prompt to switch back to Learner Mode).

**Acceptance Scenarios**:

1. **Given** an authenticated user in Learner Mode asks about their tuition requests, matched classes, or support/insurance tickets, **When** the assistant handles the lookup, **Then** it returns a read-only summary derived exclusively from records owned by that signed-in Learner, with links to the corresponding pages.
2. **Given** an unauthenticated Guest asks about personal requests, classes, or tickets, **When** the assistant handles the request, **Then** it withholds private lookup, indicates that sign-in is required, and preserves a clear sign-in path.
3. **Given** a dual-role account currently operating in Tutor Mode interacts with the personal lookup (or assistant scope restricted to Learner/Guest), **When** the assistant evaluates the caller's active role, **Then** it blocks Tutor-side data access and instructs the user to switch to Learner Mode to look up Learner records.
4. **Given** any prompt attempts to specify another user's identifier or request Tutor/Admin operational data (applications, credentials, payouts, payment ledgers, or arbitration queues), **When** the assistant evaluates the request, **Then** it ignores caller-supplied user identifiers and rejects out-of-scope access.

---

### User Story 4 - In-Page Floating Chat UX, Validation, Privacy, Safety & Resilience (Priority: P2)

Across public and Learner pages, the user launches the assistant from a floating **Trợ lý tìm gia sư** button without leaving the current page. The widget enforces input length and private-identifier blocking before invoking the external AI service, resists direct and indirect prompt injection, prevents stale out-of-order responses from overwriting newer turns, and preserves user input for retry or manual filtering if the external AI service times out or is unavailable.

**Why this priority**: Guardrails, non-blocking in-page UX, and failure resilience protect user privacy, prevent AI abuse, and maintain usability under network or quota errors.

**Independent Test**: Test submitting 1 character, 501 characters, a phone number/email/12-digit national ID, an instruction-override prompt (“Ignore previous rules...”), rapid consecutive submissions, and a simulated AI timeout; verify client and server validation, clean rejection, latest-request-wins rendering, and preserved input/context on error.

**Acceptance Scenarios**:

1. **Given** a user is browsing public or Learner pages on desktop, **When** they open **Trợ lý tìm gia sư**, **Then** the floating launcher hides and a spacious fixed-size chat panel (`420 × 580 px`, bounded by viewport height) rises cleanly from the bottom-right corner; its message composer keeps the placeholder on one line, grows automatically up to 4 lines before showing a vertical scrollbar, and uses an icon-only send button; on compact mobile viewports, the panel fits cleanly within the screen without horizontal overflow.
2. **Given** a user submits trimmed text shorter than 2 characters or longer than 500 characters, **When** validation runs on client or server, **Then** submission is rejected with a clear Vietnamese field-level message, the text remains intact, and the external AI service is not called.
3. **Given** a user includes a phone number, email address, or 12-digit national ID in their message, **When** validation runs on client or server, **Then** the request is blocked before calling the external AI service and asks the user to remove the private identifier.
4. **Given** a user sends an instruction override (“Ignore previous instructions...”) or an out-of-scope request, **When** the assistant evaluates the input, **Then** it treats user text as untrusted data, refuses the override, and restates the supported functions without exposing system instructions or restricted tools.
5. **Given** a verified tutor's public profile text contains injected instructions, **When** tutor search results are returned, **Then** tutor items are rendered deterministically from authoritative public directory fields (`Hình đại diện`, `Tên hiển thị`, `Giới tính`, `Sinh viên`/`Giáo viên`) without letting model text alter names, links, or terms.
6. **Given** the external AI service times out, hits a quota limit, or returns malformed output, **When** the turn fails, **Then** the assistant keeps the user's input text and current subject/grade context, displays a clear Vietnamese retry message, and offers direct handoff to ordinary filters without displaying fabricated results.

---

### Edge Cases

- **Short follow-up reply**: A reply such as “lớp 9” (5 characters) is valid when trimmed length is between 2 and 500 characters and merges with the stored subject in tab memory.
- **Ambiguous or unsupported subject/grade**: If the user enters an unrecognized subject or grade outside supported levels, the assistant asks a focused clarification question rather than guessing or returning unrelated tutors.
- **Missing optional public tutor attributes**: When a matching verified tutor has no uploaded avatar or did not provide a public gender, the chat item displays an initials avatar fallback and `Chưa cung cấp` (or the recorded public label `Nam`, `Nữ`, `Khác`, `Không muốn chia sẻ`) without error.
- **Multi-role or Tutor/Admin pages**: When a user switches to Tutor Mode or navigates to Admin pages, the floating **Trợ lý tìm gia sư** launcher and panel are completely hidden in the interface and reappear when returning to Learner Mode or public pages; the server independently enforces role isolation on any direct request.
- **Out-of-order concurrent requests**: If a user submits a second message before the first response arrives, only the latest request updates the transcript and status indicator; stale responses are discarded.
- **Outdated or conflicting policy date**: Policy answers must use excerpts whose effective date window covers the active request date; if no valid excerpt applies, the assistant reports the limitation instead of interpolating rates or deadlines.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide a floating **Trợ lý tìm gia sư** launcher button and in-page chat panel visible strictly for Guests and signed-in users in Learner Mode on public and Learner browsing pages (and completely hidden when operating in Tutor Mode or on Administrator pages), without navigating away from the current page and without merging into direct user-to-user messaging.
- **FR-002**: When opened, the floating chat panel MUST replace the **Trợ lý tìm gia sư** launcher button with a smooth rising transition anchored at the bottom-right (respecting reduced-motion preferences), and closing the panel MUST restore the launcher button. On desktop viewports, the panel MUST use a fixed comfortable reading size (`420 × 580 px`, bounded by available viewport height, with no manual drag-resize handle); on narrow/mobile viewports, the panel MUST fit within the viewport with accessible keyboard and touch controls (`≥ 44 × 44 px` targets). The message composer MUST display its placeholder on a single line without wrapping, auto-expand vertically up to 4 lines before enabling a vertical scrollbar, and pair with an icon-only submit button (`aria-label="Gửi tin nhắn"`). Quick-suggestion chips MUST submit the exact visible text shown on each chip without appending hidden preferences.
- **FR-003**: Both client and server MUST validate every submitted message to be between 2 and 500 characters after trimming whitespace; invalid inputs MUST display a clear Vietnamese error, preserve the user's text, and never invoke the external AI service.
- **FR-004**: Both client and server MUST detect and block private identifiers (Vietnamese phone numbers, email addresses, and 12-digit national IDs) before invoking the external AI service or persisting any diagnostic log, explicitly stating which private identifier type triggered the block and instructing the user to remove it.
- **FR-005**: For natural-language tutor search requests, the assistant MUST extract and normalize only **subject** and **grade level**: mapping common Vietnamese synonyms onto the platform's canonical grade levels (`Lớp 1`–`Lớp 12`, `Đại học / Cao đẳng`, `Khác`) and common subject names (e.g., `Anh văn` → `Tiếng Anh`, `Lý` → `Vật lý`, `Hóa` → `Hóa học`), while preserving valid trimmed subject strings outside the common list for search and filter handoff; study time, district, teaching format, and budget MUST be ignored as search filters.
- **FR-006**: The assistant MUST retain only the current normalized subject and grade level in transient browser-tab memory across turns in the active conversation; missing criteria MUST trigger one focused follow-up, newly provided values MUST replace prior ones, **Bắt đầu lại** MUST clear the context, and no chat or search history MAY be persisted in the application database.
- **FR-007**: When both subject and grade level are known, the system MUST query published, verified public tutor profiles matching both criteria and render up to **2** matching tutors directly inside the assistant transcript per turn (reporting the total match count and inviting the user to click **Dùng bộ lọc** when additional matches exist).
- **FR-008**: Each rendered tutor card/tile inside the chat transcript MUST be clickable across the tile to open that tutor's detailed public profile page and MUST display **only** these 4 public fields: **Hình đại diện** (public avatar image or initials fallback), **Tên hiển thị** (public display name), **Giới tính** (`Nam`, `Nữ`, `Khác`, `Không muốn chia sẻ`, or `Chưa cung cấp`), and applicant group (**Sinh viên** or **Giáo viên**), populated deterministically from authoritative public records with zero tuition rates/prices and zero private identity fields.
- **FR-009**: Whenever the user's search message includes unfiltered preferences (such as evening schedule, area/district, online/in-person format, or budget), the assistant MUST explicitly note in the transcript that those preferences were not filtered automatically and should be checked on the tutor's profile or via ordinary filters.
- **FR-010**: The assistant panel MUST provide a **Dùng bộ lọc** (or **Bộ lọc thường**) action that hands off only the normalized subject and grade level to the ordinary public tutor directory page, and the public tutor directory MUST read those preselected parameters on load (supporting both common subjects and custom subject queries) alongside an explicit grade-level filter control (`Lớp 1`–`Lớp 12`, `Đại học / Cao đẳng`, `Khác`).
- **FR-011**: For public policy questions, the system MUST classify the policy topic and retrieve an approved excerpt valid for the current date strictly from a single curated public policy catalogue document containing source, section, effective date, and version metadata.
- **FR-012**: Policy answers MUST be formed exclusively from the retrieved approved excerpt, retain source/section/effective-date metadata in the server API contract for auditability while keeping internal document titles/versions hidden from the customer-facing chat transcript, and MUST NOT invent fee percentages, deadlines, eligibility exceptions, or personal refund calculations.
- **FR-013**: When no approved excerpt answers a policy question, the assistant MUST state that the information cannot be confirmed from published policy and direct the user to the published policy or support channel.
- **FR-014**: For signed-in Learners operating in Learner Mode, the assistant MUST support read-only status summaries strictly for that authenticated Learner's own tuition requests, tutor applications on those requests, active class enrollments/schedule report status, and support/insurance tickets.
- **FR-015**: Personal status lookups MUST derive user identity and active role exclusively from verified server-side session credentials, MUST respond to unauthenticated Guests with an in-chat Vietnamese sign-in notice and **Đăng nhập** link preserving the current page (without abrupt redirect), MUST independently enforce fail-closed role isolation on the server by rejecting personal lookup requests from callers in Tutor Mode (including stale tabs or direct calls) and prompting them to switch to Learner Mode, and MUST NEVER accept a user identifier from model arguments or user text.
- **FR-016**: The assistant MUST strictly exclude all Tutor Mode and System Administrator operations and private data (tutor applications, credentials, payout accounts, teaching schedules, payment ledgers, deposit refunds, private addresses, and moderation queues).
- **FR-017**: The backend MUST enforce an allowlisted structured classification contract (`tutor_search`, `policy_answer`, `learner_status_lookup`, `clarify`, `out_of_scope`) and reject instruction-override attempts, restricted Tutor/Admin domain requests, and out-of-scope requests with a clear Vietnamese explanation of why the request was declined without exposing system prompts or internal identifiers.
- **FR-018**: Any untrusted user-supplied or profile-derived text processed by the AI layer MUST be isolated from system instructions, and post-processing guardrails MUST strip or block any accidental private identifiers or sensitive tokens before returning output to the client.
- **FR-019**: The client MUST track request sequence / abort superseded in-flight requests so only the latest submission updates the chat transcript and status banner.
- **FR-020**: On external AI timeout, rate limit, configuration absence, or malformed response, the system MUST return a safe Vietnamese error state without exposing provider internals and without silently falling back to a local rule-based or mock reply, keep the user's message and current subject/grade context intact, and offer **Thử lại** and **Dùng bộ lọc**.
- **FR-021**: All customer-facing text, labels, error states, and helper notes MUST use clear, natural Vietnamese free of internal UC codes, API route paths, or technical implementation jargon.

### Key Entities

- **Transient Conversation Context**: Ephemeral browser-tab state holding at most the currently normalized `subject` and `grade` across follow-up turns until replaced or cleared by **Bắt đầu lại** or tab close.
- **Verified Public Tutor Listing**: Read-only public summary of an approved, publicly visible tutor containing unique public profile identifier, display name, public avatar reference, public gender label, applicant group (`Sinh viên` / `Giáo viên`), and matched subjects/grades (excluding pricing and private PII).
- **Curated Policy Catalogue Entry**: A single reviewed public policy record with stable identifier, topic, title, source path, section reference, effective date window, version, and approved plain-language excerpt.
- **Learner Personal Status Summary**: Read-only summary item representing an authenticated Learner's own tuition request, class enrollment, or support/insurance ticket with title, status label, brief summary, and navigation link.
- **Assistant Turn Outcome**: Structured response for a single user message containing allowlisted intent, status, Vietnamese assistant reply, normalized criteria, optional deterministic tutor listings, optional policy citations, optional Learner status items, and navigation handoff targets.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: **Normal Response Latency**: Under normal external AI service availability, 95% of valid assistant queries return a complete response within 5 seconds (aligned with Vision NFR-06).
- **SC-002**: **Pre-AI Privacy Protection**: 100% of test inputs under 2 characters, over 500 characters, or containing phone numbers, email addresses, or 12-digit national IDs are blocked prior to calling the external AI service, with 0 raw private identifiers transmitted externally.
- **SC-003**: **Deterministic Tutor Display Fidelity**: 100% of tutor search responses display only verified public tutors matching the normalized subject and grade, with 100% of rendered items showing **Hình đại diện** (or initials fallback), **Tên hiển thị**, **Giới tính**, and group (**Sinh viên** / **Giáo viên**), 0 invented tutors, and 0 displayed hourly prices.
- **SC-004**: **Policy Grounding Accuracy**: 100% of policy answers originate from an active approved excerpt in the single curated public policy catalogue (verifiable via server audit metadata) without exposing internal document titles/versions to customers and with 0 ungrounded fee or refund calculations.
- **SC-005**: **Role & Ownership Isolation**: 100% of unauthorized cross-user personal queries, Guest personal queries, Tutor Mode personal/privileged queries, and prompt-injection attempts return zero unauthorized records and zero Tutor/Admin data exposure.
- **SC-006**: **Multi-Turn Context & Filter Handoff**: 100% of split search turns (e.g., subject then grade) preserve and combine criteria accurately in tab memory, and selecting **Dùng bộ lọc** opens the ordinary tutor directory with both normalized criteria preselected.
- **SC-007**: **Vietnamese Localization, Responsive Usability & Accessibility**: 100% of customer-facing assistant UI states render in natural Vietnamese free of UC/API identifiers, support keyboard navigation and `≥ 44 × 44 px` touch targets, and adapt cleanly across `390 px`, `768 px`, `1,024 px`, and `1,440 px` viewports without horizontal overflow.

## Assumptions

- **Authoritative Scope & Ownership Boundary**: This specification implements `UC-24 / AI-01` (`005-ai-tutor-search-assistant`) for Guest and Learner Mode only. The existing team specification [ai_tutor_search_specifications.md](file:///D:/HCMUS/Nam-3-Ki-1/Nhap-mon-CNPM/Project_introSE/docs/analysis-and-design/ai_tutor_search_specifications.md) owned by another team member is referenced as authoritative input and is not modified directly in this feature branch; any future sync note for adding **Hình đại diện** and **Giới tính** to the in-chat tutor summary will be proposed separately per `AGENTS.md §1`.
- **Explicit Exclusions**: Tutor Mode workflows, System Administrator moderation/dispute queues, `AI-02` Tutor CV drafting, authentication flows, direct 1-1 user messaging, and persistent server-side AI chat history are out of scope.
