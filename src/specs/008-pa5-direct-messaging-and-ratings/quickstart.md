# Quickstart & Verification Playbook: PA5 Wave 008 (`UC-20` & `UC-23`)

**Branch**: `feat/pa5-008-direct-messaging-and-ratings`

---

## 1. Database Replay & RLS Audit (PGlite — Migrations `#1`–`#23`)

```powershell
Set-Location "d:\1-Project_introSE\src\supabase"
node --test tests/*.test.mjs
```

Expected: All suites pass (`12/12` files including `pa5_migration_23.test.mjs` and extended `rls_x2_audit.test.mjs`), confirming:
- Migration `#23` replays cleanly after `#1`–`#22` (and `#1`–`#22` are unchanged).
- `class_conversations` auto-creates on `assigned` and hard-deletes (cascading `class_messages`) on `cancelled`.
- Guest, unrelated users, and Administrators receive `0` rows from `class_conversations` and `class_messages`.
- `submit_tutor_review` (30-day window), `update_tutor_review` (7-day window), cancellation revocation (`is_revoked = true`), `mask_reviewer_display_name`, and `recalculate_tutor_rating_stats` (`>= 4.00` → `is_featured_tutor = true`) all behave deterministically.

---

## 2. Backend Unit & Contract Tests (FastAPI)

```powershell
Set-Location "d:\1-Project_introSE\src\backend"
.\.venv\Scripts\python.exe -m unittest discover -s tests -p "test_*.py" -v
```

Expected: All backend unit tests pass (including new `test_direct_messaging.py` and `test_tutor_reviews.py` and updated `test_notifications.py`), verifying `in_app_only=True` produces `0` `email_notifications` inserts for chat/review events and `403` for Admin access to `/api/messages/*`.

---

## 3. Frontend Static, Unit, Component & Prototype Checks

```powershell
Set-Location "d:\1-Project_introSE\src\frontend"
npx tsc --noEmit --incremental false
npm run lint
npm run test:unit
npm run test:components
node --test scripts/*.test.mjs
npm run test:prototype
npm run build
```

Expected: `0` TypeScript errors, `0` ESLint errors, `100%` unit/Vitest/script/prototype tests green, `next build` green across all routes including `/messages` and `/bookings/[engagementId]/review`.

---

## 4. Playwright Multi-Viewport, Dev-Overlay & Live Visual Review Gate

```powershell
Set-Location "d:\1-Project_introSE\src\frontend"
$env:VISUAL_QA_DIR = "d:\1-Project_introSE\src\frontend\.next\visual-qa-008"
node scripts/verify-home-integration.mjs
node scripts/verify-home-role-layout.mjs
node scripts/verify-messaging-and-reviews.mjs
node scripts/verify-pa5-dev-overlay.mjs
```

Visually inspect screenshots at `1,280 × 720`, `1,440 × 900`, and `390 × 844`:
1. `/messages` (Learner active chat, Tutor active chat, locked pre-fee, cancelled hard-deleted, mobile `390 px`, Admin access-denied).
2. `/bookings/[engagementId]/review` (eligible 30-day form, validation alert, submitted editable 7-day card, locked 7-day, revoked cancelled, expired 30-day).
3. `/tutors/[id]` (score box, **`★ Gia sư nổi bật`** gold badge, masked Learner names, zero raw PII) and `/` Homepage (`★ Gia sư tiêu biểu` prioritizing Featured Tutors, 6-portrait cap, zero `Xem tất cả` button).
4. Global Header across all 4 roles (`Guest: 3`, `Learner: 6` with `Tin nhắn`, `Tutor: 5` with `Tin nhắn`, `Admin: 4` without `Tin nhắn`).

---

## 5. Doc Hygiene, Policy Parity, Graphify & `/speckit-converge`

- Verify `docs/policies/learner-public-policy-catalogue.md` and `src/backend/data/learner-public-policy-catalogue.md` have identical SHA-256 hashes.
- Verify `0` internal Spec Kit, PR number, commit SHA, or branch name references inside `docs/`.
- Run `graphify update .` from repo root.
- Run strict formal `/speckit-converge` confirming `✅ Converged (0 findings)` with `tasks.md` unchanged byte-for-byte after completion.
