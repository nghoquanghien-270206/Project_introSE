# Changes Log: Direct In-App Messaging Specifications (PA4 -> PA5)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

---

## 1. Overview
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

This changelog records the PA4-to-PA5 synchronization note added to [direct_messaging_specifications.md](direct_messaging_specifications.md) (`UC-20`) prior to full-stack PA5 implementation.

---

## 2. Itemized Changes (PA4 -> PA5)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

| No. | Area | PA4 Baseline | PA5 Synchronized Specification | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-CHAT-01** | Notification Integration | Specified `/messages` unlocking on `assigned` and hard deletion on `cancelled` without mentioning the shared Header Notification Bell. | Documented optional **In-App Notification Bell** integration (`action_href = '/messages'`, role-matched `target_area`) when `assigned` unlocks the channel or a message arrives, strictly prohibiting private message bodies from being sent to external email. | Ensures `UC-20` integrates cleanly with `public.user_notifications` while preserving `NFR-11` privacy. |
| **PA5-CHAT-02** | Full-Stack Implementation (Migration `#23`, `/api/messages`, `/messages`, Disputed Read-Only & Realtime) | Marked database tables, RLS policies, and API endpoints as proposed only. | Finalized Migration `#23` (`class_conversations`, `class_messages`, participant-only/Admin-deny RLS, `send_class_message` RPC, `trg_sync_messaging_and_rating_on_engagement_change`), `/api/messages/*` REST endpoints, `/bookings` & `/transactions/[id]` shortcuts, read-only lock during `disputed`, and live updates via Realtime + polling fallback. | Completes end-to-end `UC-20` delivery for PA5 Build 3 with verified `NFR-11` isolation and hard deletion on cancellation. |
| **PA5-CHAT-03** | Shopee-Style Bottom-Right Unified Chat Dock & Role Scoping | Accessed `UC-20` exclusively via a top Header **Tin nhắn** (`/messages`) link and rendered AI Tutor Search in a separate floating button. | Replaced the top Header **Tin nhắn** navigation link with a unified bottom-right **Floating Chat Dock** (`💬 Chat`), pinning **Trợ lý AI TutorBridge** first in Guest/Learner Mode, hiding AI in Tutor Mode to show only `UC-20` class threads plus a safe **Hỗ trợ từ Quản trị viên** shortcut (`/support/new`), hiding the Chat Dock completely for Administrators (`NFR-11`), and preserving `/messages` as an optional full-screen fallback. | Unifies chat entry without crowding the Header while keeping strict `NFR-11` privacy isolation for Administrators. |

## Current PA5 presentation
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

The dock could overlap actions and conversation scrolling always animated. The floating dock reserves space for controls and follows the visible viewport. Opening a conversation and following new messages respect reduced motion. Existing role restrictions still apply.
