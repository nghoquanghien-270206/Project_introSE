-- REVIEW CANDIDATE ONLY: not applied, not in auto-run migration directory.
-- Scope: anonymous column permissions. Authenticated cross-owner access must
-- be assessed separately; this is not a complete RLS remediation.
-- X1 revoked PUBLIC privileges, then granted table-wide SELECT to anon.
-- Remove that table-wide anon grant and allowlist published request columns.
-- Preserve published board/detail and nested availability reads.

begin;
revoke select on public.tuition_requests from anon;
grant select (
  id, title, subject, additional_subjects, grade, budget, price_unit,
  learning_mode, public_street, district, public_area, student_information,
  tutor_requirements, student_notes, schedule_type, sessions_per_week,
  session_minutes, status, created_at, needs_spec_review
) on public.tuition_requests to anon;

-- Existing slots_read references r.user_id in its OR branch. Even anonymous
-- public reads require that column privilege when this policy applies.
-- Keep the existing owner/applicant policy for authenticated callers only;
-- anonymous callers receive a policy using public columns exclusively.
alter policy slots_read on public.availability_slots to authenticated;
drop policy if exists slots_anon_public_read on public.availability_slots;
create policy slots_anon_public_read on public.availability_slots
  for select to anon using (
    exists (
      select 1 from public.tuition_requests r
      where r.id = request_id
        and r.status in ('available', 'in_trial')
        and not r.needs_spec_review
    )
  );
commit;

-- Not granted to anon: user_id, publication_key, closure_reason, closed_at,
-- updated_at. needs_spec_review is needed by the backend's public filter.
-- Do not alter existing authenticated/service
-- publication or lifecycle grants as part of this narrowly scoped candidate.
-- Validate on isolated PostgreSQL/PostgREST before shared-dev application:
-- anonymous select public fields + slots succeeds;
-- anonymous select user_id/publication_key/* is denied;
-- backend public endpoints still succeed and protected owner endpoints retain
-- their original authenticated behavior. Inspect effective inherited grants:
-- revoking one direct grant is insufficient if another role grants SELECT.
