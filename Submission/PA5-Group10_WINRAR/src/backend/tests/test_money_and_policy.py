import sys
import unittest
from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from services.money import (
    calculate_brokerage_fee_vnd,
    calculate_coverage_end_ict,
    calculate_insurance_refund_vnd,
    calculate_monthly_tuition_vnd,
    derive_session_duration_minutes,
    derive_tuition_per_session_vnd,
    is_within_coverage_ict,
    is_within_launch_window_ict,
    round_final_vnd_to_thousand,
)


class MoneyAndPolicyTest(unittest.TestCase):
    def test_monthly_tuition_formulas_and_unequal_fixed_hours(self):
        # 200,000/hour * 2h * 2 sessions/week * 4 = 3,200,000 VND
        self.assertEqual(
            calculate_monthly_tuition_vnd(200_000, "hour", 2, 120),
            3_200_000,
        )
        # Per-session pricing: 250,000 * 2 * 4 = 2,000,000 VND
        self.assertEqual(
            calculate_monthly_tuition_vnd(250_000, "session", 2, 90),
            2_000_000,
        )
        # Unequal fixed hourly sessions: Tue 90m + Thu 120m = 210m (3.5h/wk) * 4 * 200,000 = 2,800,000 VND
        self.assertEqual(
            calculate_monthly_tuition_vnd(200_000, "hour", 2, None, fixed_slot_minutes=[90, 120]),
            2_800_000,
        )
        self.assertEqual(derive_session_duration_minutes("fixed", 2, None, [90, 120]), 105)
        self.assertEqual(derive_tuition_per_session_vnd(2_800_000, 2), 350_000)

    def test_half_up_thousand_rounding_and_clamps(self):
        self.assertEqual(round_final_vnd_to_thousand(Decimal("100499")), 100_000)
        self.assertEqual(round_final_vnd_to_thousand(Decimal("100500")), 101_000)
        self.assertEqual(round_final_vnd_to_thousand(Decimal("612500")), 613_000)
        self.assertEqual(round_final_vnd_to_thousand(Decimal("-5000")), 0)
        self.assertEqual(round_final_vnd_to_thousand(Decimal("900000"), max_bound=700_000), 700_000)

    def test_brokerage_and_insurance_refund_rounding(self):
        self.assertEqual(calculate_brokerage_fee_vnd(3_200_000, Decimal("0.3000")), 960_000)
        self.assertEqual(calculate_brokerage_fee_vnd(3_200_000, Decimal("0.3500")), 1_120_000)
        # 700,000 - (0.35 * 250,000 * 1) = 612,500 -> 613,000 VND
        self.assertEqual(
            calculate_insurance_refund_vnd(700_000, Decimal("0.3500"), 250_000, 1),
            613_000,
        )
        # 2 taught sessions -> 525,000 VND exact
        self.assertEqual(
            calculate_insurance_refund_vnd(700_000, Decimal("0.3500"), 250_000, 2),
            525_000,
        )
        # Exceeding fee (e.g., 8 lessons * 0.35 * 250,000 = 700,000) clamps to 0
        self.assertEqual(
            calculate_insurance_refund_vnd(700_000, Decimal("0.3500"), 250_000, 8),
            0,
        )

    def test_launch_window_utc_plus_7_boundaries(self):
        # 2026-11-30 23:59:59+07:00 -> False
        self.assertFalse(is_within_launch_window_ict(datetime.fromisoformat("2026-11-30T23:59:59+07:00")))
        # 2026-12-01 00:00:00+07:00 (which is 2026-11-30 17:00:00Z in UTC!) -> True
        self.assertTrue(is_within_launch_window_ict(datetime(2026, 11, 30, 17, 0, 0, tzinfo=timezone.utc)))
        # 2027-01-31 23:59:59+07:00 (2027-01-31 16:59:59Z) -> True
        self.assertTrue(is_within_launch_window_ict(datetime(2027, 1, 31, 16, 59, 59, tzinfo=timezone.utc)))
        # 2027-02-01 00:00:00+07:00 (2027-01-31 17:00:00Z) -> False
        self.assertFalse(is_within_launch_window_ict(datetime(2027, 1, 31, 17, 0, 0, tzinfo=timezone.utc)))

    def test_30_day_coverage_boundary_ict(self):
        start = date(2026, 11, 16)
        end_ict = calculate_coverage_end_ict(start)
        self.assertEqual(end_ict.isoformat(), "2026-12-16T23:59:59+07:00")
        self.assertTrue(
            is_within_coverage_ict(start, date(2026, 12, 16), datetime.fromisoformat("2026-12-16T21:00:00+07:00"))
        )
        self.assertFalse(
            is_within_coverage_ict(start, date(2026, 12, 17), datetime.fromisoformat("2026-12-17T00:00:00+07:00"))
        )


if __name__ == "__main__":
    unittest.main()
