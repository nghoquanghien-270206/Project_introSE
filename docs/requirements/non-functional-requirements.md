## 6. Non-Functional Requirements
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

This section defines the non-functional requirements of the Tutor Bridge system, including applicable standards, performance, security, platform compatibility, and other quality attributes.

## 6.1. Applicable Standards

| ID | Requirement |
|---|---|
| NFR-01 | The system should use HTTPS to secure communication between users and the server. |
| NFR-02 | The backend should follow RESTful API principles and use JSON for data exchange between the frontend and backend. |

## 6.2. Performance Requirements

| ID | Requirement |
|---|---|
| NFR-03 | Main pages should load within 3 seconds under normal network conditions. |
| NFR-04 | Tutor search and filtering should return results within 2 seconds with a dataset of up to 1,000 tutor profiles. |
| NFR-05 | The system should support at least 100 concurrent users performing basic operations such as searching, viewing profiles, posting tuition requests, and applying to classes. |
| NFR-06 | AI Smart Consultant should respond within 5 seconds and AI CV Assistant should respond within 15 seconds under normal conditions, depending on the availability of external AI services. |
| NFR-07 | The system should record in-app bell notifications immediately and queue transactional payment, class confirmation, and complaint response email notifications within 1 minute after the event is recorded. |

## 6.3. Security Requirements

| ID | Requirement |
|---|---|
| NFR-08 | Users shall authenticate securely using Email & Password (with mandatory 6-digit Email OTP verification upon registration) or Google OAuth 2.0. |
| NFR-09 | The system shall enforce role-based access control across Guests, Learners, Tutor Applicants, Tutors, and Administrators, including restricting suspended tutors from public discovery and new class applications. |
| NFR-10 | Uploaded CCCD images, supporting academic or professional evidence, and private dispute or payout evidence shall be stored securely and kept private. Only the authorized owners and administrators shall be allowed to access these documents. |
| NFR-11 | Payment records, personal contact information, and private messages shall be accessible only to authorized users based on their roles and permissions. Learner contact details shall only be disclosed to tutors after the required matching and payment conditions are satisfied and shall be revoked if the engagement is cancelled. Tutor brokerage fee and payout records shall remain isolated from learners across APIs, emails, and in-app notifications. |

## 6.4. Platform Requirements

| ID | Requirement |
|---|---|
| NFR-12 | The frontend shall use Next.js 15, React 19, and Tailwind CSS (with Lucide icons). The backend shall use Python FastAPI. Separate Vercel projects shall host the staging frontend and API. Supabase shall provide authentication, PostgreSQL, and object storage. |
| NFR-13 | The application shall support modern versions of Google Chrome, Microsoft Edge, Mozilla Firefox, and Safari. |
| NFR-14 | The user interface shall be responsive and usable on both desktop and mobile devices. |

## 6.5. Other Quality Attributes

| ID | Requirement |
|---|---|
| NFR-15 | The system shall handle concurrent requests safely to prevent multiple tutors from being assigned to the same class. |
| NFR-16 | If an external AI service is unavailable, users shall still be able to search for tutors manually and manage their tutor profiles and teaching workflows without AI assistance. |
| NFR-17 | The system shall validate user inputs and display clear error messages for invalid or missing information. |