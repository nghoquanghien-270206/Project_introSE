import json
import sys
import unittest
from pathlib import Path
from uuid import UUID

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app

ADMIN_ID = UUID("00000000-1234-4123-8123-000000000001")
OWNER_ID = UUID("11111111-1234-4123-8123-111111111111")
OTHER_USER_ID = UUID("99999999-1234-4123-8123-999999999999")
TUTOR_A_ID = UUID("22222222-1234-4123-8123-222222222221")
TUTOR_B_ID = UUID("22222222-1234-4123-8123-222222222222")
TUTOR_A_PROFILE_ID = UUID("33333333-1234-4123-8123-333333333331")
TUTOR_B_PROFILE_ID = UUID("33333333-1234-4123-8123-333333333332")
REQUEST_ID = UUID("44444444-1234-4123-8123-444444444444")
APP_A_ID = UUID("aaaa0001-1234-4123-8123-000000000001")
APP_B_ID = UUID("aaaa0002-1234-4123-8123-000000000002")
ENGAGEMENT_ID = UUID("eeee0001-1234-4123-8123-000000000001")


class CandidateSelectionApiTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.user_id = ADMIN_ID
        self.active_role = "learner"
        self.is_admin = True
        self.is_tutor = False
        self.engagements: list[dict] = []
        self.simulate_rpc_503 = False
        self.simulate_apps_error = False
        self.simulate_concurrent_conflict = False
        self.hide_tutor_a_from_public = False
        self.queried_paths: list[str] = []

        self.request_row = {
            "id": str(REQUEST_ID),
            "user_id": str(OWNER_ID),
            "publication_key": "bbbb1111-1234-4123-8123-111111111111",
            "title": "Tìm gia sư Toán 12 ôn thi THPT",
            "subject": "Toán",
            "additional_subjects": ["Vật lý"],
            "grade": "grade_12",
            "budget": 250000,
            "price_unit": "session",
            "learning_mode": "in_person",
            "status": "available",
            "schedule_type": "fixed",
            "sessions_per_week": 2,
            "session_minutes": 90,
            "public_street": "Nguyễn Văn Cừ",
            "district": "Quận 5",
            "public_area": "TP.HCM",
            "student_information": "Học sinh lớp 12",
            "tutor_requirements": "Có kinh nghiệm ôn thi",
            "student_notes": "",
            "closure_reason": "",
            "closed_at": None,
            "created_at": "2026-11-30T08:00:00Z",
            "needs_spec_review": False,
        }
        self.applications = [
            {
                "id": str(APP_A_ID),
                "request_id": str(REQUEST_ID),
                "tutor_id": str(TUTOR_A_ID),
                "note": "Thầy có 5 năm luyện thi Toán",
                "proposed_rate": 250000,
                "proposed_rate_unit": "session",
                "status": "pending",
                "applied_at": "2026-11-30T09:00:00Z",
                "updated_at": "2026-11-30T09:00:00Z",
                "selected_at": None,
            },
            {
                "id": str(APP_B_ID),
                "request_id": str(REQUEST_ID),
                "tutor_id": str(TUTOR_B_ID),
                "note": "Cô chuyên dạy lớp 12",
                "proposed_rate": None,
                "proposed_rate_unit": "session",
                "status": "pending",
                "applied_at": "2026-11-30T09:15:00Z",
                "updated_at": "2026-11-30T09:15:00Z",
                "selected_at": None,
            },
        ]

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
        self.queried_paths.append(path)

        if path == "/rest/v1/tutor_applications":
            return httpx.Response(500, json={"message": "Queue must never query private tutor_applications"})

        if path == "/auth/v1/user":
            return httpx.Response(
                200,
                json={
                    "id": str(self.user_id),
                    "email": "learner@example.test",
                    "email_confirmed_at": "2026-11-29T10:00:00Z",
                },
            )

        if path == "/rest/v1/profiles":
            id_param = request.url.params.get("id", "")
            if id_param.startswith("in.("):
                return httpx.Response(
                    200,
                    json=[
                        {
                            "id": str(TUTOR_A_ID),
                            "display_name": "Nguyễn Văn A",
                            "avatar_url": "",
                        }
                    ],
                )
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(self.user_id),
                        "display_name": "Quản trị viên" if self.is_admin else "Người học An",
                        "contact_phone": "0901234567",
                        "avatar_url": "",
                        "is_parent": True,
                        "is_tutor": self.is_tutor,
                        "is_admin": self.is_admin,
                        "active_role": self.active_role,
                    }
                ],
            )

        if path == "/rest/v1/tuition_requests":
            params = request.url.params
            if "user_id" in params:
                uid = params.get("user_id", "").removeprefix("eq.")
                if self.request_row["user_id"] != uid:
                    return httpx.Response(200, json=[])
            return httpx.Response(200, json=[self.request_row])

        if path == "/rest/v1/availability_slots":
            return httpx.Response(
                200,
                json=[
                    {
                        "request_id": str(REQUEST_ID),
                        "day_of_week": "tuesday",
                        "start_time": "18:30:00",
                        "end_time": "20:00:00",
                    },
                    {
                        "request_id": str(REQUEST_ID),
                        "day_of_week": "thursday",
                        "start_time": "19:00:00",
                        "end_time": "20:30:00",
                    },
                ],
            )

        if path == "/rest/v1/class_applications":
            if self.simulate_apps_error:
                return httpx.Response(503, json={"message": "Applications temporarily unavailable"})
            params = request.url.params
            if "id" in params:
                aid = params["id"].removeprefix("eq.")
                return httpx.Response(200, json=[a for a in self.applications if a["id"] == aid])
            return httpx.Response(200, json=self.applications)

        if path == "/rest/v1/public_tutors":
            if "hourly_rate_vnd" in request.url.params.get("select", ""):
                return httpx.Response(
                    400,
                    json={"message": "column public_tutors.hourly_rate_vnd does not exist"},
                )
            rows = [
                {
                    "profile_id": str(TUTOR_A_PROFILE_ID),
                    "account_id": str(TUTOR_A_ID),
                    "display_name": "Nguyễn Văn A",
                    "avatar_url": None,
                    "approved_institution": "ĐH Bách Khoa TP.HCM",
                    "approved_subjects": ["Toán", "Vật lý"],
                    "teaching_areas": ["Quận 5", "Thủ Đức"],
                },
                {
                    "profile_id": str(TUTOR_B_PROFILE_ID),
                    "account_id": str(TUTOR_B_ID),
                    "display_name": "Trần Thị B",
                    "avatar_url": None,
                    "approved_institution": "ĐH Sư Phạm TP.HCM",
                    "approved_subjects": ["Toán"],
                    "teaching_areas": ["Quận 5"],
                },
            ]
            if self.hide_tutor_a_from_public:
                rows = [r for r in rows if r["profile_id"] != str(TUTOR_A_PROFILE_ID)]
            return httpx.Response(200, json=rows)

        if path == "/rest/v1/tutor_profiles":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(TUTOR_A_PROFILE_ID),
                        "account_id": str(TUTOR_A_ID),
                    }
                ],
            )

        if path == "/rest/v1/public_tutor_identities":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(TUTOR_A_ID),
                        "display_name": "Nguyễn Văn A",
                        "avatar_url": "",
                    }
                ],
            )

        if path == "/rest/v1/class_engagements":
            return httpx.Response(200, json=self.engagements)

        if path == "/rest/v1/rpc/get_released_engagement_contact":
            body = json.loads(request.content.decode())
            eng = next(
                (
                    e
                    for e in self.engagements
                    if e["id"] == body["p_engagement_id"]
                    and e.get("contact_released_at")
                    and e.get("status") != "cancelled"
                ),
                None,
            )
            if not eng:
                return httpx.Response(200, json=[])
            return httpx.Response(
                200,
                json=[
                    {
                        "engagement_id": eng["id"],
                        "tuition_request_id": str(REQUEST_ID),
                        "learner_display_name": "Người học An",
                        "learner_contact_phone": "0901234567",
                        "full_address": "123 Nguyễn Văn Cừ, Quận 5",
                        "contact_released_at": eng["contact_released_at"],
                    }
                ],
            )

        if path == "/rest/v1/rpc/select_tuition_candidate":
            body = json.loads(request.content.decode())
            aid = body["p_application"]
            if self.simulate_rpc_503:
                return httpx.Response(502, json={"message": "Gateway timeout"})
            if self.simulate_concurrent_conflict:
                return httpx.Response(400, json={"message": "Candidate no longer eligible"})
            if any(a["status"] in ("selected", "trial_scheduled", "assigned") for a in self.applications):
                return httpx.Response(400, json={"message": "Candidate no longer eligible"})
            target = next((a for a in self.applications if a["id"] == aid), None)
            if not target:
                return httpx.Response(404, json={"message": "Application unavailable"})
            target["status"] = "selected"
            target["selected_at"] = "2026-11-30T10:00:00Z"
            return httpx.Response(204, content=b"")

        return httpx.Response(404, json={"message": f"Unhandled {path}"})

    async def test_admin_queue_selects_candidate_and_leaves_reserve_pending(self):
        # Admin lists open queue
        admin_list = await self.local.get(
            "/api/requests/admin/queue?status=available",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(admin_list.status_code, 200)
        self.assertEqual(len(admin_list.json()["items"]), 1)
        self.assertEqual(admin_list.json()["items"][0]["user_id"], str(OWNER_ID))
        self.assertEqual(admin_list.json()["items"][0]["application_count"], 2)

        # Admin queue must NOT swallow downstream class_applications failures into 200 OK with 0 counts
        self.simulate_apps_error = True
        failed_list = await self.local.get(
            "/api/requests/admin/queue?status=available",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(failed_list.status_code, 503)
        self.simulate_apps_error = False

        queue_resp = await self.local.get(
            f"/api/requests/{REQUEST_ID}/applications",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(queue_resp.status_code, 200)
        self.assertNotIn("/rest/v1/tutor_applications", self.queried_paths)
        body = queue_resp.json()
        self.assertFalse(body["has_active_selection"])
        self.assertIsNone(body["engagement_id"])
        self.assertIsNone(body["released_contact"])
        self.assertEqual(len(body["items"]), 2)

        first = body["items"][0]
        self.assertEqual(first["tutor_id"], str(TUTOR_A_ID))
        self.assertEqual(first["tutor_profile_id"], str(TUTOR_A_PROFILE_ID))
        self.assertEqual(first["tutor_school"], "ĐH Bách Khoa TP.HCM")
        self.assertNotIn("tutor_hourly_rate_vnd", first)

        # Admin selects Tutor A via void RPC -> nullable engagement_id stays None until downstream UC-18
        sel_resp = await self.local.post(
            f"/api/requests/{REQUEST_ID}/select",
            headers={"Authorization": "Bearer verified"},
            json={"application_id": str(APP_A_ID)},
        )
        self.assertEqual(sel_resp.status_code, 200)

        sel_data = sel_resp.json()
        self.assertEqual(sel_data["status"], "selected")
        self.assertIsNone(sel_data["engagement_id"])
        self.assertIsNone(sel_data["released_contact"])

        # Reserve candidate B stays 'pending' in queue
        after = await self.local.get(
            f"/api/requests/{REQUEST_ID}/applications",
            headers={"Authorization": "Bearer verified"},
        )
        after_items = after.json()["items"]
        self.assertTrue(after.json()["has_active_selection"])
        self.assertEqual(after_items[0]["status"], "selected")
        self.assertEqual(after_items[1]["status"], "pending")

        # Concurrent/duplicate selection returns 409 conflict
        dup_resp = await self.local.post(
            f"/api/requests/{REQUEST_ID}/select",
            headers={"Authorization": "Bearer verified"},
            json={"application_id": str(APP_B_ID)},
        )
        self.assertEqual(dup_resp.status_code, 409)

    async def test_guest_learner_and_tutor_cannot_select_or_access_admin_queue(self):
        # 1. Guest (no Bearer token) -> 401
        guest_sel = await self.local.post(
            f"/api/requests/{REQUEST_ID}/select",
            json={"application_id": str(APP_A_ID)},
        )
        self.assertEqual(guest_sel.status_code, 401)
        guest_queue = await self.local.get("/api/requests/admin/queue")
        self.assertEqual(guest_queue.status_code, 401)

        # 2. Learner owner (is_admin=False) -> 403 on select & admin queue
        self.user_id = OWNER_ID
        self.is_admin = False
        self.is_tutor = False
        self.active_role = "learner"
        learner_sel = await self.local.post(
            f"/api/requests/{REQUEST_ID}/select",
            headers={"Authorization": "Bearer verified"},
            json={"application_id": str(APP_A_ID)},
        )
        self.assertEqual(learner_sel.status_code, 403)
        learner_admin_q = await self.local.get(
            "/api/requests/admin/queue",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(learner_admin_q.status_code, 403)

        # 3. Verified Tutor (is_admin=False) -> 403 on select & admin queue
        self.user_id = TUTOR_A_ID
        self.is_admin = False
        self.is_tutor = True
        self.active_role = "tutor"
        tutor_sel = await self.local.post(
            f"/api/requests/{REQUEST_ID}/select",
            headers={"Authorization": "Bearer verified"},
            json={"application_id": str(APP_A_ID)},
        )
        self.assertEqual(tutor_sel.status_code, 403)
        tutor_admin_q = await self.local.get(
            "/api/requests/admin/queue",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(tutor_admin_q.status_code, 403)

    async def test_select_uncertain_503_non_owner_404_and_released_contact_only_when_released(self):
        self.simulate_rpc_503 = True
        uncertain = await self.local.post(
            f"/api/requests/{REQUEST_ID}/select",
            headers={"Authorization": "Bearer verified"},
            json={"application_id": str(APP_A_ID)},
        )
        self.assertEqual(uncertain.status_code, 503)

        # Non-owner Learner gets 404 on read-only applications endpoint
        self.user_id = OTHER_USER_ID
        self.is_admin = False
        self.active_role = "learner"
        other_resp = await self.local.get(
            f"/api/requests/{REQUEST_ID}/applications",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(other_resp.status_code, 404)

        # Owner Learner sees released_contact strictly when engagement has non-null contact_released_at and is not cancelled
        self.user_id = OWNER_ID
        self.is_admin = False
        self.engagements.append(
            {
                "id": str(ENGAGEMENT_ID),
                "selected_application_id": str(APP_A_ID),
                "status": "assigned",
                "contact_released_at": "2026-11-30T11:00:00Z",
            }
        )
        released = await self.local.get(
            f"/api/requests/{REQUEST_ID}/applications",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(released.status_code, 200)
        self.assertEqual(released.json()["engagement_id"], str(ENGAGEMENT_ID))
        self.assertIsNotNone(released.json()["released_contact"])
        self.assertEqual(
            released.json()["released_contact"]["full_address"],
            "123 Nguyễn Văn Cừ, Quận 5, TP.HCM",
        )

        # Paused request blocks Admin candidate selection with 409 Conflict
        self.user_id = ADMIN_ID
        self.is_admin = True
        self.simulate_rpc_503 = False
        self.applications[0]["status"] = "pending"
        self.request_row["recruitment_paused_at"] = "2026-12-01T00:00:00Z"
        self.request_row["recruitment_pause_reason"] = "Pre-start insurance dispute"
        paused_queue = await self.local.get(
            f"/api/requests/{REQUEST_ID}/applications",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(paused_queue.status_code, 200)
        self.assertIsNotNone(paused_queue.json()["request_recruitment_paused_at"])

        paused_sel = await self.local.post(
            f"/api/requests/{REQUEST_ID}/select",
            headers={"Authorization": "Bearer verified"},
            json={"application_id": str(APP_A_ID)},
        )
        self.assertEqual(paused_sel.status_code, 409)

    async def test_admin_queue_and_candidate_queue_highlight_preferred_tutor(self):
        self.request_row["preferred_tutor_profile_id"] = str(TUTOR_A_PROFILE_ID)

        admin_list = await self.local.get(
            "/api/requests/admin/queue?status=available",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(admin_list.status_code, 200)
        q_item = admin_list.json()["items"][0]
        self.assertEqual(q_item["preferred_tutor_profile_id"], str(TUTOR_A_PROFILE_ID))
        self.assertEqual(q_item["preferred_tutor"]["display_name"], "Nguyễn Văn A")

        apps_resp = await self.local.get(
            f"/api/requests/{REQUEST_ID}/applications",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(apps_resp.status_code, 200)
        body = apps_resp.json()
        self.assertEqual(body["preferred_tutor_profile_id"], str(TUTOR_A_PROFILE_ID))
        self.assertEqual(body["preferred_tutor"]["display_name"], "Nguyễn Văn A")
        self.assertTrue(body["items"][0]["is_preferred_tutor"])
        self.assertFalse(body["items"][1]["is_preferred_tutor"])

    async def test_admin_candidate_queue_preserves_is_preferred_tutor_after_suspension(self):
        self.request_row["preferred_tutor_profile_id"] = str(TUTOR_A_PROFILE_ID)
        self.hide_tutor_a_from_public = True

        apps_resp = await self.local.get(
            f"/api/requests/{REQUEST_ID}/applications",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(apps_resp.status_code, 200)
        body = apps_resp.json()
        self.assertEqual(body["preferred_tutor"]["display_name"], "Nguyễn Văn A")
        self.assertEqual(body["items"][0]["tutor_profile_id"], str(TUTOR_A_PROFILE_ID))
        self.assertTrue(body["items"][0]["is_preferred_tutor"])
        self.assertFalse(body["items"][1]["is_preferred_tutor"])
