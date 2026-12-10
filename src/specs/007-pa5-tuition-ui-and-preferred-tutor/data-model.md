# Data Model & Forward-Only Migration #21: PA5 Role-Tailored Tuition UI/UX & Preferred Tutor Nomination (Wave 007)

**Date**: 2026-12-10 | **Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)  
**Author:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

---

## 1. Schema Evolution Summary (Migration `#21`)

- **File**: `src/supabase/migrations/20261210120000_add_preferred_tutor_nomination.sql`
- **Execution Order**: Runs strictly after Migration `#20` (`20261208180000_sync_payment_ticket_and_intrial_close.sql`). Migrations `#1`–`#20` remain strictly unmodified; Migration `#22` remains reserved for `T5-08` (`UC-20` & `UC-23`).
- **Base Table Count**: Remains **28 base tables** (adds 1 nullable column + 1 partial index + 1 validation trigger on existing `public.tuition_requests` and updates 1 existing RPC `public.publish_tuition_request`).

---

## 2. Table Modification: `public.tuition_requests`

### 2.1. Column Addition

| Column | Type | Nullable | Default | FK / On Delete | Constraints & Semantics |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `preferred_tutor_profile_id` | `uuid` | YES | `NULL` | `REFERENCES public.tutor_profiles(id) ON DELETE SET NULL` | Optional Learner-nominated preferred tutor profile recorded at publication time. Immutable after publication for authenticated callers. |

### 2.2. Index Addition

```sql
create index if not exists tuition_requests_preferred_tutor_idx
  on public.tuition_requests (preferred_tutor_profile_id)
  where preferred_tutor_profile_id is not null;
```

Supports fast lookup of requests nominating a given tutor profile without indexing `NULL` rows.

### 2.3. Validation & Immutability Trigger: `public.guard_tuition_request_preferred_tutor()`

Attached as `BEFORE INSERT OR UPDATE OF preferred_tutor_profile_id ON public.tuition_requests FOR EACH ROW`:

1. **Immutability on `UPDATE`**:
   - If `TG_OP = 'UPDATE'` and `NEW.preferred_tutor_profile_id IS DISTINCT FROM OLD.preferred_tutor_profile_id`:
     - Allow strictly when `NEW.preferred_tutor_profile_id IS NULL` AND `current_user <> 'authenticated'` (for `ON DELETE SET NULL` or administrative maintenance).
     - Otherwise raise exception: `'Preferred tutor selection is immutable after publication'`.
2. **Eligibility Validation when `NEW.preferred_tutor_profile_id IS NOT NULL`** (on `INSERT` or any non-null assignment):
   - Query `account_id, verification_status, is_public` from `public.tutor_profiles` where `id = NEW.preferred_tutor_profile_id`.
   - If not found OR `verification_status <> 'verified'` OR `is_public IS NOT TRUE`:
     - Raise exception: `'Preferred tutor must be a verified public tutor'`.
   - If `account_id = NEW.user_id`:
     - Raise exception: `'Cannot prefer your own tutor profile'`.
3. **Function Privilege Hygiene**:
   - `SECURITY DEFINER SET search_path = ''` so validation reliably inspects `public.tutor_profiles` regardless of caller RLS visibility.
   - `REVOKE ALL ON FUNCTION public.guard_tuition_request_preferred_tutor() FROM public, anon, authenticated;`.

### 2.4. Updated RPC: `public.publish_tuition_request(p_key uuid, p_details jsonb, p_slots jsonb, p_private_address text default '')`

- Preserves the exact 4-parameter signature, `SECURITY DEFINER SET search_path = ''`, Learner-mode session check (`active_role = 'learner'`), idempotency on `(user_id, publication_key)`, private address insert, availability slots insert, and `validate_tuition_schedule(result_id)` verification from Migration `#13`.
- Extracts optional `v_preferred_tutor_profile_id uuid`:
  - Reads `nullif(trim(coalesce(p_details->>'preferred_tutor_profile_id', '')), '')`.
  - If non-empty and not a valid UUID string (caught via `invalid_text_representation` or explicit regex check), raises `'Preferred tutor must be a verified public tutor'`.
  - Inserts `v_preferred_tutor_profile_id` into `public.tuition_requests.preferred_tutor_profile_id`, which fires `trg_tuition_request_preferred_tutor_guard` atomically before commit.
- Retains `REVOKE ALL ... FROM public, anon, authenticated; GRANT EXECUTE ... TO authenticated, service_role;`.

### 2.5. RLS & Column Grants (`X2` Compliance)

- Existing table-level `SELECT` RLS on `public.tuition_requests` (`requests_read`, `requests_applicant_read`, `requests_admin_read`) remains unchanged.
- `preferred_tutor_profile_id` is **NOT** added to `authenticated` column-level `UPDATE` grants; combined with `trg_tuition_request_preferred_tutor_guard`, authenticated clients can never mutate it after creation.
- FastAPI public class endpoints (`GET /api/classes`, `GET /api/classes/{id}`) select explicit `PUBLIC_CLASS_SELECT` columns omitting `preferred_tutor_profile_id` and enforce `ConfigDict(extra="forbid")` so guests and competing tutors never observe nomination metadata.
- Authenticated `GET /api/classes/{id}/viewer-state` reads `preferred_tutor_profile_id` via the caller's JWT and returns only a boolean `is_preferred_tutor` comparing it to the caller's own verified `tutor_profiles.id`.

---

## 3. Backend Domain & API DTO Extensions

### 3.1. `PreferredTutorSummary` (Shared Pydantic & TypeScript Model)

```text
PreferredTutorSummary:
  profile_id: UUID          # public.tutor_profiles.id
  display_name: str         # public.profiles.display_name (fallback "Gia sư đã xác minh")
  avatar_url: str = ""      # public.profiles.avatar_url (empty string if unset)
```

*Strictly zero PII (no email, phone, CCCD, home address, or private revision notes).*

### 3.2. Extended Backend Schemas (`ConfigDict(extra="forbid")`)

| Schema | File | Added Fields |
| :--- | :--- | :--- |
| `CreateTuitionRequestPayload` | `src/backend/schemas/tuition_requests.py` | `preferred_tutor_profile_id: UUID \| None = None` |
| `OwnedTuitionRequest` | `src/backend/schemas/tuition_requests.py` | `preferred_tutor_profile_id: UUID \| None = None`, `preferred_tutor: PreferredTutorSummary \| None = None` |
| `AdminTuitionQueueItem` | `src/backend/schemas/candidate_queue.py` | `preferred_tutor_profile_id: UUID \| None = None`, `preferred_tutor: PreferredTutorSummary \| None = None` |
| `CandidateQueueResponse` | `src/backend/schemas/candidate_queue.py` | `preferred_tutor_profile_id: UUID \| None = None`, `preferred_tutor: PreferredTutorSummary \| None = None` |
| `CandidateQueueApplicant` | `src/backend/schemas/candidate_queue.py` | `is_preferred_tutor: bool = False` |
| `ClassViewerState` | `src/backend/schemas/classes.py` | `is_preferred_tutor: bool = False` |

---

## 4. Dual-Channel Notification Template (`X5` + `user_notifications`)

No schema change to `public.user_notifications` (Migration `#18`) or `public.email_notifications` (Migration `#6` / `#17`) is required.

| Field | Value |
| :--- | :--- |
| `template_key` | `preferred_tutor_invite` *(19th template in `notifications.py`)* |
| `source_event_type` | `preferred_tutor_invite` |
| `source_event_id` | `{tuition_request_id}` |
| `recipient_id` | Nominated tutor's `tutor_profiles.account_id` |
| `target_area` | `"tutor"` |
| `action_href` | `"/classes/{tuition_request_id}"` |
| `title` | `"Người học đề xuất mời bạn ứng tuyển lớp mới"` |
| `body` | `"Một người học vừa đăng yêu cầu học mới và đề xuất mời bạn ứng tuyển. Mở chi tiết lớp để xem lịch học, học phí và gửi đơn ứng tuyển nếu phù hợp."` *(zero Learner PII)* |
| Deduplication | `(source_event_type, source_event_id, recipient_id, template_key)` unique key prevents duplicate inserts; `notify_matching_tutors` skips `recipient_id` via `exclude_account_ids` so the nominated tutor never receives an extra `class_match_alert` for the same request. |

---

## 5. Frontend Transient & Display Models

### 5.1. Calendar-Month Estimated Income (`src/frontend/src/lib/tuition/monthlyIncome.ts`)

```text
CalendarMonthValue:
  year: number              # e.g., 2026
  month: number             # 1..12 (Vietnam UTC+7 default)

MonthlyIncomeEstimate =
  | {
      status: "determined"
      year: number
      month: number
      monthLabel: string    # "MM/YYYY", e.g., "12/2026"
      sessionCount: number  # exact weekday occurrences summed across fixed slots
      estimatedVnd: number  # rounded VND gross estimate before brokerage fee
      isLegacyHourly: boolean
    }
  | {
      status: "undetermined"
      year: number
      month: number
      monthLabel: string
      reason: "flexible_schedule" | "incomplete_schedule" | "invalid_budget"
    }
```

### 5.2. Wizard Local Schedule Anchor (`TuitionRequestWizard.tsx` + `formatters.ts`)

```text
SlotAnchor = "start" | "end"

Local-only wizard state (NEVER serialized into CreateTuitionRequestPayload):
  fixedSlotAnchors: Partial<Record<DayOfWeek, SlotAnchor>>
  fixedSlotOverflowErrors: Partial<Record<DayOfWeek, string>>
```

- Same-day invariant: `0 <= startMinutes < endMinutes <= 1439` (`00:00` through `23:59`).
- `addMinutesToHhmm(startHhmm, durationMinutes)`: returns `""` if `start + duration > 1439` (never clamps to `"23:59"`).
- `subtractMinutesFromHhmm(endHhmm, durationMinutes)`: returns `""` if `end - duration < 0`.
- `computeSameDayTimeBounds(durationMinutes)`:
  - Valid start range: `[0, 1439 - durationMinutes]`
  - Valid end range: `[durationMinutes, 1439]`

### 5.3. Embedded Tutor Directory Scroll & Filter Return State (`PublicTutorDirectory.tsx` + `PublicTutorDetail.tsx`)

- `sessionStorage` key stores `{ returnPath, scrollTop, savedAt }` scoped to the embedded right-column container (or window scroll on standalone `/tutors`).
- `PublicTutorDetail.resolveBackTarget(searchParams)` validates `returnTo`:
  - Accepts safe internal targets starting with `/tutors` OR `/` (strictly rejecting `//`, protocol-relative, or external URLs), restoring `/?subject=...&page=...#tutor-search` on homepage return.
