# PR63 versus M2 durable drafts
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** pending | **Editor:** Ức Nguyễn Anh Võ

Checked2026-11-29 after Anh Võ identified PR63 as the approved schema. Evidence is the local merge object `cd6a57756fde8ad7e0122d8581dcaecc3ffb99d3` (parents9103360/a96a2b4), titled `Merge pull request #63 ... feat/pa4-x1-shared-schema`. `git merge-base --is-ancestor cd6a577 HEAD` succeeded. No checkout/reset/pull or applied migration was needed to inspect it. The web PR page could not be fetched, so no current online comment/review content is asserted.

The merge diff adds the X1 architecture document, four evidence images, three foundation migrations and updates the migration README. These are the approved baseline inputs already present in the feature worktree.

| Capability | PR63 object / evidence | M2 implication |
| --- | --- | --- |
| Published Tuition data | `tuition_requests`, `tuition_request_private_details`, `availability_slots`, `class_applications`, `tuition_request_events` in20261126091000 | Reuse existing structures and privacy/lifecycle rules. |
| Publication and lifecycle | `publish_tuition_request`, `select_tuition_candidate`, `withdraw_tuition_application`, `close_tuition_request`, `reopen_tuition_recruitment` | Keep authoritative RPCs. A draft publish wrapper must call the existing publication transaction, not duplicate its side effects through HTTP. |
| Owner foreign key | Tuition uses `public.profiles`; request has unique `(id,user_id)` | New draft candidate must refer to this owner source and composite owner/request identity. |
| Draft persistence/revisions | No `tuition_request_drafts`, save/discard/publish-draft RPC or saved-revision contract in the merge's migrations | PR63 approval cannot be recorded as approval of this new additive extension. |
| Existing `draft` text | Only `draft_teaching_areas` in Tutor schema/projection grants | Tutor-specific field, not storage for private Learner request drafts. Do not repurpose it. |

Reproduce with `git diff --name-only cd6a577^1 cd6a577`, `git show cd6a577:docs/analysis-and-design/architecture/x1_shared_database_schema.md`, and `git grep -n -i draft cd6a577 -- src/supabase/migrations`.

## Reviewable next change

[Draft table/RLS candidate](../contracts/draft-schema-review.sql) and [transaction/acceptance review package](../contracts/draft-schema-review.md) now distinguish the approved X1 baseline from the new private-draft extension. They remain outside the auto-applied migrations directory. They propose exact replay metadata and same-owner publication FK checks; no production RPC, endpoint or saved-to-server indicator was enabled.

The7 existing Pydantic draft-validation tests passed again. No PostgreSQL runtime was available through psql/Docker on PATH; candidate SQL execution/transactions/RLS are unverified. M2/T031/T032/T034 remain incomplete until the additive contract is actually reviewed; approval/version/PR must be recorded rather than inferred from the earlier baseline merge.

Suggested message for the schema owner (not sent): “Phần X1 trong PR63 đã có trên nhánh của Võ và mình giữ nguyên. Spec triển khai lại có thêm lưu nháp Tuition trên server; PR63 chưa có bảng/RPC cho phần này. Nhờ review gói draft-schema-review: owner Learner-only, revision/replay, FK cùng chủ và publish atomic dùng RPC cũ. Sau khi chốt mình mới đưa migration bổ sung vào luồng triển khai.”
