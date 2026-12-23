"""Admin Transactions Monitor, Payout Accounts, Dispute Arbitration, Exception Resolution & Manual Payouts (UC-22)."""

from __future__ import annotations

import asyncio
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
    PayoutAccountReviewRequest,
)
from services.notifications import enqueue_notification
from services.privileged_supabase import create_signed_evidence_url
from services.supabase_client import user_rest_get, user_rpc

router = APIRouter(prefix="/api/admin", tags=["Admin Arbitration & Transactions"])
logger = logging.getLogger(__name__)

EXCEPTION_REASON_LABELS: dict[str, str] = {
    "underpaid": "Chuyển thiếu số tiền",
    "overpaid": "Chuyển dư số tiền",
    "wrong_reference": "Sai nội dung chuyển khoản",
    "late": "Chuyển khoản trễ hạn",
    "duplicate": "Giao dịch trùng lặp",
    "unknown": "Ngoại lệ cần đối soát",
}


def format_exception_reason_vi(code: str | None) -> str:
    if not code:
        return "Ngoại lệ cần đối soát"
    return EXCEPTION_REASON_LABELS.get(str(code).strip().lower(), "Ngoại lệ cần đối soát")

DEPOSIT_REFUND_PUBLIC_SELECT = (
    "id,engagement_id,deposit_ledger_id,approved_amount_vnd,return_due_at,"
    "payout_account_id,payout_destination_ref,status,transfer_reference,"
    "proof_storage_path,processed_by,completed_at,created_at,updated_at,"
    "operation_id,review_reason"
)
ARBITRATION_DECISION_PUBLIC_SELECT = (
    "id,ticket_id,decided_by,outcome,reason,decided_at,created_at,operation_id"
)
ADMIN_PAYOUT_ACCOUNT_SELECT = (
    "id,account_id,bank_code,bank_name,account_number_last4,account_number_ref,"
    "account_holder_name,verification_status,is_default,is_active"
)


def _format_admin_payout_destination(account: dict[str, Any] | None, fallback_ref: str | None = None) -> str | None:
    if account:
        bank_name = str(account.get("bank_name") or "").strip()
        bank_code = str(account.get("bank_code") or "").strip()
        full_number = str(account.get("account_number_ref") or "").strip()
        last4 = str(account.get("account_number_last4") or "").strip()
        holder = str(account.get("account_holder_name") or "").strip()
        bank_label = f"{bank_name} ({bank_code})" if bank_name and bank_code else bank_name
        if full_number:
            holder_part = f" · Chủ TK: {holder}" if holder else ""
            return f"{bank_label} · STK: {full_number}{holder_part}".strip(" ·")
        if bank_name and last4:
            return f"{bank_name} · ****{last4}"
    clean_fallback = str(fallback_ref or "").strip()
    return clean_fallback or None


async def _fetch_rows_by_in_chunks(
    request: Request,
    access_token: str,
    table: str,
    column: str,
    ids: list[str],
    select: str,
    chunk_size: int = 50,
) -> list[dict[str, Any]]:
    unique_ids = list(dict.fromkeys(str(item).strip() for item in ids if item and str(item).strip()))
    if not unique_ids:
        return []
    results: list[dict[str, Any]] = []
    for i in range(0, len(unique_ids), chunk_size):
        batch = unique_ids[i : i + chunk_size]
        try:
            rows = await user_rest_get(
                request,
                access_token,
                table,
                {column: f"in.({','.join(batch)})", "select": select},
            )
            results.extend(row for row in rows if isinstance(row, dict))
        except HTTPException as exc:
            if exc.status_code in (401, 403):
                raise
            logger.warning("Admin metadata lookup failed for %s (%s): %s", table, column, exc.detail)
    return results


async def _enrich_engagement_metadata(
    request: Request,
    access_token: str,
    engagement_ids: list[str | None],
) -> dict[str, dict[str, str | None]]:
    clean_eng_ids = [eid for eid in engagement_ids if eid]
    ce_rows = await _fetch_rows_by_in_chunks(
        request, access_token, "class_engagements", "id", clean_eng_ids, "id,tuition_request_id,tutor_id"
    )
    eng_by_id = {str(ce["id"]): ce for ce in ce_rows if ce.get("id")}
    req_ids = [str(ce["tuition_request_id"]) for ce in eng_by_id.values() if ce.get("tuition_request_id")]
    tutor_ids = [str(ce["tutor_id"]) for ce in eng_by_id.values() if ce.get("tutor_id")]

    tr_rows, prof_rows = await asyncio.gather(
        _fetch_rows_by_in_chunks(request, access_token, "tuition_requests", "id", req_ids, "id,title"),
        _fetch_rows_by_in_chunks(request, access_token, "profiles", "id", tutor_ids, "id,display_name"),
    )
    req_by_id = {str(tr["id"]): tr for tr in tr_rows if tr.get("id")}
    tutor_name_by_id = {
        str(prof["id"]): str(prof["display_name"])
        for prof in prof_rows
        if prof.get("id") and prof.get("display_name")
    }

    metadata: dict[str, dict[str, str | None]] = {}
    for eng_id, ce in eng_by_id.items():
        req_id = str(ce["tuition_request_id"]) if ce.get("tuition_request_id") else None
        req_row = req_by_id.get(req_id) if req_id else None
        tutor_id = str(ce["tutor_id"]) if ce.get("tutor_id") else None
        metadata[eng_id] = {
            "request_code": f"REQ-{req_id[:6].upper()}" if req_id else None,
            "class_title": str(req_row["title"]) if req_row and req_row.get("title") else None,
            "tutor_name": tutor_name_by_id.get(tutor_id) if tutor_id else None,
        }
    return metadata


async def _lookup_tutor_name(request: Request, access_token: str, tutor_id: str | None) -> str | None:
    if not tutor_id:
        return None
    rows = await _fetch_rows_by_in_chunks(
        request, access_token, "profiles", "id", [str(tutor_id)], "id,display_name"
    )
    for row in rows:
        if str(row.get("id")) == str(tutor_id) and row.get("display_name"):
            return str(row["display_name"])
    return None


async def _fetch_payout_accounts_by_ids(
    request: Request,
    access_token: str,
    payout_account_ids: list[str],
) -> dict[str, dict[str, Any]]:
    clean_ids = list({str(pid).strip() for pid in payout_account_ids if pid})
    if not clean_ids:
        return {}
    rows = await user_rest_get(
        request,
        access_token,
        "tutor_payout_accounts",
        {"id": f"in.({','.join(clean_ids)})", "select": ADMIN_PAYOUT_ACCOUNT_SELECT},
    )
    return {str(row["id"]): row for row in rows if isinstance(row, dict) and row.get("id")}


async def _load_admin_payout_context(
    request: Request,
    access_token: str,
    tutor_id: str | None,
    payout_account_id: str | None = None,
) -> tuple[list[dict[str, Any]], dict[str, Any] | None]:
    active_accounts: list[dict[str, Any]] = []
    if tutor_id:
        active_accounts = await user_rest_get(
            request,
            access_token,
            "tutor_payout_accounts",
            {
                "account_id": f"eq.{tutor_id}",
                "is_active": "eq.true",
                "select": ADMIN_PAYOUT_ACCOUNT_SELECT,
            },
        )
    verified_accounts = [
        acc
        for acc in active_accounts
        if isinstance(acc, dict) and acc.get("verification_status") in ("verified", None)
    ]
    target_account: dict[str, Any] | None = None
    if payout_account_id:
        target_account = next(
            (acc for acc in active_accounts if str(acc.get("id")) == str(payout_account_id)),
            None,
        )
        if target_account is None:
            matched_map = await _fetch_payout_accounts_by_ids(request, access_token, [str(payout_account_id)])
            target_account = matched_map.get(str(payout_account_id))
            if target_account is not None and target_account.get("verification_status") in ("verified", None):
                verified_accounts = [target_account, *verified_accounts]
    if target_account is None and verified_accounts:
        target_account = verified_accounts[0]
    if target_account is None:
        target_account = next(
            (acc for acc in active_accounts if isinstance(acc, dict) and acc.get("verification_status") == "pending"),
            None,
        )
    return verified_accounts, target_account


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
    dispositions = await user_rest_get(
        request,
        context.access_token,
        "payment_exception_dispositions",
        {"select": "id,ledger_id,disposition,status,approved_refund_vnd,completed_at"},
    )
    disp_by_ledger = {
        str(d["ledger_id"]): d for d in dispositions if isinstance(d, dict) and d.get("ledger_id")
    }
    ledger_by_ob: dict[str, list[dict[str, Any]]] = {}
    for row in ledger:
        ledger_by_ob.setdefault(row["obligation_id"], []).append(row)

    rows: list[dict[str, Any]] = []
    ob_candidates: list[dict[str, Any]] = []
    for ob in obligations:
        ob_ledgers = ledger_by_ob.get(ob["id"], [])
        exc_ledger = next((l for l in ob_ledgers if l.get("status") == "exception"), None)
        exc_disp = disp_by_ledger.get(str(exc_ledger["id"])) if exc_ledger else None
        has_exc = exc_ledger is not None
        if kind == "exception" and not has_exc and ob["status"] != "exception":
            continue
        if kind in ("prepaid_fee", "postpaid_deposit", "postpaid_fee") and ob["kind"] != kind:
            continue
        if kind == "deposit_refund":
            continue
        effective_status = exc_disp["status"] if ob["status"] == "exception" and exc_disp else ob["status"]
        item = {
            "record_kind": "obligation",
            "id": ob["id"],
            "engagement_id": ob["engagement_id"],
            "kind": ob["kind"],
            "amount_vnd": ob["amount_due_vnd"],
            "status": effective_status,
            "open_due_at": ob["open_due_at"],
            "latest_ledger": ob_ledgers[0] if ob_ledgers else None,
            "exception_disposition": exc_disp,
        }
        if status and item["status"] != status and not (exc_disp is not None and exc_disp.get("status") == status):
            continue
        ob_candidates.append(item)

    dr_candidates: list[dict[str, Any]] = []
    if kind in ("all", "deposit_refund"):
        account_map = await _fetch_payout_accounts_by_ids(
            request,
            context.access_token,
            [str(dr["payout_account_id"]) for dr in deposit_refunds if dr.get("payout_account_id")],
        )
        for dr in deposit_refunds:
            acc = account_map.get(str(dr.get("payout_account_id") or ""))
            dest_label = _format_admin_payout_destination(acc, dr.get("payout_destination_ref"))
            item = {
                "record_kind": "deposit_refund",
                "id": dr["id"],
                "engagement_id": dr["engagement_id"],
                "kind": "deposit_refund",
                "amount_vnd": dr["approved_amount_vnd"],
                "status": dr["status"],
                "open_due_at": dr.get("return_due_at"),
                "destination_ref": dest_label,
                "destination_account": acc,
            }
            if status and item["status"] != status:
                continue
            dr_candidates.append(item)

    all_candidates = [*ob_candidates, *dr_candidates]
    tx_meta_by_eng = await _enrich_engagement_metadata(
        request,
        context.access_token,
        [item.get("engagement_id") for item in all_candidates],
    )
    for item in all_candidates:
        meta = tx_meta_by_eng.get(str(item.get("engagement_id") or ""), {})
        item["request_code"] = meta.get("request_code")
        item["class_title"] = meta.get("class_title")
        item["tutor_name"] = meta.get("tutor_name")
        if search:
            latest_tx = (
                item.get("latest_ledger", {}).get("provider_transaction_id")
                if isinstance(item.get("latest_ledger"), dict)
                else ""
            )
            hay = " ".join(
                str(part)
                for part in (
                    item["id"],
                    item["engagement_id"],
                    item["kind"],
                    item.get("destination_ref") or "",
                    item.get("request_code") or "",
                    item.get("class_title") or "",
                    item.get("tutor_name") or "",
                    latest_tx or "",
                )
            ).lower()
            if search.strip().lower() not in hay:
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

    ob_rows = await _fetch_rows_by_in_chunks(
        request,
        context.access_token,
        "payment_obligations",
        "id",
        [str(led["obligation_id"]) for led in exception_ledgers if isinstance(led, dict) and led.get("obligation_id")],
        "id,engagement_id",
    )
    obligation_eng_by_id = {
        str(o["id"]): str(o["engagement_id"])
        for o in ob_rows
        if o.get("id") and o.get("engagement_id")
    }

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
                "payment_reference": None,
            }
        )

    for led in exception_ledgers:
        disp = disp_by_ledger.get(led["id"])
        reason_label = format_exception_reason_vi(led.get("exception_reason"))
        queue.append(
            {
                "item_kind": "payment_exception",
                "case_id": led["id"],
                "engagement_id": obligation_eng_by_id.get(str(led.get("obligation_id") or "")),
                "category": "payment",
                "status": disp["status"] if disp else "pending_review",
                "exception_reason": led.get("exception_reason"),
                "amount_vnd": led["amount_received_vnd"],
                "created_at": led["created_at"],
                "summary": f"Ngoại lệ thanh toán ({reason_label})",
                "payment_reference": led.get("provider_transaction_id") or None,
            }
        )

    dr_account_map = await _fetch_payout_accounts_by_ids(
        request,
        context.access_token,
        [str(dr["payout_account_id"]) for dr in deposit_refunds if dr.get("payout_account_id")],
    )
    for dr in deposit_refunds:
        if dr["status"] in ("pending_review", "approved", "processing", "failed", "rejected"):
            acc = dr_account_map.get(str(dr.get("payout_account_id") or ""))
            dest_label = _format_admin_payout_destination(acc, dr.get("payout_destination_ref"))
            queue.append(
                {
                    "item_kind": "deposit_refund",
                    "case_id": dr["id"],
                    "engagement_id": dr["engagement_id"],
                    "category": "deposit",
                    "status": dr["status"],
                    "amount_vnd": dr["approved_amount_vnd"],
                    "created_at": dr["created_at"],
                    "summary": f"Hoàn cọc {dest_label or ''}".strip(),
                    "payment_reference": None,
                }
            )

    eng_meta_by_id = await _enrich_engagement_metadata(
        request,
        context.access_token,
        [row.get("engagement_id") for row in queue],
    )
    for row in queue:
        meta = eng_meta_by_id.get(str(row.get("engagement_id") or ""), {})
        row["request_code"] = meta.get("request_code")
        row["class_title"] = meta.get("class_title")
        row["tutor_name"] = meta.get("tutor_name")

    filtered = []
    for row in queue:
        if category and category != "all" and row["category"] != category:
            continue
        if status and status != "all" and row["status"] != status:
            continue
        if search:
            q = search.strip().lower()
            hay = " ".join(
                str(part)
                for part in (
                    row["case_id"],
                    row.get("engagement_id") or "",
                    row.get("request_code") or "",
                    row.get("class_title") or "",
                    row.get("tutor_name") or "",
                    row.get("payment_reference") or "",
                    row["category"],
                    row["summary"],
                )
            ).lower()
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
    tuition_req: dict[str, Any] | None = None
    if ce and ce.get("tuition_request_id"):
        tr_rows = await user_rest_get(
            request,
            context.access_token,
            "tuition_requests",
            {
                "id": f"eq.{ce['tuition_request_id']}",
                "select": "id,title,status,recruitment_paused_at,recruitment_pause_reason,closure_reason",
                "limit": "1",
            },
        )
        tuition_req = tr_rows[0] if tr_rows else None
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

    exception_dispositions = await user_rest_get(
        request,
        context.access_token,
        "payment_exception_dispositions",
        {"engagement_id": f"eq.{ticket['engagement_id']}", "order": "created_at.desc"},
    )
    for disp_row in exception_dispositions:
        if disp_row.get("proof_storage_path"):
            disp_row["proof_signed_url"] = await create_signed_evidence_url(
                request, disp_row["proof_storage_path"], 120
            )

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

    target_payout_account_id = (
        deposit_refunds[0].get("payout_account_id")
        if deposit_refunds
        else (exception_dispositions[0].get("payout_account_id") if exception_dispositions else None)
    )
    payout_accounts, target_payout_account = await _load_admin_payout_context(
        request,
        context.access_token,
        ce.get("tutor_id") if ce else None,
        target_payout_account_id,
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

    tutor_name = await _lookup_tutor_name(
        request, context.access_token, ce.get("tutor_id") if ce else None
    )

    return {
        "item_kind": "ticket",
        "ticket": ticket,
        "engagement": ce,
        "tuition_request": tuition_req,
        "tutor_name": tutor_name,
        "obligations": obligations,
        "ledger": ledger,
        "insurance_claim": claims[0] if claims else None,
        "decisions": decisions,
        "supplements": supplements,
        "evidence": evidence,
        "schedule_reports": reports,
        "deposit_refunds": deposit_refunds,
        "payment_exception_dispositions": exception_dispositions,
        "payout": payout,
        "verified_payout_accounts": payout_accounts,
        "target_payout_account": target_payout_account,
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
            "p_ledger_id": str(payload.ledger_id) if payload.ledger_id else None,
        },
    )
    if not result.get("deduplicated"):
        try:
            ticket_rows = await user_rest_get(
                request, context.access_token, "support_tickets", {"id": f"eq.{ticket_id}", "limit": "1"}
            )
            if ticket_rows:
                t = ticket_rows[0]
                ticket_category = str(t.get("category") or "").strip().lower()
                is_tutor_financial_ticket = ticket_category in ("insurance", "deposit", "payment")
                next_eng_status = str(result.get("engagement_status") or "").strip().lower()
                event_id = result.get("decision_id") or result.get("supplement_id") or str(ticket_id)
                recipients: list[tuple[str, str | None]] = []
                if t.get("engagement_id"):
                    ce_rows = await user_rest_get(
                        request,
                        context.access_token,
                        "class_engagements",
                        {"id": f"eq.{t['engagement_id']}", "select": "learner_id,tutor_id", "limit": "1"},
                    )
                    if ce_rows:
                        if ce_rows[0].get("tutor_id"):
                            recipients.append((str(ce_rows[0]["tutor_id"]), "tutor"))
                        learner_should_receive = not is_tutor_financial_ticket or (
                            payload.action != "request_clarification"
                            and (
                                next_eng_status == "cancelled"
                                or payload.action
                                in (
                                    "accept_late_reinstatement",
                                    "approve_insurance_refund",
                                    "approve_deposit_refund",
                                    "reverse_deposit_forfeiture",
                                )
                            )
                        )
                        if learner_should_receive and ce_rows[0].get("learner_id"):
                            recipients.append((str(ce_rows[0]["learner_id"]), "learner"))
                opened_by = str(t.get("opened_by") or "")
                seen_ids = {rid for rid, _ in recipients}
                if opened_by and opened_by not in seen_ids and (not is_tutor_financial_ticket or opened_by != str(t.get("learner_id") or "")):
                    if not is_tutor_financial_ticket:
                        recipients.append((opened_by, None))

                seen_emit: set[str] = set()
                for rid, role in recipients:
                    if not rid or rid in seen_emit:
                        continue
                    seen_emit.add(rid)
                    ctx: dict[str, Any] = {
                        "ticket_id": str(ticket_id),
                        "action": payload.action,
                        "ticket_category": ticket_category,
                    }
                    if role:
                        ctx["recipient_role"] = role
                    if role == "learner" and is_tutor_financial_ticket:
                        ctx["learner_href"] = "/bookings"
                    await enqueue_notification(
                        request,
                        source_event_type="arbitration_decided",
                        source_event_id=event_id,
                        recipient_id=rid,
                        recipient_email="",
                        template_key="arbitration_decided",
                        body_context=ctx,
                    )
        except Exception:  # noqa: BLE001 - notification failure cannot undo persisted arbitration decision
            pass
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
    tuition_req: dict[str, Any] | None = None
    if eng and eng.get("tuition_request_id"):
        tr_rows = await user_rest_get(
            request,
            context.access_token,
            "tuition_requests",
            {
                "id": f"eq.{eng['tuition_request_id']}",
                "select": "id,title,status,recruitment_paused_at,recruitment_pause_reason,closure_reason",
                "limit": "1",
            },
        )
        tuition_req = tr_rows[0] if tr_rows else None
    payout_accounts, target_payout_account = await _load_admin_payout_context(
        request,
        context.access_token,
        eng.get("tutor_id") if eng else None,
        dr.get("payout_account_id"),
    )
    tutor_name = await _lookup_tutor_name(
        request, context.access_token, eng.get("tutor_id") if eng else None
    )
    return {
        "item_kind": "deposit_refund",
        "deposit_refund": dr,
        "engagement": eng,
        "tuition_request": tuition_req,
        "tutor_name": tutor_name,
        "verified_payout_accounts": payout_accounts,
        "target_payout_account": target_payout_account,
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
    tuition_req: dict[str, Any] | None = None
    if ob:
        engs = await user_rest_get(
            request, context.access_token, "class_engagements", {"id": f"eq.{ob['engagement_id']}", "limit": "1"}
        )
        eng = engs[0] if engs else None
        if eng and eng.get("tuition_request_id"):
            tr_rows = await user_rest_get(
                request,
                context.access_token,
                "tuition_requests",
                {
                    "id": f"eq.{eng['tuition_request_id']}",
                    "select": "id,title,status,recruitment_paused_at,recruitment_pause_reason,closure_reason",
                    "limit": "1",
                },
            )
            tuition_req = tr_rows[0] if tr_rows else None
    disps = await user_rest_get(
        request, context.access_token, "payment_exception_dispositions", {"ledger_id": f"eq.{ledger_id}", "limit": "1"}
    )
    disp = disps[0] if disps else None
    if disp and disp.get("proof_storage_path"):
        disp["proof_signed_url"] = await create_signed_evidence_url(request, disp["proof_storage_path"], 120)
    payout_accounts, target_payout_account = await _load_admin_payout_context(
        request,
        context.access_token,
        eng.get("tutor_id") if eng else None,
        disp.get("payout_account_id") if disp else None,
    )
    tutor_name = await _lookup_tutor_name(
        request, context.access_token, eng.get("tutor_id") if eng else None
    )
    return {
        "item_kind": "payment_exception",
        "ledger": led,
        "obligation": ob,
        "engagement": eng,
        "tuition_request": tuition_req,
        "tutor_name": tutor_name,
        "disposition": disp,
        "verified_payout_accounts": payout_accounts,
        "target_payout_account": target_payout_account,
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
            "p_learner_reopen_consent": payload.learner_reopen_consent,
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
        recipient_id = result.get("tutor_id")
        if recipient_id:
            await enqueue_notification(
                request,
                source_event_type="manual_payout_completed",
                source_event_id=str(record_id),
                recipient_id=recipient_id,
                recipient_email="",
                template_key="payout_completed",
            )
    return result
