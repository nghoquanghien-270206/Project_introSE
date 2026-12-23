# Software Architecture: Deployment Diagram & Verification (PA5 Final — Section D)
> **Author:** Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

---

## 1. Deployment Diagram & Infrastructure Node Mapping (`D1`)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

> **Live Staging URLs (Verified under `D2` / `X6`):**
> - **Web Application (`tutorbridge-web` on Vercel):** `https://tutorbridge-web-chi.vercel.app` (Root Directory: `src/frontend`)
> - **Backend API Service (`tutorbridge-api` on Vercel):** `https://tutorbridge-api-lake.vercel.app` (Root Directory: `src/backend`, `APP_ENV=staging`)
> - **Supabase Managed Platform (`tutorbridge-pa3-dev`):** `https://wxiagktdwuojjbstjarr.supabase.co`
>
> **Architecture Note:** The team evaluated Cloudflare Pages / Railway (initial sprint draft) against Vercel and adopted **Vercel Hobby (two projects from one GitHub monorepo)** because Vercel natively hosts both **Next.js 15 App Router + SSR Middleware** (`src/frontend`) and **Python FastAPI Serverless Functions** (`src/backend`) with managed TLS 1.3 HTTPS and GitHub CI/CD. This decision is aligned with Section B ([architecture_system_context.md](architecture_system_context.md)), Section C ([architecture_container_and_component.md](architecture_container_and_component.md)), and the PA4 change logs.

### 1.1. Deployment Diagram (Mermaid)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

The deployment diagram below maps all **five containers defined in Section C (`C4 Level 2`)** — **`Web Application`**, **`Backend API Service`**, **`Supabase Auth (GoTrue)`**, **`Supabase PostgreSQL + PostgREST`**, and **`Supabase Storage`** — 1-to-1 onto their physical/cloud infrastructure nodes, separating **Live Staging Infrastructure** (solid arrows) from **Sandbox / Disabled / Planned External & Production Nodes** (dashed arrows).

```mermaid
flowchart TB
    %% Client Device
    subgraph ClientNode["Client Device (Desktop / Mobile)"]
        Browser["Web Browser<br/>(Chrome / Edge / Safari / Firefox)<br/>Next.js 15 Client Bundle, React 19.3.1 UI,<br/>PKCE Auth Cookies"]
    end

    %% LIVE STAGING INFRASTRUCTURE
    subgraph StagingEnv["LIVE STAGING ENVIRONMENT"]
        direction TB

        subgraph VercelWS["Vercel Cloud — Hobby Workspace (Tutor Bridge)"]
            VercelFE["Web Application (Vercel Node: tutorbridge-web)<br/>URL: https://tutorbridge-web-chi.vercel.app<br/>Runtime: Next.js 15.5.29 SSR + Middleware + Edge CDN<br/>37 App Router Pages + /auth/callback | Source: GitHub (src/frontend)"]
            VercelBE["Backend API Service (Vercel Node: tutorbridge-api)<br/>URL: https://tutorbridge-api-lake.vercel.app<br/>Runtime: Python 3.12+ FastAPI Serverless Functions<br/>17 Routers / 95 Endpoints | Env: APP_ENV=staging | Source: GitHub (src/backend)"]
        end

        subgraph SupaCloud["Supabase Cloud — Project: tutorbridge-pa3-dev"]
            SupaAuth["Supabase Auth (GoTrue)<br/>https://wxiagktdwuojjbstjarr.supabase.co/auth/v1<br/>Email/Password, 6-Digit OTP, PKCE, OAuth & Auth Mailer"]
            SupaDB["Supabase PostgreSQL + PostgREST<br/>https://wxiagktdwuojjbstjarr.supabase.co/rest/v1<br/>33 Base Tables, 5 Views, 29 SQL Migrations, Strict X2 RLS & RPCs"]
            SupaStorage["Supabase Storage<br/>https://wxiagktdwuojjbstjarr.supabase.co/storage/v1<br/>avatars (Public 10 MB), tutor-credentials (Private 10 MB),<br/>insurance-evidence (Private 10 MB)"]
        end

        GoogleOAuth["Google Cloud OAuth 2.0<br/>(accounts.google.com)<br/>Connected to Supabase Auth Callback"]
    end

    %% FLAG-GATED / SANDBOX / DISABLED / PLANNED NODES
    subgraph ConfigPending["FLAG-GATED / SANDBOX / DISABLED / PLANNED NODES"]
        direction TB
        GeminiNode["Google Gemini API<br/>(generativelanguage.googleapis.com)<br/>UC-24 AI Search Assistant & UC-25 AI Tutor CV (Finalized PA5);<br/>Server-Only httpx REST (GEMINI_API_KEY, GEMINI_MODEL, GEMINI_CV_FALLBACK_MODEL, GEMINI_CHAT_MODEL)"]
        PaymentLive["SePay / VietQR Payment Gateway<br/>Code Integrated (POST /api/webhooks/payments/{provider});<br/>Staging runs PAYMENT_PROVIDER_MODE=sandbox (inline SVG QR)"]
        EmailLive["Transactional Email / SMTP Service (X5)<br/>Multipart HTML + Plain-Text Outbox (notifications.py / email_notifications);<br/>Supports Gmail SMTP+STARTTLS (strict TLS) & Resend; serverless inline send via DISABLE_BACKGROUND_SWEEP=true"]
        CronLive["External Scheduler / Cron<br/>POST /api/internal/jobs/deadline-sweep & /notifications-dispatch (X-Cron-Secret);<br/>Drains pending/retryable email outbox overflow beyond inline cap"]
        ProdEnv["Dedicated Production Environment<br/>& Custom Domain (tutorbridge.vn)<br/>Planned Post-PA5"]
    end

    %% Live Connections (Solid Arrows)
    Browser -->|"HTTPS (TLS 1.3)<br/>Page Navigation & Static Assets"| VercelFE
    Browser -->|"HTTPS / JSON REST & Multipart<br/>(Bearer User-JWT / Public Discovery & Guest UC-24, CORS Allowlist)"| VercelBE
    Browser -->|"HTTPS / GoTrue API<br/>(Anon Key + PKCE)"| SupaAuth
    Browser -.->|"HTTPS / PostgREST (Runtime Fallback)<br/>(User-JWT + X2 RLS: profile read & offline role switch)"| SupaDB
    Browser -->|"HTTPS / Storage REST<br/>(User-JWT: avatars & insurance-evidence)"| SupaStorage

    VercelFE -->|"HTTPS / PostgREST<br/>(SSR middleware.ts: profiles.is_admin on /sign-in & /register)"| SupaDB
    VercelFE -->|"HTTPS / GoTrue<br/>(SSR /auth/callback PKCE exchange)"| SupaAuth

    VercelBE -->|"HTTPS / GoTrue<br/>(Verify User-JWT, email_confirmed_at & Auth Admin lookup)"| SupaAuth
    VercelBE -->|"HTTPS / PostgREST & RPC<br/>(User-JWT + X2 RLS; isolated service_role)"| SupaDB
    VercelBE -->|"HTTPS / Storage API<br/>(User-JWT tutor-credentials & 120s insurance-evidence Signed URLs)"| SupaStorage

    SupaAuth <-->|"HTTPS / OAuth 2.0 PKCE<br/>(/auth/v1/callback)"| GoogleOAuth

    %% Flag-Gated / Inactive Connections (Dashed Arrows)
    VercelBE -.->|"HTTPS REST (x-goog-api-key; Live Key Env-Dependent)"| GeminiNode
    VercelBE -.->|"HTTPS REST / Webhook (Currently Sandbox)"| PaymentLive
    VercelBE -.->|"HTTPS REST (Resend) / SMTP+STARTTLS (strict TLS; X5 multipart HTML+text)"| EmailLive
    CronLive -.->|"HTTPS POST + X-Cron-Secret (external cron drains overflow outbox)"| VercelBE
```

---

### 1.2. Deployed Nodes, Container Mapping & Protocol Inventory
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

| Infrastructure Node | Cloud Service / Hardware | Mapped Section C Container(s) / Components | Communication Protocols | Live URL / Endpoint | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **Client Device (Desktop / Mobile)** | User Browser (`Chrome`, `Edge`, `Safari`, `Firefox`) | Next.js 15 Client Bundle, React `19.3.1` UI, PKCE Auth Cookies | HTTPS (TLS 1.3) to Vercel & Supabase; JSON REST, Multipart, Storage REST | End-user device | **Active** |
| **Vercel Frontend Node (`tutorbridge-web`)** | Vercel Cloud (Hobby — Edge CDN & Serverless SSR) | **`Web Application`** (`Next.js 15.5.29`, App Router pages + `/auth/callback`, `middleware.ts`, `Inter` via `next/font/google`) | Inbound HTTPS (TLS 1.3); Outbound HTTPS to `Supabase Auth` & `Supabase PostgreSQL + PostgREST` | `https://tutorbridge-web-chi.vercel.app` | **Live & Verified** |
| **Vercel Backend Node (`tutorbridge-api`)** | Vercel Cloud (Hobby — Python Serverless Functions) | **`Backend API Service`** (`Python 3.12+` FastAPI, `17` routers, `95` endpoints, `24` services, `httpx`) | Inbound HTTPS REST/Multipart (CORS allowlist, Bearer JWT, Webhook/Cron secrets); Outbound HTTPS REST to Supabase & external APIs | `https://tutorbridge-api-lake.vercel.app` | **Live & Verified** |
| **Supabase Auth Node** | Supabase Cloud (Free — `tutorbridge-pa3-dev`) | **`Supabase Auth (GoTrue)`** (Email/Password, 6-digit OTP, PKCE recovery, OAuth 2.0, Built-in Auth Mailer) | HTTPS (`/auth/v1/*`, OAuth 2.0 PKCE with Google) | `https://wxiagktdwuojjbstjarr.supabase.co/auth/v1` | **Live & Verified** |
| **Supabase Database Node** | Supabase Cloud (Free — `tutorbridge-pa3-dev`) | **`Supabase PostgreSQL + PostgREST`** (`33` base tables, `5` views, `29` SQL migrations, `X2` RLS & RPCs) | HTTPS PostgREST (`/rest/v1/*`, `/rest/v1/rpc/*`) — zero direct SQL sockets from app nodes | `https://wxiagktdwuojjbstjarr.supabase.co/rest/v1` | **Live & Verified** |
| **Supabase Storage Node** | Supabase Cloud (Free — `tutorbridge-pa3-dev`) | **`Supabase Storage`** (`avatars` public `10 MB`; `tutor-credentials` & `insurance-evidence` private `10 MB`) | HTTPS Storage REST (`/storage/v1/*`, User-JWT & 120 s signed URLs) | `https://wxiagktdwuojjbstjarr.supabase.co/storage/v1` | **Live & Verified** |
| **Google OAuth 2.0 Provider** | Google Cloud Identity | External Identity Provider | HTTPS OAuth 2.0 / PKCE (`/auth/v1/callback`) | `https://accounts.google.com` | **Connected** |
| **Google Gemini API** | Google AI Studio | External AI Service (`UC-24` AI Search Assistant & `UC-25` AI Tutor CV — integrated in finalized PA5 codebase) | Outbound HTTPS REST (`x-goog-api-key`, `GEMINI_MODEL`, `GEMINI_CV_FALLBACK_MODEL`, `GEMINI_CHAT_MODEL`) | `https://generativelanguage.googleapis.com` | **Integrated in Code / Key Env-Dependent** |
| **SePay / VietQR Payment Gateway** | External Payment & QR Services | External Payment Reconciliation & QR Format (`POST /api/webhooks/payments/{provider}`) | HTTPS REST lookup, Webhook `POST` (`Apikey`/`Bearer`/HMAC-SHA256), `GET` QR image | `PAYMENT_PROVIDER_MODE=sandbox` (inline SVG QR) | **Sandbox Mode on Staging** |
| **Transactional Email / SMTP (`X5`)** | External Email Provider (Gmail SMTP / Resend) | Outbox Adapter (`notifications.py` / `email_notifications`) — multipart `text/plain` + minimalist left-aligned `text/html`; Auth OTP/reset runs via Supabase Auth Mailer with matching Vietnamese HTML templates | HTTPS REST (Resend) or `SMTP + STARTTLS` / `SMTPS` with verified TLS certificate validation | `EMAIL_PROVIDER=smtp` or `resend` (`disabled` locally) | **Live-Ready (`X5` Active on Staging Env)** |
| **External Scheduler / Cron** | External HTTP Cron Trigger | Operational Trigger for `POST /api/internal/jobs/deadline-sweep` & `POST /api/internal/jobs/notifications-dispatch` (drains broadcast outbox rows exceeding the `10`-email serverless inline cap & retries failed deliveries) | Inbound HTTPS `POST` with `X-Cron-Secret` (UTF-8 constant-time compare; fails closed `503` when `APP_ENV=staging\|production` or `VERCEL_ENV=production\|preview` uses empty/default/placeholder secret) | Configured via external cron trigger | **Endpoint Ready / Recommended for Overflow Drain** |
| **Production Cluster & Custom Domain** | Vercel + Isolated Production Supabase Project | Dedicated Production Deployment | End-to-end HTTPS (TLS 1.3) | Planned Post-PA5 | **Planned** |

---

### 1.3. Environment Matrix (Local Dev vs. Staging vs. Production)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

| Configuration Dimension | Local Development | Staging (Live on Vercel) | Production (Planned) |
| :--- | :--- | :--- | :--- |
| **Frontend URL** | `http://localhost:3000` | `https://tutorbridge-web-chi.vercel.app` | Dedicated custom domain |
| **Backend API URL** | `http://localhost:8000` | `https://tutorbridge-api-lake.vercel.app` | Dedicated API domain |
| **Database & Auth** | Supabase `tutorbridge-pa3-dev` / Local PGlite | Supabase `tutorbridge-pa3-dev` | Isolated Production Supabase project |
| **Database Migrations** | `29` SQL migrations (`33` public tables, `5` views verified under local PGlite X2 audit) | Shared `tutorbridge-pa3-dev` (`29`-migration chain) | Dedicated Production DB (`29` migrations) |
| **Transport Protocol** | HTTP (local) -> HTTPS (Supabase) | **HTTPS (TLS 1.3) end-to-end** | **HTTPS (TLS 1.3) end-to-end** |
| **`APP_ENV` / `VERCEL_ENV`** | `development` | `staging` *(blocks default webhook/cron secrets; `VERCEL_ENV=production\|preview` also fails closed on default/placeholder `CRON_SECRET`)* | `production` *(blocks sandbox payment mode & default secrets)* |
| **CORS (`FRONTEND_ORIGIN`)** | `http://localhost:3000,http://127.0.0.1:3000` | `http://localhost:3000,https://tutorbridge-web-chi.vercel.app` | Production frontend origin only |
| **`PAYMENT_PROVIDER_MODE`** | `sandbox` (inline SVG QR) | `sandbox` or `sepay` (inline SVG QR in sandbox; live SePay reconciliation when configured) | `sepay` (`sandbox` blocked by backend guard) |
| **`EMAIL_PROVIDER`** | `disabled` (or local `smtp` test; Auth OTP/reset via Supabase Auth) | `smtp` (Gmail SMTP+STARTTLS) or `resend` — multipart `text/plain` + minimalist left-aligned `text/html` | `resend` or `smtp` (strict TLS verification enabled) |
| **`DISABLE_BACKGROUND_SWEEP`** | `false` (in-process 60 s background sweep enabled) | `true` (Vercel Serverless: single-recipient emails send inline; broadcasts persist 100% of in-app/outbox rows first, deliver up to `10` confirmed emails inline with bounded concurrency, and drain overflow via `POST /api/internal/jobs/notifications-dispatch`) | `true` on serverless (paired with external cron calling `POST /api/internal/jobs/notifications-dispatch`) |
| **Gemini AI (`GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_CV_FALLBACK_MODEL`, `GEMINI_CHAT_MODEL`)** | Backend `.env` (optional locally) | Backend Vercel Env (server-only for `UC-24` & `UC-25` with `gemini-3.5-flash-lite` CV fallback; never exposed to Frontend) | Backend secret manager |
| **Supabase `service_role` Key** | Optional locally; Backend `.env` only | **Backend Vercel Env only** (isolated in `privileged_supabase.py`) | Backend secret manager only |
| **GitHub CI/CD Trigger** | Manual local `npm run dev` / `uvicorn` | Automatic deploy on repository push or Vercel Deploy Hooks | Protected release branch / tags |

---

### 1.4. Staging Verification Criteria (`D2` / `X6` Baseline)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

The staging verification workflow (`D2` Deployment Verification and `X6` Staging Smoke Test) evaluates the live deployment against four baseline criteria:

1. **Frontend reachability & SSR guards:** Verify `https://tutorbridge-web-chi.vercel.app` serves public routes (`/`, `/tutors`, `/classes`, `/sign-in`, `/register`) with HTTP `200` and enforces SSR redirects on protected routes (`middleware.ts` queries `profiles.is_admin` only on `/sign-in` & `/register`; unauthenticated guests redirect `/account/settings` -> `/sign-in?next=...` and `/admin` -> `/`, while signed-in non-admins on `/admin/*` reach `PrivateArea` `"Bạn không có quyền truy cập trang này"` with `0` Admin API calls).
2. **Backend API reachability & OpenAPI contract:** Verify `https://tutorbridge-api-lake.vercel.app/docs` and `/openapi.json` return HTTP `200`, public directory/class reads return `200` with zero PII/pricing leakage, and private endpoints reject anonymous requests with HTTP `401`.
3. **CORS & preflight enforcement:** Verify `OPTIONS` preflight requests (`GET`, `PATCH`, `POST`, `DELETE`, `OPTIONS`) succeed (`200`) with matching `Access-Control-Allow-Origin` for `https://tutorbridge-web-chi.vercel.app` and fail closed (`400`, no ACAO) for unapproved origins.
4. **Diagram-to-deployment parity:** Reconcile observed staging behavior and container metadata in Section 2 (`D2`) directly against Section 1 (`D1`), Section B, and Section C.

---

## 2. Deployment Verification & Read-Only Staging Smoke Test (`D2` / `X6`)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

> **Verified Staging URLs:**
> - **Frontend Web (Vercel):** `https://tutorbridge-web-chi.vercel.app` (`tutorbridge-web`)
> - **Backend API (Vercel):** `https://tutorbridge-api-lake.vercel.app` (`tutorbridge-api`)
> - **Supabase Reference (via API / SSR):** `https://wxiagktdwuojjbstjarr.supabase.co` (`tutorbridge-pa3-dev` per Section 1)
>
> **Report organization:** Sections 2.1–2.4 preserve the initial read-only staging pass and screenshots. Section 2.5 preserves the post-Tuition integration recheck and fresh evidence. Section 2.6 records the final pre-submission read-only staging recheck verifying updated Vercel deployments. Neither source integration nor route availability alone discloses a private Vercel commit SHA.
>
> **PA5 ownership, 18/12/2026:** The staging observations in Sections 2.1–2.6 are historical PA4 evidence, not a new PA5 execution. Section 2.7 reconciles the finalized PA5 source baseline and references the PA5 staging smoke report ([test_plan_and_test_cases.md](../test/test_plan_and_test_cases.md#27-uc-14--create-and-manage-tuition-requests-12-tcs)) without duplicating test execution.
>
> **Strict Read-Only Audit Constraints:** All staging audits performed **read operations only (`GET`, `OPTIONS`, and public page loads)**. They did not sign in, create accounts, send OTPs, create tuition requests, submit applications, select candidates, make payments, invoke webhooks, run migrations, or write to the shared Supabase development database.

### 2.1. Executive Summary (`D2` Review & `X6` Scope — Initial Pass)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

- **Overall initial `D2` / `X6` status:**
  - **D2 (Deployment Verification):** The infrastructure/configuration comparison and `8` staging screenshots (`4` initial screenshots in Section 2.4 plus `4` follow-up screenshots and `1` JSON log in Section 2.5.1) verify Vercel availability, public OpenAPI access, web-to-API CORS, and anonymous access rejection. Private Vercel Dashboard settings and exact deployed commit SHAs remained outside public HTTP inspection.
  - **X6 (Staging Smoke Test):** **Only the public/read-only portion was completed** during the initial pass and the Section 2.5 follow-up recheck, both of which preceded the later staging redeployment verified in Section 2.6. **Authenticated E2E scenarios** remained outside read-only scope.
- **Infrastructure, CORS & public access (`PASS`):** Both `tutorbridge-web` and `tutorbridge-api` served HTTPS through Vercel (`server: Vercel`). Browser requests from `/tutors` and `/tutors/{id}` reached `https://tutorbridge-api-lake.vercel.app/api/tutors*` directly and received `200 OK` with `Access-Control-Allow-Origin: https://tutorbridge-web-chi.vercel.app`. Responses contained `2` public tutor profiles from Supabase without private contact fields. No console errors, JavaScript exceptions, or horizontal overflow were observed at `1440x900` and `390x844`.
- **Anonymous access controls (`PASS`):** All `7/7` private API endpoints tested rejected Guest requests with HTTP `401`. `/account/settings` and `/admin` returned `307` redirects. A CORS preflight from an unapproved origin (`https://evil.example.com`) returned `400` without `Access-Control-Allow-Origin`.
- **Historical staging lag (later resolved in Section 2.6):** During the initial pass (`Sections 2.1–2.4`) and the Section 2.5 recheck, `/openapi.json` (`53` paths), `OPTIONS` (`GET, PATCH, POST, OPTIONS`), and HTTP `404` on `/classes`, `/requests*`, `/applications`, `/api/classes`, `/api/requests/mine`, and `/api/applications/mine` showed that the earlier staging build predated Tuition integration. Section 2.6 confirms that staging was subsequently updated.
- **Unverified or access-blocked checks (`BLOCKED`):** Sign-in-dependent workflows (Auth/OTP/OAuth, request creation, applications, `UC-17a`, and `/admin`), the **live SePay webhook** (`PAYMENT_PROVIDER_MODE=sandbox`), `GEMINI_API_KEY` live activation, `X5` email delivery (`EMAIL_PROVIDER=disabled`), and private Vercel Dashboard settings remain outside public read-only verification.

---

### 2.2. Config & Deployment Alignment vs. Section 1 (`D1` — Initial Pass)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

The comparison below relates repository configuration (`src/frontend/next.config.mjs`, `src/backend/main.py`, and Section 1 `D1`) to the initial staging pass observations.

| Component | Expected Configuration per Section 1 (`D1`) & Repository | Initial Staging Observation | Result |
| :--- | :--- | :--- | :---: |
| Web hosting & Next.js SSR | Vercel project `tutorbridge-web` at `https://tutorbridge-web-chi.vercel.app` | `server: Vercel` and `x-vercel-id: sin1::...` headers; SSR middleware redirects operated as observed | **PASS** |
| API hosting & OpenAPI | Vercel project `tutorbridge-api` at `https://tutorbridge-api-lake.vercel.app` | `server: Vercel`; `/docs` (`200`) and `/openapi.json` (`200`, `53` paths initially; updated in Section 2.6) were available | **PASS** |
| Frontend -> Backend API target | Frontend API target: `NEXT_PUBLIC_API_BASE_URL=https://tutorbridge-api-lake.vercel.app` | Browser network trace on `/tutors` requested `.../api/tutors` directly on that host | **PASS** |
| Backend CORS allowlist (`main.py`) | Allow `https://tutorbridge-web-chi.vercel.app`; reject origins outside the allowlist | The staging origin received `200` with matching ACAO; `https://evil.example.com` received `400` without ACAO | **PASS** |
| Deployed SHA, source & Vercel environment | Section 1 (`D1`) describes staging settings: `APP_ENV=staging`, payment `sandbox`, and email `disabled` | Public HTTP responses do not disclose private Git SHAs, source branches, or secret environment variables | **BLOCKED** *(SHA/source/environment)* |

---

### 2.3. Detailed `X6` Read-Only Smoke Test Results (Initial Pass)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

#### 2.3.1. Backend API, OpenAPI, Security & CORS Checks (`https://tutorbridge-api-lake.vercel.app`)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

| ID | Window (ICT) | URL / Endpoint | Action | Expected Result | Actual Result & Evidence | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| **API-01** | `09:50` | `GET /`, `GET /health` | Probe root/health availability | Record availability without requiring routes absent from the API contract | Both returned `404 {"detail":"Not Found"}`. `main.py` defines neither route; server availability was verified via `/docs` and `/openapi.json` in `API-02` | **NOT RUN** *(no route contract; see `API-02`)* |
| **API-02** | `09:50` | `GET /docs`, `GET /openapi.json` | Inspect Swagger UI & OpenAPI schema | HTTP `200` and a valid OpenAPI schema | `/docs`: `200 text/html`; `/openapi.json`: `200` (`Tutor Bridge API 0.1.0`, `53` paths at initial pass; see Section 2.6 for updated deployment) | **PASS** |
| **API-03** | `09:50` | `GET /api/tutors?limit=5` | Read public tutor directory | HTTP `200`, `Cache-Control: public, max-age=30`, and no private contact or rate fields | HTTP `200`, `cache-control: public, max-age=30`, `total=2`; exactly `21` public fields (`profile_id..updated_at`), without email, phone number, or `hourly_rate_vnd` | **PASS** |
| **API-04** | `09:50` | `GET /api/tutors/12627691-f39c-47bc-a0de-5b7118c78dc7` | Read the first public tutor profile | HTTP `200` and approved public fields only | HTTP `200`, `cache-control: public, max-age=30`; exactly `21` public fields for the profile displayed as `Hiền Nguyễn` | **PASS** |
| **API-05** | `09:50–09:52` | `/api/auth/me`, `/api/tutors/me/profile`, `/api/tutors/me/schedule`, `/api/tutors/admin/queue`, `/api/bookings/overview`, `/api/transactions`, `/api/ai/tutor-cv/quota` | Send anonymous `GET` requests without a Bearer token | Reject Guest requests with `401` | All `7/7` endpoints returned `401 {"detail":"Sign in with a verified account."}` | **PASS** |
| **API-06** | `09:50` | `OPTIONS /api/tutors` with `Origin: https://tutorbridge-web-chi.vercel.app` and `Origin: https://evil.example.com` | Send approved and unapproved CORS preflights | Approved origin: `200` and matching ACAO; unapproved origin: rejection without ACAO | Staging origin: `200`, `access-control-allow-origin: https://tutorbridge-web-chi.vercel.app`, `allow-methods: GET, PATCH, POST, OPTIONS`. Unapproved origin: `400`, **no** `access-control-allow-origin` | **PASS** |
| **API-07** | `09:50` | `GET /api/classes`, `GET /api/requests/mine`, `GET /api/applications/mine`, `OPTIONS /api/auth/me (DELETE)` | Probe Tuition endpoints & CORS `DELETE` support | Record whether the required endpoints/method are available on staging | All GET requests returned `404` and `DELETE` preflight returned `400` on the initial pre-Tuition build *(subsequently verified `200 OK` in Section 2.6)* | **NOT RUN** *(pre-Tuition build; resolved in §2.6)* |

#### 2.3.2. Frontend Browser Checks (`https://tutorbridge-web-chi.vercel.app`, Chromium CDP Read-Only)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

| ID | Window (ICT) | URL / Viewport | Action | Expected Result | Actual Result & Evidence | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| **WEB-01** | `09:51` | `/` (`1440x900` & `390x844`) | Load the home page; inspect layout, navigation, console & network | HTTP `200`, no horizontal overflow or JavaScript/console errors | HTTP `200`, `mainCount=1`, `overflow=false` (`1425<=1440`, `390<=390`), `consoleErrors=[]`, `pageExceptions=[]`. Note: `GET /favicon.ico` returned `404`. Evidence: `d2_x6_home_1440.png` | **PASS** *(note: `favicon.ico` returned `404`)* |
| **WEB-02** | `09:51` | `/tutors` (`1440x900` & `390x844`) | Open the directory; inspect backend requests & responsive layout | Requests reach the Vercel API; profiles render without horizontal overflow or console errors | `GET https://tutorbridge-api-lake.vercel.app/api/tutors?limit=20&offset=0` returned `200` (`acao: https://tutorbridge-web-chi.vercel.app`); `2` tutors rendered with `consoleErrors=[]`, `failedNetwork=[]`, and `overflow=false`. Initial pre-Tuition DOM had `mainCount=2`. Evidence: `d2_x6_tutors_1440.png`, `d2_x6_tutors_390.png` | **PASS** *(pre-Tuition nested `<main>` observed)* |
| **WEB-03** | `09:51` | `/tutors/12627691-f39c-47bc-a0de-5b7118c78dc7` (`1440x900`) | Open a public profile from the directory | Profile API returns `200`; public content renders without JavaScript errors | `GET .../api/tutors/12627691-f39c-47bc-a0de-5b7118c78dc7` returned `200`, `h1="Hiền Nguyễn"`, `overflow=false`, `consoleErrors=[]`. Evidence: `d2_x6_tutor_detail_1440.png` | **PASS** *(pre-Tuition nested `<main>` observed)* |
| **WEB-04** | `09:51` | `/sign-in`, `/register` (`1440x900`) | Open authentication forms without submitting or requesting OTPs | HTTP `200`, correct forms, and no JavaScript errors | Both returned `200`, `mainCount=1`, `overflow=false`, `consoleErrors=[]`, and `failedNetwork=[]` | **PASS** |
| **WEB-05** | `09:50–09:51` | `/account/settings`, `/admin` | Navigate directly as Guest | SSR middleware blocks access with the expected redirects | `/account/settings`: `307` -> `/sign-in?next=%2Faccount%2Fsettings`; `/admin`: `307` -> `/` | **PASS** |
| **WEB-06** | `09:50–09:51` | `/bookings`, `/transactions`, `/tutors/schedule` | Send anonymous HTTP `GET` requests | Routes exist (`200`); authenticated authorization is outside read-only check | All `3/3` routes returned HTTP `200` (**PASS for route existence only**) | **PASS** *(route existence only)* |
| **WEB-07** | `09:50–09:51` | `/classes`, `/requests`, `/requests/new`, `/applications` | Probe integrated Tuition pages | Record whether the required pages are available on staging | All `4/4` routes returned HTTP `404` on the initial pre-Tuition build *(subsequently verified `200 OK` in Section 2.6)* | **NOT RUN** *(pre-Tuition build; resolved in §2.6)* |

#### 2.3.3. Access-Blocked Checks / Checks Outside the Read-Only Scope (`BLOCKED`)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

| ID | Check | Reason Not Executed (`BLOCKED`) |
| :--- | :--- | :--- |
| **BLK-01** | Email/password sign-in, OTP, Google OAuth `/auth/callback`, `Learner <-> Tutor` role switching, and `/account/settings` updates | Requires test accounts and authentication/write operations against shared Supabase development services, excluded from read-only sessions |
| **BLK-02** | Authenticated Tuition E2E (`UC-14`/`UC-15`/`UC-16`, `DELETE /api/applications/{id}`), `UC-17a` (`/bookings/*`), `/transactions/*`, and `/tutors/schedule` | Requires authenticated sessions and shared development data operations |
| **BLK-03** | **Live SePay webhook**, **Google Gemini API (`GEMINI_API_KEY`)**, **`X5` email**, and **exact Vercel deployment SHA/source** | Section 1 (`D1`) runs `PAYMENT_PROVIDER_MODE=sandbox` and `EMAIL_PROVIDER=disabled`; private Vercel Dashboard secrets are outside public inspection |

---

### 2.4. Initial Pass Screenshot Evidence
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

- Home page, desktop (`1440x900`): [d2_x6_home_1440.png](../images/pa4-evidences/d2_x6_home_1440.png)
- Tutor directory, desktop (`1440x900`): [d2_x6_tutors_1440.png](../images/pa4-evidences/d2_x6_tutors_1440.png)
- Tutor directory, mobile (`390x844`): [d2_x6_tutors_390.png](../images/pa4-evidences/d2_x6_tutors_390.png)
- Public tutor profile, desktop (`1440x900`): [d2_x6_tutor_detail_1440.png](../images/pa4-evidences/d2_x6_tutor_detail_1440.png)

---

### 2.5. Post-Tuition Integration Read-Only Recheck (Intermediate Pass)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

**Observation window:** `19:08:19–19:08:37 ICT` (read-only `GET`, `OPTIONS`, and public browser checks immediately after Tuition source integration on `main`, prior to staging redeployment). Historical screenshots and results in Sections 2.1–2.4 remain preserved above.

**Result:** Public staging remained reachable, while the previously deployed build still served `53` OpenAPI paths without `/api/classes*`, `/classes`, or CORS `DELETE`. These discrepancies were resolved by subsequent staging redeployment verified in Section 2.6.

| Check | Intermediate Staging Observation | Assessment |
| :--- | :--- | :--- |
| API schema | `/openapi.json`: `200`; `53` paths; no `/api/classes*`, `/api/requests*`, or `/api/applications*` | API reachable; served build predated Tuition merge |
| Public Tutor directory | `/api/tutors?limit=1`: `200` with one public item | Public read succeeds |
| Tuition API routes | `/api/classes`, `/api/requests/mine`, `/api/applications/mine`: all `404` | Unavailable on pre-redeploy build *(resolved in §2.6)* |
| Approved-origin `DELETE` preflight | `OPTIONS` from web origin: `400`; methods `GET, PATCH, POST, OPTIONS` | `DELETE` absent on pre-redeploy build *(resolved in §2.6)* |
| Unapproved-origin preflight | `OPTIONS` from `https://evil.example.com`: `400`, no ACAO | Unapproved origin rejected |
| Homepage, Tutor directory & detail | `/`, `/tutors`, `/tutors/{id}`: all `200` with no overflow or console errors | Public page loads succeed |
| Class Board | `/classes`: `404` | Unavailable on pre-redeploy build *(resolved in §2.6)* |
| Deployment/provider settings | No Vercel Dashboard or privileged provider inspection | Private env settings remain outside read-only scope |

#### 2.5.1. Intermediate Recheck Evidence
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

- [Machine-readable request/page observations](../images/pa4-evidences/d2_refresh_20261204_results.json)
- [Homepage, desktop](../images/pa4-evidences/d2_refresh_20261204_home.png)
- [Tutor directory, desktop](../images/pa4-evidences/d2_refresh_20261204_tutors.png)
- [Tutor directory, mobile](../images/pa4-evidences/d2_refresh_20261204_tutors_mobile.png)
- [Public Tutor detail, desktop](../images/pa4-evidences/d2_refresh_20261204_tutor_detail.png)

#### 2.5.2. Resolution of Intermediate Discrepancies
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

1. **Staging Redeployment (`Section 1.3`):** Both Vercel projects (`tutorbridge-web` and `tutorbridge-api`) were subsequently redeployed from `main`, resolving the `404` Tuition routes and enabling CORS `DELETE` as verified in Section 2.6.
2. **Synchronization of Section 1 (`D1`) Metadata:** Section 1 (`D1`) matches the PA5 baseline across `Chrome / Edge / Safari / Firefox`, `Next.js 15.5.29` (`Inter` typography), **`33` Base Tables / `5` Views / `29` SQL Migrations**, unified **Google Gemini API** (`UC-24` & `UC-25`), `SePay / VietQR`, and dual-channel notifications (`user_notifications` + `X5` outbox).

---

### 2.6. Final Pre-Submission Read-Only Staging Recheck
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

**Scope:** Strictly read-only HTTP `GET` and `OPTIONS` verification against live staging following post-merge redeployment (no sign-in, writes, payments, or webhook invocations). Historical passes in Sections 2.1–2.5 remain preserved above.

| Check | Final Live Staging Observation | Status |
| :--- | :--- | :---: |
| API OpenAPI schema (`GET /openapi.json`) | HTTP `200`; expanded from `53` paths to **`67` paths (`69` operations)** — exposing `/api/classes`, `/api/requests`, `/api/requests/admin/queue`, `/api/applications/mine`, and `/api/ai/assistant` (`UC-24`) | **PASS** *(redeploy triggered to publish final `7` `UC-09.2` operations -> `76` total)* |
| Public Tuition & Tutor reads (`GET /api/classes`, `GET /api/tutors`) | Both returned HTTP `200` with live Supabase public records and zero private contact or pricing fields | **PASS** |
| Approved-origin `DELETE` preflight (`OPTIONS`) | HTTP `200` with matching `Access-Control-Allow-Origin` and `GET, PATCH, POST, DELETE, OPTIONS` | **PASS** |
| Integrated Tuition & public frontend pages (`/`, `/tutors`, `/classes`, `/requests`, `/applications`) | All `5/5` routes returned HTTP `200` on `https://tutorbridge-web-chi.vercel.app` (resolving prior `404` discrepancies) | **PASS** |
| Authenticated E2E, live SePay webhook, Gemini live key & `X5` email | Out of read-only scope (`PAYMENT_PROVIDER_MODE=sandbox`, `EMAIL_PROVIDER=disabled` in PA4 runtime) | **BLOCKED / DEFERRED** |

### 2.7. PA5 Source-to-Deployment Reconciliation — 18/12/2026
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

**Source & Staging baseline:** Finalized PA5 codebase (incorporating Direct Registration `#24`, Withdrawn Reapply `#25`, `paginate_public_classes_rpc` `#26`, `chat_inbox_preferences` `#27`, `flexible_tutor_profile_and_multi_experience` `#28`, `preserve_reviewer_role_prefix_masking` `#29`, Auth/Email Polish Spec Kit `009`, and finalized UI fixes for `DEF-AV-05`, select-only primary subject, and raw UUID cleanup). Deployment owner Quang Hiển confirmed staging (`tutorbridge-web` and `tutorbridge-api`) running the PA5 release with Supabase `tutorbridge-pa3-dev` migrated through all **`29` SQL migrations (`#1`–`#29`, confirmed `18/12/2026`)**. This section reconciles the source inventory and references the finalized PA5 X6 results without duplicating test execution.

| Area | Finalized PA5 Source Contract | Evidence owner and current status |
| :--- | :--- | :--- |
| API inventory | `17` mounted FastAPI routers, `95` HTTP endpoints (Tuition routers: `7` request, `6` class, `2` application; Messages router: `5` incl. inbox preference/delete) | Reconciled against live staging `/openapi.json` (`89` paths / `95` operations); `X6-01` **Pass** (confirmed by deployment owner Quang Hiển) |
| Database & storage | Ordered source chain through Migration `#29`; `33` RLS-protected public base tables, `5` public views (`4` security-barrier: `public_tutor_identities`, `public_tutor_reviews`, `public_tutors`, `tutor_schedule_overview`; `1` security-invoker: `class_message_inbox`), and `3` Storage buckets | Deployment owner Quang Hiển confirmed `tutorbridge-pa3-dev` migrated through all `29` SQL migrations (`#1`–`#29`, confirmed `18/12/2026`); authenticated end-to-end Tuition DB behavior verified in the PA5 Tuition/X6 test suite |
| Public recruitment & pagination | Admin-only selection, one active chosen candidate, pending reserves, atomic engagement provisioning (`#17`), and PostgreSQL-paginated Class Board (`#26`, `public.list_public_classes`, `page_size=12`) | Verified live on staging (`X6-05` & `17/12/2026` `#26` pagination pass: `50` open classes across `5` pages, `12` cards/page, `0` overlap, reload persistence, filter reset); selected does not mean paid/Assigned |
| Direct registration | Private owner/target/Admin visibility, seven-day target response, `direct-accept`/`direct-decline`, ordinary apply/Admin-selection exclusion (`#24`) | Verified live on staging & PGlite (`TC-UC14-10`, `TC-UC15-09/10`, `TC-UC16-01/07`, including live `17/12/2026` `direct-decline` & `direct_booking_invite` Bell check) |
| Reapplication | Eligible Withdrawn application returns to Pending through `reapply_tuition_application`, preserving uniqueness (`#25`) | Verified live on staging & PGlite (`TC-UC15-07/08`, `TC-UC16-10`, `X6-06` 2-browser live reapply & 10s Admin polling) |
| Providers & background operations | `28` notification templates (`24` dual-channel In-App Bell + X5 multipart HTML+plain-text Email + `4` In-App-only for chat/ratings; Learner/Tutor/Account only, zero Admin alert emails), `EMAIL_PROVIDER=smtp` (Gmail SMTP+STARTTLS / Resend adapter, `DISABLE_BACKGROUND_SWEEP=true`), `PAYMENT_PROVIDER_MODE=sepay` (SePay/VietQR), live Gemini AI (`UC-24`/`UC-25`), `9` Spec Kits (`001`–`009` incl. Vietnamese `authErrors.ts`) | Staging provider modes confirmed by Quang Hiển (`16–17/12/2026`); live payment webhook, X5 inbox acceptance, Gemini quotas, and external cron scheduling remain verified by their assigned owners (Hiển / Hiền / Nhân) |

**PA5 X6 staging observation reference (16–17/12/2026 — consumed from the finalized test report without duplicating tests):** Live staging browser, read-only CLI, and Vitest/PGlite verification against `https://tutorbridge-web-chi.vercel.app` and `https://tutorbridge-api-lake.vercel.app` completed **`35/35` focus core E3 cases (`UC-14`–`UC-16`: `12` + `11` + `12`) Pass (`0 Fail`, `0 Blocked`; `UC-12`/`UC-13` covered by UI execution & Vitest)** and **`8/8` X6 staging smoke checks Pass (`0 Fail`, `0 Blocked`)** (**`43/43` Pass** total in [test_plan_and_test_cases.md](../test/test_plan_and_test_cases.md#27-uc-14--create-and-manage-tuition-requests-12-tcs), with **`5` Closed defects `DEF-AV-01`–`05` and `0` Open defects**): **`X6-01`** (deployment owner confirmed finalized PA5 release / Migration `#27` matching `/openapi.json` `89` paths / `95` operations), **`X6-02`** (public routes HTTP `200`, `0` blocking JS errors, plus `17/12/2026` `#26` Class Board pagination check: `50` open classes across `Trang 1 / 5`..`Trang 2 / 5`, `12` distinct cards/page, `0` overlapping IDs, reload persistence on `/classes?page=2`, and `Toán` resetting to `Trang 1 / 2`), **`X6-03`** (staging web calls staging API with `0` `localhost` calls / zero `service_role` leak; CLI `OPTIONS` preflight allowed `https://tutorbridge-web-chi.vercel.app` `HTTP 200` and rejected `https://evil.example.com` `HTTP 400` without `ACAO`), **`X6-04`** (Guest redirects, Learner/Tutor/Admin sign-in, dual-role switching, non-Admin `/admin` denial, unverified `TX` `403`), **`X6-05`** (end-to-end public request -> `T1`/`T2` apply -> Admin select `T1` -> `selected` with 24h payment deadline & selected-tutor Bell alert while `T2` stayed silent `Pending` reserve and `released_contact: null`; followed `17/12/2026` by live 24h-expiry pause, `DEF-AV-02` Vietnamese pause-reason retest, Learner-consented reopen preserving `T2`, and post-test cleanup), **`X6-06`** (2-browser live Migration `#25` withdrawn reapply preserving single application row + 10s Admin polling banner detecting both `+1 ứng viên` and same-count `Withdrawn -> Pending` drift without DOM overwrite, modal-open polling pause, plus live HTTP `409` stale-withdrawal & 2-Admin concurrent-race rejection), **`X6-07`** (`0px` horizontal overflow & clean `Tab` keyboard focus across all 5 Tuition routes at `1440×900`, `390×844`, and `720×450` 200% zoom layout; `DEF-AV-05` Admin selection card pill wrap fixed in `AdminCandidateSelectionPortal.tsx`, verified via Vitest regression suite, and re-verified live on staging `17/12/2026` with exact top-right badge alignment and `0px` overflow at `1440×900` and `720×450` alongside the live select-only primary subject dropdown on `/requests/new` and clean UUID-free selection/application cards), and **`X6-08`** (`17/12/2026` read-only Learner verification of active `Assigned` engagement `REQ-9A805C`: unlocked `/messages` chat thread with active composer alongside cancelled threads displaying `"Lớp đã hủy · Đã xóa chat"`, and unlocked `/bookings/{id}/review` displaying `"Đang mở đánh giá"`, 1–5 star rating controls, 30-day window through `06/01/2027`, 7-day edit window, and masked preview `"Ức N*** A*** V***"`, paired with non-Assigned gating and Migration `#24` direct acceptance/decline). The [local automated evidence](../test/test_plan_and_test_cases.md) supplements that work and does not certify authenticated E2E. No separate PA4 E2E task is created.
