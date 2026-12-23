"""Pydantic schemas for UC-20 Direct In-App Messaging."""

from __future__ import annotations

from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

ChatState = Literal["active", "locked_before_fee", "locked_disputed", "cancelled_deleted"]


class MessageThreadSummary(BaseModel):
    engagement_id: str
    conversation_id: str | None = None
    class_code: str
    class_title: str
    subject: str = ""
    engagement_status: str
    chat_state: ChatState
    status_label: str
    counterpart_name: str
    counterpart_role_label: str
    last_message_preview: str | None = None
    last_message_at: str | None = None
    updated_at: str
    unread_count: int = Field(default=0, ge=0)
    is_pinned: bool = False
    is_muted: bool = False
    counterpart_public_tutor_profile_id: str | None = None


class MessageThreadListResponse(BaseModel):
    role: Literal["learner", "tutor"]
    items: list[MessageThreadSummary]
    total_unread_count: int = Field(default=0, ge=0)


class ThreadPreferenceRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action: Literal["mark_read", "mark_unread", "pin", "unpin", "mute", "unmute", "hide"]
    last_read_message_id: UUID | None = None

    @model_validator(mode="after")
    def require_visible_cursor_for_read(self) -> ThreadPreferenceRequest:
        if (self.action == "mark_read") != (self.last_read_message_id is not None):
            raise ValueError("Chỉ thao tác đánh dấu đã đọc cần mã tin nhắn cuối cùng đã xem.")
        return self


class ThreadPreferenceResponse(BaseModel):
    thread: MessageThreadSummary | None
    total_unread_count: int = Field(ge=0)


class ClassMessageItem(BaseModel):
    id: str
    conversation_id: str
    sender_id: str
    is_mine: bool
    sender_name: str
    body: str
    client_message_id: str
    created_at: str


class MessageThreadDetailResponse(BaseModel):
    thread: MessageThreadSummary
    messages: list[ClassMessageItem]


class SendClassMessageRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    body: str = Field(..., min_length=1, max_length=4000)
    client_message_id: UUID

    @field_validator("body")
    @classmethod
    def validate_text_body(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed or len(trimmed) > 2000:
            raise ValueError(
                "Vui lòng nhập nội dung văn bản từ 1 đến 2.000 ký tự. Hệ thống chỉ hỗ trợ nhắn tin văn bản."
            )
        return trimmed


class SendClassMessageResponse(BaseModel):
    message: ClassMessageItem
    idempotent_replay: bool = False
