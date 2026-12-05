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
        self.user_id = OWNER_ID
        self.active_role = "learner"
        self.engagements: list[dict] = []
        self.simulate_rpc_503 = False
        self.simulate_concurrent_conflict = False
        self.queried_paths: list[str] = []
        self.emails: list[dict] = []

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
            headers={"Authorization": "Bearer verified"},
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
        self.addAsyncCleanup(lambda: setattr(app.state, "supabase_privileged", None))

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

        if path.startswith("/auth/v1/admin/users/"):
            return httpx.Response(200, json={"email": "selected-tutor@example.test", "email_confirmed_at": "2026-11-29T10:00:00Z"})

        if path == "/rest/v1/email_notifications":
            if request.method == "POST":
                row = json.loads(request.content)
                self.emails.append(row)
                return httpx.Response(201, json=[{"id": str(APP_A_ID), "attempt_count": 0, **row}])
            return httpx.Response(200, json=self.emails)

        if path == "/rest/v1/profiles":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(self.user_id),
                        "display_name": "Người học An",
                        "contact_phone": "0901234567",
                        "avatar_url": "",
                        "is_parent": True,
                        "is_tutor": False,
                        "is_admin": False,
                        "active_role": self.active_role,
                    }
                ],
            )

        if path == "/rest/v1/tuition_requests":
            params = request.url.params
            uid = params.get("user_id", "").removeprefix("eq.")
            if self.request_row["user_id"] != uid:
                return httpx.Response(200, json=[])
            return httpx.Response(200, json=[self.request_row])

        if path == "/rest/v1/availability_slots":
            return httpx.Response(
                200,
                json=[
                    {
                        "day_of_week": "tuesday",
                        "start_time": "18:30:00",
                        "end_time": "20:00:00",
                    },
                    {
                        "day_of_week": "thursday",
                        "start_time": "19:00:00",
                        "end_time": "20:30:00",
                    },
                ],
            )

        if path == "/rest/v1/class_applications":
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
            return httpx.Response(
                200,
                json=[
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

    async def test_queue_separates_profile_vs_account_id_and_leaves_reserve_pending(self):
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

        # Select Tutor A via void RPC -> nullable engagement_id stays None until downstream UC-18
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
        self.assertEqual(len(self.emails), 1)
        self.assertEqual(self.emails[0]["template_key"], "candidate_selected")
        self.assertEqual(self.emails[0]["recipient_id"], str(TUTOR_A_ID))
        self.assertEqual(self.emails[0]["status"], "pending")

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

    async def test_select_uncertain_503_non_owner_404_and_released_contact_only_when_released(self):
        self.simulate_rpc_503 = True
        uncertain = await self.local.post(
            f"/api/requests/{REQUEST_ID}/select",
            headers={"Authorization": "Bearer verified"},
            json={"application_id": str(APP_A_ID)},
        )
        self.assertEqual(uncertain.status_code, 503)

        # Non-owner gets 404
        self.user_id = OTHER_USER_ID
        other_resp = await self.local.get(
            f"/api/requests/{REQUEST_ID}/applications",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(other_resp.status_code, 404)

        # Owner sees released_contact strictly when engagement has non-null contact_released_at and is not cancelled
        self.user_id = OWNER_ID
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

        # Paused request blocks candidate selection with 409 Conflict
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
