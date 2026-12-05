"""Tests for UC-17a 4-mode schedule reporting matrix, weekday/trial validation, 17a-A6 lock, FR-007 & UC-11."""

import json
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import UUID

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app  # noqa: E402

TUTOR_ID = UUID("00000000-0000-4000-8000-000000000005")
LEARNER_ID = UUID("00000000-0000-4000-8000-000000000002")
ENG_ID = UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")
REQ_ID = UUID("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")


class ScheduleReportsTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.active_role = "tutor"
        self.payment_plan = "postpaid"
        self.schedule_type = "flexible"
        self.sessions_per_week = 3
        self.duration_minutes = 90
        self.eng_status = "trial_pending"
        self.paid_at = (datetime.now(timezone.utc) - timedelta(hours=2)).isoformat()
        self.reports: list[dict] = []
        self.emails: list[dict] = []

        self.supa = httpx.AsyncClient(
            base_url="https://supabase.example.test",
            transport=httpx.MockTransport(self._mock_supabase),
        )
        app.state.supabase = self.supa
        app.state.supabase_privileged = self.supa
        self.client = httpx.AsyncClient(
            base_url="http://fastapi.test",
            transport=httpx.ASGITransport(app=app),
        )
        self.addAsyncCleanup(self.client.aclose)
        self.addAsyncCleanup(self.supa.aclose)
        self.addAsyncCleanup(lambda: setattr(app.state, "supabase_privileged", None))

    def _mock_supabase(self, req: httpx.Request) -> httpx.Response:
        path = req.url.path
        if path == "/auth/v1/user":
            return httpx.Response(200, json={"id": str(TUTOR_ID), "email": "tutor@test.local", "email_confirmed_at": "2026-11-20T00:00:00Z"})
        if path.startswith("/auth/v1/admin/users/"):
            return httpx.Response(200, json={"email": "learner@example.test", "email_confirmed_at": "2026-11-20T00:00:00Z"})
        if path == "/rest/v1/profiles":
            return httpx.Response(200, json=[{
                "id": str(TUTOR_ID), "display_name": "Gia Su A", "contact_phone": "", "avatar_url": "",
                "is_parent": True, "is_tutor": True, "is_admin": False, "active_role": self.active_role,
            }])
        if path == "/rest/v1/tutor_profiles":
            return httpx.Response(200, json=[{"verification_status": "verified"}])
        if path == "/rest/v1/class_engagements":
            return httpx.Response(200, json=[{
                "id": str(ENG_ID),
                "tuition_request_id": str(REQ_ID),
                "learner_id": str(LEARNER_ID),
                "tutor_id": str(TUTOR_ID),
                "payment_plan": self.payment_plan,
                "sessions_per_week": self.sessions_per_week,
                "session_duration_minutes": self.duration_minutes,
                "status": self.eng_status,
                "contact_released_at": self.paid_at,
                "updated_at": self.paid_at,
            }])
        if path == "/rest/v1/tuition_requests":
            return httpx.Response(200, json=[{
                "id": str(REQ_ID),
                "title": "Tieng Anh 11",
                "subject": "Tieng Anh",
                "schedule_type": self.schedule_type,
                "sessions_per_week": self.sessions_per_week,
                "status": "available",
            }])
        if path == "/rest/v1/availability_slots":
            return httpx.Response(200, json=[
                {"day_of_week": "tuesday", "start_time": "18:00", "end_time": "21:00"},
                {"day_of_week": "thursday", "start_time": "18:00", "end_time": "21:00"},
                {"day_of_week": "saturday", "start_time": "09:00", "end_time": "12:00"},
            ])
        if path == "/rest/v1/payment_obligations":
            return httpx.Response(200, json=[{"id": "ob-1"}])
        if path == "/rest/v1/payment_ledger":
            return httpx.Response(200, json=[{"id": "led-1", "reconciled_at": self.paid_at, "status": "matched"}])
        if path == "/rest/v1/schedule_reports":
            if req.method == "GET":
                return httpx.Response(200, json=self.reports)
            if req.method == "POST":
                body = json.loads(req.content)
                row = {"id": f"rep-{len(self.reports)+1}", "reported_at": datetime.now(timezone.utc).isoformat(), **body}
                self.reports.append(row)
                return httpx.Response(201, json=[row])
        if path == "/rest/v1/tutor_schedule_overview":
            return httpx.Response(200, json=[{"engagement_id": str(ENG_ID), "schedule_report_id": self.reports[0]["id"] if self.reports else None}])
        if path == "/rest/v1/support_tickets":
            return httpx.Response(200, json=[])
        if path == "/rest/v1/email_notifications":
            if req.method == "POST":
                body = json.loads(req.content)
                self.emails.append(body)
                return httpx.Response(201, json=[{"id": "em-1", "attempt_count": 0, **body}])
            if req.method == "PATCH":
                return httpx.Response(200, json=[{"id": "em-1", **json.loads(req.content)}])
            return httpx.Response(200, json=[])
        return httpx.Response(200, json=[])

    async def test_prepaid_fixed_is_not_applicable(self):
        self.payment_plan = "prepaid"
        self.schedule_type = "fixed"
        ctx = await self.client.get(
            f"/api/bookings/engagements/{ENG_ID}/schedule-report",
            headers={"Authorization": "Bearer tok"},
        )
        self.assertEqual(ctx.status_code, 200)
        self.assertEqual(ctx.json()["applicable_case"], "prepaid_fixed")
        self.assertIsNone(ctx.json()["report_due_at"])

        post_res = await self.client.post(
            f"/api/bookings/engagements/{ENG_ID}/schedule-report",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": "11111111-1111-4111-8111-111111111111"},
        )
        self.assertEqual(post_res.status_code, 409)

    async def test_postpaid_flexible_validations_and_single_submit_lock(self):
        # Duplicate weekday rejected (422)
        bad_dup = await self.client.post(
            f"/api/bookings/engagements/{ENG_ID}/schedule-report",
            headers={"Authorization": "Bearer tok"},
            json={
                "operation_id": "11111111-1111-4111-8111-111111111111",
                "weekly_weekdays": ["tuesday", "tuesday", "saturday"],
                "first_trial_start_at": "2026-12-08T18:00:00+07:00",
                "first_trial_end_at": "2026-12-08T19:30:00+07:00",
            },
        )
        self.assertEqual(bad_dup.status_code, 422)

        # Wrong trial duration (60m instead of 90m) rejected (422)
        bad_dur = await self.client.post(
            f"/api/bookings/engagements/{ENG_ID}/schedule-report",
            headers={"Authorization": "Bearer tok"},
            json={
                "operation_id": "11111111-1111-4111-8111-111111111111",
                "weekly_weekdays": ["tuesday", "thursday", "saturday"],
                "first_trial_start_at": "2026-12-08T18:00:00+07:00",
                "first_trial_end_at": "2026-12-08T19:00:00+07:00",
            },
        )
        self.assertEqual(bad_dur.status_code, 422)

        missing_slots = await self.client.post(
            f"/api/bookings/engagements/{ENG_ID}/schedule-report",
            headers={"Authorization": "Bearer tok"},
            json={
                "operation_id": "11111111-1111-4111-8111-111111111111",
                "weekly_weekdays": ["tuesday", "thursday", "saturday"],
                "first_trial_start_at": "2026-12-08T18:00:00+07:00",
                "first_trial_end_at": "2026-12-08T19:30:00+07:00",
            },
        )
        self.assertEqual(missing_slots.status_code, 422)

        # FR-007: Overdue (> 24h) still PERMITS submission & notifies Learner without auto-cancellation!
        self.paid_at = (datetime.now(timezone.utc) - timedelta(hours=30)).isoformat()
        weekly_slots = [
            {"weekday": "tuesday", "start_time": "18:00", "end_time": "19:30"},
            {"weekday": "thursday", "start_time": "18:00", "end_time": "19:30"},
            {"weekday": "saturday", "start_time": "09:00", "end_time": "10:30"},
        ]
        saved_slots = [{"day_of_week": slot["weekday"], **slot} for slot in weekly_slots]
        off_grid = await self.client.post(
            f"/api/bookings/engagements/{ENG_ID}/schedule-report",
            headers={"Authorization": "Bearer tok"},
            json={
                "operation_id": "11111111-1111-4111-8111-111111111111",
                "weekly_weekdays": ["tuesday", "thursday", "saturday"],
                "weekly_slots": [{**weekly_slots[0], "start_time": "18:17"}, *weekly_slots[1:]],
                "first_trial_start_at": "2026-12-08T18:00:00+07:00",
                "first_trial_end_at": "2026-12-08T19:30:00+07:00",
            },
        )
        self.assertEqual(off_grid.status_code, 422)
        ok_res = await self.client.post(
            f"/api/bookings/engagements/{ENG_ID}/schedule-report",
            headers={"Authorization": "Bearer tok"},
            json={
                "operation_id": "11111111-1111-4111-8111-111111111111",
                "weekly_weekdays": ["tuesday", "thursday", "saturday"],
                "weekly_slots": weekly_slots,
                "first_trial_start_at": "2026-12-08T18:00:00+07:00",
                "first_trial_end_at": "2026-12-08T19:30:00+07:00",
            },
        )
        self.assertEqual(ok_res.status_code, 201)
        self.assertTrue(ok_res.json()["is_overdue"])
        self.assertEqual(ok_res.json()["report"]["weekly_slots"], saved_slots)
        context = await self.client.get(
            f"/api/bookings/engagements/{ENG_ID}/schedule-report",
            headers={"Authorization": "Bearer tok"},
        )
        self.assertEqual(context.status_code, 200)
        self.assertEqual(context.json()["submitted_report"]["weekly_slots"], saved_slots)
        self.assertEqual(len(self.emails), 1)
        self.assertEqual(self.emails[0]["template_key"], "schedule_report_submitted")

        # 17a-A6: Repeat submit -> 409 Conflict
        resubmit = await self.client.post(
            f"/api/bookings/engagements/{ENG_ID}/schedule-report",
            headers={"Authorization": "Bearer tok"},
            json={
                "operation_id": "22222222-2222-4222-8222-222222222222",
                "weekly_weekdays": ["tuesday", "thursday", "saturday"],
                "first_trial_start_at": "2026-12-10T18:00:00+07:00",
                "first_trial_end_at": "2026-12-10T19:30:00+07:00",
            },
        )
        self.assertEqual(resubmit.status_code, 409)

    async def test_first_lesson_day_independent_of_weekly_schedule(self):
        for schedule_type in ("fixed", "flexible"):
            with self.subTest(schedule_type=schedule_type):
                self.schedule_type = schedule_type
                self.reports.clear()
                result = await self.client.post(
                    f"/api/bookings/engagements/{ENG_ID}/schedule-report",
                    headers={"Authorization": "Bearer tok"},
                    json={"operation_id": "99999999-1111-4111-8111-111111111111",
                          "weekly_weekdays": ["tuesday", "thursday", "saturday"] if schedule_type == "flexible" else None,
                          "weekly_slots": [
                              {"weekday": "tuesday", "start_time": "18:00", "end_time": "19:30"},
                              {"weekday": "thursday", "start_time": "18:00", "end_time": "19:30"},
                              {"weekday": "saturday", "start_time": "09:00", "end_time": "10:30"},
                          ] if schedule_type == "flexible" else None,
                          "first_trial_start_at": "2026-12-06T18:00:00+07:00",
                          "first_trial_end_at": "2026-12-06T19:30:00+07:00"},
                )
                self.assertEqual(result.status_code, 201, result.text)

    async def test_learner_mode_blocked_and_overview_returns_uc11_or_tickets(self):
        self.active_role = "learner"
        denied = await self.client.get(
            f"/api/bookings/engagements/{ENG_ID}/schedule-report",
            headers={"Authorization": "Bearer tok"},
        )
        self.assertEqual(denied.status_code, 403)

        ov_learner = await self.client.get("/api/bookings/overview", headers={"Authorization": "Bearer tok"})
        self.assertEqual(ov_learner.status_code, 200)
        self.assertEqual(ov_learner.json()["role"], "learner")

        self.active_role = "tutor"
        ov_tutor = await self.client.get("/api/bookings/overview", headers={"Authorization": "Bearer tok"})
        self.assertEqual(ov_tutor.status_code, 200)
        self.assertEqual(ov_tutor.json()["role"], "tutor")


if __name__ == "__main__":
    unittest.main()
