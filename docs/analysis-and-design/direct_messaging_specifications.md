# PA4 — UC-20 / CHAT-01: Direct In-App Messaging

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
| Feature scope | **Text-only messaging** (`1..2,000` trimmed characters). File uploads, images, audio, and video attachments are not supported. |
| Cancellation & cleanup | When a class is cancelled, the chat channel closes immediately and the system **hard-deletes** the stored conversation and all associated message records to keep storage lightweight. |
| Privacy boundary (NFR-11) | Only the two matched participants can read or send messages in the thread. Administrators do not inspect private `UC-20` chat logs; formal dispute evidence is submitted explicitly through `UC-21`. |
| Notification integration (PA5) | When `assigned` unlocks the channel (or when a new message arrives for an inactive participant), TutorBridge may surface an **In-App Notification Bell** alert (`target_area` matched to the recipient, opening the matching thread in the **Floating Chat Dock** via `/messages?thread=<engagement_id>`) without leaking private message text to external email. |

---

## Basic flow

1. After full brokerage fee settlement verifies and records official assignment (prepaid full fee verified, or postpaid final 35% fee verified), TutorBridge automatically unlocks the direct conversation thread between the matched Learner and Tutor.
2. Either participant opens the bottom-right **Floating Chat Dock** (`💬 Chat` — or expands to `/messages`) and sees only `UC-20` conversation threads belonging to their account (in Learner Mode appearing beneath the pinned **Trợ lý AI TutorBridge** assistant; in Tutor Mode displaying only `UC-20` class threads plus the **Hỗ trợ từ Quản trị viên** shortcut to `/support/new`), showing the counterpart's display name, class code/title, current chat state, and latest message preview.
3. Selecting an active thread loads the chronological text message history (message content, sender identity, and local 24-hour send timestamp without visible timezone suffixes).
4. The participant writes a text message (`1..2,000` trimmed characters) in the composer and submits via **Gửi tin nhắn**.
5. The backend service verifies session authentication, participant membership, confirmed fee-settled assignment state, text length bounds, and idempotency token, then persists the message and updates the conversation's latest-message timestamp.
6. Both participants observe the updated message list in real time or on refresh without reloading the page. Official schedule reporting (`UC-17a`) remains a separate action in **Thông báo lịch học**.

---

## Alternative and exception flows

- **20-A1 · Class not yet fee-settled or assigned (`selected`, `awaiting_payment`, `trial_pending`, `awaiting_postpaid_fee`).** The conversation composer is locked; TutorBridge explains that direct chat unlocks only after fee settlement and class assignment complete, and links back to the transaction flow. Server-side authorization and persistence guards reject message creation until fee settlement completes.
- **20-A2 · Empty, whitespace-only, or over-length message / non-text request.** Block submission when trimmed length is `< 1` or `> 2,000` characters, retain the user's draft text, and show an accessible alert banner (`Chỉ hỗ trợ tin nhắn văn bản`). No file-upload input is rendered.
- **20-A3 · Class cancelled (`cancelled`).** The system immediately closes the conversation channel and **hard-deletes** all stored conversation and message records for that cancelled class. Subsequent visits display **Cuộc trò chuyện đã bị hủy** with zero residual message records remaining.
- **20-A4 · Uncertain network send or duplicate submit.** Preserve the draft message in the composer on failure and deduplicate retries using the client-supplied idempotency key for that participant and conversation.
- **20-A5 · Unauthorized user, guest, or Administrator access.** Access-control rules return zero conversation or message records to non-participants, guests, and Administrators, and server-side write checks reject callers outside the matched Learner–Tutor pair.
- **20-A6 · Escalation to Dispute / Support (`UC-21`).** Chat does not file or adjudicate a dispute. Users must open `UC-21` and attach evidence there.

---

## Implemented data model & API contract (PA5 — Migration `#23`)

- **`public.class_conversations`**: One unique thread per assigned engagement (`engagement_id UNIQUE`, composite FK `(engagement_id, learner_id, tutor_id) REFERENCES public.class_engagements(id, learner_id, tutor_id) ON DELETE CASCADE`), storing `learner_id`, `tutor_id`, and `last_message_at`.
- **`public.class_messages`**: Stores text-only messages (`body` trimmed `1..2,000` characters, zero file/media columns), `sender_id`, `client_message_id` idempotency key (`UNIQUE (conversation_id, sender_id, client_message_id)`), and `created_at`. Foreign key `conversation_id REFERENCES public.class_conversations(id) ON DELETE CASCADE`.
- **Lifecycle unlock & cleanup trigger (`trg_sync_messaging_and_rating_on_engagement_change`)**: Inserts `class_conversations` when `status = 'assigned'` (plus idempotent backfill for pre-existing assigned engagements) and executes `DELETE FROM public.class_conversations WHERE engagement_id = new.id` (cascading deletion to `public.class_messages`) when `status = 'cancelled'`. While `status = 'disputed'`, message history remains read-only and new sends are temporarily paused until arbitration concludes.
- **RLS, RPC & REST API**: Participant-only `SELECT` policies (`class_conversations_participant_select`, `class_messages_participant_select`) explicitly excluding guests, non-participants, and Administrators (`NOT public.is_current_user_admin()`); atomic write RPC `public.send_class_message(p_engagement_id, p_body, p_client_message_id)`; REST endpoints `GET /api/messages/threads`, `GET /api/messages/threads/{engagement_id}`, and `POST /api/messages/threads/{engagement_id}` paired with the bottom-right unified **Floating Chat Dock** and `/messages` full-page fallback (live updates via Realtime + polling fallback) and in-app-only Notification Bell alerts (`direct_message_unlocked`, `direct_message_received`) without emailing private message bodies. Note: **Hỗ trợ từ Quản trị viên** links exclusively to the structured `UC-21` support workflow (`/support/new`), keeping Administrators completely excluded from real-time private `UC-20` chat tables under `NFR-11`.

---

## Prototype and review evidence

Open [prototype-direct-messaging.html](prototype-direct-messaging.html) to inspect all UC-20 states interactively. Screenshots were captured programmatically via [capture-direct-messaging.cjs](../../src/frontend/scripts/capture-direct-messaging.cjs) with zero horizontal overflow at `1440 px` and `390 px`:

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
