# Research & Design Decisions: PA5 Auth Error Localization & X5 Email Hardening

## Decision 1: Strict Precedence & Structured Flags in `authErrors.ts` / `AuthContext.tsx`
- **Decision**: Evaluate authentication error signals in strict order: (1) network/server/timeout/rate-limit (`status === 0`, `408`, `429`, `>= 500`, `fetch failed`, `timed out`, `rate limit`), (2) exact GoTrue error codes (`same_password`, `weak_password`, `email_not_confirmed`, `user_already_exists`, `email_exists`, `email_address_invalid`, `signup_disabled`, `otp_disabled`, `user_banned`, `invalid_credentials`, `session_expired`, `session_not_found`, `bad_jwt`, `invalid_jwt`, `refresh_token_not_found`, `refresh_token_already_used`, `otp_expired`, `flow_state_expired`), (3) tightly bounded message patterns (never matching bare `"otp"` or `"identit"` or `"tồn tại"`), (4) neutral action-specific fallback (never blaming email/password on unknown `sign_in` errors, and never revealing `user_not_found` on `sign_in`/`request_password_reset`). Return structured `existingAccount?: boolean` from `signUp` and `retryable?: boolean` from `requestPasswordReset`.
- **Rationale**: Eliminates false positives (`info@hotpot.vn` matching `"otp"`, `identity_not_found` matching `"identit"`, network `status: 0` blaming wrong password) and enables UC-04 branch 2a (keep form + show retryable error on 429/503/network) vs branch 2b (neutral confirmation on missing/Google-only accounts).
- **Alternatives considered**: Keeping string-substring matching in UI pages — rejected because translated Vietnamese strings can contain negations (`"không tồn tại"`) and duplicate logic across pages.

## Decision 2: Handling Supabase Silent Duplicate Sign-Up (`identities: []`)
- **Decision**: In `AuthContext.signUp()`, inspect `data?.user?.identities`: when `Array.isArray(data?.user?.identities) && data.user.identities.length === 0`, return `{ success: false, existingAccount: true, error: "Email này đã được đăng ký. Hãy đăng nhập hoặc đặt lại mật khẩu." }` without calling `setPendingEmail(email)`.
- **Rationale**: Under Supabase email-confirmation mode, duplicate sign-ups return HTTP 200 with empty `identities` and send zero OTP emails. Without this check, users are redirected to `/verify` with no email ever arriving.
- **Alternatives considered**: Letting users proceed to `/verify` — rejected because `/verify` becomes an unrecoverable dead end.

## Decision 3: Verification Page Email Precedence & Double-Click Guard
- **Decision**: In `AuthContext`, initialize `pendingEmail` to `""` (empty string) when `isSupabaseConfigured` is true (keeping `"learner@example.test"` only for local demo simulation when Supabase is unconfigured), and update `sessionStorage["tb_pending_email"]` inside `setPendingEmail` whenever a real email is set during registration or unverified sign-in. On `/verify`, prioritize `searchParams.get("email")` -> fresh `pendingEmail` -> `sessionStorage["tb_pending_email"]`, and disable `"Gửi lại mã xác minh"` with a `resending` boolean while the request is in flight.
- **Rationale**: Fixes stale `sessionStorage` overriding newly attempted unverified sign-ins, removes production dummy-email OTP calls, and prevents double-click 429 errors.

## Decision 4: Single-Occurrence Dynamic Details & Cross-Client Safe HTML Emails
- **Decision**: Keep `build_notification_content()` complete (including dynamic reason/feedback/schedule text) for In-App Bell and `render_body()` plain-text emails, and pass dedicated concise HTML intro sentences from `_email_presentation_meta()` for the 6 dynamic-context templates so each dynamic detail renders exactly once inside the left-aligned `meta_block`. Structure `render_html_body()` with `<head>` (`charset=utf-8`, `viewport`), `<td>`-level borders/padding/background (compatible with Gmail, Apple Mail, Outlook Desktop), `overflow-wrap:anywhere;word-break:break-word`, and newline-to-`<br>` conversion after `html.escape(..., quote=True)`.
- **Rationale**: Removes visual duplication in Gmail while keeping plain-text and bell notifications self-contained and improving mobile/Outlook rendering.

## Decision 5: Two-Phase Broadcast Delivery & Shared `db_client` in Serverless Mode
- **Decision**: Refactor `notify_matching_tutors()` into two phases:
  - **Phase 1**: Iterate all matched tutors and enqueue `user_notifications` + `email_notifications` with `deliver_now=False` using the shared `db_client`, collecting newly created `email_notifications` records (`isinstance(res, dict) and bool(res.get("recipient_email")) and res.get("status") == "pending"`).
  - **Phase 2**: If `is_background_sweep_disabled()` and `EMAIL_PROVIDER != "disabled"`, deliver up to `IMMEDIATE_BROADCAST_DELIVERY_CAP` (10) collected email outbox records concurrently (bounded `asyncio.Semaphore(5)`) reusing `db_client` in `deliver_notification_row(..., db_client=client)`.
  - Also wire `deliver_now=is_background_sweep_disabled()` in `routers/tuition_requests.py` (`candidate_selected`, `tuition_request_closed_tutor`) and `services/classes.py` (`direct_booking_accepted`, `direct_booking_declined`), and short-circuit `deliver_notification_row()` early when `EMAIL_PROVIDER == "disabled"` to avoid redundant renders and PATCHes.
- **Rationale**: Guarantees 100% of in-app bell alerts and outbox rows persist even if outbound SMTP is slow; prevents in-app-only tutors from consuming email cap; cuts 10-tutor Gmail broadcast latency from ~20–30s sequential down to ~3–6s bounded concurrent within Vercel's timeout window.

## Decision 6: Security & Schema Integrity Hardening (TLS, UUIDv5, Cron Secret, URL & Email Sanitization)
- **Decision**:
  1. Pass `context=ssl.create_default_context()` to both `smtplib.SMTP_SSL(...)` and `smtp.starttls(...)`.
  2. Set `EmailMessage` RFC 5322 `Date` (`formatdate(localtime=False)`) and `Message-ID` (`make_msgid(domain=...)`), validate `recipient_email` against commas/semicolons/whitespace/CRLF (single valid address only), and use `(os.getenv("EMAIL_FROM") or "").strip() or "no-reply@tutorbridge.example"`.
  3. Add `_sanitize_relative_href(href)` rejecting `//`, `/\`, control chars, or non-leading-slash values, and apply `quote(..., safe="")` to `eng_id` and `prof_id`.
  4. In `services/reviews.py:update_engagement_review`, compute `source_event_id=str(uuid5(NAMESPACE_URL, f"tutor_review_updated:{result['id']}:{result.get('updated_at', '')}"))` so PostgreSQL `uuid not null` accepts it deterministically.
  5. In `routers/internal_jobs.py:verify_cron_secret`, match `payment_provider.py` by enforcing fail-closed when `APP_ENV in {"production", "staging"}` OR `VERCEL_ENV == "production"`.
- **Rationale**: Closes real production security and PostgreSQL runtime failures discovered during adversarial QC with minimal, surgical edits.
