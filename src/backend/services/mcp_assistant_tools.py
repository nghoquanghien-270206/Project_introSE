"""Read-only Zone A MCP Tool Registry & Executor (Public Tutor Search & Policy Catalogue)."""

from __future__ import annotations

import random
from dataclasses import dataclass
from datetime import date
from typing import Any, Literal

import httpx

from schemas.ai_assistant import ApplicantGroupValue, GenderValue, TutorCard
from services.ai_guardrails import (
    area_matches_list,
    grade_matches_levels,
    normalize_applicant_groups,
    normalize_grade,
    normalize_subject,
    parse_teaching_area,
    sanitize_output_text,
    subject_matches_list,
)
from services.policy_catalogue import search_policy_catalogue

PUBLIC_TUTOR_SELECT = (
    "profile_id,display_name,avatar_url,approved_applicant_group,"
    "approved_gender,approved_subjects,approved_grade_levels,teaching_areas"
)

ALLOWED_GENDERS: frozenset[str] = frozenset({"male", "female", "other", "prefer_not_to_say"})
ALLOWED_GROUPS: frozenset[str] = frozenset({"student", "professional"})

IDENTITY_ARGUMENT_KEYS = frozenset(
    {"user_id", "learner_id", "tutor_id", "account_id", "role", "is_admin", "is_tutor"}
)

TUTOR_PAGE_SIZE = 100
MAX_TUTOR_PAGES = 50


class McpToolError(Exception):
    """Base error for MCP tool execution."""


class ToolNotAllowedError(McpToolError):
    """Raised when an unknown or disallowed tool is requested."""


class ParameterInjectionError(McpToolError):
    """Raised when unexpected or identity-override arguments are passed."""


class DownstreamServiceError(McpToolError):
    """Raised when Supabase PostgREST fails, times out, or pagination is incomplete."""


@dataclass(frozen=True)
class McpToolSpec:
    name: str
    zone: Literal["public"]
    description: str
    input_schema: dict[str, Any]
    allowed_keys: frozenset[str]


MCP_TOOL_SPECS: dict[str, McpToolSpec] = {
    "search_policy_catalogue": McpToolSpec(
        name="search_policy_catalogue",
        zone="public",
        description="Tra cứu trích đoạn chính sách công khai đã phê duyệt (metadata nguồn giữ nội bộ trên server).",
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
        description="Tìm ngẫu nhiên tối đa 3 gia sư công khai đã xác minh theo nhóm gia sư, môn học, khối lớp và khu vực tùy chọn.",
        input_schema={
            "type": "object",
            "properties": {
                "subject": {"type": "string"},
                "grade": {"type": "string"},
                "grade_level": {"type": ["string", "null"]},
                "applicant_groups": {"type": "array", "items": {"type": "string"}},
                "teaching_area": {"type": ["string", "null"]},
            },
            "required": ["subject", "grade", "applicant_groups"],
            "additionalProperties": False,
        },
        allowed_keys=frozenset({"subject", "grade", "grade_level", "applicant_groups", "teaching_area"}),
    ),
}


def _validate_tool_arguments(spec: McpToolSpec, arguments: dict[str, Any]) -> None:
    if not isinstance(arguments, dict):
        raise ParameterInjectionError("Tool arguments must be an object.")
    for key in arguments:
        if key in IDENTITY_ARGUMENT_KEYS or key not in spec.allowed_keys:
            raise ParameterInjectionError(f"Disallowed tool argument: {key!r}")


def _coerce_gender(raw: Any) -> GenderValue | None:
    if isinstance(raw, str) and raw in ALLOWED_GENDERS:
        return raw  # type: ignore[return-value]
    return None


def _coerce_group(raw: Any) -> ApplicantGroupValue | None:
    if isinstance(raw, str) and raw in ALLOWED_GROUPS:
        return raw  # type: ignore[return-value]
    return None


class McpToolRegistry:
    """Exposes strictly Zone A public read-only tools."""

    def __init__(self, specs: dict[str, McpToolSpec] | None = None) -> None:
        self._specs = specs or MCP_TOOL_SPECS

    async def invoke(
        self,
        tool_name: str,
        arguments: dict[str, Any],
        *,
        supabase: httpx.AsyncClient | None,
    ) -> Any:
        spec = self._specs.get(tool_name)
        if spec is None:
            raise ToolNotAllowedError(f"Tool {tool_name!r} is not registered.")
        _validate_tool_arguments(spec, arguments)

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
            applicant_groups = normalize_applicant_groups(arguments.get("applicant_groups"))
            raw_area = arguments.get("teaching_area")
            area, _, is_ambiguous = parse_teaching_area(
                str(raw_area) if raw_area is not None else None,
                from_user_text=False,
            )
            if not subject or not grade_level or not applicant_groups or is_ambiguous:
                raise ParameterInjectionError(
                    "Normalized subject, grade_level, and non-empty applicant_groups are required."
                )
            return await self._search_public_tutors(
                supabase=supabase,
                subject=subject,
                grade_level=grade_level,
                applicant_groups=applicant_groups,
                teaching_area=area,
            )

        raise ToolNotAllowedError(f"Tool {tool_name!r} has no handler.")

    async def _search_public_tutors(
        self,
        *,
        supabase: httpx.AsyncClient | None,
        subject: str,
        grade_level: str,
        applicant_groups: list[ApplicantGroupValue],
        teaching_area: str | None,
    ) -> dict[str, Any]:
        if supabase is None:
            raise DownstreamServiceError("Supabase client is unavailable.")

        subject_variants_map: dict[str, tuple[str, ...]] = {
            "Toán": ("Toán", "Toán học"),
            "Vật lý": ("Vật lý", "Vật lí", "Lý"),
            "Hóa học": ("Hóa học", "Hóa"),
            "Sinh học": ("Sinh học", "Sinh"),
            "Ngữ văn": ("Ngữ văn", "Văn"),
            "Tiếng Anh": ("Tiếng Anh", "Anh văn"),
            "Lịch sử": ("Lịch sử", "Sử"),
            "Địa lý": ("Địa lý", "Địa lí", "Địa"),
            "Tin học": ("Tin học", "Tin"),
        }
        subj_variants = subject_variants_map.get(subject, (subject,))
        pg_subject_array = "{" + ",".join(f'"{v}"' for v in subj_variants) + "}"
        group_filter = (
            f"eq.{applicant_groups[0]}"
            if len(applicant_groups) == 1
            else f"in.({','.join(applicant_groups)})"
        )

        all_rows: list[dict[str, Any]] = []
        offset = 0
        try:
            for _ in range(MAX_TUTOR_PAGES):
                res = await supabase.get(
                    "/rest/v1/public_tutors",
                    params={
                        "select": PUBLIC_TUTOR_SELECT,
                        "approved_applicant_group": group_filter,
                        "approved_subjects": f"ov.{pg_subject_array}",
                        "approved_grade_levels": f"cs.{{{grade_level}}}",
                        # Stable key ordering solely for deterministic pagination; never used for ranking.
                        "order": "profile_id.asc",
                        "limit": str(TUTOR_PAGE_SIZE),
                        "offset": str(offset),
                    },
                )
                batch = self._read_rows(res)
                all_rows.extend(batch)
                if len(batch) < TUTOR_PAGE_SIZE:
                    break
                offset += TUTOR_PAGE_SIZE
            else:
                raise DownstreamServiceError("Tutor dataset pagination exceeded maximum pages.")
        except httpx.RequestError as exc:
            raise DownstreamServiceError("Cannot connect to Supabase.") from exc

        allowed_groups = set(applicant_groups)
        cards: list[TutorCard] = []
        seen_ids: set[str] = set()

        for row in all_rows:
            profile_id = str(row.get("profile_id") or "").strip()
            if not profile_id or profile_id in seen_ids:
                continue
            group = _coerce_group(row.get("approved_applicant_group"))
            if group is None or group not in allowed_groups:
                continue
            subjects = [str(s) for s in (row.get("approved_subjects") or []) if s]
            levels = [str(lv) for lv in (row.get("approved_grade_levels") or []) if lv]
            if not subject_matches_list(subject, subjects):
                continue
            if not grade_matches_levels(grade_level, levels):
                continue
            if teaching_area:
                areas = [str(a) for a in (row.get("teaching_areas") or []) if a]
                if not area_matches_list(teaching_area, areas):
                    continue
            seen_ids.add(profile_id)
            cards.append(
                TutorCard(
                    profile_id=profile_id,
                    display_name=sanitize_output_text(str(row.get("display_name") or "Gia sư TutorBridge")),
                    avatar_url=str(row["avatar_url"]) if row.get("avatar_url") else None,
                    gender=_coerce_gender(row.get("approved_gender")),
                    applicant_group=group,
                    profile_url=f"/tutors/{profile_id}",
                )
            )

        if not cards:
            return {"tutors": []}

        selected = random.sample(cards, min(3, len(cards)))
        return {"tutors": selected}

    @staticmethod
    def _read_rows(res: httpx.Response) -> list[dict[str, Any]]:
        if not res.is_success:
            raise DownstreamServiceError(f"Supabase query failed: {res.status_code}")
        data = res.json()
        if not isinstance(data, list):
            raise DownstreamServiceError("Expected list response from Supabase.")
        return [row for row in data if isinstance(row, dict)]
