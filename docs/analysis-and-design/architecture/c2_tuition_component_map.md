# C2 - Component Map: Tuition Request & Tutor Search

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

> **Task ID:** `C2` (Part C - C4 Level 3 Component Input for Tuition Domain)  
> **Updated:** 02/12/2026 *(refreshed from initial `29/11/2026` draft to match code at commit `7f5afcf`)*  
> **Scope & Domain Ownership (C4 Model Level 3 for Tuition Group):**
> - **Tuition Module (`Anh Võ`):** **`UC-14`** (request creation and management at `/requests` and `/requests/new`, including official `fixed`/`flexible` schedules), **`UC-15`** (the Class Board at `/classes` and `/classes/[id]`, applications, and application management at `/applications`), **`UC-16`** (the candidate queue and selection at `/requests/[id]/applications`), and **non-rate `UC-12`/`UC-13` search/UI extensions** on the inherited `/tutors` implementation.
> - **Inherited Tutor Base (`Nguyễn Trần Trọng Nhân`):** Routes `/tutors` and `/tutors/[id]`, `GET /api/tutors` and `GET /api/tutors/{profile_id}` (`routers/tutor_profiles.py`), onboarding/verification/profile/admin review (`UC-07`–`UC-10`), and **`UC-11` Tutor Teaching Calendar** (`/tutors/schedule`).
> - **Downstream Scheduling & Insurance (`Nguyễn Thúy Hiền`):** **`UC-17a` Schedule Reporting** (`/bookings/*`, `routers/bookings.py`) and **Payments / Insurance / Disputes** (`/transactions/*`, `SePay` reconciliation and `VietQR` QR generation). Tuition does **not** implement or modify the `UC-17a` or payment forms/APIs; it displays status, provides eligible integration handoffs, and reads externally recorded results.
> **Codebase Baselines Audited:**
> - **Shared `main` Baseline:** `origin/main` (`77d486e`, including 12 SQL migrations `20261116090000`–`20261201090000`, Tutor/CV `X4`, and Bookings/Insurance/Payments).
> - **Tuition PR #84 Snapshot:** `feat/pa4-tuition-vo-clean` @ `7f5afcf` (integrates `origin/main` `77d486e` and follows `src/specs/005-tuition-request-search`).
> - **Audit Rule (PA4 Accuracy):** The diagrams below describe only routes, components, APIs, schemas, services, and RPCs present at `7f5afcf`. Pending items (**Tutor per-session pricing and duration `F1`**, **verified reviews `UC-23`**, **live Supabase verification**, and **Vercel staging smoke test `X6`**) are listed separately in Section 5 and are **not** reported as complete.

---

## 1. Tuition Domain Boundary, Shared Dependencies & Hosting Context

At C4 Level 2, the **Tuition Request & Tutor Search** module spans three runtime containers without introducing any separate infrastructure node:

1. **Web Frontend Container (`Next.js 15` App Router — `src/frontend`):** Serves public Tuition routes (`/classes`, `/classes/[id]`), inherited Tutor routes (`/tutors`, `/tutors/[id]`) with PR #84 search/UI extensions, and authenticated workspace routes (`/requests`, `/requests/new`, `/requests/[id]/applications`, `/applications`). Reuses navigation (`Header.tsx`, `navigation.ts`), authentication (`AuthContext`, `PrivateArea`, `lib/supabase.ts`), and shared UI primitives (`Dialog`, `AvatarImage`, `ErrorSummary`, `globals.css` tokens / `shared-button`).
2. **Backend API Container (`FastAPI` — `src/backend`):** `main.py` configures `CORSMiddleware` (`GET, PATCH, POST, DELETE, OPTIONS`), manages `httpx.AsyncClient` (`app.state.supabase`), and mounts the three Tuition routers (`tuition_requests.py`, `classes.py`, `applications.py`) alongside the inherited `tutor_profiles.py` router (owned by Nhân; PR #84 extends `GET /api/tutors` and `list_public_tutors`/`get_public_tutor_detail`). Tuition uses shared guards from `dependencies/auth.py` (**`LearnerAccount`**, **`VerifiedTutorAccount`**, **`Authenticated`**) and its own **`services/supabase_proxy.py`** (`auth_headers`, `raise_for_supabase_error`, no `service_role`). These are distinct from Tutor's `services/tutor_credentials.py` and Bookings/Insurance's `services/supabase_client.py` / `services/privileged_supabase.py`.
3. **Database & Auth Container (`Supabase PostgreSQL / PostgREST / GoTrue`):** Enforces ownership through RLS and four atomic Tuition `SECURITY DEFINER` RPCs (`publish_tuition_request`, `select_tuition_candidate`, `withdraw_tuition_application`, `close_tuition_request`), supplies public Tutor/Auth views (`public_tutors`, `public_tutor_identities`), and exposes downstream state from Hiền's module (`class_engagements`, `get_released_engagement_contact`).

**Deployment & Review Boundary (aligned with `D1` & `docs/Changes.md`):** This C2 architecture document is ready for review against code `7f5afcf`. Staging uses **two separate Vercel projects** (`tutorbridge-web` at `https://tutorbridge-web-chi.vercel.app` and `tutorbridge-api` at `https://tutorbridge-api-lake.vercel.app`) connected to Supabase Cloud (`tutorbridge-pa3-dev`). PR #84 has been verified **locally** through unit/component/build/PGlite/Chromium CDP stub E2E checks. Live SePay/Gemini/email activation is an operational concern outside completion of this architecture document; **`X6`** staging smoke tests and live Supabase verification remain pending.

---

## 2. Frontend Container — Tuition Component Diagram (C4 Level 3)

```mermaid
flowchart TB
    subgraph Actors["External Actors"]
        VISITOR["Visitor / Learner / Tutor<br/>(Web Browser)"]
    end

    subgraph FE["Frontend Container — Next.js App Router (src/frontend/src)"]
        subgraph Shell["Shared Navigation, Auth & UI Primitives (Cross-Module)"]
            HDR["Header.tsx & navigation.ts<br/>(/tutors, /classes, /tutors/schedule, role nav)"]
            AUTH_CTX["context/AuthContext.tsx & lib/supabase.ts<br/>(Session JWT, profile, role mode)"]
            AUTH_GUARD["components/auth/PrivateArea.tsx<br/>(Route & active_role guard)"]
            UI_SHARED["components/ui/*<br/>Dialog, AvatarImage, ErrorSummary,<br/>app/globals.css shared-button"]
        end

        subgraph Routes["App Router Pages (src/app)"]
            RT_TUTORS["/tutors, /tutors/id<br/>(Inherited base from Nhân;<br/>extended search PR #84, no nested main)"]
            RT_CLASS["/classes, /classes/id<br/>(Tuition PR #84)"]
            RT_REQ["/requests, /requests/new,<br/>/requests/id/applications<br/>(Tuition PR #84)"]
            RT_APP["/applications<br/>(Tuition PR #84)"]
        end

        subgraph TutorSearchExt["Extended Public Tutor UI (src/components/tutors)"]
            COMP_TUTOR["PublicTutorDirectory.tsx &<br/>PublicTutorDetail.tsx & StatusBadge.tsx<br/>(Inherited base + PR #84 filters/URL/scroll/return context)"]
        end

        subgraph TuitionViews["Tuition Feature UI (src/components/{requests,classes,applications})"]
            COMP_WIZ["TuitionRequestWizard.tsx<br/>(3-step UC-14 wizard, fixed/flexible<br/>schedule, ErrorSummary focus, idempotent key)"]
            COMP_MYREQ["MyRequestsList.tsx<br/>(Owned requests, close dialog,<br/>/bookings reopen link)"]
            COMP_QUEUE["CandidateQueueView.tsx<br/>(UC-16 queue, reserves, select dialog,<br/>from=applications back to /tutors/id, /bookings link)"]
            COMP_BOARD["PublicClassBoard.tsx &<br/>PublicClassDetail.tsx<br/>(UC-15 class search/filter & Tutor apply)"]
            COMP_APPS["MyApplicationsList.tsx<br/>(Tutor applications, withdraw dialog,<br/>disabled UC-17a/Payment handoffs)"]
        end

        subgraph Clients["Domain Helpers & API Clients (src/lib/{tuition,tutors})"]
            LIB_TUITION["lib/tuition/{api,constants,formatters}.ts<br/>(TuitionApiError, normalizeSubject/Area,<br/>4-week estimate, leak checks, fetch client)"]
            LIB_TUTORS["lib/tutors/{api,types,requestRace}.ts<br/>(listPublicTutors, getPublicTutorDetail,<br/>AbortController race guard)"]
        end

        EXT_FE["Downstream External Routes (Not Modified by Tuition)<br/>/bookings (UC-17a Hiền), /tutors/schedule (UC-11 Nhân)"]
    end

    subgraph Backend["FastAPI Backend & Auth"]
        BE_API["FastAPI Backend API<br/>/api/requests/*, /api/classes/*,<br/>/api/applications/*, /api/tutors/*"]
        SB_AUTH["Supabase Auth (GoTrue)<br/>getSession() Access Token"]
    end

    VISITOR -->|"Navigates via Header"| HDR
    VISITOR --> RT_TUTORS & RT_CLASS & RT_REQ & RT_APP

    RT_TUTORS --> COMP_TUTOR
    RT_CLASS --> COMP_BOARD
    RT_REQ --> COMP_WIZ & COMP_MYREQ & COMP_QUEUE
    RT_APP --> COMP_APPS

    COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_APPS --> AUTH_GUARD
    COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_BOARD & COMP_APPS --> AUTH_CTX
    COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_BOARD & COMP_APPS --> UI_SHARED
    COMP_TUTOR --> UI_SHARED

    COMP_WIZ & COMP_MYREQ & COMP_QUEUE & COMP_BOARD & COMP_APPS --> LIB_TUITION
    COMP_TUTOR --> LIB_TUTORS
    LIB_TUTORS -.->|"Reuses normalized grade/subject/area"| LIB_TUITION

    COMP_QUEUE & COMP_MYREQ -.->|"Navigation link / status boundary"| EXT_FE
    LIB_TUITION & LIB_TUTORS -->|"getSession() Bearer JWT (lib/supabase.ts)"| SB_AUTH
    AUTH_CTX --> SB_AUTH
    LIB_TUITION & LIB_TUTORS -->|"HTTPS JSON (cache: no-store)"| BE_API
```

### 2.1. Frontend Component Responsibilities & Shared Reuse

| Component | Source File(s) | Owner / Origin | Responsibility & Key Relationships |
| :--- | :--- | :---: | :--- |
| **Shared Navigation Shell** | `components/navigation/Header.tsx`, `navigation.ts` | Shared + PR #84 nav wiring | Routes Guest/Learner `Find Tutors` → `/tutors` and `Class Board` → `/classes`, preserves Tutor `Teaching Calendar` → `/tutors/schedule` (`UC-11`), and computes `isNavItemActive` for `aria-current="page"`. |
| **Shared Auth & UI Primitives** | `context/AuthContext.tsx`, `lib/supabase.ts`, `components/auth/PrivateArea.tsx`, `components/ui/{Dialog,AvatarImage,ErrorSummary}.tsx` | Shared (`main`) | `PrivateArea` enforces sign-in & active role guard across `/requests*` and `/applications`; `Dialog` backs close/apply/withdraw/select confirmations; `AvatarImage` renders verified tutor photos; `ErrorSummary` links jump & focus invalid fields in `TuitionRequestWizard`. |
| **Tutor App Router & Search UI** | `app/tutors/page.tsx`, `app/tutors/[id]/page.tsx`, `components/tutors/{PublicTutorDirectory,PublicTutorDetail,StatusBadge}.tsx` | Base: Nhân; Extended: PR #84 | Removes nested `<main>` (keeping root `layout.tsx` `<main>`). Extends directory with `q`, `subject`, `grade`, `gender`, `school`, `area`, `format` filters, `10`/page pagination, URL/scroll restoration, `latestFiltersRef` race protection, neutral gender & non-synthesized review states, and `from=applications&requestId=...` queue return context. |
| **TuitionRequestWizard** | `app/requests/new/page.tsx`, `components/requests/TuitionRequestWizard.tsx` | Võ (PR #84) | `UC-14` 3-step Learner wizard (`fixed` exact slots matching `session_minutes` vs `flexible` availability windows, client+server leak check, `session_minutes` & `price_unit = "session"` 4-week estimate, `publication_key` idempotent recovery, direct ErrorSummary field focus). |
| **MyRequestsList** | `app/requests/page.tsx`, `components/requests/MyRequestsList.tsx` | Võ (PR #84) | Lists Learner-owned requests, triggers closure via `Dialog` (`PATCH /api/requests/{id}/close`), and links eligible post-match reopen cases to Hiền's `/bookings`. |
| **CandidateQueueView** | `app/requests/[id]/applications/page.tsx`, `components/requests/CandidateQueueView.tsx` | Võ (PR #84) | `UC-16` owner candidate queue showing selected vs `pending` reserve applicants, links applicant profile `/tutors/[id]?from=applications&requestId=...`, confirms selection (`POST /api/requests/{id}/select`), shows released contact when returned from Insurance RPC, and links to `/bookings` (`UC-17a`). |
| **PublicClassBoard & PublicClassDetail** | `app/classes/page.tsx`, `app/classes/[id]/page.tsx`, `components/classes/{PublicClassBoard,PublicClassDetail}.tsx` | Võ (PR #84) | `UC-15` public board (`/classes`) and class detail (`/classes/[id]`) with privacy filtering, viewer eligibility evaluation (`GET /api/classes/{id}/viewer-state`), and verified Tutor apply dialog (`POST /api/classes/{id}/apply`). |
| **MyApplicationsList** | `app/applications/page.tsx`, `components/applications/MyApplicationsList.tsx` | Võ (PR #84) | `UC-15` Tutor application management: status list (`pending`, `selected`, `rejected`, `withdrawn`, etc.), withdraw `Dialog` (`DELETE /api/applications/{id}`), external `engagement_id`/status visibility, and **disabled handoff controls** (`Schedule Reporting`, `Payment`) clarifying ownership under Hiền's Insurance/Schedule Reporting module. |
| **Domain Helpers & API Clients** | `lib/tuition/{api,constants,formatters}.ts`, `lib/tutors/{api,types,requestRace}.ts` | Shared + PR #84 | `lib/tuition/api.ts` exposes `publishTuitionRequest`, `reconcileRequestByPublicationKey`, `fetchMyTuitionRequests`, `closeTuitionRequest`, `fetchPublicClasses`, `fetchPublicClassDetail`, `fetchClassViewerState`, `applyToClass`, `fetchMyApplications`, `withdrawApplication`, `fetchCandidateQueue`, `selectCandidate`; `constants.ts` supplies shared `normalizeSubjectName` & `normalizeAreaName`; `lib/tutors/` adds `listPublicTutors`, `getPublicTutorDetail`, and `createLatestRequestController`. |

---

## 3. Backend Container — Tuition Component Diagram (C4 Level 3)

```mermaid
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
            R_TUTOR["routers/tutor_profiles.py (Base: Nhân)<br/>PR #84 extends GET /api/tutors &<br/>GET /api/tutors/{profile_id} only"]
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
    SVC_TUTOR -.->|"Uses Tutor helper & tuition_common normalizers"| OTHER_PROXY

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
| **Tuition Supabase Proxy & Validation** | `services/supabase_proxy.py`, `services/tuition_validation.py` | Võ (PR #84) | `supabase_proxy.py` provides **`auth_headers()`** (User Bearer JWT, zero `service_role`) and **`raise_for_supabase_error()`** (`SUPABASE_ERROR_MAP` mapping PostgREST/RPC errors cleanly to HTTP `401`/`403`/`404`/`409`/`422`/`503`). `tuition_validation.py` validates `fixed`/`flexible` duration parity, leak checks, and 4-week estimates. Distinct from Tutor's `services/tutor_credentials.py` and Insurance's `services/supabase_client.py` + `services/privileged_supabase.py`. |
| **Tuition Requests Router & Services** | `routers/tuition_requests.py`, `services/tuition_requests.py`, `services/candidate_queue.py`, `schemas/{tuition_requests,candidate_queue,tuition_common}.py` | Võ (PR #84) | Injects **`LearnerAccount`** on all endpoints for `UC-14` (`POST /api/requests`, `GET /mine`, `GET /by-publication/{key}`, `PATCH /{id}/close`) and `UC-16` (`GET /{id}/applications`, `POST /{id}/select`). Calls `supabase_proxy.py` and joins `public_tutors`, `public_tutor_identities`, `class_engagements`, and `get_released_engagement_contact` without leaking private Tutor credentials or un-released contacts. |
| **Classes & Apply Router & Service** | `routers/classes.py`, `services/classes.py`, `schemas/classes.py` | Võ (PR #84) | Handles `UC-15` public board (`GET /api/classes`, `GET /api/classes/{id}`), eligibility precheck (`GET /{id}/viewer-state` using **`Authenticated`**), and application submission (`POST /{id}/apply` using **`VerifiedTutorAccount`**, matching `proposed_rate_unit` to class `price_unit`) via `supabase_proxy.py`. |
| **Applications Router & Service** | `routers/applications.py`, `services/applications.py`, `schemas/applications.py` | Võ (PR #84) | Injects **`Authenticated`** + service-level `require_tutor_mode` (`is_tutor` & `active_role == 'tutor'`) and sets `private, no-store` for `GET /api/applications/mine` (hydrating `class_engagements` read-only) and `DELETE /api/applications/{id}` (`withdraw_tuition_application`) via `supabase_proxy.py`. |
| **Public Tutor Search Extension** | `routers/tutor_profiles.py`, `services/tutor_profiles.py`, `schemas/tutor_profiles.py` | Base: Nhân; Extended: PR #84 | Uses Tutor's `Authenticated` + `services/tutor_credentials.py` (`auth_headers(context)`). PR #84 extends only `GET /api/tutors` (`list_public_tutors`) and `GET /{profile_id}` (`get_public_tutor_detail`) importing `normalize_subject_name`/`normalize_area_name` (`schemas/tuition_common.py`), `school`, 14-enum `GradeLevel`, and `limit=10`; leaves Nhân's onboarding, profile revision, schedule (`UC-11`), and admin routes untouched. |

---

## 4. Database Objects & Cross-Domain Integration Map

| Database Object | Type | Ownership & Migration Baseline | Purpose in Tuition Module (`7f5afcf`) |
| :--- | :---: | :--- | :--- |
| `public.public_tutors`, `public.public_tutor_identities` | Security-Barrier Views | Tutor / Auth (`20261116090000`, `20261129100000`, `20261130100000`) | Supplies approved public tutor directory cards, profile details (with `approved_gender` and deprecated/omitted desired rate per `main`), and candidate names/avatars. |
| `public.tuition_requests`, `public.tuition_request_private_details`, `public.availability_slots` | RLS Tables | Tuition (`20261126091000`, `20261128090000`) | Stores public class request metadata (`needs_spec_review = false` gate), owner-only `full_address`, and Learner official `fixed`/`flexible` schedule slots. |
| `public.class_applications` | RLS Table | Tuition (`20261126091000`, `20261129110000`) | Stores one application per `(request_id, tutor_id)`, enforces partial unique `applications_one_active_candidate`, and links cleanly to Insurance `class_engagements`. |
| `public.tuition_request_events` | Outbox Table | Tuition (`20261126091000`) | Records domain events (`tuition_request_published`, `candidate_selected`, etc.) for `X5` email notifications (`email_notifications` deduplication). |
| `public.tutor_profiles`, `public.class_engagements`, `get_released_engagement_contact()` | External Tables / RPC | Tutor (`Nhân`) & Insurance (`Hiền`) | Read-only checks for Tutor verification eligibility (`classes.py`), engagement status hydration (`applications.py`, `candidate_queue.py`), and post-settlement contact release (`candidate_queue.py`). |
| `publish_tuition_request()`, `select_tuition_candidate()`, `withdraw_tuition_application()`, `close_tuition_request()` | `SECURITY DEFINER` RPCs | Tuition (`20261126091000`, `20261129110000`) | Executes atomic request publishing (`publication_key` idempotency), candidate selection + conflict validation (`guard_tuition_application`), withdrawal, and recruitment closure with caller JWT context. |

---

## 5. Known Gaps, Verification Scope & Open PA4 Items

This C2 document reflects the Tuition implementation at `7f5afcf`. Open technical and runtime verification items are recorded separately to avoid claiming they are complete:

1. **Tutor Per-Session Pricing & Duration (`T046` — `[BLOCKED — F1]`):** Public tutor search/profile fields `session_rate_vnd`, `session_minutes`, and `rate_unit` **do not yet have an agreed Tutor/DB contract or data source** at this snapshot (`20261130100000` removed public `hourly_rate_vnd` from the view). Keep unavailable values null; **do not** convert legacy rates or fabricate reviews (`UC-23`).
2. **Verified DB/SQL Gaps in `T009` (`specs/005-tuition-request-search`):** PGlite checks (`T008`) recorded the following SQL limitations after all 12 migrations. Tests identify these limitations but **do not** repair the database; migration changes require coordination with the DB owner:
   - **Gap 1 — Uniform Fixed Duration & Direct Table Grants:** The `fixed` branch of `validate_tuition_schedule(p_request)` checks `n = r.sessions_per_week` but does not require equal `(end_time - start_time)` across slots or non-null `session_minutes`. The `authenticated` role retains direct `GRANT INSERT/UPDATE` on `tuition_requests` and `availability_slots` (granted in `20261126091000`, not revoked in `20261128090000`), allowing direct PostgREST writes to bypass FastAPI validation.
   - **Gap 2 — Default `'hour'` & Unchecked `proposed_rate_unit`:** The `price_unit` and `proposed_rate_unit` columns and the `publish_tuition_request` fallback use `default 'hour'` / `coalesce(..., 'hour')`. The `guard_tuition_application` trigger does not check that `proposed_rate_unit` matches the target `tuition_requests.price_unit`; the new-request API supplies `'session'` explicitly and checks application-unit consistency.
   - **Gap 3 — Flexible Window Counting:** The `flexible` branch uses `sum(floor(slot_minutes / r.session_minutes)) >= r.sessions_per_week`, so a wide window can accommodate multiple sessions. FastAPI and the UI preserve compatibility and calculate the estimate from `sessions_per_week`.
3. **Downstream Integration Status (`UC-17a`, `SePay`/`VietQR`):** `MyApplicationsList.tsx` retains disabled Schedule Reporting (`UC-17a`) and Payment handoff controls. The actual workflows belong to Hiền's `/bookings/*` and `/transactions/*` modules. Staging uses `PAYMENT_PROVIDER_MODE=sandbox`; the live SePay webhook is not activated. This runtime status does not block architecture-document review.
4. **Verification Scope at `7f5afcf`:** **Local** checks passed (`unittest`: 52 mocked-Supabase tests; PGlite: 12 migrations and 13/13 Tuition RLS + X2 checks; frontend unit/Vitest/build; Chromium CDP stub E2E M1–M4; and the `768px`/`1024px`/`200%` zoom audit). **Live Supabase verification** (`T049`–`T050`) and **Vercel staging smoke test `X6`** remain incomplete.
