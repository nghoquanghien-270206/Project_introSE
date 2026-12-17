"""Tests for UC-22 Admin disputes, standalone exception/deposit review, 22-A3 lock & manual proof completion."""

import json
import sys
import unittest
from pathlib import Path
from uuid import UUID

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app  # noqa: E402

ADMIN_ID = UUID("00000000-0000-4000-8000-000000000001")
LEARNER_ID = UUID("00000000-0000-4000-8000-000000000002")
TUTOR_ID = UUID("00000000-0000-4000-8000-000000000005")
TUTOR_PROFILE_ID = UUID("11111111-1111-4111-8111-000000000005")
REFERRAL_ID = UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")
TKT_ID = UUID("cccccccc-cccc-4ccc-8ccc-cccccccccccc")
DR_ID = UUID("dddddddd-dddd-4ddd-8ddd-dddddddddddd")
LED_ID = UUID("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee")
PAY_ID = UUID("ffffffff-ffff-4fff-8fff-ffffffffffff")
TPA_ID = UUID("99999999-9999-4999-8999-999999999999")
REQ_ID = UUID("a1b2c3d4-1111-4111-8111-111111111111")


class AdminDisputesTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.is_admin = True
        self.caller_role = "admin"  # "admin" | "learner" | "tutor"
        self.ticket_status = "open"
        self.ticket_opened_by = TUTOR_ID
        self.dr_status = "rejected"
        self.suspension_referral: dict | None = None
        self.payout_accounts: list[dict] = []
        self.dispositions: list[dict] = []
        self.last_resolve_args: dict | None = None
        self.last_manual_tutor_id: str | None = str(TUTOR_ID)
        self.user_notifications: list[dict] = []
        self.referral_query_headers: list[dict[str, str]] = []
        self.supa = httpx.AsyncClient(
            base_url="https://supabase.example.test",
            transport=httpx.MockTransport(self._mock_supabase),
        )
        app.state.supabase = self.supa
        app.state.supabase_privileged = self.supa
        self.client = httpx.AsyncClient(
            base_url="http://fastapi.test",
            transport=httpx.ASGITransport(app=app),
        )
        self.addAsyncCleanup(self.client.aclose)
        self.addAsyncCleanup(self.supa.aclose)

    def _mock_supabase(self, req: httpx.Request) -> httpx.Response:
        path = req.url.path
        if self.caller_role == "learner":
            uid = str(LEARNER_ID)
            is_admin = False
            is_tutor = False
            active_role = "learner"
        elif self.caller_role == "tutor":
            uid = str(TUTOR_ID)
            is_admin = False
            is_tutor = True
            active_role = "tutor"
        else:
            uid = str(ADMIN_ID if self.is_admin else TUTOR_ID)
            is_admin = self.is_admin
            is_tutor = not self.is_admin
            active_role = "learner" if self.is_admin else "tutor"
        if path == "/auth/v1/user":
            return httpx.Response(200, json={"id": uid, "email": "admin@test.local", "email_confirmed_at": "2026-11-20T00:00:00Z"})
        if path == "/rest/v1/profiles":
            id_filter = req.url.params.get("id") or ""
            if id_filter.startswith("in.(") and str(TUTOR_ID) in id_filter:
                return httpx.Response(200, json=[{
                    "id": str(TUTOR_ID),
                    "display_name": "Gia sư Minh Quân",
                }])
            return httpx.Response(200, json=[{
                "id": uid, "display_name": "Admin", "contact_phone": "", "avatar_url": "",
                "is_parent": True, "is_tutor": is_tutor, "is_admin": is_admin,
                "active_role": active_role,
            }])
        if path == "/rest/v1/support_tickets":
            return httpx.Response(200, json=[{
                "id": str(TKT_ID), "engagement_id": "eng-1", "opened_by": str(self.ticket_opened_by),
                "category": "insurance", "description": "Stop class", "status": self.ticket_status,
                "created_at": "2026-12-10T00:00:00Z",
            }])
        if path == "/rest/v1/class_engagements":
            return httpx.Response(200, json=[{
                "id": "eng-1",
                "tuition_request_id": str(REQ_ID),
                "tutor_id": str(TUTOR_ID),
                "learner_id": str(LEARNER_ID),
                "status": "disputed",
                "monthly_tuition_vnd": 2_400_000,
                "fee_due_vnd": 720_000,
            }])
        if path == "/rest/v1/tuition_requests":
            return httpx.Response(200, json=[{
                "id": str(REQ_ID),
                "title": "Toán lớp 9 · Quận 1",
                "status": "assigned",
            }])
        if path == "/rest/v1/tutor_suspension_referrals":
            self.referral_query_headers.append(dict(req.headers))
            return httpx.Response(200, json=[self.suspension_referral] if self.suspension_referral else [])
        if path == "/rest/v1/insurance_claims":
            return httpx.Response(200, json=[{"id": "cl-1", "ticket_id": str(TKT_ID), "calculated_refund_vnd": 613_000}])
        if path == "/rest/v1/payment_ledger":
            return httpx.Response(200, json=[{
                "id": str(LED_ID), "obligation_id": "ob-1", "amount_received_vnd": 960_000,
                "provider_transaction_id": "SEPAY-TX-998877",
                "status": "exception", "exception_reason": "late", "created_at": "2026-12-10T00:00:00Z",
            }])
        if path == "/rest/v1/payment_obligations":
            return httpx.Response(200, json=[{"id": "ob-1", "engagement_id": "eng-1", "kind": "prepaid_fee", "amount_due_vnd": 960_000, "status": "exception", "open_due_at": "2026-12-02T00:00:00Z"}])
        if path == "/rest/v1/deposit_refunds":
            return httpx.Response(200, json=[{
                "id": str(DR_ID), "engagement_id": "eng-1", "approved_amount_vnd": 100_000,
                "payout_account_id": str(TPA_ID),
                "status": self.dr_status, "payout_destination_ref": "VCB ****5678", "created_at": "2026-12-10T00:00:00Z",
            }])
        if path == "/rest/v1/tutor_payout_accounts":
            return httpx.Response(200, json=self.payout_accounts)
        if path == "/rest/v1/payment_exception_dispositions":
            return httpx.Response(200, json=self.dispositions)
        if path == "/rest/v1/rpc/record_arbitration_decision":
            args = json.loads(req.content)
            if self.ticket_status in ("resolved", "closed"):
                return httpx.Response(409, json={"message": "22-A3: Ticket already resolved or closed"})
            self.ticket_status = "closed" if args["p_action"] == "reject" else ("awaiting_evidence" if args["p_action"] == "request_clarification" else "resolved")
            next_eng = (
                "assigned"
                if args["p_action"] in ("reject", "accept_late_reinstatement")
                else ("disputed" if args["p_action"] == "request_clarification" else "cancelled")
            )
            return httpx.Response(200, json={"ticket_id": str(TKT_ID), "decision_id": "dec-1", "payout_id": None if args["p_action"] in ("reject", "no_payout", "request_clarification") else str(PAY_ID), "ticket_status": self.ticket_status, "engagement_status": next_eng, "deduplicated": False})
        if path == "/rest/v1/rpc/review_deposit_refund":
            args = json.loads(req.content)
            if args["p_action"] == "reverse_forfeiture" and self.dr_status == "rejected":
                self.dr_status = "approved"
                return httpx.Response(200, json={"deposit_refund_id": str(DR_ID), "status": "approved", "deduplicated": False})
            return httpx.Response(409, json={"message": "Already authorized"})
        if path == "/rest/v1/rpc/resolve_payment_exception":
            args = json.loads(req.content)
            self.last_resolve_args = args
            if args["p_disposition"] == "reinstate_with_learner_consent" and not args["p_learner_consent"]:
                return httpx.Response(422, json={"message": "18-A6: Explicit Learner consent required"})
            return httpx.Response(200, json={"disposition_id": "disp-1", "status": "approved", "engagement_id": "eng-1", "deduplicated": False})
        if path == "/rest/v1/rpc/reopen_engagement_recruitment":
            args = json.loads(req.content)
            return httpx.Response(200, json={"engagement_id": args["p_engagement_id"], "status": "available"})
        if path == "/rest/v1/rpc/complete_manual_disbursement":
            args = json.loads(req.content)
            if not args["p_transfer_reference"] or not args["p_proof_storage_path"]:
                return httpx.Response(422, json={"message": "Proof and reference required"})
            resp = {"kind": args["p_kind"], "record_id": args["p_record_id"], "status": "completed", "deduplicated": False}
            if self.last_manual_tutor_id:
                resp["tutor_id"] = self.last_manual_tutor_id
            return httpx.Response(200, json=resp)
        if path == "/rest/v1/email_notifications":
            return httpx.Response(201, json=[])
        if path == "/rest/v1/user_notifications" and req.method == "POST":
            body = json.loads(req.content)
            row = {"id": f"notif-{len(self.user_notifications) + 1}", **body}
            self.user_notifications.append(row)
            return httpx.Response(201, json=[row])
        return httpx.Response(200, json=[])

    async def test_non_admin_forbidden(self):
        self.is_admin = False
        r = await self.client.get("/api/admin/disputes", headers={"Authorization": "Bearer tok"})
        self.assertEqual(r.status_code, 403)
        r_tx = await self.client.get("/api/admin/transactions", headers={"Authorization": "Bearer tok"})
        self.assertEqual(r_tx.status_code, 403)

    async def test_unified_queue_transactions_monitor_and_22a3_reject_lock(self):
        q = await self.client.get("/api/admin/disputes", headers={"Authorization": "Bearer tok"})
        self.assertEqual(q.status_code, 200)
        kinds = {i["item_kind"] for i in q.json()["items"]}
        self.assertEqual(kinds, {"ticket", "payment_exception", "deposit_refund"})

        tx_mon = await self.client.get("/api/admin/transactions", headers={"Authorization": "Bearer tok"})
        self.assertEqual(tx_mon.status_code, 200)
        self.assertGreaterEqual(tx_mon.json()["total"], 1)

        # Admin 1 rejects ticket -> moves ticket to closed; Admin 2 concurrent decision gets 409!
        d1 = await self.client.post(
            f"/api/admin/disputes/{TKT_ID}/decisions",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": "11111111-1111-4111-8111-111111111111", "action": "reject", "participant_reason": "Ngoai pham vi"},
        )
        self.assertEqual(d1.status_code, 201)
        d2 = await self.client.post(
            f"/api/admin/disputes/{TKT_ID}/decisions",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": "22222222-2222-4222-8222-222222222222", "action": "no_payout", "participant_reason": "Concurrent"},
        )
        self.assertEqual(d2.status_code, 409)

    async def test_standalone_deposit_forfeiture_reversal_and_late_exception_and_manual_proof(self):
        # 22-R2 reverse forfeiture once
        rev = await self.client.post(
            f"/api/admin/deposit-refunds/{DR_ID}/review",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": "33333333-3333-4333-8333-333333333333", "action": "reverse_forfeiture", "participant_reason": "Loi phia nguoi hoc"},
        )
        self.assertEqual(rev.status_code, 200)
        self.assertEqual(rev.json()["status"], "approved")

        # 18-A6 reinstatement without Learner consent -> rejected 422; unapplied refund -> approved
        bad_late = await self.client.post(
            f"/api/admin/payment-exceptions/{LED_ID}/resolve",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": "44444444-4444-4444-8444-444444444444", "disposition": "reinstate_with_learner_consent", "participant_reason": "Xin phuc hoi", "learner_consent": False},
        )
        self.assertEqual(bad_late.status_code, 422)

        ok_late = await self.client.post(
            f"/api/admin/payment-exceptions/{LED_ID}/resolve",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": "55555555-5555-4555-8555-555555555555", "disposition": "refund_unapplied_transfer", "participant_reason": "Hoan tien tre", "approved_refund_vnd": 960_000},
        )
        self.assertEqual(ok_late.status_code, 200)

        # Manual payout rejects URL path for proof_storage_path (422), accepts private storage path
        bad_comp = await self.client.post(
            f"/api/admin/payouts/payment_exception/{PAY_ID}/complete",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": "66666666-6666-4666-8666-666666666666", "transfer_reference": "FT-001", "proof_storage_path": "https://public/x.png"},
        )
        self.assertEqual(bad_comp.status_code, 422)

        ok_comp = await self.client.post(
            f"/api/admin/payouts/deposit_refund/{DR_ID}/complete",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": "77777777-7777-4777-8777-777777777777", "transfer_reference": "FT-DEP-001", "proof_storage_path": f"{ADMIN_ID}/proof.png"},
        )
        self.assertEqual(ok_comp.status_code, 200)
        self.assertEqual(ok_comp.json()["status"], "completed")

    async def test_dispute_detail_returns_null_suspension_referral_when_unreferred(self):
        r = await self.client.get(f"/api/admin/disputes/{TKT_ID}", headers={"Authorization": "Bearer admin-jwt"})
        self.assertEqual(r.status_code, 200)
        body = r.json()
        self.assertIsNone(body["suspension_referral"])
        self.assertEqual(body["engagement"]["tutor_id"], str(TUTOR_ID))
        self.assertEqual(len(self.referral_query_headers), 1)
        self.assertEqual(self.referral_query_headers[0].get("authorization"), "Bearer admin-jwt")

    async def test_dispute_detail_returns_suspension_referral_summary_when_present(self):
        self.suspension_referral = {
            "id": str(REFERRAL_ID),
            "tutor_profile_id": str(TUTOR_PROFILE_ID),
            "account_id": str(TUTOR_ID),
            "source_ticket_id": str(TKT_ID),
            "reason_summary": "Gia su thu phi ngoai hop dong va tu y nghi day khong bao truoc.",
            "status": "pending",
            "referred_by": str(ADMIN_ID),
            "referred_at": "2026-12-05T10:00:00Z",
            "decided_at": None,
            "decision_note": None,
            "review_version": 1,
            "last_decision_op_id": None,
        }
        r = await self.client.get(f"/api/admin/disputes/{TKT_ID}", headers={"Authorization": "Bearer admin-jwt"})
        self.assertEqual(r.status_code, 200)
        summary = r.json()["suspension_referral"]
        self.assertEqual(
            summary,
            {
                "id": str(REFERRAL_ID),
                "tutor_profile_id": str(TUTOR_PROFILE_ID),
                "account_id": str(TUTOR_ID),
                "source_ticket_id": str(TKT_ID),
                "reason_summary": "Gia su thu phi ngoai hop dong va tu y nghi day khong bao truoc.",
                "status": "pending",
                "referred_at": "2026-12-05T10:00:00Z",
                "decided_at": None,
                "decision_note": None,
                "review_version": 1,
            },
        )
        self.assertEqual(self.referral_query_headers[-1].get("authorization"), "Bearer admin-jwt")

    async def test_dispute_detail_rejects_non_admin_with_403(self):
        self.is_admin = False
        r = await self.client.get(f"/api/admin/disputes/{TKT_ID}", headers={"Authorization": "Bearer learner-jwt"})
        self.assertEqual(r.status_code, 403)

    async def test_admin_refund_views_expose_unmasked_tutor_bank_account(self):
        self.payout_accounts = [
            {
                "id": str(TPA_ID),
                "account_id": str(TUTOR_ID),
                "bank_code": "970436",
                "bank_name": "Vietcombank",
                "account_number_last4": "5678",
                "account_number_ref": "0071001235678",
                "account_holder_name": "NGUYEN GIA SU",
                "verification_status": "verified",
                "is_default": True,
                "is_active": True,
            }
        ]

        tx_res = await self.client.get("/api/admin/transactions", headers={"Authorization": "Bearer admin-jwt"})
        self.assertEqual(tx_res.status_code, 200)
        dr_tx = [item for item in tx_res.json()["items"] if item["record_kind"] == "deposit_refund"][0]
        self.assertIn("0071001235678", dr_tx["destination_ref"])
        self.assertIn("NGUYEN GIA SU", dr_tx["destination_ref"])
        self.assertEqual(dr_tx["destination_account"]["account_number_ref"], "0071001235678")

        q_res = await self.client.get("/api/admin/disputes", headers={"Authorization": "Bearer admin-jwt"})
        self.assertEqual(q_res.status_code, 200)
        dr_q = [item for item in q_res.json()["items"] if item["item_kind"] == "deposit_refund"][0]
        self.assertIn("0071001235678", dr_q["summary"])

        for endpoint in (
            f"/api/admin/disputes/{TKT_ID}",
            f"/api/admin/deposit-refunds/{DR_ID}",
            f"/api/admin/payment-exceptions/{LED_ID}",
        ):
            res = await self.client.get(endpoint, headers={"Authorization": "Bearer admin-jwt"})
            self.assertEqual(res.status_code, 200)
            body = res.json()
            self.assertEqual(body["target_payout_account"]["account_number_ref"], "0071001235678")
            self.assertEqual(body["target_payout_account"]["account_holder_name"], "NGUYEN GIA SU")
            self.assertEqual(body["verified_payout_accounts"][0]["account_number_ref"], "0071001235678")

        # Even while a Tutor's active payout account is still pending verification, Admin sees unmasked target details
        self.payout_accounts[0]["verification_status"] = "pending"
        pending_res = await self.client.get(f"/api/admin/disputes/{TKT_ID}", headers={"Authorization": "Bearer admin-jwt"})
        self.assertEqual(pending_res.status_code, 200)
        pending_body = pending_res.json()
        self.assertEqual(pending_body["verified_payout_accounts"], [])
        self.assertEqual(pending_body["target_payout_account"]["account_number_ref"], "0071001235678")
        self.assertEqual(pending_body["target_payout_account"]["verification_status"], "pending")

    async def test_arbitration_decision_notifies_both_tutor_and_learner_with_role_isolation(self):
        self.ticket_status = "open"
        self.ticket_opened_by = LEARNER_ID
        res = await self.client.post(
            f"/api/admin/disputes/{TKT_ID}/decisions",
            headers={"Authorization": "Bearer admin-jwt"},
            json={
                "operation_id": "55555555-5555-4555-8555-555555555555",
                "action": "approve_deposit_refund",
                "participant_reason": "Phụ huynh xin dừng lớp trước khi học chính thức.",
            },
        )
        self.assertEqual(res.status_code, 201)
        by_recipient = {n["recipient_id"]: n for n in self.user_notifications}
        self.assertIn(str(TUTOR_ID), by_recipient)
        self.assertIn(str(LEARNER_ID), by_recipient)
        self.assertEqual(by_recipient[str(TUTOR_ID)]["target_area"], "tutor")
        self.assertEqual(by_recipient[str(LEARNER_ID)]["target_area"], "learner")
        self.assertEqual(by_recipient[str(LEARNER_ID)]["action_href"], "/bookings")
        learner_text = f"{by_recipient[str(LEARNER_ID)]['title']} {by_recipient[str(LEARNER_ID)]['body']}".lower()
        self.assertNotIn("cọc", learner_text)
        self.assertNotIn("môi giới", learner_text)

    async def test_insurance_clarification_skips_learner_and_support_get_hides_insurance_claim_from_learner(self):
        self.ticket_status = "open"
        clar = await self.client.post(
            f"/api/admin/disputes/{TKT_ID}/decisions",
            headers={"Authorization": "Bearer admin-jwt"},
            json={
                "operation_id": "77777777-7777-4777-8777-777777777777",
                "action": "request_clarification",
                "participant_reason": "Vui lòng bổ sung chứng từ buổi dạy đầu tiên.",
            },
        )
        self.assertEqual(clar.status_code, 201)
        notified_ids = {n["recipient_id"] for n in self.user_notifications}
        self.assertEqual(notified_ids, {str(TUTOR_ID)})

        # Learner GET /api/support/tickets/{id} withholds insurance_claim (NFR-11)
        self.caller_role = "learner"
        learner_res = await self.client.get(f"/api/support/tickets/{TKT_ID}", headers={"Authorization": "Bearer lrn-jwt"})
        self.assertEqual(learner_res.status_code, 200)
        self.assertIsNone(learner_res.json()["insurance_claim"])

        # Tutor GET /api/support/tickets/{id} receives insurance_claim
        self.caller_role = "tutor"
        tutor_res = await self.client.get(f"/api/support/tickets/{TKT_ID}", headers={"Authorization": "Bearer tut-jwt"})
        self.assertEqual(tutor_res.status_code, 200)
        self.assertIsNotNone(tutor_res.json()["insurance_claim"])

    async def test_manual_payout_complete_without_tutor_id_skips_admin_fallback_and_ticket_detail_returns_dispositions(self):
        self.last_manual_tutor_id = None
        comp = await self.client.post(
            f"/api/admin/payouts/payment_exception/{PAY_ID}/complete",
            headers={"Authorization": "Bearer admin-jwt"},
            json={
                "operation_id": "88888888-8888-4888-8888-888888888888",
                "transfer_reference": "FT-NO-ADMIN-FALLBACK",
                "proof_storage_path": f"{ADMIN_ID}/proof.png",
            },
        )
        self.assertEqual(comp.status_code, 200)
        self.assertEqual(self.user_notifications, [])

        self.dispositions = [
            {
                "id": "disp-tkt-1",
                "ledger_id": str(LED_ID),
                "engagement_id": "eng-1",
                "disposition": "refund_unapplied_transfer",
                "status": "approved",
                "approved_refund_vnd": 960_000,
                "payout_account_id": str(TPA_ID),
            }
        ]
        det = await self.client.get(f"/api/admin/disputes/{TKT_ID}", headers={"Authorization": "Bearer admin-jwt"})
        self.assertEqual(det.status_code, 200)
        self.assertEqual(len(det.json()["payment_exception_dispositions"]), 1)
        self.assertEqual(det.json()["payment_exception_dispositions"][0]["id"], "disp-tkt-1")

    async def test_admin_transactions_sync_disposed_payment_exception_and_reopen_access(self):
        self.dispositions = [
            {
                "id": "disp-1",
                "ledger_id": str(LED_ID),
                "disposition": "refund_unapplied_transfer",
                "status": "completed",
                "approved_refund_vnd": 960_000,
                "completed_at": "2026-12-07T10:00:00Z",
            }
        ]
        tx_res = await self.client.get("/api/admin/transactions", headers={"Authorization": "Bearer admin-jwt"})
        self.assertEqual(tx_res.status_code, 200)
        ob_item = [item for item in tx_res.json()["items"] if item["record_kind"] == "obligation"][0]
        self.assertEqual(ob_item["status"], "completed")
        self.assertEqual(ob_item["exception_disposition"]["id"], "disp-1")
        self.assertEqual(ob_item["exception_disposition"]["status"], "completed")

        # Resolve exception forwards p_learner_reopen_consent
        res_exc = await self.client.post(
            f"/api/admin/payment-exceptions/{LED_ID}/resolve",
            headers={"Authorization": "Bearer admin-jwt"},
            json={
                "operation_id": "55555555-5555-4555-8555-555555555556",
                "disposition": "apply_or_close_no_refund",
                "participant_reason": "Đã xử lý ngoại lệ và mở lại theo xác nhận phụ huynh.",
                "learner_reopen_consent": True,
            },
        )
        self.assertEqual(res_exc.status_code, 200)
        self.assertIsNotNone(self.last_resolve_args)
        self.assertIs(self.last_resolve_args["p_learner_reopen_consent"], True)

        # POST /api/bookings/engagements/{id}/reopen succeeds for Admin and returns 403 for non-admin Tutor Mode
        reopen_admin = await self.client.post(
            f"/api/bookings/engagements/{DR_ID}/reopen",
            headers={"Authorization": "Bearer admin-jwt"},
            json={"operation_id": "55555555-5555-4555-8555-555555555557", "learner_consent": True},
        )
        self.assertEqual(reopen_admin.status_code, 200)
        self.assertEqual(reopen_admin.json()["status"], "available")

        self.is_admin = False
        reopen_tutor = await self.client.post(
            f"/api/bookings/engagements/{DR_ID}/reopen",
            headers={"Authorization": "Bearer tutor-jwt"},
            json={"operation_id": "55555555-5555-4555-8555-555555555558", "learner_consent": True},
        )
        self.assertEqual(reopen_tutor.status_code, 403)

    async def test_dispute_queue_enriches_class_and_payment_reference_for_search(self):
        res = await self.client.get(
            "/api/admin/disputes?search=SEPAY-TX-998877",
            headers={"Authorization": "Bearer admin-jwt"},
        )
        self.assertEqual(res.status_code, 200)
        items = res.json()["items"]
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["item_kind"], "payment_exception")
        self.assertEqual(items[0]["payment_reference"], "SEPAY-TX-998877")
        self.assertEqual(items[0]["class_title"], "Toán lớp 9 · Quận 1")
        self.assertEqual(items[0]["request_code"], "REQ-A1B2C3")
        self.assertEqual(items[0]["tutor_name"], "Gia sư Minh Quân")

        by_tutor = await self.client.get(
            "/api/admin/disputes?search=Minh Quân",
            headers={"Authorization": "Bearer admin-jwt"},
        )
        self.assertEqual(by_tutor.status_code, 200)
        self.assertGreaterEqual(len(by_tutor.json()["items"]), 1)

        by_class = await self.client.get(
            "/api/admin/disputes?search=Quận 1",
            headers={"Authorization": "Bearer admin-jwt"},
        )
        self.assertEqual(by_class.status_code, 200)
        self.assertGreaterEqual(len(by_class.json()["items"]), 1)


if __name__ == "__main__":
    unittest.main()
