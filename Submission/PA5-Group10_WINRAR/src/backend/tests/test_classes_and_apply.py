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
TUTOR_ID = UUID("22222222-1234-4123-8123-222222222222")
TUTOR_PROFILE_ID = UUID("33333333-1234-4123-8123-333333333333")
SESSION_CLASS_ID = UUID("44444444-1234-4123-8123-444444444444")
LEGACY_HOUR_CLASS_ID = UUID("55555555-1234-4123-8123-555555555555")
REVIEW_HIDDEN_CLASS_ID = UUID("66666666-1234-4123-8123-666666666666")


class PublicClassesAndApplyTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.user_id = TUTOR_ID
        self.active_role = "tutor"
        self.is_tutor = True
        self.tutor_verified = True
        self.has_tutor_profile = True
        self.queried_tables: list[str] = []
        self.applications: list[dict] = []
        self.insert_payloads: list[dict] = []

        self.requests: list[dict] = [
            {
                "id": str(SESSION_CLASS_ID),
                "user_id": str(OWNER_ID),
                "publication_key": "aaaaaaaa-1234-4123-8123-aaaaaaaaaaaa",
                "title": "Tìm gia sư Toán 12 luyện thi tại TP. Thủ Đức",
                "subject": "Toán",
                "additional_subjects": ["Vật lý"],
                "grade": "grade_12",
                "learning_mode": "in_person",
                "public_street": "Đường Võ Văn Ngân",
                "district": "TP. Thủ Đức",
                "public_area": "TP. Thủ Đức",
                "full_address": "Số 42/7 hẻm riêng tuyệt mật",
                "schedule_type": "fixed",
                "sessions_per_week": 2,
                "session_minutes": 90,
                "budget": 250000,
                "price_unit": "session",
                "status": "available",
                "needs_spec_review": False,
                "created_at": "2026-11-30T08:00:00Z",
                "student_information": "Học sinh lớp 12 cần củng cố hình học không gian.",
                "tutor_requirements": "Gia sư có kinh nghiệm ôn thi THPT.",
                "student_notes": "Học 2 buổi tối trong tuần.",
            },
            {
                "id": str(LEGACY_HOUR_CLASS_ID),
                "user_id": str(OWNER_ID),
                "publication_key": "bbbbbbbb-1234-4123-8123-bbbbbbbbbbbb",
                "title": "Lớp Tiếng Anh giao tiếp theo giờ (dữ liệu cũ)",
                "subject": "Tiếng Anh",
                "additional_subjects": [],
                "grade": "other",
                "learning_mode": "online",
                "public_street": "",
                "district": "",
                "public_area": "Online",
                "full_address": "",
                "schedule_type": "flexible",
                "sessions_per_week": 2,
                "session_minutes": 60,
                "budget": 200000,
                "price_unit": "hour",
                "status": "available",
                "needs_spec_review": False,
                "created_at": "2026-11-25T08:00:00Z",
                "student_information": "Người đi làm luyện phản xạ.",
                "tutor_requirements": "Phát âm chuẩn.",
                "student_notes": "Học linh hoạt buổi tối.",
            },
            {
                "id": str(REVIEW_HIDDEN_CLASS_ID),
                "user_id": str(OWNER_ID),
                "publication_key": "cccccccc-1234-4123-8123-cccccccccccc",
                "title": "Lớp đang chờ rà soát không được công khai",
                "subject": "Ngữ văn",
                "additional_subjects": [],
                "grade": "grade_9",
                "learning_mode": "online",
                "public_street": "",
                "district": "",
                "public_area": "Online",
                "full_address": "",
                "schedule_type": "fixed",
                "sessions_per_week": 1,
                "session_minutes": 90,
                "budget": 180000,
                "price_unit": "session",
                "status": "available",
                "needs_spec_review": True,
                "created_at": "2026-11-24T08:00:00Z",
                "student_information": "",
                "tutor_requirements": "",
                "student_notes": "",
            },
        ]
        self.slots: list[dict] = [
            {
                "request_id": str(SESSION_CLASS_ID),
                "day_of_week": "tuesday",
                "start_time": "18:30:00",
                "end_time": "20:00:00",
            },
            {
                "request_id": str(SESSION_CLASS_ID),
                "day_of_week": "thursday",
                "start_time": "19:00:00",
                "end_time": "20:30:00",
            },
            {
                "request_id": str(LEGACY_HOUR_CLASS_ID),
                "day_of_week": "monday",
                "start_time": "19:00:00",
                "end_time": "21:00:00",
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

    def _filter_columns(self, row: dict, select: str) -> dict:
        cols = [c.strip() for c in select.split(",") if c.strip()]
        return {k: row[k] for k in cols if k in row}

    def _supabase(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        self.queried_tables.append(path)

        if path == "/rest/v1/tuition_request_private_details":
            return httpx.Response(500, json={"message": "Public route must never read private details"})

        if path == "/auth/v1/user":
            if request.headers.get("Authorization") != "Bearer verified":
                return httpx.Response(401, json={"message": "Unauthorized"})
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
                        "display_name": "Gia su Minh",
                        "contact_phone": "0909998888",
                        "avatar_url": "",
                        "is_parent": True,
                        "is_tutor": self.is_tutor,
                        "is_admin": False,
                        "active_role": self.active_role,
                    }
                ],
            )

        if path == "/rest/v1/tutor_profiles":
            if not self.has_tutor_profile:
                return httpx.Response(200, json=[])
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(TUTOR_PROFILE_ID),
                        "verification_status": "verified" if self.tutor_verified else "suspended",
                    }
                ],
            )

        if path == "/rest/v1/tuition_requests":
            params = request.url.params
            select = params.get("select", "id")
            rows = list(self.requests)
            if "id" in params:
                target_id = params["id"].removeprefix("eq.")
                rows = [r for r in rows if r["id"] == target_id]
            if params.get("needs_spec_review") == "is.false":
                rows = [r for r in rows if not r["needs_spec_review"]]
            if params.get("recruitment_paused_at") == "is.null":
                rows = [r for r in rows if r.get("recruitment_paused_at") is None]
            if "status" in params:
                st = params["status"]
                if st.startswith("eq."):
                    rows = [r for r in rows if r["status"] == st.removeprefix("eq.")]
                elif st.startswith("in.("):
                    allowed = set(st.removeprefix("in.(").removesuffix(")").split(","))
                    rows = [r for r in rows if r["status"] in allowed]
            if "grade" in params:
                rows = [r for r in rows if r["grade"] == params["grade"].removeprefix("eq.")]
            if "schedule_type" in params:
                rows = [r for r in rows if r["schedule_type"] == params["schedule_type"].removeprefix("eq.")]
            if "price_unit" in params:
                rows = [r for r in rows if r["price_unit"] == params["price_unit"].removeprefix("eq.")]
            return httpx.Response(200, json=[self._filter_columns(r, select) for r in rows])

        if path == "/rest/v1/availability_slots":
            params = request.url.params
            rows = list(self.slots)
            if "request_id" in params:
                val = params["request_id"]
                if val.startswith("eq."):
                    rid = val.removeprefix("eq.")
                    rows = [s for s in rows if s["request_id"] == rid]
                elif val.startswith("in.("):
                    rids = set(val.removeprefix("in.(").removesuffix(")").split(","))
                    rows = [s for s in rows if s["request_id"] in rids]
            return httpx.Response(200, json=rows)

        if path == "/rest/v1/class_applications":
            params = request.url.params
            if request.method == "GET":
                app_id = params.get("id", "").removeprefix("eq.")
                rid = params.get("request_id", "").removeprefix("eq.")
                tid = params.get("tutor_id", "").removeprefix("eq.")
                matches = [
                    a
                    for a in self.applications
                    if (not app_id or a["id"] == app_id)
                    and (not rid or a["request_id"] == rid)
                    and (not tid or a["tutor_id"] == tid)
                ]
                return httpx.Response(200, json=matches)
            if request.method == "POST":
                body = json.loads(request.content.decode())
                self.insert_payloads.append(body)
                granted_insert_columns = {
                    "request_id",
                    "tutor_id",
                    "proposed_rate",
                    "proposed_rate_unit",
                    "note",
                }
                if set(body.keys()) - granted_insert_columns:
                    return httpx.Response(
                        403,
                        json={"code": "42501", "message": "permission denied for table class_applications"},
                    )
                for existing in self.applications:
                    if existing["request_id"] == body["request_id"] and existing["tutor_id"] == body["tutor_id"]:
                        return httpx.Response(
                            409,
                            json={"message": 'duplicate key value violates unique constraint "class_applications_unique_pair"'},
                        )
                row = {
                    "id": "77777777-1234-4123-8123-777777777777",
                    "request_id": body["request_id"],
                    "tutor_id": body["tutor_id"],
                    "note": body["note"],
                    "proposed_rate": body["proposed_rate"],
                    "proposed_rate_unit": body["proposed_rate_unit"],
                    "status": "pending",
                    "applied_at": "2026-11-30T09:00:00Z",
                    "updated_at": "2026-11-30T09:00:00Z",
                    "selected_at": None,
                }
                self.applications.append(row)
                return httpx.Response(201, json=[row])

        if path == "/rest/v1/rpc/reapply_tuition_application":
            body = json.loads(request.content.decode())
            req_id = body["p_request"]
            target = next(
                (a for a in self.applications if a["request_id"] == req_id and a["tutor_id"] == str(self.user_id)),
                None,
            )
            if not target or target["status"] != "withdrawn":
                return httpx.Response(400, json={"message": "Only withdrawn applications can be reapplied"})
            target["status"] = "pending"
            target["note"] = body.get("p_note", "")
            target["proposed_rate"] = body.get("p_proposed_rate")
            target["proposed_rate_unit"] = body.get("p_proposed_rate_unit") or "session"
            target["updated_at"] = "2026-12-12T10:00:00Z"
            self.insert_payloads.append({"_rpc": "reapply_tuition_application", **body})
            return httpx.Response(200, json=target["id"])

        if path == "/rest/v1/rpc/list_public_classes":
            return httpx.Response(
                404,
                json={"code": "PGRST202", "message": "Could not find the function public.list_public_classes"},
            )

        return httpx.Response(404, json={"message": f"Unhandled path {path}"})

    async def test_public_board_omits_pii_and_preserves_hour_and_session_separation(self):
        resp = await self.local.get("/api/classes")
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["total"], 2)
        self.assertNotIn("/rest/v1/tuition_request_private_details", self.queried_tables)

        for item in body["items"]:
            for forbidden in ("user_id", "publication_key", "full_address", "phone", "email", "needs_spec_review"):
                self.assertNotIn(forbidden, item)

        session_item = next(i for i in body["items"] if i["id"] == str(SESSION_CLASS_ID))
        self.assertEqual(session_item["price_unit"], "session")
        self.assertEqual(session_item["session_minutes"], 90)
        self.assertEqual(session_item["four_week_estimate_vnd"], 2000000.0)
        self.assertEqual(session_item["student_information"], self.requests[0]["student_information"])
        self.assertEqual(session_item["tutor_requirements"], self.requests[0]["tutor_requirements"])
        self.assertEqual(session_item["student_notes"], self.requests[0]["student_notes"])
        self.assertEqual(len(session_item["schedule_slots"]), 2)
        self.assertEqual(session_item["schedule_slots"][0]["start_time"], "18:30")

        hour_item = next(i for i in body["items"] if i["id"] == str(LEGACY_HOUR_CLASS_ID))
        self.assertEqual(hour_item["price_unit"], "hour")
        self.assertEqual(hour_item["four_week_estimate_vnd"], 1600000.0)
        self.assertEqual(len(hour_item["schedule_slots"]), 1)
        self.assertEqual(hour_item["schedule_slots"][0]["start_time"], "19:00")

        # Filtering by area 'Thủ Đức' matches normalized 'TP. Thủ Đức', and budget filter never mixes 'hour' rows
        area_resp = await self.local.get("/api/classes", params={"area": "Thủ Đức", "min_budget_vnd": 180000, "max_budget_vnd": 300000})
        self.assertEqual(area_resp.status_code, 200)
        area_items = area_resp.json()["items"]
        self.assertEqual(len(area_items), 1)
        self.assertEqual(area_items[0]["id"], str(SESSION_CLASS_ID))

    async def test_public_detail_returns_public_context_without_pii(self):
        resp = await self.local.get(f"/api/classes/{SESSION_CLASS_ID}")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["additional_subjects"], ["Vật lý"])
        self.assertEqual(data["student_information"], "Học sinh lớp 12 cần củng cố hình học không gian.")
        self.assertEqual(len(data["schedule_slots"]), 2)
        for forbidden in ("user_id", "publication_key", "full_address", "phone", "email"):
            self.assertNotIn(forbidden, data)

        self.queried_tables.clear()
        auth_resp = await self.local.get(
            f"/api/classes/{SESSION_CLASS_ID}",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(auth_resp.status_code, 200)
        self.assertNotIn("/rest/v1/tutor_profiles", self.queried_tables)

        hidden_resp = await self.local.get(f"/api/classes/{REVIEW_HIDDEN_CLASS_ID}")
        self.assertEqual(hidden_resp.status_code, 404)

    async def test_apply_to_session_and_legacy_hour_enforces_exact_unit_match(self):
        # Mismatched 'hour' proposed unit on a 'session' class -> 422
        bad = await self.local.post(
            f"/api/classes/{SESSION_CLASS_ID}/apply",
            headers={"Authorization": "Bearer verified"},
            json={"note": "Em nhận dạy", "proposed_rate": 240000, "proposed_rate_unit": "hour"},
        )
        self.assertEqual(bad.status_code, 422)

        # Valid 'session' application (even without proposed_rate -> stores 'session', not SQL 'hour' default)
        ok = await self.local.post(
            f"/api/classes/{SESSION_CLASS_ID}/apply",
            headers={"Authorization": "Bearer verified"},
            json={"note": "Kinh nghiệm luyện thi Toán 12"},
        )
        self.assertEqual(ok.status_code, 201)
        app_data = ok.json()
        self.assertEqual(app_data["proposed_rate_unit"], "session")
        self.assertEqual(app_data["tutor_profile_id"], str(TUTOR_PROFILE_ID))
        self.assertEqual(app_data["status"], "pending")

        # Duplicate application -> 409
        dup = await self.local.post(
            f"/api/classes/{SESSION_CLASS_ID}/apply",
            headers={"Authorization": "Bearer verified"},
            json={"note": "Gửi lại"},
        )
        self.assertEqual(dup.status_code, 409)

        # Legacy 'hour' class rejects 'session' rate -> 422, accepts 'hour' rate -> 201
        bad_legacy = await self.local.post(
            f"/api/classes/{LEGACY_HOUR_CLASS_ID}/apply",
            headers={"Authorization": "Bearer verified"},
            json={"note": "Đề xuất sai đơn vị", "proposed_rate": 220000, "proposed_rate_unit": "session"},
        )
        self.assertEqual(bad_legacy.status_code, 422)

        ok_legacy = await self.local.post(
            f"/api/classes/{LEGACY_HOUR_CLASS_ID}/apply",
            headers={"Authorization": "Bearer verified"},
            json={"note": "Nhận dạy theo giờ cũ", "proposed_rate": 210000, "proposed_rate_unit": "hour"},
        )
        self.assertEqual(ok_legacy.status_code, 201)
        self.assertEqual(ok_legacy.json()["proposed_rate_unit"], "hour")

    async def test_apply_rejects_learner_unverified_tutor_and_self_owner(self):
        # Learner mode -> 403
        self.active_role = "learner"
        learner_resp = await self.local.post(
            f"/api/classes/{SESSION_CLASS_ID}/apply",
            headers={"Authorization": "Bearer verified"},
            json={"note": "Test"},
        )
        self.assertEqual(learner_resp.status_code, 403)

        # Unverified/suspended tutor -> 403
        self.active_role = "tutor"
        self.tutor_verified = False
        unverified_resp = await self.local.post(
            f"/api/classes/{SESSION_CLASS_ID}/apply",
            headers={"Authorization": "Bearer verified"},
            json={"note": "Test"},
        )
        self.assertEqual(unverified_resp.status_code, 403)

        # Self-application -> 422
        self.tutor_verified = True
        self.user_id = OWNER_ID
        self_resp = await self.local.post(
            f"/api/classes/{SESSION_CLASS_ID}/apply",
            headers={"Authorization": "Bearer verified"},
            json={"note": "Tự ứng tuyển"},
        )
        self.assertEqual(self_resp.status_code, 422)

        viewer = await self.local.get(
            f"/api/classes/{SESSION_CLASS_ID}/viewer-state",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(viewer.status_code, 200)
        self.assertEqual(viewer.json()["reason"], "self_owned")
        self.assertFalse(viewer.json()["can_apply"])

        # Paused recruitment hides from board and returns 409 on /apply + recruitment_paused on /viewer-state
        self.user_id = TUTOR_ID
        self.requests[0]["recruitment_paused_at"] = "2026-12-01T00:00:00Z"
        paused_board = await self.local.get("/api/classes")
        self.assertEqual(paused_board.status_code, 200)
        self.assertNotIn(str(SESSION_CLASS_ID), [i["id"] for i in paused_board.json()["items"]])

        paused_state = await self.local.get(
            f"/api/classes/{SESSION_CLASS_ID}/viewer-state",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(paused_state.status_code, 200)
        self.assertEqual(paused_state.json()["reason"], "recruitment_paused")
        self.assertFalse(paused_state.json()["can_apply"])

        paused_apply = await self.local.post(
            f"/api/classes/{SESSION_CLASS_ID}/apply",
            headers={"Authorization": "Bearer verified"},
            json={"note": "Thử ứng tuyển khi tạm dừng"},
        )
        self.assertEqual(paused_apply.status_code, 409)

    async def test_apply_insert_payload_uses_only_granted_columns_and_db_default_status(self):
        resp = await self.local.post(
            f"/api/classes/{SESSION_CLASS_ID}/apply",
            headers={"Authorization": "Bearer verified"},
            json={"note": "Kinh nghiệm luyện thi Toán 12", "proposed_rate": 250000, "proposed_rate_unit": "session"},
        )
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.json()["status"], "pending")
        self.assertEqual(len(self.insert_payloads), 1)
        sent = self.insert_payloads[0]
        self.assertNotIn("status", sent)
        self.assertEqual(
            set(sent.keys()),
            {"request_id", "tutor_id", "note", "proposed_rate", "proposed_rate_unit"},
        )

    async def test_viewer_state_exposes_is_preferred_tutor_strictly_to_nominated_verified_tutor(self):
        self.requests[0]["preferred_tutor_profile_id"] = str(TUTOR_PROFILE_ID)

        # Public endpoints must never leak preferred_tutor_profile_id or preferred_tutor
        board_resp = await self.local.get("/api/classes")
        self.assertEqual(board_resp.status_code, 200)
        for item in board_resp.json()["items"]:
            self.assertNotIn("preferred_tutor_profile_id", item)
            self.assertNotIn("preferred_tutor", item)

        detail_resp = await self.local.get(f"/api/classes/{SESSION_CLASS_ID}")
        self.assertEqual(detail_resp.status_code, 200)
        self.assertNotIn("preferred_tutor_profile_id", detail_resp.json())
        self.assertNotIn("preferred_tutor", detail_resp.json())

        # Nominated verified tutor sees is_preferred_tutor=True in Tutor Mode AND Learner Mode
        vs_tutor = await self.local.get(
            f"/api/classes/{SESSION_CLASS_ID}/viewer-state",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(vs_tutor.status_code, 200)
        self.assertTrue(vs_tutor.json()["is_preferred_tutor"])
        self.assertTrue(vs_tutor.json()["can_apply"])

        self.active_role = "learner"
        vs_learner_mode = await self.local.get(
            f"/api/classes/{SESSION_CLASS_ID}/viewer-state",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(vs_learner_mode.status_code, 200)
        self.assertTrue(vs_learner_mode.json()["is_preferred_tutor"])
        self.assertEqual(vs_learner_mode.json()["reason"], "not_tutor_role")

        # Another tutor profile or suspended/unverified tutor sees is_preferred_tutor=False
        self.active_role = "tutor"
        self.requests[0]["preferred_tutor_profile_id"] = "99999999-1234-4123-8123-999999999999"
        vs_other = await self.local.get(
            f"/api/classes/{SESSION_CLASS_ID}/viewer-state",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(vs_other.status_code, 200)
        self.assertFalse(vs_other.json()["is_preferred_tutor"])

        # Owner sees is_preferred_tutor=False
        self.requests[0]["preferred_tutor_profile_id"] = str(TUTOR_PROFILE_ID)
        self.user_id = OWNER_ID
        vs_owner = await self.local.get(
            f"/api/classes/{SESSION_CLASS_ID}/viewer-state",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(vs_owner.status_code, 200)
        self.assertFalse(vs_owner.json()["is_preferred_tutor"])

    async def test_withdrawn_application_can_reapply_via_rpc_when_open_and_blocked_when_paused(self):
        self.applications.append(
            {
                "id": "77777777-1234-4123-8123-777777777777",
                "request_id": str(SESSION_CLASS_ID),
                "tutor_id": str(TUTOR_ID),
                "note": "Ghi chú ban đầu",
                "proposed_rate": 250000,
                "proposed_rate_unit": "session",
                "status": "withdrawn",
                "applied_at": "2026-11-30T09:00:00Z",
                "updated_at": "2026-12-01T09:00:00Z",
                "selected_at": None,
            }
        )

        # Open class with withdrawn app -> viewer-state offers can_reapply
        vs_reapply = await self.local.get(
            f"/api/classes/{SESSION_CLASS_ID}/viewer-state",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(vs_reapply.status_code, 200, vs_reapply.text)
        body_vs = vs_reapply.json()
        self.assertTrue(body_vs["can_apply"])
        self.assertTrue(body_vs["can_reapply"])
        self.assertEqual(body_vs["reason"], "can_reapply")
        self.assertEqual(body_vs["existing_application"]["status"], "withdrawn")

        # Paused class with withdrawn app -> blocked
        self.requests[0]["recruitment_paused_at"] = "2026-12-10T00:00:00Z"
        vs_paused = await self.local.get(
            f"/api/classes/{SESSION_CLASS_ID}/viewer-state",
            headers={"Authorization": "Bearer verified"},
        )
        self.assertEqual(vs_paused.status_code, 200)
        self.assertFalse(vs_paused.json()["can_apply"])
        self.assertFalse(vs_paused.json()["can_reapply"])
        self.assertEqual(vs_paused.json()["reason"], "recruitment_paused")

        # Unpause -> apply invokes reapply RPC and keeps single application row with original ID
        self.requests[0]["recruitment_paused_at"] = None
        reapply_resp = await self.local.post(
            f"/api/classes/{SESSION_CLASS_ID}/apply",
            headers={"Authorization": "Bearer verified"},
            json={"note": "Sắp xếp lại được lịch dạy", "proposed_rate": 240000, "proposed_rate_unit": "session"},
        )
        self.assertEqual(reapply_resp.status_code, 201, reapply_resp.text)
        reapplied = reapply_resp.json()
        self.assertEqual(reapplied["id"], "77777777-1234-4123-8123-777777777777")
        self.assertEqual(reapplied["status"], "pending")
        self.assertEqual(reapplied["note"], "Sắp xếp lại được lịch dạy")
        self.assertEqual(len(self.applications), 1)
        self.assertEqual(self.insert_payloads[-1]["_rpc"], "reapply_tuition_application")
