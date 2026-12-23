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
from services.tutor_cv import build_tutor_cv_card  # noqa: E402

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
        self.referrals: list[dict] = []
        self.email_notifications: list[dict] = []
        self.auth_users: dict[str, dict] = {
            str(OWNER_ID): {
                "id": str(OWNER_ID),
                "email": "owner-confirmed@example.test",
                "email_confirmed_at": NOW_ISO,
            },
            str(OTHER_ID): {
                "id": str(OTHER_ID),
                "email": "other-unconfirmed@example.test",
                "email_confirmed_at": None,
            },
        }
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
        app.state.supabase_privileged = self.provider
        self.local = httpx.AsyncClient(
            base_url="http://fastapi.test",
            transport=httpx.ASGITransport(app=app),
        )
        self.addAsyncCleanup(self.local.aclose)
        self.addAsyncCleanup(self.provider.aclose)
        self.addCleanup(setattr, app.state, "supabase_privileged", None)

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

        if path in self.fail_paths:
            return httpx.Response(self.fail_paths[path], json={"message": "injected failure"})

        if path.startswith("/auth/v1/admin/users/"):
            target_uid = path.rsplit("/", 1)[-1]
            user_obj = self.auth_users.get(target_uid)
            if not user_obj:
                return httpx.Response(404, json={"message": "User not found"})
            return httpx.Response(200, json={"user": user_obj})

        if path == "/rest/v1/email_notifications":
            if request.method == "POST":
                body = json.loads(request.content)
                existing = next(
                    (
                        n
                        for n in self.email_notifications
                        if n["source_event_type"] == body["source_event_type"]
                        and n["source_event_id"] == body["source_event_id"]
                        and n["recipient_id"] == body["recipient_id"]
                        and n["template_key"] == body["template_key"]
                    ),
                    None,
                )
                if existing:
                    return httpx.Response(200, json=[])
                row = {
                    "id": str(uuid4()),
                    "attempt_count": 0,
                    "created_at": NOW_ISO,
                    "updated_at": NOW_ISO,
                    **body,
                }
                self.email_notifications.append(row)
                return httpx.Response(201, json=[row])
            if request.method == "PATCH":
                nid = request.url.params.get("id", "")[3:]
                patch = json.loads(request.content)
                for n in self.email_notifications:
                    if n["id"] == nid:
                        n.update(patch)
                        return httpx.Response(200, json=[n])
                return httpx.Response(200, json=[])
            return httpx.Response(200, json=list(self.email_notifications))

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
            if request.url.params.get("id", "").startswith("eq."):
                pid = request.url.params["id"][3:]
                rows = [r for r in rows if r["id"] == pid]
            if request.url.params.get("verification_status", "").startswith("eq."):
                vs = request.url.params["verification_status"][3:]
                rows = [r for r in rows if r.get("verification_status") == vs]
            if request.url.params.get("last_immediate_save_op_id", "").startswith("eq."):
                op = request.url.params["last_immediate_save_op_id"][3:]
                rows = [r for r in rows if r.get("last_immediate_save_op_id") == op]
            if request.url.params.get("or"):
                or_val = request.url.params["or"]
                rows = [
                    r
                    for r in rows
                    if (r.get("last_immediate_save_op_id") and r["last_immediate_save_op_id"] in or_val)
                    or (r.get("last_suspension_op_id") and r["last_suspension_op_id"] in or_val)
                ]
            total = len(rows)
            headers = {"content-range": f"0-{max(total - 1, 0)}/{total}"} if total else {"content-range": "*/0"}
            return httpx.Response(200, headers=headers, json=rows)

        if path == "/rest/v1/tutor_suspension_referrals":
            if not caller["is_admin"]:
                return httpx.Response(200, json=[])
            rows = list(self.referrals)
            if request.url.params.get("id", "").startswith("eq."):
                rid = request.url.params["id"][3:]
                rows = [r for r in rows if r["id"] == rid]
            if request.url.params.get("status", "").startswith("eq."):
                st = request.url.params["status"][3:]
                rows = [r for r in rows if r["status"] == st]
            if request.url.params.get("source_ticket_id", "").startswith("eq."):
                tk = request.url.params["source_ticket_id"][3:]
                rows = [r for r in rows if r["source_ticket_id"] == tk]
            if request.url.params.get("last_decision_op_id", "").startswith("eq."):
                op = request.url.params["last_decision_op_id"][3:]
                rows = [r for r in rows if r.get("last_decision_op_id") == op]
            total = len(rows)
            headers = {"content-range": f"0-{max(total - 1, 0)}/{total}"} if total else {"content-range": "*/0"}
            return httpx.Response(200, headers=headers, json=rows)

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
                "tutor_avatar_url": p.get("tutor_avatar_url"),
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

        if path == "/rest/v1/rpc/reject_tutor_application":
            body = json.loads(request.content)
            self.rpc_calls.append(("reject_tutor_application", body))
            target = next((a for a in self.applications if a["id"] == body["p_application_id"]), None)
            if not target:
                return httpx.Response(404, json={"message": "Tutor application not found"})
            if not str(body.get("p_rejection_feedback") or "").strip():
                return httpx.Response(422, json={"message": "Rejection feedback is required"})
            if target["review_version"] != body["p_review_version"]:
                return httpx.Response(409, json={"message": "Application review_version conflict"})
            target["status"] = "rejected"
            target["rejection_feedback"] = body["p_rejection_feedback"]
            return httpx.Response(200, json=None)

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
            if path.endswith("/approve_tutor_profile_revision"):
                prof = next((p for p in self.profiles if p["id"] == target["tutor_profile_id"]), None)
                if prof and prof.get("verification_status") == "suspended":
                    return httpx.Response(
                        409,
                        json={"message": "Cannot approve revision for a suspended tutor profile (TUTOR_SUSPENDED)"},
                    )
            target["status"] = "approved" if path.endswith("/approve_tutor_profile_revision") else "rejected"
            return httpx.Response(200, json=str(PROFILE_ID))

        if path == "/rest/v1/rpc/create_tutor_suspension_referral":
            body = json.loads(request.content)
            self.rpc_calls.append(("create_tutor_suspension_referral", body))
            if not caller["is_admin"]:
                return httpx.Response(403, json={"message": "Admin privileges required"})
            prof = next((p for p in self.profiles if p["account_id"] == body["p_tutor_account_id"]), None)
            if not prof:
                return httpx.Response(404, json={"message": "Tutor profile not found (RECORD_NOT_FOUND)"})
            existing = next(
                (r for r in self.referrals if r["source_ticket_id"] == body["p_source_ticket_id"]),
                None,
            )
            if existing:
                if existing["status"] == "pending":
                    return httpx.Response(200, json={**existing, "deduplicated": True})
                return httpx.Response(
                    409,
                    json={"message": "Suspension referral already decided (REFERRAL_ALREADY_DECIDED)"},
                )
            if prof.get("verification_status") == "suspended":
                return httpx.Response(409, json={"message": "Tutor already suspended (ALREADY_SUSPENDED)"})
            row = {
                "id": str(uuid4()),
                "tutor_profile_id": prof["id"],
                "account_id": prof["account_id"],
                "source_ticket_id": body["p_source_ticket_id"],
                "reason_summary": body["p_reason_summary"],
                "status": "pending",
                "referred_by": caller["id"],
                "referred_at": NOW_ISO,
                "decided_by": None,
                "decided_at": None,
                "decision_note": None,
                "review_version": 1,
                "last_decision_op_id": None,
            }
            self.referrals.append(row)
            return httpx.Response(200, json={**row, "deduplicated": False})

        if path == "/rest/v1/rpc/dismiss_tutor_suspension_referral":
            body = json.loads(request.content)
            self.rpc_calls.append(("dismiss_tutor_suspension_referral", body))
            ref = next((r for r in self.referrals if r["id"] == body["p_referral_id"]), None)
            if not ref:
                return httpx.Response(404, json={"message": "Referral not found (RECORD_NOT_FOUND)"})
            if ref.get("last_decision_op_id") == body["p_operation_id"] and ref["status"] == "dismissed":
                return httpx.Response(200, json={**ref, "deduplicated": False})
            if ref["review_version"] != body["p_expected_review_version"]:
                return httpx.Response(409, json={"message": "Referral version conflict (STALE_STATE)"})
            if ref["status"] != "pending":
                return httpx.Response(409, json={"message": "Referral already decided (ALREADY_DECIDED)"})
            ref["status"] = "dismissed"
            ref["decided_by"] = caller["id"]
            ref["decided_at"] = NOW_ISO
            ref["decision_note"] = body.get("p_note")
            ref["review_version"] += 1
            ref["last_decision_op_id"] = body["p_operation_id"]
            return httpx.Response(200, json={**ref, "deduplicated": False})

        if path == "/rest/v1/rpc/suspend_tutor_profile":
            body = json.loads(request.content)
            self.rpc_calls.append(("suspend_tutor_profile", body))
            prof = next((p for p in self.profiles if p["id"] == body["p_profile_id"]), None)
            if not prof:
                return httpx.Response(404, json={"message": "Tutor profile not found (RECORD_NOT_FOUND)"})
            if not str(body.get("p_reason") or "").strip():
                return httpx.Response(422, json={"message": "Reason required (SUSPENSION_REASON_REQUIRED)"})
            if prof.get("last_suspension_op_id") == body["p_operation_id"] and prof["verification_status"] == "suspended":
                return httpx.Response(
                    200,
                    json={
                        "profile_id": prof["id"],
                        "account_id": prof["account_id"],
                        "verification_status": prof["verification_status"],
                        "suspension_version": prof["suspension_version"],
                        "decision_operation_id": prof["last_suspension_op_id"],
                        "suspended_reason": prof["suspended_reason"],
                        "suspended_at": prof["suspended_at"],
                        "reinstated_at": prof.get("reinstated_at"),
                    },
                )
            if prof.get("suspension_version", 0) != body["p_expected_suspension_version"]:
                return httpx.Response(409, json={"message": "Version conflict (STALE_STATE)"})
            if prof["verification_status"] != "verified":
                return httpx.Response(409, json={"message": "Tutor already suspended (ALREADY_SUSPENDED)"})
            prof["verification_status"] = "suspended"
            prof["suspended_reason"] = str(body["p_reason"]).strip()
            prof["suspended_at"] = NOW_ISO
            prof["suspended_by"] = caller["id"]
            prof["suspension_version"] = prof.get("suspension_version", 0) + 1
            prof["last_suspension_op_id"] = body["p_operation_id"]
            for ref in self.referrals:
                if ref["tutor_profile_id"] == prof["id"] and ref["status"] == "pending":
                    ref["status"] = "suspended"
                    ref["decided_by"] = caller["id"]
                    ref["decided_at"] = NOW_ISO
                    ref["decision_note"] = prof["suspended_reason"]
                    ref["review_version"] += 1
                    ref["last_decision_op_id"] = body["p_operation_id"]
            return httpx.Response(
                200,
                json={
                    "profile_id": prof["id"],
                    "account_id": prof["account_id"],
                    "verification_status": prof["verification_status"],
                    "suspension_version": prof["suspension_version"],
                    "decision_operation_id": prof["last_suspension_op_id"],
                    "suspended_reason": prof["suspended_reason"],
                    "suspended_at": prof["suspended_at"],
                    "reinstated_at": prof.get("reinstated_at"),
                },
            )

        if path == "/rest/v1/rpc/reinstate_tutor_profile":
            body = json.loads(request.content)
            self.rpc_calls.append(("reinstate_tutor_profile", body))
            prof = next((p for p in self.profiles if p["id"] == body["p_profile_id"]), None)
            if not prof:
                return httpx.Response(404, json={"message": "Tutor profile not found (RECORD_NOT_FOUND)"})
            if prof.get("last_suspension_op_id") == body["p_operation_id"] and prof["verification_status"] == "verified":
                return httpx.Response(
                    200,
                    json={
                        "profile_id": prof["id"],
                        "account_id": prof["account_id"],
                        "verification_status": prof["verification_status"],
                        "suspension_version": prof["suspension_version"],
                        "decision_operation_id": prof["last_suspension_op_id"],
                        "suspended_reason": prof.get("suspended_reason"),
                        "suspended_at": prof.get("suspended_at"),
                        "reinstated_at": prof.get("reinstated_at"),
                    },
                )
            if prof.get("suspension_version", 0) != body["p_expected_suspension_version"]:
                return httpx.Response(409, json={"message": "Version conflict (STALE_STATE)"})
            if prof["verification_status"] != "suspended":
                return httpx.Response(409, json={"message": "Not suspended (NOT_SUSPENDED)"})
            prof["verification_status"] = "verified"
            prof["reinstated_at"] = NOW_ISO
            prof["reinstated_by"] = caller["id"]
            prof["reinstated_note"] = body.get("p_note")
            prof["suspension_version"] = prof.get("suspension_version", 0) + 1
            prof["last_suspension_op_id"] = body["p_operation_id"]
            return httpx.Response(
                200,
                json={
                    "profile_id": prof["id"],
                    "account_id": prof["account_id"],
                    "verification_status": prof["verification_status"],
                    "suspension_version": prof["suspension_version"],
                    "decision_operation_id": prof["last_suspension_op_id"],
                    "suspended_reason": prof.get("suspended_reason"),
                    "suspended_at": prof.get("suspended_at"),
                    "reinstated_at": prof["reinstated_at"],
                },
            )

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

    async def test_confirmed_email_lookup_skips_unconfirmed_and_nonblocking_failure(self):
        from services import notifications as notif_service

        # Confirmed user returns Auth email (never application_email)
        self.applications.append(
            {
                "id": str(APP_ID),
                "application_code": "APP-EMAIL-01",
                "account_id": str(OWNER_ID),
                "declared_full_name": "Nguyen Van A",
                "application_phone": "0901234567",
                "application_email": "untrusted-contact-email@example.test",
                "gender": "male",
                "applicant_group": "student",
                "institution": "ĐH KHTN",
                "academic_details": "Sinh viên năm 3",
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
        res_approve = await self.local.post(
            f"/api/tutors/admin/applications/{APP_ID}/approve",
            headers={"Authorization": "Bearer admin"},
            json={"review_version": 1, "decision_operation_id": str(uuid4())},
        )
        self.assertEqual(res_approve.status_code, 200, res_approve.text)
        self.assertTrue(res_approve.json()["email_dispatched"])
        self.assertEqual(len(self.email_notifications), 1)
        self.assertEqual(self.email_notifications[0]["recipient_email"], "owner-confirmed@example.test")
        self.assertEqual(self.email_notifications[0]["template_key"], "tutor_application_approved")

        # Unconfirmed account (email_confirmed_at=None) skips email lookup and never falls back to application_email
        app2_id = uuid4()
        self.applications.append(
            {
                **self.applications[0],
                "id": str(app2_id),
                "application_code": "APP-EMAIL-02",
                "account_id": str(OTHER_ID),
                "application_email": "unconfirmed-should-never-be-emailed@example.test",
                "status": "pending",
                "review_version": 1,
            }
        )
        res_reject = await self.local.post(
            f"/api/tutors/admin/applications/{app2_id}/reject",
            headers={"Authorization": "Bearer admin"},
            json={
                "review_version": 1,
                "decision_operation_id": str(uuid4()),
                "rejection_feedback": "Cần bổ sung ảnh thẻ sinh viên rõ nét hơn.",
            },
        )
        self.assertEqual(res_reject.status_code, 200, res_reject.text)
        self.assertFalse(res_reject.json()["email_dispatched"])
        self.assertEqual(len(self.email_notifications), 1)

        # Notification outbox failure never fails or rolls back Admin approval
        app3_id = uuid4()
        self.applications.append(
            {
                **self.applications[0],
                "id": str(app3_id),
                "application_code": "APP-EMAIL-03",
                "status": "pending",
                "review_version": 1,
            }
        )
        self.fail_paths["/rest/v1/email_notifications"] = 500
        res_outbox_fail = await self.local.post(
            f"/api/tutors/admin/applications/{app3_id}/approve",
            headers={"Authorization": "Bearer admin"},
            json={"review_version": 1, "decision_operation_id": str(uuid4())},
        )
        self.assertEqual(res_outbox_fail.status_code, 200, res_outbox_fail.text)
        self.assertFalse(res_outbox_fail.json()["email_dispatched"])

        # Direct template sanity check: no private fields / attachments mentioned as attached
        self.assertIn("/verification-status", notif_service.render_body("tutor_profile_suspended", {"suspended_reason": "Vi phạm"}))

    async def test_admin_revision_detail_detects_gender_change(self):
        self._seed_verified_profile(tutor_mode=True)
        self.revisions.append(
            {
                "id": str(REV_ID),
                "tutor_profile_id": str(PROFILE_ID),
                "account_id": str(OWNER_ID),
                "revision_kind": "profile_update",
                "review_version": 1,
                "proposed_applicant_group": "student",
                "proposed_declared_full_name": "Nguyen Van A",
                "proposed_gender": "female",
                "proposed_institution": "ĐH Khoa học Tự nhiên",
                "proposed_academic_details": "Sinh viên năm 3 CNTT",
                "proposed_subjects": ["Toán"],
                "proposed_grade_levels": ["grade_10", "grade_11"],
                "proposed_bio": "Gia sư Toán tận tâm, hệ thống kiến thức vững chắc.",
                "proposed_teaching_methods": "Giảng giải từ nền tảng, luyện đề theo chuyên đề.",
                "proposed_strengths": "",
                "proposed_has_experience": False,
                "status": "pending",
                "created_at": NOW_ISO,
                "updated_at": NOW_ISO,
            }
        )
        res = await self.local.get(
            f"/api/tutors/admin/revisions/{REV_ID}",
            headers={"Authorization": "Bearer admin"},
        )
        self.assertEqual(res.status_code, 200, res.text)
        self.assertIn("gender", res.json()["changed_fields"])

    async def test_suspension_referrals_suspend_reinstate_and_privacy_isolation(self):
        self._seed_verified_profile(tutor_mode=True)
        self.revisions.append(
            {
                "id": str(REV_ID),
                "tutor_profile_id": str(PROFILE_ID),
                "account_id": str(OWNER_ID),
                "revision_kind": "profile_update",
                "review_version": 1,
                "proposed_applicant_group": "student",
                "proposed_gender": "male",
                "proposed_institution": "ĐH Khoa học Tự nhiên",
                "proposed_academic_details": "Sinh viên năm 4 CNTT",
                "proposed_subjects": ["Toán"],
                "proposed_grade_levels": ["grade_10", "grade_11"],
                "proposed_bio": "Gia sư Toán tận tâm, hệ thống kiến thức vững chắc.",
                "proposed_teaching_methods": "Giảng giải từ nền tảng, luyện đề theo chuyên đề.",
                "proposed_strengths": "",
                "proposed_has_experience": False,
                "status": "pending",
                "created_at": NOW_ISO,
                "updated_at": NOW_ISO,
            }
        )
        ticket1 = str(uuid4())
        ticket2 = str(uuid4())

        # Validation 422 (< 10 chars) and non-admin 403
        bad_len = await self.local.post(
            "/api/tutors/admin/suspension-referrals",
            headers={"Authorization": "Bearer admin"},
            json={
                "source_ticket_id": ticket1,
                "tutor_account_id": str(OWNER_ID),
                "reason_summary": "Ngắn",
            },
        )
        self.assertEqual(bad_len.status_code, 422)

        non_admin_ref = await self.local.post(
            "/api/tutors/admin/suspension-referrals",
            headers={"Authorization": "Bearer owner"},
            json={
                "source_ticket_id": ticket1,
                "tutor_account_id": str(OWNER_ID),
                "reason_summary": "Gia sư không được tự gọi endpoint đề xuất tạm ngưng.",
            },
        )
        self.assertEqual(non_admin_ref.status_code, 403)

        # Create pending referral -> 201 deduplicated=false
        create1 = await self.local.post(
            "/api/tutors/admin/suspension-referrals",
            headers={"Authorization": "Bearer admin"},
            json={
                "source_ticket_id": ticket1,
                "tutor_account_id": str(OWNER_ID),
                "reason_summary": "Gia sư thu thêm học phí ngoài thỏa thuận trên lớp đã nhận.",
            },
        )
        self.assertEqual(create1.status_code, 201, create1.text)
        ref1 = create1.json()
        self.assertFalse(ref1["deduplicated"])
        self.assertEqual(ref1["status"], "pending")

        # Duplicate call on pending source_ticket_id -> 200 deduplicated=true
        dup1 = await self.local.post(
            "/api/tutors/admin/suspension-referrals",
            headers={"Authorization": "Bearer admin"},
            json={
                "source_ticket_id": ticket1,
                "tutor_account_id": str(OWNER_ID),
                "reason_summary": "Gọi trùng trên cùng phiếu khiếu nại đang chờ xử lý.",
            },
        )
        self.assertEqual(dup1.status_code, 200, dup1.text)
        self.assertTrue(dup1.json()["deduplicated"])
        self.assertEqual(dup1.json()["id"], ref1["id"])

        # List with ?source_ticket_id= & get detail with source_dispute_url
        list_res = await self.local.get(
            "/api/tutors/admin/suspension-referrals",
            headers={"Authorization": "Bearer admin"},
            params={"source_ticket_id": ticket1},
        )
        self.assertEqual(list_res.status_code, 200, list_res.text)
        self.assertEqual(len(list_res.json()), 1)

        detail_res = await self.local.get(
            f"/api/tutors/admin/suspension-referrals/{ref1['id']}",
            headers={"Authorization": "Bearer admin"},
        )
        self.assertEqual(detail_res.status_code, 200, detail_res.text)
        self.assertEqual(detail_res.json()["source_dispute_url"], f"/admin/disputes/{ticket1}?kind=ticket")

        # Dismiss ("Không tạm ngưng") -> keeps tutor verified, stale version 409, duplicate referral rejected 409
        stale_dismiss = await self.local.post(
            f"/api/tutors/admin/suspension-referrals/{ref1['id']}/dismiss",
            headers={"Authorization": "Bearer admin"},
            json={
                "review_version": 99,
                "decision_operation_id": str(uuid4()),
                "note": "Phiên bản cũ",
            },
        )
        self.assertEqual(stale_dismiss.status_code, 409)

        dismiss_op = str(uuid4())
        ok_dismiss = await self.local.post(
            f"/api/tutors/admin/suspension-referrals/{ref1['id']}/dismiss",
            headers={"Authorization": "Bearer admin"},
            json={
                "review_version": 1,
                "decision_operation_id": dismiss_op,
                "note": "Chưa đủ bằng chứng vi phạm để tạm ngưng.",
            },
        )
        self.assertEqual(ok_dismiss.status_code, 200, ok_dismiss.text)
        self.assertEqual(ok_dismiss.json()["status"], "dismissed")
        self.assertEqual(self.profiles[0]["verification_status"], "verified")

        re_create1 = await self.local.post(
            "/api/tutors/admin/suspension-referrals",
            headers={"Authorization": "Bearer admin"},
            json={
                "source_ticket_id": ticket1,
                "tutor_account_id": str(OWNER_ID),
                "reason_summary": "Phiếu này đã xử lý xong không thể đề xuất lại.",
            },
        )
        self.assertEqual(re_create1.status_code, 409)
        self.assertEqual(re_create1.json()["detail"]["code"], "REFERRAL_ALREADY_DECIDED")

        # Reconcile dismiss op id as Admin
        rec_dismiss = await self.local.get(
            f"/api/tutors/operations/{dismiss_op}",
            headers={"Authorization": "Bearer admin"},
        )
        self.assertEqual(rec_dismiss.status_code, 200, rec_dismiss.text)
        self.assertEqual(rec_dismiss.json()["state"], "recorded")
        self.assertEqual(rec_dismiss.json()["resource_type"], "referral")

        # Create ticket2 referral then suspend profile
        create2 = await self.local.post(
            "/api/tutors/admin/suspension-referrals",
            headers={"Authorization": "Bearer admin"},
            json={
                "source_ticket_id": ticket2,
                "tutor_account_id": str(OWNER_ID),
                "reason_summary": "Xác nhận gia sư vi phạm nghiêm trọng quy định lớp học.",
            },
        )
        self.assertEqual(create2.status_code, 201)
        ref2 = create2.json()

        blank_susp = await self.local.post(
            f"/api/tutors/admin/profiles/{PROFILE_ID}/suspend",
            headers={"Authorization": "Bearer admin"},
            json={
                "reason": "   ",
                "suspension_version": 0,
                "decision_operation_id": str(uuid4()),
                "referral_id": ref2["id"],
            },
        )
        self.assertEqual(blank_susp.status_code, 422)

        susp_op = str(uuid4())
        ok_susp = await self.local.post(
            f"/api/tutors/admin/profiles/{PROFILE_ID}/suspend",
            headers={"Authorization": "Bearer admin"},
            json={
                "reason": "Vi phạm thu phụ phí ngoài thỏa thuận đã xác minh.",
                "suspension_version": 0,
                "decision_operation_id": susp_op,
                "referral_id": ref2["id"],
            },
        )
        self.assertEqual(ok_susp.status_code, 200, ok_susp.text)
        self.assertEqual(ok_susp.json()["verification_status"], "suspended")
        self.assertEqual(ok_susp.json()["suspension_version"], 1)
        self.assertTrue(ok_susp.json()["email_dispatched"])
        ref2_after = await self.local.get(
            f"/api/tutors/admin/suspension-referrals/{ref2['id']}",
            headers={"Authorization": "Bearer admin"},
        )
        self.assertEqual(ref2_after.status_code, 200)
        self.assertEqual(ref2_after.json()["referral"]["status"], "suspended")

        # Revision approval returns 409 TUTOR_SUSPENDED while suspended
        rev_blocked = await self.local.post(
            f"/api/tutors/admin/revisions/{REV_ID}/approve",
            headers={"Authorization": "Bearer admin"},
            json={"review_version": 1, "decision_operation_id": str(uuid4())},
        )
        self.assertEqual(rev_blocked.status_code, 409)
        self.assertEqual(rev_blocked.json()["detail"]["code"], "TUTOR_SUSPENDED")

        # Tutor /verification-status exposes suspended_reason, never leaks reinstated_note or referrals
        ver_status = await self.local.get(
            "/api/tutors/verification-status",
            headers={"Authorization": "Bearer owner"},
        )
        self.assertEqual(ver_status.status_code, 200, ver_status.text)
        vs_json = ver_status.json()
        self.assertFalse(vs_json["is_verified_tutor"])
        self.assertEqual(vs_json["suspension"]["verification_status"], "suspended")
        self.assertEqual(
            vs_json["suspension"]["suspended_reason"],
            "Vi phạm thu phụ phí ngoài thỏa thuận đã xác minh.",
        )

        # Admin queue supports ?status=suspended & ?kind=referral
        q_susp = await self.local.get(
            "/api/tutors/admin/queue",
            headers={"Authorization": "Bearer admin"},
            params={"status": "suspended"},
        )
        self.assertEqual(q_susp.status_code, 200, q_susp.text)
        self.assertEqual(q_susp.json()["suspended_total"], 1)

        # Reinstate with internal note -> omits internal note from email & tutor /verification-status, Admin detail keeps it
        internal_note = "NOI BO TUYET MAT: Gia su da ky bien ban cam ket"
        reinstate_op = str(uuid4())
        ok_reinstate = await self.local.post(
            f"/api/tutors/admin/profiles/{PROFILE_ID}/reinstate",
            headers={"Authorization": "Bearer admin"},
            json={
                "note": internal_note,
                "suspension_version": 1,
                "decision_operation_id": reinstate_op,
            },
        )
        self.assertEqual(ok_reinstate.status_code, 200, ok_reinstate.text)
        self.assertEqual(ok_reinstate.json()["verification_status"], "verified")
        self.assertEqual(ok_reinstate.json()["suspension_version"], 2)
        self.assertTrue(ok_reinstate.json()["email_dispatched"])

        ver_after = await self.local.get(
            "/api/tutors/verification-status",
            headers={"Authorization": "Bearer owner"},
        )
        self.assertEqual(ver_after.status_code, 200)
        self.assertNotIn("reinstated_note", ver_after.json()["tutor_profile"])
        self.assertNotIn(internal_note, ver_after.text)

        me_prof = await self.local.get(
            "/api/tutors/me/profile",
            headers={"Authorization": "Bearer owner"},
        )
        self.assertEqual(me_prof.status_code, 200, me_prof.text)
        self.assertNotIn("reinstated_note", me_prof.json()["profile"])
        self.assertNotIn(internal_note, me_prof.text)

        admin_prof = await self.local.get(
            f"/api/tutors/admin/profiles/{PROFILE_ID}",
            headers={"Authorization": "Bearer admin"},
        )
        self.assertEqual(admin_prof.status_code, 200, admin_prof.text)
        self.assertEqual(admin_prof.json()["reinstated_note"], internal_note)

        # Admin reconciles reinstate operation id on tutor_profiles
        rec_rein = await self.local.get(
            f"/api/tutors/operations/{reinstate_op}",
            headers={"Authorization": "Bearer admin"},
        )
        self.assertEqual(rec_rein.status_code, 200)
        self.assertEqual(rec_rein.json()["state"], "recorded")
        self.assertEqual(rec_rein.json()["resource_type"], "profile")

    async def test_r5_r6_tutor_avatar_url_validation_immediate_update_and_tutor_code_search(self):
        # 1. Invalid tutor_avatar_url is rejected with 422 on application submit
        bad_payload = {
            "client_submission_id": str(uuid4()),
            "declared_full_name": "Trần Văn Tuấn",
            "application_phone": "0909123456",
            "application_email": "owner@example.test",
            "gender": "male",
            "tutor_avatar_url": "javascript:alert(1)",
            "applicant_group": "professional",
            "institution": "ĐH Sư phạm TP.HCM",
            "academic_details": "Thạc sĩ Toán học",
            "proposed_subjects": ["Toán"],
            "proposed_grade_levels": ["grade_12"],
            "teaching_formats": ["online"],
            "teaching_areas": [],
            "bio": "Kinh nghiệm giảng dạy Toán THPT hơn 10 năm.",
            "teaching_methods": "Truyền đạt dễ hiểu, bám sát cấu trúc đề thi.",
            "strengths": "Tận tâm, kiên nhẫn.",
            "has_experience": False,
            "credentials": [
                {
                    "category": "cccd_front",
                    "file_name": "front.jpg",
                    "mime_type": "image/jpeg",
                    "file_size_bytes": 100,
                    "storage_path": f"{OWNER_ID}/front.jpg",
                },
                {
                    "category": "cccd_back",
                    "file_name": "back.jpg",
                    "mime_type": "image/jpeg",
                    "file_size_bytes": 100,
                    "storage_path": f"{OWNER_ID}/back.jpg",
                },
                {
                    "category": "degree_cert",
                    "file_name": "deg.jpg",
                    "mime_type": "image/jpeg",
                    "file_size_bytes": 100,
                    "storage_path": f"{OWNER_ID}/deg.jpg",
                },
            ],
        }
        bad_res = await self.local.post(
            "/api/tutors/applications",
            headers={"Authorization": "Bearer owner"},
            json=bad_payload,
        )
        self.assertEqual(bad_res.status_code, 422)

        # 2. Valid HTTPS tutor_avatar_url is forwarded into submit_tutor_application RPC
        jpeg_bytes = b"\xff\xd8\xff\xe0" + b"\x00" * 96
        for name in ("front.jpg", "back.jpg", "deg.jpg"):
            self.storage_objects[f"{OWNER_ID}/{name}"] = jpeg_bytes
        ok_payload = {**bad_payload, "tutor_avatar_url": "https://cdn.example.test/avatars/card-3x4.jpg"}
        ok_res = await self.local.post(
            "/api/tutors/applications",
            headers={"Authorization": "Bearer owner"},
            json=ok_payload,
        )
        self.assertEqual(ok_res.status_code, 201, ok_res.text)
        submit_call = next(body for fn, body in self.rpc_calls if fn == "submit_tutor_application")
        self.assertEqual(submit_call["p_payload"]["tutor_avatar_url"], "https://cdn.example.test/avatars/card-3x4.jpg")

        # 3. Verified tutor can immediately update tutor_avatar_url via PATCH /api/tutors/me/profile
        self.user_state["owner"]["is_tutor"] = True
        self.user_state["owner"]["active_role"] = "tutor"
        self.profiles = [
            {
                "id": str(PROFILE_ID),
                "account_id": str(OWNER_ID),
                "tutor_code": "100016",
                "tutor_avatar_url": "https://cdn.example.test/avatars/card-3x4.jpg",
                "verification_status": "verified",
                "is_public": True,
                "teaching_formats": ["online"],
                "teaching_areas": [],
                "draft_teaching_areas": [],
                "approved_applicant_group": "professional",
                "approved_gender": "male",
                "approved_institution": "ĐH Sư phạm TP.HCM",
                "approved_academic_details": "Thạc sĩ Toán học",
                "approved_subjects": ["Toán"],
                "approved_grade_levels": ["grade_12"],
                "approved_bio": "Kinh nghiệm giảng dạy Toán THPT hơn 10 năm.",
                "approved_teaching_methods": "Truyền đạt dễ hiểu, bám sát cấu trúc đề thi.",
                "approved_strengths": "Tận tâm, kiên nhẫn.",
                "approved_has_experience": False,
                "approved_experience_workplace": None,
                "approved_experience_period": None,
                "approved_experience_summary": None,
                "verified_at": NOW_ISO,
                "created_at": NOW_ISO,
                "updated_at": NOW_ISO,
            }
        ]
        me_res = await self.local.get(
            "/api/tutors/me/profile",
            headers={"Authorization": "Bearer owner"},
        )
        self.assertEqual(me_res.status_code, 200, me_res.text)
        self.assertEqual(me_res.json()["avatar_url"], "https://cdn.example.test/avatars/card-3x4.jpg")
        self.assertEqual(me_res.json()["profile"]["tutor_code"], "100016")

        # 3. Verified tutor portrait update goes through reviewed_changes (Admin moderation)
        patch_res = await self.local.post(
            "/api/tutors/me/profile/save",
            headers={"Authorization": "Bearer owner"},
            json={
                "operation_id": str(uuid4()),
                "reviewed_changes": {
                    "revision_kind": "profile_update",
                    "proposed_tutor_avatar_url": "https://cdn.example.test/avatars/new-card-3x4.jpg",
                },
            },
        )
        self.assertEqual(patch_res.status_code, 200, patch_res.text)
        save_call = next(body for fn, body in reversed(self.rpc_calls) if fn == "save_tutor_profile_changes")
        self.assertIsNone(save_call["p_immediate"])
        self.assertEqual(
            save_call["p_revision"]["proposed_tutor_avatar_url"],
            "https://cdn.example.test/avatars/new-card-3x4.jpg",
        )

        # 4. GET /api/tutors?q=100016 includes tutor_code in PostgREST OR filter
        pub_res = await self.local.get("/api/tutors", params={"q": "100016"})
        self.assertEqual(pub_res.status_code, 200, pub_res.text)
        pub_req = next(r for r in reversed(self.requests) if r.url.path == "/rest/v1/public_tutors")
        self.assertIn("tutor_code.ilike.*100016*", pub_req.url.params.get("or", ""))

    async def test_flexible_uc10_two_tier_save_multi_experience_and_self_profile(self):
        self._seed_verified_profile(tutor_mode=True)
        self.profiles[0]["declared_full_name"] = "Nguyễn Thúy Hiền (CCCD)"
        self.profiles[0]["approved_has_experience"] = True
        self.profiles[0]["approved_experience_workplace"] = "Gia sư tự do"
        self.profiles[0]["approved_experience_period"] = "06/2024 – nay"
        self.profiles[0]["approved_experience_summary"] = "Kèm 1-1 Toán THCS."
        self.applications.append(
            {
                "id": str(APP_ID),
                "application_code": "APP-20261216-FLEX01",
                "account_id": str(OWNER_ID),
                "declared_full_name": "Nguyễn Thúy Hiền (CCCD)",
                "application_phone": "0348167447",
                "application_email": "hien.nguyen@student.hcmus.edu.vn",
                "status": "approved",
                "review_version": 1,
                "created_at": NOW_ISO,
                "updated_at": NOW_ISO,
            }
        )
        self.credentials.extend(
            [
                {
                    "id": str(CRED_ID),
                    "account_id": str(OWNER_ID),
                    "application_id": str(APP_ID),
                    "revision_id": None,
                    "category": "cccd_front",
                    "target_subjects": [],
                    "file_name": "cccd_mat_truoc.jpg",
                    "mime_type": "image/jpeg",
                    "file_size_bytes": 2048,
                    "storage_bucket": "tutor-credentials",
                    "storage_path": f"{OWNER_ID}/cccd_front.jpg",
                    "is_active": True,
                    "created_at": NOW_ISO,
                },
            ]
        )

        # 1. GET /api/tutors/me/profile returns declared_full_name, contact, verified_credentials & fallback experience_items
        me_res = await self.local.get(
            "/api/tutors/me/profile",
            headers={"Authorization": "Bearer owner"},
        )
        self.assertEqual(me_res.status_code, 200, me_res.text)
        me_json = me_res.json()
        self.assertEqual(me_json["declared_full_name"], "Nguyễn Thúy Hiền (CCCD)")
        self.assertEqual(me_json["application_phone"], "0348167447")
        self.assertEqual(me_json["application_email"], "hien.nguyen@student.hcmus.edu.vn")
        self.assertEqual(len(me_json["verified_credentials"]), 1)
        self.assertEqual(len(me_json["profile"]["approved_experience_items"]), 1)
        self.assertEqual(me_json["profile"]["approved_experience_items"][0]["workplace"], "Gia sư tự do")

        # 2. Immediate Step 1 save (subjects, gender clear, bio, methods, strengths, 3 experience items) -> p_revision stays None
        save_imm = await self.local.post(
            "/api/tutors/me/profile/save",
            headers={"Authorization": "Bearer owner"},
            json={
                "operation_id": str(uuid4()),
                "immediate_changes": {
                    "gender": "",
                    "subjects": ["Toán", "Tiếng Anh", "Python"],
                    "grade_levels": ["grade_6", "grade_9"],
                    "bio": "Sinh viên CNTT tận tâm kèm 1-1 dễ hiểu.",
                    "teaching_methods": "Cô đọng trọng tâm và luyện đề thực chiến.",
                    "strengths": "Kiên nhẫn và theo sát học sinh.",
                    "has_experience": True,
                    "experience_items": [
                        {"workplace": "Gia sư tự do Quận 5", "period": "06/2024 – nay", "summary": "Dạy Toán lớp 6-7"},
                        {"workplace": "CLB CNTT", "period": "09/2024 – 05/2025", "summary": "Kèm nhóm nhỏ"},
                        {"workplace": "Trung tâm A+", "period": "01/2026 – nay", "summary": ""},
                    ],
                },
            },
        )
        self.assertEqual(save_imm.status_code, 200, save_imm.text)
        self.assertTrue(save_imm.json()["immediate_applied"])
        self.assertIsNone(save_imm.json()["revision_id"])
        imm_call = next(body for fn, body in reversed(self.rpc_calls) if fn == "save_tutor_profile_changes")
        self.assertIsNone(imm_call["p_revision"])
        self.assertEqual(imm_call["p_immediate"]["gender"], "")
        self.assertEqual(imm_call["p_immediate"]["subjects"], ["Toán", "Tiếng Anh", "Python"])
        self.assertEqual(len(imm_call["p_immediate"]["experience_items"]), 3)
        self.assertEqual(imm_call["p_immediate"]["experience_workplace"], "Gia sư tự do Quận 5")
        self.assertIn("CLB CNTT", imm_call["p_immediate"]["experience_summary"])
        self.assertIn("Trung tâm A+", imm_call["p_immediate"]["experience_summary"])

        # 3. Moderated Step 2 save ('teaching_proof', CCCD full name, group, institution, academic details)
        staged_teach = self._seed_staged_credential(
            "teaching_proof",
            path=f"{OWNER_ID}/staging/2/teaching_proof/cert.pdf",
            file_name="cert.pdf",
        )
        save_mod = await self.local.post(
            "/api/tutors/me/profile/save",
            headers={"Authorization": "Bearer owner"},
            json={
                "operation_id": str(uuid4()),
                "reviewed_changes": {
                    "revision_kind": "combined",
                    "proposed_declared_full_name": "Nguyễn Thúy Hiền (Cập nhật CCCD)",
                    "proposed_applicant_group": "professional",
                    "proposed_institution": "ĐH KHTN - ĐHQG TP.HCM",
                    "proposed_academic_details": "Cử nhân CNTT + Chứng chỉ IELTS 7.5",
                },
                "new_credentials": [staged_teach],
            },
        )
        self.assertEqual(save_mod.status_code, 200, save_mod.text)
        mod_call = next(body for fn, body in reversed(self.rpc_calls) if fn == "save_tutor_profile_changes")
        self.assertIsNone(mod_call["p_immediate"])
        self.assertTrue(mod_call["p_revision"]["moderated_only"])
        self.assertEqual(mod_call["p_credentials"][0]["category"], "teaching_proof")

        # 4. Admin revision detail for moderated_only revision detects moderated changes only
        self.revisions.append(
            {
                "id": str(REV_ID),
                "tutor_profile_id": str(PROFILE_ID),
                "account_id": str(OWNER_ID),
                "revision_kind": "combined",
                "moderated_only": True,
                "review_version": 1,
                "proposed_applicant_group": "professional",
                "proposed_declared_full_name": "Nguyễn Thúy Hiền (Cập nhật CCCD)",
                "proposed_institution": "ĐH KHTN - ĐHQG TP.HCM",
                "proposed_academic_details": "Cử nhân CNTT + Chứng chỉ IELTS 7.5",
                "proposed_subjects": ["Toán"],
                "proposed_grade_levels": ["grade_10"],
                "proposed_bio": "Gia sư Toán tận tâm, hệ thống kiến thức vững chắc.",
                "proposed_teaching_methods": "Giảng giải từ nền tảng, luyện đề theo chuyên đề.",
                "proposed_strengths": "",
                "proposed_has_experience": False,
                "status": "pending",
                "created_at": NOW_ISO,
                "updated_at": NOW_ISO,
            }
        )
        detail_res = await self.local.get(
            f"/api/tutors/admin/revisions/{REV_ID}",
            headers={"Authorization": "Bearer admin"},
        )
        self.assertEqual(detail_res.status_code, 200, detail_res.text)
        changed = detail_res.json()["changed_fields"]
        self.assertIn("declared_full_name", changed)
        self.assertIn("applicant_group", changed)
        self.assertIn("institution", changed)
        self.assertIn("academic_details", changed)
        self.assertNotIn("subjects", changed)

    async def test_legacy_experience_normalization_across_endpoints_and_cv_bullets(self):
        self._seed_verified_profile(tutor_mode=True)
        long_summary = ("Kinh nghiệm luyện thi Toán ĐH " * 70).strip()  # > 1800 chars
        self.assertGreater(len(long_summary), 1800)
        self.profiles[0]["approved_has_experience"] = True
        self.profiles[0]["approved_experience_items"] = []
        self.profiles[0]["approved_experience_workplace"] = None
        self.profiles[0]["approved_experience_period"] = ""
        self.profiles[0]["approved_experience_summary"] = long_summary
        self.applications.append(
            {
                "id": str(APP_ID),
                "application_code": "APP-20261216-LEG01",
                "account_id": str(OWNER_ID),
                "declared_full_name": "Nguyễn Thúy Hiền",
                "application_phone": "0348167447",
                "application_email": "hien@example.test",
                "gender": None,
                "applicant_group": "student",
                "institution": "ĐH KHTN TP.HCM",
                "academic_details": "Sinh viên năm 3 CNTT",
                "proposed_subjects": ["Toán"],
                "proposed_grade_levels": ["grade_10"],
                "teaching_formats": ["online"],
                "teaching_areas": [],
                "bio": self.profiles[0]["approved_bio"],
                "teaching_methods": self.profiles[0]["approved_teaching_methods"],
                "strengths": "",
                "has_experience": True,
                "experience_workplace": None,
                "experience_period": "",
                "experience_summary": long_summary,
                "status": "approved",
                "review_version": 1,
                "created_at": NOW_ISO,
                "updated_at": NOW_ISO,
            }
        )
        self.revisions.append(
            {
                "id": str(REV_ID),
                "tutor_profile_id": str(PROFILE_ID),
                "account_id": str(OWNER_ID),
                "revision_kind": "profile_update",
                "moderated_only": True,
                "review_version": 1,
                "proposed_institution": "ĐH KHTN TP.HCM",
                "proposed_subjects": ["Toán"],
                "proposed_grade_levels": ["grade_10"],
                "proposed_bio": self.profiles[0]["approved_bio"],
                "proposed_teaching_methods": self.profiles[0]["approved_teaching_methods"],
                "proposed_strengths": "",
                "proposed_has_experience": False,
                "status": "pending",
                "created_at": NOW_ISO,
                "updated_at": NOW_ISO,
            }
        )

        # 1. GET /api/tutors/me/profile normalizes legacy item cleanly
        me_res = await self.local.get("/api/tutors/me/profile", headers={"Authorization": "Bearer owner"})
        self.assertEqual(me_res.status_code, 200, me_res.text)
        me_items = me_res.json()["profile"]["approved_experience_items"]
        self.assertEqual(len(me_items), 1)
        self.assertEqual(me_items[0]["workplace"], "Kinh nghiệm giảng dạy")
        self.assertEqual(me_items[0]["period"], "Đã kê khai")
        self.assertLessEqual(len(me_items[0]["summary"]), 500)

        # 2. POST /api/tutors/me/profile/save accepts Step 1 immediate multi-item save and uses "\n• " bullet formatting
        save_res = await self.local.post(
            "/api/tutors/me/profile/save",
            headers={"Authorization": "Bearer owner"},
            json={
                "operation_id": str(uuid4()),
                "immediate_changes": {
                    "has_experience": True,
                    "experience_items": [
                        {"workplace": "CLB Toán", "period": "2023 - 2024", "summary": "Ôn HSG"},
                        {"workplace": "Trung tâm B", "period": "2024 - nay", "summary": "Dạy Toán 9"},
                    ],
                },
            },
        )
        self.assertEqual(save_res.status_code, 200, save_res.text)
        rpc_body = next(b for fn, b in reversed(self.rpc_calls) if fn == "save_tutor_profile_changes")
        self.assertEqual(rpc_body["p_immediate"]["experience_workplace"], "CLB Toán")
        self.assertIn("\n• Trung tâm B (2024 - nay): Dạy Toán 9", rpc_body["p_immediate"]["experience_summary"])

        # Verify build_tutor_cv_card joins bullet-only summary cleanly with newline
        cv_card = build_tutor_cv_card(
            display_name="Nguyễn Thúy Hiền",
            avatar_url="",
            record={
                **self.profiles[0],
                "approved_has_experience": True,
                "approved_experience_workplace": "CLB Toán",
                "approved_experience_period": "2023 - 2024",
                "approved_experience_summary": "• Trung tâm B (2024 - nay): Dạy Toán 9",
            },
            source_context="profile_edit",
        )
        self.assertEqual(
            cv_card.experience_summary,
            "CLB Toán · 2023 - 2024\n• Trung tâm B (2024 - nay): Dạy Toán 9",
        )

        # 3. Verification status, Admin revision detail & Admin profile queue all succeed
        vs_res = await self.local.get("/api/tutors/verification-status", headers={"Authorization": "Bearer owner"})
        self.assertEqual(vs_res.status_code, 200, vs_res.text)
        self.assertEqual(vs_res.json()["tutor_profile"]["approved_experience_items"][0]["workplace"], "Kinh nghiệm giảng dạy")

        rev_detail_res = await self.local.get(
            f"/api/tutors/admin/revisions/{REV_ID}",
            headers={"Authorization": "Bearer admin"},
        )
        self.assertEqual(rev_detail_res.status_code, 200, rev_detail_res.text)
        self.assertEqual(
            rev_detail_res.json()["approved_profile"]["approved_experience_items"][0]["workplace"],
            "Kinh nghiệm giảng dạy",
        )

        queue_res = await self.local.get(
            "/api/tutors/admin/queue?kind=profile",
            headers={"Authorization": "Bearer admin"},
        )
        self.assertEqual(queue_res.status_code, 200, queue_res.text)
        self.assertEqual(len(queue_res.json()["suspended_profiles"]), 1)
        self.assertEqual(
            queue_res.json()["suspended_profiles"][0]["approved_experience_items"][0]["workplace"],
            "Kinh nghiệm giảng dạy",
        )

    async def test_server_overrides_forged_moderated_only_and_rejects_empty_or_whitespace_payloads(self):
        self._seed_verified_profile(tutor_mode=True)

        # Client tries to forge moderated_only=False on Step 2-only payload -> server forces True
        res = await self.local.post(
            "/api/tutors/me/profile/save",
            headers={"Authorization": "Bearer owner"},
            json={
                "operation_id": str(uuid4()),
                "reviewed_changes": {
                    "revision_kind": "profile_update",
                    "moderated_only": False,
                    "proposed_institution": "ĐH Bách khoa TP.HCM",
                },
            },
        )
        self.assertEqual(res.status_code, 200, res.text)
        rpc_body = next(b for fn, b in reversed(self.rpc_calls) if fn == "save_tutor_profile_changes")
        self.assertIs(rpc_body["p_revision"]["moderated_only"], True)

        # {"immediate_changes": {"bio": null}} normalizes to empty -> 422
        empty_res = await self.local.post(
            "/api/tutors/me/profile/save",
            headers={"Authorization": "Bearer owner"},
            json={
                "operation_id": str(uuid4()),
                "immediate_changes": {"bio": None},
            },
        )
        self.assertEqual(empty_res.status_code, 422, empty_res.text)
        self.assertIn("Chưa có thay đổi nào để lưu.", json.dumps(empty_res.json(), ensure_ascii=False))

        # Whitespace-only proposed_institution -> 422 Pydantic validation error
        ws_res = await self.local.post(
            "/api/tutors/me/profile/save",
            headers={"Authorization": "Bearer owner"},
            json={
                "operation_id": str(uuid4()),
                "reviewed_changes": {
                    "revision_kind": "profile_update",
                    "proposed_institution": "   ",
                },
            },
        )
        self.assertEqual(ws_res.status_code, 422, ws_res.text)

        # Mixed payload with null immediate flags -> p_immediate must remain None (immediate_applied=False)
        null_imm_res = await self.local.post(
            "/api/tutors/me/profile/save",
            headers={"Authorization": "Bearer owner"},
            json={
                "operation_id": str(uuid4()),
                "immediate_changes": {"is_public": None},
                "reviewed_changes": {
                    "revision_kind": "profile_update",
                    "proposed_institution": "ĐH Khoa học Xã hội & Nhân văn TP.HCM",
                },
            },
        )
        self.assertEqual(null_imm_res.status_code, 200, null_imm_res.text)
        self.assertFalse(null_imm_res.json()["immediate_applied"])
        null_imm_rpc = next(b for fn, b in reversed(self.rpc_calls) if fn == "save_tutor_profile_changes")
        self.assertIsNone(null_imm_rpc["p_immediate"])

    async def test_get_my_tutor_profile_fails_closed_on_subquery_errors_and_loads_beyond_25_revisions(self):
        self._seed_verified_profile(tutor_mode=True)
        self.profiles[0]["declared_full_name"] = None

        # Fail closed when tutor_applications fails
        self.fail_paths["/rest/v1/tutor_applications"] = 500
        app_err = await self.local.get("/api/tutors/me/profile", headers={"Authorization": "Bearer owner"})
        self.assertEqual(app_err.status_code, 503, app_err.text)
        self.fail_paths.pop("/rest/v1/tutor_applications", None)

        # Fail closed when tutor_credentials fails
        self.fail_paths["/rest/v1/tutor_credentials"] = 500
        cred_err = await self.local.get("/api/tutors/me/profile", headers={"Authorization": "Bearer owner"})
        self.assertEqual(cred_err.status_code, 503, cred_err.text)
        self.fail_paths.pop("/rest/v1/tutor_credentials", None)

        # Seed 27 revisions with an approved revision beyond position 25; verify no limit=25 truncation
        for idx in range(26):
            self.revisions.append(
                {
                    "id": str(uuid4()),
                    "tutor_profile_id": str(PROFILE_ID),
                    "account_id": str(OWNER_ID),
                    "revision_kind": "profile_update",
                    "moderated_only": True,
                    "review_version": idx + 1,
                    "proposed_subjects": ["Toán"],
                    "proposed_grade_levels": ["grade_10"],
                    "proposed_bio": self.profiles[0]["approved_bio"],
                    "proposed_teaching_methods": self.profiles[0]["approved_teaching_methods"],
                    "proposed_strengths": "",
                    "proposed_has_experience": False,
                    "status": "rejected",
                    "created_at": NOW_ISO,
                    "updated_at": NOW_ISO,
                }
            )
        older_approved_id = str(uuid4())
        self.revisions.append(
            {
                "id": older_approved_id,
                "tutor_profile_id": str(PROFILE_ID),
                "account_id": str(OWNER_ID),
                "revision_kind": "profile_update",
                "moderated_only": True,
                "review_version": 99,
                "proposed_declared_full_name": "Nguyễn Thúy Hiền (Approved #27)",
                "proposed_subjects": ["Toán"],
                "proposed_grade_levels": ["grade_10"],
                "proposed_bio": self.profiles[0]["approved_bio"],
                "proposed_teaching_methods": self.profiles[0]["approved_teaching_methods"],
                "proposed_strengths": "",
                "proposed_has_experience": False,
                "status": "approved",
                "created_at": NOW_ISO,
                "updated_at": NOW_ISO,
            }
        )
        me_res = await self.local.get("/api/tutors/me/profile", headers={"Authorization": "Bearer owner"})
        self.assertEqual(me_res.status_code, 200, me_res.text)
        rev_req = next(r for r in reversed(self.requests) if r.url.path == "/rest/v1/tutor_profile_revisions")
        self.assertIsNone(rev_req.url.params.get("limit"))
        self.assertEqual(me_res.json()["declared_full_name"], "Nguyễn Thúy Hiền (Approved #27)")



