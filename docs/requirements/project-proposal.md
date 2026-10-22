# B - Project Proposal: TutorBridge – AI-Powered Tutoring Marketplace & Class Insurance Platform
>**Author**: Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Thúy Hiền | **Editor**: Nguyễn Hồ Quang Hiển

---

## 1. Introduction
>**Author**: Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Thúy Hiền | **Editor**: Nguyễn Hồ Quang Hiển

**TutorBridge** is a comprehensive web-based intermediary platform designed to connect parents and students with verified, high-quality tutors while eliminating the financial and trust risks associated with traditional tutoring agencies. In the current Vietnamese tutoring market, parents struggle to verify an instructor's true academic credentials, while university students working as tutors frequently suffer from rigid upfront brokerage fees and uncompensated class cancellations. TutorBridge solves these problems by offering a $100\%$ free tutor-matching service for parents, rigorous credential verification, flexible one-time commission options ($30\%$ prepaid or $35\%$ postpaid after a successful trial), a 7-day $100\%$ fee refund insurance policy, and AI-powered tools for natural language consultation and automated CV standardization.

---

## 2. Target Users and Environments
>**Author**: Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Thúy Hiền | **Editor**: Nguyễn Hồ Quang Hiển

### 2.1. Target Actors (3 User Roles)
1. **Parents and Students (Learners):** Families and individual learners seeking reliable 1-on-1 home or online tutors across academic subjects without paying intermediary brokerage fees. They use the platform to search and filter verified tutor profiles, consult the 24/7 AI assistant, post tuition requests on the marketplace board, book trial lessons, communicate directly with tutors, and submit post-lesson evaluations.
2. **Tutors (Instructors):** University students, graduate students, and freelance teachers looking to build a credible teaching portfolio and apply for verified teaching opportunities safely. They use the platform to polish their biographies with AI, upload academic certificates for verification, browse and apply for new classes, settle brokerage fees via flexible prepaid or postpaid plans, manage teaching schedules, and claim class insurance refunds if unexpected cancellations occur.
3. **System Administrators (Admins):** Platform operators responsible for maintaining marketplace trust, safety, and operational quality. They review uploaded student IDs and academic transcripts to approve or reject tutor profiles, monitor fee payment transactions, and resolve support tickets regarding 7-day insurance refund claims or scheduling disputes.

### 2.2. Target Operating Environments
* **Application Architecture:** Responsive Web Application powered by Next.js 15, Tailwind CSS, and shadcn/ui on the frontend, paired with a Python FastAPI backend and PostgreSQL database hosted on Supabase.
* **Client Devices & Operating Systems:** Desktop and laptop computers (Windows, macOS, Linux) for comprehensive profile onboarding, administrative verification, and schedule management; smartphones and tablets (iOS, Android) for mobile browsing, QR code fee payments, and real-time chat.
* **Supported Web Browsers:** Latest stable versions of Google Chrome, Apple Safari, Microsoft Edge, and Mozilla Firefox.

---

## 3. Core Operational Workflows (Mermaid Diagram)
>**Author**: Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Thúy Hiền | **Editor**: Nguyễn Hồ Quang Hiển

```mermaid
flowchart TD
    subgraph Parent_Flow["Parent Workflow (100% Free Service)"]
        P1[Search via Multi-Criteria Filters or Ask 24/7 AI Chatbot] --> P2[View Verified Tutor Profiles & Ratings]
        P2 --> P3[Request 1-2 Trial Lessons on Tutor's Calendar]
        P3 --> P4[Communicate via Real-Time Chat to Finalize Details]
        P4 --> P5[Complete Trial Lessons] --> P6[Submit Star Rating & Written Review]
    end

    subgraph Tutor_Flow["Tutor & Class Marketplace Workflow"]
        T1[Switch to Tutor Mode & Polish Bio with AI CV Assistant] --> T2[Upload Student ID & Academic Certificates]
        T2 --> T3{Admin Verification?}
        T3 -- Rejected --> T1
        T3 -- Approved --> T4[Profile Published & Marketplace Access Unlocked]
        T4 --> T5[Browse New Tuition Requests & Apply for a Class]
        T5 --> T6{Select Brokerage Fee Option}
        T6 -- Prepaid Option (Save 5%) --> T7[Pay 30% of First Month Tuition via QR] --> T9[Unlock Parent Contact & Start Teaching]
        T6 -- Postpaid Option (Risk-Free) --> T8[Complete 1-2 Trial Lessons Successfully] --> T10[Pay 35% of First Month Tuition] --> T9
        T9 --> T11{Class Cancelled by Parent Within 7 Days?}
        T11 -- Objective Cancellation --> T12[Submit Support Ticket -> Admin Verifies -> 100% Fee Refund]
        T11 -- Normal Progression --> T13[Ongoing Official Class]
    end
```

---

## 4. Key Features (9 Functional Groups)
>**Author**: Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Thúy Hiền | **Editor**: Nguyễn Trần Trọng Nhân

### 4.1. Authentication and Identity Management
This functional group enables users to register and log into the platform quickly and securely using Google OAuth or mobile phone numbers verified via OTP codes. It also provides essential account security capabilities including password recovery, secure session persistence, and initial role selection during onboarding. By offering frictionless authentication, the system lowers the barrier to entry for parents while preventing unauthorized or duplicate accounts.

### 4.2. Profile Management and Dual-Role Switching
Users can manage their personal details, update contact phone numbers, change passwords, and customize profile avatars within a unified account settings page. Once a user's tutor credentials have been approved by an administrator, an interactive Switch Mode toggle (`Parent Mode <-> Tutor Mode`) becomes available directly on the top navigation bar. This allows university students or teachers who also hire tutors for other skills to transition seamlessly between learner and instructor interfaces without maintaining two separate accounts.

### 4.3. Tutor Onboarding and Credential Verification
Prospective tutors can apply to teach on the platform by completing a structured onboarding form detailing their university, major, teaching experience, tuition rates, available time slots, and uploaded images of student IDs or academic certificates. System administrators are equipped with a dedicated verification dashboard to inspect these supporting documents and either approve or reject applications with specific feedback. This mandatory verification gate ensures that only qualified and trustworthy instructors are listed on the marketplace.

### 4.4. Multi-Criteria Search and Marketplace Matching
From the parent perspective, the platform offers a granular search engine to filter verified tutors by subject, grade level, district, university affiliation, available time blocks, and hourly budget. Conversely, from the tutor perspective, the system provides a live Class Marketplace Board where parents post new tuition requests for verified tutors to browse and apply. This two-way discovery mechanism accelerates the matching process regardless of whether a parent prefers selecting a tutor directly or reviewing incoming applications.

### 4.5. Trial Booking and Interactive Schedule Management
Parents can select open time slots directly from a tutor's availability profile to request one or two initial trial lessons before committing to long-term study. Both parents and tutors are provided with an interactive visual calendar interface to track upcoming sessions, confirm bookings, request rescheduling, or cancel appointments. Automated schedule synchronization eliminates manual coordination errors and prevents tutors from accidentally double-booking overlapping classes.

### 4.6. Fee Payment Management and 7-Day Class Insurance
While parents enjoy a $100\%$ free matching service, tutors pay a transparent one-time brokerage fee via QR code using one of two flexible plans: a discounted Prepaid plan ($30\%$ of the first month's tuition paid before receiving parent contact details) or a safe Postpaid plan ($35\%$ paid only after completing 1–2 successful trial lessons). The system records all transaction histories and automatically updates the tutor's payment status upon settlement. Most importantly, if a class is objectively cancelled by the parent within the first 7 days, the platform's Class Insurance policy guarantees a $100\%$ fee refund to protect the tutor from financial loss.

### 4.7. Direct Messaging and Dispute Support Center
An integrated real-time messaging channel allows matched parents and tutors to privately discuss student learning goals, syllabus expectations, and exact meeting locations prior to the trial session. In addition, the platform includes a structured Support Ticket Center where users can report issues such as tutor no-shows, agreement mismatches, or early class cancellations directly to administrators. Centralizing communication and dispute resolution keeps evidence on-platform so administrators can verify and process 7-day refund claims fairly.

### 4.8. Verified Review and Reputation System
After completing scheduled trial or official sessions, parents are invited to evaluate their tutor's teaching quality and punctuality through a 5-star rating scale and written feedback. The platform aggregates these verified reviews to compute a dynamic reputation score for every instructor and automatically awards "Featured Tutor" badges to top performers. Highlighting exemplary tutors on the landing page rewards high teaching standards and helps new parents make confident hiring decisions.

### 4.9. AI Smart Consultant and CV Assistant
This functional group integrates generative AI directly into both sides of the marketplace through a 24/7 conversational consultant for parents and an automated profile builder for tutors. Parents can ask natural language questions about platform policies or describe their child's academic needs to receive tailored tutor recommendations, while tutors can transform rough notes into polished pedagogical biographies. Together, these intelligent tools reduce user effort during onboarding and significantly improve matching accuracy.

---

## 5. AI-Powered Features
>**Author**: Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Thúy Hiền | **Editor**: Nguyễn Hồ Quang Hiển

### 5.1. AI Smart Consultant (Conversational Tutor Matcher & Policy Assistant)
* **How It Works:** Powered by a Large Language Model (Gemini/OpenAI API) connected to the FastAPI backend, this role-aware assistant operates dynamically based on the user's active mode (`Parent` or `Tutor`). When a parent enters a natural language request—such as *"I need a patient Mathematics tutor for a 9th grader in District 5, budget around 200,000 VND/session, available on Tuesday and Thursday evenings"*—the AI extracts structured search intents (subject, grade, district, budget, schedule) and queries the PostgreSQL database to recommend the best-matching verified tutors. Simultaneously, it answers 24/7 policy questions regarding trial rules, the $30\%$ vs. $35\%$ fee formula ($\text{First Month Tuition} = \text{Fee per Session} \times \text{Sessions per Week} \times 4$), and the 7-day refund guarantee.
* **User Experience Enhancement:** Parents no longer need to manually configure multiple filter dropdowns or read lengthy FAQ pages, turning a complex search and inquiry process into a natural 10-second conversation.

### 5.2. AI CV Assistant (Automated Tutor Bio & Profile Polisher)
* **How It Works:** University students applying to become tutors often struggle to write compelling self-introductions, resulting in sparse or unconvincing profiles. During the tutor onboarding step, applicants simply input raw bullet points (e.g., university name, entrance exam scores, past tutoring experience, and teaching style) and trigger the **AI CV Assistant**. The backend processes these structured inputs using a pedagogical system prompt to generate a coherent, professional biography highlighting academic strengths, teaching methodology, and student commitments.
* **User Experience Enhancement:** Tutors save significant time crafting their profiles while presenting a standardized, trustworthy, and persuasive portfolio to parents, directly increasing their class application acceptance rate.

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
