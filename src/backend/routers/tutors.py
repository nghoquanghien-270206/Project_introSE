import json
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID
from fastapi import APIRouter, HTTPException, Query, Request, Response
from pydantic import BaseModel
from schemas.requests import Grade
from services.tuition import provider

router = APIRouter(tags=["Tutor Search"])
# Approved public view only. No phone, drafts, credentials or invented ratings.
COLUMNS = "profile_id,account_id,display_name,avatar_url,approved_applicant_group,approved_institution,approved_academic_details,hourly_rate_vnd,teaching_formats,teaching_areas,approved_subjects,approved_grade_levels,approved_bio,approved_teaching_methods,approved_strengths,approved_has_experience,approved_experience_workplace,approved_experience_period,approved_experience_summary,verified_at"


class TutorCard(BaseModel):
    id: UUID
    profile_id: UUID
    display_name: str
    avatar_url: str
    hourly_rate: Decimal | None
    university: str | None
    academic_details: str
    applicant_group: Literal["student", "professional"]
    subjects: list[str]
    grade_levels: list[str]
    districts: list[str]
    teaching_formats: list[str]
    bio: str | None
    rating: float | None = None
    review_count: int | None = None
    is_verified: bool = True
    teaching_methods: str | None = None
    strengths: str | None = None
    has_experience: bool | None = None
    experience_summary: str | None = None
    experience_workplace: str | None = None
    experience_period: str | None = None
    verified_at: str | None = None


class SearchResult(BaseModel):
    items: list[TutorCard]
    total: int
    page: int
    limit: int


def card(row):
    return TutorCard(
        id=row["account_id"],
        profile_id=row["profile_id"],
        display_name=row["display_name"],
        avatar_url=row["avatar_url"],
        hourly_rate=row["hourly_rate_vnd"],
        university=row["approved_institution"],
        academic_details=row["approved_academic_details"],
        applicant_group=row["approved_applicant_group"],
        subjects=row["approved_subjects"],
        grade_levels=row["approved_grade_levels"],
        districts=row["teaching_areas"],
        teaching_formats=row["teaching_formats"],
        bio=row["approved_bio"],
        teaching_methods=row.get("approved_teaching_methods"),
        strengths=row.get("approved_strengths"),
        has_experience=row.get("approved_has_experience"),
        experience_summary=row.get("approved_experience_summary"),
        experience_workplace=row.get("approved_experience_workplace"),
        experience_period=row.get("approved_experience_period"),
        verified_at=row.get("verified_at"),
    )


@router.get("/api/tutor-search", response_model=SearchResult)
async def search(
    request: Request,
    response: Response,
    q: str | None = None,
    subject: str | None = None,
    district: str | None = None,
    grade: Grade | None = None,
    university: str | None = None,
    gender: str | None = None,
    min_price: Annotated[Decimal | None, Query(ge=0)] = None,
    max_price: Annotated[Decimal | None, Query(ge=0)] = None,
    sort: Literal["name", "price_asc", "price_desc", "rating"] = "name",
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=10)] = 10,
):
    if gender is not None or sort == "rating":
        raise HTTPException(
            422,
            "Gender and verified review/rating data are not available in X1 public_tutors yet.",
        )
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(422, "Invalid price range.")
    q, subject, district, university = [
        v.strip() if v else None for v in (q, subject, district, university)
    ]
    q = q.replace("*", "").replace("%", "").replace("_", "").strip() if q else None
    university = (
        university.replace("*", "").replace("%", "").replace("_", "").strip()
        if university
        else None
    )
    response.headers["Cache-Control"] = "public, max-age=60"
    params = [
        ("select", COLUMNS),
        ("limit", str(limit)),
        ("offset", str((page - 1) * limit)),
        (
            "order",
            {
                "name": "display_name.asc,account_id.asc",
                "price_asc": "hourly_rate_vnd.asc.nullslast,account_id.asc",
                "price_desc": "hourly_rate_vnd.desc.nullslast,account_id.asc",
            }[sort],
        ),
    ]
    if q:
        params.append(
            (
                "display_name",
                "ilike.%" + q.replace("*", "").replace("%", "").replace("_", "") + "%",
            )
        )
    for field, value in [
        ("approved_subjects", subject),
        ("teaching_areas", district),
        ("approved_grade_levels", grade),
    ]:
        if value:
            params.append((field, "cs.{" + json.dumps(value, ensure_ascii=False) + "}"))
    if university:
        params.append(("approved_institution", "ilike." + university))
    if min_price is not None:
        params.append(("hourly_rate_vnd", "gte." + str(min_price)))
    if max_price is not None:
        params.append(("hourly_rate_vnd", "lte." + str(max_price)))
    data, headers = await provider(
        request.app.state.supabase,
        "GET",
        "/rest/v1/public_tutors",
        params=params,
        headers={"Prefer": "count=exact"},
    )
    if not isinstance(data, list):
        raise HTTPException(503, "Invalid tutor response.")
    try:
        total = int(headers["content-range"].split("/")[-1])
    except (KeyError, ValueError):
        raise HTTPException(503, "Tutor result count unavailable.")
    return SearchResult(
        items=[card(r) for r in data], total=total, page=page, limit=limit
    )


async def read_detail(tutor_id, request, response, column):
    response.headers["Cache-Control"] = "public, max-age=60"
    data, _ = await provider(
        request.app.state.supabase,
        "GET",
        "/rest/v1/public_tutors",
        params={column: f"eq.{tutor_id}", "select": COLUMNS, "limit": "1"},
    )
    if not isinstance(data, list):
        raise HTTPException(503, "Invalid tutor response.")
    if not data:
        raise HTTPException(404, "Public verified tutor unavailable.")
    return card(data[0])


@router.get("/api/tutor-search/{tutor_id}", response_model=TutorCard)
async def detail(tutor_id: UUID, request: Request, response: Response):
    return await read_detail(tutor_id, request, response, "account_id")


@router.get("/api/tutor-search/profiles/{profile_id}", response_model=TutorCard)
async def profile_detail(profile_id: UUID, request: Request, response: Response):
    return await read_detail(profile_id, request, response, "profile_id")
