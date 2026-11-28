from datetime import datetime
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, Field


class TutorSearchChatRequest(BaseModel):
    message: str = Field(min_length=8, max_length=500, description="Mô tả nhu cầu tìm gia sư bằng ngôn ngữ tự nhiên")


class TutorMatchCard(BaseModel):
    id: str
    name: str
    subject: str
    area: str
    price_display: str
    description: str
    profile_href: str


class TutorSearchChatResponse(BaseModel):
    status: Literal["matched", "clarify", "no_results"]
    reply: str
    criteria: list[str]
    tutors: list[TutorMatchCard]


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
    hourly_rate_vnd: int
    hourly_rate_display: str
    bio_summary: str
    teaching_methods: str
    strengths: str
    experience_summary: str
    verified_badge: str
    source_context: Literal["onboarding", "profile_edit"]


class TutorCvImageResponse(BaseModel):
    generation_id: UUID | None = None
    status: Literal["ready"] = "ready"
    cv_card: TutorCvCardData
    generated_at: datetime
    notice: str
