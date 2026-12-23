"""Pydantic schemas for UC-23 Verified Rating, Review & Featured Tutor."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

ReviewLifecycleState = Literal[
    "not_assigned",
    "eligible",
    "submitted_editable",
    "locked_7d",
    "revoked",
    "expired_30d",
    "locked_disputed",
]


class PublicTutorReviewItem(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str
    reviewer_masked_name: str
    stars: int = Field(..., ge=1, le=5)
    comment: str | None = None
    created_at: str
    updated_at: str
    is_edited: bool = False


class SavedTutorReviewRecord(BaseModel):
    id: str
    engagement_id: str
    tutor_profile_id: str
    stars: int = Field(..., ge=1, le=5)
    comment: str | None = None
    created_at: str
    updated_at: str
    edit_deadline_at: str
    is_edited: bool = False
    is_revoked: bool = False
    revoked_at: str | None = None


class EngagementReviewContextResponse(BaseModel):
    engagement_id: str
    class_code: str
    class_title: str
    subject: str = ""
    grade: str = ""
    engagement_status: str
    tutor_name: str
    tutor_profile_id: str | None = None
    assigned_at: str | None = None
    review_deadline_at: str | None = None
    masked_preview_name: str
    review_state: ReviewLifecycleState
    review: SavedTutorReviewRecord | None = None


class TutorReviewWriteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    stars: int | None = Field(default=None)
    comment: str | None = Field(default=None, max_length=2000)

    @field_validator("stars")
    @classmethod
    def validate_stars(cls, value: int | None) -> int:
        if value is None or value < 1 or value > 5:
            raise ValueError("Vui lòng chọn số sao đánh giá từ 1 đến 5.")
        return int(value)

    @field_validator("comment")
    @classmethod
    def validate_comment(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        if len(trimmed) > 1000:
            raise ValueError("Nhận xét không được vượt quá 1.000 ký tự.")
        return trimmed or None


class TutorReviewMutationResponse(BaseModel):
    review: SavedTutorReviewRecord
    rating_avg: float | None = None
    rating_count: int = 0
    is_featured_tutor: bool = False
