# D1 - Deployment Diagram

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

> [!NOTE]
> **Superseded Historical Working Artifact:** Kept for historical PA4 component traceability only. For the authoritative architecture reference, see [architecture_system_context.md](architecture_system_context.md), [architecture_container_and_component.md](architecture_container_and_component.md), and [architecture_deployment.md](architecture_deployment.md).

> **Task ID:** `D1` (PA4 Part D - Deployment Architecture)  
> **Deployment Date:** 01/12/2026 *(deployed from `main` @ `5db0151` + trigger commit)*  
> **Live Staging URLs (Ready for `D2` Verification & `X8` Smoke Test):**
> - **Frontend Web (Vercel):** `https://tutorbridge-web-chi.vercel.app` (`tutorbridge-web`, Root Directory: `src/frontend`)
> - **Backend API (Vercel):** `https://tutorbridge-api-lake.vercel.app` (`tutorbridge-api`, Root Directory: `src/backend`, `APP_ENV=staging`)
> - **Supabase Managed Platform:** `https://wxiagktdwuojjbstjarr.supabase.co` (`tutorbridge-pa3-dev`)
>
> **Architecture Note:** The team evaluated Cloudflare Pages (original sprint draft) vs. Vercel and selected **Vercel Hobby (2 projects from 1 GitHub monorepo)** because Vercel natively hosts both **Next.js 15 App Router + Middleware** (`src/frontend`) and **Python FastAPI** (`src/backend`) with automatic HTTPS and GitHub CI/CD. This decision will be synced back to `B3` during the final pre-freeze pass.

---

## 1. Deployment Diagram (Mermaid)

The diagram below explicitly separates **Live Staging Infrastructure (Deployed & Connected)** from **Sandbox / Not Yet Deployed External & Production Nodes**.

```mermaid
flowchart TB
    %% Client Device
    subgraph ClientNode["Client Device (Desktop / Mobile)"]
        Browser["Web Browser<br/>(Chrome / Edge / Safari)<br/>Next.js Client Bundle, React 19 UI,<br/>PKCE Auth Cookies"]
    end

    %% LIVE STAGING INFRASTRUCTURE
    subgraph StagingEnv["LIVE STAGING ENVIRONMENT (Deployed 01/12/2026)"]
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

## 2. Deployed Nodes & Hosting Inventory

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

## 3. Environment Matrix (Local Dev vs. Staging vs. Production)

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

## 4. Handoff Checklist for `D2` & `X8` Verification (03/12/2026)

For **Ức Nguyễn Anh Võ** (`D2` — Deployment Verification & `X8` — Staging Smoke Test):
1. **Frontend reachability:** Open `https://tutorbridge-web-chi.vercel.app` and verify Landing page, `/sign-in`, `/register`, and SSR route guards (`/account/settings`, `/admin`).
2. **Backend API reachability:** Verify `https://tutorbridge-api-lake.vercel.app/docs` loads FastAPI OpenAPI docs and `GET /api/auth/me` responds with `401` when unauthenticated and `200` with a valid Bearer token.
3. **CORS & Auth flow:** Sign in with Email/Password and Google OAuth on `https://tutorbridge-web-chi.vercel.app`, confirm redirect returns cleanly to `/auth/callback`, and verify role switching (`Learner <-> Tutor`) and `/account/settings` updates persist to Supabase `tutorbridge-pa3-dev`.
4. **Feedback loop:** Report any mismatch between the live Staging deployment and this diagram under `D2` so `D1` and `B3` can be updated prior to the 04/12/2026 code freeze.
