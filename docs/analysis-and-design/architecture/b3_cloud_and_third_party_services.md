# B3 - Cloud and Third-Party Services Inventory

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

> [!NOTE]
> **Superseded Historical Working Artifact:** Kept for historical PA4 component traceability only. For the authoritative architecture reference, see [architecture_system_context.md](architecture_system_context.md), [architecture_container_and_component.md](architecture_container_and_component.md), and [architecture_deployment.md](architecture_deployment.md).

> **Task ID:** `B3` (Part B - System Context Architecture)  
> **Baseline Date:** 28/11/2026 *(audited directly against `main` at commit `cd6a577`, incorporating PR #59 Auth/CORS hardening and PR #63 X1 shared database foundation)*  
> **Planned Final Sync:** 05/12/2026 *(final pre-submission pass after staging deployment `D1`/`D2`/`X6`, AI Chatbot `X3`, AI Tutor CV Generator `X4`, Email Notifications `X5`, and any payment webhook integration are implemented in PA4)*  
> **Audit Rule:** Only cloud platforms and external services actively wired in the repository codebase and database migrations on `main` are marked **Active in Code**. Services planned for the PA4 sprint without live runtime integration code yet are explicitly marked **Not Yet Deployed**, with candidate providers noted transparently to keep `B1`, `B4`, `C1`, and `D1` aligned.

---

## 1. Summary Inventory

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

## 2. Verified Runtime System-to-Cloud Data Flow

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

## 3. Detailed Breakdown of Active Cloud Services

### 3.1. Supabase Auth (GoTrue / PKCE / Email OTP)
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

### 3.2. Supabase PostgreSQL & PostgREST Data API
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

### 3.3. Supabase Storage (3 Configured Buckets)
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

### 3.4. Google OAuth 2.0 (via Supabase Auth Provider)
* **Status:** Active in Code *(requires enabling Google Provider & Client ID/Secret in Supabase Project Dashboard; falls back to local demo mock only when Supabase env vars are empty)*.
* **Purpose:** One-click Google authentication and automatic population of `display_name` and `avatar_url` on initial profile creation.
* **Data Flow:** `GoogleButton` -> `supabase.auth.signInWithOAuth({ provider: "google", redirectTo: "{origin}/auth/callback?next=..." })` -> Supabase Auth redirects to Google Consent -> Google calls back to Supabase Auth (`/auth/v1/callback`, where initial sign-in fires DB trigger `provision_account_profile()` to extract `full_name`/`picture`) -> Supabase Auth redirects to Next.js `/auth/callback?code=...` -> `exchangeCodeForSession(code)` writes `@supabase/ssr` session cookies (`path=/`, `sameSite=lax`, `httpOnly=false`) and redirects to `next`.
* **Configuration & Code Locations:** `src/frontend/src/components/ui/GoogleButton.tsx`, `src/frontend/src/context/AuthContext.tsx`, `src/frontend/src/app/auth/callback/route.ts`, `src/supabase/migrations/20261123180000_fix_account_profiles_and_storage.sql`. Secrets remain exclusively in **Supabase Dashboard -> Authentication -> Providers -> Google**.

---

### 3.5. Supabase Built-in Auth Mailer
* **Status:** Indirect via Supabase Auth *(no custom SMTP configured in code yet)*.
* **Purpose:** Sends 6-digit account verification OTP emails (`signUp`, `resend`) and PKCE password reset emails (`resetPasswordForEmail` -> `/auth/callback?type=recovery`).
* **Data Flow:** `Browser (AuthContext)` -> `Supabase Auth API` -> `Supabase Built-in Mailer` (Cloud) / `Inbucket` (local CLI) -> User Inbox.
* **Configuration & Code Locations:** `src/frontend/src/context/AuthContext.tsx`, `src/supabase/config.toml`.

---

## 4. Services Not Yet Deployed (Explicitly Marked)

The services below are **not yet wired into runtime code on `main` (`cd6a577`)**. Where provider selection is still being finalized ahead of the PA4 sprint (29/11 - 05/12/2026), candidate options are explicitly recorded below so downstream architecture documents (`B1`, `B4`, `C1`, `D1`) remain consistent and avoid premature lock-in:

| Service | Status | Related PA4 Tasks | Current State on `main` (`cd6a577`) | Target PA4 Plan & Provider Evaluation |
| :--- | :---: | :---: | :--- | :--- |
| **Cloud Hosting (Frontend & Backend Staging)** | **Not Yet Deployed** | `D1`, `D2`, `X6` | Zero deployment manifests (`wrangler.toml`, `vercel.json`, `railway.json`, or CD workflows); `.env.example` defaults to `localhost:3000` / `localhost:8000`. | Deploy public staging before 03/12/2026. Original plan listed **Cloudflare Pages** (frontend); the team is evaluating **Vercel** (Next.js 15 frontend) paired with **Vercel or Railway** (FastAPI backend) to host both tiers cleanly. Final active host(s) will be locked in `D1`/`D2` and synced here on 05/12. |
| **Google Gemini API** | **Not Yet Deployed** | `X3`, `X4` | DB history table `tutor_ai_cv_generations` is ready in `X1`, but no Gemini SDK is in `src/backend/requirements.txt`, no `GEMINI_API_KEY`, and no AI router exists yet. | Server-side FastAPI integration only (per `constitution.md`) for bounded tutoring Chatbot (`X3`) and structured Tutor CV Generator (`X4`). |
| **Transactional Email / SMTP Service** | **Not Yet Deployed** | `X5` | DB outbox `tuition_request_events` and shared deduplication table `email_notifications` are ready in `X1`, but no email provider SDK or worker exists in `src/backend/`. | Implement shared backend notification service with templates, retry/error logging, and deduplication (provider such as Resend or SMTP to be finalized in `X5`). |
| **Payment & Bank Transfer Reconciliation** | **Not Yet Deployed** | *(Insurance / UC-18)* | Financial tables (`payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `payouts`) are ready in `X1`, but no payment gateway/webhook code exists in `src/backend/`. | Original spec referenced **VietQR**; the team is evaluating **SePay** for bank-transfer webhook reconciliation into `payment_ledger` (refunds/payouts remain manual Admin-verified with private transfer proof). |
| **Cloudflare R2** *(Optional Image Offload)* | **Not Yet Deployed** | *(Future `OPS-01`)* | `tutor_credentials.storage_provider` allows `'supabase'` (default) or `'cloudflare_r2'`, with no R2 client/credentials in repo. | Keep Supabase Storage (`tutor-credentials` private bucket) as the active default in PA4; R2 remains an optional non-breaking future offload. |

---

## 5. Environment Variables and Configuration Map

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

## 6. Architectural & Security Findings Verified from Code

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

## 7. Final Pre-Submission Update Checklist (05/12/2026)

Before final PA4 review (`F3`) and packaging (`F4`), this document will be synchronized one final time on **05/12/2026**:

- [ ] Move **Cloud Hosting** from *Not Yet Deployed* to *Active* with finalized platform (Cloudflare Pages or Vercel + Railway), live staging Frontend/Backend URLs, deployment config files, and CORS settings (matching `D1`, `D2`, `X6`).
- [ ] Move **Google Gemini API** from *Not Yet Deployed* to *Active* with actual SDK, model name, backend endpoints, and `GEMINI_API_KEY` mapping from `X3` and `X4`.
- [ ] Move **Transactional Email / SMTP Service** from *Not Yet Deployed* to *Active* with finalized provider, env vars, and deduplication worker flow from `X5`.
- [ ] Update **Payment & Bank Reconciliation** status with actual PA4 implementation (SePay / VietQR webhook or manual Admin verification) matching Insurance code.
- [ ] Cross-check Section 2 Mermaid Data Flow Diagram and Section 3.3 Storage/RLS notes against finalized `X2`, `B4`, `C1`, and `D1` (and record any provider change from original plan in PA4 `Changes.md`).
