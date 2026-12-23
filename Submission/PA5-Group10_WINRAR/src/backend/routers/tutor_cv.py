"""Authenticated CV-only generation endpoint; no chatbot routes."""
from datetime import datetime, timezone
import asyncio
import os
import logging
from uuid import UUID
import httpx
from fastapi import APIRouter, HTTPException, Request, Response
from dependencies.auth import Authenticated
from schemas.tutor_cv import TutorCvImageResponse, TutorCvQuotaResponse
from services.tutor_cv import build_tutor_cv_card
from services.gemini_cv import PROMPT_VERSION, generate_cv_with_gemini, gemini_config
from services.privileged_supabase import privileged_client

router = APIRouter(prefix="/api/ai", tags=["Tutor CV"])

ALLOWED_CV_LAYOUTS = {"charcoal-sidebar", "blue-columns", "burgundy-header"}
SUCCEEDED_STATUSES = {"succeeded", "applied"}
logger = logging.getLogger(__name__)


def _user_headers(token: str, extra: dict[str, str] | None = None) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}", **(extra or {})}


async def _load_verified_tutor_profile(
    client: httpx.AsyncClient, headers: dict[str, str], user_id: UUID
) -> dict:
    try:
        prof_res = await client.get(
            "/rest/v1/tutor_profiles",
            headers=headers,
            params={"account_id": f"eq.{user_id}", "select": "*", "limit": "1"},
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không thể kiểm tra hồ sơ gia sư.") from error
    if not prof_res.is_success:
        raise HTTPException(503, "Không thể kiểm tra hồ sơ gia sư.")
    rows = prof_res.json()
    profile_row = rows[0] if isinstance(rows, list) and rows else None
    if profile_row is None or profile_row.get("verification_status") != "verified":
        raise HTTPException(403, "Hồ sơ gia sư cần được xác minh trước khi tạo CV.")
    return profile_row


async def _mark_generation_failed(
    request: Request,
    generation_id: UUID,
    user_id: UUID,
    error_code: str,
) -> None:
    try:
        async with privileged_client(request) as client:
            result = await client.patch(
                "/rest/v1/tutor_ai_cv_generations",
                headers={"Prefer": "return=representation"},
                params={"id": f"eq.{generation_id}", "account_id": f"eq.{user_id}", "status": "eq.pending"},
                json={"status": "failed", "error_code": error_code},
            )
            if not result.is_success:
                logger.warning("Could not mark CV generation %s failed: HTTP %s", generation_id, result.status_code)
    except (httpx.RequestError, HTTPException) as error:
        logger.warning("Could not mark CV generation %s failed: %s", generation_id, error)


@router.post("/tutor-cv/generate", response_model=TutorCvImageResponse)
async def generate_tutor_cv_image_data(
    request: Request, auth: Authenticated, response: Response
) -> TutorCvImageResponse:
    """Read the authenticated verified tutor's approved profile (tutor_profiles),
    reserve a slot, call Gemini, persist succeeded output, and never consume quota on failed calls.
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
    profile_row = await _load_verified_tutor_profile(client, headers, user.id)
    if getattr(request.app.state, "supabase_privileged", None) is None:
        if not os.getenv("SUPABASE_URL", "").strip() or not os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip():
            raise HTTPException(
                503,
                "Dịch vụ lưu kết quả CV tạm thời chưa sẵn sàng do chưa cấu hình khóa dịch vụ máy chủ (SUPABASE_SERVICE_ROLE_KEY). Vui lòng thử lại sau.",
            )

    cv_card = build_tutor_cv_card(
        display_name=user.display_name,
        avatar_url=user.avatar_url,
        record=profile_row,
        source_context="profile_edit",
    )

    _, model_name = gemini_config()
    try:
        reservation = await client.post(
            "/rest/v1/rpc/reserve_tutor_cv_generation",
            headers=headers,
            json={
                "p_profile_id": str(profile_row["id"]),
                "p_model_name": model_name,
                "p_prompt_version": PROMPT_VERSION,
                "p_raw_notes": f"{cv_card.institution} | {', '.join(cv_card.subjects)} | {cv_card.bio_summary}"[:4800],
                "p_input_context": {"subjects": cv_card.subjects, "grade_levels": cv_card.grade_levels_display},
            },
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Chưa kiểm tra được số lượt tạo CV. Vui lòng thử lại sau.") from error
    if reservation.status_code == 403:
        raise HTTPException(403, "Hồ sơ gia sư cần được xác minh trước khi tạo CV.")
    if reservation.status_code == 409:
        raise HTTPException(409, "Đang có yêu cầu tạo ảnh CV khác đang xử lý. Vui lòng đợi giây lát.")
    if reservation.status_code == 429:
        raise HTTPException(429, "Bạn đã dùng đủ 3 lượt tạo CV thành công. Không thể tạo thêm.")
    if not reservation.is_success:
        raise HTTPException(503, "Chưa kiểm tra được số lượt tạo CV. Vui lòng thử lại sau.")

    slot = reservation.json()
    if not isinstance(slot, dict) or slot.get("layout_id") not in ALLOWED_CV_LAYOUTS:
        raise HTTPException(503, "Chưa xác nhận được lượt tạo CV.")
    generation_id = UUID(slot["generation_id"])

    try:
        async with httpx.AsyncClient() as gemini_client:
            cv_card, model_name = await generate_cv_with_gemini(cv_card, gemini_client)
    except HTTPException as error:
        # Failed generations are marked 'failed' for audit only and never consume a successful quota slot.
        await _mark_generation_failed(request, generation_id, user.id, str(error.status_code))
        raise
    except asyncio.CancelledError:
        await asyncio.shield(_mark_generation_failed(request, generation_id, user.id, "499"))
        raise
    except Exception:
        await _mark_generation_failed(request, generation_id, user.id, "500")
        raise HTTPException(503, "Dịch vụ AI tạo CV tạm thời gặp sự cố. Lượt tạo của bạn không bị trừ.") from None

    try:
        async with privileged_client(request) as write_client:
            completed = await write_client.patch(
                "/rest/v1/tutor_ai_cv_generations",
                headers={"Prefer": "return=representation"},
                params={"id": f"eq.{generation_id}", "account_id": f"eq.{user.id}", "status": "eq.pending"},
                json={"generated_output": cv_card.model_dump(), "status": "succeeded", "model_name": model_name},
            )
    except httpx.RequestError as error:
        logger.warning("Could not confirm CV generation %s completion after network error: %s", generation_id, error)
        raise HTTPException(503, "Chưa xác nhận được kết quả lưu CV. Vui lòng tải lại để kiểm tra.") from error
    if not completed.is_success:
        await _mark_generation_failed(request, generation_id, user.id, "503")
        raise HTTPException(503, "Không thể lưu kết quả CV. Vui lòng kiểm tra lại số lượt.")
    if not completed.json():
        raise HTTPException(503, "Chưa xác nhận được kết quả lưu CV. Vui lòng tải lại để kiểm tra.")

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


@router.get("/tutor-cv/quota", response_model=TutorCvQuotaResponse)
async def read_cv_quota(request: Request, auth: Authenticated, response: Response):
    response.headers["Cache-Control"] = "private, no-store"
    if not auth.user.is_tutor or auth.user.active_role != "tutor":
        raise HTTPException(403, "Yêu cầu chế độ Gia sư.")

    client: httpx.AsyncClient = request.app.state.supabase
    headers = _user_headers(auth.access_token)
    await _load_verified_tutor_profile(client, headers, auth.user.id)

    try:
        result = await client.get(
            "/rest/v1/tutor_ai_cv_generations",
            headers=headers,
            params={
                "account_id": f"eq.{auth.user.id}",
                "input_context->>quota_policy": "eq.three-templates-v1",
                "status": "in.(succeeded,applied)",
                "select": "id,status,input_context,generated_output,created_at",
                "order": "created_at.asc",
            },
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Chưa tải được số lượt tạo CV.") from error
    if not result.is_success or not isinstance(result.json(), list):
        raise HTTPException(503, "Chưa tải được số lượt tạo CV.")

    rows = result.json()
    if any(row.get("status") not in SUCCEEDED_STATUSES or not isinstance(row.get("generated_output"), dict)
           or not isinstance(row.get("input_context"), dict)
           or row["input_context"].get("layout_id") not in ALLOWED_CV_LAYOUTS for row in rows):
        logger.error("Inconsistent successful CV generation row for account %s", auth.user.id)
        raise HTTPException(503, "Dữ liệu số lượt tạo CV chưa đồng bộ. Vui lòng thử lại sau.")
    succeeded_rows = rows
    used = min(3, len(succeeded_rows))
    generations = [
        {
            "generation_id": row.get("id"),
            "layout_id": (row.get("input_context") or {}).get("layout_id"),
            "cv_card": row.get("generated_output"),
            "created_at": row.get("created_at"),
        }
        for row in succeeded_rows
    ]
    latest = succeeded_rows[-1] if succeeded_rows else None
    return {
        "used": used,
        "remaining": max(0, 3 - used),
        "limit": 3,
        "latest_cv": latest["generated_output"] if latest else None,
        "latest_layout": (latest.get("input_context") or {}).get("layout_id") if latest else None,
        "generations": generations,
    }
