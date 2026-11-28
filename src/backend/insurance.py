"""Pure insurance rules; persistence and payment verification belong to X1 integration."""

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP

VIETNAM = timezone(timedelta(hours=7))
THOUSAND = Decimal("1000")


@dataclass(frozen=True)
class InsuranceEstimate:
    coverage_end_at: datetime
    eligible_for_review: bool
    reason: str | None
    estimated_refund_vnd: int | None


def round_vnd_to_thousand(amount: Decimal) -> int:
    if amount < 0:
        raise ValueError("Amount must not be negative")
    return int((amount / THOUSAND).quantize(Decimal("1"), rounding=ROUND_HALF_UP) * THOUSAND)


def coverage_end(official_start_date: date) -> datetime:
    # The covered date is start + 30 calendar days; midnight after it is exclusive.
    return datetime.combine(official_start_date + timedelta(days=31), time.min, VIETNAM)


def estimate_refund(
    *,
    official_start_date: date,
    stopped_at: datetime,
    submitted_at: datetime,
    fee_paid_vnd: int,
    commission_rate: Decimal,
    sessions_taught: int,
    tuition_per_session_vnd: int,
) -> InsuranceEstimate:
    if stopped_at.tzinfo is None or submitted_at.tzinfo is None:
        raise ValueError("Timestamps must include a time zone")
    if fee_paid_vnd < 0 or tuition_per_session_vnd < 0 or sessions_taught < 0:
        raise ValueError("Money and session count must not be negative")
    if not Decimal("0") <= commission_rate <= Decimal("1"):
        raise ValueError("Commission rate must be between 0 and 1")

    end_exclusive = coverage_end(official_start_date)
    start_inclusive = datetime.combine(official_start_date, time.min, VIETNAM)
    reason = None
    if fee_paid_vnd == 0:
        reason = "no_settled_fee"
    elif stopped_at.astimezone(VIETNAM) < start_inclusive:
        reason = "stop_before_start"
    elif stopped_at.astimezone(VIETNAM) >= end_exclusive:
        reason = "stop_outside_coverage"
    elif submitted_at.astimezone(VIETNAM) >= end_exclusive:
        reason = "request_outside_coverage"
    elif submitted_at < stopped_at:
        reason = "request_before_stop"

    if reason:
        return InsuranceEstimate(end_exclusive, False, reason, None)

    deduction = commission_rate * Decimal(sessions_taught) * Decimal(tuition_per_session_vnd)
    raw = max(Decimal("0"), Decimal(fee_paid_vnd) - deduction)
    rounded = min(fee_paid_vnd, round_vnd_to_thousand(raw))
    return InsuranceEstimate(end_exclusive, True, None, rounded)
