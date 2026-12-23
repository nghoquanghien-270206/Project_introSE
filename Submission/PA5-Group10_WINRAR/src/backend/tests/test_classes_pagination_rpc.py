import asyncio
import json
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch
from uuid import UUID

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app, lifespan
from services.deadline_sweep import is_background_sweep_active, sweep_expired_direct_bookings

OWNER_ID = UUID("11111111-1234-4123-8123-111111111111")
TUTOR_ID = UUID("22222222-1234-4123-8123-222222222221")
TUTOR_PROFILE_ID = UUID("33333333-1234-4123-8123-333333333331")
REQ_1 = UUID("44444444-1234-4123-8123-444444444401")
REQ_2 = UUID("44444444-1234-4123-8123-444444444402")


class ClassesPaginationRpcTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.rpc_calls: list[dict] = []
        self.rest_paths: list[str] = []
        self.priv_paths: list[str] = []
        self.rpc_response_override: httpx.Response | Exception | None = None
        self.expire_rpc_response: httpx.Response | Exception = httpx.Response(200, json=[])

        self.requests_rows = [
            {
                "id": str(REQ_1),
                "user_id": str(OWNER_ID),
                "title": "Lớp Toán 9 buổi tối",
                "subject": "Toán",
                "additional_subjects": ["Vật lý"],
                "grade": "grade_9",
                "learning_mode": "in_person",
                "public_street": "Nguyễn Văn Cừ",
                "district": "Quận 5",
                "public_area": "TP. Hồ Chí Minh",
                "schedule_type": "fixed",
                "sessions_per_week": 2,
                "session_minutes": 90,
                "budget": 200000,
                "price_unit": "session",
                "status": "available",
                "recruitment_paused_at": None,
                "needs_spec_review": False,
                "created_at": "2026-12-12T10:00:00Z",
                "student_information": "Học sinh lớp 9",
                "tutor_requirements": "Kiên nhẫn",
                "student_notes": "",
                "preferred_tutor_profile_id": None,
                "is_direct_booking": False,
                "direct_booking_expires_at": None,
            },
            {
                "id": str(REQ_2),
                "user_id": str(OWNER_ID),
                "title": "Lớp Tiếng Anh giao tiếp legacy",
                "subject": "Tiếng Anh",
                "additional_subjects": [],
                "grade": "other",
                "learning_mode": "online",
                "public_street": "",
                "district": "",
                "public_area": "Online",
                "schedule_type": "fixed",
                "sessions_per_week": 2,
                "session_minutes": 90,
                "budget": 150000,
                "price_unit": "hour",
                "status": "available",
                "recruitment_paused_at": None,
                "needs_spec_review": False,
                "created_at": "2026-12-11T10:00:00Z",
                "student_information": "Người đi làm",
                "tutor_requirements": "",
                "student_notes": "",
                "preferred_tutor_profile_id": None,
                "is_direct_booking": False,
                "direct_booking_expires_at": None,
            },
        ]
        self.slots_rows = [
            {
                "request_id": str(REQ_1),
                "day_of_week": "tuesday",
                "start_time": "18:30:00",
                "end_time": "20:00:00",
            },
            {
                "request_id": str(REQ_2),
                "day_of_week": "monday",
                "start_time": "19:00:00",
                "end_time": "20:30:00",
            },
            {
                "request_id": str(REQ_2),
                "day_of_week": "thursday",
                "start_time": "19:00:00",
                "end_time": "20:30:00",
            },
        ]

        self.provider = httpx.AsyncClient(
            base_url="https://supabase.example.test",
            transport=httpx.MockTransport(self._supabase),
        )
        self.priv_provider = httpx.AsyncClient(
            base_url="https://supabase.example.test",
            transport=httpx.MockTransport(self._privileged_supabase),
        )
        app.state.supabase = self.provider
        app.state.supabase_privileged = self.priv_provider
        app.state.background_sweep_active = False
        app.state.background_sweep_task = None
        self.local = httpx.AsyncClient(
            base_url="http://fastapi.test",
            transport=httpx.ASGITransport(app=app),
        )
        self.addAsyncCleanup(self.local.aclose)
        self.addAsyncCleanup(self.provider.aclose)
        self.addAsyncCleanup(self.priv_provider.aclose)
        self.addCleanup(setattr, app.state, "background_sweep_active", False)
        self.addCleanup(setattr, app.state, "background_sweep_task", None)

    def _supabase(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        self.rest_paths.append(path)

        if path == "/auth/v1/user":
            if request.headers.get("Authorization") != "Bearer verified":
                return httpx.Response(401, json={"message": "Unauthorized"})
            return httpx.Response(
                200,
                json={
                    "id": str(TUTOR_ID),
                    "email": "tutor@example.test",
                    "email_confirmed_at": "2026-12-01T00:00:00Z",
                },
            )

        if path == "/rest/v1/profiles":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(TUTOR_ID),
                        "display_name": "Gia sư Nam",
                        "contact_phone": "",
                        "avatar_url": "",
                        "is_parent": False,
                        "is_tutor": True,
                        "is_admin": False,
                        "active_role": "tutor",
                    }
                ],
            )

        if path == "/rest/v1/tutor_profiles":
            return httpx.Response(
                200,
                json=[{"id": str(TUTOR_PROFILE_ID), "verification_status": "verified"}],
            )

        if path == "/rest/v1/rpc/list_public_classes":
            body = json.loads(request.content.decode())
            self.rpc_calls.append(
                {
                    "body": body,
                    "authorization": request.headers.get("Authorization"),
                }
            )
            if isinstance(self.rpc_response_override, Exception):
                raise self.rpc_response_override
            if self.rpc_response_override is not None:
                return self.rpc_response_override

            return httpx.Response(
                200,
                json={
                    "total": 2,
                    "items": [
                        {
                            "id": str(REQ_1),
                            "title": "Lớp Toán 9 buổi tối",
                            "subject": "Toán",
                            "additional_subjects": ["Vật lý"],
                            "grade": "grade_9",
                            "learning_mode": "in_person",
                            "public_street": "Nguyễn Văn Cừ",
                            "district": "Quận 5",
                            "public_area": "TP. Hồ Chí Minh",
                            "schedule_type": "fixed",
                            "sessions_per_week": 2,
                            "session_minutes": 90,
                            "budget": 200000,
                            "price_unit": "session",
                            "status": "available",
                            "created_at": "2026-12-12T10:00:00+00:00",
                            "student_information": "Học sinh lớp 9",
                            "tutor_requirements": "Kiên nhẫn",
                            "student_notes": "",
                            "is_direct_booking": False,
                            "direct_booking_expires_at": None,
                            "is_targeted_for_viewer": False,
                            "schedule_slots": [
                                {"day_of_week": "tuesday", "start_time": "18:30", "end_time": "20:00"}
                            ],
                        },
                        {
                            "id": str(REQ_2),
                            "title": "Lớp Tiếng Anh giao tiếp legacy",
                            "subject": "Tiếng Anh",
                            "additional_subjects": [],
                            "grade": "other",
                            "learning_mode": "online",
                            "public_street": "",
                            "district": "",
                            "public_area": "Online",
                            "schedule_type": "fixed",
                            "sessions_per_week": 2,
                            "session_minutes": 90,
                            "budget": 150000,
                            "price_unit": "hour",
                            "status": "available",
                            "created_at": "2026-12-11T10:00:00+00:00",
                            "student_information": "Người đi làm",
                            "tutor_requirements": "",
                            "student_notes": "",
                            "is_direct_booking": True,
                            "direct_booking_expires_at": "2026-12-20T10:00:00+00:00",
                            "is_targeted_for_viewer": True,
                            "schedule_slots": [
                                {"day_of_week": "monday", "start_time": "19:00", "end_time": "20:30"},
                                {"day_of_week": "thursday", "start_time": "19:00", "end_time": "20:30"},
                            ],
                        },
                    ],
                },
            )

        if path == "/rest/v1/tuition_requests":
            return httpx.Response(200, json=list(self.requests_rows))

        if path == "/rest/v1/availability_slots":
            req_p = request.url.params.get("request_id", "")
            if req_p.startswith("in.("):
                ids = set(req_p.removeprefix("in.(").removesuffix(")").split(","))
                return httpx.Response(200, json=[s for s in self.slots_rows if s["request_id"] in ids])
            if req_p.startswith("eq."):
                rid = req_p.removeprefix("eq.")
                return httpx.Response(200, json=[s for s in self.slots_rows if s["request_id"] == rid])
            return httpx.Response(200, json=list(self.slots_rows))

        if path == "/rest/v1/class_applications":
            return httpx.Response(200, json=[])

        if path == "/rest/v1/class_engagements":
            return httpx.Response(200, json=[])

        return httpx.Response(404, json={"message": f"Unhandled path: {path}"})

    def _privileged_supabase(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        self.priv_paths.append(path)
        if path == "/rest/v1/rpc/expire_direct_tuition_requests":
            if isinstance(self.expire_rpc_response, Exception):
                raise self.expire_rpc_response
            return self.expire_rpc_response
        if path == "/rest/v1/tuition_requests" and request.method == "GET":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(REQ_2),
                        "user_id": str(OWNER_ID),
                        "title": "Direct Expired",
                        "direct_booking_expires_at": "2026-12-01T00:00:00Z",
                    }
                ],
            )
        if path == "/rest/v1/tuition_requests" and request.method == "PATCH":
            return httpx.Response(200, json=[{"id": str(REQ_2)}])
        if path in ("/rest/v1/class_applications", "/rest/v1/user_notifications", "/rest/v1/email_notifications"):
            return httpx.Response(201 if request.method == "POST" else 200, json=[])
        return httpx.Response(200, json=[])

    async def test_rpc_happy_path_forwards_filters_and_computes_estimates_without_extra_rest_queries(self):
        res = await self.local.get(
            "/api/classes?subject=To%C3%A1n&grade=grade_9&area=Qu%E1%BA%ADn%205"
            "&schedule_type=fixed&min_budget_vnd=100000&max_budget_vnd=300000"
            "&price_unit=session&page=2&page_size=5",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(res.status_code, 200, res.text)
        body = res.json()
        self.assertEqual(body["total"], 2)
        self.assertEqual(body["page"], 2)
        self.assertEqual(body["page_size"], 5)
        self.assertEqual(len(body["items"]), 2)
        self.assertEqual(body["items"][0]["four_week_estimate_vnd"], 1600000.0)
        self.assertEqual(body["items"][1]["four_week_estimate_vnd"], 1800000.0)
        self.assertTrue(body["items"][1]["is_targeted_for_viewer"])
        self.assertEqual(
            body["items"][0]["schedule_slots"],
            [{"day_of_week": "tuesday", "start_time": "18:30", "end_time": "20:00"}],
        )

        self.assertEqual(len(self.rpc_calls), 1)
        self.assertEqual(self.rpc_calls[0]["authorization"], "Bearer verified")
        self.assertEqual(
            self.rpc_calls[0]["body"],
            {
                "p_subject": "Toán",
                "p_grade": "grade_9",
                "p_area": "Quận 5",
                "p_schedule_type": "fixed",
                "p_min_budget_vnd": 100000,
                "p_max_budget_vnd": 300000,
                "p_price_unit": "session",
                "p_page": 2,
                "p_page_size": 5,
            },
        )
        self.assertNotIn("/rest/v1/tuition_requests", self.rest_paths)
        self.assertNotIn("/rest/v1/availability_slots", self.rest_paths)
        self.assertNotIn("/rest/v1/tutor_profiles", self.rest_paths)

    async def test_rpc_empty_page_preserves_total(self):
        self.rpc_response_override = httpx.Response(200, json={"total": 14, "items": []})
        res = await self.local.get("/api/classes?page=5&page_size=12")
        self.assertEqual(res.status_code, 200, res.text)
        self.assertEqual(res.json(), {"items": [], "total": 14, "page": 5, "page_size": 12})
        self.assertIsNone(self.rpc_calls[0]["authorization"])

    async def test_fallback_runs_only_for_missing_function_errors(self):
        for missing_resp in (
            httpx.Response(
                404,
                json={"code": "PGRST202", "message": "Could not find the function public.list_public_classes"},
            ),
            httpx.Response(
                404,
                json={"code": "42883", "message": "function public.list_public_classes does not exist"},
            ),
        ):
            self.rest_paths.clear()
            self.rpc_response_override = missing_resp
            res = await self.local.get("/api/classes")
            self.assertEqual(res.status_code, 200, res.text)
            self.assertEqual(res.json()["total"], 2)
            self.assertIn("/rest/v1/tuition_requests", self.rest_paths)
            self.assertIn("/rest/v1/availability_slots", self.rest_paths)

        for non_missing_resp, expected_status in (
            (httpx.Response(401, json={"message": "JWT expired"}), 401),
            (httpx.Response(403, json={"message": "RLS denied"}), 403),
            (httpx.Response(404, json={"code": "PGRST116", "message": "Row not found"}), 404),
            (httpx.Response(404, json={"message": "Unhandled path: /rest/v1/rpc/list_public_classes"}), 404),
            (httpx.Response(404, json={"message": "Could not find the function public.list_public_classes"}), 404),
            (httpx.Response(500, json={"message": "Internal DB error"}), 503),
            (httpx.Response(200, json=[]), 503),
        ):
            self.rest_paths.clear()
            self.rpc_response_override = non_missing_resp
            res = await self.local.get("/api/classes")
            self.assertEqual(res.status_code, expected_status)
            self.assertNotIn("/rest/v1/tuition_requests", self.rest_paths)

        self.rest_paths.clear()
        self.rpc_response_override = httpx.ConnectError("db offline")
        res_net = await self.local.get("/api/classes")
        self.assertEqual(res_net.status_code, 503)
        self.assertNotIn("/rest/v1/tuition_requests", self.rest_paths)

    async def test_non_direct_public_detail_skips_tutor_profile_lookup(self):
        self.rest_paths.clear()
        res = await self.local.get(
            f"/api/classes/{REQ_1}",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(res.status_code, 200, res.text)
        self.assertNotIn("/rest/v1/tutor_profiles", self.rest_paths)

    async def test_deadline_sweep_does_not_fallback_on_empty_successful_rpc(self):
        fake_req = type("Req", (), {"app": app})()
        self.expire_rpc_response = httpx.Response(200, json=[])
        with patch.dict(os.environ, {"SUPABASE_SERVICE_ROLE_KEY": "svc-key", "EMAIL_PROVIDER": "disabled"}):
            expired = await sweep_expired_direct_bookings(fake_req)
        self.assertEqual(expired, 0)
        self.assertEqual(self.priv_paths, ["/rest/v1/rpc/expire_direct_tuition_requests"])

        self.priv_paths.clear()
        self.expire_rpc_response = httpx.Response(
            404,
            json={"code": "PGRST202", "message": "Could not find the function"},
        )
        with patch.dict(os.environ, {"SUPABASE_SERVICE_ROLE_KEY": "svc-key", "EMAIL_PROVIDER": "disabled"}):
            expired_fallback = await sweep_expired_direct_bookings(fake_req)
        self.assertEqual(expired_fallback, 1)
        self.assertIn("/rest/v1/tuition_requests", self.priv_paths)

    async def test_classes_router_skips_per_read_sweep_only_when_background_worker_active(self):
        sweep_mock = AsyncMock(return_value=0)
        with patch("routers.classes.sweep_expired_direct_bookings", sweep_mock):
            # Inactive worker (e.g. serverless / non-lifespan / disabled worker): sweeps run
            self.assertFalse(is_background_sweep_active(type("Req", (), {"app": app})()))
            await self.local.get("/api/classes")
            await self.local.get(f"/api/classes/{REQ_1}")
            await self.local.get(f"/api/classes/{REQ_1}/viewer-state", headers={"Authorization": "Bearer verified"})
            self.assertEqual(sweep_mock.await_count, 3)

            # Active lifespan worker: per-read sweeps are skipped
            sweep_mock.reset_mock()
            with patch.dict(
                os.environ,
                {
                    "SUPABASE_URL": "https://supabase.example.test",
                    "SUPABASE_ANON_KEY": "anon-key",
                    "SUPABASE_SERVICE_ROLE_KEY": "svc-key",
                    "DISABLE_BACKGROUND_SWEEP": "0",
                },
            ):
                async with lifespan(app):
                    app.state.supabase = self.provider
                    self.assertTrue(app.state.background_sweep_active)
                    self.assertIsNotNone(app.state.background_sweep_task)
                    self.assertFalse(app.state.background_sweep_task.done())
                    await self.local.get("/api/classes")
                    await self.local.get(f"/api/classes/{REQ_1}")
                    await self.local.get(
                        f"/api/classes/{REQ_1}/viewer-state",
                        headers={"Authorization": "Bearer verified"},
                    )
                    self.assertEqual(sweep_mock.await_count, 0)

            # DISABLE_BACKGROUND_SWEEP=1 preserves per-read sweeps
            sweep_mock.reset_mock()
            with patch.dict(
                os.environ,
                {
                    "SUPABASE_URL": "https://supabase.example.test",
                    "SUPABASE_ANON_KEY": "anon-key",
                    "SUPABASE_SERVICE_ROLE_KEY": "svc-key",
                    "DISABLE_BACKGROUND_SWEEP": "1",
                },
            ):
                async with lifespan(app):
                    app.state.supabase = self.provider
                    self.assertFalse(app.state.background_sweep_active)
                    self.assertIsNone(app.state.background_sweep_task)
                    await self.local.get("/api/classes")
                    self.assertEqual(sweep_mock.await_count, 1)

            # Crashed/completed background task automatically re-enables per-read sweeps
            sweep_mock.reset_mock()
            done_task = asyncio.create_task(asyncio.sleep(0))
            await done_task
            app.state.background_sweep_active = True
            app.state.background_sweep_task = done_task
            await self.local.get("/api/classes")
            self.assertEqual(sweep_mock.await_count, 1)


if __name__ == "__main__":
    unittest.main()
