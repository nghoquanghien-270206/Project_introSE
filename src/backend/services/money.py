"""Exact integer VND calculation, rounding, launch-window and 30-day insurance policy math."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta
from decimal import Decimal, ROUND_HALF_UP
from typing import Sequence
from zoneinfo import ZoneInfo

ICT = ZoneInfo("Asia/Ho_Chi_Minh")
PILOT_START_ICT = datetime(2026, 12, 1, 0, 0, 0, tzinfo=ICT)
PILOT_END_ICT = datetime(2027, 2, 1, 0, 0, 0, tzinfo=ICT)

PILOT_PREPAID_RATE = Decimal("0.3000")
STANDARD_RATE = Decimal("0.3500")
POSTPAID_DEPOSIT_VND = 100_000


def to_ict(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=ICT)
    return dt.astimezone(ICT)


def is_within_launch_window_ict(dt: datetime) -> bool:
    """Launch window runs [2026-12-01 00:00+07:00, 2027-02-01 00:00+07:00)."""
    dt_ict = to_ict(dt)
    return PILOT_START_ICT <= dt_ict < PILOT_END_ICT


def round_final_vnd_to_thousand(raw_amount: Decimal | int, max_bound: int | None = None) -> int:
    """Round final payable/refundable VND half-up to nearest 1,000 VND and clamp >= 0."""
    dec = raw_amount if isinstance(raw_amount, Decimal) else Decimal(str(raw_amount))
    if dec <= 0:
        return 0
    rounded = int((dec / Decimal(1000)).quantize(Decimal("1"), rounding=ROUND_HALF_UP) * 1000)
    if max_bound is not None:
        return min(max(0, rounded), max_bound)
    return max(0, rounded)


def derive_session_duration_minutes(
    schedule_type: str,
    sessions_per_week: int,
    explicit_session_minutes: int | None,
    fixed_slot_minutes: Sequence[int] | None = None,
) -> int:
    """Return agreed session duration in minutes (handles unequal fixed hourly schedules cleanly)."""
    if explicit_session_minutes is not None and explicit_session_minutes > 0:
        return int(explicit_session_minutes)
    if fixed_slot_minutes:
        total = sum(int(m) for m in fixed_slot_minutes)
        if total > 0 and sessions_per_week > 0:
            avg = (Decimal(total) / Decimal(sessions_per_week)).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
            return max(1, int(avg))
    raise ValueError("Cannot derive positive session_duration_minutes for engagement snapshot.")


def calculate_monthly_tuition_vnd(
    tuition_amount_vnd: int,
    tuition_unit: str,
    sessions_per_week: int,
    session_duration_minutes: int | None,
    fixed_slot_minutes: Sequence[int] | None = None,
) -> int:
    """Compute exact 4-week monthly tuition in integer VND."""
    if tuition_amount_vnd <= 0 or sessions_per_week <= 0:
        raise ValueError("Tuition amount and sessions per week must be positive.")

    amount = Decimal(tuition_amount_vnd)
    if tuition_unit == "session":
        raw = amount * Decimal(sessions_per_week) * Decimal(4)
    elif tuition_unit == "hour":
        if fixed_slot_minutes is not None and len(fixed_slot_minutes) > 0:
            total_minutes = sum(int(m) for m in fixed_slot_minutes)
            if total_minutes <= 0:
                raise ValueError("Fixed slot minutes must be positive.")
            raw = amount * (Decimal(total_minutes) / Decimal(60)) * Decimal(4)
        else:
            if session_duration_minutes is None or session_duration_minutes <= 0:
                raise ValueError("session_duration_minutes must be positive for hourly pricing.")
            raw = amount * (Decimal(session_duration_minutes) / Decimal(60)) * Decimal(sessions_per_week) * Decimal(4)
    else:
        raise ValueError(f"Unsupported tuition_unit: {tuition_unit!r}")

    return int(raw.quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def calculate_brokerage_fee_vnd(monthly_tuition_vnd: int, commission_rate: Decimal) -> int:
    """Compute brokerage fee from monthly tuition using exact Decimal rate + final 1,000 VND rounding."""
    if monthly_tuition_vnd <= 0:
        raise ValueError("monthly_tuition_vnd must be positive.")
    return round_final_vnd_to_thousand(Decimal(monthly_tuition_vnd) * commission_rate)


def derive_tuition_per_session_vnd(monthly_tuition_vnd: int, sessions_per_week: int) -> int:
    """Derive exact per-session value (or average fixed session value) across the 4-week baseline."""
    if monthly_tuition_vnd <= 0 or sessions_per_week <= 0:
        raise ValueError("monthly_tuition_vnd and sessions_per_week must be positive.")
    raw = Decimal(monthly_tuition_vnd) / Decimal(sessions_per_week * 4)
    return max(1, int(raw.quantize(Decimal("1"), rounding=ROUND_HALF_UP)))


def calculate_coverage_end_ict(official_start_date: date) -> datetime:
    """Coverage runs inclusively through official_start_date + 30 calendar days at 23:59:59 UTC+7."""
    last_day = official_start_date + timedelta(days=30)
    return datetime.combine(last_day, time(23, 59, 59), tzinfo=ICT)


def is_within_coverage_ict(
    official_start_date: date,
    stop_date: date,
    submitted_at: datetime,
) -> bool:
    """Both stop_date and submission timestamp must fall on/before official_start_date + 30 days in UTC+7."""
    if stop_date < official_start_date:
        return False
    last_day = official_start_date + timedelta(days=30)
    if stop_date > last_day:
        return False
    return to_ict(submitted_at) <= calculate_coverage_end_ict(official_start_date)


def calculate_insurance_refund_vnd(
    fee_paid_vnd: int,
    commission_rate: Decimal | str,
    tuition_per_session_vnd: int,
    sessions_taught: int,
) -> int:
    """Compute UC-19 pro-rata refund: fee_paid - rate * tuition_per_session * sessions_taught, rounded to 1,000 VND."""
    if fee_paid_vnd <= 0:
        raise ValueError("fee_paid_vnd must be positive.")
    if sessions_taught < 0:
        raise ValueError("sessions_taught cannot be negative.")
    rate = commission_rate if isinstance(commission_rate, Decimal) else Decimal(str(commission_rate))
    raw = Decimal(fee_paid_vnd) - (rate * Decimal(tuition_per_session_vnd) * Decimal(sessions_taught))
    return round_final_vnd_to_thousand(raw, max_bound=fee_paid_vnd)
