import sys
import unittest
from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from insurance import estimate_refund, round_vnd_to_thousand


class InsuranceRulesTest(unittest.TestCase):
    def inputs(self):
        return dict(
            official_start_date=date(2026, 11, 16),
            stopped_at=datetime.fromisoformat("2026-12-16T21:00:00+07:00"),
            submitted_at=datetime.fromisoformat("2026-12-16T22:00:00+07:00"),
            fee_paid_vnd=700_000,
            commission_rate=Decimal("0.3500"),
            sessions_taught=2,
            tuition_per_session_vnd=250_000,
        )

    def test_inclusive_last_day_and_refund(self):
        result = estimate_refund(**self.inputs())
        self.assertTrue(result.eligible_for_review)
        self.assertEqual(result.estimated_refund_vnd, 525_000)
        self.assertEqual(result.coverage_end_at.isoformat(), "2026-12-17T00:00:00+07:00")

    def test_expiry_and_unsettled_fee(self):
        data = self.inputs()
        data["submitted_at"] = datetime.fromisoformat("2026-12-17T00:00:00+07:00")
        self.assertEqual(estimate_refund(**data).reason, "request_outside_coverage")
        data["submitted_at"] = datetime.fromisoformat("2026-12-16T22:00:00+07:00")
        data["fee_paid_vnd"] = 0
        self.assertEqual(estimate_refund(**data).reason, "no_settled_fee")

    def test_rounding_and_cap(self):
        self.assertEqual(round_vnd_to_thousand(Decimal("100499")), 100000)
        self.assertEqual(round_vnd_to_thousand(Decimal("100500")), 101000)
        data = self.inputs()
        data["sessions_taught"] = 1
        self.assertEqual(estimate_refund(**data).estimated_refund_vnd, 613000)
        data["sessions_taught"] = 100
        self.assertEqual(estimate_refund(**data).estimated_refund_vnd, 0)

    def test_cancelled_before_first_lesson_can_estimate_full_paid_fee(self):
        data = self.inputs()
        data["sessions_taught"] = 0
        data["stopped_at"] = datetime.fromisoformat("2026-11-17T08:00:00+07:00")
        data["submitted_at"] = datetime.fromisoformat("2026-11-17T09:00:00+07:00")
        result = estimate_refund(**data)
        self.assertTrue(result.eligible_for_review)
        self.assertEqual(result.estimated_refund_vnd, 700_000)


if __name__ == "__main__":
    unittest.main()
