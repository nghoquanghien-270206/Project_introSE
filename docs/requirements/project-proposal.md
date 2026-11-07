# B - Project Proposal: TutorBridge
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

## 1. Introduction
In Vietnam, the demand for private tutoring has been growing rapidly. Many parents actively look for 1-on-1 tutors to help their children understand difficult school subjects, improve test scores, and prepare for important exams. At the same time, many university students and teachers want part-time tutoring jobs to earn extra income and gain valuable experience.

However, finding the right tutor or student remains difficult and stressful. Most people still connect through unmoderated social media groups or traditional tutoring centers. On social media, parents cannot verify whether a tutor's student card, university degree, or grades are real. On the other hand, traditional agencies often charge tutors high upfront commissions with little support or protection if a class gets cancelled.

**Tutor Bridge** is built to solve these problems by providing a direct, safe, and transparent online matching platform:
* **For Learners:** Free to search, filter, and view verified tutor profiles (with checked tutor IDs and transcripts). Learners can easily book trial lessons and chat with tutors directly on the platform.
* **For Tutors:** A reliable marketplace to find teaching jobs with clear policies and class protection during their first month.
* **AI Assistance:** A smart AI consultant helps learners quickly find suitable tutors using conversational questions, while an AI CV assistant helps student tutors turn their raw credentials into clean, professional profiles.

## 2. Target Users and Environments
### 2.1. Target Actors
1. **Learners:** Users looking for 1-on-1 tutoring without agency fees (including parents hiring for their children and self-studying students). They search verified tutor profiles via criteria filters or the AI chatbot, review credentials and past ratings, provide their weekly free time slots for tutors to schedule trial sessions, communicate through integrated chat, and submit post-lesson evaluations.
2. **Tutors:** University students and freelance teachers seeking teaching jobs with lower upfront financial risk. Tutors submit credentials for verification, draft bios using the AI CV assistant, browse tuition listings posted by learners, choose a fee payment model (prepaid or postpaid), select trial dates from the learner's available schedule, and file refund claims under the 30-day class insurance policy if a class ends early during the first month.
3. **System Administrators:** Platform operators who inspect uploaded student IDs and academic certificates to approve or reject tutor applications, monitor VietQR fee transactions, and arbitrate support tickets regarding early cancellations and refunds.

### 2.2. Target Operating Environments
* **Application Architecture:** Web application built with Next.js 15, Tailwind CSS, and shadcn/ui on the frontend, communicating via RESTful APIs with a Python FastAPI backend and Supabase (PostgreSQL and Object Storage).
* **Client Devices & Operating Systems:** Desktop and laptop browsers (Windows, macOS, Linux) for administrative verification and profile onboarding; mobile browsers (iOS, Android) for responsive browsing, chat, and QR payment processing.
* **Supported Web Browsers:** Modern stable releases of Google Chrome, Apple Safari, Microsoft Edge, and Mozilla Firefox.

## 3. Core Operational Workflows
```mermaid
flowchart TD
    subgraph Learner_Flow["Learner Workflow"]
        P1["Search via Filters or<br/>24/7 AI Chatbot"] --> P2["Inspect Verified Profiles<br/>& Ratings"]
        P2 --> P3["Submit Weekly Free Time Slots<br/>for Tutor to Schedule Trial"]
        P3 --> P4["Confirm Trial Schedule &<br/>Coordinate via Chat"]
        P4 --> P5["Complete Trial Lesson"] --> P6["Submit Star Rating<br/>& Review"]
    end

    subgraph Tutor_Flow["Tutor & Class Marketplace Workflow"]
        T1["Switch to Tutor Mode &<br/>Format Bio with AI CV Assistant"] --> T2["Upload Student ID &<br/>Academic Transcripts"]
        T2 --> T3{"Admin Review"}
        T3 -- "Rejected" --> T1
        T3 -- "Approved" --> T4["Profile Listed &<br/>Class Board Unlocked"]
        T4 --> T5["Browse New Tuition<br/>Requests & Apply"]
        T5 --> T6{"Select Commission Plan"}
        T6 -- "Prepaid" --> T7["Pay 30% of First Month Tuition via QR"]
        T7 --> T9["Unlock Learner<br/>Contact Details"]

        T6 -- "Postpaid" --> T9
        T9 --> T8["Complete 1-2 Trial Lessons"]
        T8 --> T10["Pay 35% of First Month Tuition"]

        T9 --> T11{"Learner Cancels<br/>Within 30 Days?"}
        T10 --> T11

        T11 -- "Objective Cancellation" --> T12["Submit Ticket → Deduct 30%/35%<br/>of Taught Sessions → Refund"]
        T11 -- "Normal Continuation" --> T13["Proceed with<br/>Regular Schedule"]
    end
```

---

## 4. Key Features
### 4.1. Authentication and Identity Management
Users can register and authenticate using Google OAuth or email verification via OTP. The module handles session tokens, password recovery via email, and initial account setup. Requiring email OTP verification limits duplicate accounts, eliminates SMS costs, and establishes a reliable email channel for payment notices, class confirmations, and dispute updates.

### 4.2. Profile Management and Dual-Role Switching
Users manage personal information, update contact details, and change avatars within account settings. Once a user receives tutor approval from an administrator, a mode switch (`Learner Mode <-> Tutor Mode`) appears on the navigation bar. This enables university students who tutor to also hire instructors for other subjects using a single account.

### 4.3. Tutor Onboarding and Credential Verification
Prospective tutors complete an application detailing their university, major, GPA, teaching experience, and hourly rates. They must upload photos of their student ID and academic certificates. Administrators review these submissions through a verification dashboard to approve or reject profiles with specific feedback, keeping unverified accounts off the public marketplace.

### 4.4. Multi-Criteria Search and Marketplace Matching
Learners can filter tutors by subject, grade level, district, university, and hourly budget. In addition, learners can post tuition requests to a central marketplace board, where verified tutors review requirements and apply directly. All tutor applications for a class are held in a pending state until one tutor officially confirms the class, after which the system automatically emails the remaining pending tutors that the class has already been taken.

### 4.5. Trial Booking and Schedule Management
Instead of tutors posting open time slots for learners to pick, learners submit their own weekly availability (specifying days and hours, with at least 2 available days). These free time slots are displayed on the tutor's interface so the tutor can select a suitable slot and schedule the trial date, after which the platform sends a notification back to the learner to confirm the final trial lesson.

### 4.6. Fee Payment Management and 30-Day Class Insurance
The matching service is free for learners. Tutors pay a one-time brokerage fee through VietQR using either a 30% prepaid plan before receiving contact info, or a 35% postpaid plan settled after trial sessions. To protect tutors from early cancellations during the first month, the platform provides a **30-Day Class Insurance** policy:
* If a learner cancels the class within the first 30 days due to objective reasons, Tutor Bridge only charges 30% (or 35%) of the tuition for the **actual number of sessions taught**.
* The platform then **refunds the remaining difference** to the tutor (or a 100% refund if cancelled before the first session).
* *Formula:* Refund Amount = Fee Paid - (Commission Rate * Sessions Taught * Fee per Session)

---

### 4.7. Direct Messaging and Dispute Support Center
Matched learners and tutors can message each other directly on the platform to clarify syllabus expectations, materials, and meeting addresses before the first session. For issues such as tutor no-shows, mismatched requirements, or early cancellations, either party can file a support ticket with evidence for administrative review, refund processing, and automated email feedback.

### 4.8. Verified Review and Reputation System
After completing trial or regular sessions, learners can submit 1-5 star ratings and written reviews regarding tutor punctuality and teaching quality. The platform aggregates these evaluations into a public reputation score and displays "Featured Tutor" badges on high-ranking profiles to guide hiring decisions.

### 4.9. AI Smart Consultant and CV Assistant
The platform integrates LLM capabilities into two key user touchpoints: a conversational consultant that converts everyday search prompts from learners into filtered database queries, and an automated profile tool that turns rough academic notes into structured, readable tutor biographies.

## 5. AI-Powered Features
### 5.1. AI Smart Consultant
* **How It Works:** Powered by a Large Language Model (Gemini / OpenAI API) accessed through the FastAPI backend, the assistant adjusts its context based on whether the active user is in `Learner` or `Tutor` mode. When a learner enters a natural language query - such as *"I need a patient Math tutor for a 9th grader in District 5, around 200,000 VND per session, available Tuesday and Thursday evenings"* - the service parses parameters (subject, grade, district, budget, schedule) into structured JSON to query the PostgreSQL database. It also handles common policy inquiries regarding trial guidelines, the 30% vs. 35% fee calculation (First Month Tuition = Fee per Session * Sessions per Week * 4), and the 30-day class insurance refund process (retaining 30% or 35% of taught sessions and refunding the difference).
* **Practical Benefit:** Learners can find matching candidates directly through natural language input without manually configuring multiple filter dropdowns or searching through policy pages.

### 5.2. AI CV Assistant
* **How It Works:** University students often struggle to write clear self-introductions when applying to teach. During onboarding, tutors enter raw notes-such as university major, entrance exam scores, subjects taught, and preferred teaching style-and trigger the profile assistant. The backend processes these inputs using a structured pedagogical prompt, generating a clear bio that highlights academic background and practical teaching approach.
* **Practical Benefit:** Tutors save time formatting their profiles and present an organized, credible overview to learners, leading to faster application reviews and class confirmations.
