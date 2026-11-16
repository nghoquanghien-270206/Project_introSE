# Use-Case Specifications: Tuition Request, Availability & Search Modules
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

---

## 1. Document Overview & Scope
This document provides the formal **Rational Unified Process (RUP) Use-Case Specifications** for the functional modules assigned to **Ức Nguyễn Anh Võ (Product & Proposal Lead)** in **Project Assignment 3 (PA3)** (cross-referenced with System IDs in `docs/analysis-and-design/use_case_model.md`):
1. **`UC-REQ-01` (System `UC-14`)**: Post Tuition Request (*Đăng yêu cầu tìm gia sư*).
2. **`UC-REQ-02` (System `UC-15`)**: Select Weekly Availability Slots (*Đăng ký chọn lịch rảnh hàng tuần*).
3. **`UC-REQ-03` (System `UC-16`)**: Manage Tuition Applications Queue (*Quản lý hàng đợi ứng tuyển lớp học*).
4. **`UC-SRCH-01` (System `UC-12`)**: Multi-Criteria Search & Filter Tutors (*Tìm kiếm và lọc gia sư đa tiêu chí*).
5. **`UC-SRCH-02` (System `UC-13`)**: View Detailed Tutor Profile & Verified Ratings (*Xem hồ sơ chi tiết gia sư và đánh giá xác thực*).

Each specification includes actors, preconditions, detailed step-by-step basic flows, extensive alternative/exception flows, postconditions, special requirements, and corresponding UI prototype screen references.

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
| **5** | The Learner defines the weekly availability by invoking `UC-REQ-02` (Select Weekly Availability Slots). | Records at least 2 compatible weekly time slots. |
| **6** | The Learner enters student notes (e.g., *"Focus on geometry revision and national exam preparation"*). | Performs client-side character count and input sanitization. |
| **7** | The Learner clicks **"Review & Publish Request"**. | Displays a confirmation summary modal showing all entered details, privacy terms, and matching rules. |
| **8** | The Learner confirms the submission by clicking **"Publish to Class Board"**. | Generates a unique Class Request ID, stores the record with status `Available`, posts it to the Class Board, and displays a success notification with a direct link to track applications. |

##### 4.2. Alternative Flows
* **4.2.1. Incomplete Required Fields (Validation Error):**
  * At Step 7, if any mandatory field (Subject, Grade, Budget, District, or Free Slots) is blank:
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

### 2.2. Use-Case Specification: UC-REQ-02 – Select Weekly Availability Slots

#### 1. Identification
* **Use-Case ID:** `UC-REQ-02`
* **Use-Case Name:** Select Weekly Availability Slots
* **Primary Actor:** Learner
* **Secondary Actors:** System

#### 2. Brief Description
During tuition request creation (`UC-REQ-01`) or trial lesson scheduling, the Learner interacts with an interactive 7-day schedule grid to designate compatible weekly learning slots. To ensure feasibility for student tutors and eliminate back-and-forth scheduling deadlocks, the system enforces a strict rule: **the Learner must designate at least 2 distinct available days per week**.

#### 3. Preconditions
1. The Learner is creating a tuition request or booking a trial lesson.
2. The schedule grid widget is rendered on the screen.

#### 4. Flow of Events

##### 4.1. Basic Flow (Main Success Scenario)
| Step | Actor Action | System Response |
| :---: | :--- | :--- |
| **1** | The Learner reaches the **"Weekly Schedule & Availability"** section of the tuition form. | Renders an interactive 7-day calendar matrix (Monday to Sunday) divided into 3 standardized daily shifts: Morning (08:00 - 11:30), Afternoon (14:00 - 17:30), and Evening (18:00 - 21:00). |
| **2** | The Learner clicks on time blocks to select their free study sessions (e.g., Tuesday Evening and Saturday Morning). | Selected blocks toggle to active visual state (highlighted in primary theme color with checkmark icons). Counter updates: *"Selected: 2 days, 2 slots"*. |
| **3** | The system verifies the **Minimum 2-Day Rule** in real time. | Since 2 distinct days are selected, the status indicator turns green: *"✓ Schedule rule satisfied (Minimum 2 free days selected)"*. |
| **4** | The Learner sets the preferred duration per session (default: 90 minutes or 120 minutes). | Automatically binds session duration to the selected slots. |
| **5** | The Learner clicks **"Save Schedule Slots"** to confirm. | Stores the weekly schedule array in the parent form and advances to the next step. |

##### 4.2. Alternative Flows
* **4.2.1. Insufficient Available Days (Violation of Minimum 2-Day Rule):**
  * At Step 2 or 5, if the Learner only selects slots within 1 single day (e.g., Saturday Morning and Saturday Afternoon only):
  * The system highlights the rule badge in amber: *"⚠ Please select at least 1 more available day (minimum 2 distinct days required to give tutors scheduling flexibility)"*.
  * The **"Proceed"** button remains disabled until slots on a second day are selected.
* **4.2.2. Zero Slots Selected:**
  * If the Learner tries to submit the form without selecting any slot:
  * The schedule container shakes with an error border: *"Please select your weekly free time slots"*.
* **4.2.3. Modifying Pre-Selected Slots:**
  * The Learner clicks on an active slot:
  * The system deselects the slot, updates the day counter, and re-evaluates the 2-day requirement dynamically.

#### 5. Postconditions
* **Success:** A valid weekly availability JSON array (containing day of week, shift ID, start/end times) is validated and attached to the tuition request.
* **Failure:** The Learner cannot submit the parent request form until the 2-day constraint is satisfied.

#### 6. Special Requirements
* **Mobile Responsiveness:** On mobile viewports (< 768px), the 7-day matrix switches from a wide grid to a day-by-day swipeable carousel or collapsible accordion.

---

### 2.3. Use-Case Specification: UC-REQ-03 – Manage Tuition Applications Queue

#### 1. Identification
* **Use-Case ID:** `UC-REQ-03`
* **Use-Case Name:** Manage Tuition Applications Queue
* **Primary Actor:** Learner, System
* **Secondary Actors:** Tutor, External Email Service

#### 2. Brief Description
When multiple verified tutors apply for an open tuition request on the Class Board, the platform holds their applications in an organized candidate queue with status `Pending`. The Learner reviews the applicants' verified profiles, compares teaching rates, and selects one tutor to confirm the class. Upon confirmation, the system automatically dispatches email notifications to the remaining applicants informing them that the class has been assigned, eliminating ghosting and uncertainty.

#### 3. Preconditions
1. The Learner has an active tuition request on the Class Board with status `Available`.
2. One or more verified tutors have submitted teaching applications for this request.

#### 4. Flow of Events

##### 4.1. Basic Flow (Main Success Scenario)
| Step | Actor Action | System Response |
| :---: | :--- | :--- |
| **1** | The Learner navigates to **"My Requests"** (`Yêu cầu của tôi`) and selects a request showing an **"Applications Received"** badge (e.g., *"3 Tutors Applied"*). | Displays the applicant queue listing candidate summary cards (tutor avatar, full name, university, major, GPA/ratings, proposed hourly rate, and profile link). |
| **2** | The Learner clicks **"View Profile"** on an applicant card. | Opens the tutor's verified profile modal (`UC-SRCH-02`) showcasing verified badges, past parent reviews, and credentials. |
| **3** | The Learner evaluates the applicants and clicks **"Accept Tutor"** on the preferred candidate's card. | Displays a confirmation dialog: *"Confirm selection of Tutor [Name]? This will schedule lesson planning and close applications for other tutors"*. |
| **4** | The Learner clicks **"Confirm Selection"**. | Updates the selected tutor's application status to `Accepted`, changes the class request status from `Available` to `Matched`, and opens the trial booking flow (`UC-16`). |
| **5** | The System initiates automated queue cleanup. | Updates remaining applications in the queue to status `Closed_Unselected`. |
| **6** | The System triggers the automated notification service. | Sends polite automated email notifications to all unselected tutors: *"Thank you for your application for Class #[ID]. The learner has selected another tutor for this class. Browse new available classes on the Class Board"*. |

##### 4.2. Alternative Flows
* **4.2.1. Tutor Withdraws Application Before Learner Decides:**
  * While the queue is pending, an applicant tutor withdraws their application:
  * The system removes the tutor from the candidate queue and notifies the Learner via an in-app toast: *"Tutor [Name] has withdrawn their application"*.
  * If other applicants remain, the Learner continues reviewing.
* **4.2.2. Learner Closes Request Without Selecting Any Tutor:**
  * The Learner clicks **"Close Request"** (e.g., found tutor offline or schedule changed):
  * The system prompts for a cancellation reason, marks the request `Cancelled`, and emails all queue applicants that the request is closed.
* **4.2.3. Learner Chats Before Selecting:**
  * The Learner clicks **"Send Message"** on an applicant card before confirming:
  * System launches the In-App Messaging drawer (`UC-19`) with temporary candidate status (phone number obscured).

#### 5. Postconditions
* **Success:** The class request transitions to `Matched`. Exactly one tutor is assigned. Remaining applicants receive email notifications and their queues are cleanly closed.
* **Failure:** If confirmation fails, all applications remain `Pending` and no emails are dispatched.

---

### 2.4. Use-Case Specification: UC-SRCH-01 – Multi-Criteria Search & Filter Tutors

#### 1. Identification
* **Use-Case ID:** `UC-SRCH-01`
* **Use-Case Name:** Multi-Criteria Search & Filter Tutors
* **Primary Actor:** Learner (or Guest)
* **Secondary Actors:** System, Google Gemini AI (Optional Extension)

#### 2. Brief Description
A Learner or Guest searches for qualified tutors using a multi-criteria filter panel. Filtering criteria include Subject, Grade Level, District/Location, Hourly Budget Range, University, and Minimum Rating. The system displays matching verified tutor cards in real time with pagination, sorting options (Rating: High to Low, Price: Low to High), and quick action links.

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
| **5** | The user browses the result cards showing tutor avatar, name, verified university badge, hourly rate, and rating score. | Enables hover cards and pagination (12 cards per page). |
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

---

## 3. UI Prototype Screen Flow & Wireframes

The UI specifications below are directly realized in the dedicated interactive HTML prototype at [`docs/analysis-and-design/prototype_tuition_request_search.html`](../analysis-and-design/prototype_tuition_request_search.html) (developed to adhere to NN-01 UI/UX guidelines and match the interactive fidelity of `prototype_authentication.html`), providing simulated interactions across the 4 primary screen views.

### 3.1. Screen Flow Diagram

```mermaid
flowchart TD
    ScreenSearch["Screen 1: Marketplace Search & Filter (UC-SRCH-01)"]
    ScreenDetail["Screen 2: Detailed Tutor Profile & Reviews (UC-SRCH-02)"]
    ScreenPostForm["Screen 3: Post Tuition Request Form (UC-REQ-01)"]
    ScreenSchedule["Screen 4: 7-Day Availability Matrix (UC-REQ-02)"]
    ScreenSuccess["Screen 5: Request Published Confirmation"]
    ScreenQueue["Screen 6: Applicant Tutors Queue (UC-REQ-03)"]

    ScreenSearch -->|Clicks Tutor Card| ScreenDetail
    ScreenSearch -->|Clicks 'Post Request' Button| ScreenPostForm
    ScreenPostForm -->|Scrolls to Availability| ScreenSchedule
    ScreenSchedule -->|Satisfies 2-day rule & Submits| ScreenSuccess
    ScreenSuccess -->|Navigates to My Requests| ScreenQueue
    ScreenQueue -->|Selects Tutor| ScreenDetail
```

---

### 3.2. Detailed Screen Mockups

#### Screen 1: Search & Filter Interface (`UC-SRCH-01`)
```text
+------------------------------------------------------------------------------------+
|  TutorBridge     [Marketplace]   [Class Board]   [About]          [Learner Mode v] |
+------------------------------------------------------------------------------------+
|                                                                                    |
|  [ Find Your Ideal Tutor: "Search by subject, university..."           ] [Search]  |
|                                                                                    |
|  +-- FILTERS -------------------+  +-- SEARCH RESULTS (18 Verified Tutors) ------+ |
|  | Subject:                     |  |  +---------------------------------------+  | |
|  | [*] Mathematics  [ ] English |  |  | [Avatar] Nguyen Van A  (4.9/5 ★)       |  | |
|  | [ ] Physics      [ ] Chem    |  |  | [✔ HCMUS Verified] [Math / Grade 9-12]|  | |
|  |                              |  |  | Rate: 180,000 VND/hour                |  | |
|  | District:                    |  |  | [ View Profile ]    [ Book Trial ]    |  | |
|  | [ District 5               v]|  |  +---------------------------------------+  | |
|  |                              |  |  +---------------------------------------+  | |
|  | Hourly Budget:               |  |  | [Avatar] Tran Thi B    (5.0/5 ★)       |  | |
|  | [ 150k ----------●---- 300k ]|  |  | [✔ Foreign Trade Univ Verified]      |  | |
|  |                              |  |  | Rate: 220,000 VND/hour                |  | |
|  | [ Reset Filters ]             |  |  | [ View Profile ]    [ Book Trial ]    |  | |
|  +------------------------------+  +---------------------------------------------+ |
+------------------------------------------------------------------------------------+
```

#### Screen 3 & 4: Tuition Request & Availability Selector (`UC-REQ-01` & `UC-REQ-02`)
```text
+------------------------------------------------------------------------------------+
|  POST A TUITION REQUEST                                                            |
|  Fill out learning requirements. Verified tutors will apply via Class Board.       |
+------------------------------------------------------------------------------------+
|  Subject: [ Mathematics             v]   Grade Level: [ Grade 9              v]   |
|  Hourly Budget: [ 200,000 VND/hr     ]   Format:      (●) In-Person  ( ) Online   |
|  District:      [ District 5         v]   Address:     [ Private until match   ]   |
|                                                                                    |
|  -- WEEKLY AVAILABILITY (Requirement: Minimum 2 free days per week) -------------  |
|  Day / Shift | Morning (8h-11h30) | Afternoon (14h-17h30) | Evening (18h-21h)      |
|  ------------+--------------------+-----------------------+------------------      |
|  Monday      | [  ]               | [  ]                  | [  ]                   |
|  Tuesday     | [  ]               | [  ]                  | [✔] 18:30 - 20:30      |
|  Wednesday   | [  ]               | [  ]                  | [  ]                   |
|  Thursday    | [  ]               | [  ]                  | [  ]                   |
|  Friday      | [  ]               | [  ]                  | [  ]                   |
|  Saturday    | [✔] 09:00 - 11:00  | [  ]                  | [  ]                   |
|  Sunday      | [  ]               | [  ]                  | [  ]                   |
|  STATUS: [✔ 2 distinct days selected (Rule satisfied)]                            |
|                                                                                    |
|  Notes: [ Need tutor to review Grade 9 algebra and prepare for High School exam. ] |
|                                                                                    |
|  [ Cancel ]                                       [ Review & Publish Request ]     |
+------------------------------------------------------------------------------------+
```

#### Screen 6: Applicant Queue Management (`UC-REQ-03`)
```text
+------------------------------------------------------------------------------------+
|  MY CLASS REQUESTS > Class #REQ-1049 (Math Grade 9 - Dist 5)     [Status: Available]|
+------------------------------------------------------------------------------------+
|  Applicant Queue (3 Tutors Applied):                                              |
|                                                                                    |
|  +-------------------------------------------------------------------------------+ |
|  | [Avatar] Le Hoang C   | HCMUS (Computer Science, 3rd Year)                    | |
|  | Rate: 180,000 VND/hr  | Schedule match: 2/2 slots available                   | |
|  | Badges: [✔ ID Verified] [✔ High School Math Olympiad 2nd Prize]               | |
|  | [ View Profile ]   [ Chat ]                        [ Accept & Book Trial ]    | |
|  +-------------------------------------------------------------------------------+ |
|  +-------------------------------------------------------------------------------+ |
|  | [Avatar] Vo Minh D    | HCMUT (Mechanical Eng, 4th Year)                      | |
|  | Rate: 200,000 VND/hr  | Schedule match: 2/2 slots available                   | |
|  | Badges: [✔ ID Verified] [✔ 3 Years Tutoring Experience]                       | |
|  | [ View Profile ]   [ Chat ]                        [ Accept & Book Trial ]    | |
|  +-------------------------------------------------------------------------------+ |
|                                                                                    |
|  Note: Once you accept a tutor, the other candidates will be notified by email.    |
+------------------------------------------------------------------------------------+
```
