from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from schemas.classes import ClassApplicationSummary
from schemas.tuition_common import (
    GradeLevel,
    LearningMode,
    PriceUnit,
    ScheduleType,
    TuitionStatus,
)


class ApplicationClassContext(BaseModel):
    """PII-safe summary of the target class shown inside Tutor's /applications card."""

    model_config = ConfigDict(extra="forbid")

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
    lesson_durations_minutes: list[int] = Field(default_factory=list)
    budget: float
    price_unit: PriceUnit
    four_week_estimate_vnd: float | None = None
    status: TuitionStatus
    recruitment_paused: bool = False


class TutorApplicationItem(ClassApplicationSummary):
    """Tutor's submitted application plus target class summary and honest handoff state."""

    class_summary: ApplicationClassContext
    can_withdraw: bool
    engagement_id: UUID | None = None
    engagement_status: str | None = None


class TutorApplicationListResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[TutorApplicationItem]


class WithdrawApplicationResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    application_id: UUID
    status: Literal["withdrawn"] = "withdrawn"
