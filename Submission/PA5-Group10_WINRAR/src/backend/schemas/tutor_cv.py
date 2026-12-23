from datetime import datetime
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, Field


class TutorCvCardData(BaseModel):
    full_name: str
    initials: str
    avatar_url: str = ""
    headline: str
    applicant_group_label: str
    institution: str
    academic_details: str
    subjects: list[str]
    grade_levels_display: list[str]
    teaching_formats_display: list[str]
    teaching_areas: list[str]
    bio_summary: str
    teaching_methods: str
    strengths: str
    experience_summary: str
    verified_badge: str
    source_context: Literal["onboarding", "profile_edit"]


class TutorCvImageResponse(BaseModel):
    layout_id: Literal["charcoal-sidebar", "blue-columns", "burgundy-header"]
    used_generations: int
    remaining_generations: int
    generation_id: UUID | None = None
    status: Literal["ready"] = "ready"
    cv_card: TutorCvCardData
    generated_at: datetime
    notice: str


class TutorCvQuotaResponse(BaseModel):
    used: int = Field(ge=0, le=3)
    remaining: int = Field(ge=0, le=3)
    limit: Literal[3] = 3
    latest_cv: TutorCvCardData | None = None
    latest_layout: Literal["charcoal-sidebar", "blue-columns", "burgundy-header"] | None = None
    generations: list["TutorCvGenerationItem"]


class TutorCvGenerationItem(BaseModel):
    generation_id: UUID
    layout_id: Literal["charcoal-sidebar", "blue-columns", "burgundy-header"]
    cv_card: TutorCvCardData
    created_at: datetime
