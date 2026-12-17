"""CV API integration checks using fake database and model responses."""
import json
import os
import unittest
from types import SimpleNamespace as NS
from unittest.mock import patch, AsyncMock
from uuid import UUID
import httpx
from fastapi import Response, HTTPException
from dependencies.auth import AuthContext
from routers.tutor_cv import generate_tutor_cv_image_data, read_cv_quota
from services.tutor_cv import build_tutor_cv_card


class TutorCvRouteTest(unittest.IsolatedAsyncioTestCase):
    async def test_privileged_finalization_and_missing_configuration(self):
        uid = UUID("00000000-0000-4000-8000-000000000005")
        gid = "11111111-1111-4111-8111-111111111111"
        profile = {"id": gid, "verification_status": "verified", "approved_bio": "Kiên nhẫn.", "approved_subjects": ["Toán"]}
        card = build_tutor_cv_card(display_name="Tutor", avatar_url="", record=profile, source_context="profile_edit")
        user_calls, privileged_calls = [], []

        def user_db(req):
            user_calls.append(req)
            if req.method == "GET":
                return httpx.Response(200, json=[profile])
            if req.method == "POST":
                return httpx.Response(200, json={"generation_id": gid, "layout_id": "blue-columns", "used": 1, "remaining": 2})
            raise AssertionError("Finalization must use privileged client")

        def privileged_db(req):
            privileged_calls.append(req)
            self.assertEqual(req.method, "PATCH")
            self.assertEqual(req.url.params["status"], "eq.pending")
            return httpx.Response(200, json=[{"id": gid}])

        auth = AuthContext(user=NS(id=uid, is_tutor=True, active_role="tutor", display_name="Tutor", avatar_url=""), access_token="test")
        async with httpx.AsyncClient(base_url="https://db.test", transport=httpx.MockTransport(user_db)) as user_client, httpx.AsyncClient(base_url="https://db.test", transport=httpx.MockTransport(privileged_db)) as write_client:
            request = NS(app=NS(state=NS(supabase=user_client, supabase_privileged=write_client)))
            with patch("routers.tutor_cv.gemini_config", return_value=("test-key", "test-model")), patch("routers.tutor_cv.generate_cv_with_gemini", AsyncMock(return_value=(card, "test-model"))):
                await generate_tutor_cv_image_data(request, auth, Response())
            self.assertEqual(len(privileged_calls), 1)
            self.assertEqual(json.loads(privileged_calls[0].content).get("model_name"), "test-model")
            self.assertEqual([call.method for call in user_calls], ["GET", "POST"])

            request.app.state.supabase_privileged = None
            with patch.dict(os.environ, {"SUPABASE_URL": "", "SUPABASE_SERVICE_ROLE_KEY": ""}), patch("routers.tutor_cv.generate_cv_with_gemini", AsyncMock()) as provider:
                with self.assertRaises(HTTPException) as caught:
                    await generate_tutor_cv_image_data(request, auth, Response())
                self.assertEqual(caught.exception.status_code, 503)
                self.assertIn("Dịch vụ lưu kết quả CV", caught.exception.detail)
                provider.assert_not_awaited()
                self.assertEqual([call.method for call in user_calls], ["GET", "POST", "GET"])

    async def test_owned_verified_profile_and_audit_permissions(self):
        uid = UUID("00000000-0000-4000-8000-000000000005")
        gid = "11111111-1111-4111-8111-111111111111"
        row = {"id": gid, "verification_status": "verified", "approved_bio": "Kiên nhẫn.", "approved_subjects": ["Toán"]}
        card = build_tutor_cv_card(display_name="Tutor", avatar_url="", record=row, source_context="profile_edit")
        for case, expected in [
            ("success", None),
            ("database_down", 503),
            ("no_profile", 403),
            ("pending", 403),
            ("suspended", 403),
            ("quota_unavailable", 503),
            ("quota_full", 429),
            ("quota_in_progress", 409),
            ("update_denied", 503),
            ("provider_crash", 503),
            ("learner", 403),
        ]:
            calls = []

            def db(req):
                calls.append(req)
                if req.method == "GET":
                    self.assertEqual(req.url.params["account_id"], f"eq.{uid}")
                    if case == "database_down":
                        return httpx.Response(500)
                    if case == "no_profile":
                        return httpx.Response(200, json=[])
                    return httpx.Response(
                        200,
                        json=[
                            {
                                **row,
                                "verification_status": (
                                    "pending"
                                    if case == "pending"
                                    else "suspended"
                                    if case == "suspended"
                                    else "verified"
                                ),
                            }
                        ],
                    )
                if req.method == "POST":
                    self.assertEqual(req.url.path, "/rest/v1/rpc/reserve_tutor_cv_generation")
                    body = json.loads(req.content)
                    self.assertEqual(body["p_profile_id"], gid)
                    self.assertNotIn("hourly_rate", str(body))
                    status = (
                        503 if case == "quota_unavailable"
                        else 429 if case == "quota_full"
                        else 409 if case == "quota_in_progress"
                        else 200
                    )
                    return httpx.Response(status, json={"generation_id": gid, "layout_id": "blue-columns", "used": 1, "remaining": 2})
                if req.method == "PATCH":
                    self.assertEqual(req.url.params["id"], f"eq.{gid}")
                    self.assertEqual(req.url.params["account_id"], f"eq.{uid}")
                    return httpx.Response(403 if case == "update_denied" else 200, json=[{"id": gid}])
                raise AssertionError(req)

            async with httpx.AsyncClient(base_url="https://db.test", transport=httpx.MockTransport(db)) as client:
                request = NS(app=NS(state=NS(supabase=client, supabase_privileged=client)))
                auth = AuthContext(
                    user=NS(id=uid, is_tutor=True, active_role="learner" if case == "learner" else "tutor", display_name="Tutor", avatar_url=""),
                    access_token="test",
                )
                provider = AsyncMock(side_effect=RuntimeError("provider failure")) if case == "provider_crash" else AsyncMock(return_value=(card, "test-model"))
                with self.subTest(case=case), patch("routers.tutor_cv.gemini_config", return_value=("test-key", "test-model")), patch(
                    "routers.tutor_cv.generate_cv_with_gemini", provider
                ):
                    if expected:
                        with self.assertRaises(HTTPException) as caught:
                            await generate_tutor_cv_image_data(request, auth, Response())
                        self.assertEqual(caught.exception.status_code, expected)
                    else:
                        result = await generate_tutor_cv_image_data(request, auth, Response())
                        self.assertEqual(str(result.generation_id), gid)
                        self.assertNotIn("hourly_rate", result.model_dump_json())
                    if case in {"learner", "database_down", "no_profile", "pending", "suspended", "quota_full", "quota_unavailable", "quota_in_progress"}:
                        provider.assert_not_awaited()
                    if case == "update_denied":
                        self.assertEqual(len([call for call in calls if call.method == "PATCH"]), 2)
                        self.assertTrue(all(call.url.params["status"] == "eq.pending" for call in calls if call.method == "PATCH"))
                    if case == "provider_crash":
                        patches = [json.loads(call.content) for call in calls if call.method == "PATCH"]
                        self.assertEqual(patches, [{"status": "failed", "error_code": "500"}])

    async def test_failed_ai_call_marks_failed_and_quota_counts_only_succeeded_rows(self):
        uid = UUID("00000000-0000-4000-8000-000000000005")
        gid_failed = "11111111-1111-4111-8111-111111111111"
        gid_ok = "22222222-2222-4222-8222-222222222222"
        row = {"id": gid_ok, "verification_status": "verified", "approved_bio": "Kiên nhẫn.", "approved_subjects": ["Toán"]}
        card = build_tutor_cv_card(display_name="Tutor", avatar_url="", record=row, source_context="profile_edit")
        patch_payloads = []
        stored_rows = []

        def db(req):
            if req.method == "GET" and req.url.path == "/rest/v1/tutor_profiles":
                return httpx.Response(200, json=[row])
            if req.method == "POST" and req.url.path == "/rest/v1/rpc/reserve_tutor_cv_generation":
                return httpx.Response(200, json={"generation_id": gid_failed, "layout_id": "charcoal-sidebar", "used": 1, "remaining": 2})
            if req.method == "PATCH" and req.url.path == "/rest/v1/tutor_ai_cv_generations":
                payload = json.loads(req.content)
                patch_payloads.append(payload)
                stored_rows.append(
                    {
                        "id": gid_failed,
                        "status": payload["status"],
                        "input_context": {"quota_policy": "three-templates-v1", "layout_id": "charcoal-sidebar"},
                        "generated_output": None,
                        "created_at": "2026-12-04T09:00:00Z",
                    }
                )
                return httpx.Response(200, json=[{"id": gid_failed}])
            if req.method == "GET" and req.url.path == "/rest/v1/tutor_ai_cv_generations":
                self.assertEqual(req.url.params["status"], "in.(succeeded,applied)")
                return httpx.Response(
                    200,
                    json=[
                        {
                            "id": gid_ok,
                            "status": "succeeded",
                            "input_context": {"quota_policy": "three-templates-v1", "layout_id": "blue-columns"},
                            "generated_output": card.model_dump(),
                            "created_at": "2026-12-04T09:05:00Z",
                        },
                    ],
                )
            raise AssertionError(req)

        async with httpx.AsyncClient(base_url="https://db.test", transport=httpx.MockTransport(db)) as client:
            request = NS(app=NS(state=NS(supabase=client, supabase_privileged=client)))
            auth = AuthContext(
                user=NS(id=uid, is_tutor=True, active_role="tutor", display_name="Tutor", avatar_url=""),
                access_token="test",
            )
            failing_provider = AsyncMock(side_effect=HTTPException(504, "AI tạo CV phản hồi quá lâu."))
            with patch("routers.tutor_cv.gemini_config", return_value=("test-key", "test-model")), patch(
                "routers.tutor_cv.generate_cv_with_gemini", failing_provider
            ):
                with self.assertRaises(HTTPException) as caught:
                    await generate_tutor_cv_image_data(request, auth, Response())
                self.assertEqual(caught.exception.status_code, 504)

            self.assertEqual(patch_payloads[0], {"status": "failed", "error_code": "504"})

            quota = await read_cv_quota(request, auth, Response())
            self.assertEqual(quota["used"], 1)
            self.assertEqual(quota["remaining"], 2)
            self.assertEqual(quota["limit"], 3)
            self.assertEqual(quota["latest_layout"], "blue-columns")
            self.assertEqual(len(quota["generations"]), 1)
            self.assertEqual(quota["generations"][0]["generation_id"], gid_ok)

    async def test_quota_rejects_unverified_tutor_and_handles_database_disconnect(self):
        uid = UUID("00000000-0000-4000-8000-000000000005")
        auth = AuthContext(
            user=NS(id=uid, is_tutor=True, active_role="tutor", display_name="Tutor", avatar_url=""),
            access_token="test",
        )
        for case, expected in [("suspended", 403), ("profile_network", 503), ("quota_network", 503)]:
            def db(req):
                if req.url.path == "/rest/v1/tutor_profiles":
                    if case == "profile_network":
                        raise httpx.ConnectError("offline")
                    return httpx.Response(200, json=[{"id": str(uid), "verification_status": "suspended" if case == "suspended" else "verified"}])
                if req.url.path == "/rest/v1/tutor_ai_cv_generations":
                    self.assertEqual(req.url.params["status"], "in.(succeeded,applied)")
                    raise httpx.ConnectError("offline")
                raise AssertionError(req)
            async with httpx.AsyncClient(base_url="https://db.test", transport=httpx.MockTransport(db)) as client:
                request = NS(app=NS(state=NS(supabase=client)))
                with self.subTest(case=case), self.assertRaises(HTTPException) as caught:
                    await read_cv_quota(request, auth, Response())
                self.assertEqual(caught.exception.status_code, expected)
