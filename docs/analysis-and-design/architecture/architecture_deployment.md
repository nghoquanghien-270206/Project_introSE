# Software Architecture: Deployment Diagram & Verification (PA4 Section D)

---

## 1. Deployment Diagram & Infrastructure Node Mapping (`D1`)

> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

> **Live Staging URLs (Ready for `D2` Verification & `X8` Smoke Test):**
> - **Frontend Web (Vercel):** `https://tutorbridge-web-chi.vercel.app` (`tutorbridge-web`, Root Directory: `src/frontend`)
> - **Backend API (Vercel):** `https://tutorbridge-api-lake.vercel.app` (`tutorbridge-api`, Root Directory: `src/backend`, `APP_ENV=staging`)
> - **Supabase Managed Platform:** `https://wxiagktdwuojjbstjarr.supabase.co` (`tutorbridge-pa3-dev`)
>
> **Architecture Note:** The team evaluated Cloudflare Pages (original sprint draft) vs. Vercel and selected **Vercel Hobby (2 projects from 1 GitHub monorepo)** because Vercel natively hosts both **Next.js 15 App Router + Middleware** (`src/frontend`) and **Python FastAPI** (`src/backend`) with automatic HTTPS and GitHub CI/CD. This decision will be synced back to `B3` during the final pre-freeze pass.

### 1.1. Deployment Diagram (Mermaid)

The diagram below explicitly separates **Live Staging Infrastructure (Deployed & Connected)** from **Sandbox / Not Yet Deployed External & Production Nodes**.

```mermaid
flowchart TB
    %% Client Device
    subgraph ClientNode["Client Device (Desktop / Mobile)"]
        Browser["Web Browser<br/>(Chrome / Edge / Safari)<br/>Next.js Client Bundle, React 19 UI,<br/>PKCE Auth Cookies"]
    end

    %% LIVE STAGING INFRASTRUCTURE
    subgraph StagingEnv["LIVE STAGING ENVIRONMENT"]
        direction TB

        subgraph VercelWS["Vercel Cloud - Hobby Workspace (Tutor Bridge)"]
            VercelFE["Frontend Node: tutorbridge-web<br/>URL: https://tutorbridge-web-chi.vercel.app<br/>Runtime: Next.js 15.5.29 SSR + Middleware + CDN<br/>Source: GitHub main (src/frontend)"]
            VercelBE["Backend Node: tutorbridge-api<br/>URL: https://tutorbridge-api-lake.vercel.app<br/>Runtime: Python FastAPI Serverless Functions<br/>Env: APP_ENV=staging | Source: GitHub main (src/backend)"]
        end

        subgraph SupaCloud["Supabase Cloud - Project: tutorbridge-pa3-dev"]
            SupaAuth["Supabase Auth (GoTrue)<br/>https://wxiagktdwuojjbstjarr.supabase.co/auth/v1<br/>Email/Password, 6-Digit OTP, PKCE & OAuth"]
            SupaDB["Supabase PostgreSQL 15+ & PostgREST<br/>https://wxiagktdwuojjbstjarr.supabase.co/rest/v1<br/>24+ Tables, 3 Views, Strict RLS & RPCs"]
            SupaStorage["Supabase Storage<br/>https://wxiagktdwuojjbstjarr.supabase.co/storage/v1<br/>avatars (Public 10 MB), tutor-credentials (Private 10 MB),<br/>insurance-evidence (Private 10 MB)"]
        end

        GoogleOAuth["Google Cloud OAuth 2.0<br/>(accounts.google.com)<br/>Connected to Supabase Auth Callback"]
    end

    %% NOT YET DEPLOYED / SANDBOX / PLANNED
    subgraph NotDeployed["NOT YET DEPLOYED / SANDBOX-ONLY / PLANNED"]
        direction TB
        GeminiCVNode["Google Gemini API (X4 AI Tutor CV)<br/>Code Merged on main (PR #81);<br/>Pending GEMINI_API_KEY & GEMINI_MODEL on Staging"]
        ChatbotNode["AI Chatbot Service (X3)<br/>Specs & Prototype Only;<br/>Backend API Not Yet Implemented"]
        PaymentLive["SePay / VietQR Live Gateway<br/>Staging runs PAYMENT_PROVIDER_MODE=sandbox;<br/>Live bank webhook not yet connected"]
        EmailLive["Resend / SMTP Live Service (X5)<br/>Staging runs EMAIL_PROVIDER=disabled;<br/>Live delivery pending X5 activation"]
        CronLive["External Cron Scheduler<br/>/api/internal/jobs/* ready (X-Cron-Secret);<br/>Periodic trigger not yet scheduled"]
        ProdEnv["Dedicated Production Environment<br/>& Custom Domain (tutorbridge.vn)<br/>Not Yet Provisioned"]
    end

    %% Live Connections (Solid Arrows)
    Browser -->|"HTTPS (TLS 1.3)<br/>Page Navigation & Static Assets"| VercelFE
    Browser -->|"HTTPS / JSON REST & Multipart<br/>(Bearer User-JWT, CORS allowlist)"| VercelBE
    Browser -->|"HTTPS / GoTrue API<br/>(Anon Key + PKCE)"| SupaAuth
    Browser -->|"HTTPS / PostgREST (Runtime Fallback)<br/>(User-JWT + RLS: profile read & role switch<br/>when fallback triggers)"| SupaDB
    Browser -->|"HTTPS / Storage REST<br/>(User-JWT: avatars & evidence)"| SupaStorage

    VercelFE -->|"HTTPS / PostgREST<br/>(SSR middleware.ts: profiles.is_admin)"| SupaDB
    VercelFE -->|"HTTPS / GoTrue<br/>(SSR /auth/callback PKCE exchange)"| SupaAuth

    VercelBE -->|"HTTPS / GoTrue<br/>(Verify User-JWT & email_confirmed_at)"| SupaAuth
    VercelBE -->|"HTTPS / PostgREST & RPC<br/>(User-JWT + RLS; isolated service_role)"| SupaDB
    VercelBE -->|"HTTPS / Storage API<br/>(User-JWT verify & 120s Signed URLs)"| SupaStorage

    SupaAuth <-->|"HTTPS / OAuth 2.0 PKCE<br/>(/auth/v1/callback)"| GoogleOAuth

    %% Planned / Inactive Connections (Dashed Arrows)
    VercelBE -.->|"HTTPS REST (X4 Pending API Key)"| GeminiCVNode
    VercelBE -.->|"Planned (X3 Not Yet Implemented)"| ChatbotNode
    VercelBE -.->|"HTTPS REST / Webhook (Currently Sandbox)"| PaymentLive
    VercelBE -.->|"HTTPS REST / SMTP+STARTTLS (Currently Disabled)"| EmailLive
    CronLive -.->|"HTTPS POST + X-Cron-Secret (Not Scheduled)"| VercelBE
```

---

### 1.2. Deployed Nodes & Hosting Inventory

| Deployment Node | Platform / Host | Environment | Live URL / Endpoint | Status |
| :--- | :--- | :---: | :--- | :---: |
| **Web Application (`tutorbridge-web`)** | Vercel Cloud (Hobby) | **Staging** | `https://tutorbridge-web-chi.vercel.app` | **Live & Verified** |
| **Backend API (`tutorbridge-api`)** | Vercel Cloud (Hobby) | **Staging** | `https://tutorbridge-api-lake.vercel.app` | **Live & Verified** |
| **Managed Auth, DB & Storage (`tutorbridge-pa3-dev`)** | Supabase Cloud (Free) | **Dev / Staging** | `https://wxiagktdwuojjbstjarr.supabase.co` | **Live & Verified** |
| **Google OAuth 2.0 Provider** | Google Cloud Console | **Dev & Staging** | Authorized origins: `http://localhost:3000`, `https://tutorbridge-web-chi.vercel.app` -> Callback: `.../auth/v1/callback` | **Connected** |
| **Google Gemini API (`X4` AI Tutor CV)** | Google AI Studio | **Staging** | `https://generativelanguage.googleapis.com` (merged via PR #81) | **Code Ready / Key Pending** |
| **AI Chatbot (`X3`)** | External LLM Provider (TBD) | **Staging** | Specs & prototype only; no backend API merged yet | **Not Yet Implemented** |
| **SePay / VietQR Payment Gateway** | External Payment Provider | **Staging** | `PAYMENT_PROVIDER_MODE=sandbox` (inline SVG QR) | **Sandbox Only** |
| **Resend / SMTP Email Service (`X5`)** | External Email Provider | **Staging** | `EMAIL_PROVIDER=disabled` | **Disabled / Not Connected** |
| **External Cron Scheduler** | Vercel Cron / External Trigger | **Staging** | `POST /api/internal/jobs/deadline-sweep`, `/notifications-dispatch` | **Not Scheduled Yet** |
| **Production Cluster & Custom Domain** | Vercel + Dedicated Supabase Project | **Production** | TBD | **Not Yet Deployed** |

---

### 1.3. Environment Matrix (Local Dev vs. Staging vs. Production)

| Configuration Dimension | Local Development | Staging (Live on Vercel) | Production (Planned) |
| :--- | :--- | :--- | :--- |
| **Frontend URL** | `http://localhost:3000` | `https://tutorbridge-web-chi.vercel.app` | Dedicated custom domain |
| **Backend API URL** | `http://localhost:8000` | `https://tutorbridge-api-lake.vercel.app` | Dedicated API domain |
| **Database & Auth** | Supabase `tutorbridge-pa3-dev` | Supabase `tutorbridge-pa3-dev` | Isolated Production Supabase project |
| **Transport Protocol** | HTTP (local) -> HTTPS (Supabase) | **HTTPS (TLS 1.3) end-to-end** | **HTTPS (TLS 1.3) end-to-end** |
| **`APP_ENV`** | `development` | `staging` *(blocks default webhook/cron secrets)* | `production` *(blocks sandbox payment mode & default secrets)* |
| **CORS (`FRONTEND_ORIGIN`)** | `http://localhost:3000`, `http://127.0.0.1:3000` | `http://localhost:3000,https://tutorbridge-web-chi.vercel.app` | Production frontend origin only |
| **Supabase `service_role` Key** | Optional locally; Backend `.env` only | **Backend Vercel Env only** (never exposed to Frontend) | Backend secret manager only |
| **GitHub CI/CD Trigger** | Manual local `npm run dev` / `uvicorn` | Automatic build & deploy on `main` push by Vercel owner (`nghoquanghien-270206`) | Protected release branch / tags |

---

### 1.4. Handoff Checklist for `D2` & `X8` Verification

For **Ức Nguyễn Anh Võ** (`D2` — Deployment Verification & `X8` — Staging Smoke Test):
1. **Frontend reachability:** Open `https://tutorbridge-web-chi.vercel.app` and verify Landing page, `/sign-in`, `/register`, and SSR route guards (`/account/settings`, `/admin`).
2. **Backend API reachability:** Verify `https://tutorbridge-api-lake.vercel.app/docs` loads FastAPI OpenAPI docs and `GET /api/auth/me` responds with `401` when unauthenticated and `200` with a valid Bearer token.
3. **CORS & Auth flow:** Sign in with Email/Password and Google OAuth on `https://tutorbridge-web-chi.vercel.app`, confirm redirect returns cleanly to `/auth/callback`, and verify role switching (`Learner <-> Tutor`) and `/account/settings` updates persist to Supabase `tutorbridge-pa3-dev`.
4. **Feedback loop:** Report any mismatch between the live Staging deployment and this diagram under `D2` so `D1` and `B3` can be updated prior to the 04/12/2026 code freeze.

---

## 2. Deployment Verification & Read-Only Staging Smoke Test (`D2` / `X6`)

> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

> **Verified Staging URLs:**
> - **Frontend Web (Vercel):** `https://tutorbridge-web-chi.vercel.app` (`tutorbridge-web`)
> - **Backend API (Vercel):** `https://tutorbridge-api-lake.vercel.app` (`tutorbridge-api`)
> - **Supabase Reference (via API / SSR):** `https://wxiagktdwuojjbstjarr.supabase.co` (`tutorbridge-pa3-dev` per `D1`)
>
> **Report organization:** Sections 1–4 preserve the historical 02/12/2026 observations. Section 5 records a separate 04/12/2026 public/read-only recheck after Tuition source integration. Neither source integration nor route availability establishes a deployed commit SHA.
>
> **Strict Read-Only Audit Constraints:** This audit performed **read operations only (`GET`, `OPTIONS`, and public page loads)**. It did not sign in, create accounts, send OTPs, create tuition requests, submit applications, select candidates, make payments, invoke webhooks, run migrations, or write to the shared Supabase development database. The deployed commit SHA was not inferred without access to the Vercel Dashboard.

### 2.1. Executive Summary (`D2` Review & `X6` Scope)

- **Overall `D2` / `X6` status:**
  - **D2 (Deployment Verification):** The infrastructure/configuration comparison and `8` staging screenshots (`4` historical screenshots from `02/12/2026` in Section 4 plus `4` fresh screenshots and `1` JSON log from `04/12/2026` in Section 5.1) are ready for review. Vercel availability, public OpenAPI access, web-to-API CORS, and anonymous access rejection passed the recorded checks. The deployed commit SHA, source branch, and internal environment settings remain **unverified** because Vercel Dashboard access was unavailable.
  - **X6 (Staging Smoke Test):** **Only the public/read-only portion was completed** against the staging version served at `02/12/2026 09:50–09:53 ICT`, and a follow-up public/read-only recheck at `04/12/2026 19:08 ICT` (Section 5) confirmed the same missing Tuition routes. **Authenticated E2E scenarios** and **integrated Tuition workflows** (`/classes`, `/requests*`, `/applications`, extended `/tutors`, and CORS `DELETE`) **were not verified** on staging.
- **Infrastructure, CORS & public access (`PASS`):** Both `tutorbridge-web` and `tutorbridge-api` served HTTPS through Vercel (`server: Vercel`). Browser requests from `/tutors` and `/tutors/{id}` reached `https://tutorbridge-api-lake.vercel.app/api/tutors*` directly and received `200 OK` with `Access-Control-Allow-Origin: https://tutorbridge-web-chi.vercel.app`. Responses contained `2` public tutor profiles from Supabase without private contact fields. No console errors, JavaScript exceptions, or horizontal overflow were observed in the recorded checks at `1440x900` and `390x844`.
- **Anonymous access controls (`PASS`):** All `7/7` private API endpoints tested rejected Guest requests with HTTP `401`. `/account/settings` and `/admin` returned `307` redirects. A CORS preflight from an unapproved origin (`https://evil.example.com`) returned `400` without `Access-Control-Allow-Origin`.
- **Observed routes & DOM (`NOT RUN` for integrated Tuition workflows):** `/openapi.json` (`53` paths), the `OPTIONS` method list (`GET, PATCH, POST, OPTIONS`), the DOM on `/` and `/tutors`, and HTTP `404` responses from `/classes`, `/requests*`, `/applications`, `/api/classes`, `/api/requests/mine`, and `/api/applications/mine` showed that **the observed staging deployment did not expose the Tuition routes, extended filters, or CORS `DELETE` support at the time of testing**. This is a limitation of the deployment tested, not evidence of a defect in the local Tuition implementation. Its deployed SHA and source branch were not inferred.
- **Unverified or access-blocked checks (`BLOCKED`):** Sign-in-dependent workflows (Auth/OTP/OAuth, request creation, applications, `UC-17a`, and `/admin`), the **live SePay webhook** (`PAYMENT_PROVIDER_MODE=sandbox` according to `D1`), `GEMINI_API_KEY`, `X5` email delivery, and the deployed commit SHA in the Vercel Dashboard remain unverified.

---

### 2.2. Config & Deployment Alignment vs. `D1`

The comparison below relates repository configuration (`src/frontend/next.config.mjs`, `src/backend/main.py`, and [d1_deployment_diagram.md](d1_deployment_diagram.md)) to the recorded staging observations.

| Component | Expected Configuration per `D1` & Repository | Staging Observation (`02/12/2026`) | Result |
| :--- | :--- | :--- | :---: |
| Web hosting & Next.js SSR | Vercel project `tutorbridge-web` at `https://tutorbridge-web-chi.vercel.app` | `server: Vercel` and `x-vercel-id: sin1::...` headers; SSR middleware redirects operated as observed | **PASS** |
| API hosting & OpenAPI | Vercel project `tutorbridge-api` at `https://tutorbridge-api-lake.vercel.app` | `server: Vercel`; `/docs` (`200`) and `/openapi.json` (`200`, `53` paths) were available | **PASS** |
| Frontend → Backend API target | Frontend API target: `NEXT_PUBLIC_API_BASE_URL=https://tutorbridge-api-lake.vercel.app` | Browser network trace on `/tutors` requested `.../api/tutors?limit=20&offset=0` on that host | **PASS** |
| Backend CORS allowlist (`main.py`) | Allow `https://tutorbridge-web-chi.vercel.app`; reject origins outside the allowlist | The staging origin received `200` with matching ACAO; `https://evil.example.com` received `400` without ACAO | **PASS** |
| Deployed SHA, source & Vercel environment | `D1` describes staging settings: `APP_ENV=staging`, payment `sandbox`, and email `disabled` | The observed routes/DOM did not include integrated Tuition endpoints/UI. Public HTTP responses did not disclose the Git SHA, source branch, or secret environment settings | **BLOCKED** *(SHA/source/environment)* |

---

### 2.3. Detailed `X6` Read-Only Smoke Test Results

#### 2.3.1. Backend API, OpenAPI, Security & CORS Checks (`https://tutorbridge-api-lake.vercel.app`)

| ID | Time (ICT) | URL / Endpoint | Action | Expected Result | Actual Result & Evidence | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| **API-01** | `09:50` | `GET /`, `GET /health` | Probe root/health availability | Record availability without requiring routes absent from the API contract | Both returned `404 {"detail":"Not Found"}`. The current `main.py` contract defines neither route; these responses alone do not indicate a server failure. Availability was verified through `/docs` and `/openapi.json` in `API-02` | **NOT RUN** *(no required route contract; see `API-02`)* |
| **API-02** | `09:50` | `GET /docs`, `GET /openapi.json` | Inspect Swagger UI & OpenAPI schema | HTTP `200` and a valid OpenAPI schema | `/docs`: `200 text/html`; `/openapi.json`: `200` (`Tutor Bridge API 0.1.0`, `53` paths including `auth`, `account`, `tutors`, `ai/tutor-cv`, `bookings`, `transactions`, `payments`, `support`, `admin`, `internal/jobs`, and `webhooks/payments`) | **PASS** |
| **API-03** | `09:50` | `GET /api/tutors?limit=5` | Read public tutor directory | HTTP `200`, `Cache-Control: public, max-age=30`, and no private contact or rate fields | HTTP `200`, `cache-control: public, max-age=30`, `total=2`; exactly `21` public fields (`profile_id..updated_at`), without email, phone number, or `hourly_rate_vnd` | **PASS** |
| **API-04** | `09:50` | `GET /api/tutors/12627691-f39c-47bc-a0de-5b7118c78dc7` | Read the first public tutor profile | HTTP `200` and approved public fields only | HTTP `200`, `cache-control: public, max-age=30`; exactly `21` public fields for the profile displayed as `Hiền Nguyễn` | **PASS** |
| **API-05** | `09:50–09:52` | `/api/auth/me`, `/api/tutors/me/profile`, `/api/tutors/me/schedule`, `/api/tutors/admin/queue`, `/api/bookings/overview`, `/api/transactions`, `/api/ai/tutor-cv/quota` | Send anonymous `GET` requests without a Bearer token | Reject Guest requests with `401` | All `7/7` endpoints returned `401 {"detail":"Sign in with a verified account."}` | **PASS** |
| **API-06** | `09:50` | `OPTIONS /api/tutors` with `Origin: https://tutorbridge-web-chi.vercel.app` and `Origin: https://evil.example.com` | Send approved and unapproved CORS preflights | Approved origin: `200` and matching ACAO; unapproved origin: rejection without ACAO | Staging origin: `200`, `access-control-allow-origin: https://tutorbridge-web-chi.vercel.app`, `allow-methods: GET, PATCH, POST, OPTIONS`. Unapproved origin: `400`, **no** `access-control-allow-origin` | **PASS** |
| **API-07** | `09:50` | `GET /api/classes`, `GET /api/requests/mine`, `GET /api/applications/mine`, `OPTIONS /api/auth/me (DELETE)` | Probe Tuition endpoints & CORS `DELETE` support | Record whether the required endpoints/method are available on staging | All GET requests returned `404 {"detail":"Not Found"}`; the `DELETE` preflight returned `400` (`allow-methods: GET, PATCH, POST, OPTIONS`). Tuition endpoint and CORS `DELETE` support were unavailable on the deployment tested | **NOT RUN** *(Tuition routes unavailable on staging)* |

#### 2.3.2. Frontend Browser Checks (`https://tutorbridge-web-chi.vercel.app`, Chromium CDP Read-Only)

| ID | Time (ICT) | URL / Viewport | Action | Expected Result | Actual Result & Evidence | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| **WEB-01** | `09:51` | `/` (`1440x900` & `390x844`) | Load the home page; inspect layout, navigation, console & network | HTTP `200`, no horizontal overflow or JavaScript/console errors | HTTP `200`, `mainCount=1`, `overflow=false` (`1425<=1440`, `390<=390`), `consoleErrors=[]`, `pageExceptions=[]`. Note: `GET /favicon.ico` returned `404`; observed header links targeted `/?view=tutors#market` and `/?view=classes#market`. Evidence: `d2_x6_home_1440.png` | **PASS** *(note: `favicon.ico` returned `404`)* |
| **WEB-02** | `09:51` | `/tutors` (`1440x900` & `390x844`) | Open the directory; inspect backend requests & responsive layout | Requests reach the Vercel API; profiles render without horizontal overflow or console errors | `GET https://tutorbridge-api-lake.vercel.app/api/tutors?limit=20&offset=0` returned `200` (`acao: https://tutorbridge-web-chi.vercel.app`); `2` tutors (`Hiền Nguyễn`, `nnn`) rendered, with `consoleErrors=[]`, `failedNetwork=[]`, and `overflow=false`. The observed DOM had `mainCount=2` (nested `<main>`) and `4` basic filters, without the Tuition module `grade`/`school`/`area` extensions. Evidence: `d2_x6_tutors_1440.png`, `d2_x6_tutors_390.png` | **PASS** *(nested `<main>` observed)* |
| **WEB-03** | `09:51` | `/tutors/12627691-f39c-47bc-a0de-5b7118c78dc7` (`1440x900`) | Open a public profile from the directory | Profile API returns `200`; public content renders without JavaScript errors | `GET https://tutorbridge-api-lake.vercel.app/api/tutors/12627691-f39c-47bc-a0de-5b7118c78dc7` returned `200`, `h1="Hiền Nguyễn"`, `overflow=false`, `consoleErrors=[]`; the observed DOM had `mainCount=2`. Evidence: `d2_x6_tutor_detail_1440.png` | **PASS** *(nested `<main>` observed)* |
| **WEB-04** | `09:51` | `/sign-in`, `/register` (`1440x900`) | Open authentication forms without submitting or requesting OTPs | HTTP `200`, correct forms, and no JavaScript errors | Both returned `200`, `mainCount=1`, `overflow=false`, `consoleErrors=[]`, and `failedNetwork=[]` | **PASS** |
| **WEB-05** | `09:50–09:51` | `/account/settings`, `/admin` | Navigate directly as Guest | SSR middleware blocks access with the expected redirects | `/account/settings`: `307` → `/sign-in?next=%2Faccount%2Fsettings`; `/admin`: `307` → `/` | **PASS** |
| **WEB-06** | `09:50–09:51` | `/bookings`, `/transactions`, `/tutors/schedule` | Send anonymous HTTP `GET` requests | Routes exist (`200`); authenticated authorization and business workflows are outside this check | All `3/3` routes returned HTTP `200` (**PASS for route existence only**). Client/API authorization and authenticated business workflows were not exercised in this read-only session | **PASS** *(route existence only)* |
| **WEB-07** | `09:50–09:51` | `/classes`, `/requests`, `/requests/new`, `/applications` | Probe integrated Tuition pages | Record whether the required pages are available on staging | All `4/4` routes returned HTTP `404` on Vercel (`h1="404"`). The integrated Tuition pages were unavailable on staging at the time of testing | **NOT RUN** *(Tuition routes unavailable on staging)* |

#### 2.3.3. Access-Blocked Checks / Checks Outside the Read-Only Scope (`BLOCKED`)

| ID | Check | Reason Not Executed (`BLOCKED`) |
| :--- | :--- | :--- |
| **BLK-01** | Email/password sign-in, OTP, Google OAuth `/auth/callback`, `Learner <-> Tutor` role switching, and `/account/settings` updates | Requires test accounts and authentication/write operations against shared Supabase development services, which were excluded from this read-only session |
| **BLK-02** | Authenticated Tuition E2E (`UC-14`/`UC-15`/`UC-16`, `DELETE /api/applications/{id}`), `UC-17a` (`/bookings/*`), `/transactions/*`, and `/tutors/schedule` | Requires authenticated sessions and shared development data operations. Integrated Tuition routes were also unavailable on the deployment tested (`WEB-07`/`API-07`) |
| **BLK-03** | **Live SePay webhook**, **Google Gemini API (`GEMINI_API_KEY`)**, **`X5` email**, and **exact Vercel deployment SHA/source** | `D1` reports `PAYMENT_PROVIDER_MODE=sandbox` and `EMAIL_PROVIDER=disabled`; Vercel Dashboard/secrets access was unavailable |

---

### 2.4. Screenshot Evidence

- Home page, desktop (`1440x900`): [d2_x6_home_1440.png](../../images/pa4-evidences/d2_x6_home_1440.png)
- Tutor directory, desktop (`1440x900`): [d2_x6_tutors_1440.png](../../images/pa4-evidences/d2_x6_tutors_1440.png)
- Tutor directory, mobile (`390x844`): [d2_x6_tutors_390.png](../../images/pa4-evidences/d2_x6_tutors_390.png)
- Public tutor profile, desktop (`1440x900`): [d2_x6_tutor_detail_1440.png](../../images/pa4-evidences/d2_x6_tutor_detail_1440.png)

---

### 2.5. Public Staging Recheck after Tuition Source Integration

**Observation window:** `04/12/2026 19:08:19–19:08:37 ICT`. This follow-up performed read-only `GET`, `OPTIONS`, and public browser checks only; no sign-in, OTP, write operation, payment, or webhook call was executed. The historical screenshots and results in Sections 1–4 remain preserved as recorded on `02/12/2026`.

**Result:** Public staging is reachable, but the served API schema and web routes still do not expose the integrated Tuition workflows. Authenticated `X6` and live Supabase acceptance therefore remain incomplete, and the deployed commit SHA, source branch, and private environment settings remain unverified. Once the deployment owner confirms or updates the deployed Vercel revisions, the Tuition routes and authenticated flows should be rechecked.

| Check | Actual fresh observation | Assessment |
| --- | --- | --- |
| API schema | `/openapi.json`: 200; 53 paths; no `/api/classes*`, `/api/requests*` or `/api/applications*` paths | API reachable; integrated Tuition contract absent from the served schema |
| Public Tutor directory | `/api/tutors?limit=1`: 200 with one public item | Public read succeeds; no authenticated write-flow claim |
| Tuition API routes | `/api/classes`, `/api/requests/mine`, `/api/applications/mine`: all 404 | Tuition acceptance unavailable on the deployment tested; these are not authorization-test passes |
| Approved-origin DELETE preflight | OPTIONS from the web origin: 400; ACAO matches web origin; methods `GET, PATCH, POST, OPTIONS` | DELETE support required by integrated application withdrawal is absent |
| Unapproved-origin preflight | OPTIONS from `https://evil.example.com`: 400, no ACAO | Unapproved origin rejected for the tested request |
| Homepage | `/`: 200 at 1440×900; one `main`, no overflow or page exceptions | Public page load only |
| Tutor directory | `/tutors`: 200 at 1440×900 and 390×844; two `main` landmarks, no overflow or page exceptions | Public read succeeds; nested landmarks remain observable on staging |
| Tutor detail | Public profile chosen from that run's directory: 200 at 1440×900; two `main` landmarks, no overflow or page exceptions | Public read succeeds; profile contents are data-dependent |
| Class Board | `/classes`: 404 at 1440×900 | Integrated Tuition web route unavailable on the tested deployment |
| Deployment/provider settings | No Vercel Dashboard or privileged provider inspection in this run | Deployed SHA/source, SePay live callback, Gemini availability, email delivery and scheduled jobs remain unverified |

This recheck did not re-run the seven historical anonymous private-endpoint checks, auth redirects, sign-in, or account updates; those items keep their original `02/12/2026` dates. These deployment observations alone do not establish a defect in the integrated source.

#### 2.5.1. Fresh Evidence

- [Machine-readable request/page observations](../../images/pa4-evidences/d2_refresh_20261204_results.json)
- [Homepage, desktop](../../images/pa4-evidences/d2_refresh_20261204_home.png)
- [Tutor directory, desktop](../../images/pa4-evidences/d2_refresh_20261204_tutors.png)
- [Tutor directory, mobile](../../images/pa4-evidences/d2_refresh_20261204_tutors_mobile.png)
- [Public Tutor detail, desktop](../../images/pa4-evidences/d2_refresh_20261204_tutor_detail.png)

#### 2.5.2. Discrepancies vs. `D1` & Requested Actions for Quang Hiển

1. **Staging Deployment Behind Latest `main` (`D1` §3):** `D1` states that pushes to `main` trigger automatic build and deploy, yet at `04/12/2026 19:08 ICT` (after Tuition source integration on `main`), `tutorbridge-web` still served the pre-Tuition build (`/classes` returned `404` and `/tutors` still rendered `mainCount=2` nested `<main>`), while `tutorbridge-api` still exposed `53` OpenAPI paths without `/api/classes*`, `/api/requests*`, `/api/applications*`, or CORS `DELETE`. **Action requested:** Inspect Vercel deployment/build logs for `tutorbridge-web` and `tutorbridge-api` and redeploy both projects from the latest `main`.
2. **Outdated Metadata in [d1_deployment_diagram.md](d1_deployment_diagram.md):** Update the `01/12/2026` deployment date, update `24+ Tables` to `25 Tables` (`13` SQL migrations), add `Firefox` to supported browsers (to match Vision §3.3 / NFR-13), and verify the `Next.js 15.5.29` version label against `package.json`/`package-lock.json` and `B1`.
