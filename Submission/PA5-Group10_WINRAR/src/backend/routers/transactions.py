"""Transactions, Fee Plans, Postpaid Continuation (UC-18/17b) and 30-Day Insurance (UC-19) routes."""

from __future__ import annotations

import asyncio
import logging
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import JSONResponse

from dependencies.auth import VerifiedTutorAccount
from schemas.insurance import (
    ContinuePostpaidRequest,
    InsuranceClaimSubmit,
    InsuranceEstimateQuery,
    PlanCommitRequest,
)
from routers.payments import reconcile_transfer_event
from services.deadline_sweep import sweep_overdue_opening_windows
from services.money import (
    PILOT_END_ICT,
    PILOT_PREPAID_RATE,
    POSTPAID_DEPOSIT_VND,
    STANDARD_RATE,
    calculate_brokerage_fee_vnd,
    calculate_coverage_end_ict,
    calculate_insurance_refund_vnd,
    calculate_monthly_tuition_vnd,
    derive_tuition_per_session_vnd,
    is_within_coverage_ict,
    is_within_launch_window_ict,
    to_ict,
)
from services.notifications import enqueue_notification
from services.privileged_supabase import create_signed_evidence_url
from services.supabase_client import user_rest_get, user_rpc

router = APIRouter(prefix="/api/transactions", tags=["Transactions & Insurance"])
logger = logging.getLogger(__name__)

DEPOSIT_REFUND_PUBLIC_SELECT = (
    "id,engagement_id,deposit_ledger_id,approved_amount_vnd,return_due_at,"
    "payout_account_id,payout_destination_ref,status,transfer_reference,"
    "proof_storage_path,processed_by,completed_at,created_at,updated_at,"
    "operation_id,review_reason"
)
ARBITRATION_DECISION_PUBLIC_SELECT = (
    "id,ticket_id,decided_by,outcome,reason,decided_at,created_at,operation_id"
)


def _build_cancellation_summary(
    ce: dict[str, Any],
    tr: dict[str, Any],
    obligations: list[dict[str, Any]],
    ledger: list[dict[str, Any]],
    decisions: list[dict[str, Any]],
    deposit_refunds: list[dict[str, Any]],
    insurance_claim: dict[str, Any] | None,
) -> dict[str, str] | None:
    """Derive a cause-accurate Vietnamese summary for cancelled engagements."""
    if ce.get("status") != "cancelled":
        return None

    has_decision = len(decisions) > 0
    has_claim = insurance_claim is not None
    has_reviewed_dr = any(
        bool(str(dr.get("review_reason") or "").strip()) or dr.get("status") in ("approved", "completed")
        for dr in deposit_refunds
    )
    if has_decision or has_claim or has_reviewed_dr:
        saved_reason = str(
            (decisions[0].get("reason") if decisions else None)
            or (deposit_refunds[0].get("review_reason") if deposit_refunds else None)
            or ""
        ).strip()
        outcomes = {str(d.get("outcome") or "").strip().lower() for d in decisions}
        claim_status = str((insurance_claim or {}).get("status") or "").strip().lower()
        if "approve_insurance_refund" in outcomes or claim_status in ("approved", "closed"):
            title = "Lớp học đã dừng và được giải quyết theo chính sách bảo hiểm 30 ngày"
        elif "approve_deposit_refund" in outcomes or any(
            dr.get("status") in ("approved", "completed") for dr in deposit_refunds
        ):
            title = "Lượt nhận lớp đã hủy và được duyệt hoàn trả tiền đặt cọc"
        else:
            title = "Lượt nhận lớp đã hủy theo kết quả xử lý yêu cầu hỗ trợ"

        reason_prefix = f"Lý do ghi nhận: {saved_reason} " if saved_reason else ""
        return {
            "cause": "arbitrated_cancelled",
            "title": title,
            "detail": (
                f"{reason_prefix}Bạn có thể kiểm tra chi tiết quyết định và tiến trình chi hoàn (nếu có) tại các mục bên dưới."
            ),
        }

    if tr.get("recruitment_pause_reason") == "postpaid_continuation_expired" or any(
        o.get("kind") == "postpaid_fee" and o.get("status") == "expired" for o in obligations
    ):
        return {
            "cause": "postpaid_continuation_expired",
            "title": "Lượt nhận lớp đã bị hủy do quá hạn xác nhận sau buổi học đầu tiên",
            "detail": (
                "Thời hạn 24 giờ xác nhận tiếp tục và hoàn tất phí môi giới 35% sau buổi đầu tiên đã kết thúc. "
                "Nếu lớp dừng do nguyên nhân từ phía người học, bạn có thể gửi yêu cầu hỗ trợ để quản trị viên thẩm định hoàn cọc."
            ),
        }

    if ce.get("contact_released_at") or any(l.get("status") in ("received", "matched") for l in ledger):
        return {
            "cause": "closed_after_release",
            "title": "Lượt nhận lớp đã kết thúc và đóng giao dịch",
            "detail": (
                "Lượt nhận lớp này đã được đóng sau khi phát sinh thanh toán hoặc mở thông tin liên hệ. "
                "Vui lòng xem lịch sử đối soát và phiếu hỗ trợ bên dưới để biết chi tiết."
            ),
        }

    return {
        "cause": "opening_window_expired",
        "title": "Lượt nhận lớp đã bị hủy do quá thời hạn 24 giờ mở thanh toán",
        "detail": (
            "Thời hạn 24 giờ kể từ lúc được chọn đã kết thúc mà chưa phát sinh phiên thanh toán hợp lệ. "
            "Lớp học đã tạm dừng tuyển và không thể tiếp tục thanh toán trên lượt chọn này."
        ),
    }


async def _fetch_owned_engagement(request: Request, token: str, tutor_id: UUID, engagement_id: UUID) -> dict[str, Any]:
    rows = await user_rest_get(
        request,
        token,
        "class_engagements",
        {"id": f"eq.{engagement_id}", "tutor_id": f"eq.{tutor_id}", "limit": "1"},
    )
    if not rows:
        raise HTTPException(404, "Không tìm thấy giao dịch hoặc bạn không có quyền truy cập.")
    return rows[0]


async def _fetch_live_tuition_quote(
    request: Request,
    token: str,
    req_id: str,
) -> tuple[dict[str, Any], list[int], int]:
    reqs = await user_rest_get(request, token, "tuition_requests", {"id": f"eq.{req_id}", "limit": "1"})
    if not reqs:
        raise HTTPException(404, "Không tìm thấy lớp học nguồn.")
    tr = reqs[0]
    slots = await user_rest_get(
        request,
        token,
        "availability_slots",
        {"request_id": f"eq.{req_id}", "select": "day_of_week,start_time,end_time"},
    )
    fixed_minutes: list[int] | None = None
    if tr.get("schedule_type") == "fixed" and slots:
        fixed_minutes = []
        for s in slots:
            sh, sm = (int(x) for x in str(s["start_time"]).split(":")[:2])
            eh, em = (int(x) for x in str(s["end_time"]).split(":")[:2])
            fixed_minutes.append((eh * 60 + em) - (sh * 60 + sm))

    monthly = calculate_monthly_tuition_vnd(
        int(round(float(tr["budget"]))),
        tr["price_unit"],
        int(tr["sessions_per_week"]),
        tr.get("session_minutes"),
        fixed_slot_minutes=fixed_minutes,
    )
    return tr, fixed_minutes or [], monthly


async def _resolve_pilot_window(request: Request, token: str) -> bool:
    try:
        clk = await user_rpc(request, token, "get_payment_pilot_clock", {})
        if isinstance(clk, dict) and isinstance(clk.get("is_pilot_window"), bool):
            return clk["is_pilot_window"]
    except HTTPException:
        pass
    return is_within_launch_window_ict(datetime.now(timezone.utc))


@router.get("")
async def list_transactions(
    context: VerifiedTutorAccount,
    request: Request,
    type: str = Query(default="all", pattern="^(all|fee|deposit|refund)$"),
    status: str | None = Query(default=None),
    search: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
) -> dict[str, Any]:
    try:
        await sweep_overdue_opening_windows(
            request,
            tutor_id=context.user.id,
            reconcile_callback=reconcile_transfer_event,
        )
    except Exception as exc:  # noqa: BLE001 - non-blocking maintenance sweep
        logger.warning("Non-blocking sweep_overdue_opening_windows failed in list_transactions: %s", exc)

    try:
        engagements = await user_rest_get(
            request,
            context.access_token,
            "class_engagements",
            {
                "tutor_id": f"eq.{context.user.id}",
                "order": "created_at.desc",
            },
        )
        eng_ids = [str(ce["id"]) for ce in engagements]
        req_ids = list({e["tuition_request_id"] for e in engagements})
        obligations: list[dict[str, Any]] = []
        deposit_refunds: list[dict[str, Any]] = []
        payouts: list[dict[str, Any]] = []
        refund_engagement_ids: set[str] = set()
        req_map: dict[str, dict[str, Any]] = {}

        if eng_ids:
            eng_filter = f"in.({','.join(eng_ids)})"
            req_coro = (
                user_rest_get(
                    request,
                    context.access_token,
                    "tuition_requests",
                    {"id": f"in.({','.join(req_ids)})", "select": "id,title,subject,grade,district"},
                )
                if req_ids
                else asyncio.sleep(0, result=[])
            )
            obligations, deposit_refunds, claims, disps, tickets, reqs = await asyncio.gather(
                user_rest_get(
                    request,
                    context.access_token,
                    "payment_obligations",
                    {
                        "engagement_id": eng_filter,
                        "select": "id,engagement_id,kind,amount_due_vnd,open_due_at,status,created_at",
                    },
                ),
                user_rest_get(
                    request,
                    context.access_token,
                    "deposit_refunds",
                    {
                        "engagement_id": eng_filter,
                        "select": "id,engagement_id,approved_amount_vnd,status,return_due_at,completed_at,review_reason",
                    },
                ),
                user_rest_get(
                    request,
                    context.access_token,
                    "insurance_claims",
                    {"engagement_id": eng_filter, "select": "id,engagement_id,ticket_id,status"},
                ),
                user_rest_get(
                    request,
                    context.access_token,
                    "payment_exception_dispositions",
                    {"engagement_id": eng_filter, "select": "id,engagement_id,approved_refund_vnd,status"},
                ),
                user_rest_get(
                    request,
                    context.access_token,
                    "support_tickets",
                    {"engagement_id": eng_filter, "select": "id,engagement_id"},
                ),
                req_coro,
            )
            req_map = {r["id"]: r for r in reqs}
            for dr in deposit_refunds:
                refund_engagement_ids.add(str(dr["engagement_id"]))
            for cl in claims:
                refund_engagement_ids.add(str(cl["engagement_id"]))
            for dp in disps:
                if int(dp.get("approved_refund_vnd") or 0) > 0:
                    refund_engagement_ids.add(str(dp["engagement_id"]))

            tkt_to_eng = {str(t["id"]): str(t["engagement_id"]) for t in tickets}
            if tkt_to_eng:
                decisions = await user_rest_get(
                    request,
                    context.access_token,
                    "arbitration_decisions",
                    {
                        "ticket_id": f"in.({','.join(tkt_to_eng.keys())})",
                        "select": "id,ticket_id",
                    },
                )
                dec_to_eng = {
                    str(d["id"]): tkt_to_eng[str(d["ticket_id"])]
                    for d in decisions
                    if str(d["ticket_id"]) in tkt_to_eng
                }
                if dec_to_eng:
                    payouts = await user_rest_get(
                        request,
                        context.access_token,
                        "payouts",
                        {
                            "decision_id": f"in.({','.join(dec_to_eng.keys())})",
                            "select": "id,decision_id,kind,amount_vnd,status,completed_at",
                        },
                    )
                    for pay in payouts:
                        eng_id_for_pay = dec_to_eng.get(str(pay["decision_id"]))
                        if eng_id_for_pay:
                            refund_engagement_ids.add(eng_id_for_pay)
        elif req_ids:
            reqs = await user_rest_get(
                request,
                context.access_token,
                "tuition_requests",
                {"id": f"in.({','.join(req_ids)})", "select": "id,title,subject,grade,district"},
            )
            req_map = {r["id"]: r for r in reqs}
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("Failed to load transaction list from Supabase: %s", exc)
        raise HTTPException(
            503,
            "Hệ thống tạm thời chưa tải được danh sách giao dịch. Vui lòng thử lại sau.",
        ) from exc

    obs_by_eng: dict[str, list[dict[str, Any]]] = {}
    for ob in obligations:
        obs_by_eng.setdefault(ob["engagement_id"], []).append(ob)
    dr_by_eng = {dr["engagement_id"]: dr for dr in deposit_refunds}

    items = []
    total_paid_vnd = 0
    pending_count = 0
    held_deposit_vnd = 0
    pending_refund_vnd = 0

    for ce in engagements:
        ce_obs = obs_by_eng.get(ce["id"], [])
        dr = dr_by_eng.get(ce["id"])
        tr = req_map.get(ce["tuition_request_id"], {})
        for ob in ce_obs:
            if ob["status"] == "paid":
                if ob["kind"] in ("prepaid_fee", "postpaid_fee"):
                    total_paid_vnd += int(ob["amount_due_vnd"])
                elif ob["kind"] == "postpaid_deposit" and (not dr or dr["status"] not in ("completed", "rejected")):
                    held_deposit_vnd += int(ob["amount_due_vnd"])
            elif ob["status"] in ("pending", "open"):
                pending_count += 1
        if dr and dr["status"] in ("pending_review", "approved", "processing"):
            pending_refund_vnd += int(dr["approved_amount_vnd"])

        item = {
            "engagement_id": ce["id"],
            "tuition_request_id": ce["tuition_request_id"],
            "class_title": tr.get("title", "Lớp học TutorBridge"),
            "subject": tr.get("subject", ""),
            "district": tr.get("district", ""),
            "payment_plan": ce["payment_plan"],
            "commission_rate": float(ce["commission_rate"]),
            "monthly_tuition_vnd": ce["monthly_tuition_vnd"],
            "fee_due_vnd": ce["fee_due_vnd"],
            "status": ce["status"],
            "selected_at": ce["selected_at"],
            "contact_released_at": ce.get("contact_released_at"),
            "obligations": ce_obs,
            "deposit_refund": dr,
        }
        if type == "deposit" and ce["payment_plan"] != "postpaid" and not dr:
            continue
        if type == "refund" and str(ce["id"]) not in refund_engagement_ids:
            continue
        if type == "fee" and not any(o["kind"] in ("prepaid_fee", "postpaid_fee") for o in ce_obs) and ce["status"] != "selected":
            continue
        if status and ce["status"] != status and not any(o["status"] == status for o in ce_obs):
            continue
        if search:
            q = search.strip().lower()
            hay = f"{item['class_title']} {item['subject']} {item['engagement_id']}".lower()
            if q not in hay:
                continue
        items.append(item)

    for pay in payouts:
        if pay["status"] in ("approved", "processing"):
            pending_refund_vnd += int(pay["amount_vnd"])

    total = len(items)
    start = (page - 1) * page_size
    paged = items[start : start + page_size]

    return {
        "summary": {
            "total_paid_vnd": total_paid_vnd,
            "pending_count": pending_count,
            "held_deposit_vnd": held_deposit_vnd,
            "pending_refund_vnd": pending_refund_vnd,
        },
        "items": paged,
        "page": page,
        "page_size": page_size,
        "total": total,
    }


@router.post("/from-application/{application_id}")
async def init_from_application(
    application_id: UUID,
    context: VerifiedTutorAccount,
    request: Request,
) -> dict[str, Any]:
    engagement_id = await user_rpc(
        request,
        context.access_token,
        "ensure_engagement_for_application",
        {"p_application_id": str(application_id)},
    )
    return {"engagement_id": engagement_id}


@router.get("/{engagement_id}")
async def get_transaction_detail(
    engagement_id: UUID,
    context: VerifiedTutorAccount,
    request: Request,
) -> dict[str, Any]:
    await sweep_overdue_opening_windows(
        request,
        engagement_id=engagement_id,
        tutor_id=context.user.id,
        reconcile_callback=reconcile_transfer_event,
    )
    ce = await _fetch_owned_engagement(request, context.access_token, context.user.id, engagement_id)
    tr, slot_durations, _ = await _fetch_live_tuition_quote(request, context.access_token, ce["tuition_request_id"])

    obligations = await user_rest_get(
        request,
        context.access_token,
        "payment_obligations",
        {"engagement_id": f"eq.{engagement_id}", "order": "created_at.asc"},
    )
    ob_ids = [o["id"] for o in obligations]
    sessions: list[dict[str, Any]] = []
    ledger: list[dict[str, Any]] = []
    if ob_ids:
        ob_filter = f"in.({','.join(ob_ids)})"
        sessions = await user_rest_get(
            request,
            context.access_token,
            "payment_sessions",
            {"obligation_id": ob_filter, "order": "qr_created_at.desc"},
        )
        ledger = await user_rest_get(
            request,
            context.access_token,
            "payment_ledger",
            {"obligation_id": ob_filter, "order": "created_at.desc"},
        )

    deposit_refunds = await user_rest_get(
        request,
        context.access_token,
        "deposit_refunds",
        {
            "engagement_id": f"eq.{engagement_id}",
            "select": DEPOSIT_REFUND_PUBLIC_SELECT,
            "order": "created_at.desc",
        },
    )
    for dr in deposit_refunds:
        if dr.get("proof_storage_path"):
            dr["proof_signed_url"] = await create_signed_evidence_url(request, dr["proof_storage_path"], 120)

    tickets = await user_rest_get(
        request,
        context.access_token,
        "support_tickets",
        {"engagement_id": f"eq.{engagement_id}", "order": "created_at.desc"},
    )
    claims = await user_rest_get(
        request,
        context.access_token,
        "insurance_claims",
        {"engagement_id": f"eq.{engagement_id}", "limit": "1"},
    )
    schedule_reports = await user_rest_get(
        request,
        context.access_token,
        "schedule_reports",
        {"engagement_id": f"eq.{engagement_id}", "status": "eq.submitted", "order": "reported_at.desc", "limit": "1"},
    )

    ticket_ids = [str(t["id"]) for t in tickets]
    decisions = (
        await user_rest_get(
            request,
            context.access_token,
            "arbitration_decisions",
            {
                "ticket_id": f"in.({','.join(ticket_ids)})",
                "select": ARBITRATION_DECISION_PUBLIC_SELECT,
                "order": "decided_at.desc",
            },
        )
        if ticket_ids
        else []
    )
    decision_ids = [str(d["id"]) for d in decisions]
    scoped_payouts: list[dict[str, Any]] = []
    if decision_ids:
        payouts = await user_rest_get(
            request,
            context.access_token,
            "payouts",
            {"decision_id": f"in.({','.join(decision_ids)})", "order": "created_at.desc"},
        )
        for p in payouts:
            if p.get("proof_storage_path"):
                p["proof_signed_url"] = await create_signed_evidence_url(request, p["proof_storage_path"], 120)
            scoped_payouts.append(p)

    exception_dispositions = await user_rest_get(
        request,
        context.access_token,
        "payment_exception_dispositions",
        {"engagement_id": f"eq.{engagement_id}", "order": "created_at.desc"},
    )
    for ed in exception_dispositions:
        if ed.get("proof_storage_path"):
            ed["proof_signed_url"] = await create_signed_evidence_url(request, ed["proof_storage_path"], 120)

    released_contact = None
    if ce.get("contact_released_at") and ce["status"] != "cancelled":
        contact_rows = await user_rpc(
            request,
            context.access_token,
            "get_released_engagement_contact",
            {"p_engagement_id": str(engagement_id)},
        )
        if isinstance(contact_rows, list) and contact_rows:
            rc = dict(contact_rows[0])
            raw_addr = str(rc.get("full_address") or "")
            if raw_addr and str(tr.get("learning_mode") or "in_person") != "online":
                from services.tuition_validation import compose_detailed_address

                rc["full_address"] = (
                    compose_detailed_address(
                        raw_addr,
                        public_street=str(tr.get("public_street") or ""),
                        district=str(tr.get("district") or ""),
                        public_area=str(tr.get("public_area") or ""),
                        learning_mode=str(tr.get("learning_mode") or "in_person"),
                    )
                    or raw_addr
                )
            released_contact = rc

    cancellation_summary = _build_cancellation_summary(
        ce,
        tr,
        obligations,
        ledger,
        decisions,
        deposit_refunds,
        claims[0] if claims else None,
    )

    return {
        "engagement": ce,
        "tuition_request": {
            "id": tr["id"],
            "title": tr["title"],
            "subject": tr["subject"],
            "grade": tr["grade"],
            "status": tr.get("status"),
            "recruitment_pause_reason": tr.get("recruitment_pause_reason") or "",
            "closure_reason": tr.get("closure_reason"),
            "schedule_type": tr["schedule_type"],
            "sessions_per_week": tr["sessions_per_week"],
            "session_minutes": tr.get("session_minutes"),
            "slot_durations_minutes": slot_durations,
            "district": tr.get("district", ""),
        },
        "obligations": obligations,
        "sessions": sessions,
        "ledger": ledger,
        "deposit_refunds": deposit_refunds,
        "payouts": scoped_payouts,
        "payment_exception_dispositions": exception_dispositions,
        "insurance_claim": claims[0] if claims else None,
        "decisions": decisions,
        "cancellation_summary": cancellation_summary,
        "schedule_report": schedule_reports[0] if schedule_reports else None,
        "tickets": tickets,
        "released_contact": released_contact,
    }


@router.get("/{engagement_id}/plans")
async def get_fee_plans(
    engagement_id: UUID,
    context: VerifiedTutorAccount,
    request: Request,
) -> dict[str, Any]:
    await sweep_overdue_opening_windows(
        request,
        engagement_id=engagement_id,
        tutor_id=context.user.id,
        reconcile_callback=reconcile_transfer_event,
    )
    ce = await _fetch_owned_engagement(request, context.access_token, context.user.id, engagement_id)
    tr, slot_durations, live_monthly_vnd = await _fetch_live_tuition_quote(
        request, context.access_token, ce["tuition_request_id"]
    )
    payout_accounts = await user_rest_get(
        request,
        context.access_token,
        "tutor_payout_accounts",
        {
            "account_id": f"eq.{context.user.id}",
            "is_active": "eq.true",
            "order": "is_default.desc,created_at.desc",
        },
    )
    verified_account = next((a for a in payout_accounts if a.get("verification_status") == "verified"), None)
    is_pilot = await _resolve_pilot_window(request, context.access_token)
    prepaid_rate = PILOT_PREPAID_RATE if is_pilot else STANDARD_RATE
    prepaid_fee = calculate_brokerage_fee_vnd(live_monthly_vnd, prepaid_rate)
    postpaid_fee = calculate_brokerage_fee_vnd(live_monthly_vnd, STANDARD_RATE)

    quote_changed = (
        int(ce["monthly_tuition_vnd"]) != live_monthly_vnd
        or int(round(float(tr["budget"]))) != int(ce["tuition_amount_vnd"])
        or tr["price_unit"] != ce["tuition_unit"]
        or int(tr["sessions_per_week"]) != int(ce["sessions_per_week"])
    )

    selected_at = datetime.fromisoformat(ce["selected_at"].replace("Z", "+00:00"))
    open_due_at = selected_at.timestamp() + 24 * 3600
    open_due_iso = datetime.fromtimestamp(open_due_at, tz=timezone.utc).isoformat()
    had_post_selection_progress = bool(ce.get("contact_released_at")) or tr.get("recruitment_pause_reason") in (
        "class_cancelled",
        "postpaid_continuation_expired",
    )
    is_window_expired = datetime.now(timezone.utc).timestamp() > open_due_at and ce["status"] in (
        "selected",
        "awaiting_payment",
    )
    is_open_window_expired = is_window_expired or (ce["status"] == "cancelled" and not had_post_selection_progress)
    can_select_plan = ce["status"] in ("selected", "awaiting_payment") and not is_window_expired
    if is_open_window_expired:
        plan_disabled_reason = "Đã quá thời hạn 24 giờ mở thanh toán kể từ khi được chọn; lượt nhận lớp này đã bị hủy."
    elif ce["status"] == "cancelled":
        plan_disabled_reason = "Lượt nhận lớp này đã kết thúc hoặc bị hủy nên không thể chọn lại phương án phí."
    elif not can_select_plan:
        plan_disabled_reason = "Phương án phí của lượt nhận lớp này đã được xác nhận."
    else:
        plan_disabled_reason = None

    offers: list[dict[str, Any]] = [
        {
            "payment_plan": "prepaid",
            "label": f"Trả trước {int(prepaid_rate * 100)}%",
            "commission_rate": float(prepaid_rate),
            "fee_due_vnd": prepaid_fee,
            "deposit_vnd": 0,
            "selectable": can_select_plan,
            "disabled_reason": plan_disabled_reason,
        }
    ]
    if is_pilot:
        offers.append(
            {
                "payment_plan": "postpaid",
                "label": "Trả sau 35% · Cọc 100.000 ₫",
                "commission_rate": float(STANDARD_RATE),
                "fee_due_vnd": postpaid_fee,
                "deposit_vnd": POSTPAID_DEPOSIT_VND,
                "selectable": verified_account is not None and can_select_plan,
                "disabled_reason": (
                    plan_disabled_reason
                    if plan_disabled_reason is not None
                    else None
                    if verified_account is not None
                    else "Cần có tài khoản ngân hàng nhận hoàn đã xác minh trước khi chọn phương án Trả sau."
                ),
            }
        )

    return {
        "engagement": ce,
        "quote": {
            "tuition_amount_vnd": int(round(float(tr["budget"]))),
            "tuition_unit": tr["price_unit"],
            "sessions_per_week": int(tr["sessions_per_week"]),
            "session_duration_minutes": tr.get("session_minutes") or ce["session_duration_minutes"],
            "slot_durations_minutes": slot_durations,
            "monthly_tuition_vnd": live_monthly_vnd,
            "quote_changed": quote_changed,
        },
        "is_pilot_window": is_pilot,
        "pilot_ends_at": PILOT_END_ICT.isoformat(),
        "initial_payment_open_due_at": open_due_iso,
        "is_open_window_expired": is_open_window_expired,
        "has_verified_payout_account": verified_account is not None,
        "verified_payout_account": (
            {
                "id": verified_account["id"],
                "bank_name": verified_account["bank_name"],
                "account_number_last4": verified_account["account_number_last4"],
                "account_holder_name": verified_account["account_holder_name"],
                "verification_status": verified_account["verification_status"],
            }
            if verified_account
            else None
        ),
        "offers": offers,
    }


@router.post("/{engagement_id}/plans")
async def commit_fee_plan(
    engagement_id: UUID,
    payload: PlanCommitRequest,
    context: VerifiedTutorAccount,
    request: Request,
) -> dict[str, Any]:
    swept = await sweep_overdue_opening_windows(
        request,
        engagement_id=engagement_id,
        tutor_id=context.user.id,
        reconcile_callback=reconcile_transfer_event,
    )
    if swept > 0:
        raise HTTPException(
            409,
            "Đã quá thời hạn 24 giờ mở thanh toán kể từ khi được chọn; lượt nhận lớp này đã bị hủy.",
        )
    try:
        return await user_rpc(
            request,
            context.access_token,
            "commit_engagement_plan",
            {
                "p_engagement_id": str(engagement_id),
                "p_operation_id": str(payload.operation_id),
                "p_payment_plan": payload.payment_plan,
                "p_expected_monthly_vnd": payload.expected_monthly_vnd,
                "p_expected_fee_vnd": payload.expected_fee_vnd,
            },
        )
    except HTTPException as exc:
        detail_text = str(exc.detail or "").lower()
        if exc.status_code == 409 and ("24 giờ" in detail_text or "đã bị hủy" in detail_text):
            await sweep_overdue_opening_windows(
                request,
                engagement_id=engagement_id,
                tutor_id=context.user.id,
                reconcile_callback=reconcile_transfer_event,
            )
        raise


@router.post("/{engagement_id}/continue")
async def continue_postpaid(
    engagement_id: UUID,
    payload: ContinuePostpaidRequest,
    context: VerifiedTutorAccount,
    request: Request,
) -> dict[str, Any]:
    return await user_rpc(
        request,
        context.access_token,
        "confirm_postpaid_continuation",
        {
            "p_engagement_id": str(engagement_id),
            "p_operation_id": str(payload.operation_id),
        },
    )


async def _load_insurance_context(request: Request, token: str, tutor_id: UUID, engagement_id: UUID) -> dict[str, Any]:
    ce = await _fetch_owned_engagement(request, token, tutor_id, engagement_id)
    obligations = await user_rest_get(
        request,
        token,
        "payment_obligations",
        {"engagement_id": f"eq.{engagement_id}"},
    )
    fee_ob_ids = [o["id"] for o in obligations if o["kind"] in ("prepaid_fee", "postpaid_fee")]
    matched_fee_ledger = []
    if fee_ob_ids:
        matched_fee_ledger = await user_rest_get(
            request,
            token,
            "payment_ledger",
            {
                "obligation_id": f"in.({','.join(fee_ob_ids)})",
                "status": "eq.matched",
                "limit": "1",
            },
        )
    existing_claims = await user_rest_get(
        request,
        token,
        "insurance_claims",
        {"engagement_id": f"eq.{engagement_id}", "limit": "1"},
    )
    reports = await user_rest_get(
        request,
        token,
        "schedule_reports",
        {"engagement_id": f"eq.{engagement_id}", "status": "eq.submitted", "order": "reported_at.desc", "limit": "1"},
    )
    payout_accounts = await user_rest_get(
        request,
        token,
        "tutor_payout_accounts",
        {
            "account_id": f"eq.{tutor_id}",
            "is_active": "eq.true",
            "verification_status": "eq.verified",
            "order": "is_default.desc",
            "limit": "1",
        },
    )
    return {
        "engagement": ce,
        "matched_fee": matched_fee_ledger[0] if matched_fee_ledger else None,
        "existing_claim": existing_claims[0] if existing_claims else None,
        "schedule_report": reports[0] if reports else None,
        "verified_payout_account": payout_accounts[0] if payout_accounts else None,
    }


def _max_sessions_in_coverage(ce: dict[str, Any]) -> int:
    """Return 4-week session cap for a class engagement (0 if unavailable)."""
    try:
        per_week = int(ce.get("sessions_per_week") or 0)
    except (TypeError, ValueError):
        return 0
    return per_week * 4 if per_week > 0 else 0


def _validate_sessions_taught_cap(ce: dict[str, Any], sessions_taught: int) -> None:
    """Reject in-coverage insurance claims whose sessions_taught exceeds the 4-week cap."""
    max_sessions = _max_sessions_in_coverage(ce)
    if max_sessions > 0 and sessions_taught > max_sessions:
        raise HTTPException(
            422,
            f"Số buổi đã dạy ({sessions_taught}) không được vượt quá tối đa {max_sessions} buổi trong chu kỳ bảo hiểm 4 tuần của lớp.",
        )


@router.get("/{engagement_id}/insurance")
async def get_insurance_context(
    engagement_id: UUID,
    context: VerifiedTutorAccount,
    request: Request,
) -> dict[str, Any]:
    data = await _load_insurance_context(request, context.access_token, context.user.id, engagement_id)
    ce = data["engagement"]
    matched_fee = data["matched_fee"]
    existing_claim = data["existing_claim"]
    report = data["schedule_report"]

    trial_reference_date: str | None = None
    if report and report.get("first_trial_start_at"):
        trial_reference_date = to_ict(datetime.fromisoformat(str(report["first_trial_start_at"]).replace("Z", "+00:00"))).date().isoformat()

    per_session = derive_tuition_per_session_vnd(int(ce["monthly_tuition_vnd"]), int(ce["sessions_per_week"]))
    return {
        "eligible": matched_fee is not None and existing_claim is None,
        "ineligible_reason": (
            "Lớp học chưa có khoản phí môi giới đã đối soát thành công (tiền cọc 100.000 ₫ không phải phí môi giới)."
            if matched_fee is None
            else None
        ),
        "existing_claim": existing_claim,
        "engagement": ce,
        "fee_paid_vnd": int(matched_fee["amount_received_vnd"]) if matched_fee else 0,
        "commission_rate": float(ce["commission_rate"]),
        "tuition_per_session_vnd": per_session,
        "max_sessions_in_coverage": _max_sessions_in_coverage(ce),
        "trial_reference_date": trial_reference_date,
        "verified_payout_account": data["verified_payout_account"],
    }


@router.post("/{engagement_id}/insurance/estimate")
async def estimate_insurance_refund(
    engagement_id: UUID,
    payload: InsuranceEstimateQuery,
    context: VerifiedTutorAccount,
    request: Request,
) -> Any:
    data = await _load_insurance_context(request, context.access_token, context.user.id, engagement_id)
    if data["existing_claim"] is not None:
        existing_tid = str(data["existing_claim"]["ticket_id"])
        return JSONResponse(
            status_code=409,
            content={"detail": "Lớp học này đã có yêu cầu bảo hiểm.", "existing_id": existing_tid},
            headers={"X-Existing-Ticket-Id": existing_tid},
        )
    matched_fee = data["matched_fee"]
    if matched_fee is None:
        raise HTTPException(422, "Chưa có khoản phí môi giới đã đối soát thành công để tính bảo hiểm.")

    ce = data["engagement"]
    fee_paid = int(matched_fee["amount_received_vnd"])
    per_session = derive_tuition_per_session_vnd(int(ce["monthly_tuition_vnd"]), int(ce["sessions_per_week"]))

    if payload.claim_kind == "pre_start":
        return {
            "claim_kind": "pre_start",
            "eligible": True,
            "official_start_date": None,
            "coverage_end_at": None,
            "fee_paid_vnd": fee_paid,
            "tuition_per_session_vnd": per_session,
            "sessions_taught": 0,
            "estimated_refund_vnd": fee_paid,
            "label": "Ước tính hoàn phí · Chưa được duyệt",
        }

    start_date: date | None = payload.declared_start_date
    if start_date is None and ce["official_start_date"]:
        start_date = date.fromisoformat(ce["official_start_date"])
    if start_date is None:
        raise HTTPException(422, "Vui lòng nhập ngày thực tế đã dạy buổi học đầu tiên.")
    if payload.stop_date is None:
        raise HTTPException(422, "Vui lòng nhập ngày dừng lớp thực tế.")

    now = datetime.now(timezone.utc)
    if not is_within_coverage_ict(start_date, payload.stop_date, now):
        raise HTTPException(422, "Ngày dừng lớp hoặc thời điểm gửi đã vượt quá thời hạn bảo hiểm 30 ngày (UTC+7).")

    _validate_sessions_taught_cap(ce, payload.sessions_taught)

    estimated = calculate_insurance_refund_vnd(
        fee_paid,
        Decimal(str(ce["commission_rate"])),
        per_session,
        payload.sessions_taught,
    )
    return {
        "claim_kind": "in_coverage",
        "eligible": True,
        "official_start_date": start_date.isoformat(),
        "coverage_end_at": calculate_coverage_end_ict(start_date).isoformat(),
        "fee_paid_vnd": fee_paid,
        "tuition_per_session_vnd": per_session,
        "sessions_taught": payload.sessions_taught,
        "estimated_refund_vnd": estimated,
        "label": "Ước tính hoàn phí · Chưa được duyệt",
    }


@router.post("/{engagement_id}/insurance/claim", status_code=201)
async def submit_insurance_claim(
    engagement_id: UUID,
    payload: InsuranceClaimSubmit,
    context: VerifiedTutorAccount,
    request: Request,
) -> Any:
    if payload.claim_kind == "in_coverage" and payload.sessions_taught > 0:
        eng_rows = await user_rest_get(
            request,
            context.access_token,
            "class_engagements",
            {"id": f"eq.{engagement_id}", "tutor_id": f"eq.{context.user.id}", "select": "id,sessions_per_week", "limit": "1"},
        )
        if eng_rows:
            _validate_sessions_taught_cap(eng_rows[0], payload.sessions_taught)

    try:
        result = await user_rpc(
            request,
            context.access_token,
            "submit_insurance_claim",
            {
                "p_engagement_id": str(engagement_id),
                "p_operation_id": str(payload.operation_id),
                "p_claim_kind": payload.claim_kind,
                "p_reason": payload.reason,
                "p_declared_start_date": payload.declared_start_date.isoformat() if payload.declared_start_date else None,
                "p_stop_date": payload.stop_date.isoformat() if payload.stop_date else None,
                "p_sessions_taught": payload.sessions_taught,
                "p_evidence_paths": payload.evidence_paths,
            },
        )
    except HTTPException as exc:
        if exc.status_code == 409:
            existing_claims = await user_rest_get(
                request,
                context.access_token,
                "insurance_claims",
                {"engagement_id": f"eq.{engagement_id}", "limit": "1"},
            )
            if existing_claims and existing_claims[0].get("ticket_id"):
                existing_tid = str(existing_claims[0]["ticket_id"])
                return JSONResponse(
                    status_code=409,
                    content={"detail": str(exc.detail), "existing_id": existing_tid},
                    headers={"X-Existing-Ticket-Id": existing_tid},
                )
        raise

    if not result.get("deduplicated"):
        await enqueue_notification(
            request,
            source_event_type="ticket_submitted",
            source_event_id=result["ticket_id"],
            recipient_id=context.user.id,
            recipient_email=context.user.email,
            template_key="ticket_submitted",
        )
    return result
