"""FastAPI router for UC-23 Verified Rating, Review & Featured Tutor."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Request

from dependencies.auth import Authenticated
from schemas.reviews import (
    EngagementReviewContextResponse,
    TutorReviewMutationResponse,
    TutorReviewWriteRequest,
)
from services.reviews import (
    get_engagement_review_context,
    submit_engagement_review,
    update_engagement_review,
)

router = APIRouter(prefix="/api/reviews", tags=["Tutor Reviews & Ratings"])


@router.get("/engagements/{engagement_id}", response_model=EngagementReviewContextResponse)
async def get_review_context(
    engagement_id: UUID,
    context: Authenticated,
    request: Request,
) -> EngagementReviewContextResponse:
    return await get_engagement_review_context(request, context, engagement_id)


@router.post("/engagements/{engagement_id}", response_model=TutorReviewMutationResponse, status_code=201)
async def post_review(
    engagement_id: UUID,
    payload: TutorReviewWriteRequest,
    context: Authenticated,
    request: Request,
) -> TutorReviewMutationResponse:
    return await submit_engagement_review(request, context, engagement_id, payload)


@router.patch("/{review_id}", response_model=TutorReviewMutationResponse)
async def patch_review(
    review_id: UUID,
    payload: TutorReviewWriteRequest,
    context: Authenticated,
    request: Request,
) -> TutorReviewMutationResponse:
    return await update_engagement_review(request, context, review_id, payload)
