"""Admin Transactions Monitor, Dispute Arbitration, Exception Resolution & Manual Payouts (UC-22)."""

from __future__ import annotations

import logging
from typing import Any
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Request

from dependencies.auth import AdminAccount
from schemas.insurance import (
    ArbitrationDecisionRequest,
    DepositRefundReviewRequest,
    ManualPayoutCompleteRequest,
    PaymentExceptionResolveRequest,
)
from services.notifications import enqueue_notification
from services.privileged_supabase import create_signed_evidence_url
from services.supabase_client import user_rest_get, user_rpc

router = APIRouter(prefix="/api/admin", tags=["Admin Arbitration & Transactions"])
logger = logging.getLogger(__name__)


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
        request, context.access_token, "deposit_refunds", {"order": "created_at.desc"}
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
        request, context.access_token, "deposit_refunds", {"order": "created_at.desc"}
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
        request, context.access_token, "arbitration_decisions", {"ticket_id": f"eq.{ticket_id}", "order": "decided_at.desc"}
    )
    evidence = await user_rest_get(
        request, context.access_token, "ticket_evidence", {"ticket_id": f"eq.{ticket_id}", "order": "created_at.asc"}
    )
    for ev in evidence:
        ev["signed_url"] = await create_signed_evidence_url(request, ev["storage_path"], 120)

    reports = await user_rest_get(
        request, context.access_token, "schedule_reports", {"engagement_id": f"eq.{ticket['engagement_id']}", "order": "reported_at.desc"}
    )
    deposit_refunds = await user_rest_get(
        request, context.access_token, "deposit_refunds", {"engagement_id": f"eq.{ticket['engagement_id']}"}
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
            {"account_id": f"eq.{ce['tutor_id']}", "verification_status": "eq.verified"},
        )

    return {
        "item_kind": "ticket",
        "ticket": ticket,
        "engagement": ce,
        "obligations": obligations,
        "ledger": ledger,
        "insurance_claim": claims[0] if claims else None,
        "decisions": decisions,
        "evidence": evidence,
        "schedule_reports": reports,
        "deposit_refunds": deposit_refunds,
        "payout": payout,
        "verified_payout_accounts": payout_accounts,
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
        },
    )
    if not result.get("deduplicated"):
        # Notify submitter/participants asynchronously via deduplicated X5 log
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
        request, context.access_token, "deposit_refunds", {"id": f"eq.{deposit_refund_id}", "limit": "1"}
    )
    if not rows:
        raise HTTPException(404, "Không tìm thấy hồ sơ hoàn cọc.")
    dr = rows[0]
    if dr.get("proof_storage_path"):
        dr["proof_signed_url"] = await create_signed_evidence_url(request, dr["proof_storage_path"], 120)
    engs = await user_rest_get(
        request, context.access_token, "class_engagements", {"id": f"eq.{dr['engagement_id']}", "limit": "1"}
    )
    return {"item_kind": "deposit_refund", "deposit_refund": dr, "engagement": engs[0] if engs else None}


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
    return {
        "item_kind": "payment_exception",
        "ledger": led,
        "obligation": ob,
        "engagement": eng,
        "disposition": disp,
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


@router.post("/payouts/{payout_kind}/{payout_id}/complete")
async def complete_manual_payout(
    payout_kind: str,
    payout_id: UUID,
    payload: ManualPayoutCompleteRequest,
    context: AdminAccount,
    request: Request,
) -> dict[str, Any]:
    if payout_kind not in ("payout", "deposit_refund", "payment_exception"):
        raise HTTPException(422, "Loại chi hoàn không hợp lệ.")
    result = await user_rpc(
        request,
        context.access_token,
        "complete_manual_disbursement",
        {
            "p_kind": payout_kind,
            "p_record_id": str(payout_id),
            "p_operation_id": str(payload.operation_id),
            "p_transfer_reference": payload.transfer_reference,
            "p_proof_storage_path": payload.proof_storage_path,
        },
    )
    if not result.get("deduplicated"):
        try:
            engagement_id = None
            if payout_kind in ("deposit_refund", "payment_exception"):
                table = "deposit_refunds" if payout_kind == "deposit_refund" else "payment_exception_dispositions"
                rows = await user_rest_get(request, context.access_token, table, {"id": f"eq.{payout_id}", "select": "engagement_id", "limit": "1"})
                engagement_id = rows[0].get("engagement_id") if rows else None
            else:
                payouts = await user_rest_get(request, context.access_token, "payouts", {"id": f"eq.{payout_id}", "select": "decision_id", "limit": "1"})
                decisions = await user_rest_get(request, context.access_token, "arbitration_decisions", {"id": f"eq.{payouts[0]['decision_id']}", "select": "ticket_id", "limit": "1"}) if payouts else []
                tickets = await user_rest_get(request, context.access_token, "support_tickets", {"id": f"eq.{decisions[0]['ticket_id']}", "select": "engagement_id", "limit": "1"}) if decisions else []
                engagement_id = tickets[0].get("engagement_id") if tickets else None
            if engagement_id:
                engagements = await user_rest_get(request, context.access_token, "class_engagements", {"id": f"eq.{engagement_id}", "select": "tutor_id", "limit": "1"})
                if engagements:
                    tutor_id = engagements[0]["tutor_id"]
                    await enqueue_notification(
                        request,
                        source_event_type="payout_completed",
                        source_event_id=str(payout_id),
                        recipient_id=tutor_id,
                        recipient_email=f"tutor-{tutor_id}@tutorbridge.local",
                        template_key="payout_completed",
                    )
        except Exception:  # noqa: BLE001 - an email failure cannot reverse a completed payout
            logger.exception("Payout completed but notification failed for %s", payout_id)
    return result
