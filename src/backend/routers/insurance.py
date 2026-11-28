"""Managing and insurance endpoints backed by the shared Supabase schema."""
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import UUID
from fastapi import APIRouter, HTTPException, Request, Response
from dependencies.auth import Authenticated
from insurance import VIETNAM, estimate_refund
from schemas.insurance import ClaimCreateRequest, EstimateRequest, EstimateResponse
from .insurance_db import rows, post

router = APIRouter(tags=["Insurance"])

def tutor_mode(auth: Authenticated):
    if not auth.user.is_tutor or auth.user.active_role != "tutor":
        raise HTTPException(403, "Chức năng này yêu cầu chế độ Gia sư đã xác minh.")

@router.post("/api/insurance/estimate", response_model=EstimateResponse)
async def insurance_estimate(payload: EstimateRequest, auth: Authenticated, response: Response):
    tutor_mode(auth)
    response.headers["Cache-Control"] = "private, no-store"
    try:
        result = estimate_refund(**payload.model_dump())
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    return EstimateResponse(coverage_end_exclusive_at=result.coverage_end_at,
                            eligible_for_review=result.eligible_for_review, reason=result.reason,
                            estimated_refund_vnd=result.estimated_refund_vnd)

@router.post("/api/insurance/claims", status_code=201)
async def submit_insurance_claim(payload: ClaimCreateRequest, request: Request, auth: Authenticated):
    tutor_mode(auth)
    engagements = await rows(request, auth, "class_engagements", {"id": f"eq.{payload.engagement_id}", "select": "*", "limit": "1"})
    if not engagements or engagements[0]["tutor_id"] != str(auth.user.id):
        raise HTTPException(404, "Không tìm thấy lớp học của bạn.")
    engagement = engagements[0]
    if not engagement.get("official_start_date") and payload.sessions_taught != 0:
        raise HTTPException(422, "Lớp chưa có ngày bắt đầu chính thức.")
    existing = await rows(request, auth, "insurance_claims", {"engagement_id": f"eq.{payload.engagement_id}",
        "status": "in.(submitted,under_review,approved)", "select": "id", "limit": "1"})
    if existing:
        raise HTTPException(409, "Lớp đã có yêu cầu bảo hiểm đang xử lý.")
    obligations = await rows(request, auth, "payment_obligations", {"engagement_id": f"eq.{payload.engagement_id}",
        "kind": "in.(prepaid_fee,postpaid_fee)", "select": "id"})
    if not obligations:
        raise HTTPException(422, "Chưa có phí nhận lớp được xác nhận.")
    ledger = await rows(request, auth, "payment_ledger", {"obligation_id": "in.(" + ",".join(o["id"] for o in obligations) + ")",
        "status": "eq.matched", "select": "amount_received_vnd"})
    fee_paid = min(sum(int(item["amount_received_vnd"]) for item in ledger), int(engagement["fee_due_vnd"]))
    unit_price = int(engagement["tuition_amount_vnd"])
    if engagement["tuition_unit"] == "hour":
        unit_price = int((Decimal(unit_price) * int(engagement["session_duration_minutes"]) /
                          Decimal(60)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    try:
        start_date = (date.fromisoformat(engagement["official_start_date"]) if engagement.get("official_start_date")
                      else datetime.fromisoformat(engagement["selected_at"].replace("Z", "+00:00")).astimezone(VIETNAM).date())
        estimate = estimate_refund(official_start_date=start_date,
            stopped_at=payload.stopped_at, submitted_at=datetime.now(timezone.utc), fee_paid_vnd=fee_paid,
            commission_rate=Decimal(str(engagement["commission_rate"])), sessions_taught=payload.sessions_taught,
            tuition_per_session_vnd=unit_price)
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    if not estimate.eligible_for_review:
        raise HTTPException(422, "Yêu cầu chưa đủ điều kiện bảo hiểm: " + str(estimate.reason))
    return await post(request, auth, "rpc/submit_insurance_claim", {"p_engagement_id": str(payload.engagement_id),
        "p_reason": payload.reason, "p_sessions_taught": payload.sessions_taught, "p_stopped_at": payload.stopped_at.isoformat()})

@router.get("/api/insurance/claims/{engagement_id}")
async def get_claim_by_engagement(engagement_id: UUID, request: Request, auth: Authenticated, response: Response):
    response.headers["Cache-Control"] = "private, no-store"
    engagement = await rows(request, auth, "class_engagements", {"id": f"eq.{engagement_id}", "select": "learner_id,tutor_id", "limit": "1"})
    if not engagement or (not auth.user.is_admin and str(auth.user.id) not in
        (engagement[0]["learner_id"], engagement[0]["tutor_id"])):
        raise HTTPException(404, "Không tìm thấy yêu cầu bảo hiểm.")
    if not auth.user.is_admin and engagement[0]["tutor_id"] == str(auth.user.id):
        tutor_mode(auth)
    claims = await rows(request, auth, "insurance_claims", {"engagement_id": f"eq.{engagement_id}",
        "order": "created_at.desc", "limit": "1"})
    if not claims:
        raise HTTPException(404, "Không tìm thấy yêu cầu bảo hiểm.")
    return claims[0]

@router.get("/api/engagements/{engagement_id}/released-contact")
async def get_released_contact(engagement_id: UUID, request: Request, auth: Authenticated, response: Response):
    response.headers["Cache-Control"] = "private, no-store"
    engagement = await rows(request, auth, "class_engagements", {"id": f"eq.{engagement_id}", "select": "learner_id,tutor_id", "limit": "1"})
    if not engagement:
        raise HTTPException(404, "Không tìm thấy lớp học.")
    if not auth.user.is_admin and engagement[0]["tutor_id"] == str(auth.user.id):
        tutor_mode(auth)
    result = await post(request, auth, "rpc/get_released_engagement_contact", {"p_engagement_id": str(engagement_id)})
    if not result:
        raise HTTPException(404, "Liên hệ chưa được mở hoặc lớp không thuộc tài khoản của bạn.")
    return result[0]
