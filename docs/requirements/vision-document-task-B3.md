## 5.2 Mermaid diagrams
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Trần Trọng Nhân

### Workflow 1: Tutor Verification & Onboarding

**Objective:** Describe how a registered user applies to become a tutor, submits academic credentials for verification, and gains access to Tutor Mode after administrator approval.

**Actors:** User (Tutor Applicant), System, Administrator.

```mermaid
flowchart TD
    A([Start]) --> B["Sign-up/Login"]
    B --> C["Apply to Become a Tutor"]
    C --> D["Fill in Personal and Academic Information"]
    D --> E["Upload Student ID and Academic Transcript"]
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

### Workflow Description

1. The user signs up/logs in through email.
2. Next, the user applies to become a tutor and provides personal and academic details.
3. Then the user uploads a student ID and an academic transcript, then submits the application.
4. The application remains *Pending* until an administrator reviews the submitted documents.
5. If rejected, the applicant receives feedback and can edit and resubmit the application.
6. If approved, the tutor's status becomes *Verified*, and Tutor Mode and Class Board access are enabled.