"""AI Smart Search Assistant (UC-24) and Profile-Synced Tutor CV Generator (UC-25)."""

from datetime import datetime, timezone
from uuid import UUID

import httpx
from fastapi import APIRouter, HTTPException, Request, Response

from dependencies.auth import Authenticated
from schemas.ai_assistant import (
    TutorCvImageResponse,
    TutorMatchCard,
    TutorSearchChatRequest,
    TutorSearchChatResponse,
)
from services.ai_assistant import (
    PII_PHONE_PATTERN,
    build_tutor_cv_card,
    extract_search_criteria,
)

router = APIRouter(prefix="/api/ai", tags=["AI Assistant"])


def _user_headers(access_token: str, extra: dict[str, str] | None = None) -> dict[str, str]:
    headers = {"Authorization": f"Bearer {access_token}"}
    if extra:
        headers.update(extra)
    return headers


@router.post("/tutor-search", response_model=TutorSearchChatResponse)
async def ai_tutor_search(
    payload: TutorSearchChatRequest, request: Request, response: Response
) -> TutorSearchChatResponse:
    """Interpret natural-language tutor search request and query verified public tutors from DB."""
    response.headers["Cache-Control"] = "private, no-store"

    clean_message = payload.message.strip()
    if PII_PHONE_PATTERN.search(clean_message):
        return TutorSearchChatResponse(
            status="clarify",
            reply="Vui lòng không nhập số điện thoại hoặc thông tin liên hệ cá nhân. Bạn chỉ cần mô tả môn học, lớp và khu vực mong muốn.",
            criteria=[],
            tutors=[],
        )

    criteria, fallback_tutors = extract_search_criteria(clean_message)

    if not criteria:
        return TutorSearchChatResponse(
            status="clarify",
            reply="Bạn cho mình biết thêm môn học và khối lớp (ví dụ: Toán lớp 9, Tiếng Anh lớp 6) để mình tìm gia sư chính xác hơn nhé.",
            criteria=["Cần làm rõ môn học / khối lớp"],
            tutors=[],
        )

    # Query public.public_tutors in Supabase if connected
    db_tutors: list[TutorMatchCard] = []
    supabase: httpx.AsyncClient | None = getattr(request.app.state, "supabase", None)
    if supabase is not None:
        try:
            res = await supabase.get(
                "/rest/v1/public_tutors",
                params={"select": "profile_id,display_name,approved_subjects,teaching_areas,teaching_formats,hourly_rate_vnd,approved_bio", "limit": "20"},
            )
            if res.is_success:
                rows = res.json()
                lower = clean_message.lower()
                for row in rows:
                    subjects = row.get("approved_subjects") or []
                    areas = row.get("teaching_areas") or []
                    text_blob = " ".join([str(row.get("display_name", "")), *subjects, *areas]).lower()
                    if any(c.lower() in text_blob for c in criteria if c not in ("Học trực tuyến", "Học trực tiếp", "Buổi tối")):
                        rate = int(row.get("hourly_rate_vnd") or 0)
                        db_tutors.append(
                            TutorMatchCard(
                                id=str(row["profile_id"]),
                                name=str(row.get("display_name") or "Gia sư TutorBridge"),
                                subject=", ".join(subjects) or "Gia sư",
                                area=", ".join(areas) or "Trực tuyến",
                                price_display=f"{rate:,}".replace(",", ".") + " ₫/giờ",
                                description=str(row.get("approved_bio") or ""),
                                profile_href=f"/tutors/{row['profile_id']}",
                            )
                        )
        except httpx.RequestError:
            db_tutors = []

    tutors = db_tutors if db_tutors else fallback_tutors

    if not tutors:
        return TutorSearchChatResponse(
            status="no_results",
            reply="Hiện chưa có gia sư phù hợp với đầy đủ các điều kiện này. Bạn có thể điều chỉnh lại yêu cầu hoặc dùng bộ lọc để xem thêm hồ sơ khác.",
            criteria=criteria,
            tutors=[],
        )

    return TutorSearchChatResponse(
        status="matched",
        reply=f"Mình tìm thấy {len(tutors)} gia sư phù hợp với yêu cầu của bạn. Bạn có thể xem chi tiết từng hồ sơ bên cạnh.",
        criteria=criteria,
        tutors=tutors,
    )


@router.post("/tutor-cv/generate", response_model=TutorCvImageResponse)
async def generate_tutor_cv_image_data(
    request: Request, auth: Authenticated, response: Response
) -> TutorCvImageResponse:
    """Read the authenticated tutor's profile from Nhân's module (tutor_profiles/tutor_applications),
    log into tutor_ai_cv_generations, and return structured CV card data for PNG image rendering.
    """
    response.headers["Cache-Control"] = "private, no-store"
    user = auth.user

    if user.is_tutor and user.active_role != "tutor":
        raise HTTPException(
            403,
            "Tính năng Tạo ảnh CV bằng AI chỉ hiển thị và hoạt động ở chế độ Gia sư.",
        )

    client: httpx.AsyncClient = request.app.state.supabase
    headers = _user_headers(auth.access_token)

    profile_row: dict | None = None
    app_row: dict | None = None

    # 1. Read verified tutor_profiles (Nhân's schema)
    prof_res = await client.get(
        "/rest/v1/tutor_profiles",
        headers=headers,
        params={"account_id": f"eq.{user.id}", "select": "*", "limit": "1"},
    )
    if prof_res.is_success:
        rows = prof_res.json()
        if isinstance(rows, list) and rows:
            profile_row = rows[0]

    # 2. Fallback to latest tutor_applications if not yet approved
    if profile_row is None:
        app_res = await client.get(
            "/rest/v1/tutor_applications",
            headers=headers,
            params={
                "account_id": f"eq.{user.id}",
                "select": "id,account_id,applicant_group,institution,academic_details,proposed_subjects,proposed_grade_levels,proposed_hourly_rate_vnd,teaching_formats,teaching_areas,bio,teaching_methods,strengths,has_experience,experience_workplace,experience_period,experience_summary,status",
                "order": "created_at.desc",
                "limit": "1",
            },
        )
        if app_res.is_success:
            rows = app_res.json()
            if isinstance(rows, list) and rows:
                app_row = rows[0]

    if profile_row is None and app_row is None:
        raise HTTPException(
            404,
            "Chưa tìm thấy thông tin Hồ sơ gia sư. Vui lòng hoàn thiện hồ sơ tại /tutor/profile trước khi tạo ảnh CV.",
        )

    source_context = "profile_edit" if profile_row is not None else "onboarding"
    source_record = profile_row if profile_row is not None else app_row
    assert source_record is not None

    cv_card = build_tutor_cv_card(
        display_name=user.display_name,
        avatar_url=user.avatar_url,
        record=source_record,
        source_context=source_context,
    )

    # 3. Record generation log in public.tutor_ai_cv_generations
    generation_id: UUID | None = None
    log_payload = {
        "account_id": str(user.id),
        "tutor_profile_id": str(profile_row["id"]) if profile_row else None,
        "application_id": str(app_row["id"]) if app_row else None,
        "source_context": source_context,
        "raw_notes": f"{cv_card.institution} | {', '.join(cv_card.subjects)} | {cv_card.bio_summary}"[:4800],
        "input_context": {
            "subjects": cv_card.subjects,
            "grade_levels": cv_card.grade_levels_display,
            "hourly_rate_vnd": cv_card.hourly_rate_vnd,
        },
        "generated_output": cv_card.model_dump(),
        "model_name": "tutorbridge-cv-formatter",
        "prompt_version": "v2.0-profile-sync",
        "status": "succeeded",
    }
    log_res = await client.post(
        "/rest/v1/tutor_ai_cv_generations",
        headers=_user_headers(auth.access_token, {"Prefer": "return=representation"}),
        json=log_payload,
    )
    if log_res.is_success:
        created = log_res.json()
        if isinstance(created, list) and created and created[0].get("id"):
            generation_id = UUID(created[0]["id"])

    return TutorCvImageResponse(
        generation_id=generation_id,
        status="ready",
        cv_card=cv_card,
        generated_at=datetime.now(timezone.utc),
        notice="Đã đồng bộ thông tin từ Hồ sơ gia sư của bạn và tạo ảnh CV thành công.",
    )
