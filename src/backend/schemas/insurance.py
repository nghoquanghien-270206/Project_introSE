from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, Field


class EstimateRequest(BaseModel):
    official_start_date: date
    stopped_at: datetime
    submitted_at: datetime
    fee_paid_vnd: int = Field(ge=0, description="Phí môi giới thực trả (VND)")
    commission_rate: Decimal = Field(ge=0, le=1, description="Tỷ lệ hoa hồng (0.30 hoặc 0.35)")
    sessions_taught: int = Field(ge=0, description="Số buổi thực tế đã dạy")
    tuition_per_session_vnd: int = Field(ge=0, description="Học phí mỗi buổi (VND)")


class EstimateResponse(BaseModel):
    coverage_end_exclusive_at: datetime
    eligible_for_review: bool
    reason: str | None = None
    estimated_refund_vnd: int | None = None
    status: Literal["estimate_only"] = "estimate_only"


class ClaimCreateRequest(BaseModel):
    engagement_id: UUID
    reason: str = Field(min_length=10, max_length=1000)
    sessions_taught: int = Field(ge=0)
    stopped_at: datetime
    evidence_notes: str | None = Field(default=None, max_length=2000)


class ClaimResponse(BaseModel):
    id: UUID
    engagement_id: UUID
    ticket_id: UUID
    claimant_id: UUID
    reason: str
    official_start_date: date
    coverage_end_at: datetime
    sessions_taught: int
    fee_paid_vnd: int
    calculated_refund_vnd: int
    status: Literal["submitted", "under_review", "approved", "rejected", "closed"]
    created_at: datetime


class ReleasedContactResponse(BaseModel):
    engagement_id: UUID
    learner_name: str
    contact_phone: str
    teaching_address: str | None = None
    released_at: datetime
