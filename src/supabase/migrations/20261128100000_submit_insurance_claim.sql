-- User-JWT claim submission. Financial snapshots never come from the browser.
create or replace function public.submit_insurance_claim(
  p_engagement_id uuid, p_reason text, p_sessions_taught smallint, p_stopped_at timestamptz
) returns public.insurance_claims
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_eng public.class_engagements;
  v_fee bigint;
  v_unit bigint;
  v_end timestamptz;
  v_refund bigint;
  v_ticket uuid;
  v_claim public.insurance_claims;
begin
  if v_user is null or not exists (
    select 1 from public.profiles p where p.id = v_user
      and p.is_tutor = true and p.active_role = 'tutor'
  ) then raise exception 'Verified tutor mode required'; end if;
  if p_reason is null or char_length(trim(p_reason)) < 10 or char_length(p_reason) > 1000
     or p_sessions_taught is null or p_sessions_taught < 0 or p_stopped_at is null
  then raise exception 'Invalid claim input'; end if;

  select * into v_eng from public.class_engagements
    where id = p_engagement_id and tutor_id = v_user for update;
  if not found or v_eng.official_start_date is null or v_eng.status = 'cancelled'
  then raise exception 'Eligible engagement not found'; end if;
  v_end := (v_eng.official_start_date + 31)::timestamp at time zone 'Asia/Ho_Chi_Minh';
  if p_stopped_at < v_eng.official_start_date::timestamp at time zone 'Asia/Ho_Chi_Minh'
     or p_stopped_at >= v_end or now() >= v_end or p_stopped_at > now()
  then raise exception 'Outside insurance coverage'; end if;
  if exists (select 1 from public.insurance_claims c where c.engagement_id = p_engagement_id
      and c.status in ('submitted', 'under_review', 'approved'))
  then raise exception 'Active claim already exists' using errcode = '23505'; end if;

  select coalesce(sum(pl.amount_received_vnd), 0)::bigint into v_fee
  from public.payment_ledger pl
  join public.payment_obligations po on po.id = pl.obligation_id
  where po.engagement_id = p_engagement_id
    and po.kind in ('prepaid_fee', 'postpaid_fee') and pl.status = 'matched';
  if v_fee <= 0 then raise exception 'Settled brokerage fee required'; end if;
  v_unit := case when v_eng.tuition_unit = 'hour'
    then round(v_eng.tuition_amount_vnd::numeric * v_eng.session_duration_minutes / 60)::bigint
    else v_eng.tuition_amount_vnd end;
  v_refund := least(v_fee, round(greatest(0, v_fee::numeric -
    v_eng.commission_rate * p_sessions_taught * v_unit) / 1000) * 1000)::bigint;

  insert into public.support_tickets (engagement_id, opened_by, category, description, status)
    values (p_engagement_id, v_user, 'insurance', p_reason, 'open') returning id into v_ticket;
  insert into public.insurance_claims (
    engagement_id, ticket_id, claimant_id, reason, official_start_date,
    coverage_end_at, sessions_taught, tuition_per_session_vnd, fee_paid_vnd,
    commission_rate, calculated_refund_vnd, status
  ) values (
    p_engagement_id, v_ticket, v_user, p_reason, v_eng.official_start_date,
    v_end, p_sessions_taught, v_unit, v_fee, v_eng.commission_rate, v_refund, 'submitted'
  ) returning * into v_claim;
  return v_claim;
end $$;
revoke all on function public.submit_insurance_claim(uuid, text, smallint, timestamptz)
  from public, anon, authenticated;
grant execute on function public.submit_insurance_claim(uuid, text, smallint, timestamptz)
  to authenticated;
