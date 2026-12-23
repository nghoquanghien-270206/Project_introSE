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

TUTOR_ID = UUID("22222222-1234-4123-8123-222222222222")
TUTOR_PROFILE_ID = UUID("33333333-1234-4123-8123-333333333333")
OWNER_ID = UUID("11111111-1234-4123-8123-111111111111")
REQ_SESSION_ID = UUID("44444444-1234-4123-8123-444444444444")
REQ_LEGACY_HOUR_ID = UUID("55555555-1234-4123-8123-555555555555")
REQ_ASSIGNED_ID = UUID("66666666-1234-4123-8123-666666666666")
APP_PENDING_ID = UUID("aaaa0001-1234-4123-8123-000000000001")
APP_SELECTED_ID = UUID("aaaa0002-1234-4123-8123-000000000002")
APP_CLOSED_ID = UUID("aaaa0003-1234-4123-8123-000000000003")


class TutorApplicationsApiTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.user_id = TUTOR_ID
        self.active_role = "tutor"
        self.is_tutor = True
        self.simulate_withdraw_503 = False
        self.rpc_withdraw_calls: list[str] = []
        self.queried_tables: list[str] = []

        self.requests = {
            str(REQ_SESSION_ID): {
                "id": str(REQ_SESSION_ID),
                "user_id": str(OWNER_ID),
                "title": "Toán 12 tại Thủ Đức",
                "subject": "Toán",
                "additional_subjects": ["Vật lý"],
                "grade": "grade_12",
                "learning_mode": "in_person",
                "public_street": "Võ Văn Ngân",
                "district": "TP. Thủ Đức",
                "public_area": "TP. Thủ Đức",
                "schedule_type": "fixed",
                "sessions_per_week": 2,
                "session_minutes": 90,
                "budget": 250000,
                "price_unit": "session",
                "status": "available",
                "created_at": "2026-11-30T08:00:00Z",
            },
            str(REQ_LEGACY_HOUR_ID): {
                "id": str(REQ_LEGACY_HOUR_ID),
                "user_id": str(OWNER_ID),
                "title": "Tiếng Anh theo giờ (cũ)",
                "subject": "Tiếng Anh",
                "additional_subjects": [],
                "grade": "other",
                "learning_mode": "online",
                "public_street": "",
                "district": "",
                "public_area": "Online",
                "schedule_type": "flexible",
                "sessions_per_week": 2,
                "session_minutes": 60,
                "budget": 200000,
                "price_unit": "hour",
                "status": "in_trial",
                "created_at": "2026-11-28T08:00:00Z",
            },
            str(REQ_ASSIGNED_ID): {
                "id": str(REQ_ASSIGNED_ID),
                "user_id": str(OWNER_ID),
                "title": "Hóa 11 Quận 5",
                "subject": "Hóa học",
                "additional_subjects": [],
                "grade": "grade_11",
                "learning_mode": "in_person",
                "public_street": "Nguyễn Trãi",
                "district": "Quận 5",
                "public_area": "TP.HCM",
                "schedule_type": "fixed",
                "sessions_per_week": 2,
                "session_minutes": 90,
                "budget": 220000,
                "price_unit": "session",
                "status": "assigned",
                "created_at": "2026-11-27T08:00:00Z",
            },
        }
        self.applications = [
            {
                "id": str(APP_PENDING_ID),
                "request_id": str(REQ_SESSION_ID),
                "tutor_id": str(TUTOR_ID),
                "note": "Xin nhận lớp Toán 12",
                "proposed_rate": 240000,
                "proposed_rate_unit": "session",
                "status": "pending",
                "applied_at": "2026-11-30T09:00:00Z",
                "updated_at": "2026-11-30T09:00:00Z",
                "selected_at": None,
            },
            {
                "id": str(APP_SELECTED_ID),
                "request_id": str(REQ_LEGACY_HOUR_ID),
                "tutor_id": str(TUTOR_ID),
                "note": "Nhận dạy theo giờ cũ",
                "proposed_rate": 210000,
                "proposed_rate_unit": "hour",
                "status": "selected",
                "applied_at": "2026-11-29T09:00:00Z",
                "updated_at": "2026-11-29T10:00:00Z",
                "selected_at": "2026-11-29T10:00:00Z",
            },
            {
                "id": str(APP_CLOSED_ID),
                "request_id": str(REQ_ASSIGNED_ID),
                "tutor_id": str(TUTOR_ID),
                "note": "Ứng tuyển Hóa 11",
                "proposed_rate": None,
                "proposed_rate_unit": "session",
                "status": "closed_unselected",
                "applied_at": "2026-11-28T09:00:00Z",
                "updated_at": "2026-11-29T11:00:00Z",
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
        self.queried_tables.append(path)

        if path == "/rest/v1/tuition_request_private_details":
            return httpx.Response(500, json={"message": "Tutor applications route must never read private details"})

        if path == "/auth/v1/user":
            return httpx.Response(
                200,
                json={
                    "id": str(self.user_id),
                    "email": "tutor@example.test",
                    "email_confirmed_at": "2026-11-29T10:00:00Z",
                },
            )

        if path == "/rest/v1/profiles":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(self.user_id),
                        "display_name": "Gia sư Lan",
                        "contact_phone": "0908887777",
                        "avatar_url": "",
                        "is_parent": True,
                        "is_tutor": self.is_tutor,
                        "is_admin": False,
                        "active_role": self.active_role,
                    }
                ],
            )

        if path == "/rest/v1/tutor_profiles":
            return httpx.Response(200, json=[{"id": str(TUTOR_PROFILE_ID)}])

        if path == "/rest/v1/class_applications":
            params = request.url.params
            if "id" in params:
                target_id = params["id"].removeprefix("eq.")
                return httpx.Response(200, json=[a for a in self.applications if a["id"] == target_id])
            tid = params.get("tutor_id", "").removeprefix("eq.")
            return httpx.Response(200, json=[a for a in self.applications if a["tutor_id"] == tid])

        if path == "/rest/v1/tuition_requests":
            id_param = request.url.params.get("id", "")
            ids = set(id_param.removeprefix("in.(").removesuffix(")").split(","))
            select_cols = [c.strip() for c in request.url.params.get("select", "").split(",") if c.strip()]
            out = []
            for r in self.requests.values():
                if r["id"] in ids:
                    out.append({k: r[k] for k in select_cols if k in r})
            return httpx.Response(200, json=out)

        if path == "/rest/v1/class_engagements":
            # Simulate no engagement created yet prior to downstream UC-18
            return httpx.Response(200, json=[])

        if path == "/rest/v1/rpc/withdraw_tuition_application":
            body = json.loads(request.content.decode())
            app_id = body["p_application"]
            self.rpc_withdraw_calls.append(app_id)
            if self.simulate_withdraw_503:
                return httpx.Response(502, json={"message": "Gateway timeout"})
            target = next((a for a in self.applications if a["id"] == app_id), None)
            if not target:
                return httpx.Response(404, json={"message": "Application unavailable"})
            if target["status"] == "withdrawn":
                return httpx.Response(204, content=b"")
            if target["status"] != "pending":
                return httpx.Response(400, json={"message": "Only pending applications can be withdrawn"})
            target["status"] = "withdrawn"
            return httpx.Response(204, content=b"")

        return httpx.Response(404, json={"message": f"Unhandled {path}"})

    async def test_list_mine_preserves_units_and_never_guesses_engagement_id(self):
        resp = await self.local.get(
            "/api/applications/mine",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(resp.status_code, 200)
        self.assertNotIn("/rest/v1/tuition_request_private_details", self.queried_tables)
        items = resp.json()["items"]
        self.assertEqual(len(items), 3)

        pending = next(i for i in items if i["id"] == str(APP_PENDING_ID))
        self.assertEqual(pending["proposed_rate_unit"], "session")
        self.assertTrue(pending["can_withdraw"])
        self.assertIsNone(pending["engagement_id"])

        selected = next(i for i in items if i["id"] == str(APP_SELECTED_ID))
        self.assertEqual(selected["status"], "selected")
        self.assertEqual(selected["proposed_rate_unit"], "hour")
        self.assertEqual(selected["class_summary"]["price_unit"], "hour")
        self.assertFalse(selected["can_withdraw"])
        self.assertIsNone(selected["engagement_id"])

        closed = next(i for i in items if i["id"] == str(APP_CLOSED_ID))
        self.assertEqual(closed["status"], "closed_unselected")
        self.assertEqual(closed["class_summary"]["status"], "assigned")
        self.assertFalse(closed["can_withdraw"])

    async def test_withdraw_pending_succeeds_and_non_pending_rejected_with_409(self):
        ok = await self.local.delete(
            f"/api/applications/{APP_PENDING_ID}",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.json()["status"], "withdrawn")
        self.assertEqual(self.rpc_withdraw_calls, [str(APP_PENDING_ID)])

        # Retrying already-withdrawn application stays idempotent via RPC
        retry_ok = await self.local.delete(
            f"/api/applications/{APP_PENDING_ID}",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(retry_ok.status_code, 200)

        # Trying to withdraw a selected or closed_unselected application -> 409
        bad = await self.local.delete(
            f"/api/applications/{APP_SELECTED_ID}",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(bad.status_code, 409)

    async def test_withdraw_uncertain_5xx_returns_503_and_learner_mode_rejected_403(self):
        self.simulate_withdraw_503 = True
        uncertain = await self.local.delete(
            f"/api/applications/{APP_PENDING_ID}",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(uncertain.status_code, 503)

        self.active_role = "learner"
        role_denied = await self.local.get(
            "/api/applications/mine",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(role_denied.status_code, 403)
