### 5.2 Mermaid diagrams
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Trần Trọng Nhân

#### 5.2.1 Workflow 1: Tutor Verification & Onboarding

**Objective:** Describe how a registered user applies to become a tutor, submits academic credentials for verification, and gains access to Tutor Mode after administrator approval.

**Actors:** User (Tutor Applicant), System, Administrator.

```mermaid
flowchart TD
    A([Start]) --> B["Sign-up/Login"]
    B --> C["Apply to Become a Tutor"]
    C --> D["Fill in Personal and Academic Information"]
    D --> E["Upload Student ID and Qualifications"]
    E --> F["Submit Application"]
    F --> G["Application Status: Pending"]
    G --> H["Administrator Reviews Application"]
    H --> I{"Application Approved?"}

    I -->|No| J["Reject Application with Feedback"]
    J --> K["Applicant Edits and Resubmits"]
    K --> F

    I -->|Yes| L["Set Tutor Status to Verified"]
    L --> M["Enable Tutor Mode and Class Board Access"]
    M --> N([End])
```

#### Workflow Description

1. The user signs up/logs in through email.
2. Next, the user applies to become a tutor and provides personal and academic details.
3. Then the user uploads a student ID and qualifications, then submits the application.
4. The application remains *Pending* until an administrator reviews the submitted documents.
5. If rejected, the applicant receives feedback and can edit and resubmit the application.
6. If approved, the tutor's status becomes *Verified*, and Tutor Mode and Class Board access are enabled.

#### 5.2.2 Workflow 2: Class Application, Trial Booking & Fee Settlement

**Objective:** Illustrate the main Tutor Bridge matching workflow, from a learner posting a class request and verified tutors applying, through trial lesson scheduling and class confirmation, to brokerage fee settlement and email notifications.

**Actors**

- **Learner:** Posts a class request, provides weekly availability, and confirms the proposed trial lesson.
- **Verified Tutor:** Applies for a class, proposes a trial lesson time, confirms the class, and selects a brokerage fee plan.
- **System:** Maintains application statuses, manages scheduling and payment records, and sends email notifications.

```mermaid
flowchart TD
    A([Start]) --> B["Learner Posts a Class Request"]
    B --> C["Learner Provides Weekly Availability (At Least 2 Days)"]
    C --> D["Verified Tutors Apply for the Class"]
    D --> E["System Keeps Applications Pending"]
    E --> F["Tutor Selects an Available Time and Proposes a Trial Lesson"]
    F --> G["System Notifies Learner"]
    G --> H{"Learner Confirms Trial Schedule?"}
    H -->|No| I["Revise Proposed Time"]
    I --> F
    H -->|Yes| P["Tutor Selects Brokerage Fee Plan"]
    P --> Q{"Payment Plan?"}

    Q -->|Prepaid 30%| R["Pay via VietQR Before Learner Contact Details Are Released"]
    R --> R1["System Records Payment and Sends Email Receipt"]
    R1 --> X["System Releases Learner Contact Details"]

    Q -->|Postpaid 35%| X
    X --> J["Trial Lesson Is Scheduled"]
    J --> K["Tutor and Learner Proceed with Trial Lesson"]
    K --> L{"Class Successfully Confirmed?"}
    L -->|No| M["Application Remains Pending or Matching Continues"]
    M --> E
    L -->|Yes| N["System Marks Class as Filled"]
    N --> O["Email Remaining Pending Tutors: Class Already Taken"]
    O --> W{"Selected Payment Plan?"}
    W -->|Prepaid 30%: Already Paid| U["System Sends Class Confirmation Email"]
    W -->|Postpaid 35%| S["Pay via VietQR After Trial Lesson(s)"]
    S --> T["System Records Payment and Sends Email Receipt"]
    T --> U
    U --> V([End])
```

#### Workflow Description

1. The learner posts a class request and provides available days and hours for the week (at least two days).
2. Verified tutors apply, and the system keeps their applications in a pending state.
3. A tutor chooses a time from the learner's availability and proposes a trial lesson. The learner confirms the proposed schedule, or the tutor revises it.
4. **Before the trial lesson**, the tutor selects a brokerage fee plan:
   * **Prepaid 30%:** The tutor pays via VietQR before the system releases the learner's contact details. The system records the payment and sends an email receipt.
   * **Postpaid 35%:** The tutor chooses to pay after the trial lesson. The system releases the learner's contact details without requiring an upfront payment.
5. After the relevant contact details are released, the tutor and learner proceed with the scheduled trial lesson. They then confirm whether the class will continue. If it is not confirmed, the application remains pending or matching continues.
6. If the class is successfully confirmed, the system marks the class as filled and emails the remaining pending tutors that the position has been taken.
7. For the **postpaid 35%** plan, the tutor pays via VietQR after the trial lesson, and the system records the payment and sends an email receipt. For the **prepaid 30%** plan, no additional payment is required at this stage.
8. The system sends the class confirmation email.