"""Admin Transactions Monitor, Payout Accounts, Dispute Arbitration, Exception Resolution & Manual Payouts (UC-22)."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Request

from dependencies.auth import AdminAccount
from schemas.insurance import (
    ArbitrationDecisionRequest,
    DepositRefundReviewRequest,
    ManualPayoutCompleteRequest,
    PaymentExceptionResolveRequest,
    PayoutAccountReviewRequest,
)
from services.notifications import enqueue_notification
from services.privileged_supabase import create_signed_evidence_url
from services.supabase_client import user_rest_get, user_rpc

router = APIRouter(prefix="/api/admin", tags=["Admin Arbitration & Transactions"])

DEPOSIT_REFUND_PUBLIC_SELECT = (
    "id,engagement_id,deposit_ledger_id,approved_amount_vnd,return_due_at,"
    "payout_account_id,payout_destination_ref,status,transfer_reference,"
    "proof_storage_path,processed_by,completed_at,created_at,updated_at,"
    "operation_id,review_reason"
)
ARBITRATION_DECISION_PUBLIC_SELECT = (
    "id,ticket_id,decided_by,outcome,reason,decided_at,created_at,operation_id"
)


@router.get("/transactions")
async def list_admin_transactions(
    context: AdminAccount,
    request: Request,
    kind: str = Query(default="all", pattern="^(all|prepaid_fee|postpaid_deposit|postpaid_fee|deposit_refund|exception)$"),
    status: str | None = Query(default=None),
    search: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
) -> dict[str, Any]:
    obligations = await user_rest_get(
        request, context.access_token, "payment_obligations", {"order": "created_at.desc"}
    )
    ledger = await user_rest_get(request, context.access_token, "payment_ledger", {"order": "created_at.desc"})
    deposit_refunds = await user_rest_get(
        request,
        context.access_token,
        "deposit_refunds",
        {"select": DEPOSIT_REFUND_PUBLIC_SELECT, "order": "created_at.desc"},
    )
    ledger_by_ob: dict[str, list[dict[str, Any]]] = {}
    for row in ledger:
        ledger_by_ob.setdefault(row["obligation_id"], []).append(row)

    rows: list[dict[str, Any]] = []
    for ob in obligations:
        ob_ledgers = ledger_by_ob.get(ob["id"], [])
        has_exc = any(l["status"] == "exception" for l in ob_ledgers)
        if kind == "exception" and not has_exc and ob["status"] != "exception":
            continue
        if kind in ("prepaid_fee", "postpaid_deposit", "postpaid_fee") and ob["kind"] != kind:
            continue
        if kind == "deposit_refund":
            continue
        item = {
            "record_kind": "obligation",
            "id": ob["id"],
            "engagement_id": ob["engagement_id"],
            "kind": ob["kind"],
            "amount_vnd": ob["amount_due_vnd"],
            "status": ob["status"],
            "open_due_at": ob["open_due_at"],
            "latest_ledger": ob_ledgers[0] if ob_ledgers else None,
        }
        if status and item["status"] != status:
            continue
        if search and search.strip().lower() not in f"{item['id']} {item['engagement_id']} {item['kind']}".lower():
            continue
        rows.append(item)

    if kind in ("all", "deposit_refund"):
        for dr in deposit_refunds:
            item = {
                "record_kind": "deposit_refund",
                "id": dr["id"],
                "engagement_id": dr["engagement_id"],
                "kind": "deposit_refund",
                "amount_vnd": dr["approved_amount_vnd"],
                "status": dr["status"],
                "open_due_at": dr.get("return_due_at"),
                "destination_ref": dr.get("payout_destination_ref"),
            }
            if status and item["status"] != status:
                continue
            if search and search.strip().lower() not in f"{item['id']} {item['engagement_id']}".lower():
                continue
            rows.append(item)

    total = len(rows)
    start = (page - 1) * page_size
    return {"items": rows[start : start + page_size], "page": page, "page_size": page_size, "total": total}


@router.get("/payout-accounts")
async def list_admin_payout_accounts(
    context: AdminAccount,
    request: Request,
    status: str = Query(default="all", pattern="^(all|pending|verified|rejected)$"),
) -> dict[str, Any]:
    params: dict[str, str] = {
        "is_active": "eq.true",
        "select": (
            "id,account_id,bank_code,bank_name,account_number_last4,account_number_ref,"
            "account_holder_name,verification_status,rejection_reason,reviewed_by,reviewed_at,created_at,updated_at"
        ),
        "order": "created_at.desc",
    }
    if status != "all":
        params["verification_status"] = f"eq.{status}"

    accounts = await user_rest_get(request, context.access_token, "tutor_payout_accounts", params)
    account_ids = list({str(a["account_id"]) for a in accounts if a.get("account_id")})
    name_map: dict[str, str] = {}
    if account_ids:
        profiles = await user_rest_get(
            request,
            context.access_token,
            "profiles",
            {"id": f"in.({','.join(account_ids)})", "select": "id,display_name"},
        )
        name_map = {str(p["id"]): str(p.get("display_name") or "") for p in profiles if p.get("id")}

    items = [
        {
            **acc,
            "tutor_display_name": name_map.get(str(acc.get("account_id")), ""),
        }
        for acc in accounts
    ]
    return {"items": items}


@router.post("/payout-accounts/{payout_account_id}/review")
async def review_admin_payout_account(
    payout_account_id: UUID,
    payload: PayoutAccountReviewRequest,
    context: AdminAccount,
    request: Request,
) -> dict[str, Any]:
    updated_id = await user_rpc(
        request,
        context.access_token,
        "review_tutor_payout_account",
        {
            "p_payout_account_id": str(payout_account_id),
            "p_status": payload.status,
            "p_rejection_reason": payload.rejection_reason,
        },
    )
    return {
        "id": str(updated_id or payout_account_id),
        "verification_status": payload.status,
        "rejection_reason": payload.rejection_reason,
    }


@router.get("/disputes")
async def list_admin_disputes(
    context: AdminAccount,
    request: Request,
    category: str | None = Query(default=None),
    status: str | None = Query(default=None),
    search: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
) -> dict[str, Any]:
    tickets = await user_rest_get(request, context.access_token, "support_tickets", {"order": "created_at.desc"})
    claims = await user_rest_get(request, context.access_token, "insurance_claims")
    claim_by_tkt = {c["ticket_id"]: c for c in claims}

    exception_ledgers = await user_rest_get(
        request, context.access_token, "payment_ledger", {"status": "eq.exception", "order": "created_at.desc"}
    )
    dispositions = await user_rest_get(request, context.access_token, "payment_exception_dispositions")
    disp_by_ledger = {d["ledger_id"]: d for d in dispositions}

    deposit_refunds = await user_rest_get(
        request,
        context.access_token,
        "deposit_refunds",
        {"select": DEPOSIT_REFUND_PUBLIC_SELECT, "order": "created_at.desc"},
    )

    queue: list[dict[str, Any]] = []
    for t in tickets:
        cl = claim_by_tkt.get(t["id"])
        queue.append(
            {
                "item_kind": "ticket",
                "case_id": t["id"],
                "engagement_id": t["engagement_id"],
                "category": t["category"],
                "status": t["status"],
                "amount_vnd": cl["calculated_refund_vnd"] if cl else None,
                "created_at": t["created_at"],
                "summary": t["description"][:140],
            }
        )

    for led in exception_ledgers:
        disp = disp_by_ledger.get(led["id"])
        queue.append(
            {
                "item_kind": "payment_exception",
                "case_id": led["id"],
                "engagement_id": None,
                "category": "payment",
                "status": disp["status"] if disp else "pending_review",
                "exception_reason": led.get("exception_reason"),
                "amount_vnd": led["amount_received_vnd"],
                "created_at": led["created_at"],
                "summary": f"Ngoại lệ thanh toán ({led.get('exception_reason')})",
            }
        )

    for dr in deposit_refunds:
        if dr["status"] in ("pending_review", "approved", "processing", "failed", "rejected"):
            queue.append(
                {
                    "item_kind": "deposit_refund",
                    "case_id": dr["id"],
                    "engagement_id": dr["engagement_id"],
                    "category": "deposit",
                    "status": dr["status"],
                    "amount_vnd": dr["approved_amount_vnd"],
                    "created_at": dr["created_at"],
                    "summary": f"Hoàn cọc {dr.get('payout_destination_ref', '')}".strip(),
                }
            )

    filtered = []
    for row in queue:
        if category and category != "all" and row["category"] != category:
            continue
        if status and status != "all" and row["status"] != status:
            continue
        if search:
            q = search.strip().lower()
            hay = f"{row['case_id']} {row.get('engagement_id') or ''} {row['category']} {row['summary']}".lower()
            if q not in hay:
                continue
        filtered.append(row)

    total = len(filtered)
    start = (page - 1) * page_size
    return {"items": filtered[start : start + page_size], "page": page, "page_size": page_size, "total": total}


@router.get("/disputes/{ticket_id}")
async def get_admin_dispute_detail(
    ticket_id: UUID,
    context: AdminAccount,
    request: Request,
) -> dict[str, Any]:
    tickets = await user_rest_get(request, context.access_token, "support_tickets", {"id": f"eq.{ticket_id}", "limit": "1"})
    if not tickets:
        raise HTTPException(404, "Không tìm thấy hồ sơ tranh chấp.")
    ticket = tickets[0]

    ce_rows = await user_rest_get(
        request, context.access_token, "class_engagements", {"id": f"eq.{ticket['engagement_id']}", "limit": "1"}
    )
    ce = ce_rows[0] if ce_rows else None
    obligations = await user_rest_get(
        request, context.access_token, "payment_obligations", {"engagement_id": f"eq.{ticket['engagement_id']}"}
    )
    ob_ids = [o["id"] for o in obligations]
    ledger = (
        await user_rest_get(
            request,
            context.access_token,
            "payment_ledger",
            {"obligation_id": f"in.({','.join(ob_ids)})", "order": "created_at.desc"},
        )
        if ob_ids
        else []
    )
    claims = await user_rest_get(
        request, context.access_token, "insurance_claims", {"ticket_id": f"eq.{ticket_id}", "limit": "1"}
    )
    decisions = await user_rest_get(
        request,
        context.access_token,
        "arbitration_decisions",
        {
            "ticket_id": f"eq.{ticket_id}",
            "select": ARBITRATION_DECISION_PUBLIC_SELECT,
            "order": "decided_at.desc",
        },
    )
    try:
        admin_notes = await user_rpc(
            request,
            context.access_token,
            "get_admin_arbitration_notes",
            {"p_ticket_id": str(ticket_id)},
        )
    except HTTPException:
        admin_notes = []
    if isinstance(admin_notes, list) and admin_notes:
        notes_by_dec = {str(n.get("decision_id")): n for n in admin_notes if isinstance(n, dict) and n.get("decision_id")}
        for dec in decisions:
            note_row = notes_by_dec.get(str(dec.get("id")))
            if note_row:
                dec["internal_note"] = note_row.get("internal_note", "")
                dec["admin_contact_record"] = note_row.get("admin_contact_record")

    supplements_raw = await user_rest_get(
        request,
        context.access_token,
        "ticket_supplements",
        {"ticket_id": f"eq.{ticket_id}", "order": "created_at.asc"},
    )
    supplements = supplements_raw if isinstance(supplements_raw, list) else []

    evidence = await user_rest_get(
        request, context.access_token, "ticket_evidence", {"ticket_id": f"eq.{ticket_id}", "order": "created_at.asc"}
    )
    for ev in evidence:
        ev["signed_url"] = await create_signed_evidence_url(request, ev["storage_path"], 120)

    reports = await user_rest_get(
        request, context.access_token, "schedule_reports", {"engagement_id": f"eq.{ticket['engagement_id']}", "order": "reported_at.desc"}
    )
    deposit_refunds = await user_rest_get(
        request,
        context.access_token,
        "deposit_refunds",
        {"engagement_id": f"eq.{ticket['engagement_id']}", "select": DEPOSIT_REFUND_PUBLIC_SELECT},
    )
    for dr in deposit_refunds:
        if dr.get("proof_storage_path"):
            dr["proof_signed_url"] = await create_signed_evidence_url(request, dr["proof_storage_path"], 120)

    payout = None
    if decisions:
        dec_ids = [d["id"] for d in decisions]
        payouts = await user_rest_get(
            request, context.access_token, "payouts", {"decision_id": f"in.({','.join(dec_ids)})", "limit": "1"}
        )
        if payouts:
            payout = payouts[0]
            if payout.get("proof_storage_path"):
                payout["proof_signed_url"] = await create_signed_evidence_url(request, payout["proof_storage_path"], 120)

    payout_accounts = []
    if ce:
        payout_accounts = await user_rest_get(
            request,
            context.access_token,
            "tutor_payout_accounts",
            {"account_id": f"eq.{ce['tutor_id']}", "is_active": "eq.true", "verification_status": "eq.verified"},
        )

    suspension_referral: dict[str, Any] | None = None
    try:
        referral_rows = await user_rest_get(
            request,
            context.access_token,
            "tutor_suspension_referrals",
            {"source_ticket_id": f"eq.{ticket_id}", "limit": "1"},
        )
    except HTTPException as exc:
        if exc.status_code in (401, 403):
            raise
        referral_rows = []
    if referral_rows:
        ref = referral_rows[0]
        suspension_referral = {
            "id": ref.get("id"),
            "tutor_profile_id": ref.get("tutor_profile_id"),
            "account_id": ref.get("account_id"),
            "source_ticket_id": ref.get("source_ticket_id"),
            "reason_summary": ref.get("reason_summary"),
            "status": ref.get("status"),
            "referred_at": ref.get("referred_at"),
            "decided_at": ref.get("decided_at"),
            "decision_note": ref.get("decision_note"),
            "review_version": ref.get("review_version"),
        }

    return {
        "item_kind": "ticket",
        "ticket": ticket,
        "engagement": ce,
        "obligations": obligations,
        "ledger": ledger,
        "insurance_claim": claims[0] if claims else None,
        "decisions": decisions,
        "supplements": supplements,
        "evidence": evidence,
        "schedule_reports": reports,
        "deposit_refunds": deposit_refunds,
        "payout": payout,
        "verified_payout_accounts": payout_accounts,
        "suspension_referral": suspension_referral,
    }


@router.post("/disputes/{ticket_id}/decisions", status_code=201)
async def decide_admin_dispute(
    ticket_id: UUID,
    payload: ArbitrationDecisionRequest,
    context: AdminAccount,
    request: Request,
) -> dict[str, Any]:
    result = await user_rpc(
        request,
        context.access_token,
        "record_arbitration_decision",
        {
            "p_ticket_id": str(ticket_id),
            "p_operation_id": str(payload.operation_id),
            "p_action": payload.action,
            "p_participant_reason": payload.participant_reason,
            "p_verified_start_date": payload.verified_start_date.isoformat() if payload.verified_start_date else None,
            "p_verified_sessions_taught": payload.verified_sessions_taught,
            "p_approved_refund_vnd": payload.approved_refund_vnd,
            "p_learner_reopen_consent": payload.learner_reopen_consent,
            "p_learner_reinstatement_consent": payload.learner_reinstatement_consent,
            "p_internal_note": payload.internal_note,
            "p_admin_contact_record": payload.admin_contact_record,
        },
    )
    if not result.get("deduplicated"):
        ticket_rows = await user_rest_get(
            request, context.access_token, "support_tickets", {"id": f"eq.{ticket_id}", "limit": "1"}
        )
        if ticket_rows:
            t = ticket_rows[0]
            await enqueue_notification(
                request,
                source_event_type="arbitration_decided",
                source_event_id=result.get("decision_id") or str(ticket_id),
                recipient_id=t["opened_by"],
                recipient_email=f"user-{t['opened_by']}@tutorbridge.local",
                template_key="arbitration_decided",
            )
    return result


@router.get("/deposit-refunds/{deposit_refund_id}")
async def get_admin_deposit_refund_detail(
    deposit_refund_id: UUID,
    context: AdminAccount,
    request: Request,
) -> dict[str, Any]:
    rows = await user_rest_get(
        request,
        context.access_token,
        "deposit_refunds",
        {"id": f"eq.{deposit_refund_id}", "select": DEPOSIT_REFUND_PUBLIC_SELECT, "limit": "1"},
    )
    if not rows:
        raise HTTPException(404, "Không tìm thấy hồ sơ hoàn cọc.")
    dr = rows[0]
    try:
        dr_notes = await user_rpc(
            request,
            context.access_token,
            "get_admin_deposit_refund_notes",
            {"p_deposit_refund_id": str(deposit_refund_id)},
        )
        if isinstance(dr_notes, dict):
            dr["internal_note"] = dr_notes.get("internal_note", "")
            if dr_notes.get("review_reason") is not None:
                dr["review_reason"] = dr_notes["review_reason"]
    except HTTPException:
        pass

    if dr.get("proof_storage_path"):
        dr["proof_signed_url"] = await create_signed_evidence_url(request, dr["proof_storage_path"], 120)
    engs = await user_rest_get(
        request, context.access_token, "class_engagements", {"id": f"eq.{dr['engagement_id']}", "limit": "1"}
    )
    eng = engs[0] if engs else None
    payout_accounts = (
        await user_rest_get(
            request,
            context.access_token,
            "tutor_payout_accounts",
            {"account_id": f"eq.{eng['tutor_id']}", "is_active": "eq.true", "verification_status": "eq.verified"},
        )
        if eng and eng.get("tutor_id")
        else []
    )
    return {
        "item_kind": "deposit_refund",
        "deposit_refund": dr,
        "engagement": eng,
        "verified_payout_accounts": payout_accounts,
    }


@router.post("/deposit-refunds/{deposit_refund_id}/review")
async def review_admin_deposit_refund(
    deposit_refund_id: UUID,
    payload: DepositRefundReviewRequest,
    context: AdminAccount,
    request: Request,
) -> dict[str, Any]:
    return await user_rpc(
        request,
        context.access_token,
        "review_deposit_refund",
        {
            "p_deposit_refund_id": str(deposit_refund_id),
            "p_operation_id": str(payload.operation_id),
            "p_action": payload.action,
            "p_reason": payload.participant_reason,
            "p_internal_note": payload.internal_note,
        },
    )


@router.get("/payment-exceptions/{ledger_id}")
async def get_admin_payment_exception_detail(
    ledger_id: UUID,
    context: AdminAccount,
    request: Request,
) -> dict[str, Any]:
    rows = await user_rest_get(
        request, context.access_token, "payment_ledger", {"id": f"eq.{ledger_id}", "limit": "1"}
    )
    if not rows:
        raise HTTPException(404, "Không tìm thấy giao dịch ngoại lệ.")
    led = rows[0]
    obs = await user_rest_get(
        request, context.access_token, "payment_obligations", {"id": f"eq.{led['obligation_id']}", "limit": "1"}
    )
    ob = obs[0] if obs else None
    eng = None
    if ob:
        engs = await user_rest_get(
            request, context.access_token, "class_engagements", {"id": f"eq.{ob['engagement_id']}", "limit": "1"}
        )
        eng = engs[0] if engs else None
    disps = await user_rest_get(
        request, context.access_token, "payment_exception_dispositions", {"ledger_id": f"eq.{ledger_id}", "limit": "1"}
    )
    disp = disps[0] if disps else None
    if disp and disp.get("proof_storage_path"):
        disp["proof_signed_url"] = await create_signed_evidence_url(request, disp["proof_storage_path"], 120)
    payout_accounts = (
        await user_rest_get(
            request,
            context.access_token,
            "tutor_payout_accounts",
            {"account_id": f"eq.{eng['tutor_id']}", "is_active": "eq.true", "verification_status": "eq.verified"},
        )
        if eng and eng.get("tutor_id")
        else []
    )
    return {
        "item_kind": "payment_exception",
        "ledger": led,
        "obligation": ob,
        "engagement": eng,
        "disposition": disp,
        "verified_payout_accounts": payout_accounts,
    }


@router.post("/payment-exceptions/{ledger_id}/resolve")
async def resolve_admin_payment_exception(
    ledger_id: UUID,
    payload: PaymentExceptionResolveRequest,
    context: AdminAccount,
    request: Request,
) -> dict[str, Any]:
    return await user_rpc(
        request,
        context.access_token,
        "resolve_payment_exception",
        {
            "p_ledger_id": str(ledger_id),
            "p_operation_id": str(payload.operation_id),
            "p_disposition": payload.disposition,
            "p_participant_reason": payload.participant_reason,
            "p_approved_refund_vnd": payload.approved_refund_vnd,
            "p_learner_consent": payload.learner_consent,
            "p_internal_note": payload.internal_note or "",
        },
    )


@router.post("/payouts/{kind}/{record_id}/complete")
async def complete_admin_manual_payout(
    kind: str,
    record_id: UUID,
    payload: ManualPayoutCompleteRequest,
    context: AdminAccount,
    request: Request,
) -> dict[str, Any]:
    if kind not in ("payout", "deposit_refund", "payment_exception"):
        raise HTTPException(422, "Loại giải ngân thủ công không hợp lệ.")

    result = await user_rpc(
        request,
        context.access_token,
        "complete_manual_disbursement",
        {
            "p_kind": kind,
            "p_record_id": str(record_id),
            "p_operation_id": str(payload.operation_id),
            "p_transfer_reference": payload.transfer_reference,
            "p_proof_storage_path": payload.proof_storage_path,
        },
    )
    if not result.get("deduplicated"):
        recipient_id = result.get("tutor_id") or context.user.id
        await enqueue_notification(
            request,
            source_event_type="manual_payout_completed",
            source_event_id=str(record_id),
            recipient_id=recipient_id,
            recipient_email=f"tutor-{recipient_id}@tutorbridge.local",
            template_key="payout_completed",
        )
    return result
