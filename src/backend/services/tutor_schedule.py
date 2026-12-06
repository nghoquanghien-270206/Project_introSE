from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any
from uuid import UUID
from zoneinfo import ZoneInfo

import httpx

from dependencies.auth import AuthContext
from schemas.tutor_profiles import (
    AvailabilityOverlayEntry,
    AvailabilitySlotItem,
    MonitoringFilter,
    ReportableClassItem,
    ScheduleLessonEntry,
    ScheduleOverlapWarning,
    ScheduleSlotSegment,
    TutorScheduleResponse,
    UnresolvedClassItem,
    api_error,
)
from services.tutor_credentials import auth_headers
from services.tutor_profiles import require_tutor_mode

VN_TZ = ZoneInfo("Asia/Ho_Chi_Minh")

WEEKDAY_NAMES = (
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
)


def parse_hhmm_to_minutes(value: str) -> int:
    parts = value.strip().split(":")
    if len(parts) < 2:
        raise ValueError(f"Invalid time format: {value}")
    return int(parts[0]) * 60 + int(parts[1])


def minutes_to_hhmm(minutes: int) -> str:
    hours, mins = divmod(minutes, 60)
    return f"{hours:02d}:{mins:02d}"


def _parse_date(raw: Any) -> date | None:
    if raw is None or raw == "":
        return None
    if isinstance(raw, date) and not isinstance(raw, datetime):
        return raw
    return date.fromisoformat(str(raw)[:10])


def _parse_dt_vn(raw: Any) -> datetime | None:
    if not raw:
        return None
    text = str(raw).replace("Z", "+00:00")
    dt = datetime.fromisoformat(text)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=VN_TZ)
    return dt.astimezone(VN_TZ)


def compute_monitoring_window(
    official_start: date | None,
    today_vn: date,
) -> tuple[date | None, date | None, MonitoringFilter]:
    if official_start is None:
        return None, None, "monitoring"
    end_date = official_start + timedelta(days=29)
    status: MonitoringFilter = "ended" if today_vn > end_date else "monitoring"
    return official_start, end_date, status


def split_availability_against_lessons(
    slot_start_min: int,
    slot_end_min: int,
    active_lessons_on_day: list[tuple[int, int, str]],
) -> list[ScheduleSlotSegment]:
    """Split a learner availability window at every active lesson intersection boundary."""
    if slot_end_min <= slot_start_min:
        return []

    boundaries: set[int] = {slot_start_min, slot_end_min}
    for l_start, l_end, _ in active_lessons_on_day:
        if max(slot_start_min, l_start) < min(slot_end_min, l_end):
            boundaries.add(max(slot_start_min, l_start))
            boundaries.add(min(slot_end_min, l_end))

    sorted_points = sorted(boundaries)
    segments: list[ScheduleSlotSegment] = []
    for idx in range(len(sorted_points) - 1):
        seg_start = sorted_points[idx]
        seg_end = sorted_points[idx + 1]
        if seg_end <= seg_start:
            continue
        conflicting: list[str] = []
        for l_start, l_end, title in active_lessons_on_day:
            if max(seg_start, l_start) < min(seg_end, l_end) and title not in conflicting:
                conflicting.append(title)
        kind = "conflict" if conflicting else "free"
        # Merge adjacent free segments if any
        if segments and segments[-1].kind == "free" and kind == "free":
            segments[-1] = ScheduleSlotSegment(
                start_time=segments[-1].start_time,
                end_time=minutes_to_hhmm(seg_end),
                kind="free",
                conflicting_classes=[],
            )
        else:
            segments.append(
                ScheduleSlotSegment(
                    start_time=minutes_to_hhmm(seg_start),
                    end_time=minutes_to_hhmm(seg_end),
                    kind=kind,
                    conflicting_classes=conflicting,
                )
            )
    return segments


def project_schedule_rows(
    rows: list[dict[str, Any]],
    *,
    week_start: date | None = None,
    monitoring_filter: MonitoringFilter = "monitoring",
    compare_engagement_id: UUID | None = None,
    today_vn: date | None = None,
) -> TutorScheduleResponse:
    """Pure projection from public.tutor_schedule_overview rows into UTC+7 UC-11 response."""
    ref_today = today_vn or datetime.now(VN_TZ).date()
    effective_week_start = week_start or (ref_today - timedelta(days=ref_today.weekday()))
    effective_week_end = effective_week_start + timedelta(days=6)

    lessons: list[ScheduleLessonEntry] = []
    unresolved_classes: list[UnresolvedClassItem] = []
    reportable_classes: list[ReportableClassItem] = []
    seen_reportable_ids: set[UUID] = set()

    for row in rows:
        eng_id = UUID(str(row["engagement_id"]))
        class_title = str(row.get("class_title") or "Lớp học")
        subject = str(row.get("subject") or "")
        grade = str(row.get("grade") or "")
        learner_name = str(row.get("learner_display_name") or "")
        learning_mode = "online" if row.get("learning_mode") == "online" else "in_person"
        raw_schedule_type = str(row.get("schedule_type") or "flexible").strip().lower()
        schedule_type = "flexible" if raw_schedule_type in ("flexible", "arrange_later") else raw_schedule_type
        eng_status = str(row.get("engagement_status") or "")
        payment_plan = row.get("payment_plan")
        commission_rate = float(row["commission_rate"]) if row.get("commission_rate") is not None else None
        official_start = _parse_date(row.get("official_start_date"))
        mon_start, mon_end, mon_status = compute_monitoring_window(official_start, ref_today)

        is_cancelled = eng_status == "cancelled"
        lesson_status = "cancelled" if is_cancelled else "recorded"
        contact_released_dt = _parse_dt_vn(row.get("contact_released_at"))
        is_prepaid_fixed_committed = (
            payment_plan == "prepaid"
            and schedule_type == "fixed"
            and not is_cancelled
            and (contact_released_dt is not None or eng_status in ("assigned", "active", "completed"))
        )

        if (
            mon_status == "monitoring"
            and not is_cancelled
            and contact_released_dt is not None
            and row.get("schedule_report_id") is None
            and not (payment_plan == "prepaid" and schedule_type == "fixed")
            and eng_id not in seen_reportable_ids
        ):
            seen_reportable_ids.add(eng_id)
            reportable_classes.append(
                ReportableClassItem(
                    engagement_id=eng_id,
                    class_title=class_title,
                    subject=subject,
                    grade=grade,
                    learner_display_name=learner_name,
                    payment_plan=payment_plan,
                    commission_rate=commission_rate,
                    schedule_type=schedule_type,
                    contact_released_at=contact_released_dt,
                )
            )

        # Unresolved availability: active engagement without a submitted schedule report (excluding prepaid_fixed which keeps posted slots)
        raw_avail = row.get("request_availability_slots") or []
        if (
            not is_cancelled
            and not is_prepaid_fixed_committed
            and row.get("schedule_report_id") is None
            and isinstance(raw_avail, list)
            and raw_avail
        ):
            avail_items = [
                AvailabilitySlotItem(
                    day_of_week=str(s["day_of_week"]).lower(),
                    start_time=str(s["start_time"]),
                    end_time=str(s["end_time"]),
                )
                for s in raw_avail
                if s.get("day_of_week") and s.get("start_time") and s.get("end_time")
            ]
            if avail_items:
                unresolved_classes.append(
                    UnresolvedClassItem(
                        engagement_id=eng_id,
                        class_title=class_title,
                        subject=subject,
                        grade=grade,
                        learner_display_name=learner_name,
                        request_availability_slots=avail_items,
                    )
                )

        if mon_status != monitoring_filter:
            continue

        # Project first trial lesson if within displayed week
        trial_start_dt = _parse_dt_vn(row.get("first_trial_start_at"))
        trial_end_dt = _parse_dt_vn(row.get("first_trial_end_at"))
        if trial_start_dt and trial_end_dt:
            t_date = trial_start_dt.date()
            if effective_week_start <= t_date <= effective_week_end:
                lessons.append(
                    ScheduleLessonEntry(
                        entry_id=f"{eng_id}-trial-{t_date.isoformat()}",
                        engagement_id=eng_id,
                        date=t_date,
                        start_time=trial_start_dt.strftime("%H:%M"),
                        end_time=trial_end_dt.strftime("%H:%M"),
                        class_title=class_title,
                        subject=subject,
                        grade=grade,
                        learner_display_name=learner_name,
                        learning_mode=learning_mode,
                        schedule_type=schedule_type,
                        payment_plan=payment_plan,
                        commission_rate=commission_rate,
                        monitoring_start_date=mon_start,
                        monitoring_end_date=mon_end,
                        monitoring_status=mon_status,
                        lesson_type="trial",
                        status=lesson_status,
                    )
                )

        # Project recurring weekly_slots strictly within [effective_week_start, effective_week_end]
        # AND within class-specific 30-day monitoring window (or from request_availability_slots for prepaid_fixed!)
        weekly_slots = row.get("weekly_slots") or []
        if (not isinstance(weekly_slots, list) or not weekly_slots) and is_prepaid_fixed_committed and isinstance(raw_avail, list):
            weekly_slots = raw_avail
        effective_start_floor = mon_start or (contact_released_dt.date() if is_prepaid_fixed_committed and contact_released_dt else None)
        if isinstance(weekly_slots, list) and weekly_slots:
            for offset in range(7):
                day_date = effective_week_start + timedelta(days=offset)
                if effective_start_floor and day_date < effective_start_floor:
                    continue
                if mon_end and day_date > mon_end:
                    continue
                weekday_key = WEEKDAY_NAMES[day_date.weekday()]
                for idx, slot in enumerate(weekly_slots):
                    slot_day = str(slot.get("day_of_week") or slot.get("weekday") or "").lower()
                    if slot_day != weekday_key:
                        continue
                    s_time = str(slot.get("start_time", ""))
                    e_time = str(slot.get("end_time", ""))
                    if not s_time or not e_time:
                        continue
                    # Avoid duplicating the exact trial slot if same date/time
                    if (
                        trial_start_dt
                        and trial_start_dt.date() == day_date
                        and trial_start_dt.strftime("%H:%M") == s_time
                    ):
                        continue
                    lessons.append(
                        ScheduleLessonEntry(
                            entry_id=f"{eng_id}-official-{day_date.isoformat()}-{idx}",
                            engagement_id=eng_id,
                            date=day_date,
                            start_time=s_time,
                            end_time=e_time,
                            class_title=class_title,
                            subject=subject,
                            grade=grade,
                            learner_display_name=learner_name,
                            learning_mode=learning_mode,
                            schedule_type=schedule_type,
                            payment_plan=payment_plan,
                            commission_rate=commission_rate,
                            monitoring_start_date=mon_start,
                            monitoring_end_date=mon_end,
                            monitoring_status=mon_status,
                            lesson_type="official",
                            status=lesson_status,
                        )
                    )

    # Sort chronologically
    lessons.sort(key=lambda item: (item.date, item.start_time, item.end_time, item.class_title))

    # Build active (non-cancelled) lesson interval map by date for overlap detection
    active_by_date: dict[date, list[tuple[int, int, str, str]]] = {}
    for lesson in lessons:
        if lesson.status == "cancelled":
            continue
        s_min = parse_hhmm_to_minutes(lesson.start_time)
        e_min = parse_hhmm_to_minutes(lesson.end_time)
        active_by_date.setdefault(lesson.date, []).append((s_min, e_min, lesson.class_title, lesson.entry_id))

    # Compute recorded-vs-recorded overlap warnings (retaining both lessons)
    for lesson in lessons:
        if lesson.status == "cancelled":
            continue
        s_min = parse_hhmm_to_minutes(lesson.start_time)
        e_min = parse_hhmm_to_minutes(lesson.end_time)
        warnings: list[ScheduleOverlapWarning] = []
        for o_start, o_end, o_title, o_id in active_by_date.get(lesson.date, []):
            if o_id == lesson.entry_id:
                continue
            ov_start = max(s_min, o_start)
            ov_end = min(e_min, o_end)
            if ov_start < ov_end:
                warnings.append(
                    ScheduleOverlapWarning(
                        start_time=minutes_to_hhmm(ov_start),
                        end_time=minutes_to_hhmm(ov_end),
                        conflicting_class_title=o_title,
                    )
                )
        lesson.overlap_warnings = warnings

    # Compute optional availability overlay for compare_engagement_id
    overlays: list[AvailabilityOverlayEntry] = []
    if compare_engagement_id is not None:
        target = next((u for u in unresolved_classes if u.engagement_id == compare_engagement_id), None)
        if target is not None:
            for offset in range(7):
                day_date = effective_week_start + timedelta(days=offset)
                weekday_key = WEEKDAY_NAMES[day_date.weekday()]
                day_active = [(s, e, t) for s, e, t, _ in active_by_date.get(day_date, [])]
                for slot in target.request_availability_slots:
                    if slot.day_of_week != weekday_key:
                        continue
                    slot_s = parse_hhmm_to_minutes(slot.start_time)
                    slot_e = parse_hhmm_to_minutes(slot.end_time)
                    segments = split_availability_against_lessons(slot_s, slot_e, day_active)
                    overlays.append(
                        AvailabilityOverlayEntry(
                            engagement_id=target.engagement_id,
                            date=day_date,
                            start_time=slot.start_time,
                            end_time=slot.end_time,
                            segments=segments,
                        )
                    )

    return TutorScheduleResponse(
        timezone="Asia/Ho_Chi_Minh",
        week_start=effective_week_start,
        week_end=effective_week_end,
        monitoring_filter=monitoring_filter,
        lessons=lessons,
        unresolved_classes=unresolved_classes,
        availability_overlays=overlays,
        reportable_classes=reportable_classes,
    )


async def get_my_tutor_schedule(
    client: httpx.AsyncClient,
    context: AuthContext,
    *,
    week_start: date | None = None,
    monitoring_filter: MonitoringFilter = "monitoring",
    compare_engagement_id: UUID | None = None,
) -> TutorScheduleResponse:
    require_tutor_mode(context)

    try:
        res = await client.get(
            "/rest/v1/tutor_schedule_overview",
            headers=auth_headers(context),
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải lịch dạy lúc này. Vui lòng thử lại.") from exc

    if res.status_code in (401, 403):
        raise api_error(403, "TUTOR_SCHEDULE_FORBIDDEN", "Bạn không có quyền xem lịch dạy này.")
    if not res.is_success:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải lịch dạy lúc này. Vui lòng thử lại.")

    rows = res.json()
    if not isinstance(rows, list):
        raise api_error(503, "SERVICE_UNAVAILABLE", "Dữ liệu lịch dạy không hợp lệ.")

    return project_schedule_rows(
        rows,
        week_start=week_start,
        monitoring_filter=monitoring_filter,
        compare_engagement_id=compare_engagement_id,
    )
