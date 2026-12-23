# PA5 — UC-20 / CHAT-01: Direct In-App Messaging
> **Author:** Nguyễn Trần Trọng Nhân & Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Sources:** [Use-Case Model UC-20](use_case_model.md) and [Shared UI/UX standards](../share-ui-ux-guidelines/shared-ui-ux-guidelines.md).

---

## Scope, preconditions, and lifecycle policy
> **Author:** Nguyễn Trần Trọng Nhân & Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

Matched Learners and Tutors exchange real-time **text-only** messages directly inside TutorBridge to discuss learning goals, study materials, and lesson coordination. Unlike pre-payment selection (`UC-16`), direct chat is **only unlocked after full fee settlement and official class assignment**, and is **immediately cancelled with hard deletion of all stored conversation, message, preference, and hidden-message records** if the class is later cancelled.

| Item | Requirement |
| --- | --- |
| Primary actors | Learner (Parent / Student) and Verified Tutor belonging to the same assigned class engagement. |
| Entry | Bottom-right Shopee-style **Floating Chat Dock** (`"Chat"` launcher paired with an `aria-hidden` speech-bubble icon in Learner and Tutor Modes, pinning **"Trợ lý AI TutorBridge"** first in Learner/Guest Mode and listing `UC-20` class conversations below alongside a **"Hỗ trợ từ Quản trị viên"** shortcut to `/support/new`), contextual **"Nhắn tin"** actions on `/bookings` and `/transactions/[id]`, or the full-page `/messages` view. The global top Header does not carry a separate **"Tin nhắn"** link; Administrators do not render the Chat Dock. |
| Preconditions | Both accounts are signed in; the engagement has completed brokerage fee settlement and transitioned to confirmed assignment (`assigned`); the signed-in user is either the Learner or the Tutor of that class. |
| Feature scope | **Text-only messaging** (`1..2,000` trimmed characters). The limit applies to the source text, including Markdown punctuation. File uploads, embedded images, audio, and video are not supported. |
| Cancellation & cleanup | When a class is cancelled, the chat channel closes immediately and the system **hard-deletes** the stored conversation and cascades deletion across all associated messages, per-participant inbox preferences, and personal hidden-message markers to keep storage lightweight. |
| Privacy boundary (`NFR-11`) | Only the two matched participants can read or send messages in the thread. Administrators do not inspect private `UC-20` chat logs; formal dispute evidence is submitted explicitly through `UC-21`. |
| Notification integration (PA5) | When `assigned` unlocks the channel (`direct_message_unlocked`) or when a new message arrives for an unmuted counterpart (`direct_message_received`), TutorBridge enqueues an **In-App Notification Bell** alert (`in_app_only=True`, `target_area` matched to the recipient, opening the matching thread via `/messages?thread=<engagement_id>`) with a strict zero-email guarantee so private chat activity and message text never leave the application. |

---

## Basic flow
> **Author:** Nguyễn Trần Trọng Nhân & Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

1. After full brokerage fee settlement verifies and records official assignment (prepaid full fee verified, or postpaid final 35% fee verified), TutorBridge automatically unlocks the direct conversation thread between the matched Learner and Tutor.
2. Either participant opens the bottom-right **Floating Chat Dock** (`"Chat"`, paired with an `aria-hidden` speech-bubble icon — or expands to `/messages`) and sees only `UC-20` conversation threads belonging to their account (in Learner Mode appearing beneath the pinned **"Trợ lý AI TutorBridge"** assistant; in Tutor Mode displaying only `UC-20` class threads plus the **"Hỗ trợ từ Quản trị viên"** shortcut to `/support/new`). Each row renders the counterpart's display name, `class_code` paired with the latest visible `last_message_preview` (preserved for both `active` and read-only `locked_disputed` threads, falling back to `class_title` when no preview is available), unread/pin/mute indicators, and the shared `<ThreadStatusBadge>` pill on non-active threads (omitted on `active` threads so active conversation rows stay clean).
3. The signed-in inbox starts with the conversation list, not a preselected thread. On desktop the wider pane prompts the user to choose a conversation; on mobile the list gives way to the selected thread and provides a back action. Selecting an active or disputed thread, or following an authorized deep link, loads chronological text messages ordered by monotonic `message_seq` (content, sender, and local 24-hour timestamp without a visible timezone suffix).
4. The participant writes a text message (`1..2,000` trimmed characters) in the composer and presses **Enter** or selects **"Gửi tin nhắn"**. **Shift+Enter** adds a line break. Pressing **Enter** during IME composition confirms the input method rather than submitting the message.
5. The backend service verifies session authentication, non-Admin participant membership, confirmed fee-settled assignment state (`assigned`), text length bounds, and idempotency token (`client_message_id`), then persists the message with an atomic per-conversation `message_seq` ordinal and updates the conversation's `last_message_at` timestamp.
6. Both participants observe the updated message list in real time (via Supabase Realtime with a 5-second visible-tab polling fallback) without reloading the page. Official schedule reporting (`UC-17a`) remains a separate action in **"Thông báo lịch học"**.

---

## Inbox and participant controls
> **Author:** Nguyễn Trần Trọng Nhân & Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

Both the floating dock ([FloatingChatDock.tsx](../src/frontend/src/components/chat/FloatingChatDock.tsx)) and `/messages` ([DirectMessagingWorkspace.tsx](../src/frontend/src/components/messages/DirectMessagingWorkspace.tsx)) render the signed-in participant's personal view of each class using shared primitives in [ConversationTools.tsx](../src/frontend/src/components/messages/ConversationTools.tsx). The [shared interaction rules](../share-ui-ux-guidelines/shared-ui-ux-guidelines.md#chat-controls) also govern the AI composer.

Selecting **"Ghim"**, **"Bỏ ghim"**, **"Tắt thông báo"**, or **"Bật thông báo"** closes the row menu immediately. The pin icon, row order, crossed-out bell, and participant notification switch reflect the choice optimistically while persistence is pending. The switch inside the counterpart-name menu stays visible when toggled directly. Further preference actions wait for the active request to finish; if saving fails, the view surfaces an accessible alert banner, restores the last confirmed setting, and preserves any messages or unread counts received in the meantime.

| Action | Effect for this participant | Boundary |
| --- | --- | --- |
| Read messages | Each row counts unread incoming messages (`message_seq > read_through`). The Chat launcher badge sums those counts across visible threads, including muted classes, and hides a count of zero. | Opening the list alone does not mark a thread as read. Advance `read_through` only through the last message actually displayed; a delayed receipt must never move the cursor backwards or clear a newer arrival. Sent messages, AI replies, support links, and Bell alerts are excluded. |
| Mark unread | **"Đánh dấu chưa đọc"** moves `read_through` immediately before the latest visible incoming message. | Never creates a synthetic message or invents an unread count in a conversation with no visible incoming message. |
| Pin or unpin | Keeps pinned classes ahead of regular classes in both inbox surfaces. | The fixed AI entry, when shown, remains separate at the top. The counterpart's row order does not change. |
| Mute or unmute | Toggle **"Tắt thông báo"** in the row options menu or the switch inside the participant-name menu. Muting suppresses new `direct_message_received` Bell alerts for this conversation. | Messages still arrive in real time and increment `unread_count` until viewed. The sender cannot observe the recipient's mute state, and the counterpart's preferences do not change. |
| Delete a conversation for me | **"Xóa cuộc trò chuyện"** advances `hidden_through` (and `read_through`) to the latest `message_seq` and unpins the thread, hiding the thread and prior history from the current account. A subsequent message resurfaces the thread without restoring hidden history; a direct class link can also reopen the thread without restoring hidden messages. | Personal inbox cleanup only — neither a class cancellation nor a remote deletion. The counterpart retains their full transcript. |
| Delete one message for me | Records a personal tombstone for a message sent by the current participant, hiding it only in their own view, previews, and Realtime reloads. | Never offered on received messages. This is not a remote recall; the recipient keeps their copy. |
| View personal information | The conversation header shows only the counterpart name and menu chevron (`<CounterpartMenu>`). Opening that menu reveals **"Tắt thông báo"** and **"Xem hồ sơ"**, not inline profile details. **"Xem hồ sơ"** navigates to `/tutors/[id]` when an eligible public tutor profile exists, or otherwise to `/messages?thread=<engagement>&view=profile`. | The in-app identity view is authorized through the matched class thread, displays only the counterpart's display name and role label, and neither loads nor marks message history as read. Unrelated, hidden, or unavailable chats expose no data, private account IDs, phone numbers, or email addresses. |

### Shared thread status badge and locked-thread preview parity
> **Author:** Nguyễn Trần Trọng Nhân & Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

Both `FloatingChatDock` and `/messages` (`DirectMessagingWorkspace`) render the shared `<ThreadStatusBadge>` primitive from [ConversationTools.tsx](../src/frontend/src/components/messages/ConversationTools.tsx) with identical row layout and preview rules:

- **Omitted on `active` threads:** When `chat_state === "active"`, `<ThreadStatusBadge>` returns `null` so active conversation rows remain visually clean.
- **Single-line `14 px` pill with truncation and tooltip:** Non-active states render `<span title={thread.status_label} className="inline-flex max-w-full items-center overflow-hidden rounded-[var(--radius-pill)] border px-2.5 py-0.5 text-sm font-bold leading-5 ..."><span className="truncate">{label}</span></span>`, preventing multi-line badge wrapping or hover/focus collision with the `44 × 44 px` circular `...` options button (`<ThreadActions>`, `size-11 rounded-full`) even inside narrow dock sidebars and at `200%` text zoom while exposing the canonical backend `status_label` via `title`.
- **Compact Vietnamese labels, semantic tokens, and preview parity:**
  - **`"Chờ đóng phí"`** (`locked_before_fee`): styled with `--warning-line`, `--warning-bg`, and `--warning` tokens, `title="Chờ hoàn tất đóng phí giao lớp"`, omitting message previews (`class_title` shown beside `class_code`).
  - **`"Đang tranh chấp"`** (`locked_disputed`): styled with `--warning-line`, `--warning-bg`, and `--warning` tokens, `title="Đang xử lý tranh chấp · Tạm khóa gửi tin"`, preserving the historical `last_message_preview` identically across both `FloatingChatDock` and `/messages` while keeping the transcript read-only.
  - **`"Lớp đã hủy"`** (`cancelled_deleted`): styled with `--error-line`, `--error-bg`, and `--error` tokens, `title="Lớp đã hủy · Đã xóa chat"`, with zero residual conversation or message records.
- **Valid HTML button semantics:** `<ThreadStatusBadge>` renders `<span>` elements inside the row selection `<button>`, while `<ThreadActions>` renders as an adjacent sibling `<button>` inside `<li className="tb-thread-row relative">`, guaranteeing zero nested interactive `<button>` elements across both surfaces.

The row ellipsis opens a compact anchored popover next to its trigger without resizing the row or content pane. It contains mark-unread, pin/unpin, mute/unmute, and personal conversation deletion; the participant-name menu contains only the notification switch and **"Xem hồ sơ"**. Both popovers stay within the visible viewport and close on outside interaction or **Escape** (restoring focus to the trigger).

Both participants can read formatted text in the transcript (`ChatMarkdown`). Line breaks are preserved and safe Markdown is rendered without interpreting raw HTML, loading external/embedded images, or activating unsafe URL schemes. Formatting never expands class access.

---

## Alternative and exception flows
> **Author:** Nguyễn Trần Trọng Nhân & Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

- **20-A1 · Class not yet fee-settled or assigned (`selected`, `awaiting_payment`, `trial_pending`, `awaiting_postpaid_fee`).** The thread row displays **`"Chờ đóng phí"`** (`locked_before_fee`), the conversation composer is locked, and TutorBridge explains that direct chat unlocks only after fee settlement and class assignment complete, linking directly to `/transactions/[id]` (Tutor) or `/bookings` (Learner). Server-side authorization and RPC guards reject message creation (`409 Conflict`) until fee settlement completes.
- **20-A2 · Empty, whitespace-only, or over-length message / non-text request.** Submission is blocked when trimmed length is `< 1` or `> 2,000` characters (or when unexpected non-text fields are supplied, rejected with `422 Unprocessable Entity`); the composer retains the user's draft text and renders an accessible `role="alert"` validation message (`"Vui lòng nhập nội dung văn bản từ 1 đến 2.000 ký tự. Hệ thống chỉ hỗ trợ nhắn tin văn bản."`; `"Chỉ hỗ trợ tin nhắn văn bản (tối đa 2.000 ký tự)."` is retained as a screen-reader helper on `/messages` and `"Chỉ hỗ trợ tin nhắn văn bản"` appears only in the historical PA4 prototype screenshot). No file-upload input is rendered.
- **20-A3 · Class cancelled (`cancelled`).** The system immediately closes the conversation channel and **hard-deletes** `public.class_conversations` for that engagement, cascading deletion across `public.class_messages`, `public.class_chat_preferences`, and `public.class_chat_hidden_messages`. Subsequent visits display **`"Lớp đã hủy"`** (`cancelled_deleted`) and **"Cuộc trò chuyện đã bị hủy"** with zero residual records remaining.
- **20-A4 · Uncertain network send or duplicate submit.** On transient failure, the composer preserves the draft text and pending `client_message_id`; retries are deduplicated atomically per `(conversation_id, sender_id, client_message_id)` (`idempotent_replay = true`, returning `200 OK` without duplicating the message or re-emitting notifications).
- **20-A5 · Unauthorized user, guest, or Administrator access.** RLS policies, view filters, and FastAPI guards return zero conversation or message records to non-participants, guests, and Administrators (`401` / `403`), and `/messages` renders a strict `NFR-11` privacy notice for Administrators without issuing messaging API requests.
- **20-A6 · Active dispute (`disputed`) and escalation to Dispute / Support (`UC-21`).** While an engagement is `disputed`, the thread row displays **`"Đang tranh chấp"`** (`locked_disputed`), preserves historical `last_message_preview` and read-only transcript visibility across both `FloatingChatDock` and `/messages`, and blocks new message sends (`409 Conflict`) until arbitration concludes. Chat itself does not file or adjudicate disputes; participants submit formal evidence through `UC-21` (`/support/new`).

---

## Data model and API contract (PA5)
> **Author:** Nguyễn Trần Trọng Nhân & Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

Defined across [20261212120000_add_direct_messaging_and_ratings.sql](../src/supabase/migrations/20261212120000_add_direct_messaging_and_ratings.sql) and [20261215120000_chat_inbox_preferences.sql](../src/supabase/migrations/20261215120000_chat_inbox_preferences.sql) (see [Migration order](../src/supabase/migrations/README.md)), exposed through [routers/messages.py](../src/backend/routers/messages.py) and [services/messages.py](../src/backend/services/messages.py):

- **4 RLS-protected messaging tables:**
  1. **`public.class_conversations`**: One unique thread per assigned engagement (`engagement_id UNIQUE`, composite FK `(engagement_id, learner_id, tutor_id) REFERENCES public.class_engagements(id, learner_id, tutor_id) ON DELETE CASCADE`, `learner_id <> tutor_id`), storing `learner_id`, `tutor_id`, `last_message_at`, `created_at`, and `updated_at`. Protected by `class_conversations_participant_select` (`not public.is_current_user_admin() and (auth.uid() = learner_id or auth.uid() = tutor_id)`).
  2. **`public.class_messages`**: Text-only messages (`body` trimmed `1..2,000` characters, zero file/media columns), `conversation_id REFERENCES public.class_conversations(id) ON DELETE CASCADE`, `sender_id`, `client_message_id` (`UNIQUE (conversation_id, sender_id, client_message_id)`), `created_at`, and monotonic per-conversation ordinal `message_seq bigint not null` (`UNIQUE (conversation_id, message_seq)`, assigned under conversation lock by `BEFORE INSERT` trigger `assign_chat_message_seq`). Protected by permissive participant policy `class_messages_participant_select` (excluding guests, non-participants, and Administrators) combined with `AS RESTRICTIVE` policy `class_chat_visible_history`, which filters out rows where `message_seq <= hidden_through` in `class_chat_preferences` or where a personal tombstone exists in `class_chat_hidden_messages` across direct REST reads, thread detail, inbox previews, and Supabase Realtime.
  3. **`public.class_chat_preferences`**: Per-participant inbox state (`PRIMARY KEY (conversation_id, user_id)`, `conversation_id REFERENCES public.class_conversations(id) ON DELETE CASCADE`, `user_id REFERENCES public.profiles(id) ON DELETE CASCADE`), storing `read_through bigint not null default 0` (`>= 0`), `hidden_through bigint` (`hidden_through >= 0 and hidden_through <= read_through`), `is_pinned boolean not null default false`, and `is_muted boolean not null default false` (pre-existing messages backfilled as read at rollout). Protected by `class_chat_own_preferences` (`user_id = auth.uid() and not public.is_current_user_admin()`).
  4. **`public.class_chat_hidden_messages`**: Per-sender personal message tombstones (`message_id uuid PRIMARY KEY REFERENCES public.class_messages(id) ON DELETE CASCADE`, `user_id uuid not null REFERENCES public.profiles(id) ON DELETE CASCADE`). Protected by `class_chat_own_hidden_messages` (`user_id = auth.uid() and not public.is_current_user_admin()`).
- **Invoker-rights inbox view (`public.class_message_inbox`, `WITH (security_invoker = true)`)**: Computes an authoritative per-caller snapshot per thread (`id`, `engagement_id`, `last_message_at`, `last_message_preview`, `is_hidden`, `is_pinned`, `is_muted`, `unread_count` for visible incoming messages with `message_seq > coalesce(read_through, 0)`, and nullable `counterpart_public_tutor_profile_id` joined from `public.public_tutors` when the caller is the Learner), enforcing participant-only and non-Admin filtering while honoring `class_chat_visible_history` under the caller's RLS context. Unread totals are never inferred from `public.user_notifications`.
- **Lifecycle & mute triggers and zero-email privacy guarantee**:
  - **`trg_sync_messaging_and_rating_on_engagement_change`** (`AFTER INSERT OR UPDATE OF status ON public.class_engagements`): unlocks chat by inserting `public.class_conversations` when `status = 'assigned'` (plus idempotent backfill for pre-existing assigned engagements) and executes `DELETE FROM public.class_conversations WHERE engagement_id = new.id` when `status = 'cancelled'`, cascading hard deletion across `class_conversations`, `class_messages`, `class_chat_preferences`, and `class_chat_hidden_messages`.
  - **`suppress_muted_chat_alert`** (`BEFORE INSERT ON public.user_notifications` when `source_event_type = 'direct_message_received'`): suppresses creation of the recipient's in-app Bell alert when `class_chat_preferences.is_muted = true` without revealing mute status to the sender or altering message delivery or `unread_count`.
  - **`in_app_only=True` notification guarantee**: Both `direct_message_unlocked` and `direct_message_received` are enqueued exclusively with `in_app_only=True` (and empty `recipient_email`), guaranteeing zero external emails and zero leakage of private `UC-20` message content (`NFR-11`). **"Hỗ trợ từ Quản trị viên"** links strictly to `/support/new` (`UC-21`), keeping Administrators completely excluded from private `UC-20` tables.
- **Locking `SECURITY DEFINER` RPCs**:
  - **`public.send_class_message(p_engagement_id, p_body, p_client_message_id)`**: Locks the engagement and conversation rows (`FOR UPDATE`), rejects guests, non-participants, and Administrators, enforces `status = 'assigned'` and `1..2,000` trimmed characters, replays existing `(conversation_id, sender_id, client_message_id)` sends idempotently, inserts new messages (triggering `assign_chat_message_seq`), and updates `last_message_at`.
  - **`public.set_class_chat_preference(p_engagement_id, p_action, p_message_id)`**: Locks the engagement (`status in ('assigned', 'disputed')`), conversation, and caller preference row in consistent lock order, validating participant membership and message ownership before executing `mark_read`, `mark_unread`, `pin`, `unpin`, `mute`, `unmute`, `hide`, or `hide_message`.

### Participant inbox contract
> **Author:** Nguyễn Trần Trọng Nhân & Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

All **5** FastAPI endpoints on [routers/messages.py](../src/backend/routers/messages.py) (`/api/messages`) require an authenticated non-Administrator session and validate caller identity and engagement membership on every request:

| Endpoint | Required behavior |
| --- | --- |
| `GET /api/messages/threads` | Query `class_engagements` for the active role (`learner` or verified `tutor`) alongside `class_message_inbox` in parallel. Exclude threads where `is_hidden = true` for the caller, preserve `last_message_preview` for both `active` and `locked_disputed` threads, sort pinned threads ahead of unpinned threads (`(is_pinned, updated_at, engagement_id)` descending), and return `total_unread_count` plus per-thread `unread_count`, `is_pinned`, `is_muted`, `chat_state`, `status_label`, and nullable `counterpart_public_tutor_profile_id`. |
| `GET /api/messages/threads/{engagement_id}` | Verify caller participation (`403` for non-participants and Administrators), read the caller's `class_message_inbox` snapshot, and for `active` or `locked_disputed` threads seek chronological `class_messages` in `500`-row pages ordered by `message_seq ASC` (never truncating at the first PostgREST page), automatically excluding hidden history via `class_chat_visible_history` while allowing direct class links to reopen a previously hidden thread. |
| `POST /api/messages/threads/{engagement_id}` | Accept text-only `SendClassMessageRequest` (`body` trimmed `1..2,000` chars, `client_message_id` UUID, extra fields forbidden with `422`), invoke `public.send_class_message` (`201 Created` on initial insert; `200 OK` when `idempotent_replay = true`; `403` for non-participants/Admins; `409` for `locked_before_fee`, `locked_disputed`, or `cancelled_deleted`), and enqueue `direct_message_received` with `in_app_only=True` on non-replayed sends. |
| `PATCH /api/messages/threads/{engagement_id}/preferences` | Accept `action` in `mark_read`, `mark_unread`, `pin`, `unpin`, `mute`, `unmute`, or `hide` via `public.set_class_chat_preference`. Require `last_read_message_id` belonging to the caller's visible history in that conversation for `mark_read` (monotonic forward-only cursor: `greatest(read_through, seq)`). Return updated `thread` (`null` when hidden) and authoritative `total_unread_count`. |
| `DELETE /api/messages/threads/{engagement_id}/messages/{message_id}` | Invoke `public.set_class_chat_preference` with `hide_message` so only the original sender within that `assigned` or `disputed` engagement can record a personal tombstone in `public.class_chat_hidden_messages`. Return `204 No Content` while preserving the recipient's copy. |

Do not accept another participant's account ID as the preference owner, a read cursor from another class, or an unrelated/received `message_id`.

---

## Prototype and review evidence
> **Author:** Nguyễn Trần Trọng Nhân & Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

- **Automated full-stack regression coverage:**
  - **Backend API & service suite:** [test_direct_messaging.py](../src/backend/tests/test_direct_messaging.py) verifies all 5 `/api/messages` endpoints, `1..2,000` character and extra-field validation (`422`), lifecycle state guards (`409` before fee, during dispute, and after cancellation), `idempotent_replay` (`201` vs. `200`), `500`-row `message_seq` seek pagination, `NFR-11` Administrator/outsider `403` isolation, and `in_app_only=True` notification enqueuing.
  - **Frontend dock, workspace, badge, and receipt suites:** [FloatingChatDock.test.tsx](../src/frontend/src/components/chat/__tests__/FloatingChatDock.test.tsx), [DirectMessaging.test.tsx](../src/frontend/src/components/messages/__tests__/DirectMessaging.test.tsx), [ChatInboxTools.test.tsx](../src/frontend/src/components/messages/__tests__/ChatInboxTools.test.tsx), and [VisibleThreadReceipt.test.tsx](../src/frontend/src/components/messages/__tests__/VisibleThreadReceipt.test.tsx) verify dual-surface parity across `FloatingChatDock` and `/messages`, shared single-line `<ThreadStatusBadge>` labels and tooltips (`"Chờ đóng phí"`, `"Đang tranh chấp"`, `"Lớp đã hủy"`, omitted on `active`, non-nested button semantics), `locked_disputed` historical preview preservation, optimistic pin/mute rollback, self-only message/thread hiding, `<CounterpartMenu>` profile routing, safe Markdown rendering, and visible-message read-receipt advancement.
  - **PostgreSQL migration, preference, and RLS audit suites:** [pa5_migration_23.test.mjs](../src/supabase/tests/pa5_migration_23.test.mjs), [pa5_migration_27.test.mjs](../src/supabase/tests/pa5_migration_27.test.mjs), and [rls_x2_audit.test.mjs](../src/supabase/tests/rls_x2_audit.test.mjs) verify all 4 messaging tables, `security_invoker = true` on `class_message_inbox`, `class_chat_visible_history` restrictive filtering, `trg_sync_messaging_and_rating_on_engagement_change` unlock and cancellation cascade hard-deletion, `suppress_muted_chat_alert`, and `NFR-11` Administrator/non-participant exclusion.
- **Live PA5 staging and post-fix verification:** End-to-end functional execution and UI acceptance evidence are recorded in [test_plan_and_test_cases.md](../test/test_plan_and_test_cases.md#22-uc-02--sign-in--role-based-session-routing-10-tcs) (`TC-UC20-01` through `TC-UC20-10`) and [test_plan_and_test_cases.md](../test/test_plan_and_test_cases.md#23-uc-20--direct-in-app-messaging-10-tcs).
- **Interactive lifecycle prototype:** Open [prototype-direct-messaging.html](prototype-direct-messaging.html) to inspect the baseline lifecycle scenarios interactively. Screenshots below were captured programmatically via [capture-direct-messaging.cjs](../src/frontend/scripts/capture-direct-messaging.cjs) with zero horizontal overflow at `1440 px` and `390 px`:

### Active text-only chat (post fee settlement)
> **Author:** Nguyễn Trần Trọng Nhân & Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

![Active Learner chat](../images/direct-messaging/01-active-chat-learner-desktop.png)

![Active Tutor chat](../images/direct-messaging/02-active-chat-tutor-desktop.png)

![Active chat mobile 390px](../images/direct-messaging/03-active-chat-mobile.png)

### Locked, validation, cancellation cleanup, and empty states
> **Author:** Nguyễn Trần Trọng Nhân & Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

![Locked before fee settlement](../images/direct-messaging/04-locked-before-fee-desktop.png)

![Text-only validation error](../images/direct-messaging/05-text-only-validation-desktop.png)

![Cancelled class deletes chat records](../images/direct-messaging/06-cancelled-deleted-desktop.png)

![Empty conversations state](../images/direct-messaging/07-empty-threads-desktop.png)

---

## Current screen behavior
> **Author:** Nguyễn Trần Trọng Nhân & Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

The floating dock reserves space for underlying page controls and tracks the visible viewport (including virtual-keyboard insets). Opening a conversation and scrolling to new messages respect `prefers-reduced-motion`. Both `FloatingChatDock` and `/messages` render the shared single-line `<ThreadStatusBadge>` pill only on non-active threads (`"Chờ đóng phí"`, `"Đang tranh chấp"`, `"Lớp đã hủy"`), truncating cleanly with full `title` tooltips without nested `<button>` elements or collision against the `44 × 44 px` circular `...` options button up to `200%` text zoom, while preserving historical `last_message_preview` text on `locked_disputed` threads. Existing role and `NFR-11` Administrator restrictions apply across all entry points.
