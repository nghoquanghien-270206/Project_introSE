import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from schemas.schedule_report import ScheduleReportRequest


class ScheduleReportValidationTest(unittest.TestCase):
    def test_unique_weekdays_valid(self):
        req = ScheduleReportRequest(
            engagement_id=uuid4(),
            report_kind="weekly_schedule",
            weekly_weekdays=["monday", "wednesday", "friday"],
        )
        self.assertEqual(len(req.weekly_weekdays), 3)

    def test_duplicate_weekdays_raise_error(self):
        with self.assertRaises(ValueError):
            ScheduleReportRequest(
                engagement_id=uuid4(),
                report_kind="weekly_schedule",
                weekly_weekdays=["monday", "monday"],
            )

    def test_postpaid_first_trial_requires_times(self):
        with self.assertRaises(ValueError):
            ScheduleReportRequest(
                engagement_id=uuid4(),
                report_kind="first_trial",
                first_trial_start_at=None,
                first_trial_end_at=None,
            )

    def test_postpaid_first_trial_end_after_start(self):
        start = datetime(2026, 12, 1, 18, 0, tzinfo=timezone.utc)
        end = datetime(2026, 12, 1, 17, 0, tzinfo=timezone.utc)
        with self.assertRaises(ValueError):
            ScheduleReportRequest(
                engagement_id=uuid4(),
                report_kind="first_trial",
                first_trial_start_at=start,
                first_trial_end_at=end,
            )


if __name__ == "__main__":
    unittest.main()
