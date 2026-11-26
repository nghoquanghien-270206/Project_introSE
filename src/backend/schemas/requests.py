import re
from decimal import Decimal
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, model_validator

Day = Literal[
    "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"
]
Grade = Literal[
    "grade_1",
    "grade_2",
    "grade_3",
    "grade_4",
    "grade_5",
    "grade_6",
    "grade_7",
    "grade_8",
    "grade_9",
    "grade_10",
    "grade_11",
    "grade_12",
    "university",
    "other",
]
Mode = Literal["in_person", "online"]
Unit = Literal["hour", "session"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class AvailabilitySlotCreate(Input):
    day_of_week: Day
    start_time: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d(:00)?$")
    end_time: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d(:00)?$")

    @property
    def minutes(self):
        def value(t):
            h, m = map(int, t[:5].split(":"))
            return h * 60 + m

        return value(self.end_time) - value(self.start_time)

    @model_validator(mode="after")
    def valid(self):
        if self.minutes <= 0:
            raise ValueError("End must follow start.")
        return self


class TuitionRequestCreate(Input):
    publication_key: UUID
    title: str = Field(min_length=5, max_length=200)
    subject: str = Field(min_length=2, max_length=100)
    additional_subjects: list[str] = Field(default_factory=list)
    grade: Grade
    budget: Decimal = Field(gt=0, max_digits=12, decimal_places=2, allow_inf_nan=False)
    price_unit: Unit
    learning_mode: Mode
    public_street: str = ""
    district: str = ""
    public_area: str = ""
    full_address: str = Field(default="", max_length=1000)
    student_information: str = Field(default="", max_length=1000)
    tutor_requirements: str = Field(default="", max_length=1000)
    student_notes: str = Field(default="", max_length=1000)
    schedule_type: Literal["fixed", "flexible"]
    sessions_per_week: int = Field(ge=1, le=7)
    session_minutes: int | None = Field(default=None, ge=1, le=1440)
    slots: list[AvailabilitySlotCreate] = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def valid(self):
        if self.learning_mode == "in_person" and not all(
            (self.public_street, self.district, self.full_address)
        ):
            raise ValueError(
                "Separate public location and private full address required."
            )
        public_values = [
            self.title,
            self.subject,
            *self.additional_subjects,
            self.public_street,
            self.district,
            self.public_area,
            self.student_information,
            self.tutor_requirements,
            self.student_notes,
        ]
        for value in public_values:
            if (
                self.full_address and self.full_address.casefold() in value.casefold()
            ) or re.search(
                r"[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}|(?<!\w)\+?\d(?:[\s().-]*\d){7,14}(?!\w)",
                value,
            ):
                raise ValueError(
                    "Keep private address, email and phone out of public fields."
                )
        for i, a in enumerate(self.slots):
            for b in self.slots[i + 1 :]:
                if (
                    a.day_of_week == b.day_of_week
                    and a.start_time[:5] < b.end_time[:5]
                    and b.start_time[:5] < a.end_time[:5]
                ):
                    raise ValueError("Overlapping windows.")
        if self.schedule_type == "fixed" and len(self.slots) != self.sessions_per_week:
            raise ValueError("Fixed frequency must match lessons.")
        if self.schedule_type == "flexible" and (
            not self.session_minutes
            or sum(s.minutes // self.session_minutes for s in self.slots)
            < self.sessions_per_week
        ):
            raise ValueError("Flexible windows cannot fit intended lessons.")
        return self


class AvailabilitySlotResponse(BaseModel):
    id: UUID
    request_id: UUID
    day_of_week: Day
    start_time: str
    end_time: str


class TuitionRequestResponse(BaseModel):
    id: UUID
    title: str
    subject: str
    additional_subjects: list[str]
    grade: Grade
    budget: Decimal
    price_unit: Unit
    learning_mode: Mode
    public_street: str
    district: str
    public_area: str
    student_information: str
    tutor_requirements: str
    student_notes: str
    schedule_type: Literal["fixed", "flexible"]
    sessions_per_week: int
    session_minutes: int | None = None
    status: Literal["available", "in_trial", "assigned", "cancelled"]
    slots: list[AvailabilitySlotResponse]
    monthly_estimate: Decimal


class OwnedRequest(TuitionRequestResponse):
    publication_key: UUID
    full_address: str = ""
    closure_reason: str = ""
    closed_at: str | None = None


class ClassApplicationCreate(Input):
    proposed_rate: Decimal | None = Field(
        default=None, gt=0, max_digits=12, decimal_places=2, allow_inf_nan=False
    )
    proposed_rate_unit: Unit = "hour"
    note: str = Field(default="", max_length=1000)


class ClassApplicationResponse(BaseModel):
    id: UUID
    request_id: UUID
    tutor_id: UUID
    tutor_name: str | None = None
    proposed_rate: Decimal | None = None
    proposed_rate_unit: Unit
    note: str = ""
    status: Literal[
        "pending",
        "selected",
        "trial_scheduled",
        "assigned",
        "closed_unselected",
        "withdrawn",
    ]
    selected_at: str | None = None
    applied_at: str | None = None


class ClassApplicationUpdateStatus(Input):
    status: Literal["selected", "withdrawn"]


class CloseRequest(Input):
    reason: str = Field(min_length=1, max_length=1000)
