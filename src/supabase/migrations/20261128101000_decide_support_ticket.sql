-- Resolve the ticket, claim and decision in one transaction under Admin JWT.
create or replace function public.decide_support_ticket(
  p_ticket_id uuid, p_outcome text, p_reason text
) returns public.arbitration_decisions
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_ticket public.support_tickets;
  v_decision public.arbitration_decisions;
begin
  if v_user is null or not exists (
    select 1 from public.profiles p where p.id = v_user and p.is_admin = true
  ) then raise exception 'Admin required' using errcode = '42501'; end if;
  if p_outcome not in ('approve_insurance_refund', 'approve_deposit_refund', 'reject', 'no_payout')
     or p_reason is null or char_length(trim(p_reason)) < 5
  then raise exception 'Invalid decision input'; end if;
  select * into v_ticket from public.support_tickets where id = p_ticket_id for update;
  if not found then raise exception 'Ticket not found'; end if;
  if v_ticket.status in ('resolved', 'closed') or exists (
    select 1 from public.arbitration_decisions where ticket_id = p_ticket_id
  ) then raise exception 'Ticket already decided' using errcode = '23505'; end if;
  if (p_outcome = 'approve_insurance_refund' and
      (v_ticket.category <> 'insurance' or not exists (
        select 1 from public.insurance_claims where ticket_id = p_ticket_id)))
    or (p_outcome = 'approve_deposit_refund' and v_ticket.category <> 'deposit')
  then raise exception 'Decision does not match ticket'; end if;
  insert into public.arbitration_decisions (ticket_id, decided_by, outcome, reason)
    values (p_ticket_id, v_user, p_outcome, p_reason) returning * into v_decision;
  update public.support_tickets set status = 'resolved', updated_at = now() where id = p_ticket_id;
  update public.insurance_claims set status = case when p_outcome = 'approve_insurance_refund'
    then 'approved' else 'rejected' end, updated_at = now() where ticket_id = p_ticket_id;
  return v_decision;
end $$;
revoke all on function public.decide_support_ticket(uuid, text, text) from public, anon, authenticated;
grant execute on function public.decide_support_ticket(uuid, text, text) to authenticated;
