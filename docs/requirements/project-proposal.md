# B - Project Proposal: TutorBridge
>**Author**: Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Thúy Hiền | **Editor**: Nguyễn Hồ Quang Hiển

---

## 1. Introduction
In Vietnam, the demand for private tutoring has been growing rapidly. Many parents actively look for 1-on-1 tutors to help their children understand difficult school subjects, improve test scores, and prepare for important exams. At the same time, many university students and teachers want part-time tutoring jobs to earn extra income and gain valuable experience.

However, finding the right tutor or student remains difficult and stressful. Most people still connect through unmoderated social media groups or traditional tutoring centers. On social media, parents cannot verify whether a tutor's student card, university degree, or grades are real. On the other hand, traditional agencies often charge tutors high upfront commissions with little support or protection if a class gets cancelled.

**TutorBridge** is built to solve these problems by providing a direct, safe, and transparent online matching platform:
* **For Learners:** Free to search, filter, and view verified tutor profiles (with checked tutor IDs and transcripts). Learners can easily book trial lessons and chat with tutors directly on the platform.
* **For Tutors:** A reliable marketplace to find teaching jobs with clear policies and class protection during their first month.
* **AI Assistance:** A smart AI consultant helps learners quickly find suitable tutors using conversational questions, while an AI CV assistant helps student tutors turn their raw credentials into clean, professional profiles.

---

## 2. Target Users and Environments
### 2.1. Target Actors
1. **Learners:** Users looking for 1-on-1 tutoring without agency fees (including parents hiring for their children and self-studying students). They search verified tutor profiles via criteria filters or the AI chatbot, review credentials and past ratings, request trial sessions on a shared calendar, communicate through integrated chat, and submit post-lesson evaluations.
2. **Tutors:** University students and freelance teachers seeking teaching jobs with lower upfront financial risk. Tutors submit credentials for verification, draft bios using the AI CV assistant, browse tuition listings posted by learners, choose a fee payment model (prepaid or postpaid), manage their teaching schedule, and file refund claims under the 30-day class insurance policy if a class ends early during the first month.
3. **System Administrators:** Platform operators who inspect uploaded student IDs and academic certificates to approve or reject tutor applications, monitor VietQR fee transactions, and arbitrate support tickets regarding early cancellations and refunds.

### 2.2. Target Operating Environments
* **Application Architecture:** Web application built with Next.js 15, Tailwind CSS, and shadcn/ui on the frontend, communicating via RESTful APIs with a Python FastAPI backend and Supabase (PostgreSQL and Object Storage).
* **Client Devices & Operating Systems:** Desktop and laptop browsers (Windows, macOS, Linux) for administrative verification and profile onboarding; mobile browsers (iOS, Android) for responsive browsing, chat, and QR payment processing.
* **Supported Web Browsers:** Modern stable releases of Google Chrome, Apple Safari, Microsoft Edge, and Mozilla Firefox.

---

## 3. Core Operational Workflows
```mermaid
flowchart TD
    subgraph Learner_Flow["Learner Workflow (100% Free Service)"]
        P1["Search via Filters or<br/>24/7 AI Chatbot"] --> P2["Inspect Verified Profiles<br/>& Ratings"]
        P2 --> P3["Request 1 Trial Lessons<br/>on Tutor Calendar"]
        P3 --> P4["Coordinate Details<br/>via Real-Time Chat"]
        P4 --> P5["Complete Trial Lessons"] --> P6["Submit Star Rating<br/>& Review"]
    end
    subgraph Tutor_Flow["Tutor & Class Marketplace Workflow"]
        T1["Switch to Tutor Mode &<br/>Format Bio with AI CV Assistant"] --> T2["Upload Student ID &<br/>Academic Transcripts"]
        T2 --> T3{"Admin Review"}
        T3 -- "Rejected" --> T1
        T3 -- "Approved" --> T4["Profile Listed &<br/>Class Board Unlocked"]
        T4 --> T5["Browse New Tuition<br/>Requests & Apply"]
        T5 --> T6{"Select Commission Plan"}
        T6 -- "Prepaid (30% Discount)" --> T7["Pay 30% of First Month<br/>Tuition via QR"] --> T9["Unlock Learner<br/>Contact Details"]
        T6 -- "Postpaid (Risk-Free)" --> T8["Complete 1-2 Trial Lessons"] --> T10["Pay 35% of First Month<br/>Tuition"] --> T9
        T9 --> T11{"Learner Cancels<br/>Within 30 Days?"}
        T11 -- "Objective Cancellation" --> T12["Submit Ticket → Deduct 30%/35%<br/>of Taught Sessions → Refund"]
        T11 -- "Normal Continuation" --> T13["Proceed with<br/>Regular Schedule"]
    end
```

---

## 4. Key Features
### 4.1. Authentication and Identity Management
Users can register and authenticate using Google OAuth or their mobile phone number verified via SMS OTP. The module handles session tokens, password resets, and initial account setup. Requiring phone verification limits duplicate accounts and establishes a reliable contact channel for payment notices and schedule updates.

### 4.2. Profile Management and Dual-Role Switching
Users manage personal information, update contact details, and change avatars within account settings. Once a user receives tutor approval from an administrator, a mode switch (`Learner Mode <-> Tutor Mode`) appears on the navigation bar. This enables university students who tutor to also hire instructors for other subjects using a single account.

### 4.3. Tutor Onboarding and Credential Verification
Prospective tutors complete an application detailing their university, major, GPA, teaching experience, hourly rates, and weekly availability. They must upload photos of their student ID and academic certificates. Administrators review these submissions through a verification dashboard to approve or reject profiles with specific feedback, keeping unverified accounts off the public marketplace.

### 4.4. Multi-Criteria Search and Marketplace Matching
Learners can filter tutors by subject, grade level, district, university, hourly budget, and open time slots. In addition, learners can post tuition requests to a central marketplace board, where verified tutors review requirements and apply directly. This accommodates learners who prefer direct search as well as those who prefer reviewing applicants.

### 4.5. Trial Booking and Schedule Management
Learners select open slots on a tutor's availability profile to request 1 initial trial sessions. A shared calendar view allows both parties to review upcoming sessions, request rescheduling, or log cancellations. Slot reservations update automatically to prevent overlapping bookings.

### 4.6. Fee Payment Management and 30-Day Class Insurance
The matching service is free for learners. Tutors pay a one-time brokerage fee through VietQR using either a 30% prepaid plan before receiving contact info, or a 35% postpaid plan settled after trial sessions. To protect tutors from early cancellations during the first month, the platform provides a **30-Day Class Insurance** policy:
* If a learner cancels the class within the first 30 days due to objective reasons, TutorBridge only charges 30% (or 35%) of the tuition for the **actual number of sessions taught**.
* The platform then **refunds the remaining difference** to the tutor (or a 100% refund if cancelled before the first session).
* *Formula:* Refund Amount = Fee Paid - (Commission Rate * Sessions Taught * Fee per Session)

### 4.7. Direct Messaging and Dispute Support Center
Matched learners and tutors can message each other directly on the platform to clarify syllabus expectations, materials, and meeting addresses before the first session. For issues such as tutor no-shows, mismatched requirements, or early cancellations, either party can file a support ticket with evidence for administrative review and refund processing.

### 4.8. Verified Review and Reputation System
After completing trial or regular sessions, learners can submit 1-5 star ratings and written reviews regarding tutor punctuality and teaching quality. The platform aggregates these evaluations into a public reputation score and displays "Featured Tutor" badges on high-ranking profiles to guide hiring decisions.

### 4.9. AI Smart Consultant and CV Assistant
The platform integrates LLM capabilities into two key user touchpoints: a conversational consultant that converts everyday search prompts from learners into filtered database queries, and an automated profile tool that turns rough academic notes into structured, readable tutor biographies.

---

## 5. AI-Powered Features
### 5.1. AI Smart Consultant
* **How It Works:** Powered by a Large Language Model (Gemini / OpenAI API) accessed through the FastAPI backend, the assistant adjusts its context based on whether the active user is in `Learner` or `Tutor` mode. When a learner enters a natural language query - such as *"I need a patient Math tutor for a 9th grader in District 5, around 200,000 VND per session, available Tuesday and Thursday evenings"* - the service parses parameters (subject, grade, district, budget, schedule) into structured JSON to query the PostgreSQL database. It also handles common policy inquiries regarding trial guidelines, the 30% vs. 35% fee calculation (First Month Tuition = Fee per Session * Sessions per Week * 4), and the 30-day class insurance refund process (retaining 30% or 35% of taught sessions and refunding the difference).
* **Practical Benefit:** Learners can find matching candidates directly through natural language input without manually configuring multiple filter dropdowns or searching through policy pages.

### 5.2. AI CV Assistant
* **How It Works:** University students often struggle to write clear self-introductions when applying to teach. During onboarding, tutors enter raw notes-such as university major, entrance exam scores, subjects taught, and preferred teaching style-and trigger the profile assistant. The backend processes these inputs using a structured pedagogical prompt, generating a clear bio that highlights academic background and practical teaching approach.
* **Practical Benefit:** Tutors save time formatting their profiles and present an organized, credible overview to learners, leading to faster application reviews and class confirmations.

---

## 6. Appendix
### 6.1. Member Contributions for Section B (Project Proposal)
| Student ID | Member Name | Role in PA1 | Specific Contributions to Project Proposal | Contribution (%) |
| :---: | :--- | :--- | :--- | :---: |
| 24127364 | **Nguyễn Thúy Hiền** | Project Manager & BA Lead | Reviewed business logic consistency (30%/35% fee rules, 30-day class insurance), verified compliance with PA1 rubric, and reviewed English clarity. | 100% |
| 24127592 | **Ức Nguyễn Anh Võ** | Product & Proposal Lead | Formulated the Project Proposal, defined system actors, operational workflows, 9 functional groups, and AI capabilities specification. | 100% |
| 24127092 | **Nguyễn Trần Trọng Nhân** | Research & UI/UX Lead | Provided insights from existing app surveys to refine differentiation points across Functional Groups #4, #6, and #9. | 100% |
| 24127366 | **Nguyễn Hồ Quang Hiển** | Technical & DevOps Lead | Standardized Markdown formatting, validated Mermaid diagram rendering, verified technical environment specifications, and prepared final PDF export. | 100% |

### 6.2. AI Usage Notes
In compliance with course guidelines on AI-assisted software engineering, the team utilized AI tools transparently during the preparation of this document as follows:
* **Tools Used:** Google Gemini and GitHub Copilot / Cursor.
* **Purpose & Scope:** AI was used to assist in structuring domain-specific Vietnamese business rules (such as the 30% prepaid vs. 35% postpaid brokerage fee model and 30-day class insurance workflow) into professional English documentation, checking grammar, and validating Mermaid flowchart syntax.
* **Human Verification:** All project ideas, functional scopes, fee formulas, and operational workflows were conceived, reviewed, and verified by the four team members based on real-world tutoring experiences before committing to the Git repository.

### 6.3. Glossary & Key Definitions
* **Prepaid Fee Plan:** A 30% one-time matching commission paid by the tutor before receiving the learner's direct contact information.
* **Postpaid Fee Plan:** A 35% one-time matching commission paid by the tutor only after successfully completing 1 trial lessons.
* **30-Day Class Insurance:** A policy protecting tutors during their first month of teaching. If the learner cancels the class within the first 30 days due to objective reasons, the platform only retains 30% (or 35%) of the tuition earned from completed sessions and refunds the remaining difference to the tutor (or 100% if cancelled before any session).
* **AI CV Assistant:** A generative AI feature that structures and polishes raw student credentials into professional tutoring profiles.
