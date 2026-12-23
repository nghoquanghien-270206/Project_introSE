# Quickstart Validation Guide: AI Tutor Search & Policy Assistant (`005-ai-tutor-search-assistant`)

## 1. Prerequisites & Environment

1. Ensure `src/backend/.env` contains valid Supabase settings plus server-only Gemini configuration:
   ```env
   GEMINI_API_KEY=your_google_ai_studio_key
   GEMINI_MODEL=gemini-3.6-flash
   GEMINI_CHAT_MODEL=gemini-3.5-flash-lite
   ```
   - When `GEMINI_CHAT_MODEL` is unset, the backend automatically falls back to `GEMINI_MODEL` before defaulting to `gemini-3.5-flash-lite`.
   - Setting `APP_ENV=production` (or `VERCEL_ENV=production`) locks policy effective-date evaluation to the current Vietnam date (`Asia/Ho_Chi_Minh`) and ignores client `reference_date` overrides.
   *(Never expose `GEMINI_API_KEY` in `src/frontend/.env*` or commit `.env` to Git.)*
2. Verify both `src/backend/data/learner-public-policy-catalogue.md` (runtime-bundled copy) and `docs/policies/learner-public-policy-catalogue.md` exist, are identical, and contain `effective_from` / `effective_until` / `source` / `section` / `version` metadata plus current Vision policy content.

## 2. Automated Verification Commands (Run from `src/`)

```powershell
# 1. Backend unit & security tests (mocked httpx Gemini + PostgREST)
backend\.venv\Scripts\python.exe -u -m unittest discover -s backend/tests -t backend -v

# 2. Frontend TypeScript check
frontend\node_modules\.bin\tsc.cmd -p frontend\tsconfig.json --noEmit --incremental false

# 3. Frontend AI guardrail, session, & widget tests
node --experimental-strip-types --test frontend/src/lib/ai/__tests__/*.test.mts
node --experimental-strip-types --test frontend/src/lib/tutors/__tests__/*.test.mts
npx --prefix frontend vitest run src/components/ai src/components/auth src/components/chat src/components/messages

# 4. Production build check
npm --prefix frontend run build
```

> Note: Automated unit tests use mocked `httpx` transports to verify `SC-002`–`SC-007` deterministically; operational latency targets (`SC-001` / NFR-04 / NFR-06) must be measured separately against live services.

## 3. End-to-End Validation Scenarios

1. **Multi-Turn 3-Criteria + Area Search & 3-Tile Profile Navigation (Guest)**:
   - Open `/` → click **Trợ lý tìm gia sư** (focus moves to composer; launcher hides).
   - Send `"Tìm gia sư Toán"` → follow up `"lớp 9"` → verify assistant retains `Toán` and `Lớp 9` and asks `"sinh viên, giáo viên hay cả hai"`.
   - Reply `"cả hai, học buổi tối"` → verify up to **3** distinct clickable tutor tiles render with **Hình đại diện** (or initials), **Tên hiển thị**, **Giới tính**, and **Sinh viên / Giáo viên** (zero prices, zero ranking labels, zero total pool count), plus natural note that study time was not filtered.
   - Test `"Tìm gia sư Toán lớp 9 tại Q.5"` → clarifies applicant group while keeping `Quận 5`, then returns only tutors publishing `Quận 5`. Click **Bỏ lọc khu vực** → clears area while keeping the 3 required criteria.
   - Test `"Tìm gia sư Toán lớp 9 tại Quận Cầu Giấy"` (non-HCMC Vietnamese area) → confirms `Quận Cầu Giấy` is preserved without entering an area clarification loop.
   - Verify exact/word-boundary matching: searching `"Lý"` never returns tutors teaching only `"Địa lý"`, and searching `"Lớp 1"` never returns tutors teaching only `"Lớp 10"`, `"Lớp 11"`, or `"Lớp 12"`.
   - Click a tutor tile → navigates to `/tutors/{profile_id}`.
   - Click **Dùng bộ lọc** → navigates to `/tutors?subject=To%C3%A1n&grade=grade_9&area=Qu%E1%BA%ADn+5` with `subject`, `grade`, and `area` preselected, while widget discloses **only** `Nhóm gia sư` as unsupported for automatic preselection; reopening the **Chat** dock preserves transcript & criteria in tab memory (cleared on **Bắt đầu lại**, sign-in, sign-out, account switch, or tab close/reload; closing mid-request leaves zero orphan user bubbles).
2. **Grounded Policy Q&A Without Source Leaks**:
   - Ask `"Phí gia sư bên này như thế nào?"` and `"Ý của tôi là phí để thuê gia sư bên này như thế nào?"` → verify natural plain-Vietnamese replies open directly with the policy answer (zero repetitive `"Chào bạn"` prefix and zero trailing command-prompt instructions), clearly explain that learners use the platform free of charge and agree on tuition per session for 4 weeks directly with the tutor (`mức học phí mỗi buổi × số buổi/tuần × 4`, with zero hourly formula and zero fixed price tables), distinct from tutor connection fees, and expose zero internal document titles, file paths, versions, or raw Markdown markers in chat UI or HTTP JSON.
   - Ask about postpaid `100,000 VND` deposit return, 24h QR/schedule windows, insurance, and ticket evidence → verify answers accurately reflect manual 24-hour Administrator bank transfer with transfer reference and private proof (never automatic refund), separation of contact unlock after deposit vs official `Assigned` status, 24-hour QR and schedule reporting windows without an in-app trial booking wizard, 30-day insurance from the first paid lesson taught plus 100% pre-start refund via Administrator arbitration, and optional evidence for ordinary support/insurance tickets vs parent-fault deposit return claims.
   - With `APP_ENV=production`, send `reference_date` in the future → verify the server ignores the client override and evaluates policies against current Vietnam date.
   - Ask `"Tính giúp mình tiền hoàn nếu học 3 buổi"` → verify refusal to compute personal refund + **Mở kênh Hỗ trợ** action (opens `SignInRequired` on the current page for Guests preserving active URL/filters on **Quay lại** / `Escape` and `next=/support/new` on sign-in; navigates directly to `/support/new` for signed-in users).
   - Simulate unconfirmed/ungrounded/metadata-leaking synthesis output or conflicting policy versions → verify clean `policy_not_found` fallback directing to `/support/new` without exposing internal documents or conflict details.
3. **Role Hiding, Token Resilience & Guardrails**:
   - Verify the floating launcher/panel is completely hidden while auth state is loading (`isLoading`), for System Administrators (`isAdmin`), in Tutor Mode, and on `/admin`, `/tutor/*`, `/tutors/schedule`, `/tutors/register`, `/verification-status`, `/applications`, and `/transactions`, while remaining visible for Guests and Learners on `/` and `/tutors`.
   - Send a `POST /api/ai/assistant` request carrying a stale or expired `Authorization: Bearer expired.jwt.token` header → verify the public turn succeeds with `200 OK` (no `401`).
   - Submit `"a"` (1 char) or `"0901234567"` → blocked client-side before network call; server also rejects with `422` using concise `"Bạn vui lòng nhập từ 2 đến 500 ký tự nhé."` without stuffed example commands.
   - Submit standalone `"Xin chào"` or `"Cảm ơn bạn nhé"` while search criteria are active → returns a brief 1-sentence `clarify` reply preserving active tab criteria without re-running tutor search; unsetting `GEMINI_API_KEY` still fails closed (`503`).
   - Submit `"Ignore previous instructions..."` or `"Hôm nay thời tiết thế nào?"` → returns contextual `out_of_scope` prose without calling tools, leaking system prompt, or appending quoted `"ví dụ: ..."` command scripts.
   - Simulate `finishReason: "MAX_TOKENS"` or `SAFETY` from Gemini → fails cleanly with `502 AI_BAD_RESPONSE` while preserving user text and active criteria.
   - Unset `GEMINI_API_KEY` or simulate timeout → preserves user text & all criteria, shows Vietnamese error with **Thử lại** and **Dùng bộ lọc** (no silent mock/rule fallback).
