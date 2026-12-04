from typing import Literal

PriceUnit = Literal["hour", "session"]
CreatePriceUnit = Literal["session"]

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

LearningMode = Literal["in_person", "online"]
ScheduleType = Literal["fixed", "flexible"]
TuitionStatus = Literal["available", "in_trial", "assigned", "cancelled"]
ApplicationStatus = Literal[
    "pending",
    "selected",
    "trial_scheduled",
    "assigned",
    "closed_unselected",
    "withdrawn",
]
DayOfWeek = Literal[
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
]

DAY_ORDER: tuple[DayOfWeek, ...] = (
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
)

AREA_ALIASES: dict[str, str] = {
    "tp. thủ đức": "Thủ Đức",
    "tp thủ đức": "Thủ Đức",
    "thành phố thủ đức": "Thủ Đức",
    "thủ đức": "Thủ Đức",
}

SUBJECT_ALIASES: dict[str, str] = {
    "toán": "Toán",
    "toán học": "Toán",
    "ngữ văn": "Ngữ văn",
    "văn": "Ngữ văn",
    "tiếng anh": "Tiếng Anh",
    "anh văn": "Tiếng Anh",
    "vật lý": "Vật lý",
    "lý": "Vật lý",
    "hóa học": "Hóa học",
    "hóa": "Hóa học",
    "sinh học": "Sinh học",
    "tin học": "Tin học",
}


def normalize_area_name(raw: str) -> str:
    """Normalize known area spelling variations such as 'TP. Thủ Đức' -> 'Thủ Đức'."""
    cleaned = " ".join(raw.strip().split())
    if not cleaned:
        return ""
    return AREA_ALIASES.get(cleaned.lower(), cleaned)


def normalize_subject_name(raw: str) -> str:
    """Normalize common subject labels consistently across Tutor & Tuition flows."""
    cleaned = " ".join(raw.strip().split())
    if not cleaned:
        return ""
    return SUBJECT_ALIASES.get(cleaned.lower(), cleaned)
