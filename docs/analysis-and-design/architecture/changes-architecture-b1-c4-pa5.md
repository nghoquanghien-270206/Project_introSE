# Changes Log: Architecture (`B1`, `C4`) & Managing/Insurance/Ratings/AI CV Specifications (PA4 -> PA5)

> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

## 1. Overview

> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

This changelog records **Nguyễn Thúy Hiền's** PA4-to-PA5 synchronization strictly across Architecture sections **`B1`** (Frontend Technology Stack) and **`C4`** (Managing, Insurance, Notifications & Post-Assignment Handoff Component Map) as well as her companion Use Case specifications (`UC-17`–`UC-19`, `UC-21`, `UC-22`, `UC-23`, `UC-25`).

All updates were synchronized on `18/12/2026` against the finalized PA5 codebase:
- `29` SQL migrations, `33` RLS-protected public tables, `5` public views (`4` security-barrier + `1` security-invoker `class_message_inbox`), and `3` Storage buckets (`1` public `avatars` + `2` private `tutor-credentials`, `insurance-evidence`)
- `17` FastAPI routers and `95` HTTP endpoints
- `28` notification templates (`24` dual-channel In-App Bell + X5 Email + `4` In-App-only for chat and ratings)
- `9` Spec Kits (`001`–`009`)

Historical `b1` and `c4` working artifacts remain archived unchanged; all updates apply directly to the canonical consolidated documents.

## 2. Itemized Changes (PA4 -> PA5)

> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| No. | Part / Deliverable | Correction | Source Evidence (Finalized PA5 Codebase) |
| --- | --- | --- | --- |
| **`PA5-ARCH-B1-01`** | **`B1`** — [Frontend Technology Stack](architecture_system_context.md#1-frontend-technology-stack-b1) | Document `§1 (B1)` synchronization (`37` App Router routes + `1` `/auth/callback`, `9` Spec Kits `001`–`009` incl. Vietnamese `authErrors.ts`, `FloatingChatDock` & `ChatInbox` `#27`, `globals.css` `663` lines with Motion UI keyframes, `react-markdown`/`remark-breaks`, Flexible Tutor Profile `#28`, Role-Prefix Reviewer Masking `#29`, unambiguous `insuranceStatus.ts` badges, UUID-free Admin metadata) and full automated counts (`28` Vitest suites [`275` tests] + `5` `node:test` `.mts` suites + `21` scripts incl. `3` `.test.mjs`). | `src/frontend/package.json`, `globals.css`, `authErrors.ts`, `FloatingChatDock.tsx`, `insuranceStatus.ts`, `src/frontend/src/**/__tests__/*` |
| **`PA5-ARCH-C4-01`** | **`C4`** — [Managing & Insurance Component Map](architecture_container_and_component.md#5-domain-component-map-input-managing--insurance-c4) | Document `§5 (C4)` Mermaid diagram and component/API/DB tables synchronized to `29` SQL migrations, `33` RLS-protected tables, `5` public views (`4` security-barrier + `1` security-invoker `class_message_inbox`), `3` Storage buckets (`1` public `avatars` + `2` private), `17` routers / `95` endpoints, `28` notification templates (`24` dual-channel In-App Bell + X5 multipart HTML/text SMTP+STARTTLS/Resend + `4` In-App-only for chat/ratings; `DISABLE_BACKGROUND_SWEEP=true`), `UC-19` 4-week taught-session ceiling (`HTTP 422`), `getObligationStatusUi` deposit/fee labels, chunked Admin dispute/transaction metadata enrichment, `UC-20` (`#27`)/`UC-23` (`#23`, `#29`) post-assignment/cancellation handoffs, and finalized test counts (`24` BE [`200`] / `28` Vitest [`275`] + `5` `.mts` + `3` `.test.mjs` / `18` PGlite). | `routers/{transactions,payments,bookings,support,admin_disputes,notifications,messages,reviews}.py`, `services/notifications.py`, `insuranceStatus.ts`, Migrations `#10`, `#16`, `#17`, `#18`, `#23`, `#27`, `#28`, `#29` |
| **`PA5-SPEC-INS-01`** | **`UC-17`–`UC-19`, `UC-21`, `UC-22`** — [Insurance Specifications](../insurance-specifications.md) & [PA5 changelog](../../changes_insurance_pa5.md) | Standardized per-section `Author \| Reviewer \| Editor` headers; documented `28` notification templates (`X5` SMTP+STARTTLS/Resend, `DISABLE_BACKGROUND_SWEEP=true`), `UC-19` 4-week taught-session ceiling (`0 .. sessions_per_week × 4`, HTTP `422` + UI dropdown cap), unambiguous `Đã nộp tiền cọc` vs. `Đã thanh toán phí môi giới` badges (`getObligationStatusUi`), and readable Admin queue/case metadata (`Lớp học liên quan`, `Gia sư`, `Mã giao dịch ngân hàng`, `#XXXXXXXX` fallback). | `routers/transactions.py`, `routers/admin_disputes.py`, `InsuranceEstimatorView.tsx`, `AdminDisputeQueue.tsx`, `AdminDisputeDetail.tsx`, `insuranceStatus.ts` |
| **`PA5-SPEC-RATE-01`** | **`UC-23`** — [Rating & Review Specifications](../rating_and_review_specifications.md) & [PA5 changelog](../changes-rating-and-review-specifications-pa5.md) | Standardized per-section `Author \| Reviewer \| Editor` headers; synchronized Migration `#29` (`preserve_reviewer_role_prefix_masking.sql`) and `services/reviews.py` preserving recognized Vietnamese role prefixes (`Phụ huynh`, `Học viên`, `Học sinh`, `Người học`) with normalized casing while masking personal name tokens (`"phụ huynh Gia Huy"` → `"Phụ huynh G*** H***"`, `"Học Văn An"` → `"Học V*** A***"`). | Migration `#29`, `services/reviews.py`, `src/supabase/tests/pa5_migration_29.test.mjs`, `test_tutor_reviews.py` |
| **`PA5-SPEC-AICV-01`** | **`UC-25`** — [AI Tutor CV Specifications](../ai_tutor_cv_specifications.md) & [PA5 changelog](../changes-ai-tutor-cv-specifications-pa5.md) | Standardized per-section `Author \| Reviewer \| Editor` headers; documented `/tutor/ai-cv` workspace, `GET /api/ai/tutor-cv/quota`, `UC-09.2` suspended-tutor `403` guard, and single automatic Gemini model fallback (`GEMINI_MODEL` `gemini-3.6-flash` → `GEMINI_CV_FALLBACK_MODEL` `gemini-3.5-flash-lite`) on timeout/`5xx` with zero quota deduction on failure and persisted `model_name`. | `routers/tutor_cv.py`, `services/gemini_cv.py`, `src/frontend/src/app/tutor/ai-cv/page.tsx`, `test_gemini_cv.py` |

## 3. Verification & Evidence Boundaries

> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

Functional PA5 staging execution lives in [UC-18_UC-19_UC-25_test_cases.md](../../test/UC-18_UC-19_UC-25_test_cases.md) (`45/45` Pass) within [test-plan.md](../../test/test-plan.md) (`146/146` Pass); this log tracks architecture (`B1`, `C4`) and UC specification synchronization only.
