"""Pydantic v2 contracts for the Guest/Learner AI Tutor Search & Policy Assistant (UC-24)."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

GradeLevel = Literal[
    "grade_1",
    "grade_2",
    "grade_3",
    "grade_4",
    "grade_5",
    "grade_6",
    "grade_7",
    "grade_8",
    "grade_9",
    "grade_10",
    "grade_11",
    "grade_12",
    "university",
    "other",
]

GenderValue = Literal["male", "female", "other", "prefer_not_to_say"]
ApplicantGroupValue = Literal["student", "professional"]


class AssistantContext(BaseModel):
    """Minimal transient tab context preserved across turns."""

    model_config = ConfigDict(extra="forbid")

    subject: str | None = Field(default=None, max_length=60)
    grade: str | None = Field(default=None, max_length=60)
    grade_level: GradeLevel | None = None
    applicant_groups: list[ApplicantGroupValue] = Field(default_factory=list, max_length=2)
    teaching_area: str | None = Field(default=None, max_length=80)


class AssistantChatRequest(BaseModel):
    """Inbound payload for POST /api/ai/assistant."""

    model_config = ConfigDict(extra="forbid")

    message: str
    context: AssistantContext | None = None
    reference_date: str | None = Field(default=None, max_length=20)


class IntentClassifierOutput(BaseModel):
    """Allowlisted structured intent output produced by Gemini."""

    model_config = ConfigDict(extra="forbid")

    intent: Literal[
        "tutor_search",
        "policy_answer",
        "clarify",
        "out_of_scope",
    ]
    subject: str | None = None
    grade: str | None = None
    applicant_groups: list[ApplicantGroupValue] | None = None
    teaching_area: str | None = None
    clear_teaching_area: bool = False
    area_ambiguous: bool = False
    policy_topic: Literal[
        "tutor_verification",
        "class_posting_and_tuition",
        "fee_plans",
        "class_insurance",
        "privacy_and_disputes",
        "assistant_search_scope",
        "other",
    ] | None = None
    has_unfiltered_preferences: bool = False
    clarification_needed: Literal[
        "applicant_groups",
        "subject",
        "grade",
        "teaching_area",
        "multiple",
        "none",
    ] = "none"
    reset_context: bool = False
    rejection_reason: str | None = None


class PolicySynthesisOutput(BaseModel):
    """Server-only structured synthesis output produced by Gemini for policy_answer."""

    model_config = ConfigDict(extra="forbid")

    answer: str = ""
    grounded: bool = False
    cannot_confirm: bool = False


class TutorCard(BaseModel):
    """Deterministic 4-field public tutor tile (max 3 per turn, zero pricing, zero PII)."""

    model_config = ConfigDict(extra="forbid")

    profile_id: str
    display_name: str
    avatar_url: str | None = None
    gender: GenderValue | None = None
    applicant_group: ApplicantGroupValue | None = None
    profile_url: str


class AssistantHandoff(BaseModel):
    """Explicit navigation handoff targets (no unverified mutations)."""

    model_config = ConfigDict(extra="forbid")

    filter_url: str | None = None
    subject: str | None = None
    grade: str | None = None
    grade_level: str | None = None
    applicant_groups: list[ApplicantGroupValue] = Field(default_factory=list, max_length=2)
    teaching_area: str | None = None
    unsupported_prefill_criteria: list[str] = Field(default_factory=list)
    support_url: str | None = None


class AssistantChatResponse(BaseModel):
    """Structured HTTP 200 conversation outcome returned by POST /api/ai/assistant."""

    model_config = ConfigDict(extra="forbid")

    intent: Literal[
        "tutor_search",
        "policy_answer",
        "clarify",
        "out_of_scope",
    ]
    status: Literal[
        "ok",
        "clarify",
        "no_results",
        "policy_not_found",
        "out_of_scope",
    ]
    reply: str
    criteria: AssistantContext = Field(default_factory=AssistantContext)
    displayed_count: int = Field(default=0, ge=0, le=3)
    unfiltered_preferences_note: str | None = None
    tutors: list[TutorCard] = Field(default_factory=list, max_length=3)
    handoff: AssistantHandoff = Field(default_factory=AssistantHandoff)
    tools_invoked: list[str] = Field(default_factory=list)


class AssistantErrorResponse(BaseModel):
    """Error payload for HTTP 422/429/502/503/504 preserving current tab criteria."""

    model_config = ConfigDict(extra="forbid")

    code: str
    message: str
    criteria: AssistantContext | None = None
