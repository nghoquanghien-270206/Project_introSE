"""Authenticated CV-only generation endpoint; no chatbot routes."""
from datetime import datetime, timezone
from uuid import UUID
import httpx
from fastapi import APIRouter, HTTPException, Request, Response
from dependencies.auth import Authenticated
from schemas.tutor_cv import TutorCvImageResponse
from services.tutor_cv import build_tutor_cv_card
from services.gemini_cv import PROMPT_VERSION, generate_cv_with_gemini, gemini_config
router = APIRouter(prefix="/api/ai", tags=["Tutor CV"])
def _user_headers(token, extra=None):
    return {"Authorization": f"Bearer {token}", **(extra or {})}

@router.post("/tutor-cv/generate", response_model=TutorCvImageResponse)
async def generate_tutor_cv_image_data(
    request: Request, auth: Authenticated, response: Response
) -> TutorCvImageResponse:
    """Read the authenticated tutor's profile from Nhân's module (tutor_profiles/tutor_applications),
    log into tutor_ai_cv_generations, and return structured CV card data for PNG image rendering.
    """
    response.headers["Cache-Control"] = "private, no-store"
    user = auth.user

    if not user.is_tutor or user.active_role != "tutor":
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
    if not prof_res.is_success:
        raise HTTPException(503, "Không thể kiểm tra hồ sơ gia sư.")
    if prof_res.is_success:
        rows = prof_res.json()
        if isinstance(rows, list) and rows:
            profile_row = rows[0]

    if profile_row is None or profile_row.get("verification_status") != "verified":
        raise HTTPException(403, "Hồ sơ gia sư cần được xác minh trước khi tạo CV.")

    source_context = "profile_edit" if profile_row is not None else "onboarding"
    source_record = profile_row if profile_row is not None else app_row
    assert source_record is not None

    cv_card = build_tutor_cv_card(
        display_name=user.display_name,
        avatar_url=user.avatar_url,
        record=source_record,
        source_context=source_context,
    )

    _, model_name = gemini_config()
    reservation = await client.post(
        "/rest/v1/rpc/reserve_tutor_cv_generation", headers=headers,
        json={"p_profile_id": str(profile_row["id"]), "p_model_name": model_name,
              "p_prompt_version": PROMPT_VERSION,
              "p_raw_notes": f"{cv_card.institution} | {', '.join(cv_card.subjects)} | {cv_card.bio_summary}"[:4800],
              "p_input_context": {"subjects": cv_card.subjects, "grade_levels": cv_card.grade_levels_display}},
    )
    if reservation.status_code == 429:
        raise HTTPException(429, "Bạn đã dùng đủ 3 lượt tạo CV. Không thể tạo thêm.")
    if not reservation.is_success:
        # Fail closed: no Gemini call if the quota migration is missing or unavailable.
        raise HTTPException(503, "Chưa kiểm tra được số lượt tạo CV. Vui lòng thử lại sau.")
    slot = reservation.json()
    if not isinstance(slot, dict) or slot.get("layout_id") not in {"charcoal-sidebar", "blue-columns", "burgundy-header"}:
        raise HTTPException(503, "Chưa xác nhận được lượt tạo CV.")
    generation_id = UUID(slot["generation_id"])
    try:
        async with httpx.AsyncClient() as gemini_client:
            cv_card, model_name = await generate_cv_with_gemini(cv_card, gemini_client)
    except HTTPException as error:
        # Never release an attempted call: a timed-out provider may have consumed tokens.
        await client.patch("/rest/v1/tutor_ai_cv_generations", headers=headers,
            params={"id": f"eq.{generation_id}", "account_id": f"eq.{user.id}"},
            json={"status": "failed", "error_code": str(error.status_code)})
        raise
    completed = await client.patch(
        "/rest/v1/tutor_ai_cv_generations",
        headers=_user_headers(auth.access_token, {"Prefer": "return=representation"}),
        params={"id": f"eq.{generation_id}", "account_id": f"eq.{user.id}"},
        json={"generated_output": cv_card.model_dump(), "status": "succeeded"},
    )
    if not completed.is_success or not completed.json():
        raise HTTPException(503, "Chưa xác nhận được kết quả lưu CV.")

    return TutorCvImageResponse(
        generation_id=generation_id,
        layout_id=slot["layout_id"],
        used_generations=slot["used"],
        remaining_generations=slot["remaining"],
        status="ready",
        cv_card=cv_card,
        generated_at=datetime.now(timezone.utc),
        notice="Gemini đã biên tập nội dung từ hồ sơ gốc. Vui lòng kiểm tra CV trước khi chia sẻ.",
    )


@router.get("/tutor-cv/quota")
async def read_cv_quota(request: Request, auth: Authenticated, response: Response):
    response.headers["Cache-Control"] = "private, no-store"
    if not auth.user.is_tutor or auth.user.active_role != "tutor":
        raise HTTPException(403, "Yêu cầu chế độ Gia sư.")
    result = await request.app.state.supabase.get("/rest/v1/tutor_ai_cv_generations",
        headers=_user_headers(auth.access_token),
        params={"account_id": f"eq.{auth.user.id}", "input_context->>quota_policy": "eq.three-templates-v1",
                "select": "id,status,input_context,generated_output", "order": "created_at.asc"})
    if not result.is_success or not isinstance(result.json(), list):
        raise HTTPException(503, "Chưa tải được số lượt tạo CV.")
    rows = result.json()
    latest = next((row for row in reversed(rows) if row.get("status") == "succeeded" and row.get("generated_output")), None)
    return {"used": len(rows), "remaining": max(0, 3-len(rows)), "limit": 3,
            "latest_cv": latest["generated_output"] if latest else None,
            "latest_layout": latest["input_context"].get("layout_id") if latest else None}
