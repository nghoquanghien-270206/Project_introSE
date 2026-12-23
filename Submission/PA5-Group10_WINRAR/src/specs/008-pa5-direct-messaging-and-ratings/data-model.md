# Data Model: PA5 Wave 008 — Migration `#23` (`UC-20` & `UC-23`)

**Migration File**: `src/supabase/migrations/20261212120000_add_direct_messaging_and_ratings.sql`
**Execution Order**: Runs strictly AFTER `#22` (`20261211120000_add_tutor_card_avatar_and_code.sql`). Migrations `#1`–`#22` MUST remain byte-for-byte untouched.

---

## 1. Prerequisite Composite Key on `public.class_engagements`

Add a unique index/constraint enabling participant-safe composite foreign keys from both `class_conversations` and `tutor_reviews`:

```sql
ALTER TABLE public.class_engagements
  ADD CONSTRAINT class_engagements_id_parties_unique UNIQUE (id, learner_id, tutor_id);
```

---

## 2. New Table: `public.class_conversations` (`UC-20`)

| Column | Type & Constraints | Purpose |
| :--- | :--- | :--- |
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` | Conversation identifier |
| `engagement_id` | `uuid NOT NULL UNIQUE REFERENCES public.class_engagements(id) ON DELETE CASCADE` | 1-to-1 binding with assigned engagement |
| `learner_id` | `uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT` | Matched Learner account ID |
| `tutor_id` | `uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT` | Matched Tutor account ID |
| `last_message_at` | `timestamptz` | Updated atomically by `send_class_message` for thread sorting |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` | Conversation unlock timestamp |
| `updated_at` | `timestamptz NOT NULL DEFAULT now()` | Metadata update timestamp |

- **Constraints**:
  - `FOREIGN KEY (engagement_id, learner_id, tutor_id) REFERENCES public.class_engagements(id, learner_id, tutor_id) ON DELETE CASCADE`
  - `CHECK (learner_id <> tutor_id)`
- **Indexes**:
  - `class_conversations_learner_idx ON public.class_conversations (learner_id, last_message_at DESC NULLS LAST, created_at DESC)`
  - `class_conversations_tutor_idx ON public.class_conversations (tutor_id, last_message_at DESC NULLS LAST, created_at DESC)`
- **Grants & RLS (`NFR-11`, `20-A5`)**:
  - `REVOKE ALL ON public.class_conversations FROM public, anon, authenticated;`
  - `GRANT SELECT ON public.class_conversations TO authenticated;`
  - `GRANT ALL ON public.class_conversations TO service_role;`
  - Policy `class_conversations_participant_select`: `FOR SELECT TO authenticated USING (NOT public.is_current_user_admin() AND (auth.uid() = learner_id OR auth.uid() = tutor_id))`

---

## 3. New Table: `public.class_messages` (`UC-20`)

| Column | Type & Constraints | Purpose |
| :--- | :--- | :--- |
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` | Message identifier |
| `conversation_id` | `uuid NOT NULL REFERENCES public.class_conversations(id) ON DELETE CASCADE` | Cascades hard-delete when conversation is deleted on cancellation |
| `sender_id` | `uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT` | Author (`learner_id` or `tutor_id` of parent conversation) |
| `body` | `text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000)` | Strictly text-only content (zero attachment columns) |
| `client_message_id` | `uuid NOT NULL` | Client-generated retry idempotency token |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` | Message creation timestamp |

- **Constraints & Indexes**:
  - `CONSTRAINT class_messages_idempotency_unique UNIQUE (conversation_id, sender_id, client_message_id)`
  - `class_messages_conversation_created_idx ON public.class_messages (conversation_id, created_at ASC, id ASC)`
- **Grants & RLS (`NFR-11`, `20-A5`)**:
  - `REVOKE ALL ON public.class_messages FROM public, anon, authenticated;`
  - `GRANT SELECT ON public.class_messages TO authenticated;`
  - `GRANT ALL ON public.class_messages TO service_role;`
  - Policy `class_messages_participant_select`: `FOR SELECT TO authenticated USING (NOT public.is_current_user_admin() AND EXISTS (SELECT 1 FROM public.class_conversations c WHERE c.id = class_messages.conversation_id AND (c.learner_id = auth.uid() OR c.tutor_id = auth.uid())))`
- **Realtime Publication (Safe Conditional)**:
  - Conditionally adds `public.class_messages` to `supabase_realtime` publication if `EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')` and not already a member (keeps PGlite 100% green).

---

## 4. Extensions to `public.tutor_profiles` (`UC-23`)

| Column | Type & Constraints | Purpose |
| :--- | :--- | :--- |
| `rating_avg` | `numeric(3, 2) CHECK (rating_avg IS NULL OR (rating_avg >= 1.00 AND rating_avg <= 5.00))` | Mean stars of active (`is_revoked = false`) reviews, `NULL` when `rating_count = 0` |
| `rating_count` | `integer NOT NULL DEFAULT 0 CHECK (rating_count >= 0)` | Count of active non-revoked verified reviews |
| `is_featured_tutor` | `boolean NOT NULL DEFAULT false` | Strictly `true` iff `rating_count >= 1 AND rating_avg >= 4.00` |

- `authenticated` MUST NOT receive column-level `UPDATE` grants on `rating_avg`, `rating_count`, or `is_featured_tutor`; mutations occur solely inside `recalculate_tutor_rating_stats()`.

---

## 5. New Table: `public.tutor_reviews` (`UC-23`)

| Column | Type & Constraints | Purpose |
| :--- | :--- | :--- |
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` | Review identifier |
| `engagement_id` | `uuid NOT NULL UNIQUE REFERENCES public.class_engagements(id) ON DELETE RESTRICT` | Enforces max 1 verified review per engagement |
| `tutor_profile_id` | `uuid NOT NULL REFERENCES public.tutor_profiles(id) ON DELETE RESTRICT` | Reviewed Tutor profile (immutable FK target for reputation rollup) |
| `learner_id` | `uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT` | Owning Learner (author) |
| `tutor_id` | `uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT` | Reviewed Tutor account ID |
| `stars` | `smallint NOT NULL CHECK (stars BETWEEN 1 AND 5)` | Mandatory 1–5 star rating |
| `comment` | `text CHECK (comment IS NULL OR char_length(btrim(comment)) <= 1000)` | Optional trimmed comment (`NULL` if blank) |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` | Submission timestamp |
| `updated_at` | `timestamptz NOT NULL DEFAULT now()` | Last edit timestamp |
| `edit_deadline_at` | `timestamptz NOT NULL` | Set to `created_at + interval '7 days'` on insert |
| `is_edited` | `boolean NOT NULL DEFAULT false` | Flips to `true` on valid edit within 7 days |
| `is_revoked` | `boolean NOT NULL DEFAULT false` | Flips to `true` when engagement is cancelled |
| `revoked_at` | `timestamptz` | Timestamp when review was revoked by cancellation |

- **Constraints & Indexes**:
  - `FOREIGN KEY (engagement_id, learner_id, tutor_id) REFERENCES public.class_engagements(id, learner_id, tutor_id) ON DELETE RESTRICT`
  - `CHECK (learner_id <> tutor_id)`
  - `tutor_reviews_profile_active_idx ON public.tutor_reviews (tutor_profile_id, created_at DESC) WHERE is_revoked = false`
  - `tutor_reviews_learner_idx ON public.tutor_reviews (learner_id, created_at DESC)`
- **Grants & RLS**:
  - `REVOKE ALL ON public.tutor_reviews FROM public, anon, authenticated;`
  - `GRANT SELECT ON public.tutor_reviews TO authenticated;`
  - `GRANT ALL ON public.tutor_reviews TO service_role;`
  - Policy `tutor_reviews_owner_or_admin_select`: `FOR SELECT TO authenticated USING (auth.uid() = learner_id OR public.is_current_user_admin())` (Public & Tutors read anonymized reviews strictly through `public.public_tutor_reviews`, ensuring `learner_id` and `engagement_id` stay hidden even from reviewed Tutors on public surfaces).

---

## 6. Helper Functions, Trigger & Security-Barrier Views

### `public.mask_reviewer_display_name(p_display_name text) RETURNS text`
- `IMMUTABLE`, `SET search_path = ''`, granted `EXECUTE` to `anon, authenticated, service_role`.
- Logic:
  1. Normalize whitespace via `btrim(regexp_replace(coalesce(p_display_name, ''), '\s+', ' ', 'g'))`.
  2. If empty → return `'Người học'`.
  3. Split into array `v_parts := regexp_split_to_array(v_clean, ' ')`.
  4. If `array_length(v_parts, 1) = 1` → return `left(v_parts[1], 1) || '***'`.
  5. Else keep `v_parts[1]` intact and transform each subsequent word `v_parts[i]` (`i >= 2`) to `left(v_parts[i], 1) || '***'`, joined by `' '`.
  - Examples: `"Nguyễn Minh Anh"` → `"Nguyễn M*** A***"`, `"Lê Hoàng"` → `"Lê H***"`, `"Lan"` → `"L***"`.

### `public.recalculate_tutor_rating_stats(p_tutor_profile_id uuid) RETURNS void`
- `SECURITY DEFINER`, `SET search_path = ''`, revoked from `public, anon, authenticated` (internal helper).
- Computes `COUNT(*)` and `ROUND(AVG(stars)::numeric, 2)` across `public.tutor_reviews WHERE tutor_profile_id = p_tutor_profile_id AND is_revoked = false`.
- Updates `public.tutor_profiles`:
  - `rating_count = v_count`
  - `rating_avg = CASE WHEN v_count > 0 THEN v_avg ELSE NULL END`
  - `is_featured_tutor = (v_count >= 1 AND v_avg >= 4.00)`

### Trigger `trg_sync_messaging_and_rating_on_engagement_change` on `public.class_engagements`
- Fires `AFTER INSERT OR UPDATE OF status ON public.class_engagements FOR EACH ROW`:
  - **When `NEW.status = 'assigned'`**:
    - `INSERT INTO public.class_conversations (engagement_id, learner_id, tutor_id) VALUES (NEW.id, NEW.learner_id, NEW.tutor_id) ON CONFLICT (engagement_id) DO NOTHING;`
  - **When `NEW.status = 'cancelled'`**:
    - `DELETE FROM public.class_conversations WHERE engagement_id = NEW.id;` *(cascades hard-delete to all `public.class_messages`)*
    - `UPDATE public.tutor_reviews SET is_revoked = true, revoked_at = COALESCE(revoked_at, now()), updated_at = now() WHERE engagement_id = NEW.id AND is_revoked = false RETURNING tutor_profile_id INTO v_profile_id;`
    - If a review was revoked, call `PERFORM public.recalculate_tutor_rating_stats(v_profile_id);`
- **Idempotent Backfill**: At migration execution time, inserts missing `public.class_conversations` rows for all existing `public.class_engagements WHERE status = 'assigned'`.

### Security-Barrier Views
1. **`public.public_tutor_reviews`** (`WITH (security_invoker = false, security_barrier = true)`):
   - Selects `tr.id, tr.tutor_profile_id, public.mask_reviewer_display_name(p.display_name) AS reviewer_masked_name, tr.stars, tr.comment, tr.created_at, tr.updated_at, tr.is_edited`
   - `FROM public.tutor_reviews tr JOIN public.profiles p ON p.id = tr.learner_id JOIN public.tutor_profiles tp ON tp.id = tr.tutor_profile_id`
   - `WHERE tr.is_revoked = false AND tp.is_public = true AND tp.verification_status = 'verified' AND tp.is_suspended = false`
   - `GRANT SELECT ON public.public_tutor_reviews TO anon, authenticated, service_role;`
2. **`public.public_tutors`** (`CREATE OR REPLACE VIEW ... WITH (security_invoker = false, security_barrier = true)`):
   - Preserves all **23 existing columns** from Migration `#22` in exact order, appending:
     - `tp.rating_avg`
     - `tp.rating_count`
     - `tp.is_featured_tutor`

---

## 7. Atomic `SECURITY DEFINER` RPCs

All three RPCs use `SECURITY DEFINER`, `SET search_path = ''`, lock `public.class_engagements` `FOR UPDATE`, revoke from `public, anon`, and grant `EXECUTE` strictly to `authenticated, service_role`:

1. **`public.send_class_message(p_engagement_id uuid, p_body text, p_client_message_id uuid) RETURNS jsonb`**:
   - Guards: `v_uid := auth.uid()` non-null; `NOT public.is_current_user_admin()`; engagement exists and `v_uid IN (learner_id, tutor_id)`; `status = 'assigned'` (else raise distinct codes `CHAT_CANCELLED`, `CHAT_DISPUTED`, `CHAT_LOCKED_BEFORE_FEE`); `v_trimmed := btrim(coalesce(p_body, ''))` with `char_length(v_trimmed) BETWEEN 1 AND 2000`; `p_client_message_id IS NOT NULL`.
   - Ensures `class_conversations` row exists (`INSERT ... ON CONFLICT DO NOTHING`), checks existing `(conversation_id, sender_id, client_message_id)` for idempotent replay, inserts message if new, updates `class_conversations.last_message_at = GREATEST(COALESCE(last_message_at, v_now), v_now)`, and returns `{ id, conversation_id, engagement_id, sender_id, recipient_id, body, client_message_id, created_at, idempotent_replay }`.
2. **`public.submit_tutor_review(p_engagement_id uuid, p_stars integer, p_comment text) RETURNS jsonb`**:
   - Guards: `v_uid := auth.uid()` non-null; engagement exists; `v_uid = learner_id` and `learner_id <> tutor_id` (else `REVIEW_FORBIDDEN`); `status <> 'cancelled'` (else `REVIEW_REVOKED_CANCELLED`); `status = 'assigned'` and `assigned_at IS NOT NULL` (else `REVIEW_DISPUTED` / `REVIEW_NOT_ASSIGNED`); `now() <= assigned_at + interval '30 days'` (else `REVIEW_WINDOW_EXPIRED`); no existing row for `engagement_id` (else `REVIEW_ALREADY_EXISTS`); `p_stars BETWEEN 1 AND 5`; `char_length(v_comment) <= 1000`.
   - Resolves `tutor_profile_id` from `public.tutor_profiles WHERE account_id = v_ce.tutor_id`.
   - Inserts `tutor_reviews` (`edit_deadline_at = v_now + interval '7 days'`), calls `recalculate_tutor_rating_stats(v_tutor_profile_id)`, returns review + updated `{ rating_avg, rating_count, is_featured_tutor, tutor_profile_id, tutor_id }`.
3. **`public.update_tutor_review(p_review_id uuid, p_stars integer, p_comment text) RETURNS jsonb`**:
   - Guards: `v_uid := auth.uid()` non-null; review exists and `learner_id = v_uid` (else `REVIEW_FORBIDDEN`); locks parent `class_engagements` row; `status <> 'cancelled'` and `is_revoked = false` (else `REVIEW_REVOKED_CANCELLED`); `status = 'assigned'` (else `REVIEW_DISPUTED`); `now() <= edit_deadline_at` (else `REVIEW_EDIT_WINDOW_EXPIRED`); `p_stars BETWEEN 1 AND 5`; `char_length(v_comment) <= 1000`.
   - Updates `stars`, `comment`, `is_edited = true`, `updated_at = v_now`, calls `recalculate_tutor_rating_stats(v_rev.tutor_profile_id)`, returns updated review + recalculated tutor stats.

---

## 8. Migration `#24`: Direct Tutor Registration Flow (`20261213120000_add_direct_tutor_registration_flow.sql`)

Runs strictly AFTER `#23`; Migrations `#1`–`#23` MUST remain untouched.

- **Columns added on `public.tuition_requests`**:
  - `is_direct_booking boolean NOT NULL DEFAULT false`
  - `direct_booking_expires_at timestamptz NULL`
  - Partial lookup index `tuition_requests_direct_booking_tutor_idx ON public.tuition_requests (preferred_tutor_profile_id, status, direct_booking_expires_at) WHERE is_direct_booking = true`.
- **Private Visibility Helper & RLS**:
  - `public.is_targeted_direct_tutor(p_tutor_profile_id uuid) RETURNS boolean` (`SECURITY DEFINER`, `SET search_path = ''`): returns `true` iff `auth.uid()` owns `tutor_profiles.id = p_tutor_profile_id`.
  - Replace `requests_read` (`tuition_requests`) & `slots_read` (`availability_slots`): rows with `is_direct_booking = true` are readable strictly when `user_id = (select auth.uid()) OR public.is_targeted_direct_tutor(preferred_tutor_profile_id) OR public.is_current_user_admin()` (0 rows to `anon` and all other `authenticated` users).
- **Publication, Application & Selection Guards**:
  - `publish_tuition_request(uuid, jsonb, jsonb, text)` preserves its single 4-argument signature and sets `is_direct_booking = true, direct_booking_expires_at = now() + interval '7 days'` whenever `preferred_tutor_profile_id IS NOT NULL` (`false / NULL` otherwise).
  - `guard_tuition_application()` blocks generic `INSERT` into `class_applications` for `is_direct_booking = true` unless invoked inside `accept_direct_tuition_request()` (`current_setting('app.tb_direct_booking_accept', true) = '1'`).
  - `select_tuition_candidate(uuid)` rejects `is_direct_booking = true` requests (`'Direct booking requests do not use admin selection'`).
- **Atomic RPCs (`SECURITY DEFINER`, `SET search_path = ''`)**:
  - `public.accept_direct_tuition_request(p_request uuid) RETURNS uuid`: validates verified targeted Tutor (`is_tutor = true`, `active_role = 'tutor'`, `verification_status = 'verified'`), locks `tuition_requests`, verifies `is_direct_booking = true`, `status = 'available'`, not paused, not expired (`direct_booking_expires_at IS NULL OR direct_booking_expires_at > now()`), idempotently returns existing non-cancelled `engagement_id` or creates `class_applications` (`selected`) + `class_engagements` (`selected`) with pilot-window commission calculation and returns `engagement_id`.
  - `public.decline_direct_tuition_request(p_request uuid, p_reason text DEFAULT '') RETURNS void`: validates targeted verified Tutor, locks `tuition_requests`, transitions `status = 'cancelled'`, records `closed_at = now()` and Vietnamese `closure_reason`, and emits `'request_closed'` event.
  - `public.expire_direct_tuition_requests() RETURNS TABLE (request_id uuid, learner_id uuid, title text)` (`service_role` only): cancels overdue (`direct_booking_expires_at <= now()`) unresponded `available` direct bookings cleanly and emits `'request_closed'`.

---

## 9. Migration `#25`: Reapply After Withdrawal (`20261213180000_allow_reapply_withdrawn_application.sql`)

Runs strictly AFTER `#24`; Migrations `#1`–`#24` MUST remain untouched.

- **Preserved Schema & RLS Invariants**:
  - Keep `UNIQUE (request_id, tutor_id)` on `public.class_applications` untouched (one canonical row per tutor/request pair, retaining original application `id` and `applied_at` visibility).
  - Keep `applications_edit` RLS policy (`using (tutor_id = auth.uid() AND status = 'pending' ...)` in Migration `#5`) completely untouched — do NOT widen table-level `UPDATE` access to `withdrawn` rows.
- **`public.tuition_request_events` Check Extension**:
  - Dynamically drop the pre-existing `event_type` `CHECK` constraint on `public.tuition_request_events` and add named `CONSTRAINT tuition_request_events_event_type_check CHECK (event_type IN ('candidate_selected', 'class_assigned', 'request_closed', 'application_withdrawn', 'application_reapplied', 'recruitment_reopened'))`.
- **Trigger Update (`public.guard_tuition_application()`)**:
  - Preserve every guard from Migration `#24` (immutability of `id`, `request_id`, `tutor_id`, `applied_at`, `is_direct_booking` protection, equal `proposed_rate_unit`).
  - Allow `old.status = 'withdrawn' AND new.status = 'pending'` **strictly** when session-local GUC `coalesce(current_setting('app.tb_allow_application_reapply', true), '') = '1'` AND parent request is `'available'`. Direct table `UPDATE` attempts from `authenticated` remain rejected (`'Invalid application transition'`).
- **Atomic RPC `public.reapply_tuition_application(p_request uuid, p_note text DEFAULT '', p_proposed_rate numeric DEFAULT NULL, p_proposed_rate_unit text DEFAULT NULL) RETURNS uuid`**:
  - `SECURITY DEFINER`, `SET search_path = ''`, revoked from `public, anon`, granted strictly to `authenticated, service_role`.
  - Validates caller `v_uid := auth.uid()` is non-null, `profiles` has `is_tutor = true AND active_role = 'tutor'`, and `tutor_profiles` has `verification_status = 'verified' AND suspended_at IS NULL` (`'Verified tutor in tutor mode required'`).
  - Locks `public.tuition_requests WHERE id = p_request FOR UPDATE` verifying `status = 'available'`, `NOT needs_spec_review`, `recruitment_paused_at IS NULL`, `NOT is_direct_booking`, and `user_id <> v_uid` (`'Request is not accepting applications'`).
  - Locks `public.class_applications WHERE request_id = p_request AND tutor_id = v_uid FOR UPDATE`:
    - If not found -> `'No prior application found'`.
    - If `status = 'pending'` -> idempotently return existing `id`.
    - If `status <> 'withdrawn'` -> `'Only withdrawn applications can be reapplied'`.
  - Validates rate unit matching `r.price_unit` when `p_proposed_rate IS NOT NULL` (`p_proposed_rate > 0`), trims `p_note` (`<= 1,000` chars), executes `PERFORM set_config('app.tb_allow_application_reapply', '1', true)`, updates `public.class_applications` setting `status = 'pending', note = v_note, proposed_rate = p_proposed_rate, proposed_rate_unit = v_rate_unit, selected_at = NULL, updated_at = now()`, resets `app.tb_allow_application_reapply = '0'`, and inserts `'application_reapplied'` into `public.tuition_request_events` (`request_id, application_id, event_type, payload` with `payload = jsonb_build_object('tutor_id', v_uid, 'note', v_note, 'proposed_rate', p_proposed_rate, 'proposed_rate_unit', v_rate_unit)`), returning `a.id` while preserving prior `'application_withdrawn'` audit rows and immutable `applied_at`.
