"""UC-23 Verified Rating, Review & Featured Tutor service."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import re
from typing import Any
from uuid import NAMESPACE_URL, UUID, uuid5

from fastapi import HTTPException, Request

from dependencies.auth import AuthContext
from schemas.reviews import (
    EngagementReviewContextResponse,
    ReviewLifecycleState,
    SavedTutorReviewRecord,
    TutorReviewMutationResponse,
    TutorReviewWriteRequest,
)
from services.notifications import enqueue_notification
from services.supabase_client import user_rest_get, user_rpc


_REVIEWER_ROLE_PREFIXES: dict[tuple[str, str], str] = {
    ("phụ", "huynh"): "Phụ huynh",
    ("học", "viên"): "Học viên",
    ("học", "sinh"): "Học sinh",
    ("người", "học"): "Người học",
}

_MASKED_ROLE_PATTERNS: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"^phụ\s+h\*\*\*(\s|$)", re.IGNORECASE), r"Phụ huynh\1"),
    (re.compile(r"^học\s+v\*\*\*(\s|$)", re.IGNORECASE), r"Học viên\1"),
    (re.compile(r"^học\s+s\*\*\*(\s|$)", re.IGNORECASE), r"Học sinh\1"),
    (re.compile(r"^người\s+h\*\*\*(\s|$)", re.IGNORECASE), r"Người học\1"),
)


def normalize_masked_reviewer_name(masked_name: str | None) -> str:
    clean = " ".join(str(masked_name or "").strip().split())
    if not clean:
        return "Người học"
    for pattern, repl in _MASKED_ROLE_PATTERNS:
        updated = pattern.sub(repl, clean, count=1)
        if updated != clean:
            return updated
    return clean


def mask_reviewer_display_name(display_name: str | None) -> str:
    parts = [p for p in str(display_name or "").strip().split() if p]
    if not parts:
        return "Người học"
    if len(parts) == 1:
        return f"{parts[0][0]}***"
    if len(parts) >= 2 and (parts[0].lower(), parts[1].lower()) in _REVIEWER_ROLE_PREFIXES:
        prefix = f"{parts[0]} {parts[1]}"
        if len(parts) == 2:
            return prefix
        return " ".join([prefix, *[f"{p[0]}***" for p in parts[2:]]])
    return " ".join([parts[0], *[f"{p[0]}***" for p in parts[1:]]])


def _parse_iso(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        if dt.tzinfo is None:
            return dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


def compute_review_lifecycle_state(
    *,
    engagement_status: str,
    assigned_at: str | None,
    review: dict[str, Any] | None,
    now: datetime | None = None,
) -> tuple[ReviewLifecycleState, str | None]:
    current = now or datetime.now(timezone.utc)
    assigned_dt = _parse_iso(assigned_at)
    review_deadline_dt = assigned_dt + timedelta(days=30) if assigned_dt else None
    review_deadline_iso = review_deadline_dt.isoformat() if review_deadline_dt else None

    if engagement_status == "cancelled" or (review and bool(review.get("is_revoked"))):
        return "revoked", review_deadline_iso

    if engagement_status == "disputed":
        return "locked_disputed", review_deadline_iso

    if engagement_status != "assigned" or assigned_dt is None:
        return "not_assigned", review_deadline_iso

    if review:
        edit_deadline_dt = _parse_iso(review.get("edit_deadline_at"))
        if edit_deadline_dt and current <= edit_deadline_dt:
            return "submitted_editable", review_deadline_iso
        return "locked_7d", review_deadline_iso

    if review_deadline_dt and current > review_deadline_dt:
        return "expired_30d", review_deadline_iso

    return "eligible", review_deadline_iso


def _to_saved_review(row: dict[str, Any]) -> SavedTutorReviewRecord:
    return SavedTutorReviewRecord(
        id=str(row["id"]),
        engagement_id=str(row["engagement_id"]),
        tutor_profile_id=str(row["tutor_profile_id"]),
        stars=int(row["stars"]),
        comment=row.get("comment"),
        created_at=str(row["created_at"]),
        updated_at=str(row["updated_at"]),
        edit_deadline_at=str(row["edit_deadline_at"]),
        is_edited=bool(row.get("is_edited", False)),
        is_revoked=bool(row.get("is_revoked", False)),
        revoked_at=str(row["revoked_at"]) if row.get("revoked_at") else None,
    )


async def get_engagement_review_context(
    request: Request,
    context: AuthContext,
    engagement_id: UUID,
) -> EngagementReviewContextResponse:
    if context.user.is_admin:
        raise HTTPException(403, "Chỉ người học sở hữu lớp mới có quyền truy cập trang đánh giá gia sư.")

    eng_rows = await user_rest_get(
        request,
        context.access_token,
        "class_engagements",
        {"id": f"eq.{engagement_id}", "limit": "1"},
    )
    if not eng_rows:
        raise HTTPException(403, "Chỉ người học sở hữu lớp mới có quyền truy cập trang đánh giá gia sư.")

    ce = eng_rows[0]
    if str(ce.get("learner_id")) != str(context.user.id):
        raise HTTPException(403, "Chỉ người học sở hữu lớp mới có quyền đánh giá gia sư.")

    tr_id = str(ce.get("tuition_request_id") or "")
    class_code = f"REQ-{tr_id[:6].upper()}"
    tr_rows = await user_rest_get(
        request,
        context.access_token,
        "tuition_requests",
        {"id": f"eq.{tr_id}", "select": "id,title,subject,grade", "limit": "1"},
    )
    tr = tr_rows[0] if tr_rows else {}

    tutor_id = str(ce.get("tutor_id") or "")
    tutor_name = "Gia sư đã xác minh"
    tutor_profile_id: str | None = None
    try:
        pub_rows = await user_rest_get(
            request,
            context.access_token,
            "public_tutors",
            {"account_id": f"eq.{tutor_id}", "select": "profile_id,display_name", "limit": "1"},
        )
        if pub_rows:
            tutor_profile_id = str(pub_rows[0].get("profile_id") or "") or None
            if pub_rows[0].get("display_name"):
                tutor_name = str(pub_rows[0]["display_name"]).strip()
    except Exception:
        pass

    rev_rows = await user_rest_get(
        request,
        context.access_token,
        "tutor_reviews",
        {"engagement_id": f"eq.{engagement_id}", "limit": "1"},
    )
    rev = rev_rows[0] if rev_rows else None
    if rev and not tutor_profile_id and rev.get("tutor_profile_id"):
        tutor_profile_id = str(rev["tutor_profile_id"])

    review_state, review_deadline_at = compute_review_lifecycle_state(
        engagement_status=str(ce.get("status") or ""),
        assigned_at=str(ce.get("assigned_at") or "") or None,
        review=rev,
    )

    return EngagementReviewContextResponse(
        engagement_id=str(ce["id"]),
        class_code=class_code,
        class_title=str(tr.get("title") or f"Lớp học {class_code}"),
        subject=str(tr.get("subject") or ""),
        grade=str(tr.get("grade") or ""),
        engagement_status=str(ce.get("status") or ""),
        tutor_name=tutor_name,
        tutor_profile_id=tutor_profile_id,
        assigned_at=str(ce["assigned_at"]) if ce.get("assigned_at") else None,
        review_deadline_at=review_deadline_at,
        masked_preview_name=mask_reviewer_display_name(context.user.display_name),
        review_state=review_state,
        review=_to_saved_review(rev) if rev else None,
    )


def _translate_review_rpc_error(exc: HTTPException) -> HTTPException:
    detail = str(exc.detail or "")
    if "REVIEW_FORBIDDEN" in detail:
        return HTTPException(403, "Chỉ người học sở hữu lớp mới có quyền gửi hoặc chỉnh sửa đánh giá.")
    if "REVIEW_REVOKED_CANCELLED" in detail:
        return HTTPException(409, "Lớp học đã bị hủy nên quyền gửi và chỉnh sửa đánh giá đã bị thu hồi.")
    if "REVIEW_DISPUTED" in detail:
        return HTTPException(409, "Lớp học đang xử lý tranh chấp nên tạm khóa thao tác đánh giá.")
    if "REVIEW_NOT_ASSIGNED" in detail:
        return HTTPException(409, "Đánh giá chỉ mở sau khi lớp học hoàn tất giao nhận chính thức.")
    if "REVIEW_WINDOW_EXPIRED" in detail:
        return HTTPException(409, "Đã quá thời hạn 30 ngày kể từ ngày nhận lớp thành công.")
    if "REVIEW_EDIT_WINDOW_EXPIRED" in detail:
        return HTTPException(409, "Đã hết thời hạn 7 ngày chỉnh sửa đánh giá.")
    if "REVIEW_ALREADY_EXISTS" in detail:
        return HTTPException(409, "Bạn đã gửi đánh giá cho lớp học này.")
    if "REVIEW_INVALID_STARS" in detail:
        return HTTPException(422, "Vui lòng chọn số sao đánh giá từ 1 đến 5.")
    if "REVIEW_COMMENT_TOO_LONG" in detail:
        return HTTPException(422, "Nhận xét không được vượt quá 1.000 ký tự.")
    return exc


async def submit_engagement_review(
    request: Request,
    context: AuthContext,
    engagement_id: UUID,
    payload: TutorReviewWriteRequest,
) -> TutorReviewMutationResponse:
    if context.user.is_admin:
        raise HTTPException(403, "Chỉ người học sở hữu lớp mới có quyền gửi đánh giá gia sư.")

    try:
        result = await user_rpc(
            request,
            context.access_token,
            "submit_tutor_review",
            {
                "p_engagement_id": str(engagement_id),
                "p_stars": payload.stars,
                "p_comment": payload.comment,
            },
        )
    except HTTPException as exc:
        raise _translate_review_rpc_error(exc) from exc

    if not isinstance(result, dict):
        raise HTTPException(503, "Không nhận được phản hồi hợp lệ khi gửi đánh giá.")

    tutor_id = str(result.get("tutor_id") or "")
    tutor_profile_id = str(result.get("tutor_profile_id") or "")
    if tutor_id:
        await enqueue_notification(
            request,
            source_event_type="tutor_review_submitted",
            source_event_id=str(result["id"]),
            recipient_id=tutor_id,
            recipient_email="",
            template_key="tutor_review_submitted",
            body_context={"tutor_profile_id": tutor_profile_id},
            in_app_only=True,
        )

    return TutorReviewMutationResponse(
        review=_to_saved_review(result),
        rating_avg=float(result["rating_avg"]) if result.get("rating_avg") is not None else None,
        rating_count=int(result.get("rating_count") or 0),
        is_featured_tutor=bool(result.get("is_featured_tutor", False)),
    )


async def update_engagement_review(
    request: Request,
    context: AuthContext,
    review_id: UUID,
    payload: TutorReviewWriteRequest,
) -> TutorReviewMutationResponse:
    if context.user.is_admin:
        raise HTTPException(403, "Chỉ người học sở hữu lớp mới có quyền chỉnh sửa đánh giá.")

    try:
        result = await user_rpc(
            request,
            context.access_token,
            "update_tutor_review",
            {
                "p_review_id": str(review_id),
                "p_stars": payload.stars,
                "p_comment": payload.comment,
            },
        )
    except HTTPException as exc:
        raise _translate_review_rpc_error(exc) from exc

    if not isinstance(result, dict):
        raise HTTPException(503, "Không nhận được phản hồi hợp lệ khi cập nhật đánh giá.")

    tutor_id = str(result.get("tutor_id") or "")
    tutor_profile_id = str(result.get("tutor_profile_id") or "")
    if tutor_id:
        await enqueue_notification(
            request,
            source_event_type="tutor_review_updated",
            source_event_id=str(
                uuid5(
                    NAMESPACE_URL,
                    f"tutor_review_updated:{result['id']}:{result.get('updated_at', '')}",
                )
            ),
            recipient_id=tutor_id,
            recipient_email="",
            template_key="tutor_review_updated",
            body_context={"tutor_profile_id": tutor_profile_id},
            in_app_only=True,
        )

    return TutorReviewMutationResponse(
        review=_to_saved_review(result),
        rating_avg=float(result["rating_avg"]) if result.get("rating_avg") is not None else None,
        rating_count=int(result.get("rating_count") or 0),
        is_featured_tutor=bool(result.get("is_featured_tutor", False)),
    )
