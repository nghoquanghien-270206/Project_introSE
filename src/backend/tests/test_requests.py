import json
import sys
import unittest
from decimal import Decimal
from pathlib import Path
from uuid import UUID, uuid4

import httpx

# Ensure backend root is on sys.path regardless of execution working directory
BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app

LEARNER_ID = UUID("11111111-1234-4123-8123-111111111111")
TUTOR_ID = UUID("22222222-1234-4123-8123-222222222222")
REQUEST_ID = UUID("33333333-1234-4123-8123-333333333333")
APPLICATION_ID = UUID("44444444-1234-4123-8123-444444444444")


class TuitionRequestAndSearchTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.confirmed = True
        self.active_role = "learner"
        self.is_tutor = False
        self.current_user_id = LEARNER_ID

        # Mock database storage
        self.tuition_requests: list[dict] = [{
            "id": str(REQUEST_ID),
            "user_id": str(LEARNER_ID),
            "title": "Cần gia sư Toán 12 Luyện thi ĐHQG",
            "subject": "Toán học",
            "grade": "Lớp 12",
            "budget": 250000.0,
            "learning_mode": "in_person",
            "location": "Quận 5, TP.HCM",
            "sessions_per_week": 2,
            "student_notes": "Ôn tập chuyên đề hình học không gian",
            "status": "available",
            "created_at": "2026-11-20T08:00:00Z",
            "updated_at": "2026-11-20T08:00:00Z",
            "availability_slots": [
                {
                    "id": str(uuid4()),
                    "request_id": str(REQUEST_ID),
                    "day_of_week": "monday",
                    "shift": "evening",
                    "start_time": "18:00:00",
                    "end_time": "20:00:00",
                },
                {
                    "id": str(uuid4()),
                    "request_id": str(REQUEST_ID),
                    "day_of_week": "thursday",
                    "shift": "evening",
                    "start_time": "18:00:00",
                    "end_time": "20:00:00",
                },
            ],
        }]

        self.availability_slots: list[dict] = []
        self.class_applications: list[dict] = [{
            "id": str(APPLICATION_ID),
            "request_id": str(REQUEST_ID),
            "tutor_id": str(TUTOR_ID),
            "proposed_hourly_rate": 250000.0,
            "note": "Em có 3 năm kinh nghiệm dạy kèm Toán 12.",
            "status": "pending",
            "applied_at": "2026-11-20T09:00:00Z",
            "updated_at": "2026-11-20T09:00:00Z",
        }]

        self.profiles: list[dict] = [
            {
                "id": str(LEARNER_ID),
                "display_name": "Phụ huynh Võ",
                "contact_phone": "0901234567",
                "avatar_url": "",
                "is_parent": True,
                "is_tutor": False,
                "is_admin": False,
                "active_role": "learner",
            },
            {
                "id": str(TUTOR_ID),
                "display_name": "Gia sư Nhân",
                "contact_phone": "0987654321",
                "avatar_url": "",
                "is_parent": True,
                "is_tutor": True,
                "is_admin": False,
                "active_role": "tutor",
            },
        ]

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
        auth_header = request.headers.get("Authorization", "")
        path = request.url.path

        # Supabase Auth endpoint
        if path == "/auth/v1/user":
            if auth_header == "Bearer learner_token":
                return httpx.Response(200, json={
                    "id": str(LEARNER_ID),
                    "email": "learner@test.local",
                    "email_confirmed_at": "2026-11-16T10:00:00Z",
                })
            elif auth_header == "Bearer tutor_token":
                return httpx.Response(200, json={
                    "id": str(TUTOR_ID),
                    "email": "tutor@test.local",
                    "email_confirmed_at": "2026-11-16T10:00:00Z",
                })
            return httpx.Response(401)

        # Profiles
        if path == "/rest/v1/profiles":
            user_id_param = request.url.params.get("id")
            is_tutor_param = request.url.params.get("is_tutor")

            if is_tutor_param == "eq.true":
                tutors = [p for p in self.profiles if p["is_tutor"]]
                q = request.url.params.get("display_name")
                if q and q.startswith("ilike.%") and q.endswith("%"):
                    keyword = q[7:-1].lower()
                    tutors = [t for t in tutors if keyword in t["display_name"].lower()]
                return httpx.Response(200, json=tutors)

            if user_id_param:
                uid = user_id_param.replace("eq.", "")
                matched = [p for p in self.profiles if p["id"] == uid]
                # Dynamic active_role / is_tutor override for current session
                if matched and matched[0]["id"] == str(self.current_user_id):
                    matched[0]["active_role"] = self.active_role
                    matched[0]["is_tutor"] = self.is_tutor
                return httpx.Response(200, json=matched)

            return httpx.Response(200, json=self.profiles)

        # Tuition Requests
        if path == "/rest/v1/tuition_requests":
            if request.method == "POST":
                data = json.loads(request.content)
                new_req = {
                    "id": str(uuid4()),
                    "created_at": "2026-11-20T10:00:00Z",
                    "updated_at": "2026-11-20T10:00:00Z",
                    **data,
                }
                self.tuition_requests.append(new_req)
                return httpx.Response(201, json=[new_req])

            if request.method == "GET":
                req_id = request.url.params.get("id")
                if req_id:
                    rid = req_id.replace("eq.", "")
                    matched = [r for r in self.tuition_requests if r["id"] == rid]
                    return httpx.Response(200, json=matched)
                return httpx.Response(200, json=self.tuition_requests)

        # Availability Slots
        if path == "/rest/v1/availability_slots":
            if request.method == "POST":
                slots_data = json.loads(request.content)
                created = []
                for s in slots_data:
                    slot_row = {"id": str(uuid4()), "created_at": "2026-11-20T10:00:00Z", **s}
                    self.availability_slots.append(slot_row)
                    created.append(slot_row)
                return httpx.Response(201, json=created)
            return httpx.Response(200, json=self.availability_slots)

        # Class Applications
        if path == "/rest/v1/class_applications":
            if request.method == "POST":
                app_data = json.loads(request.content)
                new_app = {
                    "id": str(uuid4()),
                    "applied_at": "2026-11-20T10:00:00Z",
                    "updated_at": "2026-11-20T10:00:00Z",
                    **app_data,
                }
                self.class_applications.append(new_app)
                return httpx.Response(201, json=[new_app])

            if request.method == "GET":
                req_id = request.url.params.get("request_id")
                if req_id:
                    rid = req_id.replace("eq.", "")
                    matched = [a for a in self.class_applications if a["request_id"] == rid]
                    return httpx.Response(200, json=matched)
                return httpx.Response(200, json=self.class_applications)

            if request.method == "PATCH":
                app_id = request.url.params.get("id", "").replace("eq.", "")
                patch_data = json.loads(request.content)
                for a in self.class_applications:
                    if a["id"] == app_id:
                        a.update(patch_data)
                        return httpx.Response(200, json=[a])
                return httpx.Response(404, json=[])

        return httpx.Response(404)

    # -------------------------------------------------------------------------
    # 1. TUITION REQUEST CREATION & VALIDATION TESTS
    # -------------------------------------------------------------------------

    async def test_create_tuition_request_success(self):
        self.current_user_id = LEARNER_ID
        self.active_role = "learner"

        payload = {
            "title": "Tìm gia sư Hóa 11 bồi dưỡng HSG",
            "subject": "Hóa học",
            "grade": "Lớp 11",
            "budget": 200000,
            "learning_mode": "in_person",
            "location": "Quận 10, TP.HCM",
            "sessions_per_week": 2,
            "student_notes": "Cần giáo viên hoặc sinh viên chuyên Hóa",
            "slots": [
                {"day_of_week": "tuesday", "shift": "evening", "start_time": "18:30", "end_time": "20:30"},
                {"day_of_week": "friday", "shift": "evening", "start_time": "18:30", "end_time": "20:30"},
            ],
        }

        res = await self.local.post(
            "/api/tuition-requests",
            headers={"Authorization": "Bearer learner_token"},
            json=payload,
        )
        self.assertEqual(res.status_code, 201, res.text)
        data = res.json()
        self.assertEqual(data["title"], "Tìm gia sư Hóa 11 bồi dưỡng HSG")
        self.assertEqual(data["subject"], "Hóa học")
        self.assertEqual(Decimal(str(data["budget"])), Decimal("200000"))
        self.assertEqual(len(data["slots"]), 2)
        self.assertEqual(res.headers["Cache-Control"], "private, no-store")

    async def test_create_tuition_request_rejected_when_tutor_mode(self):
        self.current_user_id = LEARNER_ID
        self.active_role = "tutor"  # User in tutor mode attempting to post request

        payload = {
            "title": "Tìm gia sư Toán 10",
            "subject": "Toán học",
            "grade": "Lớp 10",
            "budget": 150000,
            "slots": [
                {"day_of_week": "monday", "shift": "evening", "start_time": "18:00", "end_time": "20:00"},
                {"day_of_week": "wednesday", "shift": "evening", "start_time": "18:00", "end_time": "20:00"},
            ],
        }

        res = await self.local.post(
            "/api/tuition-requests",
            headers={"Authorization": "Bearer learner_token"},
            json=payload,
        )
        self.assertEqual(res.status_code, 403)
        self.assertIn("learner mode", res.json()["detail"])

    async def test_create_tuition_request_rejected_less_than_two_distinct_days(self):
        # 2 slots but on the SAME day (only Monday) -> Violates 2-distinct-day rule
        payload = {
            "title": "Tìm gia sư Lý 10",
            "subject": "Vật lý",
            "grade": "Lớp 10",
            "budget": 150000,
            "slots": [
                {"day_of_week": "monday", "shift": "morning", "start_time": "08:00", "end_time": "10:00"},
                {"day_of_week": "monday", "shift": "afternoon", "start_time": "14:00", "end_time": "16:00"},
            ],
        }

        res = await self.local.post(
            "/api/tuition-requests",
            headers={"Authorization": "Bearer learner_token"},
            json=payload,
        )
        self.assertEqual(res.status_code, 422)  # Pydantic validation error

    async def test_create_tuition_request_rejected_budget_below_minimum(self):
        # Budget 80,000 VND < 100,000 VND minimum
        payload = {
            "title": "Tìm gia sư Sinh 10",
            "subject": "Sinh học",
            "grade": "Lớp 10",
            "budget": 80000,
            "slots": [
                {"day_of_week": "monday", "shift": "evening", "start_time": "18:00", "end_time": "20:00"},
                {"day_of_week": "wednesday", "shift": "evening", "start_time": "18:00", "end_time": "20:00"},
            ],
        }

        res = await self.local.post(
            "/api/tuition-requests",
            headers={"Authorization": "Bearer learner_token"},
            json=payload,
        )
        self.assertEqual(res.status_code, 422)

    async def test_create_tuition_request_unauthenticated(self):
        res = await self.local.post(
            "/api/tuition-requests",
            json={"title": "Test without auth"},
        )
        self.assertEqual(res.status_code, 401)

    # -------------------------------------------------------------------------
    # 2. TUITION REQUEST RETRIEVAL TESTS
    # -------------------------------------------------------------------------

    async def test_list_tuition_requests(self):
        res = await self.local.get("/api/tuition-requests")
        self.assertEqual(res.status_code, 200)
        items = res.json()
        self.assertIsInstance(items, list)
        self.assertGreaterEqual(len(items), 1)
        self.assertEqual(items[0]["title"], "Cần gia sư Toán 12 Luyện thi ĐHQG")

    async def test_get_tuition_request_by_id(self):
        res = await self.local.get(f"/api/tuition-requests/{REQUEST_ID}")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["id"], str(REQUEST_ID))
        self.assertEqual(len(data["slots"]), 2)

    async def test_get_tuition_request_not_found(self):
        random_id = uuid4()
        res = await self.local.get(f"/api/tuition-requests/{random_id}")
        self.assertEqual(res.status_code, 404)

    # -------------------------------------------------------------------------
    # 3. CLASS APPLICATION & TRIAL RESERVE PROTOCOL TESTS
    # -------------------------------------------------------------------------

    async def test_apply_for_tuition_request_success(self):
        self.current_user_id = TUTOR_ID
        self.active_role = "tutor"
        self.is_tutor = True

        payload = {
            "proposed_hourly_rate": 260000,
            "note": "Tôi có chứng chỉ Sư phạm và kinh nghiệm 2 năm.",
        }

        res = await self.local.post(
            f"/api/tuition-requests/{REQUEST_ID}/apply",
            headers={"Authorization": "Bearer tutor_token"},
            json=payload,
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        # Enforces Trial Reserve Protocol: status MUST be pending upon insertion
        self.assertEqual(data["status"], "pending")
        self.assertEqual(Decimal(str(data["proposed_hourly_rate"])), Decimal("260000"))

    async def test_apply_for_tuition_request_rejected_when_learner_mode(self):
        self.current_user_id = LEARNER_ID
        self.active_role = "learner"
        self.is_tutor = False

        res = await self.local.post(
            f"/api/tuition-requests/{REQUEST_ID}/apply",
            headers={"Authorization": "Bearer learner_token"},
            json={"note": "Apply as learner"},
        )
        self.assertEqual(res.status_code, 403)

    async def test_tutor_cannot_self_assign_status(self):
        # Tutor attempting to patch their application status to 'trial_scheduled' or 'assigned'
        self.current_user_id = TUTOR_ID
        self.active_role = "tutor"
        self.is_tutor = True

        res = await self.local.patch(
            f"/api/class-applications/{APPLICATION_ID}/status",
            headers={"Authorization": "Bearer tutor_token"},
            json={"status": "assigned"},
        )
        self.assertEqual(res.status_code, 403)
        self.assertIn("Tutors cannot self-assign", res.json()["detail"])

    async def test_tutor_can_withdraw_application(self):
        self.current_user_id = TUTOR_ID
        self.active_role = "tutor"
        self.is_tutor = True

        res = await self.local.patch(
            f"/api/class-applications/{APPLICATION_ID}/status",
            headers={"Authorization": "Bearer tutor_token"},
            json={"status": "withdrawn"},
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "withdrawn")

    async def test_class_owner_can_schedule_trial(self):
        self.current_user_id = LEARNER_ID
        self.active_role = "learner"

        res = await self.local.patch(
            f"/api/class-applications/{APPLICATION_ID}/status",
            headers={"Authorization": "Bearer learner_token"},
            json={"status": "trial_scheduled"},
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "trial_scheduled")

    # -------------------------------------------------------------------------
    # 4. TUTOR SEARCH & FILTER TESTS (UC-SRCH-01, UC-SRCH-02)
    # -------------------------------------------------------------------------

    async def test_search_tutors_with_filter(self):
        res = await self.local.get("/api/tutors/search?subject=Toán&district=Quận 5")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("items", data)
        self.assertGreaterEqual(data["total"], 1)
        first_tutor = data["items"][0]
        self.assertEqual(first_tutor["display_name"], "Gia sư Nhân")
        self.assertTrue(first_tutor["is_verified"])
        self.assertIn("Toán học", first_tutor["subjects"])

    async def test_get_tutor_profile_by_id(self):
        res = await self.local.get(f"/api/tutors/{TUTOR_ID}")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["id"], str(TUTOR_ID))
        self.assertEqual(data["display_name"], "Gia sư Nhân")
        self.assertEqual(data["rating"], 4.9)


if __name__ == "__main__":
    unittest.main()
