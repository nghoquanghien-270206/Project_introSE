# Project Assignment 01
### Course: Introduction to Software Engineering
**Class:** 24C02<br/>
**Date:** October 2026

# A. Group Information
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

* **Group:** 10
* **Project Name:** Tutor Bridge
* **Group Leader:** Nguyễn Thúy Hiền

| No. | Student ID | Full Name | Email Address | Role |
| :--- | :--- | :--- | :--- | :--- |
| 1 | 24127364 | Nguyễn Thúy Hiền | nthien2433@clc.fitus.edu.vn | Team Leader / Full-stack Developer |
| 2 | 24127092 | Nguyễn Trần Trọng Nhân | nttnhan2413@clc.fitus.edu.vn| Full-stack Developer |
| 3 | 24127366 | Nguyễn Hồ Quang Hiển | nhqhien2429@clc.fitus.edu.vn | Full-stack Developer |
| 4 | 24127592 | Ức Nguyễn Anh Võ | unavo2413@clc.fitus.edu.vn | Full-stack Developer |

# B. Project Proposal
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
1. **Learners:** Users looking for 1-on-1 tutoring without agency fees (including parents hiring for their children and self-studying students). They search verified tutor profiles via criteria filters or the AI chatbot, review credentials and past ratings, request trial sessions on a shared calendar, communicate through integrated chat, and submit post-lesson evaluations.
2. **Tutors:** University students and freelance teachers seeking teaching jobs with lower upfront financial risk. Tutors submit credentials for verification, draft bios using the AI CV assistant, browse tuition listings posted by learners, choose a fee payment model (prepaid or postpaid), manage their teaching schedule, and file refund claims under the 30-day class insurance policy if a class ends early during the first month.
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

<div style="page-break-before: always;"></div>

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
* If a learner cancels the class within the first 30 days due to objective reasons, Tutor Bridge only charges 30% (or 35%) of the tuition for the **actual number of sessions taught**.
* The platform then **refunds the remaining difference** to the tutor (or a 100% refund if cancelled before the first session).
* *Formula:* Refund Amount = Fee Paid - (Commission Rate * Sessions Taught * Fee per Session)

<div style="page-break-before: always;"></div>

### 4.7. Direct Messaging and Dispute Support Center
Matched learners and tutors can message each other directly on the platform to clarify syllabus expectations, materials, and meeting addresses before the first session. For issues such as tutor no-shows, mismatched requirements, or early cancellations, either party can file a support ticket with evidence for administrative review and refund processing.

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

# C. Existing Apps Survey
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

## 1. Anh Sao TuTor

### Main Features and User Flows

#### 1. Main Page
**Overview:** Presents the core features of the platform and provides introductory information about the unit.

![Main Page Overview](./images/AnhSao/LandingPage.jpg)

<p align="center"><em>Figure 1: The landing page interface.</em></p>

#### 2. Feature 1: Find a Tutor
*This feature allows learners to quickly submit a tutoring request to the system.*

The **Find Tutor** button allows users to fill in the requirements based on the student's specific needs.

![Find Tutor Button](./images/AnhSao/FindTutor.jpg)

<p align="center"><em>Figure 2: The "Find Tutor" call-to-action button.</em></p>

When click the button, a submission form appears. Learners are required to fill in basic contact details (**Name, Address, Phone number and tutoring requirements**). Once submitted, this request is officially posted on the platform.

![Tutor Finding Form](./images/AnhSao/TutorFinding.jpg)

<p align="center"><em>Figure 3: The learners information and requirement submission form.</em></p>

#### 3. Feature 2: Become a Tutor
*This feature allows users to register as a tutor and accept classes that appear on their page.*

The button allows tutors to fill in their information about themselves. Based on this information, the page will connect the tutor with a suitable class.

![Screenshot of Feature 1](./images/AnhSao/BeaTutor.jpg)

<p align="center"><em>Figure 4: The "Be a tutor" button</em></p>

This button is also their sign up button, which means the web only accept tutor account. When click the button, a submission form with some groups of information will appear and require the tutor to fill in. These group are: **Account information, Personal information, Verification photo, Educational background, Teaching information**.

Form to fill the Account infomation

![Account information](./images/AnhSao/Accountinformation.jpg)

<p align="center"><em>Figure 5: Account information group</em></p>

Form to fill in the tutor personal information

![Personal information](./images/AnhSao/Personalinformation.jpg)

<p align="center"><em>Figure 6: Personal information group</em></p>

This is the information to verify the previous information of the tutors.

![Verification photo](./images/AnhSao/Verificationphoto.jpg)

<p align="center"><em>Figure 7: Verification photo group</em></p>

The tutor enters their education level and learners will see it to choose who they want to teach their children.

![Education level](./images/AnhSao/Educationbackground1.jpg)

<p align="center"><em>Figure 8: Education level group (1)</em></p>

And also need photos to verify the information are true or not

![Education level](./images/AnhSao/Educationbackground2.jpg)

<p align="center"><em>Figure 9: Education level group (2)</em></p>

And finally, the teaching information so that they can filter out the field and level as well as area of the class. 

![Teaching information](./images/AnhSao/TeachingInformation1.jpg)

<p align="center"><em>Figure 10: Education level group (1)</em></p>

![Teaching information](./images/AnhSao/TeachingInformation2.jpg)

<p align="center"><em>Figure 11: Education level group (2)</em></p>

The tutors' button and learners' button on the toolbar will include the two buttons mentioned above and the related information

![Tutor](./images/AnhSao/Tutor.jpg)

<p align="center"><em>Figure 12: Tutor button</em></p>

![Learners](./images/AnhSao/Parent.jpg)

<p align="center"><em>Figure 13: learners' button</em></p>

#### 4. Feature 3: Class finding feature
*This feature for tutor to find and take the suitable class for themself.*

This section displays  class information, such as the subject, address, schedule, and salary. Based on these details, tutors can evaluate and choose the class that best fits their needs.

![ClassFinding](./images/AnhSao/FindClass.jpg)

<p align="center"><em>Figure 14: Class finding page</em></p>

## 2. Thanh Tai Tutor

### Main Features and User Flows
#### 1. Main Page
**Overview:** Presents the core features of the platform and provides an introduction.

![Main Page Overview](./images/ThanhTai/LandingPage.jpg)

<p align="center"><em>Figure 15: The landing page interface.</em></p>

#### 2. Feature 1: Become a Tutor
*Register to become a tutor of Thanh Tai center*

There will be no account management system in this website. When clicking on this button, a registration form  will appear.

![TutorButton](./images/ThanhTai/BecomeATutor.jpg)

<p align="center"><em>Figure 16: The landing page interface.</em></p>

The form require tutors to fill in personal information, education background, their fields, preferred classes, times and teaching areas.

![FormInterface](./images/ThanhTai/Form1.jpg)

<p align="center"><em>Figure 17: Form Interface 1</em></p>

![FormInterface](./images/ThanhTai/Form2.jpg)

<p align="center"><em>Figure 18: Form Interface 2</em></p>

![FormInterface](./images/ThanhTai/Form3.jpg)

<p align="center"><em>Figure 19: Form Interface 3</em></p>

#### 3. Feature 2: Class finding feature
*Class searching feature for tutors*

In this feature, the site provides tutors information about classes, detailed items show in Figure 20 and tutors will choose the class based on their preference.

![ClassFinding](./images/ThanhTai/FindingClass.jpg)

<p align="center"><em>Figure 20: Class Fiding Interface</em></p>

The class will show that is there any tutor took the class already.

#### 4. Feature 3: All the rest features
*All the rest features in the function bar*

This site doesn't have any features for learners to post requests; the only way is to connect directly with their support staff through phone numbers or email them and discuss their needs.

![Contact](./images/ThanhTai/Comunicate1.jpg)

<p align="center"><em>Figure 21: Class Fiding Interface</em></p>

![Contact](./images/ThanhTai/Comunicate2.jpg)

<p align="center"><em>Figure 22: Class Fiding Interface</em></p>

![Contact](./images/ThanhTai/Contact.jpg)

<p align="center"><em>Figure 23: Class Fiding Interface</em></p>

And some features for news and instruction.

![News](./images/ThanhTai/Parents.jpg)

<p align="center"><em>Figure 24: learners news and instruction</em></p>

![News](./images/ThanhTai/Tutors.jpg)

<p align="center"><em>Figure 25: Tutors news and instruction</em></p>

## 3. Common Features

Based on the survey of Anh Sao Tutor and Thanh Tai Tutor, both platforms share the common core features:

- Tutor Registration Forms: Both platforms require  tutors to fill out  submission forms to register. These forms collect personal information, educational background, and specific teaching preferences (such as subjects, fields, and teaching areas).

- Class Finding Function: Both apps feature a dedicated "Class Finding" section that displays available classes. Tutors can view class details (like schedule, address, and salary) and evaluate or select classes that fit their preferences.

- Landing Page Structure: Both start with a main page designed to introduce the tutoring center and present the core features of the platform.

- Target Audience: Both cater to a dual user base of learners and tutors, even though their methods for handling learners requests differ.

## 4. Our app will do differently or better

- **AI CV Assistant**: Automatically structures raw academic notes and test scores into professional, readable tutor CV, saving tutors time on profile creation.

- **AI Smart Consultant**: Allows learners to search for tutors using natural language queries (e.g., "I need a Math tutor for a 9th grader in District 5, around 200,000 VND per session, available Tuesday and Thursday evenings") instead of manually configuring complex filters.

- **Dual-Role Switching**: Enables users to switch between Learner Mode and Tutor Mode using a single account, supporting university students who both teach and wish to hire instructors for themselves.

- **Modern and Intuitive UI/UX**: Delivers a more user-friendly interface compared to traditional platforms, ensuring a smoother and more engaging experience for both learners and tutors.

- **Multi-Step Registration**: Instead of using one long page like Anh Sao Tutor, we will break the registration process into smaller steps. We will also add a progress bar so tutors know how much is left. This makes filling out the form easier and less overwhelming.

## 5. UI/UX patterns plan to adopt

- **Class Finding Interface**: Class requests are displayed as individual cards highlighting key details (subject, location, schedule, salary)

- **Status Badges**: Adopting the class indicators by implementing a status labels (e.g., "Available", "Assigned") directly on the class cards. This allows tutors to  recognize whether a class is still open for application or already taken.

# D. Team Contract
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

## 1. Team Roles and Responsibilities
Although all members act as full-stack engineers and participate in all phases of software development, specific lead roles are assigned to set clear expectations:

| Member | Primary Lead Role | Key Responsibilities |
| :--- | :--- | :--- |
| **Nguyễn Thúy Hiền** | Project Manager & BA Lead | Manage project schedule, lead requirements gathering, organize Scrum meetings, and oversee task tracking on Notion. |
| **Ức Nguyễn Anh Võ** | Product & Proposal Lead | Formulate the Project Proposal, define system actors, operational workflows, functional scopes, and AI capabilities. |
| **Nguyễn Hồ Quang Hiển** | Technical & DevOps Lead | Manage Git repository structure, branching strategy, code review standards, and CI/CD setup. |
| **Nguyễn Trần Trọng Nhân** | Research & UI/UX Lead | Lead system vision, feature specification, and UI/UX workflow design. |

## 2. Communication Plan
### 2.1. Online Communication Channels
  * **Messenger:** Used for daily quick updates, instant messaging, urgent announcements, and sharing quick links.
  * **Notion & GitHub:** Used for tracking task progress, backlog items, issue discussions, and code reviews.

### 2.2. In-Person Meetings
  * Instead of virtual meetings, the team conducts **two face-to-face sessions per week**, each lasting **4 hours** (e.g., Tuesday and Friday afternoons on campus library or at a café).
  * During these sessions, the team combines Scrum meetings with active collaborative co-working:
    * **Sprint Planning (First session of the Sprint):** Define backlog items, assign tasks on Notion, and clarify requirements .
    * **Scrum Meetings:** Held at the beginning of each 4-hour session (30 minutes) to review progress, discuss current blockers, and adjust priorities.
    * **Co-working Programming (Remaining ~3.5 hours):** Work together directly on implementation, review technical issues, and peer-review documentation.
    * **Sprint Review (Final session of the Sprint):** Demonstrate completed deliverables, review teamwork performance, and prepare submission files .
### 2.3. Response Time
Members must check messages daily and respond within **4-6 hours** during daytime (or within 2 hours on submission days).

## 3. Work Schedule and Deadlines
* Internal deadlines are set **24 to 48 hours before** the official course deadline to allow time for peer review and PDF conversion.
* **Contingency Plan:** If a member encounters unexpected difficulties or delays, they must notify the Team Leader at least **24 hours before** the internal deadline so the team can redistribute tasks or provide support.

## 4. Code and Documentation Standards
* **Documentation:** All reports and specs are written in English using Markdown (`.md`) and diagrams using Mermaid syntax. Every section must include `Author | Reviewer | Editor` metadata.
* **Version Control & Code Review:** 
  * Never commit directly to the `main` branch. Use feature/doc branches (e.g., `docs/team-contract`, `feat/auth`).
  * Never commit API keys, `.env` files, or sensitive credentials.
  * Every Pull Request (PR) requires at least **1 reviewer approval** before merging.

## 5. Accountability and Performance
* **Tracking:** Every task (coding, documentation, self-study) must be logged on Notion with a single assignee before work begins.
* **Quality Criteria:** Deliverables must meet requirements, pass review, and be submitted on time.
* **Consequences for Underperformance:**
  1. First instance: Private reminder from the Team Leader and discussion to resolve blockers.
  2. Second instance: Group discussion during Scrum meeting to reassign workload and record in the weekly report.
  3. Repeated lack of participation: Escalate to the Teaching Assistant (TA) / Instructor with Notion task logs and Git commit history as evidence.

## 6. Decision-Making Process
* Decisions are primarily made by **majority vote** after open discussion.
* In case of a tie, the **Team Leader Nguyễn Thúy Hiền** holds the final deciding vote after consulting technical feasibility with the team.

## 7. Conflict Resolution
1. Direct communication between the involved members to clarify misunderstandings.
2. Team mediation led by the Team Leader focusing on project goals and objective rules in this contract.
3. If unresolved within 48 hours, the team will consult the TA or Instructor for guidance.

## 8. Review and Update Process
* This contract will be reviewed at the end of each Sprint (during the Sprint Review meeting) and updated if workflows or schedules need adjustment.

# E. Development Tools and Process Setup

> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

## 1. Version Control & Repository Setup

### 1.1. Repository Configuration & Access Control
- **Platform & Visibility:** The project repository is hosted privately on GitHub to manage source code and documentation. Access will be granted to the instructor and Teaching Assistants (TAs) upon request.
- **Ignored Files (.gitignore):** A root `.gitignore` file is configured to keep unnecessary and sensitive files out of Git:
  - **Environment files:** Local environment variables and secrets (`.env`, `*.env`).
  - **Dependencies & Build artifacts:** Installed packages and build output (`node_modules/`, `dist/`, `build/`, `__pycache__/`).
  - **System files:** OS cache files from macOS and Windows (`.DS_Store`, `Thumbs.db`).

### 1.2. Directory Structure Standardization
The repository follows the required folder structure in the PA1 instructions. Because Git does not track empty folders, we added a `.gitkeep` file and a `README.md` in each folder to explain its purpose:

```text
Project_introSE/
├── .gitignore                          # Root ignore rules for secrets and build artifacts
├── LICENSE                             # Project MIT License
├── README.md                           # Project overview, team members, and sprint meeting logs
├── docs/                               # Project documentation directory
│   ├── analysis-and-design/            # Architecture documents, diagrams, and UI wireframes
│   │   ├── .gitkeep
│   │   └── README.md                   # Overview of analysis and design artifacts
│   ├── management/                     # Project management, Scrum workflows, and setup reports
│   │   ├── weekly-reports/             # Weekly Scrum meeting minutes and sprint retrospectives
│   │   │   └── .gitkeep
│   │   └── README.md                   # Index of management artifacts and team contracts
│   ├── requirements/                   # Vision documents, use cases, and app survey
│   │   └── README.md                   # Index of project proposals and survey documentation
│   └── test/                           # Test plans, test cases, and quality assurance reports
│       ├── .gitkeep
│       └── README.md                   # Overview of testing strategy and test matrices
└── src/                                # System source code (frontend and backend)
    ├── .gitkeep
    └── README.md                       # Source code directory structure and build instructions
```

<div style="page-break-before: always;"></div>

## 2. AI Coding Tools Integration

Following the course requirements, all four team members registered and verified Pro accounts for AI coding tools:

| No. | Member Name | Assigned Project Role | AI Coding Tool | License Tier | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| 1 | Nguyễn Thúy Hiền | Project Manager & BA Lead | Gemini Pro / Antigravity | Pro (18-Month Jio Promo) | Verified |
| 2 | Ức Nguyễn Anh Võ | Product & Proposal Lead | Gemini Pro / Antigravity | Pro (18-Month Jio Promo) | Verified |
| 3 | Nguyễn Hồ Quang Hiển | Technical & DevOps Lead | Gemini Pro / Antigravity | Pro (18-Month Jio Promo) | Verified |
| 4 | Nguyễn Trần Trọng Nhân | Research & UI/UX Lead | Gemini Pro / Antigravity | Pro (18-Month Jio Promo) | Verified |

All four team members use Gemini Pro with the Google Antigravity IDE. Our team chose Gemini Pro using the free 18-month Google One AI Premium promotion from Reliance Jio. It helps us write code, check documents, and works stably with no cost during the project.

### 2.1. Verification Evidence

* **Member 1 (Nguyễn Thúy Hiền):**  
  ![Member 1 AI Evidence](./images/ai-member-1.png)

* **Member 2 (Ức Nguyễn Anh Võ):**  
  ![Member 2 AI Evidence](./images/ai-member-2.png)

<div style="page-break-before: always;"></div>

* **Member 3 (Nguyễn Hồ Quang Hiển):**  
  ![Member 3 AI Evidence](./images/ai-member-3.png)

* **Member 4 (Nguyễn Trần Trọng Nhân):**  
  ![Member 4 AI Evidence](./images/ai-member-4.png)

<div style="page-break-before: always;"></div>

## 3. Git Log

Each team member commits their work directly to the repository using their personal GitHub account. The complete commit history exported from Git is shown below:

```text
* bb1e7dd (HEAD -> main) docs: update readme timestamp
* 2666e3f docs: update member 1 AI verification evidence and sprint readme
* c07691b (origin/main, origin/HEAD) Removing
* cc866ce Rename AppSurvey.md to existing-app-survey.md
* 3fe2e30 Change Parent to Learner
*   61c413f Merge pull request #2 from nghoquanghien-270206/docs/update-teamcontract
|\  
| * 1097bba docs/management: update english grammar and text syntax
* | ba27462 docs(proposal): remove appendix section to align with PA1 rubric
|/  
* 54e84b5 Update after review
* c8c4adf docs(proposal): standardize user actor terminology from Parent to Learner
* ca6b27c fix(proposal): format mermaid diagram with line breaks to prevent text overflow
* 4f4b454 docs(proposal): simplify document title and clean up spacing
* d00a931 docs: remove author and reviewer metadata from proposal sections
* 9e74d34 docs(requirements): update introduction to highlight tutoring demand and clarify platform role
* a8ff9b8 docs(requirements): update introduction to highlight tutoring demand and clarify platform role
* cee9ef5 Add author and edit format
* bb93bb4 Common features, app differently and UI/UX patterns to adopt
* 5f2c275 rename readme.md to README.md
* 08b2f17 docs(requirements): humanize proposal writing style and refine technical tone
*   c26712c Merge pull request #1 from nghoquanghien-270206/feat-management
|\  
| * 4a744a0 docs(management): add A.Group Registration and D.Team Contract
* | 60b87d8 docs(requirements): synchronize section editors and format headers in proposal
* | 71e17c5 Add images and add context about second web
* | ae69fdc docs(management): add Scrum framework and team implementation guide
* | b62af21 docs(management): add AI tool verification evidence for all members
* | 2304f0f docs(requirements): update project proposal with student IDs and contributions
|/  
* a94e3dd Update README.md
* eeddf3b docs(requirements): add project proposal for Tutor Bridge
* 82d7ae1 Delete docs/requirements/project-proposal.md
* 3c0977d Add files via upload
* 9accf8e chore(docs): add management images directory with .gitkeep
* 338404c Add images and file md about first web
* 0ed765d docs: establish standard project folder structure and placeholders according to PA1 specs
* 7bf56b6 docs: setup project directory structure for PA1
* ffff979 docs: initialize README with team members
* 5304603 docs: initialize README with team members and add MIT LICENSE
* 3852407 Format member list in readme.md
* 2169ea4 Upload new file. Getting started repo

```
## 4. Submission Format Compliance

- **Markdown Standard:** All documents are written in English using Markdown (`.md`).
- **PDF Export:** Documents are exported to PDF to make sure tables, images, and formatting display properly.
- **Section Attribution:** Each document includes author, reviewer, and editor information right below the title.