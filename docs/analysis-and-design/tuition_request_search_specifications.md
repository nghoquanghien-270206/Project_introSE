# Use-Case Specifications: Tuition Request, Availability & Search Modules
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

---

## 1. Document Overview & Scope
This document provides the formal **Rational Unified Process (RUP) Use-Case Specifications** for the functional modules assigned to **Ức Nguyễn Anh Võ (Product & Proposal Lead)** in **Project Assignment 3 (PA3)** (cross-referenced with System IDs in [`use_case_model.md`](use_case_model.md) and [`use_case_diagrams.md`](use_case_diagrams.md)):
1. **`UC-REQ-01` (System `UC-14`)**: Post Tuition Request (*Đăng yêu cầu tìm gia sư*).
2. **`UC-REQ-02` (System `UC-14` Included / `UC-REQ-02`)**: Select Learning Schedule & Availability (*Đăng ký lịch học cố định hoặc chọn giờ rảnh để sắp xếp*).
3. **`UC-REQ-03` (System `UC-16`)**: Manage Tuition Applications Queue & Reserve Pool (*Quản lý hàng đợi ứng tuyển lớp học & bảo lưu đơn chờ trong thời gian học thử*).
4. **`UC-SRCH-01` (System `UC-12`)**: Multi-Criteria Search & Filter Tutors (*Tìm kiếm và lọc gia sư đa tiêu chí*).
5. **`UC-SRCH-02` (System `UC-13`)**: View Detailed Tutor Profile & Verified Ratings (*Xem hồ sơ chi tiết gia sư và đánh giá xác thực*).

> **Architectural Actor Clarification:**
> * **Learner (Parent/Student):** Directly initiates `UC-REQ-01` (Post Tuition Request), configures weekly fixed schedule or free slots via `UC-REQ-02`, searches marketplace via `UC-SRCH-01/02`, and reviews applicants via `UC-REQ-03`.
> * **Tutor:** Does **NOT** post tuition requests. Tutors browse open tuition requests on the Class Board and submit applications (`UC-15: Apply for Class`). Submitted applications then populate the Learner's application queue (`UC-REQ-03`).

Each specification includes actors, preconditions, detailed step-by-step basic flows, extensive alternative/exception flows, postconditions, special requirements, and corresponding UI prototype screen references adhering to `prototype-san-hoc-tap-chi-hoc-duong.html`.

---

## 2. Use-Case Specifications

### 2.1. Use-Case Specification: UC-REQ-01 – Post Tuition Request

#### 1. Identification
* **Use-Case ID:** `UC-REQ-01`
* **Use-Case Name:** Post Tuition Request
* **Primary Actor:** Learner (Parent or Student)
* **Secondary Actors:** System, External Email Service

#### 2. Brief Description
A logged-in Learner creates and publishes a new tuition request on the public Class Board. The request specifies the academic subject, grade level, target learning goals, hourly budget, teaching format (In-person / Online), student address/district, and required weekly schedule. Once published, qualified tutors can discover and apply for the class.

#### 3. Preconditions
1. The Learner has registered an account and successfully logged into the platform.
2. The user is in `Learner Mode`.

#### 4. Flow of Events

##### 4.1. Basic Flow (Main Success Scenario)
| Step | Actor Action | System Response |
| :---: | :--- | :--- |
| **1** | The Learner navigates to the Class Board and clicks the **"Post a Tuition Request"** (`Đăng yêu cầu tìm gia sư`) button. | Displays the structured tuition request form with clear input sections (Subject, Level, Budget, Location, Availability). |
| **2** | The Learner selects the **Subject** (e.g., Mathematics, English, Physics) and **Grade Level** (e.g., Grade 9, Grade 12, University Entrance). | Dynamically adjusts the suggested hourly budget range based on market benchmarks. |
| **3** | The Learner enters the **Hourly Budget** (VND/hour) and selects the **Teaching Format** (In-person at home or Online via video call). | Validates that the entered budget meets the system minimum threshold (≥ 100,000 VND/hour). |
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
* **4.2.2. Budget Below Minimum Threshold:**
  * At Step 3, if the Learner enters an hourly rate below 100,000 VND:
  * The system shows an inline advisory warning: *"To ensure student tutor quality, minimum hourly tuition is 100,000 VND/hour"*.
  * The Learner must adjust the amount before proceeding.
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
During tuition request creation (`UC-REQ-01`) or trial lesson scheduling, the Learner interacts with an interactive schedule configuration widget to designate their study timing. To eliminate scheduling rigidities and support real-world tutoring arrangements, the platform provides two flexible scheduling models:
1. **Fixed Recurring Schedule (Lịch học cố định - `UC-REQ-02a`):** The Learner defines fixed weekly study days (e.g., Tuesday & Thursday) and flexible/customizable session hours (e.g., custom time range 18:30 - 20:30, without rigid morning/afternoon/evening shift constraints). The applicant tutor selects one of the earliest two upcoming days within this fixed schedule to conduct the trial lesson.
2. **Flexible Free Slots & Arrangement (Ca rảnh linh hoạt - `UC-REQ-02b`):** The Learner selects general available time slots or windows to negotiate with the tutor. Following the first trial lesson, the tutor and learner agree on an official recurring schedule, and the tutor is strictly obligated to report this finalized schedule back to the center/platform within the 24-hour continuation-confirmation deadline (`first_lesson_end_at + 24h`).

This dual workflow eliminates the previous restriction requiring at least two rigid shifts, granting full flexibility to families while guaranteeing administrative accountability.

#### 3. Preconditions
1. The Learner is creating a tuition request or booking a trial lesson.
2. The schedule configuration widget is rendered on the screen.

#### 4. Flow of Events

##### 4.1. Basic Flow (Main Success Scenario)
| Step | Actor Action | System Response |
| :---: | :--- | :--- |
| **1** | The Learner reaches the **"Weekly Schedule & Availability"** section of the tuition form. | Displays the schedule configuration widget allowing the Learner to choose between two modes: **Option A (Fixed Recurring Schedule)** and **Option B (Flexible Free Slots to Arrange)**. |
| **2** | **Option A (Fixed Recurring Schedule):** The Learner selects days of the week (e.g., Tuesday & Thursday) and specifies session hours via custom time pickers or presets (e.g., 18:30 - 20:30). | Validates that start time precedes end time and session duration meets platform standards (default 90-120 mins). Displays fixed schedule badge: *"✓ Fixed recurring schedule set: T3 & T5 (18:30 - 20:30). Tutor selects 1 of the earliest 2 days for trial lesson"*. |
| **3** | **Option B (Flexible Free Slots):** Alternatively, the Learner selects open time slots across the 7-day matrix to give candidate tutors flexibility. | Validates selected available hours and displays status badge: *"✓ Flexible availability set: Tutor proposes trial time and is obligated to report the agreed fixed schedule within 24h post-trial"*. |
| **4** | The Learner sets the preferred duration per session (default: 90 minutes or 120 minutes). | Automatically binds session duration to the selected slots. |
| **5** | The Learner clicks **"Save Schedule Configuration"** to confirm. | Stores the schedule preference array in the parent form and advances to the next step. |

##### 4.2. Alternative Flows
* **4.2.1. Zero Slots Selected:**
  * If the Learner tries to save or submit without selecting any slot or fixed schedule:
  * The schedule container displays an error alert: *"Please select your weekly study schedule or available free time slots"*.
  * The form prevents progression until at least one valid slot is selected.
* **4.2.2. Tutor Selects Trial Date for Fixed Schedule:**
  * When a tutor applies or confirms a class posted under Option A (Fixed Schedule):
  * The system restricts trial date selection to one of the earliest two upcoming days in the learner's fixed weekly schedule.
* **4.2.3. Mandatory Tutor Schedule Reporting for Flexible Classes:**
  * For classes posted under Option B (Flexible Free Slots):
  * After the trial lesson is completed, during the 24-hour confirmation window (`first_lesson_end_at + 24h`), the tutor is obligated to submit the mutually arranged recurring schedule as part of confirming class continuation.
  * If the tutor attempts to confirm continuation without reporting the agreed recurring schedule, the system blocks completion with a prompt: *"Please report the agreed weekly recurring schedule before finalizing class confirmation"*.
* **4.2.4. Modifying Selected Slots:**
  * The Learner clicks on an active slot or changes time range:
  * The system deselects the slot, updates the schedule preview, and re-validates the configuration in real time.

#### 5. Postconditions
* **Success:** A valid schedule configuration JSON (storing mode `fixed` or `flexible`, selected days, custom start/end time, and duration) is attached to the tuition request.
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
When multiple verified tutors apply for an open tuition request on the Class Board, the platform holds their applications in an organized candidate queue with status `Pending`. The Learner reviews the applicants' verified profiles, compares teaching rates, and selects one candidate to schedule a trial lesson. During the trial period, the class status transitions to `In_Trial`, while the remaining applications are preserved in `Pending` status in the reserve queue. Only after both parties successfully complete the trial lesson and mutually confirm to proceed with official ongoing classes does the class transition to `Assigned`, at which point the remaining pending applications are closed and polite notification emails are dispatched.

#### 3. Preconditions
1. The Learner has an active tuition request on the Class Board with status `Available`.
2. One or more verified tutors have submitted teaching applications for this request.

#### 4. Flow of Events

##### 4.1. Basic Flow (Main Success Scenario)
| Step | Actor Action | System Response |
| :---: | :--- | :--- |
| **1** | The Learner navigates to **"My Requests"** (`Yêu cầu của tôi`) and selects a request showing an **"Applications Received"** badge (e.g., *"3 Tutors Applied"*). | Displays the applicant queue listing candidate summary cards (tutor avatar, full name, university, major, GPA/ratings, proposed hourly rate, and profile link). |
| **2** | The Learner clicks **"View Profile"** on an applicant card. | Opens the tutor's verified profile modal (`UC-SRCH-02`) showcasing verified badges, past parent reviews, and credentials. |
| **3** | The Learner evaluates the applicants and clicks **"Select for Trial Lesson"** on the preferred candidate's card. | Displays a confirmation modal explaining the trial matching protocol: *"Tutor [Name] will be invited to conduct a trial lesson. Other candidate applications will remain on hold in reserve during the trial period."* |
| **4** | The Learner confirms the trial selection. | Updates the selected tutor's application status to `Trial_Scheduled`, transitions the class request status from `Available` to `In_Trial`, and passes the Learner's schedule configuration (`UC-REQ-02`) to the tutor. For fixed schedules, the tutor selects 1 of the earliest 2 days for the trial; for flexible slots, the tutor proposes a time and is bound to report the finalized recurring schedule within 24h post-trial. |
| **5** | The System holds all remaining candidate applications in `Pending` state. | Keeps remaining applications active in reserve; other tutors see an informational status: *"Class in trial lesson. Your application is on hold in reserve queue."* |
| **6** | The trial lesson is conducted. Both Learner and Tutor confirm on the platform to proceed with ongoing classes. | System prompts both sides for mutual confirmation of the match. |
| **7** | Upon mutual confirmation, the System finalizes the class assignment. | Transitions the class request status from `In_Trial` to `Assigned`, records the official recurring schedule (mandatory reporting by tutor within 24h for flexible classes), updates the confirmed tutor's status to `Active_Tutor`, and triggers brokerage fee settlement (`UC-18 / FEE-01`: tutor settles fee plan, with postpaid matches requiring 100,000 VND deposit, 24-hour continuation confirmation, 15-minute QR payment session grace period, 35% fee settlement, and deposit reimbursement). |
| **8** | The System closes the reserve application queue. | Updates all remaining applications from `Pending` to `Closed_Unselected`. |
| **9** | The System dispatches automated email notifications. | Sends courteous automated emails to unselected applicants: *"Thank you for your application for Class #[ID]. The class has officially been assigned after a successful trial. You can explore new opportunities on the Class Board."* |

##### 4.2. Alternative Flows
* **4.2.1. Trial Lesson Unsuccessful or Cancelled (Reserve Queue Activation):**
  * If the trial lesson is completed but either the Learner or Tutor decides not to proceed, or the trial is cancelled:
  * The class status automatically reverts from `In_Trial` back to `Available`.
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
* **4.2.5. Postpaid Fee Settlement Grace Period (15-Minute VietQR Validity):**
  * When a tutor confirms continuation near the conclusion of the 24-hour post-trial window (e.g., at the 23-hour 59-minute mark):
  * The system generates a dynamic VietQR payment code with an active 15-minute countdown.
  * The payment is recorded as strictly on-time as long as the bank transfer is reconciled within that 15-minute session window, even if the completion timestamp passes the original 24-hour mark (aligned with UC-18 acceptance scenario).

#### 5. Postconditions
* **Success:** Upon mutual confirmation post-trial, the class request transitions to `Assigned`. Exactly one tutor is officially assigned. Remaining applicants receive courteous emails and their queues are cleanly closed.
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
A Learner or Guest searches for qualified tutors using a multi-criteria filter panel. Filtering criteria include Subject, Grade Level, District/Location, Hourly Budget Range, University, and Minimum Rating. The system displays matching verified tutor cards in real time with pagination (10 items per page when total results exceed 10; without pagination controls when total results ≤ 10), sorting options (Rating: High to Low, Price: Low to High), and quick action links.

#### 3. Preconditions
1. The user navigates to the `/tutors` marketplace page.

#### 4. Flow of Events

##### 4.1. Basic Flow (Main Success Scenario)
| Step | Actor Action | System Response |
| :---: | :--- | :--- |
| **1** | The user lands on the **Tutor Search Page**. | Displays the search bar, filter sidebar, and default list of top-rated verified tutors with active status badges. |
| **2** | The user selects filter parameters: **Subject** (e.g., *"English"*), **Grade Level** (e.g., *"IELTS / High School"*), and **District** (e.g., *"District 1, District 3"*). | Immediately filters candidate records matching selected criteria via Supabase indexed queries. |
| **3** | The user adjusts the **Hourly Budget Slider** (e.g., 150,000 VND - 300,000 VND/hour). | Narrows results to tutors whose advertised rate falls within the selected range. |
| **4** | The user selects **Sorting Preference** (e.g., *"Highest Rated"* or *"Most Experienced"*). | Re-orders the result set and updates the count banner (e.g., *"Found 18 verified tutors matching your criteria"*). |
| **5** | The user browses the result cards showing tutor avatar, name, verified university badge, hourly rate, and rating score. | Enables hover cards and vertical scrolling for up to 10 cards per page. Pagination controls appear only when total results exceed 10; if count ≤ 10, all cards display on a single page. |
| **6** | The user clicks on a tutor card to view detailed specifications. | Invokes `UC-SRCH-02` (View Detailed Tutor Profile). |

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
| **6** | The Learner decides to proceed and clicks **"Book Trial Lesson"** or **"Send Message"**. | Initiates the trial request flow where the Learner submits their own weekly available time slots (minimum 2 distinct days via `UC-REQ-02`) for the tutor to review and confirm a compatible slot, or opens In-App Messaging (`UC-20`). |

##### 4.2. Alternative Flows
* **4.2.1. Tutor Profile Temporarily Unavailable:**
  * If the tutor has toggled their availability status to `Inactive` or their account is under administrative audit:
  * The system displays: *"This tutor is currently not accepting new students"*.
  * The booking action is disabled, and the system recommends similar verified tutors.
* **4.2.2. Unauthenticated User Clicks "Book Trial":**
  * If a Guest clicks "Book Trial Lesson":
  * The system triggers a sign-in modal prompting the user to log in or register with Email OTP before continuing.

#### 5. Postconditions
* **Success:** Full verified tutor profile details, credentials, and reviews are safely rendered.
* **Failure:** An appropriate 404 or inactive notification is shown if the profile does not exist.

![Verified Tutor Detailed Profile and Parent Reviews (UC-SRCH-02)](../images/tuition_request_search/tutor_profile_modal.png)

---

## 3. UI Prototype Screen Flow & Visual Mockups

The UI specifications below are directly realized in the dedicated interactive HTML prototype at [`prototype_tuition_request_search.html`](prototype_tuition_request_search.html). Developed strictly adhering to the canonical **TutorBridge UI/UX Standards** ([`shared-ui-ux-guidelines.md`](shared-ui-ux-guidelines.md)) and the shared foundation of [`prototype-shared-ui-ux.html`](prototype-shared-ui-ux.html) (featuring the embedded **Bridge Sans** typography [400 Regular / 700 Bold], warm cream background `--paper: #fbf4e8`, deep navy `--accent: #214aa5`, 1,200 px container, 720 px form shell, and $\ge$ 14 px status badges), the prototype delivers high-fidelity simulated interactions across the 4 core views.

### 3.1. Screen Flow Diagram

```mermaid
flowchart TD
    ScreenSearch["Screen 1: Marketplace Search & Filter (UC-SRCH-01)"]
    ScreenDetail["Screen 2: Detailed Tutor Profile & Reviews (UC-SRCH-02)"]
    ScreenPostForm["Screen 3: Post Tuition Request Form (UC-REQ-01)"]
    ScreenSchedule["Screen 4: 7-Day Schedule & Availability Matrix (UC-REQ-02)"]
    ScreenSuccess["Screen 5: Request Published to Class Board"]
    ScreenQueue["Screen 6: Applicant Tutors Queue & Reserve Pool (UC-REQ-03)"]

    ScreenSearch -->|Clicks Tutor Card| ScreenDetail
    ScreenSearch -->|Clicks 'Post Request' Button| ScreenPostForm
    ScreenPostForm -->|Configures 7-Day Matrix| ScreenSchedule
    ScreenSchedule -->|Configures Fixed or Flexible Schedule & Submits| ScreenSuccess
    ScreenSuccess -->|Navigates to My Classes| ScreenQueue
    ScreenQueue -->|Selects Candidate for Trial| ScreenDetail
```

---

### 3.2. Prototype Screen Mockups & Visual Artifacts

#### Screen 1: Search & Filter Interface (`UC-SRCH-01`)
* **Purpose:** Multi-criteria search and filter interface for learners to discover verified university tutors with real-time subject, district, university, and budget filters.
![Screen 1: Search & Filter Interface](../images/tuition_request_search/search_filter_tutors.png)

#### Screen 2: Detailed Tutor Profile & Verified Ratings (`UC-SRCH-02`)
* **Purpose:** Detailed public view of verified student tutor credentials (student ID, verified GPA), biography, teaching levels, verified parent reviews, and trial booking trigger.
![Screen 2: Detailed Tutor Profile & Reviews](../images/tuition_request_search/tutor_profile_modal.png)

#### Screen 3 & 4: Tuition Request & Schedule Configuration (`UC-REQ-01` & `UC-REQ-02`)
* **Purpose:** Request creation form supporting dual scheduling models (**Fixed Recurring Schedule** vs. **Flexible Free Slots** with 24h tutor reporting obligation) via an interactive 7-day schedule grid with immediate visual validation feedback.
![Screen 3 & 4: Tuition Request & 7-Day Availability Matrix](../images/tuition_request_search/post_tuition_request_schedule.png)

#### Screen 5 & 6: Applicant Queue Management & Reserve Pool (`UC-REQ-03`)
* **Purpose:** Manage candidates who applied for an open class request. Demonstrates the trial reserve protocol where remaining candidates stay `Pending` during the trial lesson until mutual continuation confirms `Assigned` status.
![Screen 5 & 6: Applicant Queue Management & Reserve Pool](../images/tuition_request_search/candidate_applications_queue.png)
```
