"""CV API integration checks using fake database and model responses."""
import unittest
from types import SimpleNamespace as NS
from unittest.mock import patch, AsyncMock
from uuid import UUID
import httpx
from fastapi import Response, HTTPException
from dependencies.auth import AuthContext
from routers.tutor_cv import generate_tutor_cv_image_data
from services.tutor_cv import build_tutor_cv_card

class TutorCvRouteTest(unittest.IsolatedAsyncioTestCase):
    async def test_owned_verified_profile_and_audit_permissions(self):
        uid = UUID("00000000-0000-4000-8000-000000000005")
        gid = "11111111-1111-4111-8111-111111111111"
        row = {"id":gid,"verification_status":"verified","approved_bio":"Kiên nhẫn.","approved_subjects":["Toán"]}
        card = build_tutor_cv_card(display_name="Tutor",avatar_url="",record=row,source_context="profile_edit")
        for case, expected in [("success",None),("database_down",503),("no_profile",403),("pending",403),("quota_unavailable",503),("quota_full",429),("update_denied",503),("learner",403)]:
            calls = []
            def db(req):
                calls.append(req)
                if req.method == "GET":
                    self.assertEqual(req.url.params["account_id"],f"eq.{uid}")
                    if case == "database_down":return httpx.Response(500)
                    if case == "no_profile":return httpx.Response(200,json=[])
                    return httpx.Response(200,json=[{**row,"verification_status":"pending" if case=="pending" else "verified"}])
                if req.method == "POST":
                    self.assertEqual(req.url.path,"/rest/v1/rpc/reserve_tutor_cv_generation")
                    import json
                    body=json.loads(req.content)
                    self.assertEqual(body["p_profile_id"],gid)
                    self.assertNotIn("hourly_rate",str(body))
                    status = 503 if case=="quota_unavailable" else 429 if case=="quota_full" else 200
                    return httpx.Response(status,json={"generation_id":gid,"layout_id":"blue-columns","used":1,"remaining":2})
                if req.method == "PATCH":
                    self.assertEqual(req.url.params["id"],f"eq.{gid}")
                    self.assertEqual(req.url.params["account_id"],f"eq.{uid}")
                    return httpx.Response(403 if case=="update_denied" else 200,json=[{"id":gid}])
                raise AssertionError(req)
            async with httpx.AsyncClient(base_url="https://db.test",transport=httpx.MockTransport(db)) as client:
                request=NS(app=NS(state=NS(supabase=client)))
                auth=AuthContext(user=NS(id=uid,is_tutor=True,active_role="learner" if case=="learner" else "tutor",display_name="Tutor",avatar_url=""),access_token="test")
                provider=AsyncMock(return_value=(card,"test-model"))
                with self.subTest(case=case),patch("routers.tutor_cv.gemini_config",return_value=("test-key","test-model")),patch("routers.tutor_cv.generate_cv_with_gemini",provider):
                    if expected:
                        with self.assertRaises(HTTPException) as caught:await generate_tutor_cv_image_data(request,auth,Response())
                        self.assertEqual(caught.exception.status_code,expected)
                    else:
                        result=await generate_tutor_cv_image_data(request,auth,Response())
                        self.assertEqual(str(result.generation_id),gid)
                        self.assertNotIn("hourly_rate",result.model_dump_json())
                    if case in {"learner","database_down","no_profile","pending","quota_full","quota_unavailable"}:provider.assert_not_awaited()
