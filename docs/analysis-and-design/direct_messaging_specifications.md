# PA5 — UC-20 / CHAT-01: Direct In-App Messaging

**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

**Sources:** [Use-Case Model UC-20](use_case_model.md) and [Shared UI/UX standards](shared-ui-ux-guidelines.md).

---

## Scope, preconditions, and lifecycle policy

Matched Learners and Tutors exchange real-time **text-only** messages directly inside TutorBridge to discuss learning goals, study materials, and lesson coordination. Unlike pre-payment selection (`UC-16`), direct chat is **only unlocked after full fee settlement and official class assignment**, and is **immediately cancelled with hard deletion of all stored conversation and message records** if the class is later cancelled.

| Item | Requirement |
| --- | --- |
| Primary actors | Learner (Parent / Student) and Verified Tutor belonging to the same assigned class engagement. |
| Entry | Bottom-right Shopee-style **Floating Chat Dock** (`💬 Chat` launcher in Learner and Tutor Modes, pinning **Trợ lý AI TutorBridge** first in Learner/Guest Mode and listing `UC-20` class conversations below alongside a **Hỗ trợ từ Quản trị viên** shortcut to `/support/new`), contextual **Nhắn tin** actions on `/bookings` and `/transactions/[id]`, or the full-page `/messages` view. The global top Header does not carry a separate **Tin nhắn** link; Administrators do not render the Chat Dock. |
| Preconditions | Both accounts are signed in; the engagement has completed brokerage fee settlement and transitioned to confirmed assignment (`assigned`); the signed-in user is either the Learner or the Tutor of that class. |
| Feature scope | **Text-only messaging** (`1..2,000` trimmed characters). The limit applies to the source text, including Markdown punctuation. File uploads, embedded images, audio and video are not supported. |
| Cancellation & cleanup | When a class is cancelled, the chat channel closes immediately and the system **hard-deletes** the stored conversation and all associated message records to keep storage lightweight. |
| Privacy boundary (NFR-11) | Only the two matched participants can read or send messages in the thread. Administrators do not inspect private `UC-20` chat logs; formal dispute evidence is submitted explicitly through `UC-21`. |
| Notification integration (PA5) | When `assigned` unlocks the channel (or when a new message arrives for an inactive participant), TutorBridge may surface an **In-App Notification Bell** alert (`target_area` matched to the recipient, opening the matching thread in the **Floating Chat Dock** via `/messages?thread=<engagement_id>`) without leaking private message text to external email. |

---

## Basic flow

1. After full brokerage fee settlement verifies and records official assignment (prepaid full fee verified, or postpaid final 35% fee verified), TutorBridge automatically unlocks the direct conversation thread between the matched Learner and Tutor.
2. Either participant opens the bottom-right **Floating Chat Dock** (`💬 Chat` — or expands to `/messages`) and sees only `UC-20` conversation threads belonging to their account (in Learner Mode appearing beneath the pinned **Trợ lý AI TutorBridge** assistant; in Tutor Mode displaying only `UC-20` class threads plus the **Hỗ trợ từ Quản trị viên** shortcut to `/support/new`), showing the counterpart's display name, class code/title, current chat state, and latest message preview.
3. The signed-in inbox starts with the conversation list, not a preselected thread. On desktop the wider pane prompts the user to choose a conversation; on mobile the list gives way to the selected thread and provides a back action. Selecting an active thread or following an authorized deep link loads chronological text messages (content, sender and local 24-hour timestamp without a visible timezone suffix).
4. The participant writes a text message (`1..2,000` trimmed characters) in the composer and presses **Enter** or selects **Gửi tin nhắn**. **Shift+Enter** adds a line break. Enter during composition confirms the input method, not the message.
5. The backend service verifies session authentication, participant membership, confirmed fee-settled assignment state, text length bounds, and idempotency token, then persists the message and updates the conversation's latest-message timestamp.
6. Both participants observe the updated message list in real time or on refresh without reloading the page. Official schedule reporting (`UC-17a`) remains a separate action in **Thông báo lịch học**.

---

## Inbox and participant controls

Both the floating dock and `/messages` use the signed-in participant’s view of each class. The [shared interaction rules](shared-ui-ux-guidelines.md#chat-controls) also cover the AI composer.

Selecting **Ghim**, **Bỏ ghim**, **Tắt thông báo** or **Bật thông báo** closes the row menu immediately. The pin, row order, crossed-out bell and participant notification switch reflect the choice while the save is pending. The switch in the name menu stays visible when used directly. Further preference actions wait for the save to finish.

The current view applies only the confirmed preference to the latest conversation data. If the save fails, show an error and restore the last confirmed setting. Keep any messages and unread counts received during the request.

| Action | Effect for this participant | Boundary |
| --- | --- | --- |
| Read messages | Each row counts unread incoming messages. The top-right Chat badge sums those counts, including muted classes. Hide a count of zero. | Opening the list alone does not read a thread. Mark only through the last message actually displayed; a delayed acknowledgement must not clear a newer arrival. Do not count sent messages, AI replies, support links or Bell alerts. |
| Mark unread | **Đánh dấu chưa đọc** moves the read position to before the latest visible incoming message. | Do not create a synthetic message or invent a count in a conversation with no incoming message. |
| Pin or unpin | Keep pinned classes ahead of regular classes. | The fixed AI entry, when available, remains separate. The other participant’s order does not change. |
| Mute or unmute | Use **Tắt thông báo** in the row options or the switch in the participant-name menu. Muting stops new Bell alerts for this conversation. | Messages still arrive and remain unread until viewed. The other account’s preferences do not change. |
| Delete a conversation for me | Hide the thread and its history from the current account. A later message can bring the thread back without restoring the hidden history. | This is not a class cancellation or a remote deletion. The other participant keeps their history. |
| Delete one message for me | Hide a message the current participant sent, only in their own view. | Do not offer this action on received messages. This is not a recall. |
| View personal information | The conversation header shows only the participant name and the menu chevron. Opening that menu reveals **Tắt thông báo** and **Xem hồ sơ**, not inline profile content. **Xem hồ sơ** opens `/tutors/[id]` if an eligible public tutor profile exists, otherwise a separate in-app view at `/messages?thread=<engagement>&view=profile`. | The in-app view is based on the authorized class thread, shows only the counterpart name and role, and does not open or mark the message history as read. No data is shown for an unrelated, hidden, or unavailable chat. Do not use a private account ID or expose account settings, phone numbers or email. |

The row ellipsis opens a compact popover positioned next to its trigger without resizing the row or content pane. It keeps mark unread, pin, mute and personal deletion; the participant-name menu keeps only notification and profile actions. Both popovers fit within the visible viewport and close on outside interaction or Escape; Escape restores focus to the trigger.

Both participants can read formatted text in the transcript. Preserve line breaks and render safe Markdown without interpreting raw HTML, loading embedded images or activating unsafe links. Formatting never expands class access. A disputed class stays read-only for sending; class cancellation still removes the shared records.

## Alternative and exception flows

- **20-A1 · Class not yet fee-settled or assigned (`selected`, `awaiting_payment`, `trial_pending`, `awaiting_postpaid_fee`).** The conversation composer is locked; TutorBridge explains that direct chat unlocks only after fee settlement and class assignment complete, and links back to the transaction flow. Server-side authorization and persistence guards reject message creation until fee settlement completes.
- **20-A2 · Empty, whitespace-only, or over-length message / non-text request.** Block submission when trimmed length is `< 1` or `> 2,000` characters, retain the user's draft text, and show an accessible alert banner (`Chỉ hỗ trợ tin nhắn văn bản`). No file-upload input is rendered.
- **20-A3 · Class cancelled (`cancelled`).** The system immediately closes the conversation channel and **hard-deletes** all stored conversation and message records for that cancelled class. Subsequent visits display **Cuộc trò chuyện đã bị hủy** with zero residual message records remaining.
- **20-A4 · Uncertain network send or duplicate submit.** Preserve the draft message in the composer on failure and deduplicate retries using the client-supplied idempotency key for that participant and conversation.
- **20-A5 · Unauthorized user, guest, or Administrator access.** Access-control rules return zero conversation or message records to non-participants, guests, and Administrators, and server-side write checks reject callers outside the matched Learner–Tutor pair.
- **20-A6 · Escalation to Dispute / Support (`UC-21`).** Chat does not file or adjudicate a dispute. Users must open `UC-21` and attach evidence there.

---

## Data model and API contract (PA5)

- **`public.class_conversations`**: One unique thread per assigned engagement (`engagement_id UNIQUE`, composite FK `(engagement_id, learner_id, tutor_id) REFERENCES public.class_engagements(id, learner_id, tutor_id) ON DELETE CASCADE`), storing `learner_id`, `tutor_id`, and `last_message_at`.
- **`public.class_messages`**: Stores text-only messages (`body` trimmed `1..2,000` characters, zero file/media columns), `sender_id`, `client_message_id` idempotency key (`UNIQUE (conversation_id, sender_id, client_message_id)`), and `created_at`. Foreign key `conversation_id REFERENCES public.class_conversations(id) ON DELETE CASCADE`.
- **Lifecycle unlock & cleanup trigger (`trg_sync_messaging_and_rating_on_engagement_change`)**: Inserts `class_conversations` when `status = 'assigned'` (plus idempotent backfill for pre-existing assigned engagements) and executes `DELETE FROM public.class_conversations WHERE engagement_id = new.id` (cascading deletion to `public.class_messages`) when `status = 'cancelled'`. While `status = 'disputed'`, message history remains read-only and new sends are temporarily paused until arbitration concludes.
- **RLS, RPC & REST API**: Participant-only `SELECT` policies (`class_conversations_participant_select`, `class_messages_participant_select`) explicitly excluding guests, non-participants, and Administrators (`NOT public.is_current_user_admin()`); atomic write RPC `public.send_class_message(p_engagement_id, p_body, p_client_message_id)`; REST endpoints `GET /api/messages/threads`, `GET /api/messages/threads/{engagement_id}`, and `POST /api/messages/threads/{engagement_id}` paired with the bottom-right unified **Floating Chat Dock** and `/messages` full-page fallback (live updates via Realtime + polling fallback) and in-app-only Notification Bell alerts (`direct_message_unlocked`, `direct_message_received`) without emailing private message bodies. Note: **Hỗ trợ từ Quản trị viên** links exclusively to the structured `UC-21` support workflow (`/support/new`), keeping Administrators completely excluded from real-time private `UC-20` chat tables under `NFR-11`.

---

### Participant inbox contract

[Migration order](../../src/supabase/migrations/README.md): apply `20261215120000_chat_inbox_preferences.sql` after the public-class pagination migration. Treat existing history as read at rollout. New incoming messages advance the unread count. Store preferences and hidden history separately for each participant. Never infer these values from notification status.

| Operation | Required behavior |
| --- | --- |
| `GET /api/messages/threads` | Return `total_unread_count` and per-thread `unread_count`, `is_pinned`, `is_muted` and nullable `counterpart_public_tutor_profile_id`. Exclude hidden history from the recipient’s previews and counts. |
| `PATCH /api/messages/threads/{engagement_id}/preferences` | Accept `action`: `mark_read`, `mark_unread`, `pin`, `unpin`, `mute`, `unmute` or `hide`. Require `last_read_message_id` for `mark_read`. A normal read cannot move the cursor backwards. Return the updated thread (or null when hidden) and unread total. |
| `DELETE /api/messages/threads/{engagement_id}/messages/{message_id}` | Only the sender in this engagement may hide the specified message for themselves. Return `204` on success. Preserve the recipient’s copy. |

Validate identity and class membership on every request. Do not accept another participant’s account as the preference owner, a cursor from another class or an unrelated message ID.

## Prototype and review evidence

Open [prototype-direct-messaging.html](prototype-direct-messaging.html) to inspect the original lifecycle scenarios interactively. The captures below illustrate those scenarios, not the new inbox controls. See the [PA5 chat checks](../test/pa5-ui-execution.md#chat-acceptance-checks) for the application scenarios. Screenshots were captured programmatically via [capture-direct-messaging.cjs](../../src/frontend/scripts/capture-direct-messaging.cjs) with zero horizontal overflow at `1440 px` and `390 px`:

### Active text-only chat (post fee settlement)

![Active Learner chat](../images/direct-messaging/01-active-chat-learner-desktop.png)

![Active Tutor chat](../images/direct-messaging/02-active-chat-tutor-desktop.png)

![Active chat mobile 390px](../images/direct-messaging/03-active-chat-mobile.png)

### Locked, validation, cancellation cleanup, and empty states

![Locked before fee settlement](../images/direct-messaging/04-locked-before-fee-desktop.png)

![Text-only validation error](../images/direct-messaging/05-text-only-validation-desktop.png)

![Cancelled class deletes chat records](../images/direct-messaging/06-cancelled-deleted-desktop.png)

![Empty conversations state](../images/direct-messaging/07-empty-threads-desktop.png)

## Current screen behavior
**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

The floating dock reserves space for controls and follows the visible viewport. Opening a conversation and following new messages respect reduced motion. Existing role restrictions still apply.
