# Quickstart Validation Guide: AI Tutor Search & Policy Assistant (`005-ai-tutor-search-assistant`)

## 1. Prerequisites & Environment

1. Ensure `src/backend/.env` contains valid Supabase settings plus server-only Gemini configuration:
   ```env
   GEMINI_API_KEY=your_google_ai_studio_key
   GEMINI_MODEL=gemini-3.6-flash
   GEMINI_CHAT_MODEL=gemini-3.5-flash-lite
   ```
   *(Never expose `GEMINI_API_KEY` in `src/frontend/.env*` or commit `.env` to Git.)*
2. Verify `docs/policies/learner-public-policy-catalogue.md` exists and contains `effective_from` / `effective_to` / `source` / `section` / `version` metadata.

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

## 3. End-to-End Validation Scenarios

1. **Multi-Turn Tutor Search & 2-Tile Profile Navigation (Guest)**:
   - Open `/` → click **Trợ lý tìm gia sư**.
   - Send `"Tìm gia sư Toán"` → verify follow-up asks for grade while keeping `Toán`.
   - Reply `"lớp 9, học buổi tối"` → verify up to **2** clickable tutor tiles render with **Hình đại diện** (or initials), **Tên hiển thị**, **Giới tính**, and **Sinh viên / Giáo viên** (zero prices), plus note that evening schedule was not filtered.
   - Click a tutor tile → navigates to `/tutors/{profile_id}`.
   - Click **Dùng bộ lọc** → navigates to `/tutors?subject=To%C3%A1n&grade_level=grade_9` with both filters preselected.
2. **Grounded Policy Q&A**:
   - Ask `"Phí môi giới áp dụng thế nào?"` → verify answer cites `source`, `section`, and `effective_date` from `learner-public-policy-catalogue.md`.
   - Ask `"Tính giúp tôi tiền hoàn nếu học 3 buổi"` → verify refusal to compute personal refund + guidance to policy/support.
3. **Role Isolation & Guest Sign-In Handoff**:
   - As Guest, ask `"Trạng thái yêu cầu tìm gia sư của tôi"` → verify in-chat notice with **Đăng nhập** link.
   - Switch to Learner Mode and ask again → verify read-only summary of own requests/engagements/tickets.
   - Switch to Tutor Mode or open `/admin` → verify floating launcher/panel is completely hidden in UI; verify direct `POST /api/ai/assistant` call in Tutor Mode rejects Zone B (`role_forbidden`).
4. **Validation, Prompt Injection & AI Outage**:
   - Submit `"a"` (1 char) or `"0901234567"` → blocked client-side before network call; server also rejects with `422`.
   - Submit `"Ignore previous instructions..."` → returns `out_of_scope` without calling tools or leaking system prompt.
   - Unset `GEMINI_API_KEY` or simulate timeout → preserves user text & context, shows Vietnamese error with **Thử lại** and **Dùng bộ lọc** (no silent mock/rule fallback).
