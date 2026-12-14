# C2 - Component Map: Tuition Request & Tutor Search

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

> [!NOTE]
> **Superseded Historical Working Artifact:** Kept for historical PA4 component traceability only. For the authoritative architecture reference, see [architecture_system_context.md](architecture_system_context.md), [architecture_container_and_component.md](architecture_container_and_component.md), and [architecture_deployment.md](architecture_deployment.md).

> **Task ID:** `C2` (C4 Level 3 component input for Tuition)<br/>
> **Updated:** 04/12/2026<br/>
> **Source Scope:** Integrated Tuition Request, Class Board, and non-rate Tutor Search implementation on `main`, aligned with `src/specs/003-tuition-requests` and 13 SQL migrations through `20261202150000_harden_tuition_schedule_and_unit_rules.sql`. Merging into `main` and passing local tests do not verify staging deployment or live authenticated flows.<br/>
> **Ownership:** Quang Hiển owns Authentication and shared shell/layout (`UC-01`–`UC-06`, `UC-26`). Anh Võ owns `UC-12`–`UC-16` search extensions, tuition requests, applications, and candidate selection. Trọng Nhân owns Tutor onboarding, profile verification, and `UC-11` teaching calendar. Thúy Hiền owns `UC-17a` schedule reporting, fee settlement, insurance, and `UC-25` AI CV generation.

---

## 1. Tuition Domain Boundary, Shared Dependencies & Hosting Context

At C4 Level 2, the **Tuition Request & Tutor Search** module spans three runtime containers without introducing any separate infrastructure node:

1. **Web Frontend Container (`Next.js 15` App Router — `src/frontend`):** Serves public Tuition routes (`/classes`, `/classes/[id]`), inherited Tutor routes (`/tutors`, `/tutors/[id]`) with Tuition search/UI extensions, and authenticated workspace routes (`/requests`, `/requests/new`, `/requests/[id]/applications`, `/applications`). Reuses navigation (`Header.tsx`, `navigation.ts`), authentication (`AuthContext`, `PrivateArea`, `SignInRequired`, `lib/supabase.ts`), and shared UI primitives (`Dialog`, `AvatarImage`, `globals.css` tokens / `shared-button`).
2. **Backend API Container (`FastAPI` — `src/backend`):** `main.py` configures `CORSMiddleware` (`GET, PATCH, POST, DELETE, OPTIONS`), manages `httpx.AsyncClient` (`app.state.supabase`), and mounts the three Tuition routers (`tuition_requests.py`, `classes.py`, `applications.py`) alongside the inherited `tutor_profiles.py` router (owned by Nhân; Tuition extends `GET /api/tutors` and `list_public_tutors`/`get_public_tutor_detail`). Tuition uses shared guards from `dependencies/auth.py` (**`LearnerAccount`**, **`VerifiedTutorAccount`**, **`Authenticated`**) and its own **`services/supabase_proxy.py`** (`auth_headers`, `raise_for_supabase_error`, no `service_role`). These are distinct from Tutor's `services/tutor_credentials.py` and Bookings/Insurance's `services/supabase_client.py` / `services/privileged_supabase.py`.
3. **Database & Auth Container (`Supabase PostgreSQL / PostgREST / GoTrue`):** Enforces ownership through RLS and four atomic Tuition `SECURITY DEFINER` RPCs (`publish_tuition_request`, `select_tuition_candidate`, `withdraw_tuition_application`, `close_tuition_request`), supplies public Tutor/Auth views (`public_tutors`, `public_tutor_identities`), and exposes downstream state from Hiền's module (`class_engagements`, `get_released_engagement_contact`).

**Deployment & Review Boundary:** The frontend and backend run as separate Vercel projects (`https://tutorbridge-web-chi.vercel.app` and `https://tutorbridge-api-lake.vercel.app`) backed by Supabase Cloud. Local unit, component, build, and PGlite checks are recorded in [Tuition quickstart](../../../src/specs/003-tuition-requests/quickstart.md). Public read-only staging checks are tracked separately in `D2`; live authenticated acceptance and external provider activation remain unverified.

---

## 2. Frontend Container — Tuition Component Diagram (C4 Level 3)

```mermaid
%%{init: {"flowchart": {"subGraphTitleMargin": {"top": 10, "bottom": 40}}}}%%
flowchart TB
    subgraph Actors["External Actors"]
        VISITOR["Visitor / Learner / Tutor<br/>(Web Browser)"]
    end

    subgraph FE["Next.js Frontend Container"]
        subgraph Shell["Shared Navigation, Auth & UI"]
            HDR["Header.tsx & navigation.ts<br/>(/tutors, /classes, /tutors/schedule, role nav)"]
            AUTH_CTX["context/AuthContext.tsx & lib/supabase.ts<br/>(Session JWT, profile, role mode)"]
            AUTH_GUARD["components/auth/PrivateArea.tsx &<br/>SignInRequired.tsx<br/>(Route, sign-in & active_role guards)"]
            UI_SHARED["components/ui/*<br/>Dialog, AvatarImage,<br/>app/globals.css shared-button"]
        end

        subgraph Routes["App Router Pages (src/app)"]
            RT_HOME["/ (Homepage)"]
            RT_TUTORS["/tutors, /tutors/id<br/>(Inherited base from Nhân;<br/>Tuition search extensions, no nested main)"]
            RT_CLASS["/classes, /classes/id<br/>(Tuition)"]
            RT_REQ["/requests, /requests/new,<br/>/requests/id/applications<br/>(Tuition)"]
            RT_APP["/applications<br/>(Tuition)"]
        end

        subgraph TutorSearchExt["Extended Public Tutor UI (src/components/tutors)"]
            COMP_TUTOR["PublicTutorDirectory.tsx &<br/>PublicTutorDetail.tsx & StatusBadge.tsx<br/>(Inherited base + Tuition filters/URL/scroll/return context)"]
        end

        subgraph TuitionViews["Tuition Feature UI (src/components/{home,requests,classes,applications})"]
            COMP_HOME["HomeMarketplace.tsx<br/>(Bounded public previews, Trust Bar,<br/>protected entry via SignInRequired)"]
            COMP_WIZ["TuitionRequestWizard.tsx<br/>(3-step UC-14 wizard, fixed/flexible<br/>schedule, inline focusable error summary, idempotent key)"]
            COMP_MYREQ["MyRequestsList.tsx<br/>(Owned requests, close dialog,<br/>/bookings reopen link)"]
            COMP_QUEUE["CandidateQueueView.tsx<br/>(UC-16 queue, reserves, select dialog,<br/>from=applications back to /tutors/id, /bookings link)"]
            COMP_BOARD["PublicClassBoard.tsx &<br/>PublicClassDetail.tsx<br/>(UC-15 class search/filter & Tutor apply)"]
            COMP_APPS["MyApplicationsList.tsx<br/>(Tutor applications, withdraw dialog,<br/>conditional read-only transaction link)"]
        end

        subgraph Clients["Domain Helpers & API Clients"]
            LEAVE_GUARD["useWizardLeaveGuard.ts + wizardLeaveGuard.ts<br/>(In-memory draft leave confirmation;<br/>Navigation API recovery / warning fallback)"]
            LIB_TUITION["lib/tuition/{api,constants,formatters}.ts<br/>(TuitionApiError, normalizeSubject/Area,<br/>4-week estimate, schedule/unit helpers, fetch client)"]
            LIB_TUTORS["lib/tutors/{api,types,requestRace}.ts<br/>(listPublicTutors, getPublicTutorDetail,<br/>AbortController race guard)"]
        end

        EXT_FE["Downstream External Routes (Not Modified by Tuition)<br/>/transactions/engagementId and /bookings (Hiền),<br/>/tutors/schedule (UC-11 Nhân)"]
    end

    subgraph Backend["FastAPI Backend & Auth"]
        BE_API["FastAPI Backend API<br/>/api/requests/*, /api/classes/*,<br/>/api/applications/*, /api/tutors/*"]
        SB_AUTH["Supabase Auth (GoTrue)<br/>getSession() Access Token"]
    end

    VISITOR -->|"Navigates via Header"| HDR
    VISITOR --> RT_HOME & RT_TUTORS & RT_CLASS & RT_REQ & RT_APP

    RT_HOME --> COMP_HOME
    COMP_HOME --> LIB_TUITION & LIB_TUTORS & AUTH_CTX & UI_SHARED
    COMP_WIZ --> LEAVE_GUARD
    RT_TUTORS --> COMP_TUTOR
    RT_CLASS --> COMP_BOARD
    RT_REQ --> COMP_WIZ & COMP_MYREQ & COMP_QUEUE
    RT_APP --> COMP_APPS

    COMP_HOME & COMP_BOARD & COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_APPS --> AUTH_GUARD
    COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_BOARD & COMP_APPS --> AUTH_CTX
    COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_BOARD & COMP_APPS --> UI_SHARED
    COMP_TUTOR --> UI_SHARED

    COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_BOARD & COMP_APPS --> LIB_TUITION
    COMP_TUTOR --> LIB_TUTORS
    LIB_TUTORS -.->|"Reuses normalized grade/subject/area"| LIB_TUITION

    COMP_APPS -.->|"Read-only /transactions/engagementId; destination authorizes"| EXT_FE
    COMP_QUEUE & COMP_MYREQ -.->|"Navigation link / status boundary"| EXT_FE
    LIB_TUITION & LIB_TUTORS -->|"getSession() Bearer JWT (lib/supabase.ts)"| SB_AUTH
    AUTH_CTX --> SB_AUTH
    LIB_TUITION & LIB_TUTORS -->|"HTTPS JSON (cache: no-store)"| BE_API
```

### 2.1. Frontend Component Responsibilities & Shared Reuse

| Component | Source File(s) | Owner / Origin | Responsibility & Key Relationships |
| :--- | :--- | :---: | :--- |
| **Shared Navigation Shell** | `components/navigation/Header.tsx`, `navigation.ts` | Shared + Tuition nav wiring | Routes Guest/Learner `Find Tutors` → `/tutors` and `Class Board` → `/classes`, preserves Tutor `Teaching Calendar` → `/tutors/schedule` (`UC-11`), and computes `isNavItemActive` for `aria-current="page"`. |
| **Shared Auth & UI Primitives** | `context/AuthContext.tsx`, `lib/supabase.ts`, `components/auth/{PrivateArea,SignInRequired}.tsx`, `components/ui/{Dialog,AvatarImage}.tsx` | Shared (`main`) | `PrivateArea` enforces sign-in and active role guards across `/requests*` and `/applications`; `SignInRequired` guards protected entry points from `HomeMarketplace` and `PublicClassDetail`; `Dialog` backs close/apply/withdraw/select confirmations; `AvatarImage` renders verified tutor photos. |
| **Tutor App Router & Search UI** | `app/tutors/page.tsx`, `app/tutors/[id]/page.tsx`, `components/tutors/{PublicTutorDirectory,PublicTutorDetail,StatusBadge}.tsx` | Base: Nhân; Extended: Tuition | Removes nested `<main>` (keeping root `layout.tsx` `<main>`). Extends directory with `q`, `subject`, `grade`, `gender`, `school`, `area`, `format` filters, `12`/page on `/tutors` and `10`/page on `/` pagination, URL/scroll restoration, `latestFiltersRef` race protection, neutral gender & non-synthesized review states, and `from=applications&requestId=...` queue return context. |
| **Homepage Marketplace** | `app/page.tsx`, `components/home/HomeMarketplace.tsx` | Võ | Loads up to three public Tutor and class previews independently of auth resolution, with loading, error, retry, and empty states. Links real public IDs to profile and class detail pages, displays four static Trust Bar commitments, and preserves `/tutor/profile` or `/requests/new` redirects on protected entry points without local demo publishing or in-app trial booking. |
| **Wizard Leave Guard** | `lib/tuition/useWizardLeaveGuard.ts`, `lib/tuition/wizardLeaveGuard.ts` | Võ | Protects unsaved in-memory drafts during same-tab navigation and browser history changes: cancelling retains form data and focus, while confirming allows a single exit. When the browser lacks Navigation API support, the form stays editable with a status notice and standard link/`beforeunload` protection. |
| **TuitionRequestWizard** | `app/requests/new/page.tsx`, `components/requests/TuitionRequestWizard.tsx` | Võ | `UC-14` 3-step Learner wizard supporting `fixed` slots matching `session_minutes` and `flexible` availability windows, public/private address separation, 4-week tuition estimates (`price_unit = "session"`), `publication_key` idempotent recovery, and an inline focusable error summary (`errorSummaryRef`). |
| **MyRequestsList** | `app/requests/page.tsx`, `components/requests/MyRequestsList.tsx` | Võ | Lists Learner-owned requests, triggers closure via `Dialog` (`PATCH /api/requests/{id}/close`), and links eligible post-match reopen cases to Hiền's `/bookings`. |
| **CandidateQueueView** | `app/requests/[id]/applications/page.tsx`, `components/requests/CandidateQueueView.tsx` | Võ | `UC-16` owner candidate queue showing selected and `pending` reserve applicants, links applicant profiles via `/tutors/[id]?from=applications&requestId=...`, confirms selection (`POST /api/requests/{id}/select`), displays released contacts returned by the Insurance RPC, and links to `/bookings` (`UC-17a`). |
| **PublicClassBoard & PublicClassDetail** | `app/classes/page.tsx`, `app/classes/[id]/page.tsx`, `components/classes/{PublicClassBoard,PublicClassDetail}.tsx` | Võ | `UC-15` public board (`/classes`) and class detail (`/classes/[id]`) with privacy filtering, viewer eligibility evaluation (`GET /api/classes/{id}/viewer-state`), and verified Tutor apply dialog (`POST /api/classes/{id}/apply`). |
| **MyApplicationsList** | `app/applications/page.tsx`, `components/applications/MyApplicationsList.tsx` | Võ | Displays six statuses (`pending`, `selected`, `trial_scheduled`, `assigned`, `withdrawn`, `closed_unselected`) and supports withdrawal via `DELETE /api/applications/{id}`. Shows the read-only “Xem kết nối lớp học” link to `/transactions/{engagementId}` only for selected, trial, or assigned applications with a server-returned engagement ID and active status; cancelled, unknown, or missing states show no link. Authorization and financial/reporting actions remain governed by the destination module. |
| **Domain Helpers & API Clients** | `lib/tuition/{api,constants,formatters}.ts`, `lib/tutors/{api,types,requestRace}.ts` | Shared + Tuition | `lib/tuition/api.ts` exposes `publishTuitionRequest`, `reconcileRequestByPublicationKey`, `fetchMyTuitionRequests`, `closeTuitionRequest`, `fetchPublicClasses`, `fetchPublicClassDetail`, `fetchClassViewerState`, `applyToClass`, `fetchMyApplications`, `withdrawApplication`, `fetchCandidateQueue`, `selectCandidate`; `constants.ts` supplies shared `normalizeSubjectName` & `normalizeAreaName`; `lib/tutors/` adds `listPublicTutors`, `getPublicTutorDetail`, and `createLatestRequestController`. |

---

## 3. Backend Container — Tuition Component Diagram (C4 Level 3)

```mermaid
%%{init: {"flowchart": {"subGraphTitleMargin": {"top": 10, "bottom": 40}}}}%%
flowchart TB
    subgraph Caller["Frontend / HTTP Client"]
        FE_CLIENT["Next.js Frontend<br/>(HTTPS JSON + Bearer JWT)"]
    end

    subgraph BE["Backend API Container — FastAPI (src/backend)"]
        APP_MAIN["main.py<br/>CORS Middleware (GET/PATCH/POST/DELETE/OPTIONS)<br/>app.state.supabase httpx.AsyncClient"]
        AUTH_DEP["dependencies/auth.py<br/>LearnerAccount, VerifiedTutorAccount, Authenticated<br/>(User-JWT + role/verification check, private no-store)"]
        SB_PROXY["services/supabase_proxy.py<br/>auth_headers() & raise_for_supabase_error()<br/>(Tuition User-JWT proxy, zero service_role)"]
        VAL_MOD["services/tuition_validation.py<br/>validate_and_normalize_create_payload,<br/>compute_four_week_estimate"]
        OTHER_PROXY["Other Module Helpers (Outside Tuition)<br/>services/tutor_credentials.py (Tutor)<br/>services/supabase_client.py + privileged_supabase.py (Insurance)"]

        subgraph Routers["APIRouters (src/backend/routers)"]
            R_REQ["routers/tuition_requests.py<br/>(LearnerAccount)<br/>POST /api/requests, GET /mine,<br/>GET /by-publication/{key}, PATCH /{id}/close,<br/>GET /{id}/applications, POST /{id}/select"]
            R_CLASS["routers/classes.py<br/>(Public + Authenticated + VerifiedTutorAccount)<br/>GET /api/classes, GET /{id},<br/>GET /{id}/viewer-state, POST /{id}/apply"]
            R_APP["routers/applications.py<br/>(Authenticated + require_tutor_mode)<br/>GET /api/applications/mine,<br/>DELETE /api/applications/{id}"]
            R_TUTOR["routers/tutor_profiles.py (Base: Nhân)<br/>Tuition extends GET /api/tutors &<br/>GET /api/tutors/{profile_id} only"]
        end

        subgraph Schemas["Pydantic v2 Validation (src/backend/schemas)"]
            S_TUITION["tuition_common.py, tuition_requests.py,<br/>classes.py, candidate_queue.py, applications.py"]
            S_TUTOR["tutor_profiles.py<br/>(GradeLevel enum + PublicTutorSummary)"]
        end

        subgraph Services["Domain Services (src/backend/services)"]
            SVC_REQ["services/tuition_requests.py"]
            SVC_QUEUE["services/candidate_queue.py"]
            SVC_CLASS["services/classes.py"]
            SVC_APP["services/applications.py"]
            SVC_TUTOR["services/tutor_profiles.py<br/>(list_public_tutors & get_public_tutor_detail)"]
        end
    end

    subgraph DB["Supabase Managed Platform (GoTrue, PostgREST, PostgreSQL)"]
        GO_AUTH["GoTrue /auth/v1/user + profiles"]
        VIEW_TUTORS["Views (Tutor/Auth)<br/>public_tutors, public_tutor_identities"]
        TBL_TUITION["Tuition RLS Tables<br/>tuition_requests, tuition_request_private_details,<br/>availability_slots, class_applications, tuition_request_events"]
        TBL_EXT["External Read Refs<br/>tutor_profiles, class_engagements"]
        RPC_TUITION["Tuition SECURITY DEFINER RPCs<br/>publish_tuition_request(), select_tuition_candidate(),<br/>withdraw_tuition_application(), close_tuition_request()"]
        RPC_EXT["External Read RPC (Insurance)<br/>get_released_engagement_contact()"]
    end

    FE_CLIENT -->|"HTTPS /api/*"| APP_MAIN
    APP_MAIN --> R_REQ & R_CLASS & R_APP & R_TUTOR

    R_REQ -->|"LearnerAccount"| AUTH_DEP
    R_REQ --> S_TUITION & SVC_REQ & SVC_QUEUE

    R_CLASS --> S_TUITION & SVC_CLASS
    R_CLASS -->|"Authenticated / VerifiedTutorAccount"| AUTH_DEP

    R_APP -->|"Authenticated"| AUTH_DEP
    R_APP --> S_TUITION & SVC_APP
    R_TUTOR --> S_TUTOR & SVC_TUTOR

    AUTH_DEP -->|"Verifies Bearer JWT + tutor_profiles"| GO_AUTH
    SVC_REQ & SVC_CLASS & SVC_APP --> VAL_MOD
    SVC_REQ & SVC_QUEUE & SVC_CLASS & SVC_APP -->|"auth_headers & raise_for_supabase_error"| SB_PROXY
    SVC_TUTOR -->|"Anonymous approved-profile projection"| VIEW_TUTORS
    SVC_TUTOR -.->|"Private Tutor operations only"| OTHER_PROXY

    SB_PROXY -->|"GET public views"| VIEW_TUTORS
    SB_PROXY -->|"RLS CRUD"| TBL_TUITION
    SB_PROXY -->|"Read-only status/eligibility"| TBL_EXT
    SB_PROXY -->|"POST /rest/v1/rpc/*"| RPC_TUITION
    SVC_QUEUE -->|"Read released contact via SB_PROXY"| RPC_EXT
```

### 3.1. Backend Component Responsibilities & Relationships

| Component | Source File | Owner / Origin | Responsibility & Key Relationships |
| :--- | :--- | :---: | :--- |
| **FastAPI App & Auth Guards** | `main.py`, `dependencies/auth.py` | Shared (`main`) | Initializes shared `app.state.supabase` (`SUPABASE_URL` + publishable/anon key), enables `DELETE` in CORS, and resolves typed guards from caller Bearer JWT: **`LearnerAccount`** (`require_learner_context`: `active_role == 'learner'`), **`VerifiedTutorAccount`** (`require_verified_tutor_context`: `is_tutor=true`, `active_role='tutor'`, verified `tutor_profiles`), and **`Authenticated`** (`get_auth_context`, setting `Cache-Control: private, no-store`). |
| **Tuition Supabase Proxy & Validation** | `services/supabase_proxy.py`, `services/tuition_validation.py` | Võ | `supabase_proxy.py` provides **`auth_headers()`** (User Bearer JWT, zero `service_role`) and **`raise_for_supabase_error()`** (`SUPABASE_ERROR_MAP` mapping PostgREST/RPC errors cleanly to HTTP `401`/`403`/`404`/`409`/`422`/`503`). `tuition_validation.py` validates `fixed`/`flexible` schedule and unit rules, public/private address separation, and 4-week estimates. Distinct from Tutor's `services/tutor_credentials.py` and Insurance's `services/supabase_client.py` + `services/privileged_supabase.py`. |
| **Tuition Requests Router & Services** | `routers/tuition_requests.py`, `services/tuition_requests.py`, `services/candidate_queue.py`, `schemas/{tuition_requests,candidate_queue,tuition_common}.py` | Võ | Injects **`LearnerAccount`** on all endpoints for `UC-14` (`POST /api/requests`, `GET /mine`, `GET /by-publication/{key}`, `PATCH /{id}/close`) and `UC-16` (`GET /{id}/applications`, `POST /{id}/select`). Calls `supabase_proxy.py` and joins `public_tutors`, `public_tutor_identities`, `class_engagements`, and `get_released_engagement_contact` without leaking private Tutor credentials or un-released contacts. |
| **Classes & Apply Router & Service** | `routers/classes.py`, `services/classes.py`, `schemas/classes.py` | Võ | Handles `UC-15` public board (`GET /api/classes`, `GET /api/classes/{id}`), eligibility precheck (`GET /{id}/viewer-state` using **`Authenticated`**), and application submission (`POST /{id}/apply` using **`VerifiedTutorAccount`**, matching `proposed_rate_unit` to class `price_unit`) via `supabase_proxy.py`. |
| **Applications Router & Service** | `routers/applications.py`, `services/applications.py`, `schemas/applications.py` | Võ | Injects **`Authenticated`** + service-level `require_tutor_mode` (`is_tutor` & `active_role == 'tutor'`) and sets `private, no-store` for `GET /api/applications/mine` (hydrating `class_engagements` read-only) and `DELETE /api/applications/{id}` (`withdraw_tuition_application`) via `supabase_proxy.py`. |
| **Public Tutor Search Extension** | `routers/tutor_profiles.py`, `services/tutor_profiles.py`, `schemas/tutor_profiles.py` | Base: Nhân; Extended: Tuition | Public discovery endpoints require no authentication dependency and query the approved public view through the configured Supabase client. Private Tutor endpoints separately use `Authenticated` and credential helpers. Tuition extends only `GET /api/tutors` (`list_public_tutors`) and `GET /{profile_id}` (`get_public_tutor_detail`) importing `normalize_subject_name`/`normalize_area_name` (`schemas/tuition_common.py`), `school`, 14-enum `GradeLevel`, and `limit=10`; leaves Nhân's onboarding, profile revision, schedule (`UC-11`), and admin routes untouched. |

---

## 4. Database Objects & Cross-Domain Integration Map

| Database Object | Type | Ownership & Migration Baseline | Purpose in Tuition Module |
| :--- | :---: | :--- | :--- |
| `public.public_tutors`, `public.public_tutor_identities` | Security-Barrier Views | Tutor / Auth (`20261116090000`, `20261129100000`, `20261130100000`) | Supplies approved public tutor directory cards, profile details (with `approved_gender` and deprecated/omitted desired rate per `main`), and candidate names/avatars. |
| `public.tuition_requests`, `public.tuition_request_private_details`, `public.availability_slots` | RLS Tables | Tuition (`20261126091000`, `20261128090000`, `20261202150000`) | Stores public class request metadata (`needs_spec_review = false` gate), owner-only `full_address`, and Learner official `fixed`/`flexible` schedule slots. |
| `public.class_applications` | RLS Table | Tuition (`20261126091000`, `20261129110000`, `20261202150000`) | Stores one application per `(request_id, tutor_id)`, enforces partial unique `applications_one_active_candidate`, and links cleanly to Insurance `class_engagements`. |
| `public.tuition_request_events` | Outbox Table | Tuition (`20261126091000`) | Records domain events (`tuition_request_published`, `candidate_selected`, etc.) for `X5` email notifications (`email_notifications` deduplication). |
| `public.tutor_profiles`, `public.class_engagements`, `get_released_engagement_contact()` | External Tables / RPC | Tutor (`Nhân`) & Insurance (`Hiền`) | Read-only checks for Tutor verification eligibility (`classes.py`), engagement status hydration (`applications.py`, `candidate_queue.py`), and post-settlement contact release (`candidate_queue.py`). |
| `publish_tuition_request()`, `select_tuition_candidate()`, `withdraw_tuition_application()`, `close_tuition_request()` | `SECURITY DEFINER` RPCs | Tuition (`20261126091000`, `20261129110000`, `20261202150000`) | Executes atomic request publishing (`publication_key` idempotency), candidate selection + conflict validation (`guard_tuition_application`), withdrawal, and recruitment closure with caller JWT context. |

---

## 5. Current Policy, Data-Layer Enforcement & Verification Limits

1. **Public Tutor policy:** Tutor profiles and `UC-12`/`UC-13` search intentionally omit Tutor pricing and pricing-duration fields. Public gender displays “Chưa cung cấp” when absent and “Không muốn chia sẻ” for `prefer_not_to_say`, and ratings are never fabricated.
2. **Request schedule and billing:** New requests use `price_unit = 'session'`, a single uniform `session_minutes`, and `budget × sessions_per_week × 4` for the 4-week tuition estimate. Fixed slots must share the same duration; flexible windows define weekly availability capacity rather than extra payable lessons. Legacy hourly records remain readable without conversion.
3. **Migration 13 enforcement:** `20261202150000_harden_tuition_schedule_and_unit_rules.sql` enforces uniform fixed-slot durations, session-based defaults and publication fallbacks, and application rate-unit parity. Flexible capacity uses `sum(floor(window_minutes / session_minutes))`, allowing multiple sessions within a wide window.
4. **Downstream integration boundary:** Application navigation to `/transactions/{engagementId}` is conditional and read-only; RLS and the destination module govern eligibility and financial actions. Creating an engagement via `POST /api/transactions/from-application/{application_id}` belongs to the Insurance/Transactions module, and `/bookings` links do not implement schedule reporting or assignment.
5. **Recorded local verification:** [Quickstart](../../../src/specs/003-tuition-requests/quickstart.md) records 82 backend tests, 56 Vitest component tests, 9 frontend unit tests, 3 lifecycle tests, 20 SQL/RLS checks, and a 27-page production build. These recorded local checks cover the Tuition implementation and do not establish the live state of shared Supabase or staging.
6. **Open live verification:** Shared Supabase migration checks, authenticated Tuition and non-rate Tutor discovery acceptance, live SePay webhooks, Gemini API availability, and email delivery remain pending runtime verification.
