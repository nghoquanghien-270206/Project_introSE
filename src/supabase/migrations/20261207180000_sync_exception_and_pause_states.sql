-- ============================================================================
-- Migration #19: Sync Payment Exception Obligations, Arbitration Cancellation &
-- Paused Recruitment States
-- ============================================================================
-- 1. Update public.resolve_payment_exception (drop old 8-arg signature first!)
-- 1b. Update public.reopen_engagement_recruitment so consent-based reopening
--     always records 'recruitment_reopened' even when request is already 'available'.
-- 2. complete_manual_disbursement: clear any remaining 'exception' obligation
--    on completed payment_exception payouts.
-- 3. record_arbitration_decision: support optional p_ledger_id (or select newest
--    non-completed exception ledger), cancel 'exception' obligations on engagement
--    cancellation, and overwrite stale 'selection_expired' pause reason with
--    'class_cancelled'.
-- 4. close_tuition_request: clear recruitment_paused_at and reason when Learner
--    explicitly closes a tuition request.
-- 5. Idempotent backfill for existing pre-Migration-19 rows.
-- ============================================================================

-- 1. Update public.resolve_payment_exception (drop old 8-arg signature first!)
drop function if exists public.resolve_payment_exception(
  uuid, uuid, text, text, bigint, boolean, text, uuid
);

create or replace function public.resolve_payment_exception(
  p_ledger_id uuid,
  p_operation_id uuid,
  p_disposition text,
  p_participant_reason text,
  p_approved_refund_vnd bigint default 0,
  p_learner_consent boolean default false,
  p_internal_note text default '',
  p_ticket_id uuid default null,
  p_learner_reopen_consent boolean default false
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := auth.uid();
  v_pl public.payment_ledger;
  v_po public.payment_obligations;
  v_ce public.class_engagements;
  v_disp public.payment_exception_dispositions;
  v_payout_account_id uuid;
  v_status text;
  v_now timestamptz := now();
begin
  if v_admin is null or not exists (
    select 1 from public.profiles p where p.id = v_admin and p.is_admin = true
  ) then
    raise exception 'Admin privileges required';
  end if;

  select * into v_pl from public.payment_ledger where id = p_ledger_id for update;
  if not found or v_pl.status <> 'exception' then
    raise exception 'Exception payment ledger entry not found';
  end if;

  if p_operation_id is not null then
    select * into v_disp
    from public.payment_exception_dispositions
    where ledger_id = v_pl.id and operation_id = p_operation_id
    limit 1;
    if found then
      return jsonb_build_object(
        'disposition_id', v_disp.id,
        'status', v_disp.status,
        'engagement_id', v_disp.engagement_id,
        'deduplicated', true
      );
    end if;
  end if;

  select * into v_po from public.payment_obligations where id = v_pl.obligation_id for update;
  select * into v_ce from public.class_engagements where id = v_po.engagement_id for update;

  if p_disposition = 'reinstate_with_learner_consent' then
    if not p_learner_consent then
      raise exception '18-A6: Explicit Learner consent required for late transfer reinstatement';
    end if;
    if exists (
      select 1 from public.class_applications ca
      where ca.request_id = v_ce.tuition_request_id
        and ca.id <> v_ce.selected_application_id
        and ca.status in ('selected', 'trial_scheduled', 'assigned')
    ) then
      raise exception 'Another candidate already holds an active selection or assignment';
    end if;
    v_status := 'closed_no_payout';
  elsif p_disposition = 'refund_unapplied_transfer' then
    select tpa.id into v_payout_account_id
    from public.tutor_payout_accounts tpa
    where tpa.account_id = v_ce.tutor_id
      and tpa.is_active = true
      and tpa.verification_status = 'verified'
    order by tpa.is_default desc, tpa.created_at desc limit 1;
    if v_payout_account_id is null then
      raise exception 'Verified tutor payout account required to issue unapplied transfer refund';
    end if;
    v_status := 'approved';
  elsif p_disposition = 'apply_or_close_no_refund' then
    v_status := 'closed_no_payout';
  else
    raise exception 'Invalid payment exception disposition';
  end if;

  insert into public.payment_exception_dispositions (
    ledger_id, engagement_id, ticket_id, disposition, learner_consent_recorded,
    participant_reason, internal_note, approved_refund_vnd, payout_account_id,
    status, operation_id
  ) values (
    v_pl.id, v_ce.id, p_ticket_id, p_disposition, coalesce(p_learner_consent, false),
    trim(p_participant_reason), coalesce(p_internal_note, ''), coalesce(p_approved_refund_vnd, 0),
    v_payout_account_id, v_status, p_operation_id
  )
  returning * into v_disp;

  if p_disposition = 'reinstate_with_learner_consent' then
    update public.payment_obligations set status = 'paid', updated_at = v_now where id = v_po.id;
    if v_po.kind = 'postpaid_deposit' then
      update public.class_engagements
      set status = 'trial_pending', contact_released_at = coalesce(contact_released_at, v_now), updated_at = v_now
      where id = v_ce.id;

      perform set_config('app.tb_allow_assignment_reopen', '1', true);
      update public.class_applications
      set status = 'selected'
      where id = v_ce.selected_application_id and status = 'closed_unselected';
      perform set_config('app.tb_allow_assignment_reopen', '0', true);

      update public.tuition_requests
      set recruitment_paused_at = null, recruitment_pause_reason = '', updated_at = v_now
      where id = v_ce.tuition_request_id;
    else
      update public.class_engagements
      set status = 'assigned',
          assigned_at = coalesce(assigned_at, v_now),
          contact_released_at = coalesce(contact_released_at, v_now),
          updated_at = v_now
      where id = v_ce.id;

      perform set_config('app.tb_allow_assignment_reopen', '1', true);
      update public.class_applications
      set status = 'assigned'
      where id = v_ce.selected_application_id
        and status in ('selected', 'trial_scheduled', 'closed_unselected');
      perform set_config('app.tb_allow_assignment_reopen', '0', true);

      update public.tuition_requests
      set status = 'assigned', recruitment_paused_at = null, recruitment_pause_reason = '', updated_at = v_now
      where id = v_ce.tuition_request_id;
    end if;
  elsif p_disposition in ('refund_unapplied_transfer', 'apply_or_close_no_refund') then
    -- Never downgrade already-paid obligations (e.g. duplicate transfer exceptions)
    update public.payment_obligations
    set status = 'cancelled', updated_at = v_now
    where id = v_po.id and status in ('exception', 'open', 'pending');

    if v_ce.assigned_at is null and v_ce.status in ('selected', 'awaiting_payment', 'disputed') then
      update public.class_engagements
      set status = 'cancelled', updated_at = v_now
      where id = v_ce.id;

      perform set_config('app.tb_allow_assignment_reopen', '1', true);
      update public.class_applications
      set status = 'closed_unselected'
      where id = v_ce.selected_application_id
        and status in ('selected', 'trial_scheduled', 'assigned');
      perform set_config('app.tb_allow_assignment_reopen', '0', true);

      if coalesce(p_learner_reopen_consent, false) then
        perform public.reopen_engagement_recruitment(v_ce.id, p_operation_id, true);
      else
        update public.tuition_requests
        set
          recruitment_paused_at = coalesce(recruitment_paused_at, v_now),
          recruitment_pause_reason = case
            when coalesce(nullif(recruitment_pause_reason, ''), '') = 'selection_expired' then 'selection_expired'
            else 'class_cancelled'
          end,
          updated_at = v_now
        where id = v_ce.tuition_request_id
          and status <> 'cancelled';
      end if;
    elsif v_ce.assigned_at is null and v_ce.status = 'cancelled' and coalesce(p_learner_reopen_consent, false) then
      perform public.reopen_engagement_recruitment(v_ce.id, p_operation_id, true);
    end if;
  end if;

  return jsonb_build_object(
    'disposition_id', v_disp.id,
    'status', v_disp.status,
    'engagement_id', v_ce.id,
    'deduplicated', false
  );
end;
$$;

revoke all on function public.resolve_payment_exception(uuid, uuid, text, text, bigint, boolean, text, uuid, boolean) from public, anon, authenticated;
grant execute on function public.resolve_payment_exception(uuid, uuid, text, text, bigint, boolean, text, uuid, boolean) to authenticated, service_role;

-- 2. Update public.complete_manual_disbursement to clear stuck 'exception' obligations
create or replace function public.complete_manual_disbursement(
  p_kind text,
  p_record_id uuid,
  p_operation_id uuid,
  p_transfer_reference text,
  p_proof_storage_path text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := auth.uid();
  v_now timestamptz := now();
  v_cur_status text;
  v_cur_op uuid;
  v_completed_at timestamptz;
  v_tutor_id uuid;
  v_amount_vnd bigint;
  v_ref text;
begin
  if v_admin is null or not exists (
    select 1 from public.profiles p where p.id = v_admin and p.is_admin = true
  ) then
    raise exception 'Admin privileges required';
  end if;
  if coalesce(trim(p_transfer_reference), '') = ''
     or coalesce(trim(p_proof_storage_path), '') = ''
     or p_proof_storage_path ~* '^https?://'
     or p_proof_storage_path not like v_admin::text || '/%' then
    raise exception 'Valid transfer_reference and admin private proof_storage_path required';
  end if;

  if p_kind = 'payout' then
    select pay.status, pay.operation_id, pay.completed_at, ce.tutor_id, pay.amount_vnd, pay.transfer_reference
      into v_cur_status, v_cur_op, v_completed_at, v_tutor_id, v_amount_vnd, v_ref
    from public.payouts pay
    join public.arbitration_decisions ad on ad.id = pay.decision_id
    join public.support_tickets st on st.id = ad.ticket_id
    join public.class_engagements ce on ce.id = st.engagement_id
    where pay.id = p_record_id
    for update of pay;
    if not found then raise exception 'Payout not found'; end if;
    if v_cur_status = 'completed' and p_operation_id is not null and v_cur_op = p_operation_id then
      return jsonb_build_object(
        'kind', p_kind, 'record_id', p_record_id, 'status', 'completed',
        'completed_at', v_completed_at, 'tutor_id', v_tutor_id,
        'amount_vnd', v_amount_vnd, 'transfer_reference', v_ref, 'deduplicated', true
      );
    end if;
    update public.payouts
    set status = 'completed', transfer_reference = trim(p_transfer_reference),
        proof_storage_path = trim(p_proof_storage_path), processed_by = v_admin,
        completed_at = v_now, operation_id = coalesce(p_operation_id, operation_id), updated_at = v_now
    where id = p_record_id;
  elsif p_kind = 'deposit_refund' then
    select dr.status, dr.operation_id, dr.completed_at, ce.tutor_id, dr.approved_amount_vnd, dr.transfer_reference
      into v_cur_status, v_cur_op, v_completed_at, v_tutor_id, v_amount_vnd, v_ref
    from public.deposit_refunds dr
    join public.class_engagements ce on ce.id = dr.engagement_id
    where dr.id = p_record_id
    for update of dr;
    if not found then raise exception 'Deposit refund not found'; end if;
    if v_cur_status = 'completed' and p_operation_id is not null and v_cur_op = p_operation_id then
      return jsonb_build_object(
        'kind', p_kind, 'record_id', p_record_id, 'status', 'completed',
        'completed_at', v_completed_at, 'tutor_id', v_tutor_id,
        'amount_vnd', v_amount_vnd, 'transfer_reference', v_ref, 'deduplicated', true
      );
    end if;
    update public.deposit_refunds
    set status = 'completed', transfer_reference = trim(p_transfer_reference),
        proof_storage_path = trim(p_proof_storage_path), processed_by = v_admin,
        completed_at = v_now, operation_id = coalesce(p_operation_id, operation_id), updated_at = v_now
    where id = p_record_id;
  elsif p_kind = 'payment_exception' then
    select ped.status, ped.operation_id, ped.completed_at, ce.tutor_id, ped.approved_refund_vnd, ped.transfer_reference
      into v_cur_status, v_cur_op, v_completed_at, v_tutor_id, v_amount_vnd, v_ref
    from public.payment_exception_dispositions ped
    join public.class_engagements ce on ce.id = ped.engagement_id
    where ped.id = p_record_id
    for update of ped;
    if not found then raise exception 'Payment exception disposition not found'; end if;
    if v_cur_status = 'completed' and p_operation_id is not null and v_cur_op = p_operation_id then
      return jsonb_build_object(
        'kind', p_kind, 'record_id', p_record_id, 'status', 'completed',
        'completed_at', v_completed_at, 'tutor_id', v_tutor_id,
        'amount_vnd', v_amount_vnd, 'transfer_reference', v_ref, 'deduplicated', true
      );
    end if;
    update public.payment_exception_dispositions
    set status = 'completed', transfer_reference = trim(p_transfer_reference),
        proof_storage_path = trim(p_proof_storage_path), processed_by = v_admin,
        completed_at = v_now, operation_id = coalesce(p_operation_id, operation_id), updated_at = v_now
    where id = p_record_id;

    update public.payment_obligations po
    set status = 'cancelled', updated_at = v_now
    from public.payment_ledger pl
    join public.payment_exception_dispositions ped on ped.ledger_id = pl.id
    where ped.id = p_record_id
      and pl.obligation_id = po.id
      and ped.disposition <> 'reinstate_with_learner_consent'
      and po.status = 'exception';
  else
    raise exception 'Unsupported manual disbursement kind (%)', p_kind;
  end if;

  return jsonb_build_object(
    'kind', p_kind,
    'record_id', p_record_id,
    'status', 'completed',
    'completed_at', v_now,
    'tutor_id', v_tutor_id,
    'amount_vnd', v_amount_vnd,
    'transfer_reference', trim(p_transfer_reference),
    'deduplicated', false
  );
end;
$$;

revoke all on function public.complete_manual_disbursement(text, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.complete_manual_disbursement(text, uuid, uuid, text, text) to authenticated, service_role;

-- 2b. Update public.reopen_engagement_recruitment so every consent-based reopen
--     records 'recruitment_reopened' even if tuition_requests is already 'available' & unpaused.
create or replace function public.reopen_engagement_recruitment(
  p_engagement_id uuid,
  p_operation_id uuid,
  p_learner_consent boolean
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
  v_is_admin boolean := false;
  v_ce public.class_engagements;
  v_req public.tuition_requests;
  v_restored uuid[] := '{}';
  v_event_floor timestamptz;
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;
  if not coalesce(p_learner_consent, false) then
    raise exception 'Explicit Learner consent required to reopen recruitment';
  end if;

  select exists (select 1 from public.profiles p where p.id = v_caller and p.is_admin = true) into v_is_admin;
  select * into v_ce from public.class_engagements where id = p_engagement_id for update;
  if not found then
    raise exception 'Engagement not found';
  end if;

  if not v_is_admin and (
    v_ce.learner_id <> v_caller
    or not exists (select 1 from public.profiles p where p.id = v_caller and p.active_role = 'learner')
  ) then
    raise exception 'Learner owner in Learner Mode or Admin required';
  end if;

  if v_ce.status <> 'cancelled' then
    raise exception 'Engagement must be cancelled before reopening recruitment';
  end if;

  select * into v_req from public.tuition_requests where id = v_ce.tuition_request_id for update;

  if v_req.status in ('assigned', 'cancelled') then
    perform set_config('app.tb_allow_assignment_reopen', '1', true);

    update public.class_applications
    set status = 'closed_unselected'
    where id = v_ce.selected_application_id
      and status in ('selected', 'trial_scheduled', 'assigned');

    with restored as (
      update public.class_applications
      set status = 'pending', closed_by_assignment_id = null
      where request_id = v_req.id
        and closed_by_assignment_id = v_ce.selected_application_id
        and status = 'closed_unselected'
      returning id
    )
    select coalesce(array_agg(id), '{}') into v_restored from restored;

    perform set_config('app.tb_allow_assignment_reopen', '0', true);

    update public.tuition_requests
    set
      status = 'available',
      recruitment_paused_at = null,
      recruitment_pause_reason = '',
      closed_at = null,
      updated_at = now()
    where id = v_req.id;

    insert into public.tuition_request_events (request_id, event_type)
    values (v_req.id, 'recruitment_reopened');
  else
    perform public.reopen_tuition_recruitment(v_req.id);

    select greatest(
      coalesce(v_ce.updated_at, '-infinity'::timestamptz),
      coalesce(
        (select max(ped.created_at) from public.payment_exception_dispositions ped where ped.engagement_id = v_ce.id),
        '-infinity'::timestamptz
      )
    ) into v_event_floor;

    if not exists (
      select 1
      from public.tuition_request_events tre
      where tre.request_id = v_req.id
        and tre.event_type = 'recruitment_reopened'
        and tre.created_at >= v_event_floor
    ) then
      insert into public.tuition_request_events (request_id, event_type)
      values (v_req.id, 'recruitment_reopened');
    end if;
  end if;

  return jsonb_build_object(
    'engagement_id', v_ce.id,
    'request_id', v_req.id,
    'restored_application_ids', v_restored,
    'status', 'available'
  );
end;
$$;

revoke all on function public.reopen_engagement_recruitment(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.reopen_engagement_recruitment(uuid, uuid, boolean) to authenticated, service_role;

-- 3. Update public.record_arbitration_decision (drop old 11-arg signature first!)
drop function if exists public.record_arbitration_decision(
  uuid, uuid, text, text, date, smallint, bigint, boolean, boolean, text, text
);

create or replace function public.record_arbitration_decision(
  p_ticket_id uuid,
  p_operation_id uuid,
  p_action text,
  p_participant_reason text,
  p_verified_start_date date default null,
  p_verified_sessions_taught smallint default null,
  p_approved_refund_vnd bigint default null,
  p_learner_reopen_consent boolean default false,
  p_learner_reinstatement_consent boolean default false,
  p_internal_note text default null,
  p_admin_contact_record text default null,
  p_ledger_id uuid default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := auth.uid();
  v_ticket public.support_tickets;
  v_ce public.class_engagements;
  v_claim public.insurance_claims;
  v_decision public.arbitration_decisions;
  v_payout public.payouts;
  v_existing_supp public.ticket_supplements;
  v_existing_dr public.deposit_refunds;
  v_target_ob public.payment_obligations;
  v_exc_ledger public.payment_ledger;
  v_disp public.payment_exception_dispositions;
  v_payout_account_id uuid;
  v_db_outcome text;
  v_refund bigint := 0;
  v_sessions smallint;
  v_start_date date;
  v_coverage_end timestamptz;
  v_next_ticket_status text;
  v_next_ce_status text;
  v_now timestamptz := now();
begin
  if v_admin is null or not exists (
    select 1 from public.profiles p where p.id = v_admin and p.is_admin = true
  ) then
    raise exception 'Admin privileges required';
  end if;
  if coalesce(trim(p_participant_reason), '') = '' then
    raise exception 'Participant reason required';
  end if;

  select * into v_ticket from public.support_tickets where id = p_ticket_id for update;
  if not found then
    raise exception 'Support ticket not found';
  end if;

  if p_operation_id is not null then
    select * into v_decision
    from public.arbitration_decisions
    where ticket_id = v_ticket.id and operation_id = p_operation_id
    limit 1;
    if found then
      select * into v_payout from public.payouts where decision_id = v_decision.id;
      select * into v_disp
      from public.payment_exception_dispositions
      where engagement_id = v_ticket.engagement_id
        and operation_id = v_decision.operation_id
      limit 1;
      select status into v_next_ce_status
      from public.class_engagements
      where id = v_ticket.engagement_id;
      return jsonb_build_object(
        'ticket_id', v_ticket.id,
        'decision_id', v_decision.id,
        'payout_id', v_payout.id,
        'disposition_id', v_disp.id,
        'ticket_status', v_ticket.status,
        'engagement_status', v_next_ce_status,
        'deduplicated', true
      );
    end if;

    if p_action = 'request_clarification' then
      select * into v_existing_supp
      from public.ticket_supplements
      where ticket_id = v_ticket.id and operation_id = p_operation_id
      limit 1;
      if found then
        select * into v_ce from public.class_engagements where id = v_ticket.engagement_id;
        return jsonb_build_object(
          'ticket_id', v_ticket.id,
          'decision_id', null,
          'payout_id', null,
          'supplement_id', v_existing_supp.id,
          'ticket_status', v_ticket.status,
          'engagement_status', v_ce.status,
          'deduplicated', true
        );
      end if;
    end if;
  end if;

  if v_ticket.status not in ('open', 'under_review', 'awaiting_evidence') then
    raise exception '22-A3: Ticket already resolved or closed (%)', v_ticket.status;
  end if;

  select * into v_ce from public.class_engagements where id = v_ticket.engagement_id for update;

  if p_action = 'request_clarification' then
    insert into public.ticket_supplements (
      ticket_id, author_id, author_role, note, operation_id
    ) values (
      v_ticket.id, v_admin, 'admin', trim(p_participant_reason), p_operation_id
    )
    returning * into v_existing_supp;

    update public.support_tickets
    set status = 'awaiting_evidence', updated_at = v_now
    where id = v_ticket.id;

    update public.insurance_claims
    set status = 'under_review', updated_at = v_now
    where ticket_id = v_ticket.id;

    return jsonb_build_object(
      'ticket_id', v_ticket.id,
      'decision_id', null,
      'payout_id', null,
      'supplement_id', v_existing_supp.id,
      'ticket_status', 'awaiting_evidence',
      'engagement_status', v_ce.status,
      'deduplicated', false
    );
  end if;

  select * into v_claim from public.insurance_claims where ticket_id = v_ticket.id for update;

  if p_action = 'approve_insurance_refund' then
    if not found then
      raise exception 'No insurance claim attached to this ticket';
    end if;
    v_sessions := coalesce(p_verified_sessions_taught, v_claim.sessions_taught);
    if v_sessions = 0 and p_verified_start_date is null and v_claim.claim_kind = 'pre_start' then
      v_start_date := null;
      v_coverage_end := null;
      v_refund := coalesce(p_approved_refund_vnd, v_claim.fee_paid_vnd);
      update public.insurance_claims
      set status = case when v_refund = 0 then 'closed' else 'approved' end,
          sessions_taught = 0,
          calculated_refund_vnd = v_refund,
          updated_at = v_now
      where id = v_claim.id;
    else
      v_start_date := coalesce(p_verified_start_date, v_claim.official_start_date);
      if v_start_date is null then
        raise exception 'Admin verification of actual official_start_date is required when sessions_taught > 0';
      end if;
      v_coverage_end := (((v_start_date + 30)::text || ' 23:59:59')::timestamp at time zone 'Asia/Ho_Chi_Minh');
      v_refund := coalesce(
        p_approved_refund_vnd,
        least(v_claim.fee_paid_vnd, public.round_vnd_to_thousand(v_claim.fee_paid_vnd::numeric - (v_claim.commission_rate * v_claim.tuition_per_session_vnd::numeric * v_sessions::numeric)))
      );
      -- Promote pre_start -> in_coverage cleanly alongside start_date_source = 'admin_verified'
      update public.insurance_claims
      set
        start_date_source = 'admin_verified',
        claim_kind = 'in_coverage',
        official_start_date = v_start_date,
        coverage_end_at = v_coverage_end,
        sessions_taught = v_sessions,
        calculated_refund_vnd = v_refund,
        status = case when v_refund = 0 then 'closed' else 'approved' end,
        updated_at = v_now
      where id = v_claim.id;

      update public.class_engagements
      set official_start_date = v_start_date, updated_at = v_now
      where id = v_ce.id;
    end if;

    v_db_outcome := case when v_refund = 0 then 'no_payout' else 'approve_insurance_refund' end;
    v_next_ticket_status := 'resolved';
    v_next_ce_status := 'cancelled';
  elsif p_action = 'approve_deposit_refund' then
    select * into v_existing_dr
    from public.deposit_refunds
    where engagement_id = v_ce.id
    order by created_at desc
    limit 1
    for update;

    v_refund := coalesce(p_approved_refund_vnd, 100000);
    if v_existing_dr.id is not null and v_existing_dr.status in ('pending_review', 'rejected', 'failed') then
      update public.deposit_refunds
      set
        status = 'approved',
        approved_amount_vnd = case when v_refund > 0 then v_refund else approved_amount_vnd end,
        review_reason = trim(p_participant_reason),
        internal_note = coalesce(p_internal_note, ''),
        operation_id = coalesce(p_operation_id, operation_id),
        updated_at = v_now
      where id = v_existing_dr.id;
      v_db_outcome := 'no_payout';
    else
      v_db_outcome := 'approve_deposit_refund';
    end if;
    v_next_ticket_status := 'resolved';
    v_next_ce_status := 'cancelled';
  elsif p_action = 'reverse_deposit_forfeiture' then
    select * into v_existing_dr
    from public.deposit_refunds
    where engagement_id = v_ce.id
    order by created_at desc
    limit 1
    for update;

    v_refund := coalesce(p_approved_refund_vnd, 100000);
    if v_existing_dr.id is not null then
      if v_existing_dr.status = 'completed' then
        raise exception 'Deposit refund is already completed';
      end if;
      update public.deposit_refunds
      set
        status = 'approved',
        approved_amount_vnd = case when v_refund > 0 then v_refund else approved_amount_vnd end,
        review_reason = trim(p_participant_reason),
        internal_note = coalesce(p_internal_note, ''),
        operation_id = coalesce(p_operation_id, operation_id),
        updated_at = v_now
      where id = v_existing_dr.id;
      v_db_outcome := 'no_payout';
    else
      v_db_outcome := 'approve_deposit_refund';
    end if;
    v_next_ticket_status := 'resolved';
    v_next_ce_status := 'cancelled';
  elsif p_action = 'reject' then
    v_db_outcome := 'reject';
    v_next_ticket_status := 'closed';
    v_next_ce_status := case when v_ce.assigned_at is not null then 'assigned' else 'cancelled' end;
    if v_claim.id is not null then
      update public.insurance_claims set status = 'rejected', updated_at = v_now where id = v_claim.id;
    end if;
  elsif p_action = 'no_payout' then
    v_db_outcome := 'no_payout';
    v_next_ticket_status := 'resolved';
    v_next_ce_status := case when v_claim.id is not null then 'cancelled' when v_ce.assigned_at is not null then 'assigned' else 'cancelled' end;
    if v_claim.id is not null then
      update public.insurance_claims set status = 'closed', calculated_refund_vnd = 0, updated_at = v_now where id = v_claim.id;
    end if;
  elsif p_action = 'accept_late_reinstatement' then
    if not p_learner_reinstatement_consent then
      raise exception 'Explicit Learner consent is required for late transfer reinstatement';
    end if;
    if exists (
      select 1 from public.class_applications ca
      where ca.request_id = v_ce.tuition_request_id
        and ca.id <> v_ce.selected_application_id
        and ca.status in ('selected', 'trial_scheduled', 'assigned')
    ) then
      raise exception 'Another candidate already holds an active selection or assignment';
    end if;

    select * into v_target_ob
    from public.payment_obligations
    where engagement_id = v_ce.id
    order by
      (status in ('open', 'pending')) desc,
      created_at desc
    limit 1
    for update;

    if v_target_ob.id is not null then
      update public.payment_obligations
      set status = 'paid', updated_at = v_now
      where id = v_target_ob.id;
    end if;

    v_db_outcome := 'no_payout';
    v_next_ticket_status := 'resolved';
    if v_target_ob.id is not null and v_target_ob.kind = 'postpaid_deposit' then
      v_next_ce_status := 'trial_pending';
      update public.class_engagements
      set contact_released_at = coalesce(contact_released_at, v_now),
          updated_at = v_now
      where id = v_ce.id;

      perform set_config('app.tb_allow_assignment_reopen', '1', true);
      update public.class_applications
      set status = 'selected'
      where id = v_ce.selected_application_id and status = 'closed_unselected';
      perform set_config('app.tb_allow_assignment_reopen', '0', true);

      update public.tuition_requests
      set recruitment_paused_at = null, recruitment_pause_reason = '', updated_at = v_now
      where id = v_ce.tuition_request_id;
    else
      v_next_ce_status := 'assigned';
      update public.class_engagements
      set assigned_at = coalesce(assigned_at, v_now),
          contact_released_at = coalesce(contact_released_at, v_now),
          updated_at = v_now
      where id = v_ce.id;

      perform set_config('app.tb_allow_assignment_reopen', '1', true);
      update public.class_applications
      set status = 'assigned'
      where id = v_ce.selected_application_id
        and status in ('selected', 'trial_scheduled', 'closed_unselected');

      update public.class_applications
      set status = 'closed_unselected',
          closed_by_assignment_id = v_ce.selected_application_id
      where request_id = v_ce.tuition_request_id
        and id <> v_ce.selected_application_id
        and status = 'pending';
      perform set_config('app.tb_allow_assignment_reopen', '0', true);

      update public.tuition_requests
      set status = 'assigned',
          recruitment_paused_at = null,
          recruitment_pause_reason = '',
          updated_at = v_now
      where id = v_ce.tuition_request_id
        and status <> 'cancelled';
    end if;
  elsif p_action = 'approve_unapplied_payment_refund' then
    if p_ledger_id is not null then
      select pl.* into v_exc_ledger
      from public.payment_ledger pl
      join public.payment_obligations po on po.id = pl.obligation_id
      where pl.id = p_ledger_id
        and po.engagement_id = v_ce.id
        and pl.status = 'exception'
      for update of pl;
      if not found then
        raise exception 'Không tìm thấy giao dịch chuyển khoản ngoại lệ được chọn thuộc kết nối lớp này.';
      end if;
    else
      select pl.* into v_exc_ledger
      from public.payment_ledger pl
      join public.payment_obligations po on po.id = pl.obligation_id
      left join public.payment_exception_dispositions ped on ped.ledger_id = pl.id
      where po.engagement_id = v_ce.id
        and pl.status = 'exception'
        and coalesce(ped.status, '') <> 'completed'
      order by (ped.id is null) desc, pl.created_at desc
      limit 1
      for update of pl;
      if not found then
        if exists (
          select 1
          from public.payment_ledger pl
          join public.payment_obligations po on po.id = pl.obligation_id
          where po.engagement_id = v_ce.id
            and pl.status = 'exception'
        ) then
          raise exception 'Tất cả khoản chuyển khoản ngoại lệ của kết nối lớp này đã được hoàn tất chuyển hoàn.';
        end if;
        raise exception 'Không tìm thấy giao dịch chuyển khoản ngoại lệ cần hoàn cho kết nối lớp này.';
      end if;
    end if;

    v_refund := coalesce(p_approved_refund_vnd, v_exc_ledger.amount_received_vnd);
    if v_refund is null or v_refund <= 0 then
      raise exception 'Số tiền duyệt hoàn phải lớn hơn 0 VNĐ.';
    end if;

    select * into v_disp
    from public.payment_exception_dispositions
    where ledger_id = v_exc_ledger.id
    for update;

    if found and v_disp.status = 'completed' then
      raise exception 'Khoản chuyển khoản ngoại lệ này đã được hoàn tất chuyển hoàn.';
    end if;

    select tpa.id into v_payout_account_id
    from public.tutor_payout_accounts tpa
    where tpa.account_id = v_ce.tutor_id
      and tpa.is_active = true
      and tpa.verification_status = 'verified'
    order by tpa.is_default desc, tpa.created_at desc
    limit 1;
    if v_payout_account_id is null then
      raise exception 'Gia sư chưa có tài khoản ngân hàng nhận hoàn đã xác minh.';
    end if;

    if v_disp.id is not null then
      update public.payment_exception_dispositions
      set ticket_id = v_ticket.id,
          disposition = 'refund_unapplied_transfer',
          learner_consent_recorded = false,
          participant_reason = trim(p_participant_reason),
          internal_note = coalesce(p_internal_note, ''),
          approved_refund_vnd = v_refund,
          payout_account_id = v_payout_account_id,
          status = 'approved',
          operation_id = coalesce(p_operation_id, operation_id),
          updated_at = v_now
      where id = v_disp.id
      returning * into v_disp;
    else
      insert into public.payment_exception_dispositions (
        ledger_id,
        engagement_id,
        ticket_id,
        disposition,
        learner_consent_recorded,
        participant_reason,
        internal_note,
        approved_refund_vnd,
        payout_account_id,
        status,
        operation_id
      ) values (
        v_exc_ledger.id,
        v_ce.id,
        v_ticket.id,
        'refund_unapplied_transfer',
        false,
        trim(p_participant_reason),
        coalesce(p_internal_note, ''),
        v_refund,
        v_payout_account_id,
        'approved',
        p_operation_id
      )
      returning * into v_disp;
    end if;

    v_db_outcome := 'no_payout';
    v_next_ticket_status := 'resolved';
    v_next_ce_status := case when v_ce.assigned_at is not null then 'assigned' else 'cancelled' end;
  else
    raise exception 'Unsupported arbitration action (%)', p_action;
  end if;

  insert into public.arbitration_decisions (
    ticket_id, decided_by, outcome, reason, operation_id, internal_note, admin_contact_record
  ) values (
    v_ticket.id, v_admin, v_db_outcome, trim(p_participant_reason), p_operation_id,
    coalesce(p_internal_note, ''), nullif(trim(coalesce(p_admin_contact_record, '')), '')
  )
  returning * into v_decision;

  if v_db_outcome in ('approve_insurance_refund', 'approve_deposit_refund') and v_refund > 0 then
    insert into public.payouts (
      decision_id,
      kind,
      amount_vnd,
      status,
      operation_id
    ) values (
      v_decision.id,
      case when v_db_outcome = 'approve_insurance_refund' then 'insurance_refund' else 'deposit_refund' end,
      v_refund,
      'approved',
      p_operation_id
    )
    returning * into v_payout;
  end if;

  update public.support_tickets
  set status = v_next_ticket_status, updated_at = v_now
  where id = v_ticket.id;

  update public.class_engagements
  set status = v_next_ce_status, updated_at = v_now
  where id = v_ce.id;

  if v_next_ce_status = 'cancelled' then
    update public.payment_obligations
    set status = 'cancelled', updated_at = v_now
    where engagement_id = v_ce.id and status = 'exception';
  end if;

  -- Close candidate application & pause request awaiting Learner reopen consent (FR-031 / 22-A5)
  if v_next_ce_status = 'cancelled' and not p_learner_reopen_consent then
    perform set_config('app.tb_allow_assignment_reopen', '1', true);
    update public.class_applications
    set status = 'closed_unselected'
    where id = v_ce.selected_application_id and status in ('selected', 'trial_scheduled', 'assigned');
    perform set_config('app.tb_allow_assignment_reopen', '0', true);

    update public.tuition_requests
    set
      status = case when status = 'assigned' then 'cancelled' else status end,
      recruitment_paused_at = coalesce(recruitment_paused_at, v_now),
      recruitment_pause_reason = 'class_cancelled',
      closed_at = case when status = 'assigned' then v_now else closed_at end,
      updated_at = v_now
    where id = v_ce.tuition_request_id;
  end if;

  if p_learner_reopen_consent and v_next_ce_status = 'cancelled' then
    perform public.reopen_engagement_recruitment(v_ce.id, p_operation_id, true);
  end if;

  return jsonb_build_object(
    'ticket_id', v_ticket.id,
    'decision_id', v_decision.id,
    'payout_id', v_payout.id,
    'deposit_refund_id', v_existing_dr.id,
    'disposition_id', v_disp.id,
    'ticket_status', v_next_ticket_status,
    'engagement_status', v_next_ce_status,
    'deduplicated', false
  );
end;
$$;

revoke all on function public.record_arbitration_decision(uuid, uuid, text, text, date, smallint, bigint, boolean, boolean, text, text, uuid) from public, anon, authenticated;
grant execute on function public.record_arbitration_decision(uuid, uuid, text, text, date, smallint, bigint, boolean, boolean, text, text, uuid) to authenticated, service_role;

-- 4. Update public.close_tuition_request to clear pause state on explicit Learner closure
create or replace function public.close_tuition_request(
  p_request uuid,
  p_reason text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.tuition_requests;
begin
  select * into r from public.tuition_requests where id = p_request for update;
  if not found or r.user_id is distinct from auth.uid() or not exists (
    select 1 from public.profiles where id = auth.uid() and active_role = 'learner'
  ) then
    raise exception 'Learner owner required';
  end if;

  if p_reason is null or length(trim(p_reason)) not between 1 and 1000 then
    raise exception 'Closure reason required';
  end if;

  if r.status = 'cancelled' then
    return;
  end if;
  if r.status <> 'available' or exists (
    select 1 from public.class_applications
    where request_id = r.id and status in ('selected', 'trial_scheduled', 'assigned')
  ) then
    raise exception 'Use the owning class workflow';
  end if;

  update public.tuition_requests
  set
    status = 'cancelled',
    closure_reason = trim(p_reason),
    recruitment_paused_at = null,
    recruitment_pause_reason = '',
    closed_at = now(),
    updated_at = now()
  where id = r.id;

  update public.class_applications
  set status = 'closed_unselected'
  where request_id = r.id and status = 'pending';

  insert into public.tuition_request_events (request_id, event_type)
  values (r.id, 'request_closed');
end;
$$;

revoke all on function public.close_tuition_request(uuid, text) from public, anon, authenticated;
grant execute on function public.close_tuition_request(uuid, text) to authenticated;

-- 5. Idempotent backfill for already-resolved payment exceptions and explicitly closed requests
do $$
declare
  v_now timestamptz := now();
begin
  -- Cancel 'exception' obligations whose ledger already has a non-reinstated resolved disposition
  update public.payment_obligations po
  set status = 'cancelled', updated_at = v_now
  from public.payment_ledger pl
  join public.payment_exception_dispositions ped on ped.ledger_id = pl.id
  where pl.obligation_id = po.id
    and ped.status in ('approved', 'processing', 'completed', 'closed_no_payout')
    and ped.disposition <> 'reinstate_with_learner_consent'
    and po.status = 'exception';

  -- Cancel un-assigned 'disputed' engagements whose non-reinstated payment exception is already resolved
  update public.class_engagements ce
  set status = 'cancelled', updated_at = v_now
  where ce.assigned_at is null
    and ce.status = 'disputed'
    and exists (
      select 1
      from public.payment_exception_dispositions ped
      where ped.engagement_id = ce.id
        and ped.status in ('approved', 'processing', 'completed', 'closed_no_payout')
        and ped.disposition <> 'reinstate_with_learner_consent'
    );

  -- Close dangling selected/trial_scheduled applications belonging to those newly cancelled engagements
  perform set_config('app.tb_allow_assignment_reopen', '1', true);
  update public.class_applications ca
  set status = 'closed_unselected'
  from public.class_engagements ce
  where ca.id = ce.selected_application_id
    and ce.status = 'cancelled'
    and ca.status in ('selected', 'trial_scheduled');
  perform set_config('app.tb_allow_assignment_reopen', '0', true);

  -- Ensure available requests whose resolved exception engagement was cancelled are paused (if no active selection exists)
  update public.tuition_requests tr
  set
    recruitment_paused_at = coalesce(tr.recruitment_paused_at, v_now),
    recruitment_pause_reason = case
      when coalesce(nullif(tr.recruitment_pause_reason, ''), '') = 'selection_expired' then 'selection_expired'
      else 'class_cancelled'
    end,
    updated_at = v_now
  where tr.status = 'available'
    and tr.recruitment_paused_at is null
    and exists (
      select 1
      from public.class_engagements ce
      join public.payment_exception_dispositions ped on ped.engagement_id = ce.id
      where ce.tuition_request_id = tr.id
        and ce.status = 'cancelled'
        and ped.status in ('approved', 'processing', 'completed', 'closed_no_payout')
        and ped.disposition <> 'reinstate_with_learner_consent'
        and not exists (
          select 1
          from public.tuition_request_events tre
          where tre.request_id = tr.id
            and tre.event_type = 'recruitment_reopened'
            and tre.created_at >= ped.created_at
        )
    )
    and not exists (
      select 1
      from public.class_applications ca
      where ca.request_id = tr.id
        and ca.status in ('selected', 'trial_scheduled', 'assigned')
    );

  -- Clear pause state on tuition_requests explicitly closed by the Learner with a closure_reason
  update public.tuition_requests
  set
    recruitment_paused_at = null,
    recruitment_pause_reason = '',
    updated_at = v_now
  where status = 'cancelled'
    and coalesce(trim(closure_reason), '') <> ''
    and (recruitment_paused_at is not null or recruitment_pause_reason <> '');
end;
$$;
