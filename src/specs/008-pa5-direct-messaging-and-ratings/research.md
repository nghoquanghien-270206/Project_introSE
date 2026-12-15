# Technical Research: PA5 Wave 008 — Direct In-App Messaging (`UC-20`) & Verified Rating, Review & Featured Tutor (`UC-23`)

**Feature**: `008-pa5-direct-messaging-and-ratings` | **Date**: 2026-12-10

---

## 1. Existing Codebase Baseline Audit

### Database (`src/supabase/migrations/`)
- **Current migration count**: `22` forward-only SQL migrations (`#1`–`#22`). Migration `#23` (`20261212120000_add_direct_messaging_and_ratings.sql`) is already explicitly reserved for `T5-08` (`UC-20` & `UC-23`) in `src/supabase/migrations/README.md` and `docs/management/project_plan.md`.
- **`public.class_engagements`** (created in Migration `#6`, extended in `#10`/`#17`/`#19`/`#20`):
  - Already has `id`, `tuition_request_id`, `selected_application_id`, `learner_id`, `tutor_id`, `status IN ('selected','awaiting_payment','trial_pending','awaiting_postpaid_fee','assigned','cancelled','disputed')`, `contact_released_at`, and **`assigned_at timestamptz`** (set atomically when verified payment transitions the engagement to `'assigned'`).
  - Has `constraint class_engagements_distinct_parties check (learner_id <> tutor_id)`.
  - Note on composite FK: `class_engagements` does not yet have a `UNIQUE (id, learner_id, tutor_id)` constraint, so Migration `#23` can either add `unique (id, learner_id, tutor_id)` on `class_engagements` (or enforce exact participant consistency via trigger + FK to `class_engagements(id)`). Adding a unique constraint `(id, learner_id, tutor_id)` on `class_engagements` enables a strict composite FK from both `class_conversations` and `tutor_reviews` with zero runtime overhead!
- **`public.public_tutors`** (last refreshed in Migration `#22`):
  - Currently exposes **23 columns** in exact order (`profile_id`, `account_id`, `display_name`, `avatar_url`, `approved_applicant_group`, `approved_institution`, `approved_academic_details`, `teaching_formats`, `teaching_areas`, `approved_subjects`, `approved_grade_levels`, `approved_bio`, `approved_teaching_methods`, `approved_strengths`, `approved_has_experience`, `approved_experience_workplace`, `approved_experience_period`, `approved_experience_summary`, `verified_at`, `updated_at`, `approved_gender`, `tutor_code`, `tutor_avatar_url`).
  - PostgreSQL `CREATE OR REPLACE VIEW` requires keeping existing columns in exact name/type/order and strictly **appending** new columns (`rating_avg`, `rating_count`, `is_featured_tutor`) at positions `24`–`26`.
- **`public.user_notifications`** (Migration `#18`):
  - Already exists with `(source_event_type, source_event_id, recipient_id, template_key)` unique deduplication, `target_area IN ('learner', 'tutor', 'admin', 'account')`, `action_href LIKE '/%'`, and recipient-only `SELECT` RLS.
  - `src/backend/services/notifications.py` already fixed `on_conflict` in Wave 007 (`R9`), so adding `in_app_only: bool = False` cleanly reuses the Notification Bell without touching `email_notifications` for private chats or review alerts.

### Backend (`src/backend/`)
- **Routers**: Registered in `src/backend/main.py`. Adding `routers/messages.py` and `routers/reviews.py` follows the exact same pattern as `routers/bookings.py`, `routers/support.py`, and `routers/notifications.py` (`Authenticated` dependency from `dependencies/auth.py`, `user_rest_get` / `user_rpc` from `services/supabase_client.py`).
- **Assignment Hook**: `src/backend/routers/payments.py` (around line 467) handles both Prepaid full-fee and Postpaid 35% final-fee verification, setting `class_engagements.status = 'assigned'` and `assigned_at`. The DB trigger handles `class_conversations` creation atomically on ANY path that transitions `status` to `'assigned'` (including Admin RPCs or webhooks), while `payments.py` dispatches the non-blocking `direct_message_unlocked` (`in_app_only=True`) bell notifications to Learner and Tutor.
- **Public Tutor API**: `src/backend/services/tutor_profiles.py` (`list_public_tutors` L1619, `get_public_tutor_detail` L1698) and `src/backend/schemas/tutor_profiles.py` (`PublicTutorSummary` L498) query `/rest/v1/public_tutors`. Adding `rating_avg`, `rating_count`, `is_featured_tutor` to `PublicTutorSummary` and fetching `/rest/v1/public_tutor_reviews` on `get_public_tutor_detail` requires zero breaking changes to existing callers.
- **Bookings Overview**: `src/backend/routers/bookings.py` (`get_bookings_overview`) returns `items` for Learner and Tutor modes. Enriching items with `assigned_at`, `tutor_profile_id`, and Learner review status (`review_status`, `review_id`) lets `/bookings` render exact contextual buttons (`Nhắn tin`, `Đánh giá gia sư` / `Xem đánh giá`) cleanly.

### Frontend (`src/frontend/`)
- **Navigation**: `src/frontend/src/components/navigation/navigation.ts` currently defines `guest` (3), `learner` (5), `tutor` (4), `admin` (4). Activating `{ label: "Tin nhắn", href: "/messages" }` for `learner` (6) and `tutor` (5) directly fulfills `UC-20` while preserving `guest` & `admin` exclusion. Note: `Header.test.tsx`, `verify-home-role-layout.mjs`, and `verify-pa5-dev-overlay.mjs` explicitly asserted `/messages` was hidden during Wave 006/007 — those assertions MUST be updated in Wave 008 to assert `/messages` is visible for Learner & Tutor and strictly hidden for Guest & Admin!
- **Realtime Client**: Supabase JS client (`src/frontend/src/lib/supabase/client.ts`) is already installed (`@supabase/supabase-js`). Subscribing to `postgres_changes` on `public.class_messages` filtered by `conversation_id=eq.${conversationId}` (wrapped in safe `try/catch` so mock/offline tests never throw) combined with a `5 s` visibility-aware polling fallback provides true real-time UX with 100% test stability.
- **UI Alignment with Prototypes & Wave 007**:
  - `prototype-direct-messaging.html` and `prototype-rating-and-review.html` already use TutorBridge's exact palette (`--accent`, `--warm`, `--paper`, `--surface`, `--line`, `--gold-line`, `--error-*`, `--warning-*`), Vietnamese labels, and responsive breakpoints.
  - Implementing them in React + Tailwind inside `<MainShell>` (`max-w-[1200px]` centered container) with `>= 14 px` text (`text-sm` minimum; `16 px` mobile inputs) and `min-h-[44px] md:min-h-[38px]` controls guarantees visual consistency with Wave 007.

---

## 2. Key Technical Decisions & Alternatives Considered

| Topic | Decision | Rationale & Rejected Alternative |
| :--- | :--- | :--- |
| **Chat hard-deletion mechanism** | Postgres `AFTER UPDATE OF status` trigger executing `DELETE FROM public.class_conversations WHERE engagement_id = NEW.id` (`ON DELETE CASCADE` to `class_messages`) | Guarantees atomic cleanup regardless of which RPC/admin flow cancels the engagement. Rejected app-layer-only deletion because partial failures or direct SQL/RPC cancellations could leave orphan chat logs. |
| **Admin exclusion on `UC-20`** | RLS policy on `class_conversations` & `class_messages` checks `NOT public.is_current_user_admin() AND (auth.uid() = learner_id OR auth.uid() = tutor_id)` + explicit `403` guard in `/api/messages/*` | Satisfies `NFR-11` & `20-A5` at both DB and API layers so even a compromised or dual-privileged Admin JWT cannot query private chat logs. |
| **Supabase Realtime publishing** | Add `public.class_messages` to `supabase_realtime` publication conditionally (`DO $$ IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN ... END IF; END $$;`) | Enables live `postgres_changes` on hosted Supabase while remaining 100% compatible with PGlite (which does not define `supabase_realtime` publication). |
| **Vietnamese name masking** | SQL `IMMUTABLE` function `public.mask_reviewer_display_name(text)` splitting on `\s+` and preserving word 1 while turning subsequent words into `left(word, 1) \|\| '***'` (single-word names become `left(word, 1) \|\| '***'`; blank → `'Người học'`) | Enforced inside the `security_barrier` view `public_tutor_reviews` so raw Learner display names, `learner_id`, and `engagement_id` never cross the public API boundary. Matches `maskLearnerName()` in `prototype-rating-and-review.html` 100%. |
| **Disputed engagement handling** | Treat `status = 'disputed'` as temporarily read-only (keep messages & reviews intact, block writes with `409`), deleting/revoking strictly on `status = 'cancelled'` | Prevents irreversible data loss if a dispute is resolved back to `assigned`, while stopping ongoing chat/review manipulation during active arbitration. |
| **Notification Bell privacy** | Add `in_app_only: bool = False` to `enqueue_notification` and use `in_app_only=True` for `UC-20` & `UC-23`; message notification body stays generic (`"Bạn có tin nhắn mới trong lớp học..."`) | Complies strictly with `PA5-CHAT-01` & `NFR-11` (zero message text in external email or lockscreen/email previews). |
