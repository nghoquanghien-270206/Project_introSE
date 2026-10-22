# B - Project Proposal: TutorBridge – AI-Powered Tutoring Marketplace & Class Insurance Platform
>**Author**: Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Thúy Hiền | **Editor**: Nguyễn Hồ Quang Hiển

---

## 1. Introduction
>**Author**: Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Thúy Hiền | **Editor**: Nguyễn Hồ Quang Hiển

In recent years, the demand for private tutoring and personalized academic support in Vietnam has grown rapidly. With increasing academic competition and diverse curricular demands, parents and students actively seek qualified tutors to reinforce classroom knowledge, prepare for pivotal exams, and develop effective learning habits. However, the process of finding and connecting with trustworthy educators remains inefficient and fragmented. Most families still rely on informal social media groups, word-of-mouth recommendations, or opaque traditional brokerage agencies. As a result, parents struggle to verify a tutor's identity, academic qualifications, and teaching competence, while university students and educators lack a centralized, transparent channel to connect with prospective learners.

To address these challenges and meet this surging demand, **TutorBridge** is developed as a dedicated web-based intermediary marketplace connecting parents and tutors. Serving as a trusted bridge between families and educators, the platform enables parents to freely search, evaluate, and connect with pre-screened tutors whose student IDs and academic transcripts have been verified by administrators. Both parties can coordinate schedules, book initial trial lessons, and communicate directly within a secure environment. Furthermore, TutorBridge streamlines the matching experience through generative AI: a conversational smart consultant that translates parents' everyday learning requests into tailored tutor recommendations, and an automated profile builder that helps student tutors articulate their qualifications into structured, professional biographies.

---

## 2. Target Users and Environments
>**Author**: Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Thúy Hiền | **Editor**: Nguyễn Hồ Quang Hiển

### 2.1. Target Actors (3 User Roles)
1. **Parents and Students:** Users looking for 1-on-1 tutoring without agency fees. They search verified tutor profiles via criteria filters or the AI chatbot, review credentials and past ratings, request trial sessions on a shared calendar, communicate through integrated chat, and submit post-lesson evaluations.
2. **Tutors:** University students and freelance teachers seeking teaching jobs with lower upfront financial risk. Tutors submit credentials for verification, draft bios using the AI CV assistant, browse tuition listings posted by parents, choose a fee payment model (prepaid or postpaid), manage their teaching schedule, and file refund claims if a class is cancelled during the first week.
3. **System Administrators:** Platform operators who inspect uploaded student IDs and academic certificates to approve or reject tutor applications, monitor VietQR fee transactions, and arbitrate support tickets regarding early cancellations and refunds.

### 2.2. Target Operating Environments
* **Application Architecture:** Web application built with Next.js 15, Tailwind CSS, and shadcn/ui on the frontend, communicating via RESTful APIs with a Python FastAPI backend and Supabase (PostgreSQL and Object Storage).
* **Client Devices & Operating Systems:** Desktop and laptop browsers (Windows, macOS, Linux) for administrative verification and profile onboarding; mobile browsers (iOS, Android) for responsive browsing, chat, and QR payment processing.
* **Supported Web Browsers:** Modern stable releases of Google Chrome, Apple Safari, Microsoft Edge, and Mozilla Firefox.

---

## 3. Core Operational Workflows (Mermaid Diagram)
>**Author**: Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Thúy Hiền | **Editor**: Nguyễn Hồ Quang Hiển

```mermaid
flowchart TD
    subgraph Parent_Flow["Parent Workflow (100% Free Service)"]
        P1[Search via Filters or 24/7 AI Chatbot] --> P2[Inspect Verified Profiles & Ratings]
        P2 --> P3[Request 1-2 Trial Lessons on Tutor Calendar]
        P3 --> P4[Coordinate Details via Real-Time Chat]
        P4 --> P5[Complete Trial Lessons] --> P6[Submit Star Rating & Review]
    end

    subgraph Tutor_Flow["Tutor & Class Marketplace Workflow"]
        T1[Switch to Tutor Mode & Format Bio with AI CV Assistant] --> T2[Upload Student ID & Academic Transcripts]
        T2 --> T3{Admin Review}
        T3 -- Rejected --> T1
        T3 -- Approved --> T4[Profile Listed & Class Board Unlocked]
        T4 --> T5[Browse New Tuition Requests & Apply]
        T5 --> T6{Select Commission Plan}
        T6 -- Prepaid (30% Discount) --> T7[Pay 30% of First Month Tuition via QR] --> T9[Unlock Parent Contact Details]
        T6 -- Postpaid (Risk-Free) --> T8[Complete 1-2 Trial Lessons] --> T10[Pay 35% of First Month Tuition] --> T9
        T9 --> T11{Parent Cancels Within 7 Days?}
        T11 -- Objective Cancellation --> T12[Submit Ticket -> Admin Verifies -> 100% Refund]
        T11 -- Normal Continuation --> T13[Proceed with Regular Schedule]
    end
```

---

## 4. Key Features (9 Functional Groups)
>**Author**: Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Thúy Hiền | **Editor**: Nguyễn Trần Trọng Nhân

### 4.1. Authentication and Identity Management
Users can register and authenticate using Google OAuth or their mobile phone number verified via SMS OTP. The module handles session tokens, password resets, and initial account setup. Requiring phone verification limits duplicate accounts and establishes a reliable contact channel for payment notices and schedule updates.

### 4.2. Profile Management and Dual-Role Switching
Users manage personal information, update contact details, and change avatars within account settings. Once a user receives tutor approval from an administrator, a mode switch (`Parent Mode <-> Tutor Mode`) appears on the navigation bar. This enables university students who tutor to also hire instructors for other subjects using a single account.

### 4.3. Tutor Onboarding and Credential Verification
Prospective tutors complete an application detailing their university, major, GPA, teaching experience, hourly rates, and weekly availability. They must upload photos of their student ID and academic certificates. Administrators review these submissions through a verification dashboard to approve or reject profiles with specific feedback, keeping unverified accounts off the public marketplace.

### 4.4. Multi-Criteria Search and Marketplace Matching
Parents can filter tutors by subject, grade level, district, university, hourly budget, and open time slots. In addition, parents can post tuition requests to a central marketplace board, where verified tutors review requirements and apply directly. This accommodates parents who prefer direct search as well as those who prefer reviewing applicants.

### 4.5. Trial Booking and Schedule Management
Parents select open slots on a tutor's availability profile to request 1–2 initial trial sessions. A shared calendar view allows both parties to review upcoming sessions, request rescheduling, or log cancellations. Slot reservations update automatically to prevent overlapping bookings.

### 4.6. Fee Payment Management and 7-Day Class Insurance
The matching service is free for parents. Tutors pay a one-time brokerage fee through VietQR using either a 30% prepaid plan before receiving contact info, or a 35% postpaid plan settled after trial sessions. If a class is cancelled by the parent within the first 7 days for objective reasons, the tutor can file a support ticket to claim a 100% refund of the paid fee.

### 4.7. Direct Messaging and Dispute Support Center
Matched parents and tutors can message each other directly on the platform to clarify syllabus expectations, materials, and meeting addresses before the first session. For issues such as tutor no-shows, mismatched requirements, or early cancellations, either party can file a support ticket with evidence for administrative review and refund processing.

### 4.8. Verified Review and Reputation System
After completing trial or regular sessions, parents can submit 1–5 star ratings and written reviews regarding tutor punctuality and teaching quality. The platform aggregates these evaluations into a public reputation score and displays "Featured Tutor" badges on high-ranking profiles to guide hiring decisions.

### 4.9. AI Smart Consultant and CV Assistant
The platform integrates LLM capabilities into two key user touchpoints: a conversational consultant that converts everyday search prompts from parents into filtered database queries, and an automated profile tool that turns rough academic notes into structured, readable tutor biographies.

---

## 5. AI-Powered Features
>**Author**: Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Thúy Hiền | **Editor**: Nguyễn Hồ Quang Hiển

### 5.1. AI Smart Consultant (Conversational Tutor Matcher & Policy Assistant)
* **How It Works:** Powered by a Large Language Model (Gemini / OpenAI API) accessed through the FastAPI backend, the assistant adjusts its context based on whether the active user is in `Parent` or `Tutor` mode. When a parent enters a natural language query—such as *"I need a patient Math tutor for a 9th grader in District 5, around 200,000 VND per session, available Tuesday and Thursday evenings"*—the service parses parameters (subject, grade, district, budget, schedule) into structured JSON to query the PostgreSQL database. It also handles common policy inquiries regarding trial guidelines, the 30% vs. 35% fee calculation ($\text{First Month Tuition} = \text{Fee per Session} \times \text{Sessions per Week} \times 4$), and the 7-day refund process.
* **Practical Benefit:** Parents can find matching candidates directly through natural language input without manually configuring multiple filter dropdowns or searching through policy pages.

### 5.2. AI CV Assistant (Automated Tutor Bio & Profile Polisher)
* **How It Works:** University students often struggle to write clear self-introductions when applying to teach. During onboarding, tutors enter raw notes—such as university major, entrance exam scores, subjects taught, and preferred teaching style—and trigger the profile assistant. The backend processes these inputs using a structured pedagogical prompt, generating a clear bio that highlights academic background and practical teaching approach.
* **Practical Benefit:** Tutors save time formatting their profiles and present an organized, credible overview to parents, leading to faster application reviews and class confirmations.

---

## 6. Appendix
>**Author**: Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Thúy Hiền | **Editor**: Nguyễn Hồ Quang Hiển

### 6.1. Member Contributions for Section B (Project Proposal)

| Student ID | Member Name | Role in PA1 | Specific Contributions to Project Proposal | Contribution (%) |
| :---: | :--- | :--- | :--- | :---: |
| 24127364 | **Nguyễn Thúy Hiền** | Project Manager & BA Lead (Reviewer) | Reviewed business logic consistency (30%/35% fee rules, 7-day refund insurance), verified compliance with PA1 rubric, and reviewed English clarity. | 100% |
| 24127592 | **Ức Nguyễn Anh Võ** | Product & Proposal Lead (Author) | Formulated the Project Proposal, defined system actors, operational workflows, 9 functional groups, and AI capabilities specification. | 100% |
| 24127092 | **Nguyễn Trần Trọng Nhân** | Research & UI/UX Lead (Contributor) | Provided insights from existing app surveys to refine differentiation points across Functional Groups #4, #6, and #9. | 100% |
| 24127366 | **Nguyễn Hồ Quang Hiển** | Technical & DevOps Lead (Editor) | Standardized Markdown formatting, validated Mermaid diagram rendering, verified technical environment specifications, and prepared final PDF export. | 100% |

### 6.2. AI Usage Notes
In compliance with course guidelines on AI-assisted software engineering, the team utilized AI tools transparently during the preparation of this document as follows:
* **Tools Used:** Google Gemini and GitHub Copilot / Cursor.
* **Purpose & Scope:** AI was used to assist in structuring domain-specific Vietnamese business rules (such as the 30% prepaid vs. 35% postpaid brokerage fee model and 7-day class insurance workflow) into professional English documentation, checking grammar, and validating Mermaid flowchart syntax.
* **Human Verification:** All project ideas, functional scopes, fee formulas, and operational workflows were conceived, reviewed, and verified by the four team members based on real-world tutoring experiences before committing to the Git repository.

### 6.3. Glossary & Key Definitions
* **Prepaid Fee Plan:** A 30% one-time matching commission paid by the tutor before receiving the parent's direct contact information (discounted rate).
* **Postpaid Fee Plan:** A 35% one-time matching commission paid by the tutor only after successfully completing 1–2 trial lessons (zero-risk option).
* **7-Day Class Insurance:** A policy guaranteeing a 100% refund of the brokerage fee if the assigned class is cancelled early by the parent due to objective reasons within the first week.
* **AI CV Assistant:** A generative AI feature that structures and polishes raw student credentials into professional tutoring profiles.
