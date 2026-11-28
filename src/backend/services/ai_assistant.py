"""Pure domain rules and guardrails for AI Smart Search (UC-24) and Tutor CV Image Generation (UC-25)."""

import re
from typing import Any

from schemas.ai_assistant import TutorCvCardData, TutorMatchCard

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

VERIFIED_TUTORS: list[dict] = [
    {
        "id": "tutor-khoi",
        "name": "Nguyễn Minh Khôi",
        "subject": "Toán lớp 6–9",
        "area": "Quận 5 · Học trực tiếp",
        "price_display": "180.000 ₫/giờ",
        "description": "Có kinh nghiệm củng cố kiến thức nền và luyện giải bài tập theo từng chủ đề.",
        "profile_href": "/tutors",
        "keywords": ["toán", "toan", "quận 5", "quan 5", "lớp 9", "lop 9", "trực tiếp"],
    },
    {
        "id": "tutor-ha",
        "name": "Trần Ngọc Hà",
        "subject": "Toán lớp 8–10",
        "area": "Quận 5 · Học trực tiếp",
        "price_display": "200.000 ₫/giờ",
        "description": "Ưu tiên giải thích rõ từng bước và theo dõi tiến bộ sau mỗi buổi học.",
        "profile_href": "/tutors",
        "keywords": ["toán", "toan", "quận 5", "quan 5", "lớp 9", "lop 9", "lớp 8", "lớp 10"],
    },
    {
        "id": "tutor-bao",
        "name": "Lê Gia Bảo",
        "subject": "Tiếng Anh lớp 6–9",
        "area": "Học trực tuyến",
        "price_display": "170.000 ₫/giờ",
        "description": "Luyện giao tiếp và củng cố ngữ pháp qua bài tập phù hợp từng học sinh.",
        "profile_href": "/tutors",
        "keywords": ["tiếng anh", "tieng anh", "anh văn", "trực tuyến", "online", "lớp 6", "lop 6"],
    },
    {
        "id": "tutor-linh",
        "name": "Phạm Thùy Linh",
        "subject": "Vật lý lớp 10–12",
        "area": "Quận 1 · Học trực tiếp hoặc trực tuyến",
        "price_display": "220.000 ₫/giờ",
        "description": "Chuyên ôn thi THPT Quốc gia, bám sát chuyên đề và kỹ năng giải nhanh.",
        "profile_href": "/tutors",
        "keywords": ["vật lý", "vat ly", "lý", "lớp 12", "lop 12", "quận 1", "đại học"],
    },
]

PII_PHONE_PATTERN = re.compile(r"\b0\d{8,10}\b")
PII_EMAIL_PATTERN = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def _strip_pii(text: str) -> str:
    cleaned = PII_PHONE_PATTERN.sub("[ẩn SĐT]", text)
    cleaned = PII_EMAIL_PATTERN.sub("[ẩn email]", cleaned)
    return cleaned.strip()


def _format_vnd(amount: int) -> str:
    return f"{amount:,}".replace(",", ".") + " ₫ / giờ"


def extract_search_criteria(message: str) -> tuple[list[str], list[TutorMatchCard]]:
    lower = message.lower()
    criteria: list[str] = []

    if "toán" in lower or "toan" in lower:
        criteria.append("Toán")
    if "tiếng anh" in lower or "tieng anh" in lower or "anh văn" in lower:
        criteria.append("Tiếng Anh")
    if "vật lý" in lower or "vat ly" in lower:
        criteria.append("Vật lý")

    grade_match = re.search(r"lớp\s*(\d{1,2})", lower)
    if grade_match:
        criteria.append(f"Lớp {grade_match.group(1)}")

    district_match = re.search(r"quận\s*(\d{1,2}|tân bình|bình thạnh|gò vấp|thủ đức)", lower)
    if district_match:
        criteria.append(f"Quận {district_match.group(1).title()}")

    if "trực tuyến" in lower or "online" in lower:
        criteria.append("Học trực tuyến")
    elif "trực tiếp" in lower or "tại nhà" in lower:
        criteria.append("Học trực tiếp")

    if "buổi tối" in lower or "tối" in lower:
        criteria.append("Buổi tối")

    if "không có" in lower or "khong co" in lower:
        return criteria or ["Yêu cầu tìm kiếm"], []

    scored: list[tuple[int, dict]] = []
    for tutor in VERIFIED_TUTORS:
        score = sum(1 for kw in tutor["keywords"] if kw in lower)
        if score > 0:
            scored.append((score, tutor))

    scored.sort(key=lambda item: item[0], reverse=True)
    matched = [
        TutorMatchCard(
            id=t["id"],
            name=t["name"],
            subject=t["subject"],
            area=t["area"],
            price_display=t["price_display"],
            description=t["description"],
            profile_href=t["profile_href"],
        )
        for _, t in scored
    ]
    return criteria, matched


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

    rate_vnd = int(
        record.get("hourly_rate_vnd" if is_profile else "proposed_hourly_rate_vnd") or 200000
    )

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
        experience_summary = f"{prefix}: {exp_sum}" if prefix and exp_sum else (prefix or exp_sum)
    else:
        experience_summary = "Gia sư mới tốt nghiệp / sẵn sàng dạy thử buổi đầu tiên theo chuẩn TutorBridge."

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
        hourly_rate_vnd=rate_vnd,
        hourly_rate_display=_format_vnd(rate_vnd),
        bio_summary=bio or f"Gia sư chuyên môn {institution}. Đồng hành cùng học sinh nắm vững kiến thức trọng tâm.",
        teaching_methods=methods or "Hướng dẫn dễ hiểu, hệ thống hóa kiến thức nền và luyện bài tập theo năng lực.",
        strengths=strengths,
        experience_summary=experience_summary,
        verified_badge=verified_badge,
        source_context="profile_edit" if is_profile else "onboarding",
    )
