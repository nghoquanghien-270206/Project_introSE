from decimal import Decimal
from typing import Annotated
from uuid import UUID

import httpx
from fastapi import APIRouter, HTTPException, Query, Request, Response, status

from schemas.requests import TutorCardResponse, TutorSearchResponse

router = APIRouter(tags=["Tutor Search"])

# Sample mock profiles data for enrichment when public profiles lack curriculum fields
MOCK_TUTOR_METADATA: dict[str, dict] = {
    "default": {
        "university": "Đại học Sư phạm TP.HCM",
        "major": "Sư phạm Toán học",
        "subjects": ["Toán học", "Hình học", "Đại số"],
        "districts": ["Quận 5", "Quận 1", "Quận 10", "Thủ Đức"],
        "hourly_rate": Decimal("180000"),
        "rating": 4.9,
        "review_count": 28,
        "bio": "Sinh viên năm 3 ĐH Sư phạm TP.HCM. Từng đạt giải Nhì HSG cấp Tỉnh môn Toán, 3 năm kinh nghiệm gia sư cấp 2 và cấp 3.",
    }
}


@router.get("/api/tutors/search", response_model=TutorSearchResponse)
async def search_tutors(
    request: Request,
    response: Response,
    q: Annotated[str | None, Query()] = None,
    subject: Annotated[str | None, Query()] = None,
    district: Annotated[str | None, Query()] = None,
    min_price: Annotated[Decimal | None, Query(ge=0)] = None,
    max_price: Annotated[Decimal | None, Query(ge=0)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=50)] = 10,
) -> TutorSearchResponse:
    response.headers["Cache-Control"] = "public, max-age=60"
    client: httpx.AsyncClient = request.app.state.supabase

    params: dict[str, str] = {
        "is_tutor": "eq.true",
        "select": "id,display_name,contact_phone,avatar_url,is_tutor",
    }
    if q:
        params["display_name"] = f"ilike.%{q}%"

    try:
        res = await client.get("/rest/v1/profiles", params=params)
        if not res.is_success:
            return TutorSearchResponse(items=[], total=0, page=page, limit=limit)

        rows = res.json()
        if not isinstance(rows, list):
            return TutorSearchResponse(items=[], total=0, page=page, limit=limit)

        tutor_cards: list[TutorCardResponse] = []
        for r in rows:
            tutor_id_str = str(r["id"])
            meta = MOCK_TUTOR_METADATA.get(tutor_id_str, MOCK_TUTOR_METADATA["default"])

            hourly_rate = meta["hourly_rate"]
            subjects = meta["subjects"]
            districts = meta["districts"]

            # Filter by subject if specified
            if subject and not any(subject.lower() in s.lower() for s in subjects):
                continue

            # Filter by district if specified
            if district and not any(district.lower() in d.lower() for d in districts):
                continue

            # Filter by price range
            if min_price is not None and hourly_rate < min_price:
                continue
            if max_price is not None and hourly_rate > max_price:
                continue

            card = TutorCardResponse(
                id=UUID(r["id"]),
                display_name=r.get("display_name") or "Gia sư",
                avatar_url=r.get("avatar_url") or "",
                rating=meta["rating"],
                review_count=meta["review_count"],
                hourly_rate=hourly_rate,
                university=meta["university"],
                major=meta["major"],
                subjects=subjects,
                districts=districts,
                bio=meta["bio"],
                is_verified=True,
            )
            tutor_cards.append(card)

        total = len(tutor_cards)
        start_idx = (page - 1) * limit
        paginated_items = tutor_cards[start_idx : start_idx + limit]

        return TutorSearchResponse(
            items=paginated_items,
            total=total,
            page=page,
            limit=limit,
        )

    except (httpx.RequestError, ValueError):
        return TutorSearchResponse(items=[], total=0, page=page, limit=limit)


@router.get("/api/tutors/{tutor_id}", response_model=TutorCardResponse)
async def get_tutor_profile(
    tutor_id: UUID,
    request: Request,
    response: Response,
) -> TutorCardResponse:
    response.headers["Cache-Control"] = "public, max-age=60"
    client: httpx.AsyncClient = request.app.state.supabase

    try:
        res = await client.get(
            "/rest/v1/profiles",
            params={
                "id": f"eq.{tutor_id}",
                "is_tutor": "eq.true",
                "select": "id,display_name,contact_phone,avatar_url,is_tutor",
                "limit": "1",
            },
        )
        if not res.is_success:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The tutor service is temporarily unavailable.")

        rows = res.json()
        if not rows or not isinstance(rows, list):
            raise HTTPException(status.HTTP_404_NOT_FOUND, f"Verified tutor {tutor_id} not found.")

        r = rows[0]
        meta = MOCK_TUTOR_METADATA.get(str(tutor_id), MOCK_TUTOR_METADATA["default"])

        return TutorCardResponse(
            id=UUID(r["id"]),
            display_name=r.get("display_name") or "Gia sư",
            avatar_url=r.get("avatar_url") or "",
            rating=meta["rating"],
            review_count=meta["review_count"],
            hourly_rate=meta["hourly_rate"],
            university=meta["university"],
            major=meta["major"],
            subjects=meta["subjects"],
            districts=meta["districts"],
            bio=meta["bio"],
            is_verified=True,
        )
    except httpx.RequestError as error:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The tutor service is temporarily unavailable.") from error
