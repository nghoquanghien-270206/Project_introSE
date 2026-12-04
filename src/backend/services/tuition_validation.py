from collections import defaultdict
from dataclasses import dataclass
from typing import Any, Sequence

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

WEEKDAY_ORDER: dict[str, int] = {
    "monday": 0,
    "tuesday": 1,
    "wednesday": 2,
    "thursday": 3,
    "friday": 4,
    "saturday": 5,
    "sunday": 6,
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
    session_minutes: int | None
    lesson_durations_minutes: list[int] | None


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


def canonicalize_slots(slots: Sequence[ScheduleSlotPayload]) -> list[ScheduleSlotPayload]:
    """Return slots sorted by canonical weekday (Monday..Sunday), start_time, end_time."""
    normalized = [
        ScheduleSlotPayload(
            day_of_week=s.day_of_week,
            start_time=format_hhmm(s.start_time),
            end_time=format_hhmm(s.end_time),
        )
        for s in slots
    ]
    return sorted(
        normalized,
        key=lambda s: (
            WEEKDAY_ORDER.get(s.day_of_week, 99),
            parse_hhmm_minutes(s.start_time),
            parse_hhmm_minutes(s.end_time),
        ),
    )


def common_duration_summary(durations: Sequence[int]) -> int | None:
    """Return the shared duration if non-empty and all lessons agree; otherwise None."""
    if not durations:
        return None
    first = int(durations[0])
    if all(int(d) == first for d in durations):
        return first
    return None


def coalesce_same_day_windows(
    by_day: dict[str, list[tuple[int, int]]],
) -> dict[str, list[tuple[int, int]]]:
    """Merge exactly touching windows on the same weekday for feasibility & containment checks."""
    coalesced: dict[str, list[tuple[int, int]]] = {}
    for day, ranges in by_day.items():
        ordered = sorted(ranges, key=lambda r: (r[0], r[1]))
        merged: list[tuple[int, int]] = []
        for start_min, end_min in ordered:
            if merged and start_min == merged[-1][1]:
                merged[-1] = (merged[-1][0], end_min)
            else:
                merged.append((start_min, end_min))
        coalesced[day] = merged
    return coalesced


def windows_fit_lessons_exact(
    durations: Sequence[int],
    window_capacities: Sequence[int],
) -> bool:
    """Exact subset DP checking if all lessons (<=7) can be packed into blocks (<=28)."""
    n = len(durations)
    if n == 0:
        return True
    if n > 7:
        return False
    if any(int(d) <= 0 for d in durations):
        return False

    full_mask = (1 << n) - 1
    mask_sum = [0] * (1 << n)
    for mask in range(1, 1 << n):
        lsb = mask & -mask
        idx = lsb.bit_length() - 1
        mask_sum[mask] = mask_sum[mask ^ lsb] + int(durations[idx])

    reachable: set[int] = {0}
    for raw_cap in window_capacities:
        cap = int(raw_cap)
        if cap <= 0:
            continue
        next_reachable = set(reachable)
        for mask in reachable:
            rem = full_mask ^ mask
            sub = rem
            while sub:
                if mask_sum[sub] <= cap:
                    next_reachable.add(mask | sub)
                sub = (sub - 1) & rem
        reachable = next_reachable
        if full_mask in reachable:
            return True
    return full_mask in reachable


def resolve_request_durations(
    *,
    schedule_type: str,
    sessions_per_week: int,
    slots: Sequence[ScheduleSlotPayload],
    stored_durations: Sequence[int] | None = None,
    stored_session_minutes: int | None = None,
) -> tuple[list[int], int | None, list[ScheduleSlotPayload]]:
    """Derive canonical (lesson_durations_minutes, truthful session_minutes, canonical_slots)."""
    canonical_slots = canonicalize_slots(slots)
    if schedule_type == "fixed":
        durations = [
            parse_hhmm_minutes(s.end_time) - parse_hhmm_minutes(s.start_time)
            for s in canonical_slots
            if parse_hhmm_minutes(s.end_time) > parse_hhmm_minutes(s.start_time)
        ]
        if durations:
            return durations, common_duration_summary(durations), canonical_slots
        # Incomplete legacy fixed row with no slots loaded
        return [], (int(stored_session_minutes) if stored_session_minutes else None), canonical_slots

    if stored_durations and len(stored_durations) > 0:
        durations = [int(d) for d in stored_durations if int(d) > 0]
        if durations:
            return durations, common_duration_summary(durations), canonical_slots

    if stored_session_minutes is not None and int(stored_session_minutes) > 0 and sessions_per_week >= 1:
        scalar = int(stored_session_minutes)
        durations = [scalar] * int(sessions_per_week)
        return durations, scalar, canonical_slots

    return [], None, canonical_slots


def build_canonical_lesson_terms(
    *,
    schedule_type: str,
    sessions_per_week: int,
    slots: Sequence[ScheduleSlotPayload],
    stored_durations: Sequence[int] | None = None,
    stored_session_minutes: int | None = None,
) -> dict[str, Any] | None:
    """Build canonical version-1 lesson_terms object, or None if source terms are incomplete."""
    durations, _, canonical_slots = resolve_request_durations(
        schedule_type=schedule_type,
        sessions_per_week=sessions_per_week,
        slots=slots,
        stored_durations=stored_durations,
        stored_session_minutes=stored_session_minutes,
    )
    if not durations or len(durations) != int(sessions_per_week) or not canonical_slots:
        return None
    if schedule_type == "fixed" and len(canonical_slots) != int(sessions_per_week):
        return None
    return {
        "version": 1,
        "schedule_type": schedule_type,
        "sessions_per_week": int(sessions_per_week),
        "lesson_durations_minutes": durations,
        "schedule_slots": [
            {
                "day_of_week": s.day_of_week,
                "start_time": format_hhmm(s.start_time),
                "end_time": format_hhmm(s.end_time),
            }
            for s in canonical_slots
        ],
    }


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


def validate_and_normalize_create_payload(payload: CreateTuitionRequestPayload) -> NormalizedRequestInput:
    """Validate per-lesson durations, exact flexible packing, Q2:B counts, Q3:A session unit, and privacy fields."""
    if payload.price_unit != "session":
        raise TuitionValidationError("Yêu cầu học mới bắt buộc dùng đơn vị học phí theo buổi ('session').")

    title = " ".join(payload.title.strip().split())
    subject = normalize_subject_name(payload.subject)
    if len(title) < 5:
        raise TuitionValidationError("Tiêu đề yêu cầu học cần tối thiểu 5 ký tự.")
    if len(subject) < 2:
        raise TuitionValidationError("Vui lòng chọn môn học chính hợp lệ.")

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
        public_area = normalize_area_name(payload.public_area)
        full_address = payload.full_address.strip()
        if not public_street:
            raise TuitionValidationError("Hình thức học tại nhà cần nhập Tên đường công khai.")
        if not district:
            raise TuitionValidationError("Hình thức học tại nhà cần nhập Quận / Huyện công khai.")
        if not full_address:
            raise TuitionValidationError("Hình thức học tại nhà cần nhập Địa chỉ học riêng tư.")
    else:
        public_street = ""
        district = ""
        public_area = ""
        full_address = ""

    by_day = _validate_slots_non_overlapping(payload.schedule_slots)
    canonical_slots = canonicalize_slots(payload.schedule_slots)

    if payload.schedule_type == "fixed":
        if payload.lesson_durations_minutes is not None:
            raise TuitionValidationError(
                "Lịch cố định tự tính thời lượng từ từng khung giờ buổi học, không gửi mảng thời lượng riêng."
            )
        if len(canonical_slots) != payload.sessions_per_week:
            raise TuitionValidationError(
                f"Lịch cố định phải có đúng {payload.sessions_per_week} buổi mỗi tuần khớp số buổi đã khai báo."
            )
        durations = [
            parse_hhmm_minutes(s.end_time) - parse_hhmm_minutes(s.start_time)
            for s in canonical_slots
        ]
        common = common_duration_summary(durations)
        if payload.session_minutes is not None:
            if common is None or payload.session_minutes != common:
                raise TuitionValidationError(
                    f"Thời lượng chung ({payload.session_minutes} phút/buổi) không khớp thời lượng thực tế của các buổi lịch cố định."
                )
        persisted_durations: list[int] | None = None
        persisted_scalar = common
    else:
        if payload.lesson_durations_minutes is not None:
            raw_list = payload.lesson_durations_minutes
            if len(raw_list) != payload.sessions_per_week:
                raise TuitionValidationError(
                    f"Danh sách thời lượng phải có đúng {payload.sessions_per_week} buổi khớp số buổi/tuần đã chọn."
                )
            durations = []
            for idx, entry in enumerate(raw_list, start=1):
                if isinstance(entry, bool) or not isinstance(entry, int) or not (1 <= entry <= 1440):
                    raise TuitionValidationError(
                        f"Thời lượng buổi {idx} phải là số nguyên từ 1 đến 1440 phút."
                    )
                durations.append(entry)
            common = common_duration_summary(durations)
            if payload.session_minutes is not None:
                if common is None or payload.session_minutes != common:
                    raise TuitionValidationError(
                        "Thời lượng chung (session_minutes) mâu thuẫn với danh sách thời lượng từng buổi."
                    )
        else:
            if payload.session_minutes is None:
                raise TuitionValidationError(
                    "Lịch linh hoạt cần nhập thời lượng cho từng buổi học hoặc thời lượng chung hợp lệ."
                )
            durations = [payload.session_minutes] * payload.sessions_per_week
            common = payload.session_minutes

        coalesced = coalesce_same_day_windows(by_day)
        capacities = [
            end_min - start_min
            for ranges in coalesced.values()
            for start_min, end_min in ranges
        ]
        if not windows_fit_lessons_exact(durations, capacities):
            raise TuitionValidationError(
                "Các khung giờ rảnh hiện tại không thể xếp đủ toàn bộ các buổi học với thời lượng đã khai báo."
            )
        persisted_durations = durations
        persisted_scalar = common

    return NormalizedRequestInput(
        title=title,
        subject=subject,
        additional_subjects=additional_subjects,
        public_street=public_street,
        district=district,
        public_area=public_area,
        full_address=full_address,
        student_information=payload.student_information.strip(),
        tutor_requirements=payload.tutor_requirements.strip(),
        student_notes=payload.student_notes.strip(),
        slots=canonical_slots,
        session_minutes=persisted_scalar,
        lesson_durations_minutes=persisted_durations,
    )


def compute_four_week_estimate(
    *,
    budget: float,
    price_unit: str,
    sessions_per_week: int,
    session_minutes: int | None,
    schedule_type: str,
    slots: list[ScheduleSlotPayload],
    lesson_durations_minutes: Sequence[int] | None = None,
) -> float | None:
    """Compute Q2:B 4-week estimate for 'session' or preserve legacy 'hour' DB formula."""
    if budget <= 0 or sessions_per_week < 1:
        return None
    if price_unit == "session":
        return round(budget * 4 * sessions_per_week, 2)
    if schedule_type == "flexible":
        if lesson_durations_minutes and len(lesson_durations_minutes) == sessions_per_week:
            total_hours = sum(int(m) for m in lesson_durations_minutes) / 60.0
            return round(budget * 4 * total_hours, 2)
        if not session_minutes:
            return None
        return round(budget * 4 * sessions_per_week * (session_minutes / 60.0), 2)
    weekly_hours = sum(
        (parse_hhmm_minutes(s.end_time) - parse_hhmm_minutes(s.start_time)) / 60.0
        for s in slots
    )
    return round(budget * 4 * weekly_hours, 2)
