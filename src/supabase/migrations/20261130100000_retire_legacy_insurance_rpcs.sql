-- Preserve applied migration history while retiring the old PR #69 API contract.
-- Current user/admin flows use operation-id aware RPCs from 20261129110000.
revoke execute on function public.submit_insurance_claim(uuid, text, smallint, timestamptz)
  from public, anon, authenticated, service_role;
revoke execute on function public.decide_support_ticket(uuid, text, text)
  from public, anon, authenticated, service_role;
