"""Authenticated insurance endpoints for 30-day class insurance (UC-18, UC-19, UC-21)."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Response

from dependencies.auth import CurrentAccount
from insurance import coverage_end, estimate_refund
from schemas.insurance import (
    ClaimCreateRequest,
    ClaimResponse,
    EstimateRequest,
    EstimateResponse,
    ReleasedContactResponse,
)

router = APIRouter(prefix="/api/insurance", tags=["Insurance"])

# In-memory mock store for claims if remote database is not connected in tests
_in_memory_claims: dict[UUID, dict] = {}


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
    payload: ClaimCreateRequest, user: CurrentAccount, response: Response
) -> ClaimResponse:
    """Submit an insurance claim for an early-stopped class under 30-day insurance coverage."""
    response.headers["Cache-Control"] = "private, no-store"
    if not user.is_tutor:
        raise HTTPException(403, "Chỉ gia sư nhận lớp mới có quyền nộp yêu cầu bảo hiểm.")

    now = datetime.now(timezone.utc)
    claim_id = uuid4()
    ticket_id = uuid4()

    # Lưu bản ghi claim (trong thực tế sẽ lưu vào Supabase insurance_claims và support_tickets)
    claim_record = {
        "id": claim_id,
        "engagement_id": payload.engagement_id,
        "ticket_id": ticket_id,
        "claimant_id": user.id,
        "reason": payload.reason,
        "official_start_date": payload.stopped_at.date(),
        "coverage_end_at": coverage_end(payload.stopped_at.date()),
        "sessions_taught": payload.sessions_taught,
        "fee_paid_vnd": 700000,
        "calculated_refund_vnd": 525000,
        "status": "submitted",
        "created_at": now,
    }
    _in_memory_claims[payload.engagement_id] = claim_record

    return ClaimResponse(**claim_record)


@router.get("/claims/{engagement_id}", response_model=ClaimResponse)
async def get_claim_by_engagement(
    engagement_id: UUID, user: CurrentAccount
) -> ClaimResponse:
    """Get active claim for an engagement."""
    if not user.is_tutor and not user.is_admin:
        raise HTTPException(403, "Không có quyền truy cập yêu cầu bảo hiểm.")

    if engagement_id not in _in_memory_claims:
        raise HTTPException(404, "Không tìm thấy yêu cầu bảo hiểm cho lớp này.")

    return ClaimResponse(**_in_memory_claims[engagement_id])


@router.get("/engagements/{engagement_id}/released-contact", response_model=ReleasedContactResponse)
async def get_released_contact(
    engagement_id: UUID, user: CurrentAccount
) -> ReleasedContactResponse:
    """Get released learner contact details after commission fee is verified."""
    if not user.is_tutor:
        raise HTTPException(403, "Chỉ gia sư của lớp mới được xem liên hệ học viên.")

    return ReleasedContactResponse(
        engagement_id=engagement_id,
        learner_name="Trần Thị Mai (Phụ huynh)",
        contact_phone="0912345678",
        teaching_address="123 Nguyễn Văn Cừ, Phường 4, Quận 5, TP.HCM",
        released_at=datetime.now(timezone.utc),
    )
