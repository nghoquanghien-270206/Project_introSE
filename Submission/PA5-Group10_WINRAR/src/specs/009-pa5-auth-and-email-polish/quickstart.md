# Quickstart Verification Guide: PA5 Auth & X5 Email Hardening

## Prerequisites
- Backend virtualenv: `src/backend/.venv`
- Frontend dependencies installed: `src/frontend/node_modules`

## 1. Backend Verification
```powershell
Set-Location src/backend
.\.venv\Scripts\python.exe -m unittest discover -s tests -p "test_*.py" -v
```
Expected: 100% tests pass, including:
- HTML email single-occurrence dynamic detail assertions + XSS escaping + viewport/table-cell markup checks
- SMTP `multipart/alternative` + `ssl.create_default_context()` + `Date`/`Message-ID` headers + malformed recipient abandonment
- Resend `text` + `html` dual payload
- Two-phase `notify_matching_tutors` tests: (a) 10 in-app-only + 1 confirmed tutor -> 11 bell alerts & 1 immediate send; (b) 11 confirmed tutors -> 11 bell alerts, 10 immediate sends, 1 remaining `pending` drained cleanly by `dispatch_pending_notifications`
- Serverless immediate delivery on `candidate_selected`, `tuition_request_closed_tutor`, `direct_booking_accepted`, `direct_booking_declined`
- `tutor_review_updated` valid UUID `source_event_id`
- `verify_cron_secret` fail-closed when `VERCEL_ENV` is `production`/`preview` or `CHANGE_ME_CRON_SECRET` is used, and UTF-8 safe (`401` on non-ASCII headers)

## 2. Frontend Verification
```powershell
Set-Location src/frontend
npm run lint
npm run test:unit
npx vitest run
npm run build
```
Expected:
- `eslint`: 0 errors
- `test:unit`: 13/13 pass
- `npx vitest run`: discovers and passes **all** test files under `src/components/**/__tests__/*.test.tsx` AND `src/lib/**/__tests__/*.test.ts` (including `authErrors.test.ts` and `AuthFlows.test.tsx`)
- `next build`: 29/29 static pages, exit 0
