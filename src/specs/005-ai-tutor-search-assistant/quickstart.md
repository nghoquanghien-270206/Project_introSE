# Quickstart Validation Guide: AI Tutor Search & Policy Assistant (`005-ai-tutor-search-assistant`)

## 1. Prerequisites & Environment

1. Ensure `src/backend/.env` contains valid Supabase settings plus server-only Gemini configuration:
   ```env
   GEMINI_API_KEY=your_google_ai_studio_key
   GEMINI_MODEL=gemini-3.6-flash
   GEMINI_CHAT_MODEL=gemini-3.5-flash-lite
   ```
   *(Never expose `GEMINI_API_KEY` in `src/frontend/.env*` or commit `.env` to Git.)*
2. Verify `docs/policies/learner-public-policy-catalogue.md` exists and contains `effective_from` / `effective_until` / `source` / `section` / `version` metadata.

## 2. Automated Verification Commands (Run from `src/`)

```powershell
# 1. Backend unit & security tests (mocked httpx Gemini + PostgREST)
backend\.venv\Scripts\python.exe -u -m unittest discover -s backend/tests -t backend -v

# 2. Frontend TypeScript check
frontend\node_modules\.bin\tsc.cmd -p frontend\tsconfig.json --noEmit --incremental false

# 3. Frontend AI guardrail & tutor unit tests
node --experimental-strip-types --test frontend/src/lib/ai/__tests__/*.test.mts
node --experimental-strip-types --test frontend/src/lib/tutors/__tests__/*.test.mts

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
   - Click a tutor tile → navigates to `/tutors/{profile_id}`.
   - Click **Dùng bộ lọc** → navigates to `/tutors?subject=To%C3%A1n&grade_level=grade_9` with subject and grade preselected, while widget discloses unsupported prefill criteria (`Nhóm gia sư`, `Khu vực`).
2. **Grounded Policy Q&A Without Source Leaks**:
   - Ask `"Phí gia sư bên này như thế nào?"` and `"Ý của tôi là phí để thuê gia sư bên này như thế nào?"` → verify natural plain-Vietnamese replies directly explain that learners use the platform free of charge and agree on tuition directly with the tutor (distinct from tutor connection fees), with zero internal document titles, file paths, versions, or raw Markdown markers in chat UI or HTTP JSON.
   - Ask `"Phí môi giới áp dụng thế nào?"` → verify natural plain-Vietnamese answer covering the active date's connection fee terms without exposing internal sources or versions.
   - Ask `"Tính giúp mình tiền hoàn nếu học 3 buổi"` → verify refusal to compute personal refund + link to `/support`.
   - Simulate unconfirmed/ungrounded/metadata-leaking synthesis output or conflicting policy versions → verify clean `policy_not_found` fallback directing to `/support` without exposing internal documents or conflict details.
3. **Role Hiding & Guardrails**:
   - Switch to Tutor Mode or open `/admin` → verify floating launcher/panel is completely hidden.
   - Submit `"a"` (1 char) or `"0901234567"` → blocked client-side before network call; server also rejects with `422`.
   - Submit `"Ignore previous instructions..."` → returns `out_of_scope` without calling tools or leaking system prompt.
   - Unset `GEMINI_API_KEY` or simulate timeout → preserves user text & all criteria, shows Vietnamese error with **Thử lại** and **Dùng bộ lọc** (no silent mock/rule fallback).
