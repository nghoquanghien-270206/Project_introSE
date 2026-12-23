"""Map Tutor records into CV data without desired hourly tuition."""
import re
from typing import Any
from schemas.tutor_cv import TutorCvCardData
from services.ai_guardrails import CCCD_12_RE, EMAIL_RE, VN_PHONE_RE

GRADE_LABELS: dict[str, str] = {
    "grade_1": "Lớp 1",
    "grade_2": "Lớp 2",
    "grade_3": "Lớp 3",
    "grade_4": "Lớp 4",
    "grade_5": "Lớp 5",
    "grade_6": "Lớp 6",
    "grade_7": "Lớp 7",
    "grade_8": "Lớp 8",
    "grade_9": "Lớp 9",
    "grade_10": "Lớp 10",
    "grade_11": "Lớp 11",
    "grade_12": "Lớp 12",
    "university": "Đại học / Cao đẳng",
    "other": "Khác",
}

FORMAT_LABELS: dict[str, str] = {
    "online": "Học trực tuyến",
    "in_person": "Dạy trực tiếp",
}

APPLICANT_GROUP_LABELS: dict[str, str] = {
    "student": "Học sinh / sinh viên",
    "professional": "Giáo viên / người đi làm",
}

def _strip_pii(text: str) -> str:
    cleaned = EMAIL_RE.sub("[ẩn email]", text or "")
    cleaned = CCCD_12_RE.sub("[ẩn CCCD]", cleaned)
    cleaned = VN_PHONE_RE.sub("[ẩn SĐT]", cleaned)
    return cleaned.strip()

def build_tutor_cv_card(
    *,
    display_name: str,
    avatar_url: str,
    record: dict[str, Any],
    source_context: str,
) -> TutorCvCardData:
    """Build structured CV card data directly from Trọng Nhân's tutor_profiles or tutor_applications row.

    Excludes phone numbers, emails, and private credential documents.
    """
    is_profile = source_context == "profile_edit"
    group_key = str(
        record.get("approved_applicant_group" if is_profile else "applicant_group") or "student"
    )
    institution = _strip_pii(
        str(record.get("approved_institution" if is_profile else "institution") or "")
    )
    academic_details = _strip_pii(
        str(record.get("approved_academic_details" if is_profile else "academic_details") or "")
    )
    subjects = [
        str(s).strip()
        for s in (record.get("approved_subjects" if is_profile else "proposed_subjects") or [])
        if str(s).strip()
    ]
    raw_grades = record.get("approved_grade_levels" if is_profile else "proposed_grade_levels") or []
    grade_levels_display = [GRADE_LABELS.get(str(g), str(g)) for g in raw_grades]

    raw_formats = record.get("teaching_formats") or []
    teaching_formats_display = [FORMAT_LABELS.get(str(f), str(f)) for f in raw_formats]
    teaching_areas = [str(a).strip() for a in (record.get("teaching_areas") or []) if str(a).strip()]

    bio = _strip_pii(str(record.get("approved_bio" if is_profile else "bio") or ""))
    methods = _strip_pii(
        str(record.get("approved_teaching_methods" if is_profile else "teaching_methods") or "")
    )
    strengths = _strip_pii(
        str(record.get("approved_strengths" if is_profile else "strengths") or "")
    )

    has_exp = bool(
        record.get("approved_has_experience" if is_profile else "has_experience")
    )
    exp_place = _strip_pii(
        str(record.get("approved_experience_workplace" if is_profile else "experience_workplace") or "")
    )
    exp_period = _strip_pii(
        str(record.get("approved_experience_period" if is_profile else "experience_period") or "")
    )
    exp_sum = _strip_pii(
        str(record.get("approved_experience_summary" if is_profile else "experience_summary") or "")
    )

    if has_exp and (exp_place or exp_sum):
        parts = [p for p in [exp_place, exp_period] if p]
        prefix = " · ".join(parts)
        if prefix and exp_sum:
            experience_summary = f"{prefix}\n{exp_sum}" if exp_sum.startswith("• ") else f"{prefix}: {exp_sum}"
        else:
            experience_summary = prefix or exp_sum
    else:
        experience_summary = "Chưa khai báo kinh nghiệm giảng dạy."

    clean_name = display_name.strip() or "Gia sư TutorBridge"
    name_parts = [part[0].upper() for part in clean_name.split() if part]
    initials = "".join(name_parts[-2:]) if len(name_parts) >= 2 else (name_parts[0] if name_parts else "TB")

    subject_headline = ", ".join(subjects[:3]) if subjects else "Gia sư các môn phổ thông"
    verified_badge = (
        "Đã xác minh trên TutorBridge"
        if is_profile
        else "Hồ sơ đăng ký đang chờ xác minh"
    )

    return TutorCvCardData(
        full_name=clean_name,
        initials=initials,
        avatar_url=avatar_url,
        headline=f"Gia sư {subject_headline}",
        applicant_group_label=APPLICANT_GROUP_LABELS.get(group_key, "Gia sư"),
        institution=institution or "Đang cập nhật cơ sở đào tạo",
        academic_details=academic_details or "Thông tin học thuật đã khai báo trong hồ sơ.",
        subjects=subjects or ["Đang cập nhật"],
        grade_levels_display=grade_levels_display or ["Phổ thông"],
        teaching_formats_display=teaching_formats_display or ["Linh hoạt"],
        teaching_areas=teaching_areas,
        bio_summary=bio or f"Gia sư chuyên môn {institution}. Đồng hành cùng học sinh nắm vững kiến thức trọng tâm.",
        teaching_methods=methods or "Hướng dẫn dễ hiểu, hệ thống hóa kiến thức nền và luyện bài tập theo năng lực.",
        strengths=strengths,
        experience_summary=experience_summary,
        verified_badge=verified_badge,
        source_context="profile_edit" if is_profile else "onboarding",
    )
