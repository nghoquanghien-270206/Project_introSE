# Changes Log: Direct In-App Messaging Specifications (PA4 -> PA5)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

---

## 1. Overview
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

The [submitted PA4 specification](../../Submission/PA4-Group10_WINRAR/use_cases/direct_messaging_specifications.md) defined the class lifecycle. The [PA5 specification](direct_messaging_specifications.md) adds runtime messaging and individual inbox controls. See the [chat change index](../changes-chat-pa5.md) for the affected documents.

---

## 2. Itemized Changes (PA4 -> PA5)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

| No. | Area | PA4 Baseline | PA5 Synchronized Specification | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-CHAT-01** | Notification Integration | Specified `/messages` unlocking on `assigned` and hard deletion on `cancelled` without mentioning the shared Header Notification Bell. | Documented optional **In-App Notification Bell** integration (`action_href = '/messages'`, role-matched `target_area`) when `assigned` unlocks the channel or a message arrives, strictly prohibiting private message bodies from being sent to external email. | Ensures `UC-20` integrates cleanly with `public.user_notifications` while preserving `NFR-11` privacy. |
| **PA5-CHAT-02** | Full-Stack Implementation (Migration `#23`, `/api/messages`, `/messages`, Disputed Read-Only & Realtime) | Marked database tables, RLS policies, and API endpoints as proposed only. | Finalized Migration `#23` (`class_conversations`, `class_messages`, participant-only/Admin-deny RLS, `send_class_message` RPC, `trg_sync_messaging_and_rating_on_engagement_change`), `/api/messages/*` REST endpoints, `/bookings` & `/transactions/[id]` shortcuts, read-only lock during `disputed`, and live updates via Realtime + polling fallback. | Completes end-to-end `UC-20` delivery for PA5 Build 3 with verified `NFR-11` isolation and hard deletion on cancellation. |
| **PA5-CHAT-03** | Shopee-Style Bottom-Right Unified Chat Dock & Role Scoping | The specification proposed **Tin nhắn** in role navigation or entry from an assigned class. AI Tutor Search used a separate floating button. | Replaced the top Header **Tin nhắn** navigation link with a unified bottom-right **Floating Chat Dock** (`💬 Chat`), pinning **Trợ lý AI TutorBridge** first in Guest/Learner Mode, hiding AI in Tutor Mode to show only `UC-20` class threads plus a safe **Hỗ trợ từ Quản trị viên** shortcut (`/support/new`), hiding the Chat Dock completely for Administrators (`NFR-11`), and preserving `/messages` as an optional full-screen fallback. | Unifies chat entry without crowding the Header while keeping strict `NFR-11` privacy isolation for Administrators. |
| **PA5-CHAT-04** | Composer and transcript | The class prototype submitted text with a button and displayed plain text. | Match AI keyboard behavior on both class surfaces. Render safe Markdown from the text without embedding media. | Users can insert line breaks deliberately without sending unfinished input. |
| **PA5-CHAT-05** | Reading and organization | The prototype counted classes and had no persistent read position. | Count incoming unread messages per participant and in total. Mark unread, pin and mute per class; start existing history as read. | A muted class can still have unread messages. A previously read class contributes zero. |
| **PA5-CHAT-06** | Personal deletion | Cancellation removed the entire shared conversation. There was no personal cleanup option. | Hide a thread through its current history or hide one sent message for the sender only. Only cancellation removes all shared records. | Clearing one inbox does not erase another participant’s history. |
| **PA5-CHAT-07** | Identity | The prototype showed the participant’s name and role. | Open a limited participant view and link only to an eligible public tutor profile. | The class remains private and learners do not acquire a public account page. |
| **PA5-CHAT-08** | Compact inbox actions and separate profile view | PA4 showed participant identity inline and did not have operational disclosure controls. | Start on the signed-in inbox list. Anchor the row ellipsis and name menu without reflow. Put the notification switch and **Xem hồ sơ** in the name menu. Open the eligible public tutor page or a separate participant-only identity view after explicit selection. | Leaves more space for messages and preserves privacy and keyboard navigation. |
| **PA5-CHAT-09** | Personal preferences | The PA4 prototype offered no pin or mute action. | Change row order and indicators immediately in the dock and full inbox. Confirm the saved setting or restore it with an error if the request fails. | A slow save no longer holds the menu open or replaces newer messages with an older preview. |

## Current PA5 presentation
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

The dock could overlap actions and conversation scrolling always animated. The floating dock reserves space for controls and follows the visible viewport. Opening a conversation and following new messages respect reduced motion. Existing role restrictions still apply.
