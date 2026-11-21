# Use-Case Specifications: Tuition Request, Availability & Search Modules
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

---

## 1. Document Overview & Scope
This document provides the formal **Rational Unified Process (RUP) Use-Case Specifications** for the functional modules assigned to **Ức Nguyễn Anh Võ (Product & Proposal Lead)** in **Project Assignment 3 (PA3)** (cross-referenced with System IDs and embedded diagrams in [`use_case_model.md`](use_case_model.md)):
1. **`UC-REQ-01` (System `UC-14`)**: Post Tuition Request (*Đăng yêu cầu tìm gia sư*).
2. **`UC-REQ-02` (System `UC-14` Included / `UC-REQ-02`)**: Select Learning Schedule & Availability (*Đăng ký lịch học cố định hoặc chọn giờ rảnh để sắp xếp*).
3. **`UC-REQ-03` (System `UC-16`)**: Manage Tuition Applications Queue & Reserve Pool (*Quản lý hàng đợi ứng tuyển lớp học & bảo lưu đơn chờ trong thời gian học thử*).
4. **`UC-SRCH-01` (System `UC-12`)**: Multi-Criteria Search & Filter Tutors (*Tìm kiếm và lọc gia sư đa tiêu chí*).
5. **`UC-SRCH-02` (System `UC-13`)**: View Detailed Tutor Profile & Verified Ratings (*Xem hồ sơ chi tiết gia sư và đánh giá xác thực*).

> **Architectural Actor Clarification:**
> * **Learner (Parent/Student):** Directly initiates `UC-REQ-01` (Post Tuition Request), configures weekly fixed schedule or free slots via `UC-REQ-02`, searches marketplace via `UC-SRCH-01/02`, and reviews applicants via `UC-REQ-03`.
> * **Tutor:** Does **NOT** post tuition requests. Tutors browse open tuition requests on the Class Board and submit applications (`UC-15: Apply for Class`). Submitted applications then populate the Learner's application queue (`UC-REQ-03`).

Each specification includes actors, preconditions, detailed step-by-step basic flows, extensive alternative/exception flows, postconditions, special requirements, and corresponding UI prototype screen references following [the current shared UI/UX guidelines](shared-ui-ux-guidelines.md) and [shared prototype](prototype-shared-ui-ux.html).

---

## 2. Use-Case Specifications

### 2.1. Use-Case Specification: UC-REQ-01 – Post Tuition Request

#### 1. Identification
* **Use-Case ID:** `UC-REQ-01`
* **Use-Case Name:** Post Tuition Request
* **Primary Actor:** Learner (Parent or Student)
* **Secondary Actors:** System, External Email Service

#### 2. Brief Description
A logged-in Learner creates and publishes a new tuition request on the public Class Board. The request specifies the academic subject, grade level, target learning goals, tuition amount and unit, required sessions/week, duration per session for hourly pricing, teaching format (In-person / Online), student address/district, and required weekly schedule. Once published, qualified tutors can discover and apply for the class.

#### 3. Preconditions
1. The Learner has registered an account and successfully logged into the platform.
2. The user is in `Learner Mode`.

#### 4. Flow of Events

##### 4.1. Basic Flow (Main Success Scenario)
| Step | Actor Action | System Response |
| :---: | :--- | :--- |
| **1** | The Learner navigates to the Class Board and clicks the **"Post a Tuition Request"** (`Đăng yêu cầu tìm gia sư`) button. | Displays the structured tuition request form with clear input sections (Subject, Level, Budget, Location, Availability). |
| **2** | The Learner selects the **Subject** (e.g., Mathematics, English, Physics) and **Grade Level** (e.g., Grade 9, Grade 12, University Entrance). | Dynamically adjusts the suggested hourly budget range based on market benchmarks. |
| **3** | The Learner enters tuition amount/unit, required sessions/week and hours/session if hourly, then selects the **Teaching Format**. | Validates a positive tuition amount and positive frequency/duration; displays four-week monthly tuition as the brokerage fee basis. The prototype supports both hourly and per-session pricing. |
| **4** | If In-person format is chosen, the Learner selects the **District** (e.g., District 5, Thu Duc City) and provides the street address. | Geocodes the general district for public display (exact home address is kept private until matching). |
| **5** | The Learner defines the schedule preference by invoking `UC-REQ-02` (Select Learning Schedule & Availability). | Records either a fixed recurring schedule or flexible available time slots. |
| **6** | The Learner enters student notes (e.g., *"Focus on geometry revision and national exam preparation"*). | Performs client-side character count and input sanitization. |
| **7** | The Learner clicks **"Review & Publish Request"**. | Displays a confirmation summary modal showing all entered details, privacy terms, and matching rules. |
| **8** | The Learner confirms the submission by clicking **"Publish to Class Board"**. | Generates a unique Class Request ID, stores the record with status `Available`, posts it to the Class Board, and displays a success notification with a direct link to track applications. |

##### 4.2. Alternative Flows
* **4.2.1. Incomplete Required Fields (Validation Error):**
  * At Step 7, if any mandatory field (Subject, Grade, Budget, District, or Schedule Configuration) is blank:
  * The system highlights the missing fields in red with descriptive helper text (e.g., *"Please specify an hourly budget"*).
  * The form prevents submission, keeping all previously entered data intact. The flow resumes at Step 2.
* **4.2.2. Invalid Tuition Amount:**
  * At Step 3, a missing, non-numeric, zero or negative tuition amount prevents progression.
  * The system asks the Learner to enter a positive tuition amount and preserves the remaining form data.
* **4.2.3. Learner Cancels Creation:**
  * At any point before Step 8, the Learner clicks **"Cancel"** or navigates away:
  * The system displays a confirmation dialog: *"Discard unsaved request?"*.
  * If confirmed, unsaved inputs are cleared, and the user returns to the Class Board without creating a record.
* **4.2.4. Temporary Network Failure on Submission:**
  * At Step 8, if the database connection drops:
  * The system displays an error alert: *"Unable to publish request. Your draft has been preserved. Please retry"*.
  * The Learner can click **"Retry"** without re-typing.

#### 5. Postconditions
* **Success:** A new tuition request record is created in Supabase with status `Available`. The request is immediately visible to tutors on the Class Board.
* **Failure:** No record is committed; the Learner remains on the form with entered values intact.

#### 6. Special Requirements
* **Tuition & Brokerage Basis:** Use four weeks per month: monthly tuition = price/session × sessions/week × 4, or price/hour × hours/session × sessions/week × 4. This monthly tuition is the basis for the 30%/35% brokerage fee. For unequal fixed session lengths, use price/hour × total scheduled hours/week × 4; flexible availability windows are options, not the number of lessons purchased. Example: 200,000 VND/hour × 2 hours × 2 sessions/week × 4 = 3,200,000 VND/month; 30% = 960,000 VND, 35% = 1,120,000 VND, separate deposit excluded. Review shows frequency, unit, duration, monthly amount and fee basis. Flexible availability does not inflate teaching frequency.
* **Form Auto-Save:** The form should cache draft values in local storage so page refreshes do not lose data.
* **Privacy Guard:** Learner phone numbers and exact street numbers MUST NOT be visible on the public Class Board. Only the City, District, and Grade are shown.

---

### 2.2. Use-Case Specification: UC-REQ-02 – Select Learning Schedule & Availability Slots

#### 1. Identification
* **Use-Case ID:** `UC-REQ-02`
* **Use-Case Name:** Select Learning Schedule & Availability Slots
* **Primary Actor:** Learner
* **Secondary Actors:** System, Tutor

#### 2. Brief Description
During tuition request creation, the Learner selects one of two modes, without creating a trial booking:
1. **Fixed (UC-REQ-02a / UC-14a):** Exact weekly days and custom session times. Count scheduled sessions/week and derive each duration; sum weekly teaching hours for hourly monthly tuition when lengths vary.
2. **Flexible (UC-REQ-02b / UC-14b):** Custom available windows, plus intended sessions/week and hours/session recorded separately. Availability windows are not billable sessions. Tutor and Learner agree on an official recurring schedule after contact release.

Reporting starts after verified payment releases learner contact details, not at selection. Prepaid with flexible availability: agree and report the official recurring days and times within 24h of prepaid fee receipt (fee_paid_at + 24h); a fixed schedule already posted by the Learner needs no repeat report. Postpaid: within deposit_paid_at + 24h, report the official recurring schedule for flexible requests and the first trial date, start and end time for both fixed and flexible requests; retain the posted fixed recurring schedule. Initial reporting occurs before the trial, separately from the post-trial decision window.

#### 3. Preconditions
1. The Learner is creating a tuition request; this use case does not book a trial.
2. The schedule configuration widget is rendered on the screen.

#### 4. Flow of Events

##### 4.1. Basic Flow (Main Success Scenario)
| Step | Actor Action | System Response |
| :---: | :--- | :--- |
| **1** | The Learner reaches the **"Weekly Schedule & Availability"** section of the tuition form. | Displays the schedule configuration widget allowing the Learner to choose between two modes: **Option A (Fixed Recurring Schedule)** and **Option B (Flexible Free Slots to Arrange)**. |
| **2** | **Fixed:** Select weekly days and independent custom start/end times. | Validate HH:mm and end after start; show sessions/week, each session duration and four-week tuition. No trial date is chosen here. |
| **3** | **Flexible:** Select available windows for coordination. | Validate windows; keep intended sessions/week and hours/session separate from window count. Explain initial reporting after contact release. |
| **4** | Review the frequency, duration and tuition basis. | Fixed: derive from scheduled ranges. Flexible: validate positive frequency/duration and enough usable weekly availability; do not count unused windows as lessons. |
| **5** | The Learner clicks **"Save Schedule Configuration"** to confirm. | Stores the schedule preference array in the parent form and advances to the next step. |

##### 4.2. Alternative Flows
* **4.2.1. Zero Slots Selected:**
  * If the Learner tries to save or submit without selecting any slot or fixed schedule:
  * The schedule container displays an error alert: *"Please select your weekly study schedule or available free time slots"*.
  * The form prevents progression until at least one valid slot is selected.
* **4.2.2. Fixed Schedule Handoff:** Use the posted recurring schedule; there is no in-app choice of the earliest two trial dates. Prepaid requires no repeat report. Postpaid still reports the agreed first trial date/start/end within 24h of deposit receipt.
* **4.2.3. Flexible Schedule Handoff:** Reporting starts after verified payment releases learner contact details, not at selection. Prepaid with flexible availability: agree and report the official recurring days and times within 24h of prepaid fee receipt (fee_paid_at + 24h); a fixed schedule already posted by the Learner needs no repeat report. Postpaid: within deposit_paid_at + 24h, report the official recurring schedule for flexible requests and the first trial date, start and end time for both fixed and flexible requests; retain the posted fixed recurring schedule. Initial reporting occurs before the trial, separately from the post-trial decision window. These reports belong to UC-17; this form only captures request preferences and tuition inputs.
* **4.2.4. Modifying Selected Slots:**
  * The Learner clicks on an active slot or changes time range:
  * The system deselects the slot, updates the schedule preview, and re-validates the configuration in real time.

#### 5. Postconditions
* **Success:** A valid schedule configuration JSON (storing mode `fixed` or `flexible`, selected days, custom start/end time, tuition unit, sessions/week, session durations and four-week monthly basis) is attached to the tuition request.
* **Failure:** The Learner cannot submit the parent request form until a valid schedule configuration is selected.

#### 6. Special Requirements
* **Mobile Responsiveness:** On mobile viewports (< 768px), the 7-day matrix switches from a wide grid to a day-by-day swipeable carousel or collapsible accordion.

![Post Tuition Request and 7-Day Weekly Availability Grid (UC-REQ-01 & UC-REQ-02)](../images/tuition_request_search/post_tuition_request_schedule.png)

---

### 2.3. Use-Case Specification: UC-REQ-03 – Manage Tuition Applications Queue

#### 1. Identification
* **Use-Case ID:** `UC-REQ-03`
* **Use-Case Name:** Manage Tuition Applications Queue
* **Primary Actor:** Learner, System
* **Secondary Actors:** Tutor, External Email Service

#### 2. Brief Description
The Learner reviews verified applicants and explicitly selects one. During 01/12/2026–31/01/2027 inclusive (Vietnam time), selected tutors may choose 30% prepaid or 35% postpaid with a separate 100,000 VND deposit. From 01/02/2027, new commitments use 35% prepaid only; valid deposits paid during the pilot retain the postpaid terms even if the first lesson occurs later. Selection is not assignment. The selected tutor receives an email containing the class ID, monthly tuition basis, eligible plans, amount payable (prepaid fee or 100,000 VND deposit), and deadline to open a payment session: selected_at + 24h. Each QR remains valid for a full 15 minutes from qr_created_at, including when opened at hour 23:59. For postpaid continuation, confirm and open the fee session by first_trial_end_at + 24h, then receive the same full 15 minutes to pay. A payment is on time only if the bank records successful completion of the full required transfer within 15 minutes of QR creation. The session ends when those 15 minutes expire. The application may receive the notification and reconcile the payment later; that delay neither changes the actual bank-recorded completion time nor extends or reopens the session. Actual late transfers go to Admin review (UC-22), not automatic assignment. Other applicants remain Pending until verified eligible full payment records Assigned. A postpaid deposit and first lesson are not assignment; the first lesson is charged normal tuition.

#### 3. Preconditions
1. The Learner has an active tuition request on the Class Board with status `Available`.
2. One or more verified tutors have submitted teaching applications for this request.

#### 4. Flow of Events

##### 4.1. Basic Flow (Main Success Scenario)
| Step | Actor Action | System Response |
| :---: | :--- | :--- |
| **1** | The Learner navigates to **"My Requests"** (`Yêu cầu của tôi`) and selects a request showing an **"Applications Received"** badge (e.g., *"3 Tutors Applied"*). | Displays the applicant queue listing candidate summary cards (tutor avatar, full name, university, major, GPA/ratings, proposed hourly rate, and profile link). |
| **2** | The Learner clicks **"View Profile"** on an applicant card. | Opens the tutor's verified profile modal (`UC-SRCH-02`) showcasing verified badges, past parent reviews, and credentials. |
| **3** | Learner selects one candidate and confirms the choice. | Record selection, keep others Pending, and email the selected tutor the class ID, four-week monthly tuition, eligible plans, amounts and deadline to open payment (selected_at + 24h). Do not assign the class. |
| **4** | Selected tutor chooses an eligible plan in UC-18 and opens initial fee/deposit QR by selection + 24h. | Grant a full 15 minutes from QR creation. Prepaid: on verified timely full payment, assign without trial, release contact details and proceed to Step 9. Flexible requests still require reporting within fee_paid_at + 24h; fixed use the posted schedule. |
| **5** | Postpaid tutor pays the separate 100,000 VND deposit. | Verify receipt, release contact and start initial reporting deadline deposit_paid_at + 24h; class is not Assigned. Others stay Pending. |
| **6** | Tutor coordinates directly with Learner and reports the first trial date/start/end, plus official recurring schedule if flexible, within 24h of deposit receipt. | Retain the posted fixed recurring schedule; record initial report before trial, not during the post-trial decision window. |
| **7** | Conduct the first trial lesson at normal tuition. | Keep reserve applications Pending. Start the separate decision/open-payment deadline first_trial_end_at + 24h. |
| **8** | By that deadline, tutor confirms continuation and opens fee QR, or cancels with a mandatory reason. | QR allows a full 15 minutes to pay the full 35% fee (no deposit deduction). Only verified timely full fee receipt records Assigned; schedule deposit refund within 24h of verification. Cancellation follows alternative 4.2.1. |
| **9** | System records official assignment after verified eligible full fee payment. | Close and email remaining pending applicants that the class has been assigned. Do not send this notice upon selection, deposit, schedule reporting or continuation confirmation alone. |

##### 4.2. Alternative Flows
* **4.2.1. Trial Lesson Unsuccessful or Cancelled (Reserve Queue Activation):**
  * If the trial lesson is completed but either the Learner or Tutor decides not to proceed, or the trial is cancelled:
  * After the cancellation with reason is recorded and the center reopens recruitment, the request returns to `Available`; deposit arbitration remains in UC-22.
  * The unselected candidate applications remain in `Pending` status in the active queue.
  * The Learner can immediately review the remaining candidate pool and select the next tutor for a trial lesson without having to recreate or re-publish the tuition request.
* **4.2.2. Tutor Withdraws Application Before Selection:**
  * While the queue is pending, an applicant tutor withdraws their application:
  * The system removes the tutor from the candidate queue and notifies the Learner via an in-app toast: *"Tutor [Name] has withdrawn their application"*.
  * If other applicants remain, the Learner continues reviewing.
* **4.2.3. Learner Closes Request Entirely:**
  * The Learner clicks **"Close Request"** (e.g., found tutor offline or schedule changed):
  * The system prompts for a cancellation reason, marks the request `Cancelled`, and emails all queue applicants that the request is closed.
* **4.2.4. Learner Initiates Chat Before Deciding:**
  * The Learner clicks **"Send Message"** on an applicant card before confirming:
  * System launches the In-App Messaging drawer (`UC-20`) with temporary candidate status (contact numbers obscured).
* **4.2.5. Postpaid Payment Success Time & Delayed Reconciliation:**
  * When a tutor confirms continuation near the conclusion of the 24-hour post-trial window (e.g., at the 23-hour 59-minute mark):
  * The system generates a dynamic VietQR payment code with an active 15-minute countdown.
  * A payment is on time only if the bank records successful completion of the full required transfer within 15 minutes of QR creation. The session ends when those 15 minutes expire. The application may receive the notification and reconcile the payment later; that delay neither changes the actual bank-recorded completion time nor extends or reopens the session.
  * Example: QR at 10:00 expires at 10:15. Bank-recorded success at 10:14, with the application receiving/reconciling the result at 10:16, is on time. Actual bank-recorded success at 10:16 is late and goes to Admin review. Starting the transfer before 10:15 does not make a later successful completion on time.
  * Verified on-time success can be applied after session expiry, without extending the session. Class assignment and deposit refund still require verification; an uncertain result must be checked before another payment attempt.

#### 5. Postconditions
* **Success:** Only after verified timely full fee payment under the eligible prepaid/postpaid plan, the class request transitions to `Assigned`. Exactly one tutor is officially assigned. Remaining applicants receive courteous emails and their queues are cleanly closed.
* **Failure / Ongoing Trial:** During the trial period, reserve applications remain safely in `Pending` status to guarantee a seamless fallback if the trial lesson does not match.

![Candidate Applications Queue and Trial Reserve Management (UC-REQ-03)](../images/tuition_request_search/candidate_applications_queue.png)

---

### 2.4. Use-Case Specification: UC-SRCH-01 – Multi-Criteria Search & Filter Tutors

#### 1. Identification
* **Use-Case ID:** `UC-SRCH-01`
* **Use-Case Name:** Multi-Criteria Search & Filter Tutors
* **Primary Actor:** Learner (or Guest)
* **Secondary Actors:** System, Google Gemini AI (Optional Extension)

#### 2. Brief Description
A Learner or Guest searches for qualified tutors using a comprehensive multi-criteria filter panel. Filtering criteria include **Subject** (Toán, Tiếng Anh, Vật lý, Hóa học, Ngữ văn, Sinh học, Tin học), **Grade Level** (Lớp 1-5, Lớp 6-9, Lớp 10, Lớp 11, Lớp 12, Đại học / Khác), **Gender** (Nam, Nữ), **Province/City** (TP. Hồ Chí Minh, Hà Nội, Đà Nẵng, Toàn quốc / Online), and **Salary/Tuition Range** (Dưới 1 triệu, Từ 1 - 2 triệu, Trên 2 - 3 triệu, Trên 3 - 4 triệu, Trên 4 - 5 triệu, Trên 5 triệu). The system provides flexible sorting options: **Default Sorting by Rating** (Đánh giá cao nhất), **Salary: Low to High** (Mức lương từ thấp đến cao), and **Salary: High to Low** (Mức lương từ cao đến thấp). The system displays matching verified tutor cards in real time with pagination rules (10 items per page when total results exceed 10; without pagination controls when total results ≤ 10) and interactive "View Profile" links.

#### 3. Preconditions
1. The user navigates to the `/tutors` marketplace page.

#### 4. Flow of Events

##### 4.1. Basic Flow (Main Success Scenario)
| Step | Actor Action | System Response |
| :---: | :--- | :--- |
| **1** | The user lands on the **Tutor Search Page**. | Displays the search bar, filter panel, and default list of verified tutors sorted automatically by **Rating: High to Low** (`★ 5.0` to `★ 4.6`) with verified badges and active status. |
| **2** | The user selects filter parameters: **Subject** (e.g., *"Toán học"*), **Grade Level** (e.g., *"Lớp 12"*), **Gender** (e.g., *"Nam"* or *"Nữ"*), and **Province/City** (e.g., *"TP. Hồ Chí Minh"*). | Dynamically filters candidate records matching the selected parameters in real time. |
| **3** | The user chooses a **Salary Range** (e.g., *"Từ 1 triệu - 2 triệu"* or *"Trên 2 triệu - 3 triệu"*). | Narrows the candidate results strictly to tutors within the selected tuition fee tier. |
| **4** | The user selects **Sorting Preference** (e.g., *"Mức lương từ thấp đến cao"*, *"Mức lương từ cao đến thấp"*, or *"Đánh giá cao nhất"*). | Instantly re-orders the result cards and updates the live counter badge (e.g., *"10 kết quả"*, *"3 kết quả"*). |
| **5** | The user browses the result cards showing tutor avatar, name, verified university badge, tuition rate, and rating score. | Displays responsive cards with full credential badges. Pagination controls appear only when total results exceed 10; if count ≤ 10, all cards display cleanly on a single page. |
| **6** | The user clicks on **"Xem hồ sơ"** on a tutor card. | Invokes `UC-SRCH-02` (View Detailed Tutor Profile), rendering the selected tutor's full qualifications and review history. |

##### 4.2. Alternative Flows
* **4.2.1. No Matching Tutors Found (Zero Results):**
  * At Step 4, if no tutor matches the strict combination of criteria (e.g., rare subject in a specific district within low budget):
  * The system displays a helpful empty state screen: *"No verified tutors found matching these exact filters"*.
  * Provides actionable recovery suggestions:
    1. Click **"Reset Filters"** to clear constraints.
    2. Click **"Expand Search Radius"** (e.g., switch to Online tutoring).
    3. Click **"Ask AI Consultant"** (`UC-23`) to find near-match recommendations.
    4. Click **"Post to Class Board"** (`UC-REQ-01`) so tutors can come to you.
* **4.2.2. Invalid Filter Values (Min Price > Max Price):**
  * If the user manually types budget inputs where minimum exceeds maximum:
  * The system auto-corrects values or displays an inline error: *"Minimum budget cannot exceed maximum budget"*.
* **4.2.3. Natural Language Search via AI Consultant (Extend):**
  * The user types an unstructured query in the search bar (e.g., *"Tìm gia sư dạy Toán lớp 9 ôn thi vào 10 ở Quận 5 giá dưới 250k"*):
  * System detects natural language intent and prompts: *"Search with AI Assistant?"*.
  * Invokes `UC-23`, parsing the sentence into structured filters automatically.

#### 5. Postconditions
* **Success:** Tutors matching the exact search criteria are presented to the user with accurate ratings and pricing.
* **Failure:** Clear empty state messaging with recovery options is shown; no application crash occurs.

![Multi-Criteria Search and Filter Tutors Interface (UC-SRCH-01)](../images/tuition_request_search/search_filter_tutors.png)

---

### 2.5. Use-Case Specification: UC-SRCH-02 – View Detailed Tutor Profile & Verified Ratings

#### 1. Identification
* **Use-Case ID:** `UC-SRCH-02`
* **Use-Case Name:** View Detailed Tutor Profile & Verified Ratings
* **Primary Actor:** Learner (or Guest)
* **Secondary Actors:** System

#### 2. Brief Description
The Learner views the comprehensive public profile of a selected tutor. The profile displays official administrative verification badges (Student ID, Degree/Transcript verified), university major, detailed personal biography, teaching experience, hourly rate, teaching subjects, and past verified ratings and text reviews from other learners.

#### 3. Preconditions
1. The tutor has an `Approved` verification status by administrators.
2. The tutor's profile is set to `Public`.

#### 4. Flow of Events

##### 4.1. Basic Flow (Main Success Scenario)
| Step | Actor Action | System Response |
| :---: | :--- | :--- |
| **1** | The Learner clicks on a tutor card from Search Results (`UC-SRCH-01`) or Class Applications (`UC-REQ-03`). | Loads and renders the tutor's dedicated profile view (`/tutors/[tutorId]`). |
| **2** | The Learner inspects the **Credential Verification Section**. | Displays official trust badges: `✔ Student ID Verified`, `✔ Academic Transcript Verified`, `✔ Enrolled at HCMUS`. (Raw identity card images are strictly protected and never displayed publicly). |
| **3** | The Learner reads the tutor's biography, teaching methodology, subjects taught, and achievements. | Displays formatted Markdown bio, honors, and certificates. |
| **4** | The Learner scrolls to the **Reviews & Ratings Section**. | Displays average 5-star rating score, breakdown histogram, and chronologically verified reviews left by confirmed learners. |
| **5** | The Learner checks the tutor's **Teaching Subjects & Hourly Rates**. | Displays the tutor's qualified subjects, grade levels, district coverage, and hourly rates. |
| **6** | The Learner decides to proceed and clicks **"Send Message"** or **"Invite to Class"**. | Launches direct in-app messaging (`UC-20`) to coordinate directly with the tutor, or invites the tutor to apply for one of the learner's active tuition requests on the Class Board (`UC-REQ-01`). |

##### 4.2. Alternative Flows
* **4.2.1. Tutor Profile Temporarily Unavailable:**
  * If the tutor has toggled their availability status to `Inactive` or their account is under administrative audit:
  * The system displays: *"This tutor is currently not accepting new students"*.
  * The connection action is disabled, and the system recommends similar verified tutors.
* **4.2.2. Unauthenticated User Clicks Action:**
  * If a Guest clicks "Send Message" or "Invite to Class":
  * The system triggers a sign-in modal prompting the user to log in or register with Email OTP before continuing.

#### 5. Postconditions
* **Success:** Full verified tutor profile details, credentials, and reviews are safely rendered.
* **Failure:** An appropriate 404 or inactive notification is shown if the profile does not exist.

![Verified Tutor Detailed Profile and Parent Reviews (UC-SRCH-02)](../images/tuition_request_search/tutor_profile_modal.png)

---

## 3. UI Prototype Screen Flow & Visual Mockups

The interactive [prototype](prototype_tuition_request_search.html) is maintained by **Ức Nguyễn Anh Võ** and is delivered as a single self-contained HTML file. It embeds the current shared styles, feature interactions, Bridge Sans Regular/Bold fonts and their redistribution license. Open the HTML directly in a browser; it needs no server, network or sibling asset folders. A collapsible **Menu mô phỏng** follows the authentication prototype: a single grouped list of named cases sets the account, destination and fixture data together. Each case provides **Bạn thao tác** instructions and **Kết quả cần thấy**. Use **Chạy lại tình huống** to reset that case, **Tình huống kế tiếp** to go through cases in order, or **Ẩn menu mô phỏng** / `capture=1` to hide test controls. The menu counts cases opened in the current browser session; that count is not an automated pass result. Switching cases asks before discarding a dirty draft or unresolved submission.

The current [use-case model and diagrams](use_case_model.md), [Vision](../requirements/vision_document.md) and [Changes report](../requirements/Changes_vision.md) govern HOME-01, UC-11 and class assignment. The prototype is an in-memory demonstration: authentication, persistence, payment reconciliation and email delivery are simulated. Old screenshots illustrating a direct trial booking wizard or Learner-controlled assignment are superseded by the handoff and recorded-state examples below.

### Guided Prototype Testing

Open **Menu mô phỏng**, then choose one of 35 named cases grouped into public access, tutor search, request creation, errors/unknown outcomes, candidate queues, tutor applications and session/permissions. The menu sets a valid account and matching page/state automatically, so a tester never has to construct combinations such as Admin with a Tutor-only transaction page. Read the action and expected-result panels, interact with the page, then rerun the case or use the next-case button. These are seeded browser demonstrations, not automatic proof that backend operations succeeded. Existing direct scenario URLs remain available for screenshot replay.

### 3.1. Screen Flow Diagram

```mermaid
flowchart TD
    Home["HOME-01: Public Landing"] --> Search["Search & Filter Tutors"]
    Home --> Board["Public Class Board"]
    Home -->|Guest role action| Prompt["SignInRequired: Sign in / Register / Return"]
    Search --> Profile["Public Tutor Profile & Reviews"]
    Profile -->|Guest protected action| Prompt
    Prompt --> Auth["Authentication; preserve local destination"]
    Auth -->|Learner action| Info["Request: Information"]
    Info -->|Validate| Schedule["Fixed Schedule or Flexible Hours"]
    Schedule -->|Validate| Review["Review All Request Details"]
    Review -->|Confirm; record once| Requests["My Requests"]
    Requests --> Queue["Applicant Queue & Reserve Pool"]
    Queue --> Profile
    Queue -->|Learner confirms candidate selection| Selected["Selected; not Assigned"]
    Selected --> PaymentEmail["Email selected tutor: amount and deadline to open payment"]
    PaymentEmail --> FeeHandoff["UC-18: open QR within 24h; full 15 minutes to pay"]
    Board --> Detail["Public Class Details"]
    Detail -->|Verified Tutor; confirm once| Applications["My Applications: Pending"]
    Calendar["UC-11: View Calendar"] -->|Read only| Recorded["Recorded Schedule & Learner Availability"]
```

### 3.2. Prototype Screen Mockups & Visual Artifacts

The core screenshots below were recaptured from an isolated copy of the single-file prototype. The capture manifest identifies refreshed screenshots and records the offline and responsive checks; unchanged screenshots retain their earlier interaction evidence. Reviewer controls are hidden; all names and records are fixtures. Desktop screenshots use 1,440 × 1,000 CSS px (full-page captures may be taller); mobile uses 390 × 844 px. The [capture manifest](../images/tuition_request_search/manifest.json) provides each scenario URL and capture type.

#### 3.2.1. Public Landing & Protected Role Entry (HOME-01)

The Landing Page presents four trust commitments, balanced Hero actions, featured verified tutors and open classes. Header sign-in returns to Landing; protected role actions retain their own destination. Registration verification follows the same return rule.

![Guest Landing Page with public navigation and four trust commitments](../images/tuition_request_search/home_guest.png)

| Case | Evidence |
| --- | --- |
| Guest selects Trở thành gia sư | [SignInRequired; tutor profile destination](../images/tuition_request_search/home_tutor_auth_required.png) |
| Guest selects Đăng yêu cầu học | [SignInRequired; request creation destination](../images/tuition_request_search/home_request_auth_required.png) |
| Registration preserves return context | [Authentication destination](../images/tuition_request_search/auth_preserved_return.png) |
| Guest selects Đặt học thử on tutor profile | [Protected tutor action](../images/tuition_request_search/profile_guest_auth_required.png) |
| Sign-out restores public state | [Guest Landing after sign-out](../images/tuition_request_search/signout_guest.png) |

#### 3.2.2. Search, Filters & Tutor Profiles (UC-12 / UC-13)

Search uses real combined filtering by subject, grade, gender, school/training institution and area/district, plus sorting over the fixture list, with ten results per page. Grade options are **Lớp 1** through **Lớp 12** individually, followed by **Đại học** and **Khác — Người đi làm / Học thêm**. Representative tutors cover every level, including English for working adults; changing a filter does not use grouped school-grade ranges. Filters and list position remain when returning from a tutor profile. Monthly budget tiers use an explicit estimate of **8 hours/month**; profile and card prices are **₫/hour**. This presentation estimate is not a billing rule.

![Search with independent role navigation and active page matching](../images/tuition_request_search/search_filter_tutors.png)

| Case | Evidence |
| --- | --- |
| Price ascending | [Low to high](../images/tuition_request_search/search_sort_salary_asc.png) |
| Price descending | [High to low](../images/tuition_request_search/search_sort_salary_desc.png) |
| Math and Grade 12 | [Combined filters](../images/tuition_request_search/search_filter_math_grade12.png) |
| Female tutors | [Gender filter](../images/tuition_request_search/search_filter_gender_female.png) |
| Monthly budget 1–2 million VND | [Explicit hourly-to-monthly estimate](../images/tuition_request_search/search_filter_salary_range.png) |
| No results; filters remain removable | [Empty results and recovery](../images/tuition_request_search/search_empty_results.png) |
| Nguyễn Văn A | [Public profile and verified reviews](../images/tuition_request_search/tutor_profile_modal.png) |
| Trần Thị B | [Public profile and verified reviews](../images/tuition_request_search/tutor_profile_female_top_rated.png) |
| Signed-in trial action | [Coordination handoff, without a booking wizard](../images/tuition_request_search/trial_coordination_handoff.png) |

The trial action preserves the selected tutor and authentication context. It does not create an appointment or assign a class. Subsequent coordination and fee settlement belong to UC-17/UC-18.

#### 3.2.3. Request Creation & Learning Availability (UC-14)

The form uses three validated steps: class information, learning availability, then full review. The same 14 distinct grade levels are used as in search; **Đại học** and **Khác** are separate choices. For **Khác**, helper text explains working-adult or additional-learning needs and the goals/notes field preserves a request such as workplace English. Prices, learning format, private address, notes and all day/time selections appear before publishing. Fixed and flexible options allow distinct **24-hour HH:mm** ranges per selected day. A user must explicitly confirm publishing; retries never invent a successful response.

The prototype supports **VND/hour** and **VND/session**, selected in the first step and preserved in the review and public class details. Fixed schedules derive sessions/week and total weekly hours from the selected day ranges. Flexible schedules ask for intended sessions/week and hours/session separately from available windows. Both show **four-week monthly tuition as the brokerage fee basis** (price/session × sessions/week × 4, or price/hour × weekly teaching hours × 4), with 30%/35% amounts and the dated plan policy; the separate 100,000 VND deposit is not deducted. For example, four available windows with two planned two-hour lessons at 200,000 VND/hour still means 3,200,000 VND/month. Invalid frequency/duration or too few usable days blocks progression.

![Fixed schedule inside the shared 720 px form shell](../images/tuition_request_search/post_tuition_request_schedule.png)

| Case | Evidence |
| --- | --- |
| Step 1: subject, level, price, location and notes | [Request information](../images/tuition_request_search/request_information.png) |
| Required-field and price validation | [Linked error summary](../images/tuition_request_search/request_validation_errors.png) |
| One fixed day | [One session](../images/tuition_request_search/schedule_fixed_1_session.png) |
| Two fixed days | [Two sessions](../images/tuition_request_search/schedule_fixed_2_sessions.png) |
| Three days with independent hours | [Three sessions](../images/tuition_request_search/schedule_fixed_3_sessions.png) |
| No fixed day selected | [Selection warning](../images/tuition_request_search/schedule_fixed_zero_validation.png) |
| Four flexible days with editable hours | [Flexible availability](../images/tuition_request_search/schedule_flexible_slots.png) |
| No flexible day selected | [Selection warning](../images/tuition_request_search/schedule_flexible_zero_validation.png) |
| End time before start time | [Time-range error](../images/tuition_request_search/schedule_invalid_time.png) |
| Step 3: complete information before publishing | [Review](../images/tuition_request_search/request_review.png) |
| Recorded request after explicit publishing | [Published request](../images/tuition_request_search/request_published.png) |
| Unsaved changes on navigation/cancel | [Keep editing or discard](../images/tuition_request_search/request_discard_confirmation.png) |
| Save failure retains safe input | [Failure state](../images/tuition_request_search/request_load_failure.png) |
| Uncertain submission; status check before retry | [Unknown outcome](../images/tuition_request_search/request_outcome_unknown.png) |

#### 3.2.4. Applicant Queue, Class Board & Tutor Applications (UC-15 / UC-16)

The Learner selects a candidate and sees **Chờ gia sư xác nhận**. Selection alone does not assign the class. During a postpaid trial, reserve applicants stay pending. **Đã giao lớp** is a recorded fixture after payment reconciliation, with reserve closure/notification copy; the Learner has no button that bypasses UC-17/UC-18.

The selection confirmation explains the request's monthly tuition basis, the selected-tutor payment email, **24 hours to open payment**, and the **full 15-minute QR validity**. The prototype sends no real email and opens no payment session; those operations belong to UC-18.

![Trial in progress with preserved reserve applicants](../images/tuition_request_search/candidate_applications_queue.png)

| Case | Evidence |
| --- | --- |
| Candidate selection, monthly basis and payment-request handoff | [Selection confirmation](../images/tuition_request_search/candidate_selection_payment_notice.png) |
| Recorded assignment and closed reserve applications | [Assigned state](../images/tuition_request_search/candidate_confirm_assigned.png) |
| Tutor browsing public open classes | [Class board](../images/tuition_request_search/tutor_mode_class_board.png) |
| Confirm application before sending | [Application confirmation](../images/tuition_request_search/tutor_apply_confirmation.png) |
| Submitted application visible once, pending review | [My Applications](../images/tuition_request_search/tutor_applications.png) |

#### 3.2.5. Header, Identity, Session & Calendar Cases

One shared outer layout owns Header, Main, Footer and the body-level modal portal. Public, Learner, Tutor and Admin navigation comes from a single feature navigation map. Account, Tutor profile and verification are distinct destinations. Messages, transactions and other-module screens show appropriate empty/handoff states rather than false success notifications.

![UC-11 displays recorded appointments and Learner availability without editing controls](../images/tuition_request_search/calendar_view_tutor.png)

| Case | Evidence |
| --- | --- |
| Account menu uses Anh Võ's name and separates destinations | [Account menu](../images/tuition_request_search/account_menu.png) |
| Account information leaves unrelated main links unselected | [Account destination](../images/tuition_request_search/account_destination.png) |
| Unverified applicant attempts Tutor Mode | [Eligibility explanation](../images/tuition_request_search/unverified_tutor_blocked.png) |
| Learner calendar | [Recorded calendar](../images/tuition_request_search/calendar_view_learner.png) |
| No appointments in selected week | [Empty calendar](../images/tuition_request_search/calendar_empty.png) |
| Session loading with no private form | [Loading](../images/tuition_request_search/session_loading.png) |
| Expired session on a private URL | [Expiry and sign-in protection](../images/tuition_request_search/session_expired.png) |
| Admin header without a role/area toggle | [Admin navigation](../images/tuition_request_search/admin_header.png) |

#### 3.2.6. Responsive & Accessibility Evidence

| Case | Evidence |
| --- | --- |
| Public home at 390 px | [Mobile Landing](../images/tuition_request_search/home_guest_mobile.png) |
| Guest compact navigation | [Guest menu](../images/tuition_request_search/guest_mobile_menu.png) |
| Tutor compact navigation and account group | [Tutor menu](../images/tuition_request_search/tutor_mobile_menu.png) |
| Full-viewport sign-in overlay with three reachable actions | [Mobile modal](../images/tuition_request_search/auth_required_mobile.png) |
| Stacked schedule fields and readable step names | [Mobile form](../images/tuition_request_search/schedule_mobile.png) |
| Tutor Header at 390 / 768 / 1,024 / 1,440 px | [390](../images/tuition_request_search/tutor_header_390.png), [768](../images/tuition_request_search/tutor_header_768.png), [1024](../images/tuition_request_search/tutor_header_1024.png), [1440](../images/tuition_request_search/tutor_header_1440.png) |
| Text enlarged to 200%, without page overflow | [Desktop](../images/tuition_request_search/text_zoom_200_desktop.png), [Mobile](../images/tuition_request_search/text_zoom_200_mobile.png) |

The guide embedded in the HTML and the capture manifest distinguish verified interactions from fixture-only business states. Authentication, backend permissions, real emails/payments, durable drafts and cross-module scheduling require their owning implementation; these screenshots demonstrate the prototype UI.
