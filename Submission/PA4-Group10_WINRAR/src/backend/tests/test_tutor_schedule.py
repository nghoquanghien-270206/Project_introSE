import sys
import unittest
from datetime import date
from pathlib import Path
from uuid import UUID

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app  # noqa: E402
from services.tutor_schedule import (  # noqa: E402
    parse_hhmm_to_minutes,
    project_schedule_rows,
    split_availability_against_lessons,
)

TUTOR_ID = UUID("11111111-1234-4123-8123-111111111111")
LEARNER_ID = UUID("22222222-1234-4123-8123-222222222222")
ENG_TOAN = UUID("aaaa1111-1234-4123-8123-111111111111")
ENG_LY = UUID("bbbb2222-1234-4123-8123-111111111111")
ENG_HOA = UUID("cccc3333-1234-4123-8123-111111111111")
ENG_CANCELLED = UUID("dddd4444-1234-4123-8123-111111111111")
ENG_ENDED = UUID("eeee5555-1234-4123-8123-111111111111")


class TutorScheduleEngineTest(unittest.TestCase):
    def test_minute_level_partial_and_multi_lesson_split(self):
        # Availability 18:00-21:00 vs Lesson A 19:00-20:00 -> 18:00-19:00 free, 19:00-20:00 conflict, 20:00-21:00 free
        segs = split_availability_against_lessons(
            parse_hhmm_to_minutes("18:00"),
            parse_hhmm_to_minutes("21:00"),
            [(parse_hhmm_to_minutes("19:00"), parse_hhmm_to_minutes("20:00"), "Toán 9")],
        )
        self.assertEqual(
            [(s.start_time, s.end_time, s.kind, s.conflicting_classes) for s in segs],
            [
                ("18:00", "19:00", "free", []),
                ("19:00", "20:00", "conflict", ["Toán 9"]),
                ("20:00", "21:00", "free", []),
            ],
        )

        # Adjacent endpoint touching 18:00-19:00 + 19:00-20:00 -> zero conflict
        adj = split_availability_against_lessons(
            parse_hhmm_to_minutes("18:00"),
            parse_hhmm_to_minutes("19:00"),
            [(parse_hhmm_to_minutes("19:00"), parse_hhmm_to_minutes("20:00"), "Toán 9")],
        )
        self.assertEqual([(s.start_time, s.end_time, s.kind) for s in adj], [("18:00", "19:00", "free")])

    def test_projection_overlaps_cancelled_and_30day_monitoring_cutoff(self):
        # Week starting Monday 2026-11-23 .. Sunday 2026-11-29; today = 2026-11-27
        rows = [
            {
                "engagement_id": str(ENG_TOAN),
                "tuition_request_id": str(ENG_TOAN),
                "selected_application_id": str(ENG_TOAN),
                "tutor_id": str(TUTOR_ID),
                "learner_id": str(LEARNER_ID),
                "learner_display_name": "Em An",
                "class_title": "Toán 9",
                "subject": "Toán",
                "grade": "Lớp 9",
                "learning_mode": "in_person",
                "schedule_type": "fixed",
                "payment_plan": "prepaid",
                "commission_rate": 0.30,
                "official_start_date": "2026-11-20",
                "engagement_status": "active",
                "schedule_report_id": str(ENG_TOAN),
                "weekly_slots": [
                    {"day_of_week": "tuesday", "start_time": "19:00", "end_time": "20:00"},
                    {"day_of_week": "thursday", "start_time": "19:00", "end_time": "20:30"},
                ],
                "first_trial_start_at": "2026-11-23T18:00:00+07:00",
                "first_trial_end_at": "2026-11-23T19:00:00+07:00",
                "request_availability_slots": [],
            },
            {
                "engagement_id": str(ENG_LY),
                "tuition_request_id": str(ENG_LY),
                "selected_application_id": str(ENG_LY),
                "tutor_id": str(TUTOR_ID),
                "learner_id": str(LEARNER_ID),
                "learner_display_name": "Em Bình",
                "class_title": "Lý 12",
                "subject": "Vật lý",
                "grade": "Lớp 12",
                "learning_mode": "online",
                "schedule_type": "fixed",
                "payment_plan": "postpaid",
                "commission_rate": 0.35,
                "official_start_date": "2026-11-20",
                "engagement_status": "active",
                "schedule_report_id": str(ENG_LY),
                "weekly_slots": [
                    {"day_of_week": "thursday", "start_time": "19:30", "end_time": "21:00"},
                ],
                "request_availability_slots": [],
            },
            {
                "engagement_id": str(ENG_CANCELLED),
                "tuition_request_id": str(ENG_CANCELLED),
                "selected_application_id": str(ENG_CANCELLED),
                "tutor_id": str(TUTOR_ID),
                "learner_id": str(LEARNER_ID),
                "learner_display_name": "Em Chi",
                "class_title": "Toán đã hủy",
                "subject": "Toán",
                "grade": "Lớp 8",
                "learning_mode": "online",
                "schedule_type": "fixed",
                "payment_plan": None,
                "commission_rate": None,
                "official_start_date": "2026-11-20",
                "engagement_status": "cancelled",
                "schedule_report_id": str(ENG_CANCELLED),
                "weekly_slots": [
                    {"day_of_week": "friday", "start_time": "18:00", "end_time": "20:00"},
                ],
                "request_availability_slots": [],
            },
            {
                "engagement_id": str(ENG_HOA),
                "tuition_request_id": str(ENG_HOA),
                "selected_application_id": str(ENG_HOA),
                "tutor_id": str(TUTOR_ID),
                "learner_id": str(LEARNER_ID),
                "learner_display_name": "Em Dũng",
                "class_title": "Hóa 11",
                "subject": "Hóa học",
                "grade": "Lớp 11",
                "learning_mode": "in_person",
                "schedule_type": "arrange_later",
                "payment_plan": "prepaid",
                "commission_rate": 0.35,
                "official_start_date": "2026-11-25",
                "engagement_status": "active",
                "schedule_report_id": None,
                "weekly_slots": None,
                "request_availability_slots": [
                    {"day_of_week": "tuesday", "start_time": "18:00", "end_time": "21:00"},
                    {"day_of_week": "friday", "start_time": "18:00", "end_time": "20:00"},
                ],
            },
            {
                "engagement_id": str(ENG_ENDED),
                "tuition_request_id": str(ENG_ENDED),
                "selected_application_id": str(ENG_ENDED),
                "tutor_id": str(TUTOR_ID),
                "learner_id": str(LEARNER_ID),
                "learner_display_name": "Em Hà",
                "class_title": "Anh văn cũ",
                "subject": "Tiếng Anh",
                "grade": "Lớp 7",
                "learning_mode": "online",
                "schedule_type": "fixed",
                "payment_plan": "prepaid",
                "commission_rate": 0.30,
                "official_start_date": "2026-10-01",
                "engagement_status": "completed",
                "schedule_report_id": str(ENG_ENDED),
                "weekly_slots": [
                    {"day_of_week": "monday", "start_time": "18:00", "end_time": "19:30"},
                ],
                "request_availability_slots": [],
            },
        ]

        res = project_schedule_rows(
            rows,
            week_start=date(2026, 11, 23),
            monitoring_filter="monitoring",
            compare_engagement_id=ENG_HOA,
            today_vn=date(2026, 11, 27),
        )

        # Ended class excluded from monitoring view
        self.assertFalse(any(l.engagement_id == ENG_ENDED for l in res.lessons))

        # Thursday Toán 9 (19:00-20:30) and Lý 12 (19:30-21:00) both retained with 19:30-20:30 warning
        thu_lessons = [l for l in res.lessons if l.date == date(2026, 11, 26)]
        self.assertEqual(len(thu_lessons), 2)
        self.assertEqual(thu_lessons[0].overlap_warnings[0].start_time, "19:30")
        self.assertEqual(thu_lessons[0].overlap_warnings[0].end_time, "20:30")

        # Tuesday Hóa 11 availability split around Toán 9; Friday Hóa 11 NOT blocked by cancelled class
        tue_ov = next(o for o in res.availability_overlays if o.date == date(2026, 11, 24))
        self.assertEqual([s.kind for s in tue_ov.segments], ["free", "conflict", "free"])

        fri_ov = next(o for o in res.availability_overlays if o.date == date(2026, 11, 27))
        self.assertEqual([(s.start_time, s.end_time, s.kind) for s in fri_ov.segments], [("18:00", "20:00", "free")])

        # Ended filter for old week (2026-10-05) respects 30-day window (2026-10-01..2026-10-30),
        # and projects zero sessions for 2026-11-23
        ended_future = project_schedule_rows(
            rows,
            week_start=date(2026, 11, 23),
            monitoring_filter="ended",
            today_vn=date(2026, 11, 27),
        )
        self.assertEqual(len(ended_future.lessons), 0)

        ended_in_window = project_schedule_rows(
            rows,
            week_start=date(2026, 10, 5),
            monitoring_filter="ended",
            today_vn=date(2026, 11, 27),
        )
        self.assertEqual(len(ended_in_window.lessons), 1)


class TutorScheduleEndpointRbacTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.is_tutor = False
        self.active_role = "learner"
        self.provider = httpx.AsyncClient(
            base_url="https://supabase.example.test",
            transport=httpx.MockTransport(self.supabase),
        )
        app.state.supabase = self.provider
        self.local = httpx.AsyncClient(
            base_url="http://fastapi.test",
            transport=httpx.ASGITransport(app=app),
        )
        self.addAsyncCleanup(self.local.aclose)
        self.addAsyncCleanup(self.provider.aclose)

    def supabase(self, request: httpx.Request) -> httpx.Response:
        if request.url.path == "/auth/v1/user":
            return httpx.Response(
                200,
                json={"id": str(TUTOR_ID), "email": "t@example.test", "email_confirmed_at": "2026-11-27T00:00:00Z"},
            )
        if request.url.path == "/rest/v1/profiles":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(TUTOR_ID),
                        "display_name": "Tutor",
                        "contact_phone": "",
                        "avatar_url": "",
                        "is_parent": True,
                        "is_tutor": self.is_tutor,
                        "is_admin": False,
                        "active_role": self.active_role,
                    }
                ],
            )
        if request.url.path == "/rest/v1/tutor_schedule_overview":
            return httpx.Response(200, json=[])
        return httpx.Response(404)

    async def test_requires_verified_tutor_in_tutor_mode(self):
        r1 = await self.local.get("/api/tutors/me/schedule", headers={"Authorization": "Bearer ok"})
        self.assertEqual(r1.status_code, 403)

        self.is_tutor = True
        self.active_role = "learner"
        r2 = await self.local.get("/api/tutors/me/schedule", headers={"Authorization": "Bearer ok"})
        self.assertEqual(r2.status_code, 403)

        self.active_role = "tutor"
        r3 = await self.local.get("/api/tutors/me/schedule", headers={"Authorization": "Bearer ok"})
        self.assertEqual(r3.status_code, 200)
        self.assertEqual(r3.json()["timezone"], "Asia/Ho_Chi_Minh")
        self.assertEqual(r3.json()["reportable_classes"], [])


class ReportableClassesProjectionTest(unittest.TestCase):
    def test_reportable_classes_enforces_all_uc17a_preconditions(self):
        eligible_postpaid_flex = UUID("11111111-1111-4111-8111-111111111111")
        eligible_prepaid_flex = UUID("22222222-2222-4222-8222-222222222222")
        eligible_postpaid_fixed = UUID("33333333-3333-4333-8333-333333333333")
        excluded_prepaid_fixed = UUID("44444444-4444-4444-8444-444444444444")
        excluded_unpaid = UUID("55555555-5555-4555-8555-555555555555")
        excluded_reported = UUID("66666666-6666-4666-8666-666666666666")
        excluded_cancelled = UUID("77777777-7777-4777-8777-777777777777")
        excluded_ended = UUID("88888888-8888-4888-8888-888888888888")

        base_row = {
            "subject": "Toán",
            "grade": "Lớp 9",
            "learner_display_name": "Lê Hoàng Nam",
            "learning_mode": "online",
            "engagement_status": "trial_pending",
            "official_start_date": "2026-12-01",
            "contact_released_at": "2026-12-01T08:00:00+07:00",
            "schedule_report_id": None,
            "commission_rate": 0.35,
            "request_availability_slots": [],
            "weekly_slots": [],
        }

        rows = [
            {**base_row, "engagement_id": str(eligible_postpaid_flex), "class_title": "Hóa lớp 11", "payment_plan": "postpaid", "schedule_type": "arrange_later"},
            # Duplicate engagement_id should be deduplicated
            {**base_row, "engagement_id": str(eligible_postpaid_flex), "class_title": "Hóa lớp 11", "payment_plan": "postpaid", "schedule_type": "arrange_later"},
            {**base_row, "engagement_id": str(eligible_prepaid_flex), "class_title": "Văn lớp 7", "payment_plan": "prepaid", "commission_rate": 0.30, "schedule_type": "arrange_later"},
            {**base_row, "engagement_id": str(eligible_postpaid_fixed), "class_title": "Lý lớp 10", "payment_plan": "postpaid", "schedule_type": "fixed"},
            {**base_row, "engagement_id": str(excluded_prepaid_fixed), "class_title": "Toán lớp 9", "payment_plan": "prepaid", "commission_rate": 0.30, "schedule_type": "fixed", "engagement_status": "assigned"},
            {**base_row, "engagement_id": str(excluded_unpaid), "class_title": "Anh lớp 8", "payment_plan": "prepaid", "schedule_type": "arrange_later", "contact_released_at": None},
            {**base_row, "engagement_id": str(excluded_reported), "class_title": "Sinh lớp 9", "payment_plan": "postpaid", "schedule_type": "arrange_later", "schedule_report_id": "99999999-9999-4999-8999-999999999999"},
            {**base_row, "engagement_id": str(excluded_cancelled), "class_title": "Sử lớp 12", "payment_plan": "postpaid", "schedule_type": "arrange_later", "engagement_status": "cancelled"},
            {**base_row, "engagement_id": str(excluded_ended), "class_title": "Toán lớp 6", "payment_plan": "postpaid", "schedule_type": "arrange_later", "official_start_date": "2026-10-01"},
        ]

        res = project_schedule_rows(rows, today_vn=date(2026, 12, 1))
        returned_ids = [item.engagement_id for item in res.reportable_classes]
        self.assertEqual(
            returned_ids,
            [eligible_postpaid_flex, eligible_prepaid_flex, eligible_postpaid_fixed],
        )
