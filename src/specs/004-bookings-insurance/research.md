# Phase 0 Research & Architectural Decisions: Managing & 30-Day Class Insurance

**Feature Directory**: `specs/004-bookings-insurance`<br>
**Branch**: `feat/managament-insurance-implement`<br>
**Date**: 2026-11-29<br>
**Author**: Nguyễn Thúy Hiền | **Reviewer**: Nguyễn Hồ Quang Hiển | **Editor**: Nguyễn Thúy Hiền

---

## 1. Existing Repository Baseline & Reuse Findings

- **Backend (`src/backend/`)**: Currently contains only `main.py`, `auth.py`, `dependencies/auth.py`, `routers/auth.py`, `schemas/auth.py`, and `tests/test_auth.py`. Dependencies are `fastapi>=0.115,<1`, `httpx>=0.28,<1`, `python-dotenv>=1,<2`, `uvicorn>=0.34,<1`, and Pydantic (via FastAPI). Tests run via `python -m unittest discover -s backend/tests` using `httpx.MockTransport`. No payment gateway SDK, email SDK, or Managing/Insurance routers exist yet (`backend/services/` has `.gitkeep` only).
- **Frontend (`src/frontend/`)**: Next.js 15.0.3, React 19, TypeScript 5.6, Tailwind CSS 3.4, `lucide-react`, `zod`, `react-hook-form`, `@hookform/resolvers`, `@supabase/ssr`, `@supabase/supabase-js`. Shared tokens (`--paper`, `--surface`, `--warm`, `--ink`, `--accent`, `--error`, `--success`, `--warning`, radii, shadows, focus ring), self-hosted `Bridge Sans` (400/700), `Header.tsx`, `navigation.ts` (`/bookings`, `/transactions`, `/admin`), `Dialog.tsx`, `Alert.tsx`, `PrivateArea.tsx`, and `SignInRequired.tsx` already exist. `frontend/src/app/bookings/` and `frontend/src/components/bookings/` contain `.gitkeep` only. `layout.tsx` does not yet mount a global `ToastHost` or skip-link `#main`, and shared `Button`/`Badge`/`Stepper`/`FormField`/`ErrorSummary`/`Toast` primitives need to be added once in `src/frontend/src/components/ui/`. Note also that `frontend/package.json` does not yet include `playwright`, and `supabase/tests/rls_x2_audit.test.mjs` relies on `NODE_PATH` pointing to `@electric-sql/pglite`.
- **Database (`src/supabase/migrations/`)**: 7 migrations (`20261116090000`–`20261128090000`) are verified via PGlite (`rls_x2_audit.test.mjs`). All 11 Insurance tables, `email_notifications`, `tutor_schedule_overview`, `get_released_engagement_contact()`, and `insurance-evidence` private bucket exist.

---

## 2. Technical Decisions

### Decision 1: Resolving Pre-Start Insurance Claims (`19-A1`) Without Fabricating Dates & Single Active Schedule Report (`17a-A6`)
- **Decision**: Introduce an additive SQL migration (`20261129110000_extend_insurance_for_prestart_and_rpcs.sql`) after Migration 7 that:
  1. Adds `claim_kind text not null default 'in_coverage' check (claim_kind in ('in_coverage', 'pre_start'))` to `public.insurance_claims`.
  2. Drops `NOT NULL` on `insurance_claims.official_start_date` and `insurance_claims.coverage_end_at`.
  3. Replaces `insurance_claims_coverage_after_start` with a composite consistency check requiring `(claim_kind = 'pre_start' AND sessions_taught = 0 AND official_start_date IS NULL AND coverage_end_at IS NULL AND start_date_source = 'none') OR (claim_kind = 'in_coverage' AND official_start_date IS NOT NULL AND coverage_end_at IS NOT NULL AND coverage_end_at >= official_start_date::timestamptz AND start_date_source <> 'none')`.
  4. Adds `start_date_source text not null default 'tutor_declared'` (`'tutor_declared' | 'trial_report' | 'admin_verified' | 'none'`) and `UNIQUE (engagement_id)` (preventing duplicate claims per engagement per `19-A4`).
  5. Adds `UNIQUE (engagement_id) WHERE status = 'submitted'` on `public.schedule_reports` so `17a-A6` (single submitted report per engagement, no unilateral resubmission) is enforced in PostgreSQL as well as FastAPI.
- **Rationale**: Satisfies `FR-019` strictly—never writing a guessed date or `assigned_at` as `official_start_date` to satisfy `NOT NULL`—while keeping all `19-A1` claims inside the unified `insurance_claims → support_tickets → arbitration_decisions → payouts` pipeline.
- **Cross-Module Impact**: Zero breaking impact on Auth, Tutor, or `UC-11` (`class_engagements.official_start_date` is already nullable; `tutor_schedule_overview` is untouched).

### Decision 2: Privilege Separation, Concurrent Admin Locking (`22-A3`), and Standalone Exception Dispositions (`18-A6` / `18-A10`)
- **Decision**:
  - **Standard User & Admin APIs** authenticate with the caller's Supabase Bearer JWT (`CurrentAccount` / `Authenticated` in `dependencies/auth.py`) and pass that JWT + `publishable`/`anon` `apikey` to PostgREST/RPCs—never using `service_role` for regular user CRUD.
  - **Atomic User & Admin RPCs** (`commit_engagement_plan`, `confirm_postpaid_continuation`, `submit_support_ticket`, `submit_insurance_claim`, `record_arbitration_decision`, `review_deposit_refund`, `resolve_payment_exception`, `complete_manual_disbursement`, `reopen_engagement_recruitment`) execute as `SECURITY DEFINER` PostgreSQL RPCs in Migration 8 with `SET search_path = ''`, explicit `auth.uid()`/role/ownership verification, `FOR UPDATE` row locking, and UUID `operation_id` idempotency across `support_tickets`, `arbitration_decisions`, `payouts`, `deposit_refunds`, `payment_exception_dispositions`, `class_engagements`, `payment_obligations`, and `payment_sessions`.
  - **Concurrent Admin Guard (`22-A3`)**: `record_arbitration_decision` locks `support_tickets` `FOR UPDATE` and rejects (`409`) if the ticket is already `resolved` or `closed`—protecting `reject`, `no_payout`, and `request_clarification` in addition to the existing partial unique index on `approve_*`.
  - **Standalone Payment Exceptions (`payment_exception_dispositions`)**: Keeps existing X1/X2 `arbitration_decisions.outcome` (`approve_insurance_refund`, `approve_deposit_refund`, `reject`, `no_payout`) and `payouts.kind` untouched while enabling Admin User-JWT disposition (`reinstate_with_learner_consent` vs. `refund_unapplied_transfer` vs. `apply_or_close_no_refund`) and manual proof completion for `late` / `underpaid` / `overpaid` / `wrong_reference` ledger entries even when no `support_tickets` row exists.
  - **Isolated `service_role` Boundary** (`backend/services/privileged_supabase.py` reading `SUPABASE_SERVICE_ROLE_KEY` only inside webhook, cron sweep, signed-URL mediation for opposing-party evidence & Tutor viewing of Admin payout `proof_storage_path`, and X5 email worker modules).
- **Rationale**: Aligns 100% with Constitution Principle I/III, X2 audit rules (`x2_rls_access_control_audit.md`), and `b3_cloud_and_third_party_services.md`.

### Decision 3: Recruitment Pause (`FR-013`) & Reopening Recruitment (`UC-16` / `22-A5`)
- **Decision**:
  - Add `recruitment_paused_at timestamptz` on `tuition_requests` (checked by `select_tuition_candidate()` and `applications_insert` RLS so paused/expired matches cannot be auto-reopened or selected without Learner confirmation per `FR-013`).
  - Add `closed_by_assignment_id uuid` on `class_applications` populated by `record_tuition_application_result()` whenever a match transitions to `assigned`.
  - **`reopen_engagement_recruitment(p_engagement_id, p_operation_id, p_learner_consent)`**:
    - For pre-assignment expiry (`FR-013`, `18-A4`, `18-A7`), clears `recruitment_paused_at` only when Learner explicitly confirms reopening and `class_engagements.status = 'cancelled'`, calling `reopen_tuition_recruitment()`.
    - For post-assignment cancellation (`22-A5`), requires recorded Learner consent, moves the terminated `assigned` application to `closed_unselected`, restores **only** reserve applications matching `closed_by_assignment_id = v_assigned_app_id AND status = 'closed_unselected'` (never `withdrawn` or earlier expired selections) back to `pending`, sets `tuition_requests.status = 'available'`, clears `recruitment_paused_at`, and emits `recruitment_reopened`.
    - When an `assigned` class terminates without Learner consent to reopen (`FR-031`), `record_arbitration_decision` closes the `assigned` application and updates `tuition_requests.status = 'cancelled'` (`closed_at = now()`) cleanly within the `SECURITY DEFINER` transaction without weakening `guard_tuition_application()` for direct client calls.
- **Rationale**: Fulfils `FR-013`, `FR-031`, and `UC-22` (`22-A5`) deterministically with zero risk of reactivating previously disqualified/expired applicants.

### Decision 4: Exact Integer `bigint` VND Math, Fixed Unequal Sessions & Final Half-Up `1,000 VND` Rounding
- **Decision**: Implement pure `Decimal` helper functions in `backend/services/money.py` (mirrored on frontend only for live preview display, always authoritative on backend):
  - `calculate_monthly_tuition_vnd(tuition_amount_vnd, tuition_unit, sessions_per_week, session_duration_minutes, fixed_slot_minutes=None) -> int`: exact integer VND (using `total_scheduled_hours_per_week * 4` when `schedule_type = 'fixed'` and `tuition_unit = 'hour'`, snapshotting `slot_durations_minutes` inside `payment_obligations.plan_snapshot`, and storing rounded average into `class_engagements.session_duration_minutes` `NOT NULL`). Baseline `tuition_per_session_vnd` derives deterministically as `monthly_tuition_vnd / (sessions_per_week * 4)` before final claim rounding, while `UC-22` Admin arbitration may apply exact taught-slot sum if unequal fixed sessions were delivered partially.
  - `round_final_vnd_to_thousand(raw_amount: Decimal) -> int`: `int((raw_amount / Decimal(1000)).quantize(Decimal("1"), rounding=ROUND_HALF_UP) * 1000)` with clamping `[0, max_bound]`.
  - Examples verified: `612,500 -> 613,000`; `100,499 -> 100,000`; `100,500 -> 101,000`.

### Decision 5: SePay Inbound Reconciliation, VietQR Presentation & Reconcile-Before-Expire Pattern
- **Decision**: Define `PaymentProviderAdapter` in `backend/services/payment_provider.py` supporting the agreed `sepay` inbound provider, a retained `vietqr` adapter mode, and `sandbox` for local deterministic tests only (blocked when `APP_ENV=production`). VietQR names the QR image/payment standard; SePay is the selected incoming-transfer reconciliation provider.
  - Webhook verifies signature/token (`PAYMENT_WEBHOOK_SECRET`), extracts `provider_transaction_id`, `reference`, `amount_vnd`, and `bank_completed_at` (evaluating `Asia/Ho_Chi_Minh` pilot dates `2026-12-01T00:00:00+07:00` <= `bank_completed_at` < `2027-02-01T00:00:00+07:00`).
  - Deadline expiry sweeps (`initial_payment_open_due_at`, `payment_due_at`, `continuation_due_at`, `return_due_at` overdue flags) **must** check `payment_ledger`, invoke `lookup_transfer_by_reference()` when uncertain, and check active `trial_dispute`/`deposit` tickets before finalizing `expired` or `cancelled`. Note that `awaiting_postpaid_fee` only cancels/forfeits once `continuation_due_at` (`first_trial_end_at + 24h`) has elapsed AND no active 15m QR or pending transfer remains (`FR-012`, `FR-014`).
- **Rationale**: Prevents false cancellations when a Tutor opens an early QR inside the 24h continuation window or while a `trial_dispute` ticket is under review.

### Decision 6: Transactional Email Integration (`X5`)
- **Decision**: Implement `backend/services/notifications.py` writing to `public.email_notifications` via `UNIQUE (source_event_type, source_event_id, recipient_id, template_key)` before dispatch, then sending via configurable provider (`EMAIL_PROVIDER=resend|smtp|disabled`). Failed deliveries record `status = 'failed'`, `attempt_count`, `last_error` and expose an idempotent retry worker (`18-A13`, `22-A6`) isolated from financial commits.

### Decision 7: Frontend Architecture, Shared Support Route & Pure CSS Motion Design
- **Decision**:
  - Mount shared UI primitives once in `src/frontend/src/components/ui/` (`Button.tsx`, `Badge.tsx`, `Card.tsx`, `FormField.tsx`, `ErrorSummary.tsx`, `Stepper.tsx`, `Accordion.tsx`, `ToastHost.tsx`) and restrained CSS motion tokens in `globals.css` (`--motion-micro: 160ms`, `--motion-panel: 240ms`, honoring `prefers-reduced-motion: reduce`).
  - Serve **Gửi yêu cầu hỗ trợ và hoàn tiền** at shared route `/support/new?engagementId=...&type=...` accessible to BOTH `Learner` (`learner` mode) and `Verified Tutor` (`tutor` mode) without colliding with `/transactions*` Tutor-only `TX-10`/`TX-11` guards (`/transactions/[engagementId]/support/new` redirects to `/support/new`), and display Learner engagement tickets on `/bookings` (`T032`).
  - Serve Admin queue & details via `/admin?view=transactions` (`GET /api/admin/transactions`), `/admin?view=disputes` (`GET /api/admin/disputes`), and `/admin/disputes/[caseId]?kind=ticket|payment_exception|deposit_refund`, keeping `/admin?view=verification` guarded as an external Tutor-module boundary.
