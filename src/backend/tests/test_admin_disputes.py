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
TUTOR_ID = UUID("00000000-0000-4000-8000-000000000005")
TKT_ID = UUID("cccccccc-cccc-4ccc-8ccc-cccccccccccc")
DR_ID = UUID("dddddddd-dddd-4ddd-8ddd-dddddddddddd")
LED_ID = UUID("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee")
PAY_ID = UUID("ffffffff-ffff-4fff-8fff-ffffffffffff")


class AdminDisputesTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.is_admin = True
        self.ticket_status = "open"
        self.dr_status = "rejected"
        self.emails: list[dict] = []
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
        self.addAsyncCleanup(lambda: setattr(app.state, "supabase_privileged", None))

    def _mock_supabase(self, req: httpx.Request) -> httpx.Response:
        path = req.url.path
        uid = str(ADMIN_ID if self.is_admin else TUTOR_ID)
        if path == "/auth/v1/user":
            return httpx.Response(200, json={"id": uid, "email": "admin@test.local", "email_confirmed_at": "2026-11-20T00:00:00Z"})
        if path.startswith("/auth/v1/admin/users/"):
            return httpx.Response(200, json={"email": "tutor@example.test", "email_confirmed_at": "2026-11-20T00:00:00Z"})
        if path == "/rest/v1/profiles":
            return httpx.Response(200, json=[{
                "id": uid, "display_name": "Admin", "contact_phone": "", "avatar_url": "",
                "is_parent": True, "is_tutor": not self.is_admin, "is_admin": self.is_admin,
                "active_role": "learner" if self.is_admin else "tutor",
            }])
        if path == "/rest/v1/support_tickets":
            return httpx.Response(200, json=[{
                "id": str(TKT_ID), "engagement_id": "eng-1", "opened_by": str(TUTOR_ID),
                "category": "insurance", "description": "Stop class", "status": self.ticket_status,
                "created_at": "2026-12-10T00:00:00Z",
            }])
        if path == "/rest/v1/insurance_claims":
            return httpx.Response(200, json=[{"id": "cl-1", "ticket_id": str(TKT_ID), "calculated_refund_vnd": 613_000}])
        if path == "/rest/v1/payment_ledger":
            return httpx.Response(200, json=[{
                "id": str(LED_ID), "obligation_id": "ob-1", "amount_received_vnd": 960_000,
                "status": "exception", "exception_reason": "late", "created_at": "2026-12-10T00:00:00Z",
            }])
        if path == "/rest/v1/payment_obligations":
            return httpx.Response(200, json=[{"id": "ob-1", "engagement_id": "eng-1", "kind": "prepaid_fee", "amount_due_vnd": 960_000, "status": "exception", "open_due_at": "2026-12-02T00:00:00Z"}])
        if path == "/rest/v1/deposit_refunds":
            return httpx.Response(200, json=[{
                "id": str(DR_ID), "engagement_id": "eng-1", "approved_amount_vnd": 100_000,
                "status": self.dr_status, "payout_destination_ref": "VCB ****5678", "created_at": "2026-12-10T00:00:00Z",
            }])
        if path == "/rest/v1/class_engagements":
            return httpx.Response(200, json=[{"id": "eng-1", "tutor_id": str(TUTOR_ID)}])
        if path == "/rest/v1/payment_exception_dispositions":
            return httpx.Response(200, json=[])
        if path == "/rest/v1/rpc/record_arbitration_decision":
            args = json.loads(req.content)
            if self.ticket_status in ("resolved", "closed"):
                return httpx.Response(409, json={"message": "22-A3: Ticket already resolved or closed"})
            self.ticket_status = "closed" if args["p_action"] == "reject" else "resolved"
            return httpx.Response(200, json={"ticket_id": str(TKT_ID), "decision_id": "dec-1", "payout_id": None if args["p_action"] in ("reject", "no_payout") else str(PAY_ID), "ticket_status": self.ticket_status, "deduplicated": False})
        if path == "/rest/v1/rpc/review_deposit_refund":
            args = json.loads(req.content)
            if args["p_action"] == "reverse_forfeiture" and self.dr_status == "rejected":
                self.dr_status = "approved"
                return httpx.Response(200, json={"deposit_refund_id": str(DR_ID), "status": "approved", "deduplicated": False})
            return httpx.Response(409, json={"message": "Already authorized"})
        if path == "/rest/v1/rpc/resolve_payment_exception":
            args = json.loads(req.content)
            if args["p_disposition"] == "reinstate_with_learner_consent" and not args["p_learner_consent"]:
                return httpx.Response(422, json={"message": "18-A6: Explicit Learner consent required"})
            return httpx.Response(200, json={"disposition_id": "disp-1", "status": "approved", "engagement_id": "eng-1", "deduplicated": False})
        if path == "/rest/v1/rpc/complete_manual_disbursement":
            args = json.loads(req.content)
            if not args["p_transfer_reference"] or not args["p_proof_storage_path"]:
                return httpx.Response(422, json={"message": "Proof and reference required"})
            return httpx.Response(200, json={"kind": args["p_kind"], "record_id": args["p_record_id"], "status": "completed", "deduplicated": False})
        if path == "/rest/v1/email_notifications":
            if req.method == "POST":
                row = json.loads(req.content)
                self.emails.append(row)
                return httpx.Response(201, json=[{"id": "email-1", "attempt_count": 0, **row}])
            if req.method == "PATCH":
                return httpx.Response(200, json=[{"id": "email-1", **json.loads(req.content)}])
            return httpx.Response(200, json=[])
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
        self.assertEqual(len(self.emails), 1)
        self.assertEqual(self.emails[0]["template_key"], "payout_completed")
        self.assertEqual(self.emails[0]["recipient_id"], str(TUTOR_ID))


if __name__ == "__main__":
    unittest.main()
