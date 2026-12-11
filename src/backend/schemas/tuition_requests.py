from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from schemas.tuition_common import (
    CreatePriceUnit,
    DayOfWeek,
    GradeLevel,
    LearningMode,
    PriceUnit,
    ScheduleType,
    TuitionStatus,
)


class ScheduleSlotPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    day_of_week: DayOfWeek
    start_time: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    end_time: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")


class PreferredTutorSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile_id: UUID
    display_name: str
    avatar_url: str = ""


class CreateTuitionRequestPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    publication_key: UUID
    title: str = Field(min_length=5, max_length=200)
    subject: str = Field(min_length=2, max_length=100)
    additional_subjects: list[str] = Field(default_factory=list, max_length=10)
    grade: GradeLevel
    learning_mode: LearningMode
    public_street: str = Field(default="", max_length=200)
    district: str = Field(default="", max_length=120)
    public_area: str = Field(default="", max_length=120)
    full_address: str = Field(default="", max_length=1000)
    schedule_type: ScheduleType
    sessions_per_week: int = Field(ge=1, le=7)
    session_minutes: int = Field(ge=1, le=1440)
    budget: float = Field(gt=0)
    price_unit: CreatePriceUnit = "session"
    student_information: str = Field(default="", max_length=1000)
    tutor_requirements: str = Field(default="", max_length=1000)
    student_notes: str = Field(default="", max_length=1000)
    schedule_slots: list[ScheduleSlotPayload] = Field(min_length=1, max_length=28)
    preferred_tutor_profile_id: UUID | None = None


class CloseRequestPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    closure_reason: str = Field(min_length=1, max_length=1000)


class OwnedTuitionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: UUID
    user_id: UUID
    publication_key: UUID
    title: str
    subject: str
    additional_subjects: list[str]
    grade: GradeLevel
    learning_mode: LearningMode
    public_street: str
    district: str
    public_area: str
    full_address: str
    schedule_type: ScheduleType
    sessions_per_week: int = Field(ge=1, le=7)
    session_minutes: int | None = None
    budget: float
    price_unit: PriceUnit
    four_week_estimate_vnd: float | None = None
    status: TuitionStatus
    recruitment_paused_at: str | None = None
    recruitment_pause_reason: str = ""
    closure_reason: str = ""
    closed_at: str | None = None
    created_at: str
    student_information: str = ""
    tutor_requirements: str = ""
    student_notes: str = ""
    schedule_slots: list[ScheduleSlotPayload]
    application_count: int = Field(default=0, ge=0)
    preferred_tutor_profile_id: UUID | None = None
    preferred_tutor: PreferredTutorSummary | None = None
    is_direct_booking: bool = False
    direct_booking_expires_at: str | None = None


class OwnedTuitionRequestListResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[OwnedTuitionRequest]


ScheduleSlotMode = Literal["fixed", "flexible"]
