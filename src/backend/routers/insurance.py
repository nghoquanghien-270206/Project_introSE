"""Authenticated insurance endpoints connected to Supabase 30-day insurance tables (UC-18, UC-19, UC-21)."""

from uuid import UUID

import httpx
from fastapi import APIRouter, HTTPException, Request, Response

from dependencies.auth import Authenticated, CurrentAccount
from insurance import coverage_end, estimate_refund
from schemas.insurance import (
    ClaimCreateRequest,
    ClaimResponse,
    EstimateRequest,
    EstimateResponse,
    ReleasedContactResponse,
)

router = APIRouter(prefix="/api/insurance", tags=["Insurance"])


@router.post("/estimate", response_model=EstimateResponse)
async def insurance_estimate(
    payload: EstimateRequest, user: CurrentAccount, response: Response
) -> EstimateResponse:
    response.headers["Cache-Control"] = "private, no-store"
    if not user.is_tutor:
        raise HTTPException(403, "Verified tutor account required")
    try:
        result = estimate_refund(**payload.model_dump())
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    return EstimateResponse(
        coverage_end_exclusive_at=result.coverage_end_at,
        eligible_for_review=result.eligible_for_review,
        reason=result.reason,
        estimated_refund_vnd=result.estimated_refund_vnd,
    )


@router.post("/claims", response_model=ClaimResponse)
async def submit_insurance_claim(
    payload: ClaimCreateRequest,
    request: Request,
    auth: Authenticated,
    response: Response,
) -> ClaimResponse:
    """Create support ticket and prepare insurance claim review using verified engagement snapshot."""
    response.headers["Cache-Control"] = "private, no-store"
    if not auth.user.is_tutor:
        raise HTTPException(403, "Chỉ gia sư nhận lớp mới có quyền gửi yêu cầu hỗ trợ bảo hiểm.")

    client: httpx.AsyncClient = request.app.state.supabase
    headers = {"Authorization": f"Bearer {auth.access_token}"}

    # 1. Verify engagement ownership & fee snapshot in public.class_engagements
    eng_res = await client.get(
        "/rest/v1/class_engagements",
        headers=headers,
        params={"id": f"eq.{payload.engagement_id}", "select": "*", "limit": "1"},
    )
    if not eng_res.is_success:
        raise HTTPException(503, "Không thể kiểm tra thông tin lớp học lúc này.")
    eng_rows = eng_res.json()
    if not isinstance(eng_rows, list) or not eng_rows:
        raise HTTPException(404, "Không tìm thấy thỏa thuận lớp học hợp lệ.")

    engagement = eng_rows[0]
    official_start = engagement.get("official_start_date") or payload.stopped_at.date().isoformat()

    # 2. Open support ticket in public.support_tickets
    ticket_res = await client.post(
        "/rest/v1/support_tickets",
        headers={**headers, "Prefer": "return=representation"},
        json={
            "engagement_id": str(payload.engagement_id),
            "opened_by": str(auth.user.id),
            "category": "insurance",
            "description": payload.reason,
        },
    )
    if not ticket_res.is_success:
        raise HTTPException(400, f"Không thể tạo phiếu hỗ trợ bảo hiểm: {ticket_res.text}")
    ticket = ticket_res.json()[0]

    # 3. Query existing claim if provisioned by DB workflow
    claim_res = await client.get(
        "/rest/v1/insurance_claims",
        headers=headers,
        params={"ticket_id": f"eq.{ticket['id']}", "limit": "1"},
    )
    if claim_res.is_success and claim_res.json():
        row = claim_res.json()[0]
        return ClaimResponse(**row)

    from datetime import date, datetime, timezone
    from decimal import Decimal

    start_date_obj = date.fromisoformat(str(official_start))
    fee_due = int(engagement.get("fee_due_vnd") or 0)
    commission = Decimal(str(engagement.get("commission_rate") or "0.35"))
    tuition_session = int(engagement.get("tuition_amount_vnd") or 0)
    estimate = estimate_refund(
        official_start_date=start_date_obj,
        stopped_at=payload.stopped_at,
        submitted_at=datetime.now(timezone.utc),
        fee_paid_vnd=fee_due,
        commission_rate=commission,
        sessions_taught=payload.sessions_taught,
        tuition_per_session_vnd=tuition_session,
    )

    return ClaimResponse(
        id=UUID(ticket["id"]),
        engagement_id=payload.engagement_id,
        ticket_id=UUID(ticket["id"]),
        claimant_id=auth.user.id,
        reason=payload.reason,
        official_start_date=start_date_obj,
        coverage_end_at=coverage_end(start_date_obj),
        sessions_taught=payload.sessions_taught,
        fee_paid_vnd=fee_due,
        calculated_refund_vnd=estimate.estimated_refund_vnd or 0,
        status="submitted",
        created_at=ticket["created_at"],
    )


@router.get("/claims/{engagement_id}", response_model=ClaimResponse)
async def get_claim_by_engagement(
    engagement_id: UUID, request: Request, auth: Authenticated
) -> ClaimResponse:
    """Get active insurance claim from public.insurance_claims."""
    if not auth.user.is_tutor and not auth.user.is_admin:
        raise HTTPException(403, "Không có quyền truy cập yêu cầu bảo hiểm.")

    client: httpx.AsyncClient = request.app.state.supabase
    res = await client.get(
        "/rest/v1/insurance_claims",
        headers={"Authorization": f"Bearer {auth.access_token}"},
        params={"engagement_id": f"eq.{engagement_id}", "order": "created_at.desc", "limit": "1"},
    )
    if not res.is_success:
        raise HTTPException(503, "Không thể truy xuất dữ liệu bảo hiểm.")
    rows = res.json()
    if not isinstance(rows, list) or not rows:
        raise HTTPException(404, "Không tìm thấy yêu cầu bảo hiểm cho lớp này.")

    return ClaimResponse(**rows[0])


@router.get("/engagements/{engagement_id}/released-contact", response_model=ReleasedContactResponse)
async def get_released_contact(
    engagement_id: UUID, request: Request, auth: Authenticated
) -> ReleasedContactResponse:
    """Call public.get_released_engagement_contact RPC to retrieve learner contact only after fee release."""
    if not auth.user.is_tutor and not auth.user.is_admin:
        raise HTTPException(403, "Chỉ gia sư của lớp mới được xem liên hệ học viên.")

    client: httpx.AsyncClient = request.app.state.supabase
    res = await client.post(
        "/rest/v1/rpc/get_released_engagement_contact",
        headers={"Authorization": f"Bearer {auth.access_token}"},
        json={"p_engagement_id": str(engagement_id)},
    )
    if not res.is_success:
        raise HTTPException(403, "Thông tin liên hệ chưa được mở khóa hoặc không đủ quyền truy cập.")

    rows = res.json()
    if not isinstance(rows, list) or not rows:
        raise HTTPException(404, "Liên hệ chưa được giải phóng cho lớp này.")

    row = rows[0]
    return ReleasedContactResponse(
        engagement_id=UUID(row["engagement_id"]),
        learner_name=row["learner_display_name"],
        contact_phone=row["learner_contact_phone"],
        teaching_address=row.get("full_address"),
        released_at=row["contact_released_at"],
    )
