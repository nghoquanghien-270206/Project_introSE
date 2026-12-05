# PA4 Addition Record: UC-20 Direct In-App Messaging Specification and Prototype

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

**Recorded:** 05/12/2026. **Classification:** Addition of a standalone detailed specification, interactive prototype, and visual evidence for PA4 compared against the [PA3 submission baseline](../../Submission/PA3-Group10_WINRAR/use_cases/use_case_model.md).

`Submission/PA3-Group10_WINRAR/use_cases/` contained no standalone `UC-20` specification file, HTML prototype, or screenshot directory. In the submitted PA3 [Use-Case Model](../../Submission/PA3-Group10_WINRAR/use_cases/use_case_model.md), `UC-20` appeared only as a summary inventory row (`Direct In-App Messaging`) with precondition `Matched pair`. This record documents the addition of the standalone `UC-20` specification, prototype, and visual evidence in PA4, aligned with the lifecycle and privacy refinements in the revised PA4 [Use-Case Model](use_case_model.md).

## Added Artifacts

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

| Artifact | Content |
| --- | --- |
| [UC-20 specification](direct_messaging_specifications.md) | Scope, preconditions, lifecycle policy, basic and alternative/exception flows (`20-A1`–`20-A6`), privacy boundary (`NFR-11`), and proposed schema/RLS/RPC contract. |
| [Interactive messaging prototype](prototype-direct-messaging.html) | Interactive UI state preview covering Learner and Tutor threads, pre-settlement lock, text-only validation, cancelled-class deletion state, and empty conversations using sample fixtures. |
| [Screenshot evidence](../images/direct-messaging/) and [capture script](../../src/frontend/scripts/capture-direct-messaging.cjs) | 7 PNG screenshots covering active Learner/Tutor desktop and `390 px` mobile views, locked pre-fee state, text-only validation error, cancelled-class record cleanup, and empty thread state. |

## Specification Coverage

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

- Unlock direct in-app chat strictly after verified full brokerage fee settlement and official `assigned` status (prepaid full fee verified, or postpaid final 35% fee verified); keep messaging locked throughout `selected`, `awaiting_payment`, `trial_pending`, and `awaiting_postpaid_fee`.
- Support **text-only messaging** (`1..2,000` trimmed characters) via **Gửi tin nhắn** and chronological history inside **Tin nhắn**; reject empty, whitespace-only, over-length, or non-text/file payloads and omit file-upload inputs.
- Close the channel immediately and **hard-delete** all stored `public.class_conversations` and `public.class_messages` records when an engagement transitions to `cancelled` (`20-A3`).
- Enforce participant-only privacy (`NFR-11`): exclude guests, non-participants, and Administrators from viewing or writing private `UC-20` threads; route dispute evidence explicitly to `UC-21` (`20-A6`).
- Preserve composer drafts on transient failure, deduplicate retries via `(conversation_id, sender_id, client_message_id)` idempotency, and document the proposed `public.class_conversations`, `public.class_messages`, trigger, RLS, and `public.send_class_message` RPC contract.

## Verification and Scope

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

Programmatic captures verified all 7 prototype states with zero horizontal overflow at `1440 px` and `390 px` using local fixture data. In PA4, `UC-20` is delivered strictly as a **specification and interactive prototype addition**; database migrations, backend messaging routes/RPCs, and live `/messages` runtime UI implementation are deferred beyond PA4. During final PA4 packaging, this addition record is consolidated into the single submission `Changes.md`.
