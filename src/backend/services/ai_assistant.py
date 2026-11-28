"""Pure domain rules and guardrails for AI Smart Search (UC-24) and Tutor Bio Draft (UC-25)."""

import re
from schemas.ai_assistant import TutorBioDraftResponse, TutorMatchCard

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


def generate_tutor_bio_draft(*, major: str, subjects: str, notes: str) -> TutorBioDraftResponse:
    """Create a plain-text, bounded bio draft strictly from user-supplied notes without inventing claims."""
    clean_major = major.strip()
    clean_subjects = subjects.strip()
    clean_notes = notes.strip()

    if len(clean_notes) < 20:
        raise ValueError("Ghi chú kinh nghiệm và cách dạy phải có ít nhất 20 ký tự.")

    combined = f"{clean_major} {clean_subjects} {clean_notes}"
    if PII_PHONE_PATTERN.search(combined) or PII_EMAIL_PATTERN.search(combined):
        return TutorBioDraftResponse(
            status="rejected",
            draft_text="",
            notice="Vui lòng xóa số điện thoại, email hoặc thông tin liên hệ cá nhân trước khi tạo bản nháp.",
        )

    major_part = clean_major if clean_major else "trong lĩnh vực giảng dạy"
    subject_part = clean_subjects if clean_subjects else "các môn học phù hợp"
    draft = (
        f"Tôi có chuyên môn {major_part} và mong muốn đồng hành cùng học sinh học {subject_part}. "
        f"{clean_notes} "
        "Tôi luôn ưu tiên trao đổi rõ mục tiêu học tập ngay từ đầu và điều chỉnh phương pháp hướng dẫn theo tiến độ của từng học sinh."
    )
    return TutorBioDraftResponse(
        status="ready",
        draft_text=draft[:1600],
        notice="Bản nháp do AI hỗ trợ · Hãy kiểm tra và chỉnh sửa lại thông tin trước khi dùng.",
    )
