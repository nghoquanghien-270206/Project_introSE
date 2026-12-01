"""Strict MCP Tool Registry & 3-Zone Partitioned Executor (Guest & Learner only)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Any, Literal

import httpx

from dependencies.auth import AuthContext
from schemas.ai_assistant import (
    ApplicantGroupValue,
    GenderValue,
    LearnerStatusItem,
    McpToolManifestItem,
    TutorCard,
)
from services.ai_guardrails import (
    grade_matches_levels,
    normalize_grade,
    normalize_subject,
    sanitize_output_text,
    subject_matches_list,
)
from services.policy_catalogue import search_policy_catalogue

PUBLIC_TUTOR_SELECT = (
    "profile_id,display_name,avatar_url,approved_applicant_group,"
    "approved_gender,approved_subjects,approved_grade_levels"
)

ALLOWED_GENDERS: frozenset[str] = frozenset({"male", "female", "other", "prefer_not_to_say"})
ALLOWED_GROUPS: frozenset[str] = frozenset({"student", "professional"})

IDENTITY_ARGUMENT_KEYS = frozenset(
    {"user_id", "learner_id", "tutor_id", "account_id", "role", "is_admin", "is_tutor"}
)


class McpToolError(Exception):
    """Base error for MCP tool execution."""


class ToolNotAllowedError(McpToolError):
    """Raised when an unknown or Tutor/Admin-scoped tool is requested."""


class ParameterInjectionError(McpToolError):
    """Raised when unexpected or identity-override arguments are passed."""


class AuthRequiredError(McpToolError):
    """Raised when a Guest calls a Zone B Learner-scoped tool."""


class LearnerRoleRequiredError(McpToolError):
    """Raised when a non-Learner (Tutor Mode / Admin) calls a Zone B tool."""


class DownstreamServiceError(McpToolError):
    """Raised when Supabase PostgREST fails or returns invalid data."""


@dataclass(frozen=True)
class McpToolSpec:
    name: str
    zone: Literal["public", "learner_session"]
    description: str
    input_schema: dict[str, Any]
    allowed_keys: frozenset[str]


MCP_TOOL_SPECS: dict[str, McpToolSpec] = {
    "search_policy_catalogue": McpToolSpec(
        name="search_policy_catalogue",
        zone="public",
        description="Tra cứu trích đoạn chính sách công khai đã phê duyệt kèm nguồn và thời hiệu.",
        input_schema={
            "type": "object",
            "properties": {
                "topic": {"type": ["string", "null"]},
                "query": {"type": "string"},
                "reference_date": {"type": ["string", "null"]},
            },
            "required": ["query"],
            "additionalProperties": False,
        },
        allowed_keys=frozenset({"topic", "query", "reference_date"}),
    ),
    "search_public_tutors": McpToolSpec(
        name="search_public_tutors",
        zone="public",
        description="Tìm gia sư đã xác minh đang công khai theo duy nhất môn học và khối lớp.",
        input_schema={
            "type": "object",
            "properties": {
                "subject": {"type": "string"},
                "grade": {"type": "string"},
                "grade_level": {"type": ["string", "null"]},
            },
            "required": ["subject", "grade"],
            "additionalProperties": False,
        },
        allowed_keys=frozenset({"subject", "grade", "grade_level"}),
    ),
    "get_my_tuition_requests": McpToolSpec(
        name="get_my_tuition_requests",
        zone="learner_session",
        description="Đọc danh sách yêu cầu tìm gia sư của chính người học đang đăng nhập.",
        input_schema={"type": "object", "properties": {}, "additionalProperties": False},
        allowed_keys=frozenset(),
    ),
    "get_my_engagements_status": McpToolSpec(
        name="get_my_engagements_status",
        zone="learner_session",
        description="Đọc trạng thái kết nối lớp học của chính người học đang đăng nhập.",
        input_schema={"type": "object", "properties": {}, "additionalProperties": False},
        allowed_keys=frozenset(),
    ),
    "get_my_support_tickets": McpToolSpec(
        name="get_my_support_tickets",
        zone="learner_session",
        description="Đọc danh sách yêu cầu hỗ trợ / hoàn phí của chính người học đang đăng nhập.",
        input_schema={"type": "object", "properties": {}, "additionalProperties": False},
        allowed_keys=frozenset(),
    ),
}


def _validate_tool_arguments(spec: McpToolSpec, arguments: dict[str, Any]) -> None:
    if not isinstance(arguments, dict):
        raise ParameterInjectionError("Tool arguments must be an object.")
    for key in arguments:
        if key in IDENTITY_ARGUMENT_KEYS or key not in spec.allowed_keys:
            raise ParameterInjectionError(f"Disallowed tool argument: {key!r}")


def _require_learner_session(auth: AuthContext | None) -> AuthContext:
    if auth is None:
        raise AuthRequiredError("Cần đăng nhập tài khoản Người học để xem thông tin cá nhân.")
    if auth.user.is_admin or auth.user.active_role != "learner":
        raise LearnerRoleRequiredError(
            "Trợ lý chỉ hỗ trợ tra cứu dữ liệu cá nhân ở chế độ Người học."
        )
    return auth


def _coerce_gender(raw: Any) -> GenderValue | None:
    if isinstance(raw, str) and raw in ALLOWED_GENDERS:
        return raw  # type: ignore[return-value]
    return None


def _coerce_group(raw: Any) -> ApplicantGroupValue | None:
    if isinstance(raw, str) and raw in ALLOWED_GROUPS:
        return raw  # type: ignore[return-value]
    return None


class McpToolRegistry:
    """Exposes only Zone A (public) and Zone B (Learner-scoped) read-only tools."""

    def __init__(self, specs: dict[str, McpToolSpec] | None = None) -> None:
        self._specs = specs or MCP_TOOL_SPECS

    def list_tools_for(self, auth: AuthContext | None) -> tuple[str, list[McpToolManifestItem]]:
        if auth is None:
            role_scope = "guest"
            zones = {"public"}
        elif auth.user.is_admin or auth.user.active_role != "learner":
            role_scope = "non_learner_restricted"
            zones = {"public"}
        else:
            role_scope = "learner"
            zones = {"public", "learner_session"}

        items = [
            McpToolManifestItem(
                name=spec.name,
                zone=spec.zone,
                description=spec.description,
                input_schema=spec.input_schema,
            )
            for spec in self._specs.values()
            if spec.zone in zones
        ]
        return role_scope, items

    async def invoke(
        self,
        tool_name: str,
        arguments: dict[str, Any],
        *,
        supabase: httpx.AsyncClient | None,
        auth: AuthContext | None,
    ) -> Any:
        spec = self._specs.get(tool_name)
        if spec is None:
            raise ToolNotAllowedError(f"Tool {tool_name!r} is not registered.")
        _validate_tool_arguments(spec, arguments)

        if spec.zone == "learner_session":
            verified_auth = _require_learner_session(auth)
            return await self._invoke_learner_tool(
                tool_name, supabase=supabase, auth=verified_auth
            )

        if tool_name == "search_policy_catalogue":
            ref_raw = arguments.get("reference_date")
            as_of = date.fromisoformat(ref_raw) if isinstance(ref_raw, str) and ref_raw.strip() else None
            return search_policy_catalogue(
                topic=arguments.get("topic"),
                query=str(arguments.get("query", "")),
                as_of_date=as_of,
            )

        if tool_name == "search_public_tutors":
            subject = normalize_subject(arguments.get("subject"))
            grade_raw = arguments.get("grade_level") or arguments.get("grade")
            _, grade_level = normalize_grade(str(grade_raw) if grade_raw is not None else None)
            if not subject or not grade_level:
                raise ParameterInjectionError("Both normalized subject and grade_level are required.")
            return await self._search_public_tutors(
                supabase=supabase,
                subject=subject,
                grade_level=grade_level,
            )

        raise ToolNotAllowedError(f"Tool {tool_name!r} has no handler.")

    async def _search_public_tutors(
        self,
        *,
        supabase: httpx.AsyncClient | None,
        subject: str,
        grade_level: str,
    ) -> dict[str, Any]:
        if supabase is None:
            raise DownstreamServiceError("Supabase client is unavailable.")
        try:
            res = await supabase.get(
                "/rest/v1/public_tutors",
                params={
                    "select": PUBLIC_TUTOR_SELECT,
                    "order": "verified_at.desc.nullslast",
                    "limit": "60",
                },
            )
            rows = self._read_rows(res)
        except httpx.RequestError as exc:
            raise DownstreamServiceError("Cannot connect to Supabase.") from exc

        cards: list[TutorCard] = []
        for row in rows:
            subjects = [str(s) for s in (row.get("approved_subjects") or []) if s]
            levels = [str(lv) for lv in (row.get("approved_grade_levels") or []) if lv]
            if not subject_matches_list(subject, subjects):
                continue
            if not grade_matches_levels(grade_level, levels):
                continue
            profile_id = str(row.get("profile_id") or "")
            if not profile_id:
                continue
            cards.append(
                TutorCard(
                    profile_id=profile_id,
                    display_name=sanitize_output_text(str(row.get("display_name") or "Gia sư TutorBridge")),
                    avatar_url=str(row["avatar_url"]) if row.get("avatar_url") else None,
                    gender=_coerce_gender(row.get("approved_gender")),
                    applicant_group=_coerce_group(row.get("approved_applicant_group")),
                    profile_url=f"/tutors/{profile_id}",
                )
            )
        return {"total_count": len(cards), "tutors": cards[:2]}

    async def _invoke_learner_tool(
        self,
        tool_name: str,
        *,
        supabase: httpx.AsyncClient | None,
        auth: AuthContext,
    ) -> list[LearnerStatusItem]:
        if supabase is None:
            raise DownstreamServiceError("Supabase client is unavailable.")
        headers = {"Authorization": f"Bearer {auth.access_token}"}
        uid = str(auth.user.id)

        try:
            if tool_name == "get_my_tuition_requests":
                res = await supabase.get(
                    "/rest/v1/tuition_requests",
                    headers=headers,
                    params={
                        "user_id": f"eq.{uid}",
                        "select": "id,title,subject,grade,status,learning_mode,schedule_type,created_at",
                        "order": "created_at.desc",
                        "limit": "10",
                    },
                )
                rows = self._read_rows(res)
                return [
                    LearnerStatusItem(
                        kind="tuition_request",
                        id=str(r["id"]),
                        title=sanitize_output_text(str(r.get("title") or r.get("subject") or "Yêu cầu học")),
                        status=str(r.get("status") or ""),
                        summary=sanitize_output_text(f"{r.get('subject', '')} · {r.get('grade', '')}").strip(" ·"),
                        href=f"/requests/{r['id']}",
                    )
                    for r in rows
                ]

            if tool_name == "get_my_engagements_status":
                res = await supabase.get(
                    "/rest/v1/class_engagements",
                    headers=headers,
                    params={
                        "learner_id": f"eq.{uid}",
                        "select": "id,tuition_request_id,status,payment_plan,official_start_date,created_at",
                        "order": "created_at.desc",
                        "limit": "10",
                    },
                )
                rows = self._read_rows(res)
                return [
                    LearnerStatusItem(
                        kind="engagement",
                        id=str(r["id"]),
                        title=f"Lớp kết nối #{str(r['id'])[:8]}",
                        status=str(r.get("status") or ""),
                        summary=f"Phương án: {r.get('payment_plan') or 'chưa chọn'}",
                        href="/bookings",
                    )
                    for r in rows
                ]

            if tool_name == "get_my_support_tickets":
                res = await supabase.get(
                    "/rest/v1/support_tickets",
                    headers=headers,
                    params={
                        "opened_by": f"eq.{uid}",
                        "select": "id,engagement_id,category,status,created_at",
                        "order": "created_at.desc",
                        "limit": "10",
                    },
                )
                rows = self._read_rows(res)
                return [
                    LearnerStatusItem(
                        kind="support_ticket",
                        id=str(r["id"]),
                        title=f"Yêu cầu hỗ trợ #{str(r['id'])[:8]}",
                        status=str(r.get("status") or ""),
                        summary=sanitize_output_text(str(r.get("category") or "")),
                        href=f"/support/tickets/{r['id']}",
                    )
                    for r in rows
                ]
        except httpx.RequestError as exc:
            raise DownstreamServiceError("Cannot connect to Supabase.") from exc

        raise ToolNotAllowedError(f"Tool {tool_name!r} has no handler.")

    @staticmethod
    def _read_rows(res: httpx.Response) -> list[dict[str, Any]]:
        if not res.is_success:
            raise DownstreamServiceError(f"Supabase query failed: {res.status_code}")
        data = res.json()
        if not isinstance(data, list):
            raise DownstreamServiceError("Expected list response from Supabase.")
        return [row for row in data if isinstance(row, dict)]
