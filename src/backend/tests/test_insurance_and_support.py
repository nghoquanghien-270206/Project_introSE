"""Tests for UC-19 30-day insurance (incl. 19-A1 pre_start & rescheduled date) and UC-21 typed support tickets."""

import json
import sys
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from uuid import UUID

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app  # noqa: E402

TUTOR_ID = UUID("00000000-0000-4000-8000-000000000005")
LEARNER_ID = UUID("00000000-0000-4000-8000-000000000002")
ENG_ID = UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")
TKT_ID = UUID("cccccccc-cccc-4ccc-8ccc-cccccccccccc")


class InsuranceAndSupportTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.actor = "tutor"
        self.trial_start = "2026-12-05T18:00:00+07:00"
        self.matched_fee = {"id": "led-fee-1", "amount_received_vnd": 700_000, "status": "matched"}
        self.existing_claims: list[dict] = []
        self.tickets: list[dict] = []
        self.evidence: list[dict] = []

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
        uid = str(LEARNER_ID if self.actor == "learner" else TUTOR_ID)
        if path == "/auth/v1/user":
            return httpx.Response(200, json={"id": uid, "email": f"{self.actor}@test.local", "email_confirmed_at": "2026-11-20T00:00:00Z"})
        if path == "/rest/v1/profiles":
            return httpx.Response(200, json=[{
                "id": uid, "display_name": self.actor, "contact_phone": "", "avatar_url": "",
                "is_parent": True, "is_tutor": self.actor == "tutor", "is_admin": False,
                "active_role": "tutor" if self.actor == "tutor" else "learner",
            }])
        if path == "/rest/v1/tutor_profiles":
            return httpx.Response(200, json=[{"verification_status": "verified"}])
        if path == "/rest/v1/class_engagements":
            return httpx.Response(200, json=[{
                "id": str(ENG_ID),
                "learner_id": str(LEARNER_ID),
                "tutor_id": str(TUTOR_ID),
                "payment_plan": "postpaid",
                "commission_rate": 0.35,
                "sessions_per_week": 2,
                "monthly_tuition_vnd": 2_000_000,
                "fee_due_vnd": 700_000,
                "official_start_date": None,
                "status": "assigned",
            }])
        if path == "/rest/v1/payment_obligations":
            return httpx.Response(200, json=[{"id": "ob-fee-1", "kind": "postpaid_fee", "engagement_id": str(ENG_ID)}])
        if path == "/rest/v1/payment_ledger":
            return httpx.Response(200, json=[self.matched_fee] if self.matched_fee else [])
        if path == "/rest/v1/insurance_claims":
            return httpx.Response(200, json=self.existing_claims)
        if path == "/rest/v1/schedule_reports":
            return httpx.Response(200, json=[{"id": "sr-1", "first_trial_start_at": self.trial_start, "status": "submitted"}])
        if path == "/rest/v1/tutor_payout_accounts":
            return httpx.Response(200, json=[{"id": "tpa-1", "bank_name": "VCB", "account_number_last4": "5678", "verification_status": "verified"}])
        if path == "/rest/v1/support_tickets":
            if req.method == "GET":
                op_p = req.url.params.get("operation_id")
                if op_p and op_p.startswith("eq."):
                    return httpx.Response(200, json=[t for t in self.tickets if t.get("operation_id") == op_p[3:]])
                return httpx.Response(200, json=self.tickets)
        if path == "/rest/v1/ticket_evidence":
            if req.method == "POST":
                body = json.loads(req.content)
                self.evidence.append({"id": f"ev-{len(self.evidence)+1}", **body})
                return httpx.Response(201, json=[self.evidence[-1]])
            return httpx.Response(200, json=self.evidence)
        if path == "/rest/v1/arbitration_decisions":
            return httpx.Response(200, json=[])
        if path == "/rest/v1/payouts":
            return httpx.Response(200, json=[])
        if path.startswith("/storage/v1/object/sign/insurance-evidence/"):
            return httpx.Response(200, json={"signedURL": f"/storage/v1/object/sign/insurance-evidence/tok?expires=120"})
        if path == "/rest/v1/rpc/submit_insurance_claim":
            args = json.loads(req.content)
            if self.existing_claims:
                return httpx.Response(409, json={"message": "19-A4: Insurance claim already exists"})
            claim = {
                "id": "claim-1",
                "ticket_id": str(TKT_ID),
                "claim_kind": args["p_claim_kind"],
                "official_start_date": args["p_declared_start_date"],
                "calculated_refund_vnd": 700_000 if args["p_claim_kind"] == "pre_start" else 613_000,
            }
            self.existing_claims.append(claim)
            self.tickets.append({"id": str(TKT_ID), "engagement_id": str(ENG_ID), "opened_by": str(TUTOR_ID), "category": "insurance", "status": "open", "operation_id": args["p_operation_id"]})
            return httpx.Response(200, json={"ticket_id": str(TKT_ID), "claim_id": "claim-1", "claim_kind": args["p_claim_kind"], "calculated_refund_vnd": claim["calculated_refund_vnd"], "deduplicated": False})
        if path == "/rest/v1/rpc/submit_support_ticket":
            args = json.loads(req.content)
            existing = next((t for t in self.tickets if t.get("operation_id") == args["p_operation_id"]), None)
            if existing:
                return httpx.Response(200, json={"ticket_id": existing["id"], "status": existing["status"], "engagement_id": str(ENG_ID), "deduplicated": True})
            tid = f"dddddddd-dddd-4ddd-8ddd-{len(self.tickets)+1:012d}"
            self.tickets.append({"id": tid, "engagement_id": str(ENG_ID), "opened_by": uid, "category": args["p_category"], "description": args["p_description"], "status": "open", "operation_id": args["p_operation_id"]})
            return httpx.Response(200, json={"ticket_id": tid, "status": "open", "engagement_id": str(ENG_ID), "deduplicated": False})
        if path == "/rest/v1/email_notifications":
            return httpx.Response(201, json=[])
        return httpx.Response(200, json=[])

    async def test_trial_reference_uses_vietnam_date(self):
        self.trial_start = "2026-12-05T18:00:00Z"
        response = await self.client.get(f"/api/transactions/{ENG_ID}/insurance", headers={"Authorization": "Bearer tok"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["trial_reference_date"], "2026-12-06")
        self.assertEqual(response.json()["max_sessions_in_coverage"], 8)

    async def test_uc19_estimate_rounding_pre_start_and_rescheduled_date(self):
        today = date.today()
        in_window_start = today - timedelta(days=5)
        stop_d = today - timedelta(days=1)
        # 1 session taught -> 700,000 - (0.35 * 250,000 * 1) = 612,500 -> 613,000 VND
        est = await self.client.post(
            f"/api/transactions/{ENG_ID}/insurance/estimate",
            headers={"Authorization": "Bearer tok"},
            json={"claim_kind": "in_coverage", "declared_start_date": in_window_start.isoformat(), "stop_date": stop_d.isoformat(), "sessions_taught": 1},
        )
        self.assertEqual(est.status_code, 200)
        self.assertEqual(est.json()["estimated_refund_vnd"], 613_000)

        # Boundary: sessions_taught == 8 (4 weeks * 2/wk) allowed; 9 & 99 rejected with 422 on estimate + claim
        cap_ok = await self.client.post(
            f"/api/transactions/{ENG_ID}/insurance/estimate",
            headers={"Authorization": "Bearer tok"},
            json={"claim_kind": "in_coverage", "declared_start_date": in_window_start.isoformat(), "stop_date": stop_d.isoformat(), "sessions_taught": 8},
        )
        self.assertEqual(cap_ok.status_code, 200)
        for bad_sessions in (9, 99):
            over_est = await self.client.post(
                f"/api/transactions/{ENG_ID}/insurance/estimate",
                headers={"Authorization": "Bearer tok"},
                json={"claim_kind": "in_coverage", "declared_start_date": in_window_start.isoformat(), "stop_date": stop_d.isoformat(), "sessions_taught": bad_sessions},
            )
            self.assertEqual(over_est.status_code, 422)
            over_claim = await self.client.post(
                f"/api/transactions/{ENG_ID}/insurance/claim",
                headers={"Authorization": "Bearer tok"},
                json={
                    "operation_id": f"00000000-0000-4000-8000-{bad_sessions:012d}",
                    "claim_kind": "in_coverage",
                    "reason": "Nhap qua so buoi 4 tuan",
                    "declared_start_date": in_window_start.isoformat(),
                    "stop_date": stop_d.isoformat(),
                    "sessions_taught": bad_sessions,
                },
            )
            self.assertEqual(over_claim.status_code, 422)
        self.assertEqual(len(self.existing_claims), 0)

        # Expired 30-day window -> 422
        old_start = today - timedelta(days=35)
        expired_est = await self.client.post(
            f"/api/transactions/{ENG_ID}/insurance/estimate",
            headers={"Authorization": "Bearer tok"},
            json={"claim_kind": "in_coverage", "declared_start_date": old_start.isoformat(), "stop_date": (old_start + timedelta(days=31)).isoformat(), "sessions_taught": 1},
        )
        self.assertEqual(expired_est.status_code, 422)

        # 19-A1 pre_start (sessions_taught = 0, NULL official_start_date) -> 100% paid fee
        pre_est = await self.client.post(
            f"/api/transactions/{ENG_ID}/insurance/estimate",
            headers={"Authorization": "Bearer tok"},
            json={"claim_kind": "pre_start", "sessions_taught": 0},
        )
        self.assertEqual(pre_est.status_code, 200)
        self.assertIsNone(pre_est.json()["official_start_date"])
        self.assertEqual(pre_est.json()["estimated_refund_vnd"], 700_000)

        # Submit text-only 19-A1 claim without photo succeeds, duplicate blocked 409
        c_res = await self.client.post(
            f"/api/transactions/{ENG_ID}/insurance/claim",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": "11111111-1111-4111-8111-111111111111", "claim_kind": "pre_start", "reason": "Huy truoc buoi 1", "sessions_taught": 0},
        )
        self.assertEqual(c_res.status_code, 201)
        dup_res = await self.client.post(
            f"/api/transactions/{ENG_ID}/insurance/claim",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": "22222222-2222-4222-8222-222222222222", "claim_kind": "pre_start", "reason": "Duplicate", "sessions_taught": 0},
        )
        self.assertEqual(dup_res.status_code, 409)

    async def test_uc21_learner_submit_lookup_and_awaiting_evidence_supplement(self):
        self.actor = "learner"
        op_id = "33333333-3333-4333-8333-333333333333"
        t_res = await self.client.post(
            "/api/support/tickets",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": op_id, "engagement_id": str(ENG_ID), "category": "general", "description": "Thong bao doi lich", "evidence_paths": []},
        )
        self.assertEqual(t_res.status_code, 201)
        tid = t_res.json()["ticket_id"]

        # Lost-response reconciliation lookup via operation_id (21-A3)
        look = await self.client.get(f"/api/support/tickets/lookup?operation_id={op_id}", headers={"Authorization": "Bearer tok"})
        self.assertEqual(look.status_code, 200)
        self.assertTrue(look.json()["found"])
        self.assertEqual(look.json()["ticket"]["id"], tid)

        # Supplement on open/awaiting_evidence with own prefix succeeds; wrong prefix rejected (422)
        bad_sup = await self.client.post(
            f"/api/support/tickets/{tid}/supplement",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": "44444444-4444-4444-8444-444444444444", "evidence_paths": [f"{TUTOR_ID}/stolen.png"]},
        )
        self.assertEqual(bad_sup.status_code, 422)

        ok_sup = await self.client.post(
            f"/api/support/tickets/{tid}/supplement",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": "55555555-5555-4555-8555-555555555555", "evidence_paths": [f"{LEARNER_ID}/proof.png"]},
        )
        self.assertEqual(ok_sup.status_code, 200)
        self.assertEqual(ok_sup.json()["added_evidence_count"], 1)

        # Resolved ticket blocks late supplementation (409)
        self.tickets[0]["status"] = "resolved"
        closed_sup = await self.client.post(
            f"/api/support/tickets/{tid}/supplement",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": "66666666-6666-4666-8666-666666666666", "evidence_paths": [f"{LEARNER_ID}/late.png"]},
        )
        self.assertEqual(closed_sup.status_code, 409)


if __name__ == "__main__":
    unittest.main()
