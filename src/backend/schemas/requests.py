from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, model_validator

DayOfWeek = Literal["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
Shift = Literal["morning", "afternoon", "evening"]
LearningMode = Literal["in_person", "online"]
RequestStatus = Literal["available", "in_trial", "assigned", "cancelled"]
ApplicationStatus = Literal["pending", "trial_scheduled", "assigned", "closed_unselected", "withdrawn"]


class AvailabilitySlotCreate(BaseModel):
    day_of_week: DayOfWeek
    shift: Shift
    start_time: str = Field(..., pattern=r"^\d{2}:\d{2}(:\d{2})?$")
    end_time: str = Field(..., pattern=r"^\d{2}:\d{2}(:\d{2})?$")

    @model_validator(mode="after")
    def validate_times(self) -> "AvailabilitySlotCreate":
        if self.end_time <= self.start_time:
            raise ValueError("end_time must be strictly after start_time.")
        return self


class AvailabilitySlotResponse(BaseModel):
    id: UUID
    request_id: UUID | None = None
    tutor_id: UUID | None = None
    day_of_week: DayOfWeek
    shift: Shift
    start_time: str
    end_time: str
    created_at: str | None = None


class TuitionRequestCreate(BaseModel):
    title: Annotated[str, Field(min_length=5, max_length=200)]
    subject: Annotated[str, Field(min_length=2, max_length=100)]
    grade: Annotated[str, Field(min_length=2, max_length=50)]
    budget: Annotated[Decimal, Field(ge=Decimal("100000"))]
    learning_mode: LearningMode = "in_person"
    location: Annotated[str, Field(max_length=255)] = ""
    sessions_per_week: Annotated[int, Field(ge=1, le=7)] = 2
    student_notes: Annotated[str, Field(max_length=1000)] = ""
    slots: Annotated[list[AvailabilitySlotCreate], Field(min_length=2)]

    @model_validator(mode="after")
    def validate_minimum_two_distinct_days(self) -> "TuitionRequestCreate":
        distinct_days = {slot.day_of_week for slot in self.slots}
        if len(distinct_days) < 2:
            raise ValueError("Tuition request requires availability in at least 2 distinct days of the week.")
        return self


class TuitionRequestResponse(BaseModel):
    id: UUID
    user_id: UUID
    title: str
    subject: str
    grade: str
    budget: Decimal
    learning_mode: LearningMode
    location: str
    status: RequestStatus
    sessions_per_week: int
    student_notes: str
    created_at: str | None = None
    updated_at: str | None = None
    slots: list[AvailabilitySlotResponse] = []
    application_count: int = 0


class ClassApplicationCreate(BaseModel):
    proposed_hourly_rate: Annotated[Decimal | None, Field(ge=Decimal("100000"))] = None
    note: Annotated[str, Field(max_length=1000)] = ""


class ClassApplicationResponse(BaseModel):
    id: UUID
    request_id: UUID
    tutor_id: UUID
    tutor_name: str | None = None
    proposed_hourly_rate: Decimal | None = None
    note: str = ""
    status: ApplicationStatus
    applied_at: str | None = None
    updated_at: str | None = None


class ClassApplicationUpdateStatus(BaseModel):
    status: ApplicationStatus


class TutorCardResponse(BaseModel):
    id: UUID
    display_name: str
    avatar_url: str = ""
    rating: float = 5.0
    review_count: int = 0
    hourly_rate: Decimal = Decimal("150000")
    university: str = ""
    major: str = ""
    subjects: list[str] = []
    districts: list[str] = []
    bio: str = ""
    is_verified: bool = True


class TutorSearchResponse(BaseModel):
    items: list[TutorCardResponse]
    total: int
    page: int
    limit: int
