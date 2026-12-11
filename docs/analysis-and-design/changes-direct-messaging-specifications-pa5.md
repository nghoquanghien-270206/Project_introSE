# Changes Log: Direct In-App Messaging Specifications (PA4 -> PA5)

> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

---

## 1. Overview

This changelog records the PA4-to-PA5 synchronization note added to [direct_messaging_specifications.md](direct_messaging_specifications.md) (`UC-20`) prior to full-stack PA5 implementation.

---

## 2. Itemized Changes (PA4 -> PA5)

| No. | Area | PA4 Baseline | PA5 Synchronized Specification | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-CHAT-01** | Notification Integration | Specified `/messages` unlocking on `assigned` and hard deletion on `cancelled` without mentioning the shared Header Notification Bell. | Documented optional **In-App Notification Bell** integration (`action_href = '/messages'`, role-matched `target_area`) when `assigned` unlocks the channel or a message arrives, strictly prohibiting private message bodies from being sent to external email. | Ensures `UC-20` integrates cleanly with `public.user_notifications` while preserving `NFR-11` privacy. |
| **PA5-CHAT-02** | Full-Stack Implementation (Migration `#23`, `/api/messages`, `/messages`, Disputed Read-Only & Realtime) | Marked database tables, RLS policies, and API endpoints as proposed only. | Finalized Migration `#23` (`class_conversations`, `class_messages`, participant-only/Admin-deny RLS, `send_class_message` RPC, `trg_sync_messaging_and_rating_on_engagement_change`), `/api/messages/*` REST endpoints, activated `/messages` Header navigation for Learner & Tutor (strictly hidden for Guest & Admin) with `/bookings` & `/transactions/[id]` shortcuts, read-only lock during `disputed`, and live updates via Realtime + polling fallback. | Completes end-to-end `UC-20` delivery for PA5 Build 3 with verified `NFR-11` isolation and hard deletion on cancellation. |
