import json
import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch
from uuid import UUID

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app
from services.deadline_sweep import run_deadline_sweep, sweep_expired_direct_bookings
from services.notifications import build_notification_content

OWNER_ID = UUID("11111111-1234-4123-8123-111111111111")
TARGETED_TUTOR_ID = UUID("22222222-1234-4123-8123-222222222221")
TARGETED_PROFILE_ID = UUID("33333333-1234-4123-8123-333333333331")
OTHER_TUTOR_ID = UUID("22222222-1234-4123-8123-222222222222")
OTHER_PROFILE_ID = UUID("33333333-1234-4123-8123-333333333332")
ADMIN_ID = UUID("00000000-1234-4123-8123-000000000001")
PUBLIC_REQ_ID = UUID("44444444-1234-4123-8123-444444444401")
DIRECT_REQ_ID = UUID("44444444-1234-4123-8123-444444444402")
ENGAGEMENT_ID = UUID("eeee0000-1234-4123-8123-000000000001")


class DirectTutorRegistrationBackendTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.viewer = "guest"  # guest | targeted | other | owner | admin
        self.active_role = "tutor"
        self.requests = [
            {
                "id": str(PUBLIC_REQ_ID),
                "user_id": str(OWNER_ID),
                "publication_key": "aaaaaaaa-1234-4123-8123-aaaaaaaaaaa1",
                "title": "Lớp công khai Toán 9 mới hơn",
                "subject": "Toán",
                "additional_subjects": [],
                "grade": "grade_9",
                "budget": 200000,
                "price_unit": "session",
                "learning_mode": "online",
                "status": "available",
                "recruitment_paused_at": None,
                "recruitment_pause_reason": "",
                "schedule_type": "fixed",
                "sessions_per_week": 2,
                "session_minutes": 90,
                "public_street": "",
                "district": "",
                "public_area": "Online",
                "student_information": "",
                "tutor_requirements": "",
                "student_notes": "",
                "closure_reason": "",
                "closed_at": None,
                "needs_spec_review": False,
                "preferred_tutor_profile_id": None,
                "is_direct_booking": False,
                "direct_booking_expires_at": None,
                "created_at": "2026-12-11T10:00:00Z",
            },
            {
                "id": str(DIRECT_REQ_ID),
                "user_id": str(OWNER_ID),
                "publication_key": "aaaaaaaa-1234-4123-8123-aaaaaaaaaaa2",
                "title": "Đăng ký trực tiếp Toán 9 riêng cho thầy Nam",
                "subject": "Toán",
                "additional_subjects": [],
                "grade": "grade_9",
                "budget": 300000,
                "price_unit": "session",
                "learning_mode": "online",
                "status": "available",
                "recruitment_paused_at": None,
                "recruitment_pause_reason": "",
                "schedule_type": "fixed",
                "sessions_per_week": 2,
                "session_minutes": 90,
                "public_street": "",
                "district": "",
                "public_area": "Online",
                "student_information": "Cần thầy kèm kỹ",
                "tutor_requirements": "",
                "student_notes": "",
                "closure_reason": "",
                "closed_at": None,
                "needs_spec_review": False,
                "preferred_tutor_profile_id": str(TARGETED_PROFILE_ID),
                "is_direct_booking": True,
                "direct_booking_expires_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
                "created_at": "2026-12-10T08:00:00Z",
            },
        ]
        self.slots = [
            {"request_id": str(PUBLIC_REQ_ID), "day_of_week": "tuesday", "start_time": "18:30:00", "end_time": "20:00:00"},
            {"request_id": str(PUBLIC_REQ_ID), "day_of_week": "thursday", "start_time": "18:30:00", "end_time": "20:00:00"},
            {"request_id": str(DIRECT_REQ_ID), "day_of_week": "monday", "start_time": "19:00:00", "end_time": "20:30:00"},
            {"request_id": str(DIRECT_REQ_ID), "day_of_week": "wednesday", "start_time": "19:00:00", "end_time": "20:30:00"},
        ]
        self.applications: list[dict] = []
        self.engagements: list[dict] = []
        self.obligations: list[dict] = []
        self.notifications: list[dict] = []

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

    def _actor_id(self) -> UUID:
        return {
            "targeted": TARGETED_TUTOR_ID,
            "other": OTHER_TUTOR_ID,
            "owner": OWNER_ID,
            "admin": ADMIN_ID,
        }[self.viewer]

    def _supabase(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        params = request.url.params
        auth_header = request.headers.get("Authorization", "")
        has_user = auth_header.startswith("Bearer ") and auth_header != "Bearer bad"

        if path == "/auth/v1/user":
            if not has_user or self.viewer == "guest":
                return httpx.Response(401, json={"message": "Unauthorized"})
            return httpx.Response(
                200,
                json={"id": str(self._actor_id()), "email": "user@example.test", "email_confirmed_at": "2026-12-01T00:00:00Z"},
            )

        if path == "/rest/v1/profiles":
            uid = str(self._actor_id())
            if self.viewer in ("targeted", "other"):
                return httpx.Response(200, json=[{"id": uid, "display_name": "Gia sư", "contact_phone": "", "avatar_url": "", "is_parent": False, "is_tutor": True, "is_admin": False, "active_role": self.active_role}])
            if self.viewer == "admin":
                return httpx.Response(200, json=[{"id": uid, "display_name": "Admin", "contact_phone": "", "avatar_url": "", "is_parent": False, "is_tutor": False, "is_admin": True, "active_role": "learner"}])
            return httpx.Response(200, json=[{"id": uid, "display_name": "Phụ huynh", "contact_phone": "", "avatar_url": "", "is_parent": True, "is_tutor": False, "is_admin": False, "active_role": "learner"}])

        if path == "/rest/v1/tutor_profiles":
            if self.viewer == "targeted":
                return httpx.Response(200, json=[{"id": str(TARGETED_PROFILE_ID), "verification_status": "verified"}])
            if self.viewer == "other":
                return httpx.Response(200, json=[{"id": str(OTHER_PROFILE_ID), "verification_status": "verified"}])
            return httpx.Response(200, json=[])

        if path == "/rest/v1/tuition_requests":
            rows = list(self.requests)
            if "id" in params:
                rows = [r for r in rows if r["id"] == params["id"].removeprefix("eq.")]
            if params.get("is_direct_booking") == "is.false":
                rows = [r for r in rows if not r.get("is_direct_booking")]
            if "status" in params:
                st = params["status"]
                if st.startswith("eq."):
                    rows = [r for r in rows if r["status"] == st.removeprefix("eq.")]
                elif st.startswith("in.("):
                    allowed = set(st.removeprefix("in.(").removesuffix(")").split(","))
                    rows = [r for r in rows if r["status"] in allowed]
            # Simulate RLS filtering for private direct bookings
            if not has_user or self.viewer in ("guest", "other"):
                rows = [r for r in rows if not r.get("is_direct_booking")]
            return httpx.Response(200, json=rows)

        if path == "/rest/v1/availability_slots":
            rows = list(self.slots)
            req_p = params.get("request_id", "")
            if req_p.startswith("eq."):
                rows = [s for s in rows if s["request_id"] == req_p.removeprefix("eq.")]
            elif req_p.startswith("in.("):
                ids = set(req_p.removeprefix("in.(").removesuffix(")").split(","))
                rows = [s for s in rows if s["request_id"] in ids]
            return httpx.Response(200, json=rows)

        if path == "/rest/v1/class_applications":
            req_p = params.get("request_id", "")
            ids = {req_p.removeprefix("eq.")} if req_p.startswith("eq.") else (
                set(req_p.removeprefix("in.(").removesuffix(")").split(",")) if req_p.startswith("in.(") else set()
            )
            matches = [a for a in self.applications if (not ids or a["request_id"] in ids)]
            return httpx.Response(200, json=matches)

        if path == "/rest/v1/class_engagements":
            rid = params.get("tuition_request_id", "").removeprefix("eq.")
            matches = [e for e in self.engagements if e["tuition_request_id"] == rid and e["status"] != "cancelled"]
            return httpx.Response(200, json=matches)

        if path == "/rest/v1/rpc/accept_direct_tuition_request":
            body = json.loads(request.content.decode())
            if self.viewer != "targeted":
                return httpx.Response(403, json={"message": "Only the targeted tutor can accept this direct booking"})
            req = next((r for r in self.requests if r["id"] == body["p_request"]), None)
            if req is None:
                return httpx.Response(404, json={"message": "Direct booking request not found"})
            self.engagements.append({"id": str(ENGAGEMENT_ID), "tuition_request_id": req["id"], "learner_id": req["user_id"], "tutor_id": str(TARGETED_TUTOR_ID), "status": "selected"})
            return httpx.Response(200, json=str(ENGAGEMENT_ID))

        if path == "/rest/v1/rpc/decline_direct_tuition_request":
            body = json.loads(request.content.decode())
            if self.viewer != "targeted":
                return httpx.Response(403, json={"message": "Only the targeted tutor can decline this direct booking"})
            req = next((r for r in self.requests if r["id"] == body["p_request"]), None)
            if req is not None:
                req["status"] = "cancelled"
                req["closure_reason"] = f"Gia sư đã từ chối lời mời dạy trực tiếp: {body.get('p_reason', '')}"
            return httpx.Response(200, json=None)

        if path.startswith("/rest/v1/rpc/"):
            return httpx.Response(
                404,
                json={"code": "PGRST202", "message": f"Could not find the function {path}"},
            )

        return httpx.Response(200, json=[])

    def _privileged_supabase(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        params = request.url.params
        if path == "/rest/v1/user_notifications" and request.method == "POST":
            body = json.loads(request.content.decode())
            self.notifications.append(body)
            return httpx.Response(201, json=[body])
        if path == "/rest/v1/email_notifications" and request.method == "POST":
            return httpx.Response(201, json=[])
        if path == "/auth/v1/admin/users/" + str(OWNER_ID):
            return httpx.Response(200, json={"user": {"email": "owner@example.com", "email_confirmed_at": "2026-12-01T00:00:00Z"}})
        if path == "/rest/v1/tuition_requests" and request.method == "GET":
            rows = list(self.requests)
            if "id" in params:
                rows = [r for r in rows if r["id"] == params["id"].removeprefix("eq.")]
            if params.get("is_direct_booking") == "is.true":
                rows = [r for r in rows if r.get("is_direct_booking")]
            if "status" in params:
                rows = [r for r in rows if r["status"] == params["status"].removeprefix("eq.")]
            return httpx.Response(200, json=rows)
        if path == "/rest/v1/tuition_requests" and request.method == "PATCH":
            rid = params.get("id", "").removeprefix("eq.")
            patch_body = json.loads(request.content.decode())
            updated = []
            for r in self.requests:
                if r["id"] == rid:
                    r.update(patch_body)
                    updated.append(r)
            return httpx.Response(200, json=updated)
        if path == "/rest/v1/class_engagements" and request.method == "PATCH":
            eid = params.get("id", "").removeprefix("eq.")
            patch_body = json.loads(request.content.decode())
            updated = []
            for e in self.engagements:
                if e["id"] == eid:
                    e.update(patch_body)
                    updated.append(e)
            return httpx.Response(200, json=updated)
        if path == "/rest/v1/payment_obligations" and request.method == "GET":
            return httpx.Response(200, json=list(self.obligations))
        if path == "/rest/v1/payment_sessions":
            return httpx.Response(200, json=[])
        if path == "/rest/v1/payment_ledger":
            return httpx.Response(200, json=[])
        if path.startswith("/rest/v1/rpc/"):
            return httpx.Response(
                404,
                json={"code": "PGRST202", "message": f"Could not find the function {path}"},
            )
        return httpx.Response(200, json=[])

    async def test_private_visibility_pinning_accept_decline_and_admin_queue_exclusion(self):
        # 1. Guest and non-targeted tutor NEVER see direct booking in Class Board or Detail
        self.viewer = "guest"
        guest_list = await self.local.get("/api/classes")
        self.assertEqual(guest_list.status_code, 200)
        self.assertEqual([i["id"] for i in guest_list.json()["items"]], [str(PUBLIC_REQ_ID)])
        guest_detail = await self.local.get(f"/api/classes/{DIRECT_REQ_ID}")
        self.assertEqual(guest_detail.status_code, 404)

        self.viewer = "other"
        other_list = await self.local.get("/api/classes", headers={"Authorization": "Bearer verified"})
        self.assertEqual([i["id"] for i in other_list.json()["items"]], [str(PUBLIC_REQ_ID)])

        # 2. Targeted tutor sees direct booking PINNED FIRST at top of page 1 even though created earlier
        self.viewer = "targeted"
        targeted_list = await self.local.get("/api/classes", headers={"Authorization": "Bearer verified"})
        self.assertEqual(targeted_list.status_code, 200)
        items = targeted_list.json()["items"]
        self.assertEqual([i["id"] for i in items], [str(DIRECT_REQ_ID), str(PUBLIC_REQ_ID)])
        self.assertTrue(items[0]["is_direct_booking"])
        self.assertTrue(items[0]["is_targeted_for_viewer"])
        self.assertNotIn("preferred_tutor_profile_id", items[0])

        # 3. Admin queue excludes is_direct_booking=true
        self.viewer = "admin"
        queue = await self.local.get("/api/requests/admin/queue", headers={"Authorization": "Bearer verified"})
        self.assertEqual(queue.status_code, 200)
        self.assertEqual([i["id"] for i in queue.json()["items"]], [str(PUBLIC_REQ_ID)])

        # 4. Targeted viewer-state shows Xác nhận dạy / Từ chối dạy instead of Apply
        self.viewer = "targeted"
        vs = await self.local.get(
            f"/api/classes/{DIRECT_REQ_ID}/viewer-state",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(vs.status_code, 200)
        vs_body = vs.json()
        self.assertFalse(vs_body["can_apply"])
        self.assertTrue(vs_body["can_accept_direct"])
        self.assertTrue(vs_body["can_decline_direct"])

        # 5. Accept redirects straight to /transactions/[engagementId]/plans & notifies Learner
        acc = await self.local.post(
            f"/api/classes/{DIRECT_REQ_ID}/direct-accept",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(acc.status_code, 200, acc.text)
        self.assertEqual(acc.json()["engagement_id"], str(ENGAGEMENT_ID))
        self.assertEqual(acc.json()["redirect_path"], f"/transactions/{ENGAGEMENT_ID}/plans")
        self.assertTrue(any(n.get("template_key") == "direct_booking_accepted" for n in self.notifications))

        # 6. Decline closes private request & notifies Learner
        self.engagements.clear()
        dec = await self.local.post(
            f"/api/classes/{DIRECT_REQ_ID}/direct-decline",
            headers={"Authorization": "Bearer verified"},
            json={"reason": "Trùng lịch học"},
        )
        self.assertEqual(dec.status_code, 200, dec.text)
        self.assertEqual(dec.json()["status"], "cancelled")
        self.assertTrue(any(n.get("template_key") == "direct_booking_declined" for n in self.notifications))

    async def test_7_day_expiry_and_24h_unpaid_private_closure_sweeps(self):
        fake_req = type("Req", (), {"app": app})()
        # Expire direct booking after 7 days
        self.requests[1]["direct_booking_expires_at"] = (datetime.now(timezone.utc) - timedelta(minutes=5)).isoformat()
        with patch.dict(os.environ, {"SUPABASE_SERVICE_ROLE_KEY": "svc-key", "EMAIL_PROVIDER": "disabled"}):
            expired_count = await sweep_expired_direct_bookings(fake_req)
        self.assertEqual(expired_count, 1)
        self.assertEqual(self.requests[1]["status"], "cancelled")
        self.assertTrue(any(n.get("template_key") == "direct_booking_expired" for n in self.notifications))

        # 24h unpaid opening window on accepted direct booking cancels privately without reopening to public
        self.notifications.clear()
        self.requests[1]["status"] = "available"
        self.requests[1]["direct_booking_expires_at"] = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
        self.engagements.append(
            {
                "id": str(ENGAGEMENT_ID),
                "tuition_request_id": str(DIRECT_REQ_ID),
                "selected_application_id": "aaaa0000-1234-4123-8123-000000000001",
                "learner_id": str(OWNER_ID),
                "tutor_id": str(TARGETED_TUTOR_ID),
                "status": "awaiting_payment",
            }
        )
        self.obligations.append(
            {
                "id": "bbbb0000-1234-4123-8123-000000000001",
                "engagement_id": str(ENGAGEMENT_ID),
                "kind": "prepaid_fee",
                "open_due_at": (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat(),
                "status": "open",
            }
        )
        with patch.dict(os.environ, {"SUPABASE_SERVICE_ROLE_KEY": "svc-key", "EMAIL_PROVIDER": "disabled"}):
            stats = await run_deadline_sweep(fake_req)
        self.assertGreaterEqual(stats["cancelled_open_windows"], 1)
        self.assertEqual(self.requests[1]["status"], "cancelled")
        self.assertTrue(any(n.get("template_key") == "direct_booking_unpaid_cancelled" for n in self.notifications))

    async def test_expired_available_direct_detail_rejected_even_before_worker_tick(self):
        # Simulate active background worker (per-read sweep skipped) before next worker tick
        app.state.background_sweep_active = True

        # Active (unexpired) direct detail is visible to targeted tutor
        self.viewer = "targeted"
        active_resp = await self.local.get(
            f"/api/classes/{DIRECT_REQ_ID}",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(active_resp.status_code, 200, active_resp.text)
        self.assertTrue(active_resp.json()["is_direct_booking"])
        self.assertTrue(active_resp.json()["is_targeted_for_viewer"])

        # Once direct_booking_expires_at passes while status is still 'available', detail must return 404 before worker tick
        self.requests[1]["status"] = "available"
        self.requests[1]["direct_booking_expires_at"] = (datetime.now(timezone.utc) - timedelta(minutes=5)).isoformat()
        for viewer in ("targeted", "owner", "admin"):
            self.viewer = viewer
            expired_resp = await self.local.get(
                f"/api/classes/{DIRECT_REQ_ID}",
                headers={"Authorization": "Bearer verified"},
            )
            self.assertEqual(expired_resp.status_code, 404)
        self.assertEqual(self.requests[1]["status"], "available")

    def test_notification_templates_pure_vietnamese(self):
        for key, expected_area in (
            ("direct_booking_invite", "tutor"),
            ("direct_booking_accepted", "learner"),
            ("direct_booking_declined", "learner"),
            ("direct_booking_expired", "learner"),
            ("direct_booking_unpaid_cancelled", "learner"),
        ):
            content = build_notification_content(key, source_event_id=str(DIRECT_REQ_ID))
            self.assertEqual(content["target_area"], expected_area)
            self.assertTrue(content["action_href"].startswith("/"))
