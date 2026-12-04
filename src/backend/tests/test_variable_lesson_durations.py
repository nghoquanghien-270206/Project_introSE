import json
import sys
import unittest
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from uuid import UUID, uuid4

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app
from services.money import calculate_monthly_tuition_vnd

LEARNER_ID = UUID("11111111-1234-4123-8123-111111111111")
TUTOR_ID = UUID("22222222-1234-4123-8123-222222222222")
ENGAGEMENT_ID = UUID("33333333-1234-4123-8123-333333333333")
REQUEST_ID = UUID("44444444-1234-4123-8123-444444444444")


class VariableLessonDurationsRequestTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.requests: dict[str, dict] = {}
        self.slots: list[dict] = []
        self.private_details: dict[str, str] = {}
        self.last_rpc_payload: dict | None = None

        self.provider = httpx.AsyncClient(
            base_url="https://supabase.example.test",
            transport=httpx.MockTransport(self._supabase),
        )
        app.state.supabase = self.provider
        app.state.supabase_privileged = self.provider
        self.local = httpx.AsyncClient(
            base_url="http://fastapi.test",
            transport=httpx.ASGITransport(app=app),
        )
        self.addAsyncCleanup(self.local.aclose)
        self.addAsyncCleanup(self.provider.aclose)

    def _supabase(self, request: httpx.Request) -> httpx.Response:
        if request.headers.get("Authorization") != "Bearer verified":
            return httpx.Response(401, json={"message": "Unauthorized"})

        path = request.url.path
        if path == "/auth/v1/user":
            return httpx.Response(
                200,
                json={
                    "id": str(LEARNER_ID),
                    "email": "learner@example.test",
                    "email_confirmed_at": "2026-11-29T10:00:00Z",
                },
            )
        if path == "/rest/v1/profiles":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(LEARNER_ID),
                        "display_name": "Anh Vo Learner",
                        "contact_phone": "0901234567",
                        "avatar_url": "",
                        "is_parent": True,
                        "is_tutor": False,
                        "is_admin": False,
                        "active_role": "learner",
                    }
                ],
            )
        if path == "/rest/v1/rpc/publish_tuition_request":
            body = json.loads(request.content)
            self.last_rpc_payload = body
            pub_key = body["p_key"]
            for existing in self.requests.values():
                if existing["publication_key"] == pub_key:
                    return httpx.Response(200, json=existing["id"])
            req_id = str(uuid4())
            details = body["p_details"]
            self.requests[req_id] = {
                "id": req_id,
                "user_id": str(LEARNER_ID),
                "publication_key": pub_key,
                "title": details["title"],
                "subject": details["subject"],
                "additional_subjects": details.get("additional_subjects", []),
                "grade": details["grade"],
                "budget": details["budget"],
                "price_unit": details["price_unit"],
                "learning_mode": details["learning_mode"],
                "status": "available",
                "schedule_type": details["schedule_type"],
                "sessions_per_week": details["sessions_per_week"],
                "session_minutes": details.get("session_minutes"),
                "lesson_durations_minutes": details.get("lesson_durations_minutes"),
                "public_street": details["public_street"],
                "district": details["district"],
                "public_area": details.get("public_area", ""),
                "student_information": details.get("student_information", ""),
                "tutor_requirements": details.get("tutor_requirements", ""),
                "student_notes": details.get("student_notes", ""),
                "closure_reason": "",
                "closed_at": None,
                "created_at": "2026-12-04T08:00:00Z",
            }
            self.private_details[req_id] = body.get("p_private_address", "")
            for slot in body["p_slots"]:
                self.slots.append({"request_id": req_id, **slot})
            return httpx.Response(200, json=req_id)

        if path == "/rest/v1/tuition_requests":
            rows = [r for r in self.requests.values() if r["user_id"] == str(LEARNER_ID)]
            id_eq = request.url.params.get("id")
            if id_eq and id_eq.startswith("eq."):
                rows = [r for r in rows if r["id"] == id_eq[3:]]
            return httpx.Response(200, json=rows)

        if path == "/rest/v1/availability_slots":
            id_filter = request.url.params.get("request_id", "")
            allowed = set(id_filter[4:-1].split(",")) if id_filter.startswith("in.(") else set()
            return httpx.Response(200, json=[s for s in self.slots if s["request_id"] in allowed])

        if path == "/rest/v1/tuition_request_private_details":
            id_filter = request.url.params.get("request_id", "")
            allowed = set(id_filter[4:-1].split(",")) if id_filter.startswith("in.(") else set()
            return httpx.Response(
                200,
                json=[
                    {"request_id": req_id, "full_address": addr}
                    for req_id, addr in self.private_details.items()
                    if req_id in allowed
                ],
            )

        if path == "/rest/v1/class_applications":
            return httpx.Response(200, json=[])

        return httpx.Response(404, json={"message": f"Unhandled path: {path}"})

    def _base_payload(self, **overrides) -> dict:
        payload = {
            "publication_key": str(uuid4()),
            "title": "Tìm gia sư Toán lớp 9 ôn thi",
            "subject": "Toán",
            "additional_subjects": [],
            "grade": "grade_9",
            "learning_mode": "online",
            "public_street": "",
            "district": "",
            "public_area": "",
            "full_address": "",
            "schedule_type": "fixed",
            "sessions_per_week": 2,
            "budget": 200000,
            "price_unit": "session",
            "student_information": "",
            "tutor_requirements": "",
            "student_notes": "",
            "schedule_slots": [
                {"day_of_week": "thursday", "start_time": "18:00", "end_time": "19:30"},
                {"day_of_week": "monday", "start_time": "18:00", "end_time": "19:00"},
            ],
        }
        payload.update(overrides)
        return payload

    async def test_fixed_variable_60_90_accepted_with_truthful_null_summary_and_count_estimate(self):
        resp = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=self._base_payload(),
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        data = resp.json()
        # Canonical weekday order: monday (60), thursday (90)
        self.assertEqual(data["lesson_durations_minutes"], [60, 90])
        self.assertIsNone(data["session_minutes"])
        self.assertEqual(data["four_week_estimate_vnd"], 1600000.0)
        self.assertIsNone(self.last_rpc_payload["p_details"]["session_minutes"])
        self.assertIsNone(self.last_rpc_payload["p_details"]["lesson_durations_minutes"])

    async def test_fixed_variable_rejects_conflicting_non_null_scalar(self):
        resp = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=self._base_payload(session_minutes=90),
        )
        self.assertEqual(resp.status_code, 422)

    async def test_fixed_rejects_explicit_lesson_durations_vector(self):
        resp = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=self._base_payload(lesson_durations_minutes=[60, 90]),
        )
        self.assertEqual(resp.status_code, 422)

    async def test_flexible_packing_90_90_into_separated_120_60_rejected(self):
        payload = self._base_payload(
            schedule_type="flexible",
            sessions_per_week=2,
            lesson_durations_minutes=[90, 90],
            schedule_slots=[
                {"day_of_week": "monday", "start_time": "18:00", "end_time": "20:00"},
                {"day_of_week": "wednesday", "start_time": "18:00", "end_time": "19:00"},
            ],
        )
        resp = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=payload,
        )
        self.assertEqual(resp.status_code, 422)

    async def test_flexible_exact_subset_packing_90_75_45_30_30_30_into_150_150_succeeds(self):
        payload = self._base_payload(
            schedule_type="flexible",
            sessions_per_week=6,
            lesson_durations_minutes=[90, 75, 45, 30, 30, 30],
            schedule_slots=[
                {"day_of_week": "tuesday", "start_time": "18:00", "end_time": "20:30"},
                {"day_of_week": "thursday", "start_time": "18:00", "end_time": "20:30"},
            ],
        )
        resp = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=payload,
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        data = resp.json()
        self.assertEqual(data["lesson_durations_minutes"], [90, 75, 45, 30, 30, 30])
        self.assertIsNone(data["session_minutes"])
        self.assertEqual(data["four_week_estimate_vnd"], 4800000.0)

    async def test_flexible_touching_same_day_windows_coalesce_for_feasibility(self):
        payload = self._base_payload(
            schedule_type="flexible",
            sessions_per_week=1,
            lesson_durations_minutes=[90],
            schedule_slots=[
                {"day_of_week": "monday", "start_time": "18:00", "end_time": "19:00"},
                {"day_of_week": "monday", "start_time": "19:00", "end_time": "19:30"},
            ],
        )
        resp = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=payload,
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        data = resp.json()
        self.assertEqual(data["lesson_durations_minutes"], [90])
        self.assertEqual(data["session_minutes"], 90)
        # Original windows retained
        self.assertEqual(len(data["schedule_slots"]), 2)

    async def test_flexible_scalar_only_legacy_client_expands_uniform_vector(self):
        payload = self._base_payload(
            schedule_type="flexible",
            sessions_per_week=2,
            session_minutes=90,
            schedule_slots=[
                {"day_of_week": "monday", "start_time": "18:00", "end_time": "20:00"},
                {"day_of_week": "wednesday", "start_time": "18:00", "end_time": "20:00"},
            ],
        )
        resp = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=payload,
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        data = resp.json()
        self.assertEqual(data["lesson_durations_minutes"], [90, 90])
        self.assertEqual(data["session_minutes"], 90)

    async def test_flexible_rejects_scalar_vector_conflict(self):
        payload = self._base_payload(
            schedule_type="flexible",
            sessions_per_week=2,
            session_minutes=90,
            lesson_durations_minutes=[60, 90],
            schedule_slots=[
                {"day_of_week": "monday", "start_time": "18:00", "end_time": "20:00"},
                {"day_of_week": "wednesday", "start_time": "18:00", "end_time": "20:00"},
            ],
        )
        resp = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=payload,
        )
        self.assertEqual(resp.status_code, 422)

    def test_legacy_hourly_totals_unchanged(self):
        # 200,000 VND/hour * (60 + 90)/60 hours/week * 4 = 2,000,000 VND
        monthly = calculate_monthly_tuition_vnd(
            200_000, "hour", 2, None, fixed_slot_minutes=[60, 90]
        )
        self.assertEqual(monthly, 2_000_000)


class VariableLessonDownstreamCompatibilityTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.ce_row = {
            "id": str(ENGAGEMENT_ID),
            "tuition_request_id": str(REQUEST_ID),
            "selected_application_id": str(uuid4()),
            "learner_id": str(LEARNER_ID),
            "tutor_id": str(TUTOR_ID),
            "payment_plan": "postpaid",
            "commission_rate": "0.3500",
            "tuition_amount_vnd": 200_000,
            "tuition_unit": "session",
            "sessions_per_week": 2,
            "session_duration_minutes": None,
            "lesson_terms": {
                "version": 1,
                "schedule_type": "flexible",
                "sessions_per_week": 2,
                "lesson_durations_minutes": [60, 90],
                "schedule_slots": [
                    {"day_of_week": "monday", "start_time": "18:00", "end_time": "21:00"},
                    {"day_of_week": "thursday", "start_time": "18:00", "end_time": "20:00"},
                ],
            },
            "monthly_tuition_vnd": 1_600_000,
            "fee_due_vnd": 560_000,
            "deposit_due_vnd": 100_000,
            "status": "trial_pending",
            "selected_at": "2026-12-04T08:00:00+00:00",
            "contact_released_at": "2026-12-04T08:10:00+00:00",
        }
        self.tr_row = {
            "id": str(REQUEST_ID),
            "title": "Toán 9 biến thiên thời lượng",
            "subject": "Toán",
            "grade": "grade_9",
            "district": "Quận 5",
            "budget": 200_000,
            "price_unit": "session",
            "schedule_type": "flexible",
            "sessions_per_week": 2,
            "session_minutes": None,
            "lesson_durations_minutes": [60, 120],  # Duration changed while fee unchanged!
        }
        self.slots = [
            {"day_of_week": "monday", "start_time": "18:00:00", "end_time": "21:00:00"},
            {"day_of_week": "thursday", "start_time": "18:00:00", "end_time": "20:00:00"},
        ]
        self.last_rpc_name: str | None = None
        self.last_rpc_body: dict | None = None
        self.last_report_insert: dict | None = None

        self.provider = httpx.AsyncClient(
            base_url="https://supabase.example.test",
            transport=httpx.MockTransport(self._supabase),
        )
        app.state.supabase = self.provider
        app.state.supabase_privileged = self.provider
        self.local = httpx.AsyncClient(
            base_url="http://fastapi.test",
            transport=httpx.ASGITransport(app=app),
        )
        self.addAsyncCleanup(self.local.aclose)
        self.addAsyncCleanup(self.provider.aclose)

    def _supabase(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path == "/auth/v1/user":
            return httpx.Response(
                200,
                json={"id": str(TUTOR_ID), "email": "tutor@example.test", "email_confirmed_at": "2026-11-29T10:00:00Z"},
            )
        if path == "/rest/v1/profiles":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(TUTOR_ID),
                        "display_name": "Tutor Test",
                        "contact_phone": "0909999999",
                        "avatar_url": "",
                        "is_parent": False,
                        "is_tutor": True,
                        "is_admin": False,
                        "active_role": "tutor",
                    }
                ],
            )
        if path == "/rest/v1/tutor_profiles":
            return httpx.Response(200, json=[{"verification_status": "verified"}])
        if path == "/rest/v1/class_engagements":
            return httpx.Response(200, json=[self.ce_row])
        if path == "/rest/v1/tuition_requests":
            return httpx.Response(200, json=[self.tr_row])
        if path == "/rest/v1/availability_slots":
            return httpx.Response(200, json=self.slots)
        if path == "/rest/v1/tutor_payout_accounts":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(uuid4()),
                        "bank_name": "VCB",
                        "account_number_last4": "1234",
                        "account_holder_name": "TUTOR TEST",
                        "verification_status": "verified",
                    }
                ],
            )
        if path == "/rest/v1/schedule_reports" and request.method == "GET":
            return httpx.Response(200, json=[])
        if path == "/rest/v1/schedule_reports" and request.method == "POST":
            body = json.loads(request.content)
            self.last_report_insert = body
            return httpx.Response(201, json=[{"id": str(uuid4()), **body}])
        if path == "/rest/v1/payment_obligations":
            return httpx.Response(200, json=[])
        if path == "/rest/v1/notification_outbox" and request.method == "POST":
            return httpx.Response(201, json=[{"id": str(uuid4())}])
        if path.startswith("/rest/v1/rpc/"):
            self.last_rpc_name = path.split("/rest/v1/rpc/")[1]
            self.last_rpc_body = json.loads(request.content)
            return httpx.Response(200, json={"engagement_id": str(ENGAGEMENT_ID), "status": "awaiting_payment"})
        return httpx.Response(404, json={"message": f"Unhandled: {request.method} {path}"})

    async def test_plan_quote_detects_duration_only_change_and_keeps_null_summary(self):
        self.ce_row["status"] = "selected"
        resp = await self.local.get(
            f"/api/transactions/{ENGAGEMENT_ID}/plans",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(resp.status_code, 200, resp.text)
        quote = resp.json()["quote"]
        self.assertIsNone(quote["session_duration_minutes"])
        self.assertEqual(quote["lesson_terms"]["lesson_durations_minutes"], [60, 120])
        self.assertTrue(quote["quote_changed"])

    async def test_plan_commit_uses_duration_aware_rpc_when_expected_lesson_terms_supplied(self):
        terms = {
            "version": 1,
            "schedule_type": "flexible",
            "sessions_per_week": 2,
            "lesson_durations_minutes": [60, 120],
            "schedule_slots": [
                {"day_of_week": "monday", "start_time": "18:00", "end_time": "21:00"},
                {"day_of_week": "thursday", "start_time": "18:00", "end_time": "20:00"},
            ],
        }
        resp = await self.local.post(
            f"/api/transactions/{ENGAGEMENT_ID}/plans",
            headers={"Authorization": "Bearer verified"},
            json={
                "operation_id": str(uuid4()),
                "payment_plan": "postpaid",
                "expected_monthly_vnd": 1_600_000,
                "expected_fee_vnd": 560_000,
                "expected_lesson_terms": terms,
            },
        )
        self.assertEqual(resp.status_code, 200, resp.text)
        self.assertEqual(self.last_rpc_name, "commit_engagement_plan_with_terms")
        self.assertEqual(self.last_rpc_body["p_expected_lesson_terms"], terms)

    async def test_schedule_report_context_handles_null_scalar_and_exposes_terms(self):
        resp = await self.local.get(
            f"/api/bookings/engagements/{ENGAGEMENT_ID}/schedule-report",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(resp.status_code, 200, resp.text)
        data = resp.json()
        self.assertIsNone(data["session_duration_minutes"])
        self.assertEqual(data["lesson_durations_minutes"], [60, 90])

    async def test_schedule_report_variable_flexible_accepts_same_day_non_overlapping_and_trial_index(self):
        # Both lessons placed on Monday inside 18:00-21:00 (60m + 90m), trial uses index 1 (90m)
        resp = await self.local.post(
            f"/api/bookings/engagements/{ENGAGEMENT_ID}/schedule-report",
            headers={"Authorization": "Bearer verified"},
            json={
                "operation_id": str(uuid4()),
                "weekly_slots": [
                    {"weekday": "monday", "start_time": "18:00", "end_time": "19:00"},
                    {"weekday": "monday", "start_time": "19:15", "end_time": "20:45"},
                ],
                "first_trial_lesson_index": 1,
                "first_trial_start_at": "2026-12-07T19:15:00+07:00",
                "first_trial_end_at": "2026-12-07T20:45:00+07:00",
            },
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        self.assertEqual(self.last_report_insert["first_trial_lesson_index"], 1)
        self.assertEqual(self.last_report_insert["weekly_weekdays"], ["monday"])
        # Normalized to day_of_week for calendar reader
        self.assertEqual(self.last_report_insert["weekly_slots"][0]["day_of_week"], "monday")

    async def test_schedule_report_variable_postpaid_rejects_missing_trial_index(self):
        resp = await self.local.post(
            f"/api/bookings/engagements/{ENGAGEMENT_ID}/schedule-report",
            headers={"Authorization": "Bearer verified"},
            json={
                "operation_id": str(uuid4()),
                "weekly_slots": [
                    {"weekday": "monday", "start_time": "18:00", "end_time": "19:00"},
                    {"weekday": "thursday", "start_time": "18:00", "end_time": "19:30"},
                ],
                "first_trial_start_at": "2026-12-07T18:00:00+07:00",
                "first_trial_end_at": "2026-12-07T19:30:00+07:00",
            },
        )
        self.assertEqual(resp.status_code, 422)


if __name__ == "__main__":
    unittest.main()
