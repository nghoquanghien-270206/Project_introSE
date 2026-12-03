# PA4 — UC-20 / CHAT-01: Direct In-App Messaging

**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

**Sources:** [Use-Case Model UC-20](use_case_model.md) and [Shared UI/UX standards](shared-ui-ux-guidelines.md).

---

## Scope, preconditions, and lifecycle policy

Matched Learners and Tutors exchange real-time **text-only** messages directly inside TutorBridge to discuss learning goals, study materials, and lesson coordination. Unlike pre-payment selection (`UC-16`), direct chat is **only unlocked after full fee settlement and official class assignment** (`class_engagements.status = 'assigned'`), and is **immediately cancelled with hard deletion of all stored conversation and message records** if the class is later cancelled (`status = 'cancelled'`).

| Item | Requirement |
| --- | --- |
| Primary actors | Learner (Parent / Student) and Verified Tutor belonging to the same assigned class engagement (`class_engagements`). |
| Entry | **Tin nhắn** in the authenticated Learner or Tutor navigation, or the direct message action on an assigned class detail view. |
| Preconditions | Both accounts are signed in; the engagement has completed brokerage fee settlement and transitioned to `assigned` (`assigned_at IS NOT NULL`); the signed-in user is either `learner_id` or `tutor_id` of that engagement. |
| Feature scope | **Text-only messaging** (`1..2,000` trimmed characters). File uploads, images, audio, and video attachments are not supported. |
| Cancellation & cleanup | When an engagement is cancelled (`status = 'cancelled'`), the chat channel closes immediately and the system **hard-deletes** the `class_conversations` row along with all associated `class_messages` rows (`ON DELETE CASCADE`) to keep database storage lightweight. |
| Privacy boundary (NFR-11) | Only the two matched participants can read or send messages in the thread. Administrators do not inspect private `UC-20` chat logs; formal dispute evidence is submitted explicitly through `UC-21`. |

---

## Basic flow

1. After full brokerage fee settlement verifies and records `status = 'assigned'` (prepaid full fee verified, or postpaid final 35% fee verified), TutorBridge automatically creates the `class_conversations` thread for `(engagement_id, learner_id, tutor_id)`.
2. Either participant opens **Tin nhắn** and sees only conversation threads belonging to their account, showing the counterpart's display name, class code/title, current chat state, and latest message preview.
3. Selecting an active thread loads the chronological text message history (`body`, sender identity, and local 24-hour send timestamp without visible timezone suffixes).
4. The participant writes a text message (`1..2,000` trimmed characters) in the composer and submits via **Gửi tin nhắn**.
5. The backend/RPC (`public.send_class_message`) verifies session authentication, participant membership, `class_engagements.status = 'assigned'`, text bounds, and optional `client_message_id` idempotency, then persists the message in `public.class_messages` and updates `last_message_at`.
6. Both participants observe the updated message list in real time / refresh without reloading the page. Official schedule reporting (`UC-17a`) remains a separate action in **Thông báo lịch học**.

---

## Alternative and exception flows

- **20-A1 · Class not yet fee-settled or assigned (`selected`, `awaiting_payment`, `trial_pending`, `awaiting_postpaid_fee`).** The conversation composer is locked; TutorBridge explains that direct chat unlocks only after fee settlement and class assignment completes, and links back to the transaction flow. Server-side triggers and `send_class_message` reject direct inserts (`Direct chat unlocks only after fee settlement and class assignment`).
- **20-A2 · Empty, whitespace-only, or over-length message / non-text request.** Block submission when trimmed length is `< 1` or `> 2,000` characters, retain the user's draft text, and show an accessible alert banner (`Chỉ hỗ trợ tin nhắn văn bản`). No file-upload input is rendered.
- **20-A3 · Class cancelled (`status = 'cancelled'`).** Trigger `trg_sync_messaging_and_rating_on_engagement_change` immediately executes `DELETE FROM public.class_conversations WHERE engagement_id = new.id`, cascading deletion to every row in `public.class_messages`. Subsequent visits display **Cuộc trò chuyện đã bị hủy** with zero residual message rows in database storage.
- **20-A4 · Uncertain network send or duplicate submit.** Preserve the draft message in the composer on failure and deduplicate retries using `(conversation_id, sender_id, client_message_id)`.
- **20-A5 · Unauthorized user, guest, or Administrator access.** RLS policies (`class_conversations_participant_select`, `class_messages_participant_select`) return zero rows to non-participants, guests, and Administrators, while `send_class_message` rejects callers outside `(learner_id, tutor_id)`.
- **20-A6 · Escalation to Dispute / Support (`UC-21`).** Chat does not file or adjudicate a dispute. Users must open `UC-21` and attach evidence there.

---

## Proposed data model & API contract

*(Database migrations and backend routes are not included in this documentation/prototype PR and will be synchronized in the implementation branch.)*

- **`class_conversations` (proposed)**: One unique thread per assigned engagement (`engagement_id UNIQUE REFERENCES class_engagements(id) ON DELETE CASCADE`), storing `learner_id`, `tutor_id`, `last_message_at`. Creation is blocked unless `class_engagements.status = 'assigned'`.
- **`class_messages` (proposed)**: Stores text-only messages (`body` trimmed `1..2,000` characters, no file/media columns), `sender_id`, `client_message_id` idempotency key, `created_at`. Foreign key `conversation_id REFERENCES class_conversations(id) ON DELETE CASCADE`.
- **Automatic unlock & cleanup rule**: Open thread when `status = 'assigned'` and **hard-delete** `class_conversations` (cascading to all `class_messages`) when `status = 'cancelled'`.
- **Proposed RPC / Endpoint**: `send_class_message(p_engagement_id, p_body, p_client_message_id)` verifying participant ownership and `status = 'assigned'`.

---

## Prototype and review evidence

Open [prototype-direct-messaging.html](prototype-direct-messaging.html) to inspect all UC-20 states interactively. Screenshots were captured programmatically via [direct-messaging-capture-and-check.cjs](direct-messaging-capture-and-check.cjs) with zero horizontal overflow at `1440 px` and `390 px`:

### Active text-only chat (post fee settlement)

![Active Learner chat](../images/direct-messaging/01-active-chat-learner-desktop.png)

![Active Tutor chat](../images/direct-messaging/02-active-chat-tutor-desktop.png)

![Active chat mobile 390px](../images/direct-messaging/03-active-chat-mobile.png)

### Locked, validation, cancellation cleanup, and empty states

![Locked before fee settlement](../images/direct-messaging/04-locked-before-fee-desktop.png)

![Text-only validation error](../images/direct-messaging/05-text-only-validation-desktop.png)

![Cancelled class deletes chat records](../images/direct-messaging/06-cancelled-deleted-desktop.png)

![Empty conversations state](../images/direct-messaging/07-empty-threads-desktop.png)
