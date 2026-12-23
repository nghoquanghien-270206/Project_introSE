from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from schemas.tuition_common import (
    ApplicationStatus,
    GradeLevel,
    LearningMode,
    PriceUnit,
    ScheduleType,
    TuitionStatus,
)
from schemas.tuition_requests import ScheduleSlotPayload


class PublicClassSummary(BaseModel):
    """PII-safe open tuition request summary (never exposes user_id, publication_key, or full_address)."""

    model_config = ConfigDict(extra="forbid")

    id: UUID
    title: str
    subject: str
    additional_subjects: list[str]
    grade: GradeLevel
    learning_mode: LearningMode
    public_street: str
    district: str
    public_area: str
    schedule_type: ScheduleType
    sessions_per_week: int = Field(ge=1, le=7)
    session_minutes: int | None = None
    budget: float
    price_unit: PriceUnit
    four_week_estimate_vnd: float | None = None
    status: TuitionStatus
    recruitment_paused: bool = False
    created_at: str
    student_information: str = ""
    tutor_requirements: str = ""
    student_notes: str = ""
    is_direct_booking: bool = False
    direct_booking_expires_at: str | None = None
    is_targeted_for_viewer: bool = False
    schedule_slots: list[ScheduleSlotPayload] = Field(default_factory=list)


class PublicClassDetail(PublicClassSummary):
    """PII-safe open tuition request detail including public descriptions and official slots."""

    student_information: str = ""
    tutor_requirements: str = ""
    student_notes: str = ""
    schedule_slots: list[ScheduleSlotPayload]


class PublicClassListResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[PublicClassSummary]
    total: int = Field(ge=0)
    page: int = Field(ge=1)
    page_size: int = Field(ge=1)


class ApplyClassPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    note: str = Field(default="", max_length=1000)
    proposed_rate: float | None = Field(default=None, gt=0)
    proposed_rate_unit: PriceUnit | None = None


class ClassApplicationSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: UUID
    request_id: UUID
    tutor_id: UUID
    tutor_profile_id: UUID | None = None
    tutor_display_name: str | None = None
    note: str = ""
    proposed_rate: float | None = None
    proposed_rate_unit: PriceUnit | None = None
    status: ApplicationStatus
    applied_at: str
    updated_at: str
    selected_at: str | None = None
    closed_by_assignment_id: UUID | None = None


ViewerEligibilityReason = Literal[
    "ok",
    "can_reapply",
    "not_tutor_role",
    "not_verified_tutor",
    "self_owned",
    "already_applied",
    "recruitment_paused",
    "class_not_available",
]


class ClassViewerState(BaseModel):
    model_config = ConfigDict(extra="forbid")

    can_apply: bool
    can_reapply: bool = False
    reason: ViewerEligibilityReason
    message: str
    existing_application: ClassApplicationSummary | None = None
    is_preferred_tutor: bool = False
    is_direct_booking: bool = False
    direct_booking_expires_at: str | None = None
    can_accept_direct: bool = False
    can_decline_direct: bool = False
    direct_engagement_id: UUID | None = None


class AcceptDirectClassResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    engagement_id: UUID
    request_id: UUID
    redirect_path: str


class DeclineDirectClassPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    reason: str = Field(default="", max_length=300)


class DeclineDirectClassResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    request_id: UUID
    status: TuitionStatus
    closure_reason: str = ""
