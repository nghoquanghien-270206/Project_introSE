# Software Architecture: Technology Stack & System Context (PA4 Section B)

---

## 1. Frontend Technology Stack (`B1`)

> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

**Source baseline:** `a0b6d2ddebb23ff9d809b77bd8a93dc926983085` (`main` baseline). All implementation claims below are limited to this committed snapshot.
**Scope:** Frameworks, libraries, application structure, API communication, and frontend deployment evidence. This is an inventory of inspected source/configuration, not a certification that all features or integrations have passed acceptance tests.

### 1.1. Evidence and Readiness

B1 can be prepared now: the repository already contains the frontend dependency manifest, lockfile, framework configuration, routes, authentication integration, shared UI, and API clients. Completing every PA4 feature is not a prerequisite for recording these facts.

The inventory distinguishes the following evidence levels:

| Evidence level | Meaning in this document |
| --- | --- |
| Baseline implementation | Present in the committed baseline identified above. |
| Staging deployment | Vercel now serves the frontend and FastAPI backend from separate projects. Public endpoint reachability has been checked; full D2/X8 workflow verification remains pending. This updates the deployment status after the dated source baseline above. |

The version table below records dependency ranges from [package.json](../../../src/frontend/package.json) and exact resolutions from [package-lock.json](../../../src/frontend/package-lock.json). A lockfile version is not a claim about the version installed on every developer's machine.

Unmerged feature branches and uncommitted working-tree files are excluded. Update this inventory after the corresponding implementation is merged and identify the new source commit.

### 1.2. Frameworks and Main Libraries

| Technology / package | Manifest range | Locked version | Verified purpose and code evidence |
| --- | --- | --- | --- |
| Next.js (`next`) | `^15.0.3` | `15.5.29` | Application framework, App Router, pages/layouts, navigation, middleware, and the server OAuth callback. See [next.config.mjs](../../../src/frontend/next.config.mjs), [root layout](../../../src/frontend/src/app/layout.tsx), and [middleware](../../../src/frontend/src/middleware.ts). |
| React / React DOM | `^19.0.0` / `^19.0.0` | `19.3.1` / `19.3.1` | Components, hooks, context, interactive client pages, and portals. See [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx) and [home page](../../../src/frontend/src/app/page.tsx). |
| TypeScript | `^5.6.3` | `5.9.3` | Typed `.ts`/`.tsx` source; strict checking and the `@/*` source alias. See [tsconfig.json](../../../src/frontend/tsconfig.json). It is a development dependency. |
| Tailwind CSS | `^3.4.15` | `3.4.19` | Utility styling mapped to shared CSS colors/font; scans app and component source. See [tailwind.config.ts](../../../src/frontend/tailwind.config.ts). |
| PostCSS / Autoprefixer | `^8.4.49` / `^10.4.20` | `8.5.33` / `10.6.2` | CSS build processing, configured in [postcss.config.mjs](../../../src/frontend/postcss.config.mjs). |
| Supabase JS (`@supabase/supabase-js`) | `^2.46.1` | `2.119.0` | Browser Auth/session and Storage operations. See [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx). |
| Supabase SSR (`@supabase/ssr`) | `^0.5.2` | `0.5.2` | Browser/server clients and cookie session integration. See [supabase.ts](../../../src/frontend/src/lib/supabase.ts), [supabaseServer.ts](../../../src/frontend/src/lib/supabaseServer.ts), and [auth callback](../../../src/frontend/src/app/auth/callback/route.ts). |
| React Hook Form | `^7.53.2` | `7.92.0` | Authentication and account-settings form state/submission. See [account settings](../../../src/frontend/src/app/account/settings/page.tsx). This does not imply every feature form uses it. |
| Zod | `^3.23.8` | `3.25.76` | Client input schemas in [validations/auth.ts](../../../src/frontend/src/lib/validations/auth.ts). Backend validation remains necessary. |
| Hook Form resolvers | `^3.9.1` | `3.10.0` | Connects Zod schemas to React Hook Form via `zodResolver`; see [account settings](../../../src/frontend/src/app/account/settings/page.tsx). |
| Lucide React | `^0.460.0` | `0.460.0` | Application icons in navigation and feature components. See [Header.tsx](../../../src/frontend/src/components/navigation/Header.tsx). The TutorBridge logo is separate brand artwork. |
| `clsx` / `tailwind-merge` | `^2.1.1` / `^2.5.4` | `2.1.1` / `2.6.1` | Conditional class composition through `cn()` in [utils.ts](../../../src/frontend/src/lib/utils.ts). |

`@types/node`, `@types/react`, and `@types/react-dom` are development type packages; their ranges and resolutions are recorded in the same manifest/lockfile.

#### 1.2.1. Shared UI Implementation and Motion

The implemented shared UI consists of local React components such as [Dialog](../../../src/frontend/src/components/ui/Dialog.tsx), [Alert](../../../src/frontend/src/components/ui/Alert.tsx), and [GoogleButton](../../../src/frontend/src/components/ui/GoogleButton.tsx).

Although the root README, source README, and constitution mention **shadcn/ui**, the inspected frontend has no `components.json`, Radix dependency, or other verified evidence of a generated shadcn component setup. Local components and Tailwind utilities are the implemented UI mechanism; shadcn/ui is therefore not counted as a verified installed component system in this inventory.

The [shared UI/UX standards](../shared-ui-ux-guidelines.md) and [shared prototype](../prototype-shared-ui-ux.html) define presentation and interaction requirements. [globals.css](../../../src/frontend/src/app/globals.css) implements the common color/spacing/radius tokens and `@font-face` declarations. Bridge Sans Regular/Bold are bundled under [public/fonts](../../../src/frontend/public/fonts), together with the DejaVu license, rather than loaded from an external font CDN.

The baseline CSS includes a `prefers-reduced-motion` override. This is not evidence of an installed animation framework or of completed motion/accessibility testing.

### 1.3. Application Structure and Responsibilities

```text
src/frontend/
├── package.json / package-lock.json    Dependencies and npm scripts
├── next.config.mjs                    Next.js configuration
├── tsconfig.json                      Type checking and @/* alias
├── tailwind.config.ts                 Tailwind source scan and token aliases
├── postcss.config.mjs                 CSS processing
├── public/fonts/                      Local Bridge Sans assets and license
├── scripts/                           Node tests and browser QA scripts
└── src/
    ├── app/                           App Router pages, layout and callback handler
    ├── components/
    │   ├── navigation/                Shared Header and role navigation
    │   ├── auth/                      Auth shell and access interactions
    │   ├── ui/                        Shared presentation controls
    │   └── bookings/, requests/, tutors/  Placeholder directories (.gitkeep)
    ├── context/AuthContext.tsx        Session, profile and active role
    ├── lib/                           API clients, validation and helpers
    └── middleware.ts                  Request/session checks and redirects
```

The root layout owns the document, Auth provider, shared Header, outer `<main>` and Footer. Feature routes supply inner content. [navigation.ts](../../../src/frontend/src/components/navigation/navigation.ts) owns the role-specific link labels and destinations. Client interactivity uses React hooks and `AuthContext`; the inspected dependency list does not include a separate global state-management package.

| Route group / example | Responsibility and observed status |
| --- | --- |
| `/` | Baseline landing/discovery interface. The current home page includes `INITIAL_TUTORS` and `INITIAL_CLASSES` fixtures; displaying those cards is not evidence of live marketplace data. |
| `/sign-in`, `/register`, `/verify`, `/forgot-password`, `/reset-password` | Baseline authentication pages grouped under `app/(auth)/`. The group name is not part of the public URL. |
| `/auth/callback` | Baseline Next.js server route for PKCE code exchange and safe redirect. It is not a FastAPI endpoint. |
| `/account/settings` | Baseline account settings, validation and avatar controls. |
| `/admin` | Baseline Admin entry; requires authorized access. |

Some navigation destinations refer to peer modules absent from this checkout, including `/requests`, `/applications`, `/messages`, and `/tutor/profile`; `app/requests` and `app/tutors` currently include placeholders. Their presence in navigation is not proof of implemented routes. Tutor onboarding/profile/schedule work on a separate branch must be inventoried again after integration; it is not silently included in this snapshot.

### 1.4. API Communication and Session Boundaries

#### 1.4.1. Browser to FastAPI

The browser calls FastAPI directly through native `fetch`, using `NEXT_PUBLIC_API_BASE_URL` with a development fallback of `http://localhost:8000`. There is no configured Next.js API rewrite/proxy in [next.config.mjs](../../../src/frontend/next.config.mjs).

- **Account reads:** [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx) requests `GET /api/auth/me` with a Supabase Bearer access token.
- **Account mutations:** [accountMutation.ts](../../../src/frontend/src/lib/accountMutation.ts) implements profile/role mutation and uncertain-outcome/session checks, called from AuthContext.

FastAPI is responsible for business validation, ownership/role enforcement, financial calculation and persisted state changes. Hiding a button or redirecting in Next.js does not authorize a backend operation. Browser-to-API origin permissions are configured through the backend's `FRONTEND_ORIGIN`; see [main.py](../../../src/backend/main.py).

#### 1.4.2. Supabase Connections Actually Present

There are direct Supabase connections in the inspected frontend, and they must be represented in B4/C1 rather than replaced with an idealized “all traffic goes through FastAPI” diagram:

1. **Auth:** The browser uses Supabase for sign-up, OTP verification, sign-in, Google OAuth, password recovery, session refresh and sign-out.
2. **Server session handling:** Middleware and the callback use Supabase SSR. Middleware also reads `profiles.is_admin` for the Admin route guard.
3. **Profile fallback:** AuthContext contains a read-only `profiles` query when the normal API account lookup cannot provide the profile.
4. **Storage:** Avatar upload/URL lookup/cleanup are performed through the browser Supabase client.

These direct profile/Storage paths should be checked against the team's intended frontend/data-tier separation during architecture review. B1 records the implementation and does not amend that architectural policy.

```mermaid
flowchart LR
    Browser["Browser: React UI"] -->|"Bearer JWT / JSON"| API["FastAPI REST API"]
    Browser -->|"Auth SDK"| Auth["Supabase Auth"]
    Browser -->|"Avatar uploads"| Storage["Supabase Storage"]
    Browser -.->|"Account profile read fallback"| Data["Supabase PostgREST"]
    Browser -->|"Page requests / OAuth return"| Next["Next.js server"]
    Next -->|"SSR session / PKCE exchange"| Auth
    Next -->|"Admin profile guard"| Data
```

This is a frontend connection map, not a complete backend/database architecture diagram.

#### 1.4.3. Configuration and Demo Boundary

| Public frontend setting | Purpose | Evidence |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | FastAPI origin; local example uses port 8000. | [.env.example](../../../src/frontend/.env.example), API clients |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project origin. | Browser/server clients and middleware |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon/publishable credential used with user sessions. | Browser/server clients and middleware |

Actual development values belong in `.env.local` and deployment values in the hosting environment. No environment secret values are included here; privileged service keys belong outside the frontend.

When the Supabase URL/key are absent, AuthContext and middleware contain an explicit simulated-user path using browser storage/cookies. That path supports local UI demonstration; it does not prove real authentication, API authorization or persistence. Configured Supabase sessions use the Auth/SSR paths above. Financial completion is determined by backend records, not an animation or a demo profile.

### 1.5. Run, Build and Verification Tooling

The following npm scripts are present in the manifest:

| Command from `src/frontend` | Configured behavior |
| --- | --- |
| `npm run dev` | `next dev --turbo`, using Turbopack in development. |
| `npm run build` | `next build`, creating the production build. |
| `npm start` | `next start`, serving a previously created build. |
| `npm run lint` | `next lint`; recorded as a configured script, not a successful lint result from this inventory. |

With the environment configured, a reproducible setup uses `npm ci` from `src/frontend`, followed by the appropriate script. `npx tsc --noEmit --incremental false` provides a separate type check using the project's TypeScript configuration.

| Verification artifact | What the source establishes / limit |
| --- | --- |
| [test-account-mutation.test.mjs](../../../src/frontend/scripts/test-account-mutation.test.mjs) | Native Node test-runner checks for account mutation behavior. |
| [test-e2e-auth.mjs](../../../src/frontend/scripts/test-e2e-auth.mjs) | An Auth validation script; its filename is not proof of a real browser/Supabase end-to-end run. |

For this B1 task, package/configuration/imports, route files and documentation links were inspected. Application builds, browser tests and external deployment were not rerun; their execution/results belong to the relevant implementation/test evidence.

### 1.6. Frontend Deployment Inventory

The baseline contains local Next.js run configuration at `http://localhost:3000`; see the npm scripts above and the backend [.env.example](../../../src/backend/.env.example). The current staging frontend is deployed at `https://tutorbridge-web-chi.vercel.app` (Vercel project `tutorbridge-web`, root `src/frontend`); the FastAPI staging backend is at `https://tutorbridge-api-lake.vercel.app` (Vercel project `tutorbridge-api`, root `src/backend`). Both public endpoints responded during the 02/12/2026 documentation check. This reachability check does not establish that authentication, payment, or all user flows pass D2/X8 acceptance.

The earlier Cloudflare Pages/Railway hosting proposal has been superseded by the two Vercel staging projects. [B3](b3_cloud_and_third_party_services.md) still describes the older source snapshot and needs a separate update. For payments, the frontend displays a SePay incoming transfer QR code and reads payment state through FastAPI; SePay provides incoming-transfer notifications and reconciliation. A displayed QR never proves receipt, and live SePay webhook operation has not been verified by this inventory.

### 1.7. Review and Final Synchronization

This inventory records the dated source snapshot plus the later Vercel staging deployment update. Requested reviewers are Võ and Nhân; their approval has not been asserted. Public endpoint reachability is separate from D2/X8 workflow verification.

Before final PA4 submission:

- Update the source baseline and dependency inventory only after additional implementation has merged; verify versions against that commit.
- Recheck Tutor/Tuition/AI routes after branch integration and remove obsolete route/dependency notes.
- Resolve or document the shadcn/ui wording and direct Supabase data/Storage paths with the shared architecture owners.
- Reconcile Vercel staging evidence and deployed commits with B3/D1/D2/X8 after the deployment checks.
- Retain review metadata and distinguish source inspection, mocked browser QA and live integration results.

---

## 2. Backend, Database, Authentication and Storage Inventory (`B2`)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

**Scope & Exclusions:** Actual FastAPI backend runtime and components, PostgreSQL/Supabase schema and 14-migration chain, authentication and authorization (Frontend SSR/Client, Backend RBAC, Database X2 RLS), Supabase Storage buckets and access paths, and code-wired inter-component connections. The AI Tutor Search Assistant module (UC-24) is not yet integrated into this inventory scope.

### 2.1. Evidence Levels and Scope

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

This inventory records backend, database, authentication, authorization, and storage components implemented in the repository.

| Evidence level | Meaning in this inventory |
| :--- | :--- |
| **Active in Code** | Implemented and wired in source under `src/backend/`, `src/frontend/`, and `src/supabase/`. |
| **Provisioned in Local Migrations** | Defined in SQL migrations (`src/supabase/migrations/`) and exercised by local PGlite verification suites (`src/supabase/tests/`). |
| **Configurable External Integration (Default Sandbox / Disabled)** | Implemented behind provider flags in backend services (`PAYMENT_PROVIDER_MODE=sandbox`, `EMAIL_PROVIDER=disabled`), requiring live credentials in deployment environments. |
| **Not Verified on Remote / Staging** | Live cloud state (whether migrations #9–#14 are applied on shared remote Supabase or live staging URLs are running) is not established by inspecting the repository alone. |

> **Scope Exclusion Note:** AI Tutor Search Assistant (UC-24) components are not yet integrated into this inventory.

---

### 2.2. Backend Runtime & Component Inventory (`src/backend/`)

#### 2.2.1. Runtime Dependencies

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

The backend is a Python **FastAPI** application. Dependencies declared in [requirements.txt](../../../src/backend/requirements.txt) are listed below:

| Package / Constraint | Purpose in `src/backend/` |
| :--- | :--- |
| `fastapi>=0.115,<1` | HTTP API framework, routing (`APIRouter`), Pydantic validation, dependency injection (`Depends`), and `CORSMiddleware`. |
| `httpx>=0.28,<1` | Shared async HTTP client (`app.state.supabase`) for Supabase Auth, PostgREST, RPC, and Storage REST calls, plus external calls to Gemini REST API, SePay API, and Resend API. |
| `python-dotenv>=1,<2` | Loads local `.env` configuration during startup in [main.py](../../../src/backend/main.py). |
| `python-multipart>=0.0.12,<1` | Multipart form-data parsing for credential file uploads in [tutor_profiles.py](../../../src/backend/routers/tutor_profiles.py). |
| `uvicorn>=0.34,<1` | ASGI application server. |
| `tzdata>=2024.1; sys_platform == "win32"` | IANA timezone data on Windows (supports `ZoneInfo("Asia/Ho_Chi_Minh")` in schedule/money/deadline calculations). |

> **Implementation note:** The backend does **not** install official vendor Python SDKs (`supabase-py`, `google-genai`, or `resend`). Instead, it communicates with Supabase and external REST APIs directly over `httpx.AsyncClient` and standard-library `smtplib`.

#### 2.2.2. Entrypoint, Lifecycle, and CORS (`src/backend/main.py`)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

- **Application instance:** `app = FastAPI(title="Tutor Bridge API", lifespan=lifespan)` in [main.py](../../../src/backend/main.py).
- **Startup lifecycle (`lifespan`):** Reads `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (falling back to `SUPABASE_ANON_KEY`), raises `RuntimeError` if missing, and initializes a shared `httpx.AsyncClient(base_url=url, headers={"apikey": key}, timeout=10)` stored at `app.state.supabase`.
- **CORS hardening (`parse_allowed_origins`):** Reads comma-separated `FRONTEND_ORIGIN` (defaulting to `["http://localhost:3000", "http://127.0.0.1:3000"]`), deduplicates entries, and fails fast with `ValueError` on wildcard `*`, embedded userinfo, paths, queries, fragments, or non-`http`/`https` schemes. Configured middleware allows `allow_credentials=True`, `allow_methods=["GET", "PATCH", "POST", "DELETE", "OPTIONS"]`, and `allow_headers=["Authorization", "Content-Type"]`.
- **Registered routers (`12` routers):** `auth_router`, `tuition_requests_router`, `classes_router`, `applications_router`, `tutor_profiles_router`, `tutor_cv_router`, `bookings_router`, `transactions_router`, `payments_router`, `support_router`, `admin_disputes_router`, and `internal_jobs_router`.

#### 2.2.3. Backend Modules & Endpoint Map

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

| Domain | Router & Prefix | Endpoints | Services (`services/`) & Schemas (`schemas/`) | Reviewer |
| :--- | :--- | :--- | :--- | :--- |
| **Auth & Account** | [routers/auth.py](../../../src/backend/routers/auth.py) *(no router prefix)* | `GET /api/auth/me`, `PATCH /api/account/role`, `PATCH /api/account/profile` | [dependencies/auth.py](../../../src/backend/dependencies/auth.py), [schemas/auth.py](../../../src/backend/schemas/auth.py), [auth.py](../../../src/backend/auth.py) *(compatibility shim)* | Nguyễn Hồ Quang Hiển |
| **Tuition Requests (Learner)** | [routers/tuition_requests.py](../../../src/backend/routers/tuition_requests.py) (`/api/requests`) | `POST ""`, `GET /mine`, `GET /by-publication/{publication_key}`, `PATCH /{request_id}/close`, `GET /{request_id}/applications`, `POST /{request_id}/select` | [services/tuition_requests.py](../../../src/backend/services/tuition_requests.py), [services/candidate_queue.py](../../../src/backend/services/candidate_queue.py), [services/tuition_validation.py](../../../src/backend/services/tuition_validation.py), [services/supabase_proxy.py](../../../src/backend/services/supabase_proxy.py), [schemas/tuition_requests.py](../../../src/backend/schemas/tuition_requests.py), [schemas/candidate_queue.py](../../../src/backend/schemas/candidate_queue.py), [schemas/tuition_common.py](../../../src/backend/schemas/tuition_common.py) | Ức Nguyễn Anh Võ |
| **Public Classes & Apply** | [routers/classes.py](../../../src/backend/routers/classes.py) (`/api/classes`) | `GET ""`, `GET /{request_id}`, `GET /{request_id}/viewer-state`, `POST /{request_id}/apply` | [services/classes.py](../../../src/backend/services/classes.py), [services/applications.py](../../../src/backend/services/applications.py), [services/supabase_proxy.py](../../../src/backend/services/supabase_proxy.py), [schemas/classes.py](../../../src/backend/schemas/classes.py), [schemas/applications.py](../../../src/backend/schemas/applications.py), [schemas/tuition_common.py](../../../src/backend/schemas/tuition_common.py) | Ức Nguyễn Anh Võ |
| **Tutor Class Applications** | [routers/applications.py](../../../src/backend/routers/applications.py) (`/api/applications`) | `GET /mine`, `DELETE /{application_id}` | [services/applications.py](../../../src/backend/services/applications.py), [services/supabase_proxy.py](../../../src/backend/services/supabase_proxy.py), [schemas/applications.py](../../../src/backend/schemas/applications.py) | Ức Nguyễn Anh Võ |
| **Tutor Onboarding, Verification, Profile, Public Directory & Schedule** | [routers/tutor_profiles.py](../../../src/backend/routers/tutor_profiles.py) (`/api/tutors`) | **Onboarding & credentials:** `POST /credentials/upload`, `POST /credentials/{credential_id}/signed-url`, `PATCH /credentials/{credential_id}/deactivate`, `POST /applications`, `GET /verification-status`, `GET /operations/{operation_id}`<br>**Tutor profile & schedule:** `GET /me/profile`, `POST /me/profile/save`, `POST /me/revisions/current/credentials`, `GET /me/schedule`<br>**Admin review queue:** `GET /admin/queue`, `GET /admin/applications/{application_id}`, `POST /admin/applications/{application_id}/approve`, `POST /admin/applications/{application_id}/reject`, `GET /admin/revisions/{revision_id}`, `POST /admin/revisions/{revision_id}/approve`, `POST /admin/revisions/{revision_id}/reject`<br>**Public tutor directory:** `GET ""` *(filters: `subject`, `grade_level`, `teaching_format`, `teaching_area`, `school`, `gender`, `q`, `limit=10` `1..50`, `offset`)*, `GET /{profile_id}` | [services/tutor_profiles.py](../../../src/backend/services/tutor_profiles.py), [services/tutor_credentials.py](../../../src/backend/services/tutor_credentials.py), [services/tutor_schedule.py](../../../src/backend/services/tutor_schedule.py), [schemas/tutor_profiles.py](../../../src/backend/schemas/tutor_profiles.py) | Nguyễn Hồ Quang Hiển *(Supabase RPC/Storage)*, Ức Nguyễn Anh Võ *(public directory filters)*, Nguyễn Thúy Hiền *(schedule/engagement integration)* |
| **Tutor AI CV** | [routers/tutor_cv.py](../../../src/backend/routers/tutor_cv.py) (`/api/ai`) | `POST /tutor-cv/generate`, `GET /tutor-cv/quota` | [services/tutor_cv.py](../../../src/backend/services/tutor_cv.py), [services/gemini_cv.py](../../../src/backend/services/gemini_cv.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [schemas/tutor_cv.py](../../../src/backend/schemas/tutor_cv.py) | Nguyễn Hồ Quang Hiển |
| **Class Overview, Schedule Reports & Reopen** *(retained `/api/bookings` route)* | [routers/bookings.py](../../../src/backend/routers/bookings.py) (`/api/bookings`) | `GET /overview` *(class engagement list)*, `GET /engagements/{engagement_id}/schedule-report` & `POST /engagements/{engagement_id}/schedule-report` *(post-first-lesson/agreed schedule reporting)*, `POST /engagements/{engagement_id}/reopen` *(reopen tutor recruitment)*. `/api/bookings` is a retained route name and does **not** implement the removed in-app trial booking flow. | [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/notifications.py](../../../src/backend/services/notifications.py), [schemas/insurance.py](../../../src/backend/schemas/insurance.py) | Nguyễn Thúy Hiền |
| **Transactions & 30-Day Insurance** | [routers/transactions.py](../../../src/backend/routers/transactions.py) (`/api/transactions`) | `GET ""`, `POST /from-application/{application_id}`, `GET /{engagement_id}`, `GET /{engagement_id}/plans`, `POST /{engagement_id}/plans`, `POST /{engagement_id}/continue`, `GET /{engagement_id}/insurance`, `POST /{engagement_id}/insurance/estimate`, `POST /{engagement_id}/insurance/claim` | [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/money.py](../../../src/backend/services/money.py), [schemas/insurance.py](../../../src/backend/schemas/insurance.py) | Nguyễn Thúy Hiền |
| **Payments & Webhooks** | [routers/payments.py](../../../src/backend/routers/payments.py) *(no router prefix)* | `POST /api/payments/{engagement_id}/sessions`, `GET /api/payments/sessions/{session_id}/status`, `POST /api/webhooks/payments/{provider}` | [services/payment_provider.py](../../../src/backend/services/payment_provider.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/notifications.py](../../../src/backend/services/notifications.py), [services/money.py](../../../src/backend/services/money.py) | Nguyễn Thúy Hiền |
| **Support Tickets & Evidence** | [routers/support.py](../../../src/backend/routers/support.py) (`/api/support`) | `POST /tickets`, `GET /tickets/lookup`, `GET /tickets/{ticket_id}`, `POST /tickets/{ticket_id}/supplement` | [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/notifications.py](../../../src/backend/services/notifications.py), [schemas/insurance.py](../../../src/backend/schemas/insurance.py) | Nguyễn Thúy Hiền |
| **Admin Arbitration & Settlements** | [routers/admin_disputes.py](../../../src/backend/routers/admin_disputes.py) (`/api/admin`) | `GET /transactions`, `GET /disputes`, `GET /disputes/{ticket_id}`, `POST /disputes/{ticket_id}/decisions`, `GET /deposit-refunds/{deposit_refund_id}`, `POST /deposit-refunds/{deposit_refund_id}/review`, `GET /payment-exceptions/{ledger_id}`, `POST /payment-exceptions/{ledger_id}/resolve`, `POST /payouts/{payout_kind}/{payout_id}/complete` | [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/notifications.py](../../../src/backend/services/notifications.py), [schemas/insurance.py](../../../src/backend/schemas/insurance.py) | Nguyễn Thúy Hiền |
| **Internal Scheduled Workers** | [routers/internal_jobs.py](../../../src/backend/routers/internal_jobs.py) (`/api/internal/jobs`) | `POST /deadline-sweep`, `POST /notifications-dispatch` | [services/deadline_sweep.py](../../../src/backend/services/deadline_sweep.py), [services/notifications.py](../../../src/backend/services/notifications.py), [services/payment_provider.py](../../../src/backend/services/payment_provider.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py) | Nguyễn Thúy Hiền |

#### 2.2.4. Backend Environment Variables (`src/backend/.env.example`)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

Only variable names and roles are recorded here (no secret values):

| Group | Environment Variable Names | Purpose |
| :--- | :--- | :--- |
| **Supabase** | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase project base URL, public/anon API key for `app.state.supabase`, and strictly isolated `service_role` key (`privileged_supabase.py`). |
| **App & Workers** | `FRONTEND_ORIGIN`, `APP_ENV`, `CRON_SECRET` | Allowed CORS origins, runtime environment (`development` / `test` / `staging` / `production`), and `X-Cron-Secret` authentication for `/api/internal/jobs/*`. |
| **Payment & VietQR** | `PAYMENT_PROVIDER_MODE`, `PAYMENT_WEBHOOK_SECRET`, `SEPAY_API_BASE_URL`, `SEPAY_API_TOKEN`, `VIETQR_API_BASE_URL`, `VIETQR_BANK_BIN`, `VIETQR_ACCOUNT_NO`, `VIETQR_ACCOUNT_NAME` | Switches between `sandbox`, `sepay`, and `vietqr` (`sandbox` blocked when `APP_ENV=production`), verifies inbound webhooks, builds VietQR image URLs for browser display, and reconciles bank transfers via SePay API. |
| **Transactional Email (X5)** | `EMAIL_PROVIDER`, `EMAIL_FROM`, `RESEND_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Controls X5 outbox delivery (`disabled` / `resend` / `smtp`) in [notifications.py](../../../src/backend/services/notifications.py). |
| **Gemini AI CV** | `GEMINI_API_KEY`, `GEMINI_MODEL` | Server-only credentials and model identifier (`gemini-3.6-flash` in `.env.example`) for Tutor CV excerpt curation in [gemini_cv.py](../../../src/backend/services/gemini_cv.py). |

---

### 2.3. Database Inventory (`src/supabase/`)

Database configuration is defined in [config.toml](../../../src/supabase/config.toml) (local `project_id = "src"`, PostgreSQL major version 17, API schemas `["public", "graphql_public"]`, `max_rows = 1000`).

#### 2.3.1. Complete 14-File SQL Migration Chain

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

All migrations in `src/supabase/migrations/` execute in strictly ascending UTC timestamp order:

| Order | Migration File | Domain / Milestone | Key Schema & Security Changes |
| :-: | :--- | :---: | :--- |
| **1** | [20261116090000_create_account_profiles.sql](../../../src/supabase/migrations/20261116090000_create_account_profiles.sql) | Auth (`X1`) | Creates `public.profiles`, `provision_account_profile()` trigger on `auth.users`, and `public.public_tutor_identities` view. |
| **2** | [20261123180000_fix_account_profiles_and_storage.sql](../../../src/supabase/migrations/20261123180000_fix_account_profiles_and_storage.sql) | Auth (`X1`) | Drops `is_parent` constraint, adds `avatar_url` to `public_tutor_identities`, adds OAuth metadata sync, and creates public `avatars` bucket. |
| **3** | [20261126050000_allow_avatar_delete_policy.sql](../../../src/supabase/migrations/20261126050000_allow_avatar_delete_policy.sql) | Auth | Adds owner-only `DELETE` RLS policy on `storage.objects` for `avatars` (`{auth.uid()}/%`). |
| **4** | [20261126090000_create_tutor_foundation.sql](../../../src/supabase/migrations/20261126090000_create_tutor_foundation.sql) | Tutor (`X1`) | Creates 6 Tutor tables, `public.public_tutors` view, `review_version` trigger, private `tutor-credentials` bucket, and Admin review RPCs. |
| **5** | [20261126091000_create_tuition_foundation.sql](../../../src/supabase/migrations/20261126091000_create_tuition_foundation.sql) | Tuition (`X1`) | Creates 5 Tuition tables, deferred schedule triggers, and 5 Tuition lifecycle RPCs. |
| **6** | [20261126092000_create_insurance_and_notifications_foundation.sql](../../../src/supabase/migrations/20261126092000_create_insurance_and_notifications_foundation.sql) | Insurance & X5 (`X1`) | Creates 11 Managing/Insurance tables + `email_notifications`, `tutor_schedule_overview` view, `get_released_engagement_contact()` RPC, and private `insurance-evidence` bucket. |
| **7** | [20261128090000_harden_x2_rls_policies.sql](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql) | Security (`X2`) | Hardens RLS, column `GRANT`s, pending-parent credential guards, Dual-Role `active_role` isolation, suspension sync, and `avatars` server-side 2 MB/MIME limits. |
| **8** | [20261129090000_increase_avatar_bucket_limit_10mb.sql](../../../src/supabase/migrations/20261129090000_increase_avatar_bucket_limit_10mb.sql) | Auth Storage | Raises `avatars` server-side `file_size_limit` from 2 MB to **10 MB** (`10485760` bytes), keeping `image/png` and `image/jpeg` MIME filtering. |
| **9** | [20261129100000_tutor_workflow_helpers_gender_and_guard.sql](../../../src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql) | Tutor Onboarding & Profile | Adds `approved_gender`, `verify_tutor_credential_storage_object()` `BEFORE INSERT` trigger, `is_tutor_credential_path_referenced()`, unreferenced-only Storage `DELETE`, and 3 `SECURITY INVOKER` ACID RPCs (`submit_tutor_application`, `save_tutor_profile_changes`, `supplement_tutor_revision_credentials`). |
| **10** | [20261129110000_extend_insurance_for_prestart_and_rpcs.sql](../../../src/supabase/migrations/20261129110000_extend_insurance_for_prestart_and_rpcs.sql) | Managing & Insurance | Adds `payment_exception_dispositions`, `guard_insurance_claim_pre_decision()` & `guard_payment_exception_disposition_integrity()` triggers, `is_insurance_storage_path_referenced()`, pause/reopen columns (`recruitment_paused_at`, `closed_by_assignment_id`), and atomic `SECURITY DEFINER` RPCs (`ensure_engagement_for_application`, `commit_engagement_plan`, `confirm_postpaid_continuation`, `submit_support_ticket`, `submit_insurance_claim`, `record_arbitration_decision`, `review_deposit_refund`, `resolve_payment_exception`, `complete_manual_disbursement`, `reopen_engagement_recruitment`). |
| **11** | [20261130100000_deprecate_tutor_desired_hourly_rate.sql](../../../src/supabase/migrations/20261130100000_deprecate_tutor_desired_hourly_rate.sql) | Tutor (`expand -> migrate -> contract`) | Drops `NOT NULL` on `tutor_applications.proposed_hourly_rate_vnd` and `tutor_profiles.hourly_rate_vnd`, removes `hourly_rate_vnd` from `public.public_tutors`, and updates `submit_tutor_application` and `save_tutor_profile_changes`. |
| **12** | [20261201090000_limit_tutor_cv_generations.sql](../../../src/supabase/migrations/20261201090000_limit_tutor_cv_generations.sql) | Tutor AI CV | Adds `reserve_tutor_cv_generation()` (`SECURITY DEFINER`, `pg_advisory_xact_lock`) enforcing at most 3 `three-templates-v1` attempts per verified tutor account across unused layouts (`charcoal-sidebar`, `blue-columns`, `burgundy-header`). |
| **13** | [20261202150000_harden_tuition_schedule_and_unit_rules.sql](../../../src/supabase/migrations/20261202150000_harden_tuition_schedule_and_unit_rules.sql) | Tuition Hardening | Switches `tuition_requests.price_unit`, `class_applications.proposed_rate_unit`, and `publish_tuition_request()` fallback defaults from `'hour'` to `'session'` (preserving legacy `'hour'` rows), enforces uniform lesson duration across fixed-schedule `availability_slots` in `validate_tuition_schedule()`, and enforces `proposed_rate_unit = request.price_unit` in `guard_tuition_application()`. |
| **14** | [20261204120000_count_only_succeeded_cv_generations.sql](../../../src/supabase/migrations/20261204120000_count_only_succeeded_cv_generations.sql) | Tutor AI CV Quota | Revokes direct `authenticated` `INSERT`/`UPDATE` on `tutor_ai_cv_generations` (retaining `SELECT`), adds `guard_tutor_cv_generation_transition()` trigger and `tutor_ai_cv_success_has_output` check, and updates `reserve_tutor_cv_generation()` so only `'succeeded'`/`'applied'` rows consume the 3-attempt quota and layouts (releasing stale `pending > 150s` rows and blocking concurrent in-flight `pending` requests). |

#### 2.3.2. Schema Summary (`25` Base Tables, `3` Security-Barrier Views, RPCs & Triggers)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

| Domain | Base Tables (`25`) | Views (`3`) | Key RPCs & Triggers | Reviewer |
| :--- | :--- | :--- | :--- | :--- |
| **Auth (`1`)** | `profiles` | `public_tutor_identities` | `provision_account_profile()` trigger on `auth.users`; `is_current_user_admin()` helper. | Nguyễn Hồ Quang Hiển |
| **Tutor (`6`)** | `tutor_applications`, `tutor_profiles`, `tutor_profile_revisions`, `tutor_credentials`, `tutor_ai_cv_generations`, `tutor_payout_accounts` | `public_tutors` *(verified, `is_public = true`, includes `approved_gender`, excludes `hourly_rate_vnd` & PII)* | `SECURITY INVOKER`: `submit_tutor_application`, `save_tutor_profile_changes`, `supplement_tutor_revision_credentials`<br>`SECURITY DEFINER`: `approve_tutor_application`, `reject_tutor_application`, `approve_tutor_profile_revision`, `reject_tutor_profile_revision`, `review_tutor_payout_account`, `reserve_tutor_cv_generation`, `is_tutor_credential_path_referenced`<br>Triggers: `trg_tutor_credentials_verify_storage_object`, `guard_tutor_cv_generation_transition` | Nguyễn Hồ Quang Hiển |
| **Tuition (`5`)** | `tuition_requests`, `tuition_request_private_details`, `availability_slots`, `class_applications`, `tuition_request_events` | — | `publish_tuition_request`, `select_tuition_candidate`, `withdraw_tuition_application`, `close_tuition_request`, `reopen_tuition_recruitment`, `validate_tuition_schedule()`; `guard_tuition_application()`, `record_tuition_application_result()` triggers. | Ức Nguyễn Anh Võ |
| **Managing & Insurance (`12`)** | `class_engagements`, `schedule_reports`, `payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `support_tickets`, `ticket_evidence`, `insurance_claims`, `arbitration_decisions`, `payouts`, `payment_exception_dispositions` | `tutor_schedule_overview` *(UC-11 read-only view for verified tutors)* | `get_released_engagement_contact`, `ensure_engagement_for_application`, `commit_engagement_plan`, `confirm_postpaid_continuation`, `submit_support_ticket`, `submit_insurance_claim`, `record_arbitration_decision`, `review_deposit_refund`, `resolve_payment_exception`, `complete_manual_disbursement`, `reopen_engagement_recruitment`, `round_vnd_to_thousand`, `is_insurance_storage_path_referenced`; `trg_insurance_claims_pre_decision_guard`, `trg_payment_exception_disposition_integrity`. | Nguyễn Thúy Hiền |
| **Shared X5 Email (`1`)** | `email_notifications` | — | Deduplication key `UNIQUE (source_event_type, source_event_id, recipient_id, template_key)`; written/read strictly via `service_role`. | Nguyễn Hồ Quang Hiển |

#### 2.3.3. Local Verification Suites & Remote Sync Status

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

| Suite File | Scope Covered | Environment Note |
| :--- | :--- | :--- |
| [rls_x2_audit.test.mjs](../../../src/supabase/tests/rls_x2_audit.test.mjs) | Replays migrations #1–#11 in `@electric-sql/pglite` across `anon`, `authenticated` (learner, applicant, verified tutor in both modes, suspended tutor, admin), and `service_role`. | Local PGlite verification. |
| [tutor_credential_storage_guard.test.mjs](../../../src/supabase/tests/tutor_credential_storage_guard.test.mjs) | Replays migrations #1–#11 in PGlite to verify `verify_tutor_credential_storage_object` and unreferenced-only Storage `DELETE`. | Local PGlite verification. |
| [tuition_rls_and_invariants.test.mjs](../../../src/supabase/tests/tuition_rls_and_invariants.test.mjs) | Replays migrations #1–#12 in PGlite to verify Tuition RLS, `get_released_engagement_contact` cancellation cutoff, and `recruitment_paused_at` isolation. | Local PGlite verification. |
| [tuition_db_rules_hardening.test.mjs](../../../src/supabase/tests/tuition_db_rules_hardening.test.mjs) | Verifies migration #13 (`'session'` defaults, uniform fixed-schedule slot durations, and `proposed_rate_unit` matching) in PGlite. | Local PGlite verification. |
| [cv_generation_quota.test.mjs](../../../src/supabase/tests/cv_generation_quota.test.mjs) | Tests migrations #12 and #14 (`reserve_tutor_cv_generation` success-only 3-attempt quota, stale `pending > 150s` recovery, concurrent `pending` guard, and `guard_tutor_cv_generation_transition`) in isolated PGlite. | Local PGlite verification. |

> **Deployment Limit:** Migrations #9–#14 are verified only in local PGlite and are not yet confirmed on the shared remote Supabase database (specifically `approved_gender`, `public.public_tutors` without `hourly_rate_vnd`, Tuition `'session'`/fixed-duration hardening, and success-only `reserve_tutor_cv_generation`).

---

### 2.4. Authentication, Authorization, and Access Control

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

Tutor Bridge enforces fail-closed security across **four distinct boundaries**:

| Layer | Enforcement Mechanism | Exact Rules / Checks | Reviewer |
| :--- | :--- | :--- | :--- |
| **1. Frontend & Next.js SSR** | Cookie-backed `@supabase/ssr` session + React context + Middleware | - [middleware.ts](../../../src/frontend/src/middleware.ts) calls `supabase.auth.getUser()` (requiring `email_confirmed_at`), checks `profiles.is_admin` for `/admin/*`, redirects unauthenticated `/account/*` to `/sign-in?next=...`, and ignores `tb_simulated_user` cookies whenever `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` are configured.<br>- [auth/callback/route.ts](../../../src/frontend/src/app/auth/callback/route.ts) performs server-side PKCE `exchangeCodeForSession(code)` for Google OAuth & password recovery.<br>- [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx), [PrivateArea.tsx](../../../src/frontend/src/components/auth/PrivateArea.tsx), [SignInRequired.tsx](../../../src/frontend/src/components/auth/SignInRequired.tsx), and [accountMutation.ts](../../../src/frontend/src/lib/accountMutation.ts) enforce UI role gating, sign-in prompts, and session-generation abort guards. | Nguyễn Hồ Quang Hiển |
| **2. Backend User-JWT & RBAC** | FastAPI `HTTPBearer` dependencies | - `get_auth_context` validates Bearer token against `GET /auth/v1/user` (`ProviderUser`), requires `email` & `email_confirmed_at`, fetches `profiles` (`CurrentUser`), and sets `Cache-Control: private, no-store`.<br>- `require_learner_context` enforces `active_role == "learner"`.<br>- `require_verified_tutor_context` enforces `is_tutor == True`, `active_role == "tutor"`, and `tutor_profiles.verification_status == "verified"`.<br>- `require_admin_context` enforces `is_admin == True` (using User-JWT, not `service_role`). | Nguyễn Hồ Quang Hiển |
| **3. Non-User Backend Endpoints** | Shared secrets & HMAC verification | - **Payment Webhooks (`POST /api/webhooks/payments/{provider}`):** `verify_webhook_signature` validates `Apikey <secret>` / `Bearer <secret>` or `sha256=<hex>` HMAC-SHA256 against `PAYMENT_WEBHOOK_SECRET` (rejects default secrets in `staging`/`production` and blocks `sandbox` mode in `production`).<br>- **Internal Cron Jobs (`/api/internal/jobs/*`):** `verify_cron_secret` compares `X-Cron-Secret` header with `CRON_SECRET` using `hmac.compare_digest`. | Nguyễn Thúy Hiền |
| **4. Database RLS, `SECURITY DEFINER` RPCs & `service_role` Isolation** | PostgreSQL RLS (X2 Fail-Closed) + Function-Level Guards + Dual-Role Isolation | - Normal FastAPI user/admin table reads/writes and `SECURITY INVOKER` RPCs (e.g., `submit_tutor_application`, `save_tutor_profile_changes`) pass the caller's Bearer JWT via `app.state.supabase`, [supabase_client.py](../../../src/backend/services/supabase_client.py) (`user_rest_get`, `user_rest_insert`, `user_rest_patch`, `user_rpc`), and [supabase_proxy.py](../../../src/backend/services/supabase_proxy.py) (Tuition User-JWT proxy: `auth_headers`, `raise_for_supabase_error`, zero `service_role`), and are governed directly by PostgreSQL RLS policies.<br>- `SECURITY DEFINER` RPCs (e.g., `select_tuition_candidate`, `commit_engagement_plan`, `submit_support_ticket`, `reserve_tutor_cv_generation`, and Admin review RPCs) execute with owner privileges and enforce caller identity (`auth.uid()`), ownership, role, and state checks explicitly inside the function body rather than relying on caller-level table RLS.<br>- `SUPABASE_SERVICE_ROLE_KEY` is isolated strictly inside [privileged_supabase.py](../../../src/backend/services/privileged_supabase.py) and called **only** by: (1) [payments.py](../../../src/backend/routers/payments.py) for inbound webhook reconciliation & ledger writes, (2) [deadline_sweep.py](../../../src/backend/services/deadline_sweep.py), (3) [notifications.py](../../../src/backend/services/notifications.py) for `email_notifications`, (4) `create_signed_evidence_url()` in [support.py](../../../src/backend/routers/support.py), [transactions.py](../../../src/backend/routers/transactions.py), and [admin_disputes.py](../../../src/backend/routers/admin_disputes.py) **after** User-JWT ownership/admin authorization succeeds, and (5) [tutor_cv.py](../../../src/backend/routers/tutor_cv.py) to finalize `tutor_ai_cv_generations` (`succeeded`/`failed`) **after** verified Tutor-JWT authorization and `reserve_tutor_cv_generation` reservation. | Nguyễn Hồ Quang Hiển |

---

### 2.5. Storage Architecture (`Supabase Storage`)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

Three buckets are configured in Supabase Storage migrations. `cloudflare_r2` appears only as a reserved `storage_provider` check constraint value on `tutor_credentials` (no R2 SDK or runtime integration exists).

| Bucket ID | Visibility & Server Limits | Upload Path & Validation | Download / Signed URL Path | Delete & Integrity Guards | Reviewer |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`avatars`** | **Public**<br>Max **10 MB** (`10485760` bytes, raised in migration #8)<br>MIME: `image/png`, `image/jpeg` | **Direct Browser -> Supabase Storage** under `{auth.uid()}/avatar_{ts}.jpg` from Account Settings ([AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx), [accountMutation.ts](../../../src/frontend/src/lib/accountMutation.ts)). | Public object URL stored on `profiles.avatar_url`. | Owner-only `INSERT`/`UPDATE`/`DELETE` under `{auth.uid()}/%`. `accountMutation.ts` deletes orphaned upload only on definitive backend `400`/`403`/`422` rejection (retains on uncertain `5xx`/network errors). | Nguyễn Hồ Quang Hiển |
| **`tutor-credentials`** | **Private (`public = false`)**<br>Max **10 MB**<br>MIME: `application/pdf`, `image/png`, `image/jpeg` | **Browser -> FastAPI (`POST /api/tutors/credentials/upload`) -> Supabase Storage** using User-JWT ([tutor_credentials.py](../../../src/backend/services/tutor_credentials.py)). Enforces magic-byte sniffing, SHA-256 checksum, sanitized filename, and in-memory 20 req / 300 s per-user rate limit; stores at `{uid}/staging/{op_id}/{category}/{uuid}{ext}` (and `{uid}/resubmit/...` on copy). | **FastAPI (`POST /api/tutors/credentials/{id}/signed-url`)** verifies ownership or `is_admin` via User-JWT RLS on `tutor_credentials`, then requests a **120 s** signed URL from `/storage/v1/object/sign/tutor-credentials/...` using User-JWT. | `BEFORE INSERT` DB trigger (`verify_tutor_credential_storage_object`) verifies object existence and metadata (`size`, `mimetype`). Storage `DELETE` is permitted **only** for unreferenced orphan objects (`not is_tutor_credential_path_referenced(...)`); submitted credentials use soft-deactivation (`is_active = false` while parent is `pending`). | Nguyễn Hồ Quang Hiển |
| **`insurance-evidence`** | **Private (`public = false`)**<br>Max **10 MB**<br>MIME: `application/pdf`, `image/png`, `image/jpeg` | **Direct Browser -> Supabase Storage** under `{auth.uid()}/{timestamp}-{rand}-{filename}` in [PrivateEvidenceUploader.tsx](../../../src/frontend/src/components/support/PrivateEvidenceUploader.tsx) (client checks MIME, 10 MB max, and PDF/PNG/JPEG magic headers); path is then submitted to FastAPI (`support.py` / `admin_disputes.py`). | **FastAPI (`create_signed_evidence_url`)** in [privileged_supabase.py](../../../src/backend/services/privileged_supabase.py) issues **120 s** signed URLs using `service_role` **only after** User-JWT RLS/ownership/admin verification in [support.py](../../../src/backend/routers/support.py), [transactions.py](../../../src/backend/routers/transactions.py), and [admin_disputes.py](../../../src/backend/routers/admin_disputes.py). | Storage `DELETE` allowed only when unreferenced (`not is_insurance_storage_path_referenced(name)` across `ticket_evidence`, `deposit_refunds`, `payouts`, and `payment_exception_dispositions`). | Nguyễn Hồ Quang Hiển *(bucket/RLS)*, Nguyễn Thúy Hiền *(upload & signed URL API flow)* |

---

### 2.6. Cross-Component Connection Map & Protocols

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

#### 2.6.1. Code-Wired Connections & Protocols

The table and diagram below record integration paths implemented in source code; they do not assert that payment webhooks, transactional email delivery, or scheduled cron jobs are actively running in a deployed environment.

| Source -> Target | Protocol & Format | Authentication Mechanism | Primary Payload / Operations |
| :--- | :--- | :--- | :--- |
| **Browser -> FastAPI** | HTTPS / REST JSON (`GET`, `POST`, `PATCH`, `DELETE`; plus `multipart/form-data` for credential upload) | `Authorization: Bearer <Supabase JWT>` | Account reads/mutations, Tuition requests, Public classes & applications, Tutor onboarding/profile/directory/schedule/AI CV, Class overview & schedule reports, Transactions, Support, Admin verification & disputes |
| **Browser -> Supabase Auth & Storage** | HTTPS (Supabase JS SDK) | Publishable/Anon Key + User Session | Sign-up/OTP/sign-in/OAuth/password reset; `avatars` & `insurance-evidence` uploads |
| **Browser -> Supabase PostgREST (Fallback)** | HTTPS (Supabase JS SDK) | Publishable/Anon Key + User Session (RLS-enforced) | Fallback `profiles` read in `fetchProfile()` when `GET /api/auth/me` returns non-2xx or fails over the network, and RLS-guarded `active_role` update in `executeRoleSwitch()` strictly inside `catch` when the FastAPI backend is unreachable |
| **Browser -> VietQR Image Service (`img.vietqr.io`)** | HTTPS `GET` (image via `<img>`) | Public query URL built by backend | Renders transfer QR PNG in live modes (`sepay` / `vietqr`) from `qr_image_url` returned by FastAPI; inline SVG in `sandbox` |
| **Next.js Server -> Supabase** | HTTPS (`@supabase/ssr`) | Publishable/Anon Key + HTTP Cookies | Server-side PKCE `exchangeCodeForSession`, middleware `getUser()` & `profiles.is_admin` guard |
| **FastAPI -> Supabase (User Path)** | HTTPS (`httpx` -> `/auth/v1/user`, `/rest/v1/*`, `/rest/v1/rpc/*`, `/storage/v1/object/*`) | `apikey` (`SUPABASE_PUBLISHABLE_KEY`) + Caller `Bearer <JWT>` | Token verification, RLS-protected table queries/mutations, `SECURITY INVOKER`/`DEFINER` RPCs, and `tutor-credentials` upload/copy/sign |
| **FastAPI -> Supabase (`service_role` Path)** | HTTPS (`httpx` -> `/rest/v1/*`, `/rest/v1/rpc/*`, `/storage/v1/object/sign/insurance-evidence/*`) | `SUPABASE_SERVICE_ROLE_KEY` | Inbound payment webhook reconciliation, deadline sweeps, `email_notifications` outbox, post-auth 120s `insurance-evidence` signed URLs, and post-reservation `tutor_ai_cv_generations` finalization |
| **Payment Gateway / Cron -> FastAPI** | HTTPS `POST` JSON | `PAYMENT_WEBHOOK_SECRET` (`Apikey`/`Bearer`/`sha256=`) or `X-Cron-Secret` | SePay (or compatible gateway) inbound transfer webhook callbacks; scheduled deadline sweeps & X5 email dispatch |
| **FastAPI -> External APIs** | HTTPS REST / SMTP | `GEMINI_API_KEY`, `SEPAY_API_TOKEN`, `RESEND_API_KEY`, `SMTP_USER`/`PASSWORD` | Gemini `generateContent` (Tutor CV excerpt curation), SePay transaction lookup API (outside `sandbox`; VietQR is URL-generation only without backend HTTP calls), and Resend/SMTP transactional emails |

#### 2.6.2. Architecture Connection Diagram

```mermaid
flowchart LR
    Browser["User Browser (Next.js 15 Client)"]
    NextServer["Next.js Server (Middleware & /auth/callback)"]
    FastAPI["FastAPI Backend (src/backend/main.py)"]

    SupaAuth["Supabase Auth (GoTrue / PKCE / OTP)"]
    SupaDB["Supabase PostgreSQL (PostgREST / RPC / X2 RLS)"]
    SupaStorage["Supabase Storage (avatars, tutor-credentials, insurance-evidence)"]

    Gemini["Google Gemini API (Tutor CV Curation)"]
    VietQR["VietQR Image Service (img.vietqr.io)"]
    SePay["SePay Payment Gateway (Transfer Lookup & Webhooks)"]
    EmailExt["Resend / SMTP (X5 Transactional Email)"]
    Scheduler["External Cron Scheduler"]

    Browser -->|"HTTPS REST + Bearer JWT"| FastAPI
    Browser -->|"Auth SDK (Sign-up, OTP, OAuth)"| SupaAuth
    Browser -->|"Direct Upload (avatars & insurance-evidence)"| SupaStorage
    Browser -.->|"Fallback: profiles read (non-2xx or network) & active_role (network catch)"| SupaDB
    Browser -->|"HTTPS GET QR image (live modes)"| VietQR
    Browser -->|"Page & OAuth Callback Requests"| NextServer

    NextServer -->|"PKCE Exchange & getUser()"| SupaAuth
    NextServer -->|"Read profiles.is_admin"| SupaDB

    FastAPI -->|"User-JWT: GET /auth/v1/user"| SupaAuth
    FastAPI -->|"User-JWT & Isolated service_role: PostgREST / RPC"| SupaDB
    FastAPI -->|"User-JWT (tutor-credentials) & service_role (sign insurance-evidence)"| SupaStorage

    FastAPI -->|"HTTPS REST (x-goog-api-key)"| Gemini
    FastAPI -->|"HTTPS REST (SePay transfer lookup)"| SePay
    FastAPI -->|"HTTPS REST / SMTP"| EmailExt
    SePay -->|"HTTPS POST Webhook (HMAC / Apikey)"| FastAPI
    Scheduler -->|"HTTPS POST (X-Cron-Secret)"| FastAPI
```

---

### 2.7. Current Scope Limits and Unverified Environments

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

1. The AI Tutor Search Assistant module (UC-24) is not integrated in this scope.
2. Migrations #9–#14 (`20261129100000` through `20261204120000`) are verified in local PGlite; remote Supabase parity and live staging activation for SePay webhooks, Gemini API, transactional email delivery, and scheduled cron jobs are not yet verified.

---

## 3. Cloud and Third-Party Services Inventory (`B3`)

> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

> **Audit Rule:** Only cloud platforms and external services actively wired in the repository codebase and database migrations on `main` are marked **Active in Code**. Services planned for the PA4 sprint without live runtime integration code yet are explicitly marked **Not Yet Deployed**, with candidate providers noted transparently to keep `B1`, `B4`, `C1`, and `D1` aligned.

### 3.1. Summary Inventory

| # | Cloud / Third-Party Service | Category | Status on `main` (`cd6a577`) | Primary Purpose | Primary Code / Config Evidence |
| :-: | :--- | :--- | :---: | :--- | :--- |
| **1** | **Supabase Auth** *(GoTrue, PKCE, Email OTP)* | Identity & Authentication | **Active in Code** | Email/password sign-up, 6-digit OTP verification, sign-in, PKCE password recovery, SSR route guards, and Bearer JWT validation | `src/frontend/src/context/AuthContext.tsx`, `src/frontend/src/lib/accountMutation.ts`, `src/frontend/src/middleware.ts`, `src/backend/dependencies/auth.py` |
| **2** | **Supabase PostgreSQL & PostgREST** | Managed Database & Data API | **Active in Code** *(6 migrations applied on Supabase dev)* | Hosts 24 base tables, 3 security-barrier views, RLS policies, and atomic `SECURITY DEFINER` RPCs across Auth, Tutor, Tuition, Insurance, and X5 Email schema | `src/supabase/migrations/` (6 SQL files, `20261116` - `20261126092000`), `src/backend/routers/auth.py`, [x1_shared_database_schema.md](x1_shared_database_schema.md) |
| **3** | **Supabase Storage** *(3 Buckets: `avatars`, `tutor-credentials`, `insurance-evidence`)* | Object Storage | **Active in Code** *(active upload/delete on `avatars`; private buckets provisioned on Supabase dev)* | Public `avatars` bucket for cropped profile images (with safe cleanup on definitive `400`/`403`/`422` rejections); private 10 MB buckets for Tutor credentials and Insurance proofs | `src/supabase/migrations/20261123180000_fix_account_profiles_and_storage.sql`, `20261126050000_allow_avatar_delete_policy.sql`, `20261126090000_create_tutor_foundation.sql`, `20261126092000_create_insurance_and_notifications_foundation.sql`, `src/frontend/src/lib/accountMutation.ts` |
| **4** | **Google OAuth 2.0** *(via Supabase Auth Provider)* | External Identity Provider | **Active in Code** *(requires Google Provider credentials in Supabase Dashboard)* | One-click Google sign-in via server-side PKCE exchange and automatic `full_name`/`picture` sync into `public.profiles` | `src/frontend/src/components/ui/GoogleButton.tsx`, `src/frontend/src/app/auth/callback/route.ts`, `src/frontend/src/context/AuthContext.tsx` |
| **5** | **Supabase Built-in Auth Mailer** | Auth Email Delivery | **Indirect via Supabase Auth** | Delivers 6-digit registration OTP emails and PKCE password recovery links (Auth flows only; not business notifications) | `src/frontend/src/context/AuthContext.tsx`, `src/supabase/config.toml` |
| **6** | **Cloud Hosting (Frontend & Backend Staging)** *(Original plan: Cloudflare Pages; evaluating Vercel + Railway)* | Cloud Hosting / Staging | **Not Yet Deployed** | Public staging deployment for Next.js 15 Frontend and FastAPI Backend (`D1`, `D2`, `X6`) | Zero deployment manifests (`wrangler.toml`, `vercel.json`, `railway.json`, or CD workflows) on `main`; `.env.example` currently defaults to `localhost` |
| **7** | **Google Gemini API** | External AI Service | **Not Yet Deployed** *(DB log table ready)* | Powers bounded tutoring AI Chatbot (`X3`) and AI Tutor CV Generator (`X4`) strictly via FastAPI backend | `tutor_ai_cv_generations` table exists in `20261126090000`; no Gemini SDK in `src/backend/requirements.txt`, no `GEMINI_API_KEY`, and no AI router yet |
| **8** | **Transactional Email / SMTP Service** *(Resend / SMTP - TBD)* | External Messaging (`X5`) | **Not Yet Deployed** *(DB outbox & dedup log ready)* | Sends business emails: booking confirmations, class-match alerts, tutor approval notices, and payment confirmations (if implemented) | `tuition_request_events` and `email_notifications` tables exist in `X1`, but no email client SDK, templates, or worker code exist in `src/backend/` yet |
| **9** | **Payment & Bank Reconciliation Gateway** *(Original spec: VietQR; evaluating SePay)* | Payment / Webhook Service | **Not Yet Deployed** *(DB ledger tables ready)* | Generates transfer references/QR and reconciles bank transfers into `payment_ledger` via trusted webhook (payouts remain manual Admin-verified) | `payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `payouts` exist in `X1`, but no live webhook/gateway integration exists in `src/backend/` yet |
| **10** | **Cloudflare R2** *(Optional Private Image Offload)* | Object Storage (Future `OPS-01`) | **Not Yet Deployed** | Optional private image storage for tutor credentials without changing DB schema (`storage_provider = 'cloudflare_r2'`) | Reserved in `tutor_credentials.storage_provider` check constraint (`default 'supabase'`); no R2 SDK or credentials exist |
| **11** | **External Font / Static Asset CDNs** | Static Delivery | **Not Used** | `Bridge Sans` (400/700) is self-hosted locally in `src/frontend/public/fonts/` with zero external Google Fonts or CDN requests | `src/frontend/public/fonts/BridgeSans-Regular.ttf`, `src/frontend/public/fonts/BridgeSans-Bold.ttf`, `src/frontend/src/app/globals.css` |

---

### 3.2. Verified Runtime System-to-Cloud Data Flow

The diagram below depicts **only the live runtime connections currently implemented on `main` (`cd6a577`)**, serving as the verified baseline for `B4` (C4 Level 1), `C1` (C4 Level 2), and `D1` (Deployment Diagram):

```mermaid
flowchart LR
    Browser["User Browser<br/>(Next.js 15 Client & accountMutation.ts)"]
    NextServer["Next.js 15 Server<br/>(Middleware & /auth/callback)"]
    FastAPI["FastAPI Backend<br/>(src/backend)"]

    SupaAuth["Supabase Auth<br/>(/auth/v1/* & Built-in Mailer)"]
    SupaDB["Supabase PostgreSQL<br/>(PostgREST /rest/v1/* - 24 Tables, 3 Views, RLS)"]
    SupaStorage["Supabase Storage<br/>(avatars Public; tutor-credentials & insurance-evidence Private)"]
    GoogleOAuth["Google OAuth 2.0<br/>(Identity Provider)"]

    Browser -- "HTTPS: signUp, verifyOtp, signIn, resetPassword" --> SupaAuth
    Browser -- "HTTPS: signInWithOAuth (google)" --> SupaAuth
    SupaAuth -- "OAuth 2.0 Consent Redirect" --> GoogleOAuth
    GoogleOAuth -- "OAuth callback (/auth/v1/callback)" --> SupaAuth
    SupaAuth -- "Redirect to /auth/callback with PKCE code" --> NextServer
    NextServer -- "exchangeCodeForSession(code) & getUser()" --> SupaAuth
    NextServer -- "Read profiles.is_admin (SSR Guard)" --> SupaDB

    Browser -- "HTTPS: GET /api/auth/me, PATCH /api/account/profile & /role (Bearer JWT)" --> FastAPI
    FastAPI -- "httpx: GET /auth/v1/user (apikey + user JWT)" --> SupaAuth
    FastAPI -- "httpx: GET/PATCH /rest/v1/profiles (apikey + user JWT)" --> SupaDB

    Browser -- "HTTPS: Read-only fallback select (when local API offline)" --> SupaDB
    Browser -- "HTTPS: Upload JPEG, getPublicUrl & remove on 400/403/422" --> SupaStorage
```

---

### 3.3. Detailed Breakdown of Active Cloud Services

#### 3.3.1. Supabase Auth (GoTrue / PKCE / Email OTP)
* **Status:** Active in Code.
* **Purpose:**
  * Manages canonical user identities (`auth.users`) for email/password sign-up, 6-digit email OTP verification, OTP resend, password sign-in, Google OAuth sign-in, PKCE password recovery, and resilient sign-out (`scope: "global"` with automatic `scope: "local"` fallback).
  * Protects server-rendered routes via Next.js Middleware (`/account/*`, `/admin/*`, and authenticated redirect from `/sign-in` and `/register`).
  * Validates Bearer JWT access tokens and confirmed email status (`email_confirmed_at`) on every protected FastAPI endpoint, paired with client-side session-switch (`A -> B`) and generation guards in `accountMutation.ts`.
* **Data Flow:**
  1. **Browser -> Supabase Auth:** `AuthContext.tsx` invokes `signUp`, `resend`, `verifyOtp`, `signInWithPassword`, `signInWithOAuth`, `resetPasswordForEmail`, `updateUser`, and `signOut` via `@supabase/supabase-js` and `@supabase/ssr`.
  2. **Next.js `/auth/callback` -> Supabase Auth:** OAuth and recovery callbacks pass `?code=...` to `src/frontend/src/app/auth/callback/route.ts`, which calls `supabase.auth.exchangeCodeForSession(code)` server-side and writes Supabase session cookies using the `@supabase/ssr` (`0.5.2`) default options verbatim (`path=/`, `sameSite=lax`, `httpOnly=false` so the browser client and SSR middleware share session state) before redirecting.
  3. **Next.js Middleware -> Supabase Auth:** Every matched request constructs `createServerClient` from cookies and calls `supabase.auth.getUser()` (failing closed on error).
  4. **FastAPI -> Supabase Auth:** `dependencies/auth.py` (`get_auth_context`) calls `GET {SUPABASE_URL}/auth/v1/user` over a shared `httpx.AsyncClient` with `apikey` + user `Authorization: Bearer <token>` and validates `ProviderUser`.
* **Configuration & Code Locations:**
  * Environment templates: `src/frontend/.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`), `src/backend/.env.example` (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_ANON_KEY`).
  * Local CLI config: `src/supabase/config.toml`.
  * Frontend clients & guards: `src/frontend/src/lib/supabase.ts`, `src/frontend/src/lib/supabaseServer.ts`, `src/frontend/src/lib/accountMutation.ts`, `src/frontend/src/middleware.ts`, `src/frontend/src/app/auth/callback/route.ts`.
  * Frontend pages & state: `src/frontend/src/context/AuthContext.tsx`, `src/frontend/src/app/(auth)/sign-in/page.tsx`, `register/page.tsx`, `verify/page.tsx`, `forgot-password/page.tsx`, `reset-password/page.tsx`.
  * Backend integration: `src/backend/main.py`, `src/backend/dependencies/auth.py`.

---

#### 3.3.2. Supabase PostgreSQL & PostgREST Data API
* **Status:** Active in Code *(all 6 baseline migrations applied on shared Supabase dev project `tutorbridge-pa3-dev`)*.
* **Purpose:**
  * Provides the unified relational database across all four domains (**24 base tables**, **3 security-barrier views**, and **atomic `SECURITY DEFINER` RPCs**), anchored on `public.profiles(id)`:
    * **Auth (1 table, 1 view):** `profiles`, `public_tutor_identities`, trigger `provision_account_profile()`.
    * **Tutor (6 tables, 1 view, 4 Admin RPCs):** `tutor_applications`, `tutor_profiles`, `tutor_profile_revisions`, `tutor_credentials`, `tutor_ai_cv_generations`, `tutor_payout_accounts`, `public_tutors`, and atomic Admin review RPCs (`approve_tutor_application`, `approve_tutor_profile_revision`, `reject_tutor_application`, `reject_tutor_profile_revision`).
    * **Tuition (5 tables, 5 RPCs):** `tuition_requests`, `tuition_request_private_details`, `availability_slots`, `class_applications`, `tuition_request_events`, deferred schedule validation triggers, and lifecycle RPCs (`publish_tuition_request`, `select_tuition_candidate`, `withdraw_tuition_application`, `close_tuition_request`, `reopen_tuition_recruitment`).
    * **Managing, 30-Day Insurance & Shared X5 Email (12 tables, 1 view, 1 RPC):** `class_engagements`, `schedule_reports`, `payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `support_tickets`, `ticket_evidence`, `insurance_claims`, `arbitration_decisions`, `payouts`, `email_notifications`, `tutor_schedule_overview` (`UC-11`), and `get_released_engagement_contact()`.
* **Data Flow:**
  1. **FastAPI -> PostgREST (Active Auth/Account Read & Write Path):**
     * `GET /api/auth/me` reads `GET /rest/v1/profiles?id=eq.<uid>`.
     * `PATCH /api/account/profile` and `PATCH /api/account/role` validate requests with Pydantic (`UpdateProfileRequest`, `UpdateRoleRequest`) and execute `PATCH /rest/v1/profiles?id=eq.<uid>` under the user's Bearer JWT + PostgreSQL RLS.
  2. **Next.js Middleware -> PostgREST:** Reads `profiles.is_admin` after `getUser()` succeeds to protect `/admin/*`.
  3. **Browser -> PostgREST (Read-Only Fallback):** `AuthContext.fetchProfile` falls back to `supabase.from("profiles").select("*")` only if the local FastAPI API is offline; all account mutations execute strictly through FastAPI via `accountMutation.ts`.
* **Configuration & Code Locations:**
  * Official 6-file migration chain in `src/supabase/migrations/`:
    1. `20261116090000_create_account_profiles.sql`
    2. `20261123180000_fix_account_profiles_and_storage.sql`
    3. `20261126050000_allow_avatar_delete_policy.sql`
    4. `20261126090000_create_tutor_foundation.sql`
    5. `20261126091000_create_tuition_foundation.sql`
    6. `20261126092000_create_insurance_and_notifications_foundation.sql`
  * Schema documentation & Supabase dev evidences: [x1_shared_database_schema.md](x1_shared_database_schema.md), `src/supabase/migrations/README.md`.
  * Backend REST endpoints: `src/backend/dependencies/auth.py`, `src/backend/routers/auth.py`, `src/backend/schemas/auth.py`.

---

#### 3.3.3. Supabase Storage (3 Configured Buckets)
* **Status:** Active in Code *(live frontend upload/cleanup wired for `avatars`; private buckets `tutor-credentials` and `insurance-evidence` provisioned with RLS on Supabase dev for PA4 feature modules)*.
* **Bucket Configuration:**

| Bucket ID | Visibility | Server File Limit | Allowed MIME Types | Active Runtime Usage on `main` |
| :--- | :---: | :---: | :--- | :--- |
| `avatars` | **Public** | Client <= 2 MB *(server limit unset)* | PNG/JPEG enforced in UI | **Live upload, public URL & safe DELETE cleanup** (`AuthContext.tsx`, `accountMutation.ts`) |
| `tutor-credentials` | **Private (`public = false`)** | **10 MB** | `application/pdf`, `image/png`, `image/jpeg` | **Provisioned in DB (`X1`)**; upload UI/API pending Tutor feature branch |
| `insurance-evidence` | **Private (`public = false`)** | **10 MB** | `application/pdf`, `image/png`, `image/jpeg` | **Provisioned in DB (`X1`)**; upload UI/API pending Insurance feature branch |

* **Data Flow (`avatars` live flow):**
  1. `AvatarCropModal` exports a cropped JPEG Data URL (`src/frontend/src/app/account/settings/page.tsx`).
  2. `executeProfileUpdate` (`src/frontend/src/lib/accountMutation.ts`) validates session + generation **before** uploading to `avatars/{profile.id}/avatar_{ts}.jpg`, re-validates session after upload, then calls FastAPI `PATCH /api/account/profile`.
  3. On definitive rejection (`400`, `403`, `422`), `cleanupUploadedAvatarSafely` removes the newly uploaded object via owner-only `DELETE` RLS (`20261126050000_allow_avatar_delete_policy.sql`). On uncertain outcomes (`5xx` or network error), the uploaded object is **retained** (read-only `/api/auth/me` sync only) so a late-committing `PATCH` never leaves a broken avatar URL.
* **Configuration & Code Locations:**
  * Storage migrations: `20261123180000_fix_account_profiles_and_storage.sql`, `20261126050000_allow_avatar_delete_policy.sql`, `20261126090000_create_tutor_foundation.sql`, `20261126092000_create_insurance_and_notifications_foundation.sql`.
  * Frontend upload & cleanup: `src/frontend/src/context/AuthContext.tsx`, `src/frontend/src/lib/accountMutation.ts`, `src/frontend/src/components/ui/AvatarCropModal.tsx`.

---

#### 3.3.4. Google OAuth 2.0 (via Supabase Auth Provider)
* **Status:** Active in Code *(requires enabling Google Provider & Client ID/Secret in Supabase Project Dashboard; falls back to local demo mock only when Supabase env vars are empty)*.
* **Purpose:** One-click Google authentication and automatic population of `display_name` and `avatar_url` on initial profile creation.
* **Data Flow:** `GoogleButton` -> `supabase.auth.signInWithOAuth({ provider: "google", redirectTo: "{origin}/auth/callback?next=..." })` -> Supabase Auth redirects to Google Consent -> Google calls back to Supabase Auth (`/auth/v1/callback`, where initial sign-in fires DB trigger `provision_account_profile()` to extract `full_name`/`picture`) -> Supabase Auth redirects to Next.js `/auth/callback?code=...` -> `exchangeCodeForSession(code)` writes `@supabase/ssr` session cookies (`path=/`, `sameSite=lax`, `httpOnly=false`) and redirects to `next`.
* **Configuration & Code Locations:** `src/frontend/src/components/ui/GoogleButton.tsx`, `src/frontend/src/context/AuthContext.tsx`, `src/frontend/src/app/auth/callback/route.ts`, `src/supabase/migrations/20261123180000_fix_account_profiles_and_storage.sql`. Secrets remain exclusively in **Supabase Dashboard -> Authentication -> Providers -> Google**.

---

#### 3.3.5. Supabase Built-in Auth Mailer
* **Status:** Indirect via Supabase Auth *(no custom SMTP configured in code yet)*.
* **Purpose:** Sends 6-digit account verification OTP emails (`signUp`, `resend`) and PKCE password reset emails (`resetPasswordForEmail` -> `/auth/callback?type=recovery`).
* **Data Flow:** `Browser (AuthContext)` -> `Supabase Auth API` -> `Supabase Built-in Mailer` (Cloud) / `Inbucket` (local CLI) -> User Inbox.
* **Configuration & Code Locations:** `src/frontend/src/context/AuthContext.tsx`, `src/supabase/config.toml`.

---

### 3.4. Services Not Yet Deployed (Explicitly Marked)

The services below are **not yet wired into runtime code on `main` (`cd6a577`)**. Where provider selection is still being finalized ahead of the PA4 sprint (29/11 - 05/12/2026), candidate options are explicitly recorded below so downstream architecture documents (`B1`, `B4`, `C1`, `D1`) remain consistent and avoid premature lock-in:

| Service | Status | Related PA4 Tasks | Current State on `main` (`cd6a577`) | Target PA4 Plan & Provider Evaluation |
| :--- | :---: | :---: | :--- | :--- |
| **Cloud Hosting (Frontend & Backend Staging)** | **Not Yet Deployed** | `D1`, `D2`, `X6` | Zero deployment manifests (`wrangler.toml`, `vercel.json`, `railway.json`, or CD workflows); `.env.example` defaults to `localhost:3000` / `localhost:8000`. | Deploy public staging before 03/12/2026. Original plan listed **Cloudflare Pages** (frontend); the team is evaluating **Vercel** (Next.js 15 frontend) paired with **Vercel or Railway** (FastAPI backend) to host both tiers cleanly. Final active host(s) will be locked in `D1`/`D2` and synced here on 05/12. |
| **Google Gemini API** | **Not Yet Deployed** | `X3`, `X4` | DB history table `tutor_ai_cv_generations` is ready in `X1`, but no Gemini SDK is in `src/backend/requirements.txt`, no `GEMINI_API_KEY`, and no AI router exists yet. | Server-side FastAPI integration only (per `constitution.md`) for bounded tutoring Chatbot (`X3`) and structured Tutor CV Generator (`X4`). |
| **Transactional Email / SMTP Service** | **Not Yet Deployed** | `X5` | DB outbox `tuition_request_events` and shared deduplication table `email_notifications` are ready in `X1`, but no email provider SDK or worker exists in `src/backend/`. | Implement shared backend notification service with templates, retry/error logging, and deduplication (provider such as Resend or SMTP to be finalized in `X5`). |
| **Payment & Bank Transfer Reconciliation** | **Not Yet Deployed** | *(Insurance / UC-18)* | Financial tables (`payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `payouts`) are ready in `X1`, but no payment gateway/webhook code exists in `src/backend/`. | Original spec referenced **VietQR**; the team is evaluating **SePay** for bank-transfer webhook reconciliation into `payment_ledger` (refunds/payouts remain manual Admin-verified with private transfer proof). |
| **Cloudflare R2** *(Optional Image Offload)* | **Not Yet Deployed** | *(Future `OPS-01`)* | `tutor_credentials.storage_provider` allows `'supabase'` (default) or `'cloudflare_r2'`, with no R2 client/credentials in repo. | Keep Supabase Storage (`tutor-credentials` private bucket) as the active default in PA4; R2 remains an optional non-breaking future offload. |

---

### 3.5. Environment Variables and Configuration Map

| Template File | Variable Name | Exposure | Code Usage on `main` | Purpose |
| :--- | :--- | :---: | :---: | :--- |
| `src/frontend/.env.example` | `NEXT_PUBLIC_API_BASE_URL` | Public (Client) | Active (`AuthContext.tsx`, `getApiBaseUrl()`) | Base URL of FastAPI backend (trailing slashes stripped; default: `http://localhost:8000`). |
| `src/frontend/.env.example` | `NEXT_PUBLIC_SUPABASE_URL` | Public (Client & SSR) | Active (`supabase.ts`, `supabaseServer.ts`, `middleware.ts`, `callback/route.ts`) | Target Supabase project URL. |
| `src/frontend/.env.example` | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public (Client & SSR) | Active (`supabase.ts`, `supabaseServer.ts`, `middleware.ts`, `callback/route.ts`) | Public Supabase `anon`/`publishable` key (strictly governed by RLS). |
| `src/backend/.env.example` | `SUPABASE_URL` | Server-only | Active (`main.py`) | Base URL for backend `httpx.AsyncClient` calls to Supabase Auth and PostgREST. |
| `src/backend/.env.example` | `SUPABASE_PUBLISHABLE_KEY` | Server-only | Active (`main.py`) | Preferred Supabase API key sent in backend `apikey` header. |
| `src/backend/.env.example` | `SUPABASE_ANON_KEY` | Server-only | Active fallback (`main.py`) | Legacy fallback API key used only if `SUPABASE_PUBLISHABLE_KEY` is unset. |
| `src/backend/.env.example` | `FRONTEND_ORIGIN` | Server-only | Active (`main.py`, `parse_allowed_origins`) | Comma-separated allowed origins for FastAPI `CORSMiddleware` (default `http://localhost:3000`; fail-fast rejects `*`, missing `http(s)://`, userinfo, paths, or queries). |

---

### 3.6. Architectural & Security Findings Verified from Code

1. **Strict Least-Privilege User APIs & Isolated `service_role` Boundary:**
   * `SUPABASE_SERVICE_ROLE_KEY` was removed from `src/backend/.env.example` (PR #59). All active user-facing FastAPI endpoints execute strictly with `publishable`/`anon` `apikey` + the authenticated user's Bearer JWT so PostgreSQL RLS is always enforced.
   * Per `X1` (`20261126091000`, `20261126092000`), `service_role` grants exist in PostgreSQL solely for future isolated internal processes (outbox `tuition_request_events`, `email_notifications` worker, `reopen_tuition_recruitment`, and payment webhook reconciliation) - **never** for user-facing FastAPI CRUD endpoints.
2. **Unified Backend Write Path & Race-Safe Avatar Cleanup (`PR #59`):**
   * `AuthContext.tsx` delegates `updateProfile` and `switchMode` to `src/frontend/src/lib/accountMutation.ts`, routing writes through FastAPI (`PATCH /api/account/profile`, `PATCH /api/account/role`) with `A -> B` session-switch and generation guards.
   * Uploaded avatars in bucket `avatars` are deleted immediately **only** on definitive server rejections (`400`/`403`/`422`) and preserved on uncertain `5xx`/network failures to prevent late-commit 404 avatar breakage.
3. **Hardened Multi-Origin CORS Ready for Staging (`PR #59`):**
   * `src/backend/main.py` (`parse_allowed_origins`) parses comma-separated origins, deduplicates entries, and fails fast (`ValueError`) on wildcard `*` or malformed URLs while `allow_credentials=True` is enabled (verified by 11/11 backend unit & `OPTIONS` preflight tests).
4. **Private Storage Isolation for Sensitive Documents (`PR #63`):**
   * Both `tutor-credentials` and `insurance-evidence` are configured with `public = false`, server-enforced 10 MB file size limit, and strict MIME allowlists (`application/pdf`, `image/png`, `image/jpeg`). Note: `avatars` currently enforces its 2 MB limit in frontend UI (`account/settings/page.tsx`) and can optionally have server-side `file_size_limit`/`allowed_mime_types` tightened in `X2`.
5. **Hardened Local Demo Fallback:**
   * `src/frontend/src/middleware.ts` completely ignores simulated demo cookies (`tb_simulated_user`) whenever real Supabase environment variables are configured, ensuring fail-closed route protection on staging/production.
6. **Zero External Font CDN Dependency:**
   * All UI typography (`Bridge Sans` 400/700) is bundled locally under `src/frontend/public/fonts/`, eliminating external font network dependencies.

---

### 3.7. Final Pre-Submission Update Checklist

Before final PA4 review (`F3`) and packaging (`F4`), this document will be synchronized one final time on **05/12/2026**:

- [ ] Move **Cloud Hosting** from *Not Yet Deployed* to *Active* with finalized platform (Cloudflare Pages or Vercel + Railway), live staging Frontend/Backend URLs, deployment config files, and CORS settings (matching `D1`, `D2`, `X6`).
- [ ] Move **Google Gemini API** from *Not Yet Deployed* to *Active* with actual SDK, model name, backend endpoints, and `GEMINI_API_KEY` mapping from `X3` and `X4`.
- [ ] Move **Transactional Email / SMTP Service** from *Not Yet Deployed* to *Active* with finalized provider, env vars, and deduplication worker flow from `X5`.
- [ ] Update **Payment & Bank Reconciliation** status with actual PA4 implementation (SePay / VietQR webhook or manual Admin verification) matching Insurance code.
- [ ] Cross-check Section 2 Mermaid Data Flow Diagram and Section 3.3 Storage/RLS notes against finalized `X2`, `B4`, `C1`, and `D1` (and record any provider change from original plan in PA4 `Changes.md`).

---

## 4. C4 Model Level 1 — System Context Diagram & Explanation (`B4`)

> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

> **Scope:** System Context (C4 Model Level 1) for **TutorBridge**, covering PA1–PA4 modules and team boundaries: Authentication, Dual-Role Switching & Shared Shell (`UC-01`–`UC-06`, `UC-26` / `HOME-01` — Nguyễn Hồ Quang Hiển), Tutor Onboarding/Verification/Schedule (`UC-07`–`UC-11` — Nguyễn Trần Trọng Nhân), Tuition Request, Class Board & Search (`UC-14`, `UC-15`, `UC-16` + non-rate `UC-12`/`UC-13` extensions — Ức Nguyễn Anh Võ), Class Schedule Reporting, Payments, Insurance, Messaging, Reviews & AI CV (`UC-17a`, `UC-18`–`UC-23`, `UC-25` — Nguyễn Thúy Hiền), AI Chatbot (`UC-24` / `X3`: specification by Nguyễn Thúy Hiền, implementation by Nguyễn Trần Trọng Nhân), and Deployment/Security/Notification integrations (`X4`/`X5`).<br/>
> **Baselines & Audit Rule:**
> - **Source Audit:** Reflects the integrated Tutor, Tuition, Bookings/Insurance, and AI CV modules on `main`, with 13 SQL migrations through `20261202150000_harden_tuition_schedule_and_unit_rules.sql`. Deployment checks are recorded separately in `D2`; source integration does not verify the deployed revision.
> - **Connector Legend:** Solid connectors show implemented authentication, data, and identity paths; dashed connectors show provider adapters or cron paths awaiting live verification. Line style indicates integration status, not system boundary membership. Unverified provider activations and pending authenticated tests (live SePay webhook, shared-Supabase Tuition E2E, and authenticated `X6`) are tracked separately.

### 4.1. System Overview & Context Boundary

**TutorBridge** is a web-based tutoring marketplace and class-management platform connecting Parents/Students (**Learners**) with verified **Tutors**, overseen by **Platform Administrators**. TutorBridge separates responsibilities across clear domain boundaries:

- **Authentication & Shared Shell Domain (`Quang Hiển`):** Registration, email OTP, sign-in/Google OAuth, account settings, Dual-Role switching (`Learner Mode ↔ Tutor Mode`), and shared marketplace navigation (`UC-01`–`UC-06`, `UC-26` / `HOME-01`).
- **Tutor Domain (`Nhân`):** Onboarding, academic verification, profile revisions, base public profile `/tutors` & `/tutors/[id]`, Tutor teaching calendar (`UC-11` `/tutors/schedule`), and `UC-24` (`X3`) AI Chatbot implementation.
- **Tuition Domain (`Võ`):** Learner tuition request creation & management (`UC-14` `/requests*` with `fixed`/`flexible` official schedules), Public Class Board & Tutor application management (`UC-15` `/classes*`, `/applications`), Owner candidate queue & primary selection (`UC-16` `/requests/[id]/applications`), non-rate discovery/UI extensions on `/tutors` (`UC-12`/`UC-13`), and assigned staging smoke test **`X6`**.
- **Schedule Reporting, Payment, Insurance, Reviews & AI CV Domain (`Hiền`):** Post-selection schedule reporting (`UC-17a` `/bookings/*`), brokerage fee/deposit plans and QR/bank reconciliation (`UC-18` `VietQR` QR generation + `SePay` transfer reconciliation), 30-day insurance claims, in-app messaging, admin dispute arbitration, and verified ratings/reviews (`UC-19`–`UC-23` `/transactions/*`, `/support/*`, `/admin/disputes/*`), `UC-24` (`X3`) AI Chatbot specification, and approved-profile AI CV generation (`UC-25`/`X4`).

At **C4 Level 1 (System Context)**, the **TutorBridge system boundary includes the Next.js frontend, FastAPI backend, and the project's managed Supabase Auth, PostgreSQL/PostgREST, and Storage services**, consistent with the C1 Container Diagram. The frontend and backend run as two separate **Vercel** projects in staging. Supabase is vendor-hosted infrastructure within this logical system boundary, rather than an external business integration. Four human actor groups, an optional external cron trigger, and third-party identity, payment, AI, and transactional email providers interact with TutorBridge from outside the boundary. C1 supplies the detailed container decomposition.

---

### 4.2. C4 Level 1 — System Context Diagram

```mermaid
%%{init: {"flowchart": {"subGraphTitleMargin": {"top": 10, "bottom": 40}}}}%%
flowchart TB
    subgraph Users["Human & Operational Actors"]
        GUEST["Visitor / Guest<br/>(Unauthenticated Browser)"]
        LEARNER["Learner (Parent / Student)<br/>(active_role = learner)"]
        TUTOR["Tutor & Tutor Applicant<br/>(active_role = learner or tutor;<br/>Tutor Applicant = onboarding status)"]
        ADMIN["Platform Administrator<br/>(is_admin = true)"]
        CRON["External Cron Trigger<br/>(X-Cron-Secret — Activation Unverified)"]
    end

    subgraph TB["TutorBridge System Boundary"]
        SYS["TutorBridge Application<br/>(Next.js 15 App on Vercel tutorbridge-web +<br/>FastAPI API on Vercel tutorbridge-api)<br/>Auth/Profile (UC-01..06, UC-26), Tutor Verification & Schedule (UC-11),<br/>Tuition Requests & Search (UC-12..16), Schedule Report (UC-17a),<br/>Payments/Insurance/Reviews (UC-18..23), AI Tools (X3/X4)"]

        subgraph Supa["Supabase Managed Platform"]
            SUPA_AUTH["Supabase Auth (GoTrue) & Built-in Mailer<br/>(Email/Password, 6-Digit OTP,<br/>PKCE Recovery, JWT Session Management)"]
            SUPA_DATA["Supabase PostgreSQL, PostgREST & Storage<br/>(25 Tables, 3 Views, RLS Policies & RPCs;<br/>Buckets: avatars public 10 MB, tutor-credentials &<br/>insurance-evidence private 10 MB)"]
        end
    end

    subgraph ActiveExt["External Identity Provider"]
        GOAUTH["Google OAuth 2.0<br/>(External Identity Provider via PKCE)"]
    end

    subgraph ConfigPending["External Systems — Code Integrated / Sandbox or Pending Live Key"]
        PAY_SEPAY["SePay Bank Reconciliation<br/>(payment_provider.py + POST /api/webhooks/payments/{provider}:<br/>Reported sandbox; live webhook NOT verified)"]
        PAY_VIETQR["VietQR Transfer QR Format<br/>(VietQrPaymentView & VIETQR_* URL/payload;<br/>Reported sandbox inline SVG QR)"]
        GEMINI["Google Gemini API<br/>(X4 approved-profile CV integrated,<br/>live activation unverified; X3 not yet integrated)"]
        EMAIL_SVC["Transactional Email / SMTP Service (X5)<br/>(Outbox + notifications.py merged;<br/>Previously reported disabled;<br/>current setting unverified)"]
    end

    GUEST -->|"Browses /tutors & /classes,<br/>registers or signs in (HTTPS)"| SYS
    LEARNER -->|"Searches tutors, UC-14/16 requests &<br/>selection, disputes & claims (HTTPS)"| SYS
    TUTOR -->|"Submits credentials; verified Tutor: AI CV,<br/>UC-11/UC-15/UC-17a<br/>schedule/apply, fees & claims (HTTPS)"| SYS
    ADMIN -->|"Verifies tutors & payouts,<br/>arbitrates insurance disputes (HTTPS)"| SYS
    CRON -.->|"Periodic deadline-sweep / dispatch<br/>(Activation unverified)"| SYS

    SYS -->|"Validates JWTs, OTP, PKCE,<br/>auth emails only (HTTPS)"| SUPA_AUTH
    SYS -->|"PostgREST/RPC + RLS & Storage<br/>(Caller JWT; service_role for jobs/webhooks and<br/>120s insurance-evidence Signed URLs after User-JWT authorization)"| SUPA_DATA
    SUPA_AUTH <-->|"OAuth 2.0 consent &<br/>PKCE callback (HTTPS)"| GOAUTH

    SYS -.->|"Outbound transfer lookup reconciliation<br/>(Sandbox reported; current setting unverified)"| PAY_SEPAY
    PAY_SEPAY -.->|"Inbound webhook: POST /api/webhooks/payments/{provider}<br/>(Provider authentication; live callback NOT verified)"| SYS
    SYS -.->|"QR URL/payload format for bank transfer<br/>(Inline SVG QR in sandbox)"| PAY_VIETQR
    SYS -.->|"PII-stripped CV narrative curation X4 &<br/>search help X3 (Live activation unverified)"| GEMINI
    SYS -.->|"Dispatches outbox business alerts X5<br/>(Previously reported EMAIL_PROVIDER=disabled)"| EMAIL_SVC

    classDef actor fill:#eef4ff,stroke:#2b579a,stroke-width:1.5px,color:#111;
    classDef system fill:#1f4e79,stroke:#0f2c47,stroke-width:2px,color:#fff;
    classDef managed fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#111;
    classDef activeExt fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#111;
    classDef pendingExt fill:#fff8e1,stroke:#b26a00,stroke-width:1.5px,stroke-dasharray:5 5,color:#111;

    class GUEST,LEARNER,TUTOR,ADMIN,CRON actor;
    class SYS system;
    class SUPA_AUTH,SUPA_DATA managed;
    class GOAUTH activeExt;
    class PAY_SEPAY,PAY_VIETQR,GEMINI,EMAIL_SVC pendingExt;
```

---

### 4.3. Written Explanation of Actors & Ownership Boundaries

| Actor | Role & Privilege Boundary | Core Interactions with TutorBridge |
| :--- | :--- | :--- |
| **Visitor / Guest** | Unauthenticated user (`anon`). Cannot inspect private details, publish requests, or apply to classes. | Browses public tutor directory (`/tutors`, `/tutors/[id]`, non-rate `UC-12`/`UC-13`), public Class Board (`/classes`, `/classes/[id]`), uses public AI tutor discovery & policy Q&A (`UC-24`), registers via Email + 6-digit OTP, or signs in via Email/Password or Google OAuth 2.0. |
| **Learner (Parent / Student)** | Authenticated user (`active_role = 'learner'`). Owns only their tuition requests, private addresses, and candidate queues. | **`UC-14` (`Võ`):** creates/manages requests with `fixed`/`flexible` official schedules (`session_minutes`, `price_unit = "session"`); **`UC-16` (`Võ`):** reviews applicants & picks one primary candidate while retaining reserves; **`Hiền`:** monitors reported schedules, messages assigned tutors (`UC-20`), files claims/disputes (`/bookings/*`, `/transactions/*`), and submits verified reviews (`UC-23`). |
| **Tutor & Tutor Applicant** | Uses **Dual-Role (`Learner Mode ↔ Tutor Mode`) switching on a single account** via `active_role` (`'learner'` or `'tutor'`); **Tutor Applicant** is an onboarding status (`tutor_applications`) rather than an `active_role`. Verified status (`is_tutor = true`) is granted atomically by Admin approval RPC, unlocking Tutor Mode. | **`Nhân`:** applicants submit identity/group credentials; verified Tutors manage profile revisions and view the teaching calendar (`UC-11` `/tutors/schedule`). **`Hiền` (`UC-25`/`X4`):** only verified Tutors in Tutor Mode generate CV images from approved profile data; **`Võ`:** browses `/classes`, applies/withdraws (`UC-15` `/applications`); **`Hiền`:** reports lesson schedules (`UC-17a` `/bookings/*`), settles fees via `VietQR`/`SePay`, submits claims (`/transactions/*`). |
| **Platform Administrator** | Privileged account (`is_admin = true`), gated by Next.js `middleware.ts` and `is_current_user_admin()`. | Reviews tutor onboarding, profile revisions, and tutor suspension (`UC-09`, `Nhân`); approves payout accounts, arbitrates 30-day insurance/dispute tickets, and records manual transfer disbursements and standard deposit refunds (`UC-18`, `Hiền`). |

---

### 4.4. Written Explanation of Managed Services, External Systems & Hosting

#### 4.4.1. Managed Internal Services, External Identity & Hosting (Integrated Source & Recorded Staging Evidence)

1. **Supabase Auth (`GoTrue`) & Built-in Auth Mailer**
   - **System Boundary:** Managed service inside TutorBridge, matching C1; Google OAuth remains an external identity provider.
   - **Role:** Primary identity provider handling Email/Password sign-up, 6-digit email OTP verification, PKCE password recovery, cookie sessions (`@supabase/ssr`), and JWT verification (`GET /auth/v1/user`) for FastAPI endpoints.
   - **Boundary Note:** Built-in Supabase mailer sends **authentication emails only** (OTP/reset), not business workflow notifications.
2. **Supabase PostgreSQL, PostgREST & Storage (`tutorbridge-pa3-dev`)**
   - **System Boundary:** Managed data and storage services inside TutorBridge, matching C1.
   - **Role:** Managed DB + storage hosting **25 tables** (1 Auth, 6 Tutor, 5 Tuition, 13 Insurance/Notifications), **3 security-barrier views** (`public_tutor_identities`, `public_tutors`, `tutor_schedule_overview`), **atomic `SECURITY DEFINER` RPCs**, and **3 Storage buckets** (`avatars` public 10 MB; `tutor-credentials` and `insurance-evidence` private 10 MB).
   - **Security Boundary:** Ordinary FastAPI user/Admin, Tuition, and Tutor data access forwards caller `Bearer` JWT + publishable/anon key so RLS enforces authorization (`X2`). Server-only `service_role` use is isolated to payment webhook reconciliation, internal deadline/reconciliation and notification workers, and an explicit Storage exception: generating **120-second Signed URLs for private `insurance-evidence` objects after User-JWT authorization**. The latter is implemented by `services/privileged_supabase.py::create_signed_evidence_url`, called from authorized Support, Transactions, and Admin Disputes endpoints; it does not authorize ordinary CRUD or expose the privileged key to the browser.
   - **Storage Scope Note:** **Cloudflare R2 is not used**; Supabase Storage holds all image and private credential/evidence objects.
3. **Google OAuth 2.0**
   - **Role:** External identity provider integrated via Supabase Auth PKCE flow (`/auth/callback` → `exchangeCodeForSession`), synced into `public.profiles`.
4. **Cloud Hosting Runtime — Vercel Staging (`D1` / `B1` Evidence)**
   - **Role:** Supersedes the earlier `Cloudflare Pages / Railway` sprint draft (`docs/Changes.md` `PA4-ARCH-01`). Staging deploys as **two separate Vercel Hobby projects**: Next.js frontend `tutorbridge-web` (`https://tutorbridge-web-chi.vercel.app`, root `src/frontend`) and FastAPI backend `tutorbridge-api` (`https://tutorbridge-api-lake.vercel.app`, root `src/backend`, `APP_ENV=staging`), connected to Supabase `tutorbridge-pa3-dev`.
   - **Verification Note:** Public staging hosts `tutorbridge-web` and `tutorbridge-api`, while the Tuition module is integrated on `main`. `D2` records dated public read-only staging checks; the deployed source revision, live Supabase acceptance, and authenticated **`X6`** remain **unverified**. Self-hosted `Bridge Sans` fonts in `src/frontend/public/fonts/` avoid external font CDNs.

#### 4.4.2. Payment, AI & Email Integrations (Integrated in Source / Pending Live Verification)

5. **Payment Reconciliation (`SePay`) & Transfer QR (`VietQR`) — Module `Hiền`**
   - **Role Split:** **VietQR** supplies the bank-transfer QR format/display contract (`VietQrPaymentView`, `VIETQR_BANK_BIN`, `VIETQR_ACCOUNT_NO`), while **SePay** is the configured incoming-transfer notification and reconciliation provider (`SEPAY_API_BASE_URL`, `SEPAY_API_TOKEN`). TutorBridge initiates outbound transfer reconciliation lookups through `services/payment_provider.py`; SePay sends inbound callbacks to **`POST /api/webhooks/payments/{provider}`**, implemented in `routers/payments.py`, for provider-authenticated reconciliation and payment ledger recording.
   - **Live/Sandbox Status:** Code is integrated on `main`. Earlier deployment notes recorded `PAYMENT_PROVIDER_MODE=sandbox` (inline SVG QR without live bank webhook callbacks), and current private provider settings have not been revalidated. Live `SePay` webhook verification is **not yet completed**; outgoing refunds (`payouts`, `deposit_refunds`) remain manual Admin-confirmed transfers.
6. **Google Gemini API (`X4` AI Tutor CV Generator & `X3` AI Chatbot)**
   - **Role:** Server-only bounded LLM inference via FastAPI (never called directly from browser).
   - **Current Status:** **`X4`** (`routers/tutor_cv.py`, `services/gemini_cv.py`, PII-stripped prompts + `reserve_tutor_cv_generation` quota table) is integrated on `main`; live Gemini availability is unverified. **`X3` AI Chatbot** is specified but not mounted in the integrated API.
7. **Transactional Email / SMTP Service (`X5` — Resend / SMTP)**
   - **Role:** Sends asynchronous business alerts queued in `tuition_request_events` and deduplicated in `email_notifications`.
   - **Current Status:** `services/notifications.py` and `routers/internal_jobs.py` exist on `main`; the earlier deployment report records **`EMAIL_PROVIDER=disabled`**. Current delivery and cron activation (`X-Cron-Secret`) require operational verification.

#### 4.4.3. Alignment with B1–B3 Inventories

| Inventory | Alignment & Superseding Updates Reflected in `B4` |
| :--- | :--- |
| **`B1` (Frontend Stack)** | Direct Frontend/SSR connections to Supabase — Browser Auth SDK (`@supabase/ssr`), Next.js SSR middleware reading `profiles.is_admin`, PostgREST profile fallback reads, and browser uploads to the `avatars` Storage bucket — all operate **inside** the logical `TutorBridge` system boundary at C4 Level 1 (container-level separation is detailed in `C1`). |
| **`B2` (Backend, DB, Auth & Storage)** | FastAPI communicates with Supabase over `httpx` directly (without vendor Python SDKs), exposing 12 routers backed by 13 SQL migrations (`25` tables, `3` security-barrier views), caller User-JWT forwarding, and isolated server-only `service_role` paths. |
| **`B3` (Cloud & Third-Party Services)** | Reflects decisions that supersede the initial `B3` baseline: two separate **Vercel** projects (`tutorbridge-web` and `tutorbridge-api`) instead of Cloudflare Pages, **Supabase Storage** only (no Cloudflare R2), `13` migrations instead of `6`, and `X4`/SePay/Email code integrated on `main`. |

---

### 4.5. Runtime Integration Boundaries & Traceability

- **Document Scope vs. Live Runtime:** This B4 diagram and explanation reflect the integrated source architecture audited on 04/12/2026. Provider activation and authenticated acceptance require separate runtime evidence, and public staging checks do not yet expose the integrated Tuition routes or verify the deployed revision.
- **Open Runtime Verification Items:**
  1. **Tutor Tuition Policy:** Public tutor profiles and `UC-12`/`UC-13` search intentionally omit Tutor pricing fields and price filters; per-session tuition and uniform session duration are defined only on Learner tuition requests (`UC-14`).
  2. **Runtime Verification Pending:** Shared Supabase migration checks, authenticated Tuition and non-rate Tutor discovery acceptance, authenticated **`X6`** on Vercel, deployed revisions, live SePay webhooks, Gemini availability, and email/cron delivery.
- **Companion Architecture Docs:** [B1 - Frontend technology stack](b1_frontend_tech_stack.md), B2 - Backend, Database, Auth & Storage Inventory, [B3 - Cloud and third-party services](b3_cloud_and_third_party_services.md), C1 - Container Diagram, C2 - Tuition Component Map, [C3 - Tutor Component Map](c3_tutor_component_map.md), [C4 - Insurance Component Map](c4_insurance_component_map.md), [D1 - Deployment Diagram](d1_deployment_diagram.md), [X1 - Shared Database Schema](x1_shared_database_schema.md), and [X2 - RLS Access Control Audit](x2_rls_access_control_audit.md).
