"""AI Smart Search Assistant (UC-24) and Tutor Bio Draft (UC-25) endpoints."""

from fastapi import APIRouter, HTTPException, Response

from dependencies.auth import CurrentAccount
from schemas.ai_assistant import (
    TutorBioDraftRequest,
    TutorBioDraftResponse,
    TutorSearchChatRequest,
    TutorSearchChatResponse,
)
from services.ai_assistant import (
    PII_PHONE_PATTERN,
    extract_search_criteria,
    generate_tutor_bio_draft,
)

router = APIRouter(prefix="/api/ai", tags=["AI Assistant"])


@router.post("/tutor-search", response_model=TutorSearchChatResponse)
async def ai_tutor_search(
    payload: TutorSearchChatRequest, response: Response
) -> TutorSearchChatResponse:
    """Interpret natural-language tutor search request and return verified tutor matches."""
    response.headers["Cache-Control"] = "private, no-store"

    clean_message = payload.message.strip()
    if PII_PHONE_PATTERN.search(clean_message):
        return TutorSearchChatResponse(
            status="clarify",
            reply="Vui lòng không nhập số điện thoại hoặc thông tin liên hệ cá nhân. Bạn chỉ cần mô tả môn học, lớp và khu vực mong muốn.",
            criteria=[],
            tutors=[],
        )

    criteria, tutors = extract_search_criteria(clean_message)

    if not criteria:
        return TutorSearchChatResponse(
            status="clarify",
            reply="Bạn cho mình biết thêm môn học và khối lớp (ví dụ: Toán lớp 9, Tiếng Anh lớp 6) để mình tìm gia sư chính xác hơn nhé.",
            criteria=["Cần làm rõ môn học / khối lớp"],
            tutors=[],
        )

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


@router.post("/tutor-bio/draft", response_model=TutorBioDraftResponse)
async def ai_tutor_bio_draft(
    payload: TutorBioDraftRequest, user: CurrentAccount, response: Response
) -> TutorBioDraftResponse:
    """Draft an editable plain-text tutor bio from self-declared notes without saving to the profile."""
    response.headers["Cache-Control"] = "private, no-store"
    try:
        return generate_tutor_bio_draft(
            major=payload.major,
            subjects=payload.subjects,
            notes=payload.notes,
        )
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
