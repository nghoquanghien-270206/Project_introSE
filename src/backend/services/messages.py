"""UC-20 Direct In-App Messaging service (participant-only, NFR-11 Admin exclusion)."""

from __future__ import annotations

import asyncio
from typing import Any
from uuid import UUID

from fastapi import HTTPException, Request

from dependencies.auth import AuthContext
from schemas.messages import (
    ChatState,
    ClassMessageItem,
    MessageThreadDetailResponse,
    MessageThreadListResponse,
    MessageThreadSummary,
    SendClassMessageRequest,
    SendClassMessageResponse,
    ThreadPreferenceRequest,
    ThreadPreferenceResponse,
)
from services.notifications import enqueue_notification
from services.privileged_supabase import privileged_client
from services.supabase_client import user_rest_get, user_rpc


def _require_non_admin_participant(context: AuthContext) -> None:
    if context.user.is_admin:
        raise HTTPException(
            status_code=403,
            detail="Quản trị viên không có quyền truy cập nội dung tin nhắn riêng tư giữa Người học và Gia sư.",
        )


def _derive_chat_state(status: str) -> tuple[ChatState, str]:
    if status == "assigned":
        return "active", "Đã giao lớp · Đang mở chat"
    if status == "cancelled":
        return "cancelled_deleted", "Lớp đã hủy · Đã xóa chat"
    if status == "disputed":
        return "locked_disputed", "Đang xử lý tranh chấp · Tạm khóa gửi tin"
    return "locked_before_fee", "Chờ hoàn tất đóng phí giao lớp"


def _class_code(tuition_request_id: str) -> str:
    return f"REQ-{str(tuition_request_id)[:6].upper()}"


async def _resolve_counterpart_names(
    request: Request,
    context: AuthContext,
    user_ids: list[str],
    *,
    is_tutor_mode: bool,
) -> dict[str, str]:
    unique_ids = sorted({uid for uid in user_ids if uid})
    if not unique_ids:
        return {}

    names: dict[str, str] = {}
    if not is_tutor_mode:
        # Learner looking up Verified Tutors -> public_tutor_identities is readable via user JWT
        try:
            rows = await user_rest_get(
                request,
                context.access_token,
                "public_tutor_identities",
                {"id": f"in.({','.join(unique_ids)})", "select": "id,display_name"},
            )
            for row in rows:
                if row.get("id") and row.get("display_name"):
                    names[str(row["id"])] = str(row["display_name"]).strip()
        except Exception:
            pass

    missing = [uid for uid in unique_ids if uid not in names]
    if missing:
        try:
            async with privileged_client(request) as priv:
                res = await priv.get(
                    "/rest/v1/profiles",
                    params={"id": f"in.({','.join(missing)})", "select": "id,display_name"},
                )
                if res.is_success and isinstance(res.json(), list):
                    for row in res.json():
                        if row.get("id") and row.get("display_name"):
                            names[str(row["id"])] = str(row["display_name"]).strip()
        except Exception:
            pass
    return names


async def _load_request_metadata(
    request: Request,
    context: AuthContext,
    request_ids: list[str],
) -> dict[str, dict[str, Any]]:
    unique_ids = sorted({rid for rid in request_ids if rid})
    if not unique_ids:
        return {}
    meta: dict[str, dict[str, Any]] = {}
    try:
        rows = await user_rest_get(
            request,
            context.access_token,
            "tuition_requests",
            {"id": f"in.({','.join(unique_ids)})", "select": "id,title,subject"},
        )
        for row in rows:
            if row.get("id"):
                meta[str(row["id"])] = row
    except Exception:
        pass
    missing = [rid for rid in unique_ids if rid not in meta]
    if missing:
        try:
            async with privileged_client(request) as priv:
                res = await priv.get(
                    "/rest/v1/tuition_requests",
                    params={"id": f"in.({','.join(missing)})", "select": "id,title,subject"},
                )
                if res.is_success and isinstance(res.json(), list):
                    for row in res.json():
                        if row.get("id"):
                            meta[str(row["id"])] = row
        except Exception:
            pass
    return meta


def _build_thread_summary(
    ce: dict[str, Any],
    *,
    is_tutor_mode: bool,
    conv: dict[str, Any] | None,
    req_meta: dict[str, Any],
    counterpart_name: str,
    last_preview: str | None,
) -> MessageThreadSummary:
    status = str(ce.get("status") or "")
    chat_state, status_label = _derive_chat_state(status)
    allow_conv = chat_state in ("active", "locked_disputed")
    conv_id = str(conv["id"]) if (allow_conv and conv and conv.get("id")) else None
    last_msg_at = str(conv["last_message_at"]) if (allow_conv and conv and conv.get("last_message_at")) else None
    inbox = conv if conv_id and conv else {}
    preview = last_preview if allow_conv else None
    updated_at = last_msg_at or str(ce.get("updated_at") or ce.get("created_at") or "")
    tr_id = str(ce.get("tuition_request_id") or ce.get("id") or "")
    return MessageThreadSummary(
        engagement_id=str(ce["id"]),
        conversation_id=conv_id,
        class_code=_class_code(tr_id),
        class_title=str(req_meta.get("title") or f"Lớp học {_class_code(tr_id)}"),
        subject=str(req_meta.get("subject") or ""),
        engagement_status=status,
        chat_state=chat_state,
        status_label=status_label,
        counterpart_name=counterpart_name or ("Người học" if is_tutor_mode else "Gia sư đã xác minh"),
        counterpart_role_label="Người học" if is_tutor_mode else "Gia sư đã xác minh",
        last_message_preview=preview,
        last_message_at=last_msg_at,
        updated_at=updated_at,
        unread_count=inbox.get("unread_count", 0),
        is_pinned=inbox.get("is_pinned", False),
        is_muted=inbox.get("is_muted", False),
        counterpart_public_tutor_profile_id=(
            None if is_tutor_mode else inbox.get("counterpart_public_tutor_profile_id")
        ),
    )


async def list_message_threads(
    request: Request,
    context: AuthContext,
) -> MessageThreadListResponse:
    _require_non_admin_participant(context)
    is_tutor_mode = context.user.active_role == "tutor"
    if is_tutor_mode and not context.user.is_tutor:
        raise HTTPException(403, "Yêu cầu tài khoản gia sư đã được xác minh.")

    role_col = "tutor_id" if is_tutor_mode else "learner_id"
    engagements = await user_rest_get(
        request,
        context.access_token,
        "class_engagements",
        {role_col: f"eq.{context.user.id}", "order": "updated_at.desc"},
    )
    if not engagements:
        return MessageThreadListResponse(role="tutor" if is_tutor_mode else "learner", items=[])

    eng_ids = [str(ce["id"]) for ce in engagements]
    counterpart_col = "learner_id" if is_tutor_mode else "tutor_id"
    convs, counterpart_names, req_meta_map = await asyncio.gather(
        user_rest_get(
            request,
            context.access_token,
            "class_message_inbox",
            {"engagement_id": f"in.({','.join(eng_ids)})"},
        ),
        _resolve_counterpart_names(
            request,
            context,
            [str(ce.get(counterpart_col) or "") for ce in engagements],
            is_tutor_mode=is_tutor_mode,
        ),
        _load_request_metadata(
            request,
            context,
            [str(ce.get("tuition_request_id") or "") for ce in engagements],
        ),
    )
    conv_by_eng = {str(c["engagement_id"]): c for c in convs if c.get("engagement_id")}

    items: list[MessageThreadSummary] = []
    for ce in engagements:
        conv = conv_by_eng.get(str(ce["id"]))
        if conv and conv["is_hidden"]:
            continue
        items.append(
            _build_thread_summary(
                ce,
                is_tutor_mode=is_tutor_mode,
                conv=conv,
                req_meta=req_meta_map.get(str(ce.get("tuition_request_id") or ""), {}),
                counterpart_name=counterpart_names.get(str(ce.get(counterpart_col) or ""), ""),
                last_preview=conv.get("last_message_preview") if conv else None,
            )
        )

    items.sort(key=lambda item: (item.is_pinned, item.updated_at, item.engagement_id), reverse=True)
    return MessageThreadListResponse(
        role="tutor" if is_tutor_mode else "learner",
        items=items,
        total_unread_count=sum(item.unread_count for item in items),
    )


async def get_message_thread_detail(
    request: Request,
    context: AuthContext,
    engagement_id: UUID,
) -> MessageThreadDetailResponse:
    _require_non_admin_participant(context)
    eng_rows = await user_rest_get(
        request,
        context.access_token,
        "class_engagements",
        {"id": f"eq.{engagement_id}", "limit": "1"},
    )
    if not eng_rows:
        raise HTTPException(403, "Bạn không có quyền truy cập cuộc trò chuyện của lớp học này.")

    ce = eng_rows[0]
    uid = str(context.user.id)
    if uid not in (str(ce.get("learner_id")), str(ce.get("tutor_id"))):
        raise HTTPException(403, "Bạn không có quyền truy cập cuộc trò chuyện của lớp học này.")

    is_tutor_view = uid == str(ce.get("tutor_id"))
    counterpart_id = str(ce.get("learner_id") if is_tutor_view else ce.get("tutor_id"))
    counterpart_names = await _resolve_counterpart_names(
        request, context, [counterpart_id], is_tutor_mode=is_tutor_view
    )
    counterpart_name = counterpart_names.get(
        counterpart_id, "Người học" if is_tutor_view else "Gia sư đã xác minh"
    )
    req_meta_map = await _load_request_metadata(
        request, context, [str(ce.get("tuition_request_id") or "")]
    )

    conv_rows = await user_rest_get(
        request,
        context.access_token,
        "class_message_inbox",
        {"engagement_id": f"eq.{engagement_id}", "limit": "1"},
    )
    conv = conv_rows[0] if conv_rows else None
    chat_state, _ = _derive_chat_state(str(ce.get("status") or ""))

    messages: list[ClassMessageItem] = []
    if conv and chat_state in ("active", "locked_disputed"):
        # Seek by the same ordinal used by read receipts, not timestamp or
        # offset. Never silently display only the first PostgREST page.
        after = 0
        raw_msgs = []
        while True:
            page = await user_rest_get(
                request,
                context.access_token,
                "class_messages",
                {
                    "conversation_id": f"eq.{conv['id']}",
                    "message_seq": f"gt.{after}",
                    "order": "message_seq.asc",
                    "limit": "500",
                },
            )
            raw_msgs.extend(page)
            if len(page) < 500:
                break
            after = page[-1]["message_seq"]
        for m in raw_msgs:
            is_mine = str(m.get("sender_id")) == uid
            messages.append(
                ClassMessageItem(
                    id=str(m["id"]),
                    conversation_id=str(m["conversation_id"]),
                    sender_id=str(m["sender_id"]),
                    is_mine=is_mine,
                    sender_name="Bạn" if is_mine else counterpart_name,
                    body=str(m["body"]),
                    client_message_id=str(m["client_message_id"]),
                    created_at=str(m["created_at"]),
                )
            )

    last_preview = messages[-1].body if messages else None
    summary = _build_thread_summary(
        ce,
        is_tutor_mode=is_tutor_view,
        conv=conv,
        req_meta=req_meta_map.get(str(ce.get("tuition_request_id") or ""), {}),
        counterpart_name=counterpart_name,
        last_preview=last_preview,
    )
    return MessageThreadDetailResponse(thread=summary, messages=messages)


async def send_message_to_thread(
    request: Request,
    context: AuthContext,
    engagement_id: UUID,
    payload: SendClassMessageRequest,
) -> SendClassMessageResponse:
    _require_non_admin_participant(context)
    try:
        result = await user_rpc(
            request,
            context.access_token,
            "send_class_message",
            {
                "p_engagement_id": str(engagement_id),
                "p_body": payload.body,
                "p_client_message_id": str(payload.client_message_id),
            },
        )
    except HTTPException as exc:
        detail = str(exc.detail or "")
        if "CHAT_ADMIN_FORBIDDEN" in detail or "CHAT_FORBIDDEN" in detail:
            raise HTTPException(
                403,
                "Chỉ Người học và Gia sư của lớp học mới có quyền gửi tin nhắn.",
            ) from exc
        if "CHAT_CANCELLED" in detail:
            raise HTTPException(
                409,
                "Cuộc trò chuyện đã bị hủy và toàn bộ lịch sử tin nhắn đã được xóa.",
            ) from exc
        if "CHAT_DISPUTED" in detail:
            raise HTTPException(
                409,
                "Lớp học đang trong quá trình xử lý tranh chấp nên tạm khóa gửi tin nhắn mới.",
            ) from exc
        if "CHAT_LOCKED_BEFORE_FEE" in detail:
            raise HTTPException(
                409,
                "Kênh nhắn tin trực tiếp chỉ mở sau khi hoàn tất đóng phí và giao nhận lớp thành công.",
            ) from exc
        if "CHAT_INVALID_BODY" in detail:
            raise HTTPException(
                422,
                "Vui lòng nhập nội dung văn bản từ 1 đến 2.000 ký tự. Hệ thống chỉ hỗ trợ nhắn tin văn bản.",
            ) from exc
        raise

    if not isinstance(result, dict):
        raise HTTPException(503, "Không nhận được phản hồi hợp lệ khi gửi tin nhắn.")

    idempotent_replay = bool(result.get("idempotent_replay", False))
    recipient_id = str(result.get("recipient_id") or "").strip()
    sender_id = str(result.get("sender_id") or context.user.id)

    # PA5-CHAT-01: In-app-only notification (NEVER send message text to email)
    if not idempotent_replay and recipient_id:
        recipient_role = "learner" if context.user.active_role == "tutor" else "tutor"
        await enqueue_notification(
            request,
            source_event_type="direct_message_received",
            source_event_id=str(result["id"]),
            recipient_id=recipient_id,
            recipient_email="",
            template_key="direct_message_received",
            body_context={
                "engagement_id": str(engagement_id),
                "recipient_role": recipient_role,
            },
            in_app_only=True,
        )

    return SendClassMessageResponse(
        message=ClassMessageItem(
            id=str(result["id"]),
            conversation_id=str(result["conversation_id"]),
            sender_id=sender_id,
            is_mine=True,
            sender_name="Bạn",
            body=str(result["body"]),
            client_message_id=str(result["client_message_id"]),
            created_at=str(result["created_at"]),
        ),
        idempotent_replay=idempotent_replay,
    )


async def _set_chat_state(
    request: Request,
    context: AuthContext,
    engagement_id: UUID,
    action: str,
    message_id: UUID | None,
) -> None:
    _require_non_admin_participant(context)
    result = await user_rpc(
        request, context.access_token, "set_class_chat_preference",
        {
            "p_engagement_id": str(engagement_id),
            "p_action": action,
            "p_message_id": str(message_id) if message_id else None,
        },
    )
    if not isinstance(result, dict) or result.get("ok") is not True:
        raise HTTPException(503, "Không thể cập nhật cuộc trò chuyện lúc này.")


async def update_thread_preference(
    request: Request,
    context: AuthContext,
    engagement_id: UUID,
    payload: ThreadPreferenceRequest,
) -> ThreadPreferenceResponse:
    await _set_chat_state(request, context, engagement_id, payload.action, payload.last_read_message_id)
    inbox = await list_message_threads(request, context)
    return ThreadPreferenceResponse(
        thread=next((t for t in inbox.items if t.engagement_id == str(engagement_id)), None),
        total_unread_count=inbox.total_unread_count,
    )


async def hide_own_message(
    request: Request, context: AuthContext, engagement_id: UUID, message_id: UUID,
) -> None:
    # The caller's JWT is the only source of identity; the RPC verifies both
    # participation and sender ownership in the same transaction.
    await _set_chat_state(request, context, engagement_id, "hide_message", message_id)
