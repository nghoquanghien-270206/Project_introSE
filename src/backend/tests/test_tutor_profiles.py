import hashlib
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
from services.tutor_credentials import reset_upload_rate_limits  # noqa: E402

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
        reset_upload_rate_limits()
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
        self.requests: list[httpx.Request] = []
        self.submit_rpc_override: httpx.Response | None = None
        self.fail_paths: dict[str, int] = {}
        self.deleted_paths: list[str] = []
        self.storage_objects: dict[str, bytes] = {}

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
        self.requests.append(request)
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
                    "approved_gender": p.get("approved_gender"),
                    "approved_institution": p["approved_institution"],
                    "approved_academic_details": p["approved_academic_details"],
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
            total = len(public_rows)
            offset = int(request.url.params.get("offset", "0"))
            limit = int(request.url.params.get("limit", "20"))
            paged = public_rows[offset : offset + limit]
            headers = {"content-range": f"0-{max(len(paged) - 1, 0)}/{total}"} if total else {"content-range": "*/0"}
            return httpx.Response(200, headers=headers, json=paged)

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

        if path == "/storage/v1/object/copy":
            body = json.loads(request.content)
            src_key = body["sourceKey"]
            dst_key = body["destinationKey"]
            if src_key not in self.storage_objects:
                return httpx.Response(404, json={"statusCode": "404", "error": "not_found"})
            self.storage_objects[dst_key] = self.storage_objects[src_key]
            return httpx.Response(200, json={"Key": dst_key})

        if path.startswith("/storage/v1/object/tutor-credentials/"):
            obj_key = path.split("/storage/v1/object/tutor-credentials/", 1)[1]
            if request.method == "POST":
                self.storage_objects[obj_key] = bytes(request.content)
                return httpx.Response(200, json={"Key": f"tutor-credentials/{obj_key}"})
            if request.method == "GET":
                if obj_key not in self.storage_objects:
                    return httpx.Response(404, json={"statusCode": "404", "error": "not_found"})
                return httpx.Response(200, content=self.storage_objects[obj_key])
            if request.method == "DELETE":
                self.deleted_paths.append(obj_key)
                self.storage_objects.pop(obj_key, None)
            return httpx.Response(200, json={"Key": path.split("/storage/v1/object/", 1)[1]})

        if path.startswith("/storage/v1/object/sign/"):
            return httpx.Response(200, json={"signedURL": "/object/sign/tutor-credentials/sample?token=abc"})

        if path in self.fail_paths:
            return httpx.Response(self.fail_paths[path], json={"message": "injected failure"})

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
            total = len(rows)
            offset = int(request.url.params.get("offset", "0"))
            limit = int(request.url.params.get("limit", "100"))
            paged = rows[offset : offset + limit]
            headers = {"content-range": f"0-{max(len(paged) - 1, 0)}/{total}"} if total else {"content-range": "*/0"}
            return httpx.Response(200, headers=headers, json=paged)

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
            if request.url.params.get("status", "").startswith("eq."):
                st = request.url.params["status"][3:]
                rows = [r for r in rows if r["status"] == st]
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
            total = len(rows)
            offset = int(request.url.params.get("offset", "0"))
            limit = int(request.url.params.get("limit", "100"))
            paged = rows[offset : offset + limit]
            headers = {"content-range": f"0-{max(len(paged) - 1, 0)}/{total}"} if total else {"content-range": "*/0"}
            return httpx.Response(200, headers=headers, json=paged)

        if path == "/rest/v1/tutor_credentials":
            if request.method == "PATCH":
                cid = request.url.params.get("id", "")
                target_id = cid[3:] if cid.startswith("eq.") else ""
                patch_body = json.loads(request.content)
                updated = []
                for row in self.credentials:
                    if row["id"] == target_id and (caller["is_admin"] or row["account_id"] == caller["id"]):
                        row.update(patch_body)
                        updated.append(row)
                return httpx.Response(200, json=updated)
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
            if self.submit_rpc_override is not None:
                return self.submit_rpc_override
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

        if path in (
            "/rest/v1/rpc/approve_tutor_profile_revision",
            "/rest/v1/rpc/reject_tutor_profile_revision",
        ):
            body = json.loads(request.content)
            self.rpc_calls.append((path.rsplit("/", 1)[-1], body))
            target = next((r for r in self.revisions if r["id"] == body["p_revision_id"]), None)
            if not target:
                return httpx.Response(404, json={"message": "Tutor profile revision not found"})
            if target["review_version"] != body["p_review_version"]:
                return httpx.Response(409, json={"message": "Revision review_version conflict"})
            target["status"] = "approved" if path.endswith("/approve_tutor_profile_revision") else "rejected"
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

    def _seed_staged_credential(
        self,
        category: str,
        *,
        path: str | None = None,
        file_name: str | None = None,
        content: bytes = b"%PDF-1.4 valid credential payload",
        mime_type: str = "application/pdf",
    ) -> dict:
        fname = file_name or f"{category}.pdf"
        obj_path = path or f"{OWNER_ID}/staging/{uuid4()}/{category}/{fname}"
        self.storage_objects[obj_path] = content
        return {
            "category": category,
            "file_name": fname,
            "mime_type": mime_type,
            "file_size_bytes": len(content),
            "checksum_sha256": hashlib.sha256(content).hexdigest(),
            "storage_path": obj_path,
        }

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
                "teaching_formats": ["online"],
                "teaching_areas": [],
                "draft_teaching_areas": ["Quận 1"],
                "last_immediate_save_op_id": None,
                "approved_applicant_group": "student",
                "approved_gender": "male",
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
            "teaching_formats": ["online"],
            "teaching_areas": ["Quận 1"],  # Should be cleared for online-only
            "bio": "Giới thiệu bản thân tối thiểu 10 ký tự.",
            "teaching_methods": "Phương pháp giảng dạy tối thiểu 10 ký tự.",
            "strengths": "",
            "has_experience": False,
            "credentials": [
                self._seed_staged_credential("cccd_front", path=f"{OWNER_ID}/staging/1/cccd_front/a.pdf", file_name="f.pdf"),
                self._seed_staged_credential("cccd_back", path=f"{OWNER_ID}/staging/1/cccd_back/b.pdf", file_name="b.pdf"),
                self._seed_staged_credential("student_card", path=f"{OWNER_ID}/staging/1/student_card/c.pdf", file_name="s.pdf"),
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
            self._seed_staged_credential("transcript", path=f"{OWNER_ID}/staging/1/transcript/d.pdf", file_name="t.pdf")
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
            json={
                "operation_id": str(uuid4()),
                "immediate_changes": {"teaching_formats": ["online", "in_person"], "teaching_areas": ["Quận 1"]},
            },
        )
        self.assertEqual(denied.status_code, 403)

        # Tutor mode executes mixed save
        self.user_state["owner"]["active_role"] = "tutor"
        saved = await self.local.post(
            "/api/tutors/me/profile/save",
            headers={"Authorization": "Bearer owner"},
            json={
                "operation_id": str(uuid4()),
                "immediate_changes": {"teaching_formats": ["online", "in_person"], "teaching_areas": ["Quận 1"]},
                "reviewed_changes": {
                    "revision_kind": "profile_update",
                    "proposed_subjects": ["Toán", "Vật lý"],
                },
            },
        )
        self.assertEqual(saved.status_code, 200, saved.text)
        self.assertTrue(saved.json()["immediate_applied"])
        self.assertIsNotNone(saved.json()["revision_id"])

        # Public discovery exposes approved_gender while keeping CCCD / phone / email / private gender / desired rate absent
        pub = await self.local.get(f"/api/tutors/{PROFILE_ID}")
        self.assertEqual(pub.status_code, 200)
        body = pub.json()
        self.assertEqual(body["approved_gender"], "male")
        self.assertNotIn("declared_full_name", body)
        self.assertNotIn("application_phone", body)
        self.assertNotIn("gender", body)
        self.assertNotIn("hourly_rate_vnd", body)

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

    async def test_credential_upload_rate_limit_enforced(self):
        for _ in range(20):
            res = await self.local.post(
                "/api/tutors/credentials/upload",
                headers={"Authorization": "Bearer owner"},
                data={"category": "cccd_front", "upload_operation_id": str(uuid4())},
                files={"file": ("cccd.pdf", b"%PDF-1.4 sample", "application/pdf")},
            )
            self.assertEqual(res.status_code, 201)

        blocked = await self.local.post(
            "/api/tutors/credentials/upload",
            headers={"Authorization": "Bearer owner"},
            data={"category": "cccd_front", "upload_operation_id": str(uuid4())},
            files={"file": ("cccd.pdf", b"%PDF-1.4 sample", "application/pdf")},
        )
        self.assertEqual(blocked.status_code, 429)
        self.assertEqual(blocked.json()["detail"]["code"], "UPLOAD_RATE_LIMITED")

    async def test_list_public_tutors_pushes_filters_and_pagination_to_postgrest(self):
        self._seed_verified_profile(tutor_mode=True)
        res = await self.local.get(
            "/api/tutors",
            params={
                "subject": " Toán ",
                "teaching_area": " Quận 1 ",
                "gender": "male",
                "q": " KHTN%_ ",
                "limit": 5,
                "offset": 10,
            },
        )
        self.assertEqual(res.status_code, 200, res.text)
        body = res.json()
        self.assertEqual(body["limit"], 5)
        self.assertEqual(body["offset"], 10)
        self.assertEqual(body["total"], 1)

        pg_req = [r for r in self.requests if r.url.path == "/rest/v1/public_tutors"][-1]
        self.assertEqual(pg_req.headers.get("prefer"), "count=exact")
        self.assertEqual(pg_req.url.params["limit"], "5")
        self.assertEqual(pg_req.url.params["offset"], "10")
        self.assertEqual(pg_req.url.params["approved_subjects"], 'cs.{"Toán"}')
        self.assertEqual(pg_req.url.params["teaching_areas"], 'cs.{"Quận 1"}')
        self.assertEqual(pg_req.url.params["approved_gender"], "eq.male")
        self.assertNotIn("hourly_rate_vnd", pg_req.url.params)
        self.assertIn("display_name.ilike.*KHTN*", pg_req.url.params["or"])

        bad_gender = await self.local.get("/api/tutors", params={"gender": "prefer_not_to_say"})
        self.assertEqual(bad_gender.status_code, 422)

    async def test_admin_queue_pagination_and_parallel_fetch(self):
        self.applications.append(
            {
                "id": str(APP_ID),
                "application_code": "APP-20261127-PAGE01",
                "account_id": str(OWNER_ID),
                "declared_full_name": "Nguyen Van A",
                "application_phone": "0901234567",
                "application_email": "a@example.test",
                "gender": None,
                "applicant_group": "student",
                "institution": "ĐH KHTN",
                "academic_details": "Sinh viên",
                "proposed_subjects": ["Toán"],
                "proposed_grade_levels": ["grade_12"],
                "teaching_formats": ["online"],
                "teaching_areas": [],
                "bio": "Giới thiệu chi tiết bản thân.",
                "teaching_methods": "Phương pháp giảng dạy chi tiết.",
                "strengths": "",
                "has_experience": False,
                "status": "pending",
                "review_version": 1,
                "created_at": NOW_ISO,
                "updated_at": NOW_ISO,
            }
        )
        res = await self.local.get(
            "/api/tutors/admin/queue",
            headers={"Authorization": "Bearer admin"},
            params={"status": "pending", "kind": "all", "limit": 25, "offset": 0},
        )
        self.assertEqual(res.status_code, 200, res.text)
        data = res.json()
        self.assertEqual(data["initial_total"], 1)
        self.assertEqual(data["revision_total"], 0)
        self.assertEqual(data["limit"], 25)
        self.assertEqual(data["offset"], 0)

        queue_reqs = [
            r
            for r in self.requests
            if r.url.path in ("/rest/v1/tutor_applications", "/rest/v1/tutor_profile_revisions")
        ]
        self.assertEqual(len(queue_reqs), 2)
        for req in queue_reqs:
            self.assertEqual(req.url.params["limit"], "25")
            self.assertEqual(req.url.params["offset"], "0")
            self.assertEqual(req.headers.get("prefer"), "count=exact")

    async def test_concurrent_submission_race_cleans_up_copied_objects_only_on_definitive_error(self):
        existing_path = f"{OWNER_ID}/staging/old/cccd_front/a.pdf"
        self.credentials.append(
            {
                "id": str(CRED_ID),
                "account_id": str(OWNER_ID),
                "file_name": "a.pdf",
                "mime_type": "application/pdf",
                "storage_bucket": "tutor-credentials",
                "storage_path": existing_path,
                "is_active": True,
            }
        )
        app_payload = {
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
            "teaching_formats": ["online"],
            "teaching_areas": [],
            "bio": "Giới thiệu bản thân tối thiểu 10 ký tự.",
            "teaching_methods": "Phương pháp giảng dạy tối thiểu 10 ký tự.",
            "strengths": "",
            "has_experience": False,
            "credentials": [
                self._seed_staged_credential("cccd_front", path=existing_path, file_name="a.pdf"),
                self._seed_staged_credential("cccd_back", path=f"{OWNER_ID}/staging/new/cccd_back/b.pdf", file_name="b.pdf"),
                self._seed_staged_credential("student_card", path=f"{OWNER_ID}/staging/new/student_card/c.pdf", file_name="s.pdf"),
                self._seed_staged_credential("transcript", path=f"{OWNER_ID}/staging/new/transcript/d.pdf", file_name="t.pdf"),
            ],
        }

        # Definitive 409 constraint race -> copied object is cleaned up best-effort
        self.submit_rpc_override = httpx.Response(
            409, json={"message": "duplicate key value violates unique constraint tutor_applications_one_pending_per_account"}
        )
        race_res = await self.local.post(
            "/api/tutors/applications",
            headers={"Authorization": "Bearer owner"},
            json=app_payload,
        )
        self.assertEqual(race_res.status_code, 409)
        self.assertEqual(len(self.deleted_paths), 1)
        self.assertTrue(self.deleted_paths[0].startswith(f"{OWNER_ID}/resubmit/"))

        # Uncertain 503 failure -> copied object is NOT deleted in case RPC committed
        self.deleted_paths.clear()
        self.submit_rpc_override = httpx.Response(503, json={"message": "upstream timeout"})
        app_payload["client_submission_id"] = str(uuid4())
        uncertain_res = await self.local.post(
            "/api/tutors/applications",
            headers={"Authorization": "Bearer owner"},
            json=app_payload,
        )
        self.assertEqual(uncertain_res.status_code, 503)
        self.assertEqual(self.deleted_paths, [])

    async def test_admin_revision_stale_review_version_returns_409(self):
        self.revisions.append(
            {
                "id": str(REV_ID),
                "tutor_profile_id": str(PROFILE_ID),
                "account_id": str(OWNER_ID),
                "revision_kind": "profile_update",
                "review_version": 3,
                "proposed_subjects": ["Toán", "Vật lý"],
                "proposed_grade_levels": ["grade_12"],
                "proposed_bio": "Giới thiệu chi tiết bản thân.",
                "proposed_teaching_methods": "Phương pháp giảng dạy chi tiết.",
                "proposed_strengths": "",
                "proposed_has_experience": False,
                "status": "pending",
                "created_at": NOW_ISO,
                "updated_at": NOW_ISO,
            }
        )
        stale_app = await self.local.post(
            f"/api/tutors/admin/revisions/{REV_ID}/approve",
            headers={"Authorization": "Bearer admin"},
            json={"review_version": 2, "decision_operation_id": str(uuid4())},
        )
        self.assertEqual(stale_app.status_code, 409)
        self.assertEqual(stale_app.json()["detail"]["code"], "REVIEW_VERSION_CONFLICT")

        stale_rej = await self.local.post(
            f"/api/tutors/admin/revisions/{REV_ID}/reject",
            headers={"Authorization": "Bearer admin"},
            json={
                "review_version": 2,
                "decision_operation_id": str(uuid4()),
                "rejection_feedback": "Cần cập nhật lại môn dạy.",
            },
        )
        self.assertEqual(stale_rej.status_code, 409)
        self.assertEqual(stale_rej.json()["detail"]["code"], "REVIEW_VERSION_CONFLICT")

    async def test_verification_status_and_operation_reconciliation_parallel(self):
        self._seed_verified_profile(tutor_mode=True)
        op_id = str(uuid4())
        self.applications.append(
            {
                "id": str(APP_ID),
                "application_code": "APP-20261127-PAR01",
                "account_id": str(OWNER_ID),
                "client_submission_id": op_id,
                "declared_full_name": "Nguyen Van A",
                "application_phone": "0901234567",
                "application_email": "a@example.test",
                "gender": None,
                "applicant_group": "student",
                "institution": "ĐH KHTN",
                "academic_details": "Sinh viên",
                "proposed_subjects": ["Toán"],
                "proposed_grade_levels": ["grade_12"],
                "teaching_formats": ["online"],
                "teaching_areas": [],
                "bio": "Giới thiệu chi tiết bản thân.",
                "teaching_methods": "Phương pháp giảng dạy chi tiết.",
                "strengths": "",
                "has_experience": False,
                "status": "approved",
                "review_version": 1,
                "created_at": NOW_ISO,
                "updated_at": NOW_ISO,
            }
        )
        status_res = await self.local.get(
            "/api/tutors/verification-status",
            headers={"Authorization": "Bearer owner"},
        )
        self.assertEqual(status_res.status_code, 200, status_res.text)
        self.assertTrue(status_res.json()["has_application"])
        self.assertTrue(status_res.json()["is_verified_tutor"])

        rec_res = await self.local.get(
            f"/api/tutors/operations/{op_id}",
            headers={"Authorization": "Bearer owner"},
        )
        self.assertEqual(rec_res.status_code, 200, rec_res.text)
        self.assertEqual(rec_res.json()["state"], "recorded")
        self.assertEqual(rec_res.json()["resource_type"], "application")

    async def test_deactivate_pending_credential_succeeds_and_blocks_non_pending(self):
        pending_app_id = str(APP_ID)
        approved_app_id = str(uuid4())
        pending_cred_id = str(CRED_ID)
        approved_cred_id = str(uuid4())
        self.applications.extend(
            [
                {"id": pending_app_id, "account_id": str(OWNER_ID), "status": "pending"},
                {"id": approved_app_id, "account_id": str(OWNER_ID), "status": "approved"},
            ]
        )
        self.credentials.extend(
            [
                {
                    "id": pending_cred_id,
                    "account_id": str(OWNER_ID),
                    "application_id": pending_app_id,
                    "revision_id": None,
                    "storage_bucket": "tutor-credentials",
                    "storage_path": f"{OWNER_ID}/staging/student_id/pending.jpg",
                    "is_active": True,
                },
                {
                    "id": approved_cred_id,
                    "account_id": str(OWNER_ID),
                    "application_id": approved_app_id,
                    "revision_id": None,
                    "storage_bucket": "tutor-credentials",
                    "storage_path": f"{OWNER_ID}/staging/student_id/approved.jpg",
                    "is_active": True,
                },
            ]
        )

        ok_res = await self.local.patch(
            f"/api/tutors/credentials/{pending_cred_id}/deactivate",
            headers={"Authorization": "Bearer owner"},
        )
        self.assertEqual(ok_res.status_code, 200, ok_res.text)
        self.assertFalse(ok_res.json()["is_active"])
        self.assertEqual(self.deleted_paths, [])

        denied_res = await self.local.patch(
            f"/api/tutors/credentials/{approved_cred_id}/deactivate",
            headers={"Authorization": "Bearer owner"},
        )
        self.assertEqual(denied_res.status_code, 403, denied_res.text)
        self.assertEqual(denied_res.json()["detail"]["code"], "CREDENTIAL_IMMUTABLE")

    async def test_reconcile_operation_status_returns_503_on_partial_http_failure(self):
        self.fail_paths["/rest/v1/tutor_profile_revisions"] = 500
        res = await self.local.get(
            f"/api/tutors/operations/{uuid4()}",
            headers={"Authorization": "Bearer owner"},
        )
        self.assertEqual(res.status_code, 503, res.text)
        self.assertEqual(res.json()["detail"]["code"], "RECONCILIATION_UNAVAILABLE")

    async def test_submit_application_rejects_missing_or_tampered_storage_credentials(self):
        def make_payload(creds: list[dict]) -> dict:
            return {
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
                "teaching_formats": ["online"],
                "teaching_areas": [],
                "bio": "Giới thiệu bản thân tối thiểu 10 ký tự.",
                "teaching_methods": "Phương pháp giảng dạy tối thiểu 10 ký tự.",
                "strengths": "",
                "has_experience": False,
                "credentials": creds,
            }

        valid_base = [
            self._seed_staged_credential("cccd_front"),
            self._seed_staged_credential("cccd_back"),
            self._seed_staged_credential("student_card"),
        ]

        # 1. Missing object in Storage -> 422 CREDENTIAL_NOT_FOUND
        missing_cred = {
            "category": "transcript",
            "file_name": "ghost.pdf",
            "mime_type": "application/pdf",
            "file_size_bytes": 1234,
            "checksum_sha256": "0" * 64,
            "storage_path": f"{OWNER_ID}/staging/{uuid4()}/transcript/ghost.pdf",
        }
        missing_res = await self.local.post(
            "/api/tutors/applications",
            headers={"Authorization": "Bearer owner"},
            json=make_payload([*valid_base, missing_cred]),
        )
        self.assertEqual(missing_res.status_code, 422, missing_res.text)
        self.assertEqual(missing_res.json()["detail"]["code"], "CREDENTIAL_NOT_FOUND")
        self.assertEqual(self.rpc_calls, [])

        # 2. Tampered file_size_bytes -> 422 CREDENTIAL_METADATA_MISMATCH
        real_transcript = self._seed_staged_credential("transcript")
        bad_size = {**real_transcript, "file_size_bytes": real_transcript["file_size_bytes"] + 50}
        size_res = await self.local.post(
            "/api/tutors/applications",
            headers={"Authorization": "Bearer owner"},
            json=make_payload([*valid_base, bad_size]),
        )
        self.assertEqual(size_res.status_code, 422, size_res.text)
        self.assertEqual(size_res.json()["detail"]["code"], "CREDENTIAL_METADATA_MISMATCH")
        self.assertEqual(self.rpc_calls, [])

        # 3. Tampered checksum_sha256 -> 422 CREDENTIAL_METADATA_MISMATCH
        bad_checksum = {**real_transcript, "checksum_sha256": "f" * 64}
        checksum_res = await self.local.post(
            "/api/tutors/applications",
            headers={"Authorization": "Bearer owner"},
            json=make_payload([*valid_base, bad_checksum]),
        )
        self.assertEqual(checksum_res.status_code, 422, checksum_res.text)
        self.assertEqual(checksum_res.json()["detail"]["code"], "CREDENTIAL_METADATA_MISMATCH")
        self.assertEqual(self.rpc_calls, [])

        # 4. Corrupted magic bytes / mismatched MIME in Storage -> 415
        bad_magic = self._seed_staged_credential(
            "transcript",
            content=b"NOT_A_REAL_PDF_OR_IMAGE",
            mime_type="application/pdf",
        )
        magic_res = await self.local.post(
            "/api/tutors/applications",
            headers={"Authorization": "Bearer owner"},
            json=make_payload([*valid_base, bad_magic]),
        )
        self.assertEqual(magic_res.status_code, 415, magic_res.text)
        self.assertEqual(self.rpc_calls, [])

    async def test_save_profile_and_supplement_reject_missing_or_tampered_credentials(self):
        self._seed_verified_profile(tutor_mode=True)
        self.revisions.append(
            {
                "id": str(REV_ID),
                "tutor_profile_id": str(PROFILE_ID),
                "account_id": str(OWNER_ID),
                "revision_kind": "profile_update",
                "review_version": 2,
                "proposed_subjects": ["Toán", "Vật lý"],
                "proposed_grade_levels": ["grade_12"],
                "proposed_bio": "Giới thiệu chi tiết bản thân.",
                "proposed_teaching_methods": "Phương pháp giảng dạy chi tiết.",
                "proposed_strengths": "",
                "proposed_has_experience": False,
                "status": "pending",
                "created_at": NOW_ISO,
                "updated_at": NOW_ISO,
            }
        )

        # UC-10 save_my_tutor_profile rejects nonexistent Storage object
        missing_save = await self.local.post(
            "/api/tutors/me/profile/save",
            headers={"Authorization": "Bearer owner"},
            json={
                "operation_id": str(uuid4()),
                "new_credentials": [
                    {
                        "category": "new_subject_proof",
                        "file_name": "ghost.pdf",
                        "mime_type": "application/pdf",
                        "file_size_bytes": 512,
                        "storage_path": f"{OWNER_ID}/staging/{uuid4()}/new_subject_proof/ghost.pdf",
                    }
                ],
            },
        )
        self.assertEqual(missing_save.status_code, 422, missing_save.text)
        self.assertEqual(missing_save.json()["detail"]["code"], "CREDENTIAL_NOT_FOUND")
        self.assertEqual(self.rpc_calls, [])

        # UC-10 supplement_current_revision_credentials rejects tampered checksum
        real_proof = self._seed_staged_credential("new_subject_proof")
        bad_supp = await self.local.post(
            "/api/tutors/me/revisions/current/credentials",
            headers={"Authorization": "Bearer owner"},
            json={
                "upload_operation_id": str(uuid4()),
                "credentials": [{**real_proof, "checksum_sha256": "a" * 64}],
            },
        )
        self.assertEqual(bad_supp.status_code, 422, bad_supp.text)
        self.assertEqual(bad_supp.json()["detail"]["code"], "CREDENTIAL_METADATA_MISMATCH")
        self.assertEqual(self.rpc_calls, [])

    async def test_public_tutors_aliases_school_grade_and_privacy_isolation(self):
        self._seed_verified_profile(tutor_mode=True)
        self.profiles[0]["approved_gender"] = "prefer_not_to_say"

        # Subject & area alias normalization ("Toán học" -> "Toán", "TP. Thủ Đức" -> variants) + school + grade_level=other + q
        res = await self.local.get(
            "/api/tutors",
            params={
                "subject": "Toán học",
                "grade_level": "other",
                "school": "KHTN%",
                "teaching_area": "TP. Thủ Đức",
                "q": "Nguyen",
            },
        )
        self.assertEqual(res.status_code, 200, res.text)
        body = res.json()
        self.assertEqual(body["limit"], 10)
        self.assertEqual(len(body["items"]), 1)
        item = body["items"][0]
        self.assertEqual(item["profile_id"], str(PROFILE_ID))
        self.assertEqual(item["approved_gender"], "prefer_not_to_say")
        self.assertNotIn("hourly_rate_vnd", item)
        self.assertNotIn("application_phone", item)
        self.assertNotIn("application_email", item)

        pg_req = [r for r in self.requests if r.url.path == "/rest/v1/public_tutors"][-1]
        self.assertEqual(pg_req.url.params["limit"], "10")
        self.assertEqual(pg_req.url.params["approved_subjects"], 'cs.{"Toán"}')
        self.assertEqual(pg_req.url.params["approved_grade_levels"], "cs.{other}")
        self.assertEqual(pg_req.url.params["approved_institution"], "ilike.*KHTN*")
        self.assertIn('teaching_areas.cs.{"Thủ Đức"}', pg_req.url.params["and"])
        self.assertIn('teaching_areas.cs.{"TP. Thủ Đức"}', pg_req.url.params["and"])
        self.assertIn("display_name.ilike.*Nguyen*", pg_req.url.params["and"])

        # teaching_area=Online maps to online teaching format; conflicting in_person returns empty cleanly
        online_res = await self.local.get("/api/tutors", params={"teaching_area": "Online"})
        self.assertEqual(online_res.status_code, 200)
        pg_online = [r for r in self.requests if r.url.path == "/rest/v1/public_tutors"][-1]
        self.assertEqual(pg_online.url.params["teaching_formats"], "cs.{online}")

        conflict_res = await self.local.get(
            "/api/tutors",
            params={"teaching_area": "Online", "teaching_format": "in_person"},
        )
        self.assertEqual(conflict_res.status_code, 200)
        self.assertEqual(conflict_res.json()["total"], 0)
        self.assertEqual(conflict_res.json()["items"], [])

        # Invalid grade enum rejected cleanly
        bad_grade = await self.local.get("/api/tutors", params={"grade_level": "grade_99"})
        self.assertEqual(bad_grade.status_code, 422)

        # Public detail endpoint omits private & hourly_rate_vnd fields
        detail_res = await self.local.get(f"/api/tutors/{PROFILE_ID}")
        self.assertEqual(detail_res.status_code, 200, detail_res.text)
        detail = detail_res.json()
        self.assertEqual(detail["profile_id"], str(PROFILE_ID))
        self.assertNotIn("hourly_rate_vnd", detail)
        self.assertNotIn("application_phone", detail)
        self.assertNotIn("application_email", detail)

