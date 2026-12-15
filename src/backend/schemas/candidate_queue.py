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
from schemas.tuition_requests import PreferredTutorSummary, ScheduleSlotPayload


class ReleasedEngagementContact(BaseModel):
    """Returned strictly via get_released_engagement_contact when contact_released_at is non-null."""

    model_config = ConfigDict(extra="forbid")

    engagement_id: UUID
    tuition_request_id: UUID
    learner_display_name: str
    learner_contact_phone: str
    full_address: str
    contact_released_at: str


class CandidateQueueApplicant(BaseModel):
    """Applicant entry in Learner's candidate queue with separated tutor_id vs tutor_profile_id."""

    model_config = ConfigDict(extra="forbid")

    id: UUID
    request_id: UUID
    tutor_id: UUID
    tutor_profile_id: UUID | None = None
    tutor_display_name: str
    tutor_avatar_url: str | None = None
    tutor_school: str | None = None
    tutor_subjects: list[str] = Field(default_factory=list)
    tutor_areas: list[str] = Field(default_factory=list)
    note: str = ""
    proposed_rate: float | None = None
    proposed_rate_unit: PriceUnit | None = None
    status: ApplicationStatus
    applied_at: str
    updated_at: str
    selected_at: str | None = None
    is_preferred_tutor: bool = False


class CandidateQueueResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    request_id: UUID
    request_title: str
    request_subject: str
    request_grade: GradeLevel
    request_learning_mode: LearningMode
    request_schedule_type: ScheduleType
    request_sessions_per_week: int = Field(ge=1, le=7)
    request_session_minutes: int | None = None
    request_budget: float
    request_price_unit: PriceUnit
    request_four_week_estimate_vnd: float | None = None
    request_status: TuitionStatus
    request_recruitment_paused_at: str | None = None
    request_recruitment_pause_reason: str = ""
    request_public_location: str
    request_schedule_slots: list[ScheduleSlotPayload]
    has_active_selection: bool
    selected_application_id: UUID | None = None
    engagement_id: UUID | None = None
    engagement_status: str | None = None
    reopenable_engagement_id: UUID | None = None
    released_contact: ReleasedEngagementContact | None = None
    preferred_tutor_profile_id: UUID | None = None
    preferred_tutor: PreferredTutorSummary | None = None
    items: list[CandidateQueueApplicant]


class CandidateSelectionPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    application_id: UUID


class CandidateSelectionResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    request_id: UUID
    application_id: UUID
    status: Literal["selected"] = "selected"
    engagement_id: UUID | None = None
    released_contact: ReleasedEngagementContact | None = None


class AdminTuitionQueueItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: UUID
    user_id: UUID
    title: str
    subject: str
    grade: GradeLevel
    learning_mode: LearningMode
    schedule_type: ScheduleType
    sessions_per_week: int = Field(ge=1, le=7)
    session_minutes: int | None = None
    budget: float
    price_unit: PriceUnit
    four_week_estimate_vnd: float | None = None
    status: TuitionStatus
    recruitment_paused_at: str | None = None
    recruitment_pause_reason: str = ""
    public_location: str
    application_count: int = 0
    pending_count: int = 0
    has_active_selection: bool = False
    preferred_tutor_profile_id: UUID | None = None
    preferred_tutor: PreferredTutorSummary | None = None
    created_at: str


class AdminTuitionQueueListResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[AdminTuitionQueueItem]
