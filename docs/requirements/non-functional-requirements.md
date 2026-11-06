# Non-Functional Requirements — Tutor Bridge

This section defines the quality attributes, technical constraints, and applicable standards for the Tutor Bridge platform. These requirements ensure that the system is secure, reliable, responsive, accessible, and maintainable while supporting learners, tutors, and administrators.

> **Note:** All numerical thresholds below are **proposed acceptance targets** for the initial release. The project proposal describes the features and technologies but does not specify these quantitative targets. They should be validated through testing and adjusted to the deployed environment.

## 1. Applicable Standards

| ID | Requirement |
|---|---|
| NFR-01 | The system shall use HTTPS with TLS 1.2 or higher for all communications between clients, backend services, and external APIs. |
| NFR-02 | The system shall follow OWASP Top 10 security recommendations to mitigate common web application vulnerabilities, including SQL injection, cross-site scripting (XSS), and broken access control. |
| NFR-03 | The system shall follow RESTful API design principles, use standard HTTP methods and status codes, and exchange data in JSON format. |
| NFR-04 | The user interface should conform to WCAG 2.2 Level AA accessibility guidelines for essential workflows, including registration, tutor searching, booking, and payment. |
| NFR-05 | The system shall follow applicable Vietnamese personal data protection regulations when collecting, processing, storing, and deleting users' personal information and academic credentials. |

## 2. Performance Requirements

| ID | Requirement |
|---|---|
| NFR-06 | At least 95% of standard page loads shall complete within 3 seconds under normal network conditions, excluding third-party service delays. |
| NFR-07 | At least 95% of tutor search and filtering requests shall return results within 2 seconds for a database containing up to 10,000 tutor profiles. |
| NFR-08 | The system shall support at least 100 concurrent active users without critical failures or significant performance degradation. |
| NFR-09 | At least 95% of chat messages shall be delivered to online recipients within 2 seconds under normal network conditions. |
| NFR-10 | At least 95% of booking and schedule update requests shall complete within 3 seconds. |
| NFR-11 | At least 90% of AI Smart Consultant and AI CV Assistant requests shall return a response within 15 seconds, provided the external AI service is available and operating normally. |
| NFR-12 | At least 95% of standard API requests, excluding AI inference and file uploads, shall complete within 1 second under the defined test workload. |

## 3. Security and Privacy Requirements

| ID | Requirement |
|---|---|
| NFR-13 | The system shall implement role-based access control (RBAC) for Learner, Tutor, and Administrator roles. Users shall only access data and operations authorized for their roles. |
| NFR-14 | Authentication shall use Google OAuth or SMS OTP verification. Protected API endpoints shall reject requests without valid authentication credentials. |
| NFR-15 | Uploaded student IDs, academic transcripts, and certificates shall be stored in private storage and accessible only to their owners and authorized administrators. |
| NFR-16 | The system shall validate uploaded file types and sizes. Credential uploads shall accept only approved formats, such as JPG, PNG, and PDF, with a maximum size of 10 MB per file. |
| NFR-17 | The system shall protect authentication tokens, API keys, and database credentials from exposure in frontend source code or public repositories. |
| NFR-18 | The system shall enforce access restrictions on payment records, contact details, private messages, and support tickets to prevent unauthorized disclosure. |
| NFR-19 | All payment-related operations, including commission calculations and refunds, shall be recorded in an audit log containing the transaction identifier, action, timestamp, and responsible user or administrator. |
| NFR-20 | The system shall prevent duplicate payment confirmation or refund processing for the same transaction through idempotency checks and appropriate database constraints. |
| NFR-21 | Personal information transmitted to third-party AI services shall be minimized. Academic credentials, phone numbers, and other sensitive information shall not be included in AI requests unless required and appropriately authorized. |

## 4. Platform and Compatibility Requirements

| ID | Requirement |
|---|---|
| NFR-22 | The frontend shall be developed using Next.js 15, Tailwind CSS, and shadcn/ui, while the backend shall use Python FastAPI with RESTful APIs. |
| NFR-23 | The system shall use Supabase PostgreSQL for structured data storage and Supabase Object Storage for uploaded files and documents. |
| NFR-24 | The application shall support the latest two major stable versions of Google Chrome, Mozilla Firefox, Microsoft Edge, and Apple Safari, where available. |
| NFR-25 | The interface shall support responsive layouts for mobile, tablet, and desktop viewports, with widths ranging from 320px to 1920px, without horizontal overflow in core workflows. |
| NFR-26 | The application shall operate on modern web browsers running Windows, macOS, Linux, Android, and iOS without requiring installation of additional software. |

## 5. Reliability and Availability Requirements

| ID | Requirement |
|---|---|
| NFR-27 | The deployed system should achieve at least 99% monthly availability, excluding scheduled maintenance and outages caused by external service providers. |
| NFR-28 | The database shall be backed up at least once every 24 hours, with a recovery point objective (RPO) of 24 hours and a recovery time objective (RTO) of 4 hours for database-related failures. |
| NFR-29 | The system shall prevent double booking of the same tutor time slot through server-side validation and atomic database operations, even when concurrent booking requests occur. |
| NFR-30 | If an external AI service becomes unavailable, the system shall display an appropriate error message and allow users to continue using manual tutor search and profile editing functionality. |
| NFR-31 | The system shall preserve confirmed booking and payment records when a client loses connectivity or refreshes the page, and shall prevent duplicate submissions during retries. |

## 6. Usability and Accessibility Requirements

| ID | Requirement |
|---|---|
| NFR-32 | At least 80% of first-time users participating in usability testing shall be able to search for a tutor and view a tutor profile within 3 minutes without assistance. |
| NFR-33 | At least 80% of first-time tutors participating in usability testing shall be able to complete the onboarding form and submit verification documents within 10 minutes, assuming their documents are prepared. |
| NFR-34 | All required form fields shall provide clear labels, validation feedback, and understandable error messages when users submit invalid information. |
| NFR-35 | Essential workflows, including authentication, searching, booking, and form submission, shall support keyboard navigation and visible focus indicators. |
| NFR-36 | The system shall display payment amounts, commission rates, and refund calculations clearly before users confirm financial operations. Monetary calculations shall use exact decimal or integer arithmetic rather than floating-point approximations. |

## 7. Maintainability and Scalability Requirements

| ID | Requirement |
|---|---|
| NFR-37 | The application shall maintain a modular separation between frontend presentation, backend business logic, database access, and external service integrations. |
| NFR-38 | The backend shall provide OpenAPI-compatible API documentation so that endpoints, request formats, and response schemas can be inspected and tested. |
| NFR-39 | Automated tests shall cover at least 80% of the backend business logic associated with authentication authorization, bookings, commission calculations, and refund processing, measured by statement coverage. |
| NFR-40 | The system shall record server errors, failed authentication attempts, and unsuccessful payment operations with timestamps and request identifiers, without logging passwords, OTPs, access tokens, or sensitive document contents. |
| NFR-41 | The system architecture shall allow backend application instances to be scaled independently of the frontend without requiring major modifications to business logic. |

## 8. AI Quality Requirements

| ID | Requirement |
|---|---|
| NFR-42 | The AI Smart Consultant shall extract relevant tutor search criteria, including subject, grade level, district, budget, and availability, with at least 85% field-level accuracy on a predefined evaluation dataset of at least 100 representative queries. |
| NFR-43 | The AI CV Assistant shall preserve factual information supplied by tutors and shall not invent academic qualifications, teaching experience, GPA values, or certifications. Generated biographies shall remain editable before publication. |
| NFR-44 | The system shall validate AI-generated search parameters against predefined schemas and permitted values before using them in database queries. Invalid outputs shall be rejected or handled through a safe fallback mechanism. |
| NFR-45 | AI-generated responses about commission fees and refund policies shall be consistent with the platform's configured business rules. Financial calculations shall be performed by backend logic rather than relying solely on LLM-generated values. |
