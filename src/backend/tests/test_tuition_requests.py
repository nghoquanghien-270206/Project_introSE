import json
import sys
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch
from uuid import UUID, uuid4

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app

LEARNER_ID = UUID("11111111-1234-4123-8123-111111111111")
TUTOR_ID = UUID("22222222-1234-4123-8123-222222222222")


class TuitionRequestsApiTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.active_role = "learner"
        self.user_id = LEARNER_ID
        self.requests: dict[str, dict] = {}
        self.slots: list[dict] = []
        self.private_details: dict[str, str] = {}
        self.applications: list[dict] = []
        self.last_rpc_payload: dict | None = None

        self.provider = httpx.AsyncClient(
            base_url="https://supabase.example.test",
            transport=httpx.MockTransport(self._supabase),
        )
        app.state.supabase = self.provider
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
                    "id": str(self.user_id),
                    "email": "user@example.test",
                    "email_confirmed_at": "2026-11-29T10:00:00Z",
                },
            )

        if path == "/rest/v1/profiles":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(self.user_id),
                        "display_name": "Anh Vo Learner",
                        "contact_phone": "0901234567",
                        "avatar_url": "",
                        "is_parent": True,
                        "is_tutor": self.active_role == "tutor",
                        "is_admin": False,
                        "active_role": self.active_role,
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
                "user_id": str(self.user_id),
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
                "session_minutes": details["session_minutes"],
                "public_street": details["public_street"],
                "district": details["district"],
                "public_area": details.get("public_area", ""),
                "student_information": details.get("student_information", ""),
                "tutor_requirements": details.get("tutor_requirements", ""),
                "student_notes": details.get("student_notes", ""),
                "preferred_tutor_profile_id": details.get("preferred_tutor_profile_id"),
                "closure_reason": "",
                "closed_at": None,
                "created_at": "2026-11-30T08:00:00Z",
            }
            self.private_details[req_id] = body.get("p_private_address", "")
            for slot in body["p_slots"]:
                self.slots.append({"request_id": req_id, **slot})
            return httpx.Response(200, json=req_id)

        if path == "/rest/v1/rpc/close_tuition_request":
            body = json.loads(request.content)
            req_id = body["p_request"]
            row = self.requests.get(req_id)
            if not row:
                return httpx.Response(404, json={"message": "Request not found"})
            if row["status"] != "available":
                return httpx.Response(409, json={"message": "Request cannot be closed"})
            row["status"] = "cancelled"
            row["closure_reason"] = body["p_reason"]
            row["closed_at"] = "2026-11-30T09:00:00Z"
            return httpx.Response(204)

        if path == "/rest/v1/tuition_requests":
            rows = [r for r in self.requests.values() if r["user_id"] == str(self.user_id)]
            id_eq = request.url.params.get("id")
            if id_eq and id_eq.startswith("eq."):
                target = id_eq[3:]
                rows = [r for r in rows if r["id"] == target]
            pub_eq = request.url.params.get("publication_key")
            if pub_eq and pub_eq.startswith("eq."):
                target = pub_eq[3:]
                rows = [r for r in rows if r["publication_key"] == target]
            status_eq = request.url.params.get("status")
            if status_eq and status_eq.startswith("eq."):
                target = status_eq[3:]
                rows = [r for r in rows if r["status"] == target]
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

        if path == "/rest/v1/public_tutors":
            id_filter = request.url.params.get("profile_id", "")
            allowed = set(id_filter[4:-1].split(",")) if id_filter.startswith("in.(") else set()
            public_rows = getattr(self, "public_tutors", [])
            return httpx.Response(
                200,
                json=[pt for pt in public_rows if str(pt["profile_id"]) in allowed],
            )

        if path == "/rest/v1/class_applications":
            id_filter = request.url.params.get("request_id", "")
            allowed = set(id_filter[4:-1].split(",")) if id_filter.startswith("in.(") else set()
            return httpx.Response(
                200,
                json=[a for a in self.applications if a["request_id"] in allowed],
            )

        return httpx.Response(404, json={"message": f"Unhandled path: {path}"})

    def _valid_payload(self, **overrides) -> dict:
        base = {
            "publication_key": str(uuid4()),
            "title": "Tìm gia sư Toán lớp 9 ôn chuyên",
            "subject": "Toán",
            "additional_subjects": ["Vật lý"],
            "grade": "grade_9",
            "learning_mode": "in_person",
            "public_street": "Đường Nguyễn Văn Cừ",
            "district": "Quận 5",
            "public_area": "TP. Thủ Đức",
            "full_address": "123 Nguyễn Văn Cừ, P.4, Quận 5",
            "schedule_type": "fixed",
            "sessions_per_week": 1,
            "session_minutes": 90,
            "budget": 50000,
            "price_unit": "session",
            "student_information": "Học sinh lớp 9",
            "tutor_requirements": "Kiên nhẫn, có giáo án rõ ràng",
            "student_notes": "Tăng tốc hình học",
            "schedule_slots": [
                {"day_of_week": "tuesday", "start_time": "18:30", "end_time": "20:00"}
            ],
        }
        base.update(overrides)
        return base

    async def test_create_fixed_one_day_per_week_and_estimate(self):
        payload = self._valid_payload()
        resp = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=payload,
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        data = resp.json()
        self.assertEqual(data["price_unit"], "session")
        self.assertEqual(data["sessions_per_week"], 1)
        self.assertEqual(data["session_minutes"], 90)
        self.assertEqual(data["budget"], 50000.0)
        self.assertEqual(data["four_week_estimate_vnd"], 200000.0)
        self.assertEqual(data["public_area"], "Thủ Đức")
        self.assertEqual(data["full_address"], "123 Nguyễn Văn Cừ, P.4, Quận 5, Thủ Đức")
        self.assertEqual(self.last_rpc_payload["p_details"]["price_unit"], "session")

    async def test_create_fixed_multi_day_different_start_times_uniform_duration(self):
        payload = self._valid_payload(
            sessions_per_week=2,
            session_minutes=90,
            budget=200000,
            schedule_slots=[
                {"day_of_week": "tuesday", "start_time": "18:00", "end_time": "19:30"},
                {"day_of_week": "saturday", "start_time": "09:15", "end_time": "10:45"},
            ],
        )
        resp = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=payload,
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        self.assertEqual(resp.json()["four_week_estimate_vnd"], 1600000.0)

    async def test_reject_unequal_fixed_slot_durations_422(self):
        payload = self._valid_payload(
            sessions_per_week=2,
            session_minutes=90,
            schedule_slots=[
                {"day_of_week": "tuesday", "start_time": "18:00", "end_time": "19:00"},
                {"day_of_week": "thursday", "start_time": "18:00", "end_time": "19:30"},
            ],
        )
        resp = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=payload,
        )
        self.assertEqual(resp.status_code, 422)
        self.assertIn("90 phút/buổi", resp.json()["detail"])

    async def test_flexible_estimate_ignores_extra_availability_windows(self):
        payload = self._valid_payload(
            learning_mode="online",
            public_street="",
            district="",
            public_area="",
            full_address="",
            schedule_type="flexible",
            sessions_per_week=2,
            session_minutes=90,
            budget=180000,
            schedule_slots=[
                {"day_of_week": "monday", "start_time": "18:00", "end_time": "20:00"},
                {"day_of_week": "wednesday", "start_time": "18:00", "end_time": "20:00"},
                {"day_of_week": "friday", "start_time": "18:00", "end_time": "20:00"},
                {"day_of_week": "sunday", "start_time": "09:00", "end_time": "11:00"},
            ],
        )
        resp = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=payload,
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        data = resp.json()
        self.assertEqual(data["four_week_estimate_vnd"], 1440000.0)
        self.assertEqual(data["full_address"], "")

    async def test_reject_insufficient_flexible_capacity_422(self):
        payload = self._valid_payload(
            schedule_type="flexible",
            sessions_per_week=3,
            session_minutes=120,
            schedule_slots=[
                {"day_of_week": "monday", "start_time": "18:00", "end_time": "21:00"},
                {"day_of_week": "wednesday", "start_time": "18:00", "end_time": "20:00"},
            ],
        )
        resp = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=payload,
        )
        self.assertEqual(resp.status_code, 422)

    async def test_reject_non_session_price_unit_and_missing_private_address(self):
        hourly = self._valid_payload(price_unit="hour")
        resp_unit = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=hourly,
        )
        self.assertEqual(resp_unit.status_code, 422)

        missing_addr = self._valid_payload(full_address="  ")
        resp_addr = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=missing_addr,
        )
        self.assertEqual(resp_addr.status_code, 422)

    async def test_reject_tutor_mode_with_403(self):
        self.active_role = "tutor"
        resp = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=self._valid_payload(),
        )
        self.assertEqual(resp.status_code, 403)
        self.assertIsNone(self.last_rpc_payload)

    async def test_reconcile_outcome_unknown_by_publication_key(self):
        pub_key = str(uuid4())
        missing = await self.local.get(
            f"/api/requests/by-publication/{pub_key}",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(missing.status_code, 404)

        payload = self._valid_payload(publication_key=pub_key)
        created = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=payload,
        )
        self.assertEqual(created.status_code, 201)

        found = await self.local.get(
            f"/api/requests/by-publication/{pub_key}",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(found.status_code, 200)
        self.assertEqual(found.json()["id"], created.json()["id"])

    async def test_list_mine_preserves_legacy_hour_and_filters_statuses(self):
        legacy_id = str(uuid4())
        self.requests[legacy_id] = {
            "id": legacy_id,
            "user_id": str(self.user_id),
            "publication_key": str(uuid4()),
            "title": "Lớp Tiếng Anh giao tiếp legacy",
            "subject": "Tiếng Anh",
            "additional_subjects": [],
            "grade": "other",
            "budget": 200000,
            "price_unit": "hour",
            "learning_mode": "online",
            "status": "in_trial",
            "schedule_type": "fixed",
            "sessions_per_week": 2,
            "session_minutes": 120,
            "public_street": "",
            "district": "",
            "public_area": "",
            "student_information": "Người đi làm",
            "tutor_requirements": "",
            "student_notes": "",
            "closure_reason": "",
            "closed_at": None,
            "created_at": "2026-11-25T10:00:00Z",
        }
        self.slots.extend(
            [
                {"request_id": legacy_id, "day_of_week": "tuesday", "start_time": "19:00:00", "end_time": "21:00:00"},
                {"request_id": legacy_id, "day_of_week": "thursday", "start_time": "19:00:00", "end_time": "21:00:00"},
            ]
        )

        resp = await self.local.get("/api/requests/mine", headers={"Authorization": "Bearer verified"})
        self.assertEqual(resp.status_code, 200, resp.text)
        items = resp.json()["items"]
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["price_unit"], "hour")
        self.assertEqual(items[0]["four_week_estimate_vnd"], 3200000.0)
        self.assertEqual(items[0]["status"], "in_trial")

        filtered_empty = await self.local.get(
            "/api/requests/mine?status=assigned",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(filtered_empty.status_code, 200)
        self.assertEqual(filtered_empty.json()["items"], [])

    async def test_close_request_requires_reason_and_updates_status(self):
        created = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=self._valid_payload(),
        )
        req_id = created.json()["id"]

        bad = await self.local.patch(
            f"/api/requests/{req_id}/close",
            headers={"Authorization": "Bearer verified"},
            json={"closure_reason": "   "},
        )
        self.assertEqual(bad.status_code, 422)

        closed = await self.local.patch(
            f"/api/requests/{req_id}/close",
            headers={"Authorization": "Bearer verified"},
            json={"closure_reason": "Gia đình thay đổi lịch học"},
        )
        self.assertEqual(closed.status_code, 200, closed.text)
        self.assertEqual(closed.json()["status"], "cancelled")
        self.assertEqual(closed.json()["closure_reason"], "Gia đình thay đổi lịch học")

    async def test_create_request_schedules_class_match_alerts_in_background_and_returns_201(self):
        mock_notify = AsyncMock(return_value=1)
        with patch("routers.tuition_requests.notify_matching_tutors", mock_notify):
            resp = await self.local.post(
                "/api/requests",
                headers={"Authorization": "Bearer verified"},
                json=self._valid_payload(),
            )
        self.assertEqual(resp.status_code, 201, resp.text)
        mock_notify.assert_awaited_once()
        _, passed_snapshot = mock_notify.await_args.args
        self.assertEqual(passed_snapshot["id"], resp.json()["id"])

    async def test_create_request_with_preferred_tutor_hydrates_summary_and_deduplicates_alerts(self):
        pref_profile_id = str(uuid4())
        pref_account_id = str(uuid4())
        self.public_tutors = [
            {
                "profile_id": pref_profile_id,
                "display_name": "Gia sư Minh Khuê",
                "avatar_url": "https://cdn.example.test/minh-khue.png",
            }
        ]
        mock_pref_notify = AsyncMock(return_value=pref_account_id)
        mock_match_notify = AsyncMock(return_value=2)
        with (
            patch("routers.tuition_requests.notify_preferred_tutor", mock_pref_notify),
            patch("routers.tuition_requests.notify_matching_tutors", mock_match_notify),
        ):
            resp = await self.local.post(
                "/api/requests",
                headers={"Authorization": "Bearer verified"},
                json=self._valid_payload(preferred_tutor_profile_id=pref_profile_id),
            )
        self.assertEqual(resp.status_code, 201, resp.text)
        body = resp.json()
        self.assertEqual(body["preferred_tutor_profile_id"], pref_profile_id)
        self.assertEqual(body["preferred_tutor"]["display_name"], "Gia sư Minh Khuê")
        self.assertEqual(
            self.last_rpc_payload["p_details"]["preferred_tutor_profile_id"],
            pref_profile_id,
        )
        mock_pref_notify.assert_awaited_once()
        mock_match_notify.assert_not_awaited()
        self.assertEqual(
            mock_pref_notify.await_args.kwargs.get("template_key"),
            "direct_booking_invite",
        )

        # Post-suspension / missing from public_tutors still hydrates graceful fallback without 500
        self.public_tutors = []
        mine = await self.local.get(
            "/api/requests/mine",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(mine.status_code, 200, mine.text)
        item = mine.json()["items"][0]
        self.assertEqual(item["preferred_tutor_profile_id"], pref_profile_id)
        self.assertEqual(item["preferred_tutor"]["display_name"], "Gia sư đã đề xuất")

    async def test_preferred_tutor_sql_guard_errors_map_to_vietnamese_422(self):
        from services.supabase_proxy import raise_for_supabase_error
        from fastapi import HTTPException

        for msg, expected_code in (
            ("Cannot prefer your own tutor profile", 422),
            ("Preferred tutor must be a verified public tutor", 422),
            ("Preferred tutor selection is immutable after publication", 409),
        ):
            resp = httpx.Response(400, json={"message": msg})
            with self.assertRaises(HTTPException) as ctx:
                raise_for_supabase_error(resp, fallback_detail="Fallback")
            self.assertEqual(ctx.exception.status_code, expected_code)
            self.assertNotIn("preferred_tutor", ctx.exception.detail.lower())

    async def test_reject_blank_student_information_and_tutor_requirements_422(self):
        resp_missing_student = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=self._valid_payload(student_information="   "),
        )
        self.assertEqual(resp_missing_student.status_code, 422)
        self.assertIn("thông tin người học", resp_missing_student.json()["detail"].lower())

        resp_missing_tutor = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=self._valid_payload(tutor_requirements="   "),
        )
        self.assertEqual(resp_missing_tutor.status_code, 422)
        self.assertIn("yêu cầu gia sư", resp_missing_tutor.json()["detail"].lower())

        # public_area defaults to TP. Hồ Chí Minh when omitted on in-person requests and composes detailed address
        resp_no_area = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=self._valid_payload(
                public_street="đường bình hưng hòa",
                district="Quận 10",
                public_area="",
                full_address="số 9",
            ),
        )
        self.assertEqual(resp_no_area.status_code, 201, resp_no_area.text)
        no_area_body = resp_no_area.json()
        self.assertEqual(no_area_body["public_area"], "TP. Hồ Chí Minh")
        self.assertEqual(
            no_area_body["full_address"],
            "số 9, đường bình hưng hòa, Quận 10, TP. Hồ Chí Minh",
        )

        # Custom city preserved and duplicate HCMC aliases avoided
        resp_hanoi = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=self._valid_payload(
                public_street="Phố Huế",
                district="Hai Bà Trưng",
                public_area="Hà Nội",
                full_address="Số 12 ngõ 4",
            ),
        )
        self.assertEqual(resp_hanoi.status_code, 201, resp_hanoi.text)
        self.assertEqual(
            resp_hanoi.json()["full_address"],
            "Số 12 ngõ 4, Phố Huế, Hai Bà Trưng, Hà Nội",
        )

        resp_dedup = await self.local.post(
            "/api/requests",
            headers={"Authorization": "Bearer verified"},
            json=self._valid_payload(
                public_street="Đường Nguyễn Văn Cừ",
                district="Quận 5",
                public_area="TP. Hồ Chí Minh",
                full_address="123 Nguyễn Văn Cừ, Quận 5, TP.HCM",
            ),
        )
        self.assertEqual(resp_dedup.status_code, 201, resp_dedup.text)
        self.assertEqual(
            resp_dedup.json()["full_address"],
            "123 Nguyễn Văn Cừ, Quận 5, TP.HCM",
        )

        # Legacy short private address stored in DB is enriched on GET /api/requests/mine
        legacy_id = no_area_body["id"]
        legacy_req = dict(self.requests[legacy_id])
        legacy_req["public_street"] = "đường bình hưng hòa"
        legacy_req["district"] = "Quận 10"
        legacy_req["public_area"] = ""
        self.requests[legacy_id] = legacy_req
        self.private_details[legacy_id] = "số 9"
        mine_resp = await self.local.get(
            "/api/requests/mine",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(mine_resp.status_code, 200, mine_resp.text)
        mine_legacy = next(item for item in mine_resp.json()["items"] if item["id"] == legacy_id)
        self.assertEqual(
            mine_legacy["full_address"],
            "số 9, đường bình hưng hòa, Quận 10, TP. Hồ Chí Minh",
        )
