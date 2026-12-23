from collections import defaultdict
from dataclasses import dataclass

from schemas.tuition_common import normalize_area_name, normalize_subject_name
from schemas.tuition_requests import CreateTuitionRequestPayload, ScheduleSlotPayload

DAY_LABELS_VI: dict[str, str] = {
    "monday": "Thứ 2",
    "tuesday": "Thứ 3",
    "wednesday": "Thứ 4",
    "thursday": "Thứ 5",
    "friday": "Thứ 6",
    "saturday": "Thứ 7",
    "sunday": "Chủ nhật",
}


class TuitionValidationError(ValueError):
    """Domain validation error mapped to HTTP 422 in the Tuition API."""


@dataclass(frozen=True)
class NormalizedRequestInput:
    title: str
    subject: str
    additional_subjects: list[str]
    public_street: str
    district: str
    public_area: str
    full_address: str
    student_information: str
    tutor_requirements: str
    student_notes: str
    slots: list[ScheduleSlotPayload]


def parse_hhmm_minutes(raw: str) -> int:
    """Convert a 24-hour 'HH:mm' string (accepting Postgres 'HH:mm:ss') to minutes."""
    parts = raw.strip().split(":")
    if len(parts) not in (2, 3):
        raise TuitionValidationError("Giờ học phải theo định dạng HH:mm.")
    hours = int(parts[0])
    minutes = int(parts[1])
    if not (0 <= hours <= 23 and 0 <= minutes <= 59):
        raise TuitionValidationError("Giờ học phải nằm trong khoảng 00:00 đến 23:59.")
    return hours * 60 + minutes


def format_hhmm(raw: str) -> str:
    parts = raw.strip().split(":")
    if len(parts) >= 2:
        return f"{parts[0].zfill(2)}:{parts[1].zfill(2)}"
    return raw


def _validate_slots_non_overlapping(slots: list[ScheduleSlotPayload]) -> dict[str, list[tuple[int, int]]]:
    by_day: dict[str, list[tuple[int, int]]] = defaultdict(list)
    for slot in slots:
        start_min = parse_hhmm_minutes(slot.start_time)
        end_min = parse_hhmm_minutes(slot.end_time)
        if end_min <= start_min:
            day_label = DAY_LABELS_VI.get(slot.day_of_week, slot.day_of_week)
            raise TuitionValidationError(f"{day_label}: giờ kết thúc phải sau giờ bắt đầu.")
        for prev_start, prev_end in by_day[slot.day_of_week]:
            if start_min < prev_end and prev_start < end_min:
                day_label = DAY_LABELS_VI.get(slot.day_of_week, slot.day_of_week)
                raise TuitionValidationError(f"{day_label}: các khung giờ trong cùng một ngày không được trùng nhau.")
        by_day[slot.day_of_week].append((start_min, end_min))
    return by_day


_HCMC_ALIASES = frozenset(
    {
        "tp. hồ chí minh",
        "tp.hcm",
        "tp hcm",
        "hồ chí minh",
        "tphcm",
        "thành phố hồ chí minh",
    }
)


def _normalize_ws_lower(value: str) -> str:
    return " ".join(value.strip().lower().split())


def _segment_already_present(accumulated_lower: str, segment: str) -> bool:
    seg_lower = _normalize_ws_lower(segment)
    if not seg_lower:
        return True
    if seg_lower in accumulated_lower:
        return True
    for prefix in ("đường ", "duong "):
        if seg_lower.startswith(prefix):
            stripped = seg_lower[len(prefix) :].strip()
            if len(stripped) >= 3 and stripped in accumulated_lower:
                return True
    if seg_lower in _HCMC_ALIASES:
        return any(alias in accumulated_lower for alias in _HCMC_ALIASES)
    return False


def compose_detailed_address(
    full_address: str,
    *,
    public_street: str = "",
    district: str = "",
    public_area: str = "",
    learning_mode: str = "in_person",
) -> str:
    """Compose deduplicated '[street detail], [street], [district], [city]' for in-person classes."""
    if learning_mode == "online":
        return ""
    base = " ".join((full_address or "").strip().split())
    if not base:
        return ""

    street = " ".join((public_street or "").strip().split())
    dist = " ".join((district or "").strip().split())
    raw_city = " ".join((public_area or "").strip().split())
    city = normalize_area_name(raw_city) if raw_city else ""
    if not city and (street or dist):
        city = "TP. Hồ Chí Minh"

    parts = [base]
    acc_lower = base.lower()
    for seg in (street, dist, city):
        if seg and not _segment_already_present(acc_lower, seg):
            parts.append(seg)
            acc_lower = f"{acc_lower}, {seg.lower()}"
    return ", ".join(parts)


def validate_and_normalize_create_payload(payload: CreateTuitionRequestPayload) -> NormalizedRequestInput:
    """Validate Q1:B uniform duration, Q2:B schedule counts, Q3:A session unit, and privacy fields."""
    if payload.price_unit != "session":
        raise TuitionValidationError("Yêu cầu học mới bắt buộc dùng đơn vị học phí theo buổi ('session').")

    title = " ".join(payload.title.strip().split())
    subject = normalize_subject_name(payload.subject)
    student_information = payload.student_information.strip()
    tutor_requirements = payload.tutor_requirements.strip()
    if len(title) < 5:
        raise TuitionValidationError("Tiêu đề yêu cầu học cần tối thiểu 5 ký tự.")
    if len(subject) < 2:
        raise TuitionValidationError("Vui lòng chọn môn học chính hợp lệ.")
    if not student_information:
        raise TuitionValidationError("Vui lòng nhập thông tin người học.")
    if not tutor_requirements:
        raise TuitionValidationError("Vui lòng nhập yêu cầu gia sư.")

    additional_subjects: list[str] = []
    seen_subjects = {subject.lower()}
    for raw_sub in payload.additional_subjects:
        norm = normalize_subject_name(raw_sub)
        if norm and norm.lower() not in seen_subjects:
            additional_subjects.append(norm)
            seen_subjects.add(norm.lower())

    if payload.learning_mode == "in_person":
        public_street = payload.public_street.strip()
        district = normalize_area_name(payload.district)
        raw_area = normalize_area_name(payload.public_area)
        public_area = raw_area or "TP. Hồ Chí Minh"
        raw_full_address = payload.full_address.strip()
        if not public_street:
            raise TuitionValidationError("Hình thức học tại nhà cần nhập Tên đường công khai.")
        if not district:
            raise TuitionValidationError("Hình thức học tại nhà cần nhập Quận / Huyện công khai.")
        if not raw_full_address:
            raise TuitionValidationError("Hình thức học tại nhà cần nhập Địa chỉ học riêng tư.")
        full_address = compose_detailed_address(
            raw_full_address,
            public_street=public_street,
            district=district,
            public_area=public_area,
            learning_mode="in_person",
        )
    else:
        public_street = ""
        district = ""
        public_area = ""
        full_address = ""

    by_day = _validate_slots_non_overlapping(payload.schedule_slots)

    if payload.schedule_type == "fixed":
        if len(payload.schedule_slots) != payload.sessions_per_week:
            raise TuitionValidationError(
                f"Lịch cố định phải có đúng {payload.sessions_per_week} buổi mỗi tuần khớp số buổi đã khai báo."
            )
        for day, ranges in by_day.items():
            day_label = DAY_LABELS_VI.get(day, day)
            for start_min, end_min in ranges:
                slot_duration = end_min - start_min
                if slot_duration != payload.session_minutes:
                    raise TuitionValidationError(
                        f"{day_label}: thời lượng {slot_duration} phút không khớp thời lượng đồng nhất "
                        f"{payload.session_minutes} phút/buổi của yêu cầu."
                    )
    else:
        capacity = sum(
            (end_min - start_min) // payload.session_minutes
            for ranges in by_day.values()
            for start_min, end_min in ranges
        )
        if capacity < payload.sessions_per_week:
            raise TuitionValidationError(
                f"Các khung giờ rảnh hiện tại chỉ đủ xếp {capacity} buổi ({payload.session_minutes} phút/buổi), "
                f"chưa đạt {payload.sessions_per_week} buổi/tuần đã chọn."
            )

    return NormalizedRequestInput(
        title=title,
        subject=subject,
        additional_subjects=additional_subjects,
        public_street=public_street,
        district=district,
        public_area=public_area,
        full_address=full_address,
        student_information=student_information,
        tutor_requirements=tutor_requirements,
        student_notes=payload.student_notes.strip(),
        slots=payload.schedule_slots,
    )


def compute_four_week_estimate(
    *,
    budget: float,
    price_unit: str,
    sessions_per_week: int,
    session_minutes: int | None,
    schedule_type: str,
    slots: list[ScheduleSlotPayload],
) -> float | None:
    """Compute Q2:B 4-week estimate for 'session' or preserve legacy 'hour' DB formula."""
    if budget <= 0 or sessions_per_week < 1:
        return None
    if price_unit == "session":
        return round(budget * 4 * sessions_per_week, 2)
    if schedule_type == "flexible":
        if not session_minutes:
            return None
        return round(budget * 4 * sessions_per_week * (session_minutes / 60.0), 2)
    weekly_hours = sum(
        (parse_hhmm_minutes(s.end_time) - parse_hhmm_minutes(s.start_time)) / 60.0
        for s in slots
    )
    return round(budget * 4 * weekly_hours, 2)
