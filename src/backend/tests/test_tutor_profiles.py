import json
import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID, uuid4

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app  # noqa: E402

OWNER_ID = UUID("11111111-1234-4123-8123-111111111111")
OTHER_ID = UUID("22222222-1234-4123-8123-222222222222")
ADMIN_ID = UUID("33333333-1234-4123-8123-333333333333")
APP_ID = UUID("44444444-1234-4123-8123-444444444444")
PROFILE_ID = UUID("55555555-1234-4123-8123-555555555555")
REV_ID = UUID("66666666-1234-4123-8123-666666666666")
CRED_ID = UUID("77777777-1234-4123-8123-777777777777")

NOW_ISO = "2026-11-27T10:00:00Z"


class TutorProfilesApiTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.user_state = {
            "owner": {
                "id": str(OWNER_ID),
                "email": "owner@example.test",
                "display_name": "Nguyen Van A",
                "contact_phone": "0901234567",
                "avatar_url": "",
                "is_parent": True,
                "is_tutor": False,
                "is_admin": False,
                "active_role": "learner",
            },
            "other": {
                "id": str(OTHER_ID),
                "email": "other@example.test",
                "display_name": "Other User",
                "contact_phone": "0907654321",
                "avatar_url": "",
                "is_parent": True,
                "is_tutor": False,
                "is_admin": False,
                "active_role": "learner",
            },
            "admin": {
                "id": str(ADMIN_ID),
                "email": "admin@example.test",
                "display_name": "Admin User",
                "contact_phone": "",
                "avatar_url": "",
                "is_parent": True,
                "is_tutor": False,
                "is_admin": True,
                "active_role": "learner",
            },
        }
        self.applications: list[dict] = []
        self.profiles: list[dict] = []
        self.revisions: list[dict] = []
        self.credentials: list[dict] = []
        self.rpc_calls: list[tuple[str, dict]] = []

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

    def _caller_from_auth(self, request: httpx.Request) -> dict | None:
        auth = request.headers.get("Authorization", "")
        if auth == "Bearer owner":
            return self.user_state["owner"]
        if auth == "Bearer other":
            return self.user_state["other"]
        if auth == "Bearer admin":
            return self.user_state["admin"]
        return None

    def supabase(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path

        # Public view (no auth required)
        if path == "/rest/v1/public_tutors":
            public_rows = [
                {
                    "profile_id": p["id"],
                    "account_id": p["account_id"],
                    "display_name": "Nguyen Van A",
                    "avatar_url": "",
                    "approved_applicant_group": p["approved_applicant_group"],
                    "approved_institution": p["approved_institution"],
                    "approved_academic_details": p["approved_academic_details"],
                    "hourly_rate_vnd": p["hourly_rate_vnd"],
                    "teaching_formats": p["teaching_formats"],
                    "teaching_areas": p["teaching_areas"],
                    "approved_subjects": p["approved_subjects"],
                    "approved_grade_levels": p["approved_grade_levels"],
                    "approved_bio": p["approved_bio"],
                    "approved_teaching_methods": p["approved_teaching_methods"],
                    "approved_strengths": p["approved_strengths"],
                    "approved_has_experience": p["approved_has_experience"],
                    "approved_experience_workplace": p["approved_experience_workplace"],
                    "approved_experience_period": p["approved_experience_period"],
                    "approved_experience_summary": p["approved_experience_summary"],
                    "verified_at": p["verified_at"],
                    "updated_at": p["updated_at"],
                }
                for p in self.profiles
                if p.get("is_public") and p.get("verification_status") == "verified"
            ]
            pid = request.url.params.get("profile_id")
            if pid and pid.startswith("eq."):
                target = pid[3:]
                public_rows = [r for r in public_rows if r["profile_id"] == target]
            return httpx.Response(200, json=public_rows)

        caller = self._caller_from_auth(request)
        if caller is None:
            return httpx.Response(401)

        if path == "/auth/v1/user":
            return httpx.Response(
                200,
                json={
                    "id": caller["id"],
                    "email": caller["email"],
                    "email_confirmed_at": NOW_ISO,
                },
            )

        if path == "/rest/v1/profiles":
            return httpx.Response(200, json=[caller])

        if path == "/rest/v1/public_tutor_identities":
            return httpx.Response(200, json=[{"id": str(OWNER_ID), "display_name": "Nguyen Van A"}])

        if path.startswith("/storage/v1/object/tutor-credentials/"):
            return httpx.Response(200, json={"Key": path.split("/storage/v1/object/", 1)[1]})

        if path.startswith("/storage/v1/object/sign/"):
            return httpx.Response(200, json={"signedURL": "/object/sign/tutor-credentials/sample?token=abc"})

        if path == "/rest/v1/tutor_applications":
            rows = list(self.applications)
            if not caller["is_admin"]:
                rows = [r for r in rows if r["account_id"] == caller["id"]]
            if request.url.params.get("status", "").startswith("eq."):
                st = request.url.params["status"][3:]
                rows = [r for r in rows if r["status"] == st]
            if request.url.params.get("id", "").startswith("eq."):
                aid = request.url.params["id"][3:]
                rows = [r for r in rows if r["id"] == aid]
            if request.url.params.get("client_submission_id", "").startswith("eq."):
                cid = request.url.params["client_submission_id"][3:]
                rows = [r for r in rows if r.get("client_submission_id") == cid]
            if request.url.params.get("or"):
                or_val = request.url.params["or"]
                rows = [
                    r
                    for r in rows
                    if (r.get("client_submission_id") and r["client_submission_id"] in or_val)
                    or (r.get("decision_operation_id") and r["decision_operation_id"] in or_val)
                ]
            return httpx.Response(200, json=rows)

        if path == "/rest/v1/tutor_profiles":
            rows = list(self.profiles)
            if not caller["is_admin"]:
                rows = [r for r in rows if r["account_id"] == caller["id"]]
            if request.url.params.get("last_immediate_save_op_id", "").startswith("eq."):
                op = request.url.params["last_immediate_save_op_id"][3:]
                rows = [r for r in rows if r.get("last_immediate_save_op_id") == op]
            return httpx.Response(200, json=rows)

        if path == "/rest/v1/tutor_profile_revisions":
            rows = list(self.revisions)
            if not caller["is_admin"]:
                rows = [r for r in rows if r["account_id"] == caller["id"]]
            if request.url.params.get("id", "").startswith("eq."):
                rid = request.url.params["id"][3:]
                rows = [r for r in rows if r["id"] == rid]
            if request.url.params.get("or"):
                or_val = request.url.params["or"]
                rows = [
                    r
                    for r in rows
                    if (r.get("last_operation_id") and r["last_operation_id"] in or_val)
                    or (r.get("decision_operation_id") and r["decision_operation_id"] in or_val)
                ]
            return httpx.Response(200, json=rows)

        if path == "/rest/v1/tutor_credentials":
            rows = list(self.credentials)
            if not caller["is_admin"]:
                rows = [r for r in rows if r["account_id"] == caller["id"]]
            if request.url.params.get("id", "").startswith("eq."):
                cid = request.url.params["id"][3:]
                rows = [r for r in rows if r["id"] == cid]
            if request.url.params.get("upload_operation_id", "").startswith("eq."):
                uop = request.url.params["upload_operation_id"][3:]
                rows = [r for r in rows if r.get("upload_operation_id") == uop]
            return httpx.Response(200, json=rows)

        if path == "/rest/v1/rpc/submit_tutor_application":
            body = json.loads(request.content)
            self.rpc_calls.append(("submit_tutor_application", body))
            p = body["p_payload"]
            app_row = {
                "id": str(APP_ID),
                "application_code": p["application_code"],
                "account_id": caller["id"],
                "client_submission_id": p["client_submission_id"],
                "declared_full_name": p["declared_full_name"],
                "application_phone": p["application_phone"],
                "application_email": p["application_email"],
                "gender": p["gender"],
                "applicant_group": p["applicant_group"],
                "institution": p["institution"],
                "academic_details": p["academic_details"],
                "proposed_subjects": p["proposed_subjects"],
                "proposed_grade_levels": p["proposed_grade_levels"],
                "proposed_hourly_rate_vnd": p["proposed_hourly_rate_vnd"],
                "teaching_formats": p["teaching_formats"],
                "teaching_areas": p["teaching_areas"],
                "bio": p["bio"],
                "teaching_methods": p["teaching_methods"],
                "strengths": p["strengths"],
                "has_experience": p["has_experience"],
                "experience_workplace": p["experience_workplace"],
                "experience_period": p["experience_period"],
                "experience_summary": p["experience_summary"],
                "status": "pending",
                "review_version": 1,
                "decision_operation_id": None,
                "reviewer_id": None,
                "reviewed_at": None,
                "rejection_feedback": None,
                "created_at": NOW_ISO,
                "updated_at": NOW_ISO,
            }
            self.applications.append(app_row)
            return httpx.Response(200, json=str(APP_ID))

        if path == "/rest/v1/rpc/approve_tutor_application":
            body = json.loads(request.content)
            self.rpc_calls.append(("approve_tutor_application", body))
            target = next((a for a in self.applications if a["id"] == body["p_application_id"]), None)
            if not target:
                return httpx.Response(404, json={"message": "Tutor application not found"})
            if target["review_version"] != body["p_review_version"]:
                return httpx.Response(409, json={"message": "Application review_version conflict"})
            target["status"] = "approved"
            return httpx.Response(200, json=str(PROFILE_ID))

        if path == "/rest/v1/rpc/save_tutor_profile_changes":
            body = json.loads(request.content)
            self.rpc_calls.append(("save_tutor_profile_changes", body))
            return httpx.Response(
                200,
                json={
                    "profile_id": str(PROFILE_ID),
                    "immediate_applied": body["p_immediate"] is not None,
                    "revision_id": str(REV_ID) if body["p_revision"] is not None else None,
                    "review_version": 2 if body["p_revision"] is not None else None,
                    "idempotent_replay": False,
                },
            )

        if path == "/rest/v1/rpc/supplement_tutor_revision_credentials":
            body = json.loads(request.content)
            self.rpc_calls.append(("supplement_tutor_revision_credentials", body))
            return httpx.Response(
                200,
                json={
                    "revision_id": str(REV_ID),
                    "review_version": 3,
                    "added_count": len(body["p_credentials"]),
                    "idempotent_replay": False,
                },
            )

        return httpx.Response(404, json={"message": f"Unhandled mock path {path}"})

    def _seed_verified_profile(self, *, tutor_mode: bool = True) -> None:
        self.user_state["owner"]["is_tutor"] = True
        self.user_state["owner"]["active_role"] = "tutor" if tutor_mode else "learner"
        self.profiles = [
            {
                "id": str(PROFILE_ID),
                "account_id": str(OWNER_ID),
                "verification_status": "verified",
                "current_application_id": str(APP_ID),
                "verified_at": NOW_ISO,
                "verified_by": str(ADMIN_ID),
                "is_public": True,
                "hourly_rate_vnd": 200000,
                "teaching_formats": ["online"],
                "teaching_areas": [],
                "draft_teaching_areas": ["Quận 1"],
                "last_immediate_save_op_id": None,
                "approved_applicant_group": "student",
                "approved_institution": "ĐH Khoa học Tự nhiên",
                "approved_academic_details": "Sinh viên năm 3 CNTT",
                "approved_subjects": ["Toán"],
                "approved_grade_levels": ["grade_10", "grade_11"],
                "approved_bio": "Gia sư Toán tận tâm, hệ thống kiến thức vững chắc.",
                "approved_teaching_methods": "Giảng giải từ nền tảng, luyện đề theo chuyên đề.",
                "approved_strengths": "",
                "approved_has_experience": False,
                "approved_experience_workplace": None,
                "approved_experience_period": None,
                "approved_experience_summary": None,
                "created_at": NOW_ISO,
                "updated_at": NOW_ISO,
            }
        ]

    async def test_credential_upload_rejects_bad_magic_bytes_and_oversize(self):
        op_id = str(uuid4())
        bad_res = await self.local.post(
            "/api/tutors/credentials/upload",
            headers={"Authorization": "Bearer owner"},
            data={"category": "cccd_front", "upload_operation_id": op_id},
            files={"file": ("fake.png", b"NOT_A_PNG_FILE", "image/png")},
        )
        self.assertEqual(bad_res.status_code, 415)

        big_res = await self.local.post(
            "/api/tutors/credentials/upload",
            headers={"Authorization": "Bearer owner"},
            data={"category": "cccd_front", "upload_operation_id": op_id},
            files={"file": ("big.pdf", b"%PDF-" + (b"0" * (10 * 1024 * 1024 + 5)), "application/pdf")},
        )
        self.assertEqual(big_res.status_code, 413)

        ok_res = await self.local.post(
            "/api/tutors/credentials/upload",
            headers={"Authorization": "Bearer owner"},
            data={"category": "cccd_front", "upload_operation_id": op_id},
            files={"file": ("cccd.pdf", b"%PDF-1.4 sample content", "application/pdf")},
        )
        self.assertEqual(ok_res.status_code, 201)
        self.assertTrue(ok_res.json()["storage_path"].startswith(f"{OWNER_ID}/staging/"))

    async def test_submit_application_enforces_categories_and_online_areas(self):
        base_payload = {
            "client_submission_id": str(uuid4()),
            "declared_full_name": "Nguyen Tran Trong Nhan",
            "application_phone": "0901234567",
            "application_email": "nhan@example.test",
            "gender": None,
            "applicant_group": "student",
            "institution": "ĐH KHTN",
            "academic_details": "Sinh viên năm 3",
            "proposed_subjects": ["Toán"],
            "proposed_grade_levels": ["grade_12"],
            "proposed_hourly_rate_vnd": 200000,
            "teaching_formats": ["online"],
            "teaching_areas": ["Quận 1"],  # Should be cleared for online-only
            "bio": "Giới thiệu bản thân tối thiểu 10 ký tự.",
            "teaching_methods": "Phương pháp giảng dạy tối thiểu 10 ký tự.",
            "strengths": "",
            "has_experience": False,
            "credentials": [
                {
                    "category": "cccd_front",
                    "file_name": "f.pdf",
                    "mime_type": "application/pdf",
                    "file_size_bytes": 100,
                    "storage_path": f"{OWNER_ID}/staging/1/cccd_front/a.pdf",
                },
                {
                    "category": "cccd_back",
                    "file_name": "b.pdf",
                    "mime_type": "application/pdf",
                    "file_size_bytes": 100,
                    "storage_path": f"{OWNER_ID}/staging/1/cccd_back/b.pdf",
                },
                {
                    "category": "student_card",
                    "file_name": "s.pdf",
                    "mime_type": "application/pdf",
                    "file_size_bytes": 100,
                    "storage_path": f"{OWNER_ID}/staging/1/student_card/c.pdf",
                },
                # Missing transcript/academic_material!
            ],
        }
        missing_res = await self.local.post(
            "/api/tutors/applications",
            headers={"Authorization": "Bearer owner"},
            json=base_payload,
        )
        self.assertEqual(missing_res.status_code, 422)

        # Add transcript -> succeeds & clears teaching_areas for online-only
        base_payload["credentials"].append(
            {
                "category": "transcript",
                "file_name": "t.pdf",
                "mime_type": "application/pdf",
                "file_size_bytes": 100,
                "storage_path": f"{OWNER_ID}/staging/1/transcript/d.pdf",
            }
        )
        ok_res = await self.local.post(
            "/api/tutors/applications",
            headers={"Authorization": "Bearer owner"},
            json=base_payload,
        )
        self.assertEqual(ok_res.status_code, 201, ok_res.text)
        self.assertEqual(self.applications[0]["teaching_areas"], [])

        # Duplicate pending submission with new client_submission_id returns 409
        base_payload["client_submission_id"] = str(uuid4())
        dup_res = await self.local.post(
            "/api/tutors/applications",
            headers={"Authorization": "Bearer owner"},
            json=base_payload,
        )
        self.assertEqual(dup_res.status_code, 409)

    async def test_admin_rbac_blank_reject_and_version_conflict(self):
        self.applications.append(
            {
                "id": str(APP_ID),
                "application_code": "APP-20261127-AAAAAA",
                "account_id": str(OWNER_ID),
                "declared_full_name": "Nguyen Tran Trong Nhan",
                "application_phone": "0901234567",
                "application_email": "nhan@example.test",
                "gender": None,
                "applicant_group": "student",
                "institution": "ĐH KHTN",
                "academic_details": "Sinh viên",
                "proposed_subjects": ["Toán"],
                "proposed_grade_levels": ["grade_12"],
                "proposed_hourly_rate_vnd": 200000,
                "teaching_formats": ["online"],
                "teaching_areas": [],
                "bio": "Giới thiệu chi tiết bản thân.",
                "teaching_methods": "Phương pháp giảng dạy chi tiết.",
                "strengths": "",
                "has_experience": False,
                "status": "pending",
                "review_version": 2,
                "created_at": NOW_ISO,
                "updated_at": NOW_ISO,
            }
        )

        # Non-admin blocked
        non_admin = await self.local.get(
            "/api/tutors/admin/queue", headers={"Authorization": "Bearer owner"}
        )
        self.assertEqual(non_admin.status_code, 403)

        # Blank rejection feedback blocked (422)
        blank_reject = await self.local.post(
            f"/api/tutors/admin/applications/{APP_ID}/reject",
            headers={"Authorization": "Bearer admin"},
            json={
                "review_version": 2,
                "decision_operation_id": str(uuid4()),
                "rejection_feedback": "   ",
            },
        )
        self.assertEqual(blank_reject.status_code, 422)

        # Stale review_version blocked (409)
        stale_approve = await self.local.post(
            f"/api/tutors/admin/applications/{APP_ID}/approve",
            headers={"Authorization": "Bearer admin"},
            json={"review_version": 1, "decision_operation_id": str(uuid4())},
        )
        self.assertEqual(stale_approve.status_code, 409)

    async def test_uc10_mixed_save_and_public_zero_pii(self):
        # Learner mode cannot mutate UC-10 profile
        self._seed_verified_profile(tutor_mode=False)
        denied = await self.local.post(
            "/api/tutors/me/profile/save",
            headers={"Authorization": "Bearer owner"},
            json={"operation_id": str(uuid4()), "immediate_changes": {"hourly_rate_vnd": 250000}},
        )
        self.assertEqual(denied.status_code, 403)

        # Tutor mode executes mixed save
        self.user_state["owner"]["active_role"] = "tutor"
        saved = await self.local.post(
            "/api/tutors/me/profile/save",
            headers={"Authorization": "Bearer owner"},
            json={
                "operation_id": str(uuid4()),
                "immediate_changes": {"hourly_rate_vnd": 250000},
                "reviewed_changes": {
                    "revision_kind": "profile_update",
                    "proposed_subjects": ["Toán", "Vật lý"],
                },
            },
        )
        self.assertEqual(saved.status_code, 200, saved.text)
        self.assertTrue(saved.json()["immediate_applied"])
        self.assertIsNotNone(saved.json()["revision_id"])

        # Public discovery exposes zero private CCCD / gender / phone / email
        pub = await self.local.get(f"/api/tutors/{PROFILE_ID}")
        self.assertEqual(pub.status_code, 200)
        body = pub.json()
        self.assertNotIn("declared_full_name", body)
        self.assertNotIn("application_phone", body)
        self.assertNotIn("gender", body)

    async def test_cross_owner_credential_signed_url_denied(self):
        self.credentials.append(
            {
                "id": str(CRED_ID),
                "account_id": str(OWNER_ID),
                "file_name": "cccd.pdf",
                "mime_type": "application/pdf",
                "storage_bucket": "tutor-credentials",
                "storage_path": f"{OWNER_ID}/staging/1/cccd_front/a.pdf",
                "is_active": True,
            }
        )
        other_res = await self.local.post(
            f"/api/tutors/credentials/{CRED_ID}/signed-url",
            headers={"Authorization": "Bearer other"},
        )
        self.assertEqual(other_res.status_code, 404)

        admin_res = await self.local.post(
            f"/api/tutors/credentials/{CRED_ID}/signed-url",
            headers={"Authorization": "Bearer admin"},
        )
        self.assertEqual(admin_res.status_code, 200)

    async def test_operation_reconciliation_lookup(self):
        op_id = str(uuid4())
        self.applications.append(
            {
                "id": str(APP_ID),
                "application_code": "APP-20261127-XYZ123",
                "account_id": str(OWNER_ID),
                "client_submission_id": op_id,
                "status": "pending",
                "review_version": 1,
            }
        )
        found = await self.local.get(
            f"/api/tutors/operations/{op_id}",
            headers={"Authorization": "Bearer owner"},
        )
        self.assertEqual(found.status_code, 200)
        self.assertEqual(found.json()["state"], "recorded")

        missing = await self.local.get(
            f"/api/tutors/operations/{uuid4()}",
            headers={"Authorization": "Bearer owner"},
        )
        self.assertEqual(missing.status_code, 200)
        self.assertEqual(missing.json()["state"], "not_found")
