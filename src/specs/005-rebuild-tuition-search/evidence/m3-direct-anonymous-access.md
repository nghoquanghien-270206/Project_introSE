# M3 — Direct anonymous PostgREST access
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** shared database owner (pending) | **Editor:** Ức Nguyễn Anh Võ

Observed2026-11-29 on the actual configured shared Supabase dev project. No login, credential collection, new account, RPC, write, migration or load test was performed. Only8 GET requests using the matched public/anon project key, each limited to1 row. No field values, tokens, project keys or raw response bodies were written to logs/evidence.

## Result:7 passed,1 failed

| Probe | HTTP / observation | Outcome |
| --- | --- | --- |
| `public_tutors(profile_id,display_name)` |200,1 row | Expected public access |
| `tuition_requests(id,title)` |200,1 row | Expected public access |
| `tuition_requests(user_id,publication_key)` |200,1 row | **Failed privacy boundary**: fields excluded from the public API are directly readable by anonymous PostgREST callers |
| `tuition_request_private_details(request_id)` |401 | Guest denied |
| `class_applications(id)` |401 | Guest denied |
| `tutor_applications(id)` |401 | Guest denied |
| `tutor_credentials(id)` |401 | Guest denied |
| `tutor_payout_accounts(id)` |401 | Guest denied |

This finding concerns owner identity/publication-reference metadata. The observed five private-table denials do not establish all contact/address/Storage security. No claim of password, full-address or credential-image exposure is made. The preceding12/12 backend/readiness result remains valid for its API-only scope; it never tested bypassing that API.

## Source and proposed remediation

PR63/X1 `20261126091000_create_tuition_foundation.sql` grants table-wide SELECT on `tuition_requests` to `anon,authenticated` (line585) and public-row visibility through `requests_read` (line651). Row filtering permits published rows; it does not hide particular columns. Backend PUBLIC_COLUMNS filtering does not protect direct REST access to the underlying table.

[Narrow anonymous grant candidate](../contracts/anonymous-tuition-select-hardening.sql) replaces table-wide anonymous SELECT with the public-column allowlist. It is intentionally outside auto-run migrations and has not been applied or executed by PostgreSQL. Owner review must confirm inherited privileges and public board/nested-slot compatibility. It does not claim to remediate authenticated cross-owner reads, which still need real actor testing and a broader private/public projection contract if the same exposure exists there.

Before shared deployment: validate exact effective grants, public allowlist and rejected private-column/* probes on isolated PostgreSQL/PostgREST; check owner publication/history/context compatibility. Allocate a new migration timestamp from the latest branch and obtain shared DB review. Do not silently rewrite applied PR63 migrations.

## Reproduction

From `src/backend`, with existing ignored `.env` and matched frontend config:

```powershell
python -m unittest discover -s tests -p test_anonymous_access_guard.py -q
python tests/integration/run_anonymous_access.py
```

Redacted output is ignored `backend/test-results/m3-anonymous-access.json`. The runner rejects service/secret/authenticated keys and mismatched project config. A failing privacy probe exits1; do not convert this finding into a pass because backend output is filtered. Three guard unit tests exercise publishable/legacy anon acceptance and service/malformed rejection; they do not validate the proposed SQL fix.

M3/T061 remain incomplete. Next real acceptance includes authenticated owner/other-owner/Tutor/Admin boundaries, Storage and transaction/concurrency behavior once the group has agreed test setup. No fixed test-account count is introduced here. Suggested DB-owner review message (not sent): “Mình kiểm tra Guest trực tiếp PostgREST và thấy tuition_requests cho đọc user_id/publication_key. API đang ẩn đúng nhưng grant SELECT cả bảng trong X1 vẫn mở hai cột này. Mình đã chuẩn bị allowlist quyền anon để review, chưa chạy lên dev; nhờ kiểm tra thêm quyền authenticated và compatibility trước khi đưa migration bổ sung.”

## Follow-up after user-applied anonymous grants

2026-11-29: Anh Võ supplied a SQL Editor screenshot showing both anon column privileges false. A fresh real anonymous8-probe run now has0 failures. However, real browser board smoke failed401 and API readiness fell to11/12. Isolated GETs confirmed tuition_requests public fields200 but availability_slots401/PostgREST42501. X1 slots_read applies to anon and references tuition_requests.user_id; narrowing column grants also blocks that policy's nested read.

The original grant-only instructions were incomplete for existing slot-policy compatibility. The local candidate now additionally restricts existing slots_read to authenticated and supplies a separate anonymous policy referencing only public request id/status/review flag. needs_spec_review remains granted for the API's public filter. This follow-up policy change has not been applied or verified on the server. Do not restore access to user_id/publication_key to hide the regression; verify anonymous8/8 AND API12/12/browser public board after the corrected policy is applied. Current security-column check is fixed, but the complete regression remains unresolved.

## Verified after user ran the follow-up SQL

2026-11-29: Anh Võ reported running the additional slot-policy SQL. Fresh real checks now pass: anonymous direct PostgREST8/8 (private column probe denied), local API readiness12/12, and actual browser3109->8002 board/search200 plus Guest protection. Zero mutations were made by the verification tools. The preceding unresolved compatibility checkpoint is superseded by these observed results. The user applied the SQL manually; no migration deployment or authenticated full-RLS acceptance is asserted. Code and candidate SQL remain uncommitted in the tuition-speckit worktree for handoff.
