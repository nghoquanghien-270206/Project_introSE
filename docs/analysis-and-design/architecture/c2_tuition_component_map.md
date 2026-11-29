# C2 - Component Map: Tuition Request & Tutor Search

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

> **Task ID:** `C2` (Part C - C4 Level 3 Component Input for Tuition Domain)  
> **Date:** 29/11/2026  
> **Scope:** C4 Model Level 3 component mapping for the **Tuition Request & Tutor Search** functional group (`UC-12` through `UC-16`: public tutor discovery, public tutor profiles, 3-step tuition request creation with fixed/flexible schedule validation, class board & tutor application, owner candidate selection & reserve retention, recruitment closure, and application history/withdrawal).  
> **Codebase Baselines Audited:**
> - **Shared Database & Security Baseline:** `origin/main` (`a0b6d2d`, including `X1` migration `20261126091000_create_tuition_foundation.sql` and `X2` hardening migration `20261128090000_harden_x2_rls_policies.sql`).
> - **Tuition Application Baseline:** `codex/tuition-speckit-rebuild` (`M1` integrated review build + `M3` read-only preflight, `specs/005-rebuild-tuition-search`).
> - **Audit Rule (PA4 Accuracy):** Only components, routes, endpoints, and RPCs present in the audited codebase are shown as active. Incomplete `M2` items (`tuition_drafts` server persistence, approved `gender`/`rating` discovery extensions, and active Insurance handoff routes) are explicitly separated in Section 5.

---

## 1. Tuition Domain Boundary & Container Context

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

At C4 Level 2, the Tuition Request & Tutor Search domain spans three containers:

1. **Web Frontend Container (`Next.js 15` App Router):** Serves public discovery routes (`/tutors`, `/tutors/[id]`, `/classes`, `/classes/[id]`) and authenticated Learner/Tutor workspace routes (`/requests`, `/requests/new`, `/requests/create`, `/requests/[id]`, `/applications`, `/applications/[id]`), communicating with FastAPI over `HTTP/HTTPS` JSON (`fetch` with `cache: "no-store"` and optional Supabase `Bearer` JWT).
2. **Backend API Container (`FastAPI`):** Mounts `routers/tutors.py` and `routers/requests.py` inside `main.py`, enforcing `private, no-store` response caching on protected/mutation endpoints, caller JWT verification via `dependencies/auth.py`, role/mode checks, Pydantic v2 validation, and sanitized error mapping via `services/tuition.py`.
3. **Database & Auth Container (`Supabase PostgreSQL / PostgREST / GoTrue`):** Receives caller-scoped PostgREST queries and `SECURITY DEFINER` RPC calls from FastAPI using `SUPABASE_PUBLISHABLE_KEY` (or `SUPABASE_ANON_KEY`) plus the caller's `Authorization: Bearer <jwt>` header so Row-Level Security (`RLS`) always evaluates as the authenticated user.

---

## 2. Frontend Container — Tuition Component Diagram (C4 Level 3)

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

```mermaid
flowchart TB
    subgraph Actors["External Actors"]
        VISITOR["Visitor / Learner / Tutor<br/>(Web Browser)"]
    end

    subgraph FE["Frontend Container — Next.js App Router (src/frontend/src)"]
        subgraph Routes["App Router Pages (src/app)"]
            RT_TUTORS["Tutor Routes<br/>/tutors, /tutors/id<br/>(Next.js Page)"]
            RT_REQ["Request Routes<br/>/requests, /requests/new,<br/>/requests/create, /requests/id<br/>(Next.js Page)"]
            RT_CLASS["Class Board Routes<br/>/classes, /classes/id<br/>(Next.js Page)"]
            RT_APP["Application Routes<br/>/applications, /applications/id<br/>(Next.js Page)"]
        end

        subgraph Views["Tuition UI Components (src/components/requests)"]
            COMP_TUTOR["TutorViews<br/>TutorSearch, TutorDetails<br/>(Client Component)"]
            COMP_FORM["TuitionRequestForm<br/>3-Step Wizard & Review<br/>(Client Component)"]
            COMP_SCHED["ScheduleEditor<br/>Fixed/Flexible Slots & Estimate<br/>(Client Component)"]
            COMP_REQ["RequestViews<br/>ClassBoard, ClassDetail,<br/>MyRequests, RequestDetail,<br/>MyApplications, ApplicantRequest<br/>(Client Component)"]
            COMP_PRES["Presentation Primitives<br/>TuitionPanel, TuitionFeedback<br/>(UI Component)"]
            COMP_LINKS["integrationLinks<br/>applicationHandoffs<br/>(Handoff Guard)"]
        end

        subgraph ClientCore["Shared Transport, State & Validation"]
            COMP_SHARED["shared.tsx<br/>useTuitionApi, useResource,<br/>Guard, State, Pager, StatusBadge<br/>(Hook & Guard Layer)"]
            COMP_LIB["lib/tuition.ts & validations/request.ts<br/>validateDraft, estimate,<br/>tutorSearchParams, safeReturn, api<br/>(Domain Helpers & Fetch Client)"]
        end

        subgraph SharedShell["Cross-Module Auth & UI Shell"]
            AUTH_CTX["AuthContext<br/>(Auth Provider)"]
            SB_CLIENT["lib/supabase.ts<br/>(Supabase Browser Client)"]
            UI_SHARED["SignInRequired, AvatarImage<br/>(Shared Auth/UI Components)"]
        end
    end

    subgraph External["Backend & Auth Containers"]
        BE_API["FastAPI Backend API<br/>/api/tutor-search/*,<br/>/api/tuition-requests/*,<br/>/api/my/*, /api/class-applications/*"]
        SB_AUTH["Supabase Auth (GoTrue)<br/>Session & Access Token"]
    end

    VISITOR -->|"Navigates routes"| RT_TUTORS
    VISITOR -->|"Navigates routes"| RT_REQ
    VISITOR -->|"Navigates routes"| RT_CLASS
    VISITOR -->|"Navigates routes"| RT_APP

    RT_TUTORS --> COMP_TUTOR
    RT_REQ --> COMP_FORM
    RT_REQ --> COMP_REQ
    RT_CLASS --> COMP_REQ
    RT_APP --> COMP_REQ

    COMP_TUTOR --> COMP_SHARED
    COMP_TUTOR --> COMP_LIB
    COMP_TUTOR --> UI_SHARED
    COMP_TUTOR --> AUTH_CTX

    COMP_FORM --> COMP_SCHED
    COMP_FORM --> COMP_PRES
    COMP_FORM --> COMP_SHARED
    COMP_FORM --> COMP_LIB

    COMP_SCHED --> COMP_PRES
    COMP_SCHED --> COMP_LIB

    COMP_REQ --> COMP_PRES
    COMP_REQ --> COMP_LINKS
    COMP_REQ --> COMP_SHARED
    COMP_REQ --> COMP_LIB
    COMP_REQ --> UI_SHARED

    COMP_SHARED --> AUTH_CTX
    COMP_SHARED --> SB_CLIENT
    COMP_SHARED --> COMP_LIB
    COMP_SHARED --> UI_SHARED

    SB_CLIENT -->|"getSession() JWT"| SB_AUTH
    COMP_LIB -->|"HTTPS JSON (Bearer JWT for private calls)"| BE_API
```

### 2.1. Frontend Component Responsibilities & Relationships

| Component | Source File(s) | Responsibility | Key Relationships |
| :--- | :--- | :--- | :--- |
| **Tutor & Request App Router Pages** | `app/tutors/page.tsx`, `app/tutors/[id]/page.tsx`, `app/requests/page.tsx`, `app/requests/new/page.tsx`, `app/requests/create/page.tsx`, `app/requests/[id]/page.tsx`, `app/classes/page.tsx`, `app/classes/[id]/page.tsx`, `app/applications/page.tsx`, `app/applications/[id]/page.tsx` | Thin Next.js App Router entry points (`/requests/create` aliases `/requests/new`; dynamic `[id]` pages unwrap async route `params`). | Delegates rendering to `TutorViews`, `TuitionRequestForm`, or `RequestViews` via `components/requests/index.ts`. |
| **TutorViews** | `components/requests/TutorViews.tsx` | Renders `TutorSearch` (filters, 6 monthly 8h budget bands, filter chips, sort, pagination, `sessionStorage` scroll restoration) and `TutorDetails` (public verified profile, no private contacts/credentials). | Calls `useResource` (`shared.tsx`), `tutorSearchParams` / `safeTutorReturn` (`lib/tuition.ts`), `AuthContext`, and `SignInRequired` / `AvatarImage`. |
| **TuitionRequestForm** | `components/requests/TuitionRequestForm.tsx` | Implements the 3-step Learner creation wizard (`Thông tin lớp học`, `Lịch học mong muốn`, `Kiểm tra & đăng`), tab-scoped draft editing, idempotent `publication_key` handling, and submission recovery. | Embeds `ScheduleEditor`, uses `TuitionPanel` / `TuitionFeedback`, validates via `lib/tuition.ts`, and calls `POST /api/tuition-requests` through `useTuitionApi`. |
| **ScheduleEditor** | `components/requests/ScheduleEditor.tsx` | Edits `fixed` (1–7 exact lesson ranges) and `flexible` (up to 100 availability windows + `sessions_per_week` + `session_minutes`) official learning schedules and previews 4-week tuition estimates. | Uses `validateDraft` and `estimate` (`lib/tuition.ts`) and renders feedback via `TuitionPanel` / `TuitionFeedback`. |
| **RequestViews** | `components/requests/RequestViews.tsx` | Implements `ClassBoard`, `ClassDetail` (public detail + Tutor apply sidebar), `MyRequests`, `RequestDetail` (owner candidate queue, `SelectionContext`, candidate selection, recruitment closure), `MyApplications`, and `ApplicantRequest`. | Uses `Guard`, `State`, `Pager`, `StatusBadge`, `useResource`, `useTuitionApi` (`shared.tsx`), `applicationHandoffs` (`integrationLinks.ts`), and `SignInRequired`. |
| **Presentation Primitives** | `components/requests/presentation.tsx`, `components/requests/tuition.css` | Shared section containers (`TuitionPanel`) and `role="status"` / `role="alert"` banners (`TuitionFeedback`) matching the shared UI contract. | Consumed by `TuitionRequestForm`, `ScheduleEditor`, and `RequestViews`. |
| **integrationLinks** | `components/requests/integrationLinks.ts` | Guards downstream handoffs (`Schedule Report`, `Payment`) on `selected`/`trial_scheduled`/`assigned` applications; currently returns disabled controls with explanatory reasons until owning modules expose authorized routes. | Consumed by `RequestViews` (`MyApplications`). |
| **shared.tsx (Transport & Session Guard Layer)** | `components/requests/shared.tsx` | `useTuitionApi` validates active `AuthContext` profile against `supabase.auth.getSession()` and rejects stale replies across account/role switches (`A -> B` isolation). `useResource` manages `AbortController` and scoped state. `Guard` enforces `learner` / verified `tutor` mode; `State`, `Pager`, `StatusBadge` standardize feedback. | Consumes `AuthContext`, `lib/supabase.ts`, `lib/tuition.ts`, and `SignInRequired`. |
| **lib/tuition.ts & validations/request.ts** | `lib/tuition.ts`, `lib/validations/request.ts` | Domain types (`Tuition`, `Application`, `Tutor`, `Draft`), schedule/contact validation (`validateDraft`, `containsContact`), 4-week `estimate`, safe return-URL sanitization (`safeTutorReturn`, `safeTuitionListReturn`), and HTTP client `api()` (`cache: "no-store"`, safe status messages). | Imported across all Tuition UI components; communicates with FastAPI via `NEXT_PUBLIC_API_BASE_URL`. |

---

## 3. Backend Container — Tuition Component Diagram (C4 Level 3)

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

```mermaid
flowchart TB
    subgraph Caller["Frontend / HTTP Client"]
        FE_CLIENT["Next.js Frontend<br/>(HTTPS JSON + Bearer JWT)"]
    end

    subgraph BE["Backend API Container — FastAPI (src/backend)"]
        APP_MAIN["main.py<br/>FastAPI App, CORS Middleware,<br/>private_response_cache_policy,<br/>httpx.AsyncClient (app.state.supabase)<br/>(API Gateway & Middleware)"]
        AUTH_DEP["dependencies/auth.py<br/>Authenticated (JWT to Supabase Auth + profiles)<br/>(Shared Auth Dependency)"]

        subgraph Routers["Tuition API Routers (src/backend/routers)"]
            R_TUTORS["routers/tutors.py<br/>GET /api/tutor-search<br/>GET /api/tutor-search/tutor_id<br/>GET /api/tutor-search/profiles/profile_id<br/>(Public Discovery Router)"]
            R_REQ["routers/requests.py<br/>/api/tuition-requests*<br/>/api/my/tuition-requests*<br/>/api/my/applications*<br/>/api/class-applications/id/status<br/>(Tuition Workflow Router)"]
        end

        subgraph Schemas["Pydantic v2 Validation (src/backend/schemas)"]
            S_REQ["schemas/requests.py<br/>TuitionRequestCreate, OwnedRequest,<br/>ClassApplicationCreate, SelectionContext,<br/>CloseRequest, contains_contact<br/>(Request & Application Schemas)"]
            S_DRAFT["schemas/drafts.py<br/>DraftSave, DraftPublish, DraftDiscard<br/>(M2 Schema Only — Router Not Mounted)"]
        end

        subgraph Services["Domain & Upstream Client (src/backend/services)"]
            SVC_TUITION["services/tuition.py<br/>provider(), RPC_ERRORS / SAFE_ERRORS,<br/>request_record(), PUBLIC_COLUMNS<br/>(PostgREST/RPC Gateway & Calculator)"]
        end
    end

    subgraph DB["Database Container — Supabase PostgREST & PostgreSQL"]
        VIEW_TUTORS["public_tutors<br/>public_tutor_identities<br/>(Security-Barrier Views)"]
        TBL_TUITION["tuition_requests<br/>tuition_request_private_details<br/>availability_slots<br/>class_applications<br/>tuition_request_events<br/>(RLS-Protected Tables)"]
        RPC_TUITION["SECURITY DEFINER RPCs<br/>publish_tuition_request()<br/>select_tuition_candidate()<br/>withdraw_tuition_application()<br/>close_tuition_request()<br/>(Atomic PostgreSQL Functions)"]
    end

    FE_CLIENT -->|"HTTPS /api/*"| APP_MAIN
    APP_MAIN -->|"Includes router"| R_TUTORS
    APP_MAIN -->|"Includes router"| R_REQ

    R_TUTORS -->|"Validates query/response"| S_REQ
    R_TUTORS -->|"Calls provider()"| SVC_TUITION

    R_REQ -->|"Verifies Bearer JWT & active_role"| AUTH_DEP
    R_REQ -->|"Validates inputs & outputs"| S_REQ
    R_REQ -->|"Calls provider() & request_record()"| SVC_TUITION

    S_DRAFT -.->|"Planned M2 draft router"| R_REQ

    SVC_TUITION -->|"GET /rest/v1/public_tutors<br/>(publishable/anon key)"| VIEW_TUTORS
    SVC_TUITION -->|"GET / POST /rest/v1/*<br/>(caller Bearer JWT + RLS)"| TBL_TUITION
    SVC_TUITION -->|"POST /rest/v1/rpc/*<br/>(caller Bearer JWT)"| RPC_TUITION
```

### 3.1. Backend Component Responsibilities & Relationships

| Component | Source File | Responsibility | Key Relationships |
| :--- | :--- | :--- | :--- |
| **FastAPI App & Middleware** | `src/backend/main.py` | Configures fail-fast `FRONTEND_ORIGIN` CORS, initializes shared `httpx.AsyncClient` (`app.state.supabase`), and enforces `Cache-Control: private, no-store` on `/api/my/*`, `/applications`, `/selection-context`, authenticated `Authorization` requests, and non-read methods. | Mounts `auth_router`, `requests_router`, and `tutors_router`. |
| **Shared Auth Dependency** | `src/backend/dependencies/auth.py` | Resolves `Authenticated` context (`context.user.id`, `active_role`, `is_tutor`, `access_token`) from the caller's Bearer JWT before protected route handlers execute. | Injected into all private endpoints in `routers/requests.py`. |
| **Public Discovery Router** | `src/backend/routers/tutors.py` | Exposes `GET /api/tutor-search`, `GET /api/tutor-search/{tutor_id}` (`account_id`), and `GET /api/tutor-search/profiles/{profile_id}` (`profile_id`) with `Cache-Control: public, max-age=60`. Converts 6 `budget_tier` bands to exact `Decimal` hourly bounds (`monthly / 8`), enforces `limit <= 10`, returns explicit HTTP `422` for unbacked `gender` / `sort=rating`, and uses deterministic `profile_id.asc` tie-breaking. | Uses `Grade` (`schemas/requests.py`) and calls `provider()` (`services/tuition.py`) to query `public_tutors`. |
| **Tuition Workflow Router** | `src/backend/routers/requests.py` | Serves public board/detail (`GET /api/tuition-requests`, `GET /api/tuition-requests/{id}`), Learner lifecycle (`POST /api/tuition-requests`, `GET /api/my/tuition-requests*`, `POST /api/tuition-requests/{id}/close`, `GET /api/tuition-requests/{id}/applications`, `GET /api/tuition-requests/{id}/selection-context`), Tutor workflow (`POST /api/tuition-requests/{id}/apply`, `GET /api/my/applications*`), and status transitions (`PATCH /api/class-applications/{id}/status`). | Enforces `require_mode(context, "learner" \| "tutor")`, validates payloads with `schemas/requests.py`, queries PostgREST / RPCs via `services/tuition.py`, and joins `public_tutor_identities` + `public_tutors` for owner candidate queues. |
| **Request & Application Schemas** | `src/backend/schemas/requests.py` | Strict Pydantic v2 models (`extra="forbid"`, `str_strip_whitespace=True`) for `TuitionRequestCreate` (fixed 1–7 slots vs flexible up to 100 windows + capacity check, in-person address checks, `contains_contact` leak rejection), `ClassApplicationCreate`, `ClassApplicationUpdateStatus`, `SelectionContext`, and `CloseRequest`. | Imported by `routers/requests.py` and `routers/tutors.py` (`Grade`). |
| **Draft Schemas (M2 Pending)** | `src/backend/schemas/drafts.py` | Defines `DraftSave`, `DraftPublish`, and `DraftDiscard` contracts for durable server-side drafts. | Not yet wired to any FastAPI router or Supabase draft table (`M2` pending). |
| **Tuition Service & Error Mapper** | `src/backend/services/tuition.py` | `provider()` forwards `httpx` requests to Supabase PostgREST/RPC with caller JWT (never `service_role`), translating upstream `401`/`403`/`23505`/`P0001`/`23503`/`23514` codes into safe HTTP `401`/`403`/`404`/`409`/`422`/`503` errors via `RPC_ERRORS` & `SAFE_ERRORS`. `request_record()` computes 4-week `monthly_estimate` from `budget`, `price_unit`, `schedule_type`, and `availability_slots`. `PUBLIC_COLUMNS` restricts public projections. | Called by both `routers/tutors.py` and `routers/requests.py`. |

---

## 4. Database Objects & Cross-Domain Integration Map

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

| Database Object | Type | Ownership & Access Path | Purpose in Tuition Module |
| :--- | :---: | :--- | :--- |
| `public.public_tutors`, `public.public_tutor_identities` | Security-Barrier Views | Owned by Tutor / Auth (`X1`), read via `GET /rest/v1/*` | Exposes approved public tutor discovery cards, profile details, and candidate display names/avatars without leaking credentials or private contacts. |
| `public.tuition_requests`, `public.tuition_request_private_details`, `public.availability_slots` | RLS Tables | Owned by Tuition (`X1`), accessed via `routers/requests.py` | Stores public class request metadata (`needs_spec_review = false` gate for public reads), owner-only `full_address`, and Learner-owned official recurring/flexible schedule slots. |
| `public.class_applications` | RLS Table | Owned by Tuition (`X1`), accessed via `routers/requests.py` | Stores one application per `(request_id, tutor_id)`, enforces partial unique `applications_one_active_candidate`, and supplies `UNIQUE(id, request_id)` for Insurance `class_engagements` FK. |
| `public.tuition_request_events` | Outbox Table | Emitted by Tuition RPCs (`X1`) | Records domain events (`tuition_request_published`, `candidate_selected`, etc.) for shared `X5` email notifications (`email_notifications` deduplication). |
| `publish_tuition_request()`, `select_tuition_candidate()`, `withdraw_tuition_application()`, `close_tuition_request()` | `SECURITY DEFINER` RPCs | Called with caller JWT via `POST /rest/v1/rpc/*` | Executes atomic state transitions, idempotent `publication_key` deduplication, one-active-candidate locks, and closure/withdrawal updates. |

---

## 5. Known Gaps & Upcoming PA4 Sync Items

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

To keep this architecture map strictly consistent with the running codebase (`PA4` grading rule):

1. **Server-Side Tuition Drafts (`M2`):** `src/backend/schemas/drafts.py` exists, and a candidate SQL/contract package is documented in `specs/005-rebuild-tuition-search/contracts/draft-schema-review.sql`, but no `tuition_drafts` table or `/api/tuition-drafts` router is active yet. Draft recovery currently remains tab-scoped in `TuitionRequestForm.tsx`.
2. **Gender Filter & Verified Rating/Reviews (`M2`):** `routers/tutors.py` explicitly rejects `gender` and `sort=rating` with HTTP `422` until the Tutor/Reviews owning modules supply approved public projections on `public_tutors`.
3. **Downstream Insurance Handoffs (`M2`):** `integrationLinks.ts` disables `Báo lịch học` and `Thanh toán` entries on selected applications until the Managing & Insurance module exposes authorized target routes.
4. **Direct PostgREST Anon Projection Finding (`M3`):** Read-only readiness checks in `specs/005-rebuild-tuition-search/evidence/m3-direct-anonymous-access.md` identified that anonymous direct PostgREST `GET` on `tuition_requests` can currently read `user_id` and `publication_key` (outside the FastAPI `PUBLIC_COLUMNS` projection); a column-grant hardening fix is tracked before final `M3`/`X2` sign-off.
