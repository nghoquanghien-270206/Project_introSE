"""Wave 006 PA5 regression suite (T032): fault-isolated notifications/storage, SePay live reconciliation, sandbox simulation, pilot clock, and tutor/admin payout accounts."""

from __future__ import annotations

import json
import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace
from uuid import UUID

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app  # noqa: E402
from unittest.mock import patch
from services.notifications import enqueue_notification  # noqa: E402
from services.payment_provider import (  # noqa: E402
    NAPAS_BANK_NAMES,
    OutboundTransferIgnored,
    is_sandbox_simulation_enabled,
    parse_webhook_event,
)
from fastapi import HTTPException
from services.privileged_supabase import create_signed_evidence_url  # noqa: E402
from services.supabase_client import raise_upstream_error, sanitize_spec_codes, translate_sql_error_vi  # noqa: E402

ADMIN_ID = UUID("00000000-0000-4000-8000-000000000001")
LEARNER_ID = UUID("00000000-0000-4000-8000-000000000002")
TUTOR_ID = UUID("00000000-0000-4000-8000-000000000005")
ENG_ID = UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")
REQ_ID = UUID("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")
APP_ID = UUID("cccccccc-cccc-4ccc-8ccc-cccccccccccc")
OB_ID = UUID("dddddddd-dddd-4ddd-8ddd-dddddddddddd")
SESS_ID = UUID("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee")
PAYOUT_ACC_ID = UUID("99999999-9999-4999-8999-999999999999")


class Pa5PaymentsAndPayoutsRegressionTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self._saved_env = dict(os.environ)
        self.addCleanup(self._restore_env)

        os.environ["PAYMENT_PROVIDER_MODE"] = "sandbox"
        os.environ["PAYMENT_WEBHOOK_SECRET"] = "sepay-test-secret"
        os.environ["EMAIL_PROVIDER"] = "disabled"
        os.environ.pop("APP_ENV", None)
        os.environ.pop("VERCEL_ENV", None)

        self.caller_id = TUTOR_ID
        self.is_admin = False
        self.is_tutor = True
        self.active_role = "tutor"
        self.has_tutor_profile = True
        self.tutor_verification_status = "verified"
        self.pilot_window_open = True

        now_utc = datetime.now(timezone.utc)
        self.engagement = {
            "id": str(ENG_ID),
            "tuition_request_id": str(REQ_ID),
            "selected_application_id": str(APP_ID),
            "learner_id": str(LEARNER_ID),
            "tutor_id": str(TUTOR_ID),
            "selected_at": now_utc.isoformat(),
            "payment_plan": "prepaid",
            "commission_rate": 0.30,
            "tuition_amount_vnd": 200_000,
            "tuition_unit": "session",
            "sessions_per_week": 2,
            "session_duration_minutes": 90,
            "monthly_tuition_vnd": 1_600_000,
            "fee_due_vnd": 480_000,
            "status": "fee_pending",
            "contact_released_at": None,
            "assigned_at": None,
            "official_start_date": None,
            "updated_at": now_utc.isoformat(),
        }
        self.obligations = [
            {
                "id": str(OB_ID),
                "engagement_id": str(ENG_ID),
                "kind": "prepaid_fee",
                "amount_due_vnd": 480_000,
                "open_due_at": (now_utc + timedelta(hours=20)).isoformat(),
                "status": "pending",
            }
        ]
        self.sessions = [
            {
                "id": str(SESS_ID),
                "obligation_id": str(OB_ID),
                "operation_id": "11111111-1111-4111-8111-111111111111",
                "reference": "TB0123456789ABCD",
                "amount_vnd": 480_000,
                "qr_created_at": now_utc.isoformat(),
                "payment_due_at": (now_utc + timedelta(minutes=14)).isoformat(),
                "status": "open",
                "qr_payload": "VIETQR|SANDBOX|TB0123456789ABCD|480000",
                "created_at": now_utc.isoformat(),
            }
        ]
        self.ledger: list[dict] = []
        self.dispositions: list[dict] = []
        self.deposit_refunds: list[dict] = []
        self.tickets: list[dict] = []
        self.decisions: list[dict] = []
        self.claims: list[dict] = []
        self.payout_accounts = [
            {
                "id": str(PAYOUT_ACC_ID),
                "account_id": str(TUTOR_ID),
                "bank_code": "970436",
                "bank_name": "Vietcombank",
                "account_number_last4": "5678",
                "account_holder_name": "NGUYEN GIA SU",
                "verification_status": "verified",
                "rejection_reason": None,
                "is_default": True,
                "is_active": True,
                "created_at": now_utc.isoformat(),
                "updated_at": now_utc.isoformat(),
            }
        ]
        self.applications = [
            {"id": str(APP_ID), "request_id": str(REQ_ID), "tutor_id": str(TUTOR_ID), "status": "selected"}
        ]
        self.requests = [
            {
                "id": str(REQ_ID),
                "title": "Toán 10",
                "subject": "Toán",
                "grade": "grade_10",
                "budget": 200_000,
                "price_unit": "session",
                "schedule_type": "flexible",
                "sessions_per_week": 2,
                "session_minutes": 90,
                "status": "available",
                "recruitment_paused_at": None,
            }
        ]
        self.seen_queries: list[tuple[str, dict[str, str]]] = []
        self.rpc_calls: list[tuple[str, dict]] = []

        self.supa = httpx.AsyncClient(
            base_url="https://supabase.example.test",
            transport=httpx.MockTransport(self._mock_supabase),
        )
        self.provider_http = httpx.AsyncClient(
            base_url="https://sandbox.provider.test",
            transport=httpx.MockTransport(lambda _r: httpx.Response(200, json={"transactions": []})),
        )
        app.state.supabase = self.supa
        app.state.supabase_privileged = self.supa
        app.state.payment_provider_http = self.provider_http
        self.client = httpx.AsyncClient(
            base_url="http://fastapi.test",
            transport=httpx.ASGITransport(app=app),
        )
        self.addAsyncCleanup(self.client.aclose)
        self.addAsyncCleanup(self.supa.aclose)
        self.addAsyncCleanup(self.provider_http.aclose)

    def _restore_env(self):
        os.environ.clear()
        os.environ.update(self._saved_env)

    def _mock_supabase(self, req: httpx.Request) -> httpx.Response:
        path = req.url.path
        params = dict(req.url.params)
        self.seen_queries.append((path, params))

        if path == "/auth/v1/user":
            return httpx.Response(
                200,
                json={
                    "id": str(self.caller_id),
                    "email": "user@test.local",
                    "email_confirmed_at": "2026-11-20T00:00:00Z",
                },
            )
        if path == "/rest/v1/profiles":
            if req.method == "PATCH":
                patch = json.loads(req.content)
                if "is_tutor" in patch:
                    self.is_tutor = bool(patch["is_tutor"])
                if "active_role" in patch:
                    self.active_role = str(patch["active_role"])
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(self.caller_id),
                        "display_name": "Nguoi Dung Test",
                        "contact_phone": "",
                        "avatar_url": "",
                        "is_parent": True,
                        "is_tutor": self.is_tutor,
                        "is_admin": self.is_admin,
                        "active_role": self.active_role,
                    }
                ],
            )
        if path == "/rest/v1/tutor_profiles":
            if not self.has_tutor_profile:
                return httpx.Response(200, json=[])
            return httpx.Response(
                200,
                json=[{"account_id": str(self.caller_id), "verification_status": self.tutor_verification_status}],
            )
        if path == "/rest/v1/class_engagements":
            if req.method == "PATCH":
                patch = json.loads(req.content)
                self.engagement.update(patch)
                return httpx.Response(200, json=[self.engagement])
            return httpx.Response(200, json=[self.engagement])
        if path == "/rest/v1/payment_obligations":
            if req.method == "PATCH":
                patch = json.loads(req.content)
                for ob in self.obligations:
                    ob.update(patch)
                return httpx.Response(200, json=self.obligations)
            return httpx.Response(200, json=self.obligations)
        if path == "/rest/v1/payment_sessions":
            if req.method == "PATCH":
                patch = json.loads(req.content)
                for sess in self.sessions:
                    sess.update(patch)
                return httpx.Response(200, json=self.sessions)
            if "reference" in params:
                ref = params["reference"].replace("eq.", "")
                return httpx.Response(200, json=[s for s in self.sessions if s["reference"] == ref])
            return httpx.Response(200, json=self.sessions)
        if path == "/rest/v1/payment_ledger":
            if req.method == "GET":
                if "provider_tx_id" in params:
                    txid = params["provider_tx_id"].replace("eq.", "")
                    return httpx.Response(200, json=[r for r in self.ledger if r.get("provider_tx_id") == txid])
                return httpx.Response(200, json=self.ledger)
            if req.method == "POST":
                body = json.loads(req.content)
                row = {"id": f"led-{len(self.ledger) + 1}", "created_at": datetime.now(timezone.utc).isoformat(), **body}
                self.ledger.append(row)
                return httpx.Response(201, json=[row])
        if path == "/rest/v1/payment_exception_dispositions":
            if req.method == "POST":
                body = json.loads(req.content)
                row = {"id": f"disp-{len(self.dispositions) + 1}", **body}
                self.dispositions.append(row)
                return httpx.Response(201, json=[row])
            return httpx.Response(200, json=self.dispositions)
        if path == "/rest/v1/deposit_refunds":
            return httpx.Response(200, json=self.deposit_refunds)
        if path == "/rest/v1/support_tickets":
            return httpx.Response(200, json=self.tickets)
        if path == "/rest/v1/arbitration_decisions":
            return httpx.Response(200, json=self.decisions)
        if path == "/rest/v1/insurance_claims":
            return httpx.Response(200, json=self.claims)
        if path == "/rest/v1/class_applications":
            if req.method == "PATCH":
                patch = json.loads(req.content)
                for a in self.applications:
                    a.update(patch)
                return httpx.Response(200, json=self.applications)
            return httpx.Response(200, json=self.applications)
        if path == "/rest/v1/tuition_requests":
            if req.method == "PATCH":
                patch = json.loads(req.content)
                for r in self.requests:
                    r.update(patch)
                return httpx.Response(200, json=self.requests)
            return httpx.Response(200, json=self.requests)
        if path == "/rest/v1/availability_slots":
            return httpx.Response(200, json=[])
        if path == "/rest/v1/tutor_payout_accounts":
            rows = list(self.payout_accounts)
            if params.get("is_active") == "eq.true":
                rows = [r for r in rows if r.get("is_active", True)]
            if params.get("verification_status") == "eq.verified":
                rows = [r for r in rows if r.get("verification_status") == "verified"]
            return httpx.Response(200, json=rows)
        if path == "/rest/v1/rpc/get_payment_pilot_clock":
            self.rpc_calls.append(("get_payment_pilot_clock", {}))
            return httpx.Response(
                200,
                json={
                    "server_now": "2026-12-06T07:05:12+00:00",
                    "is_pilot_window": self.pilot_window_open,
                    "pilot_ends_at": "2026-12-31T23:59:59+07:00",
                },
            )
        if path == "/rest/v1/rpc/commit_engagement_plan":
            return httpx.Response(
                409,
                json={"message": "FR-018: Postpaid requires a verified payout account before selecting plan"},
            )
        if path == "/rest/v1/rpc/upsert_tutor_payout_account":
            args = json.loads(req.content)
            self.rpc_calls.append(("upsert_tutor_payout_account", args))
            row = {
                "id": str(PAYOUT_ACC_ID),
                "account_id": str(TUTOR_ID),
                "bank_code": args["p_bank_code"],
                "bank_name": args["p_bank_name"],
                "account_number_last4": args["p_account_number"][-4:],
                "account_holder_name": args["p_account_holder_name"],
                "verification_status": "pending",
                "rejection_reason": None,
                "is_default": True,
                "is_active": True,
            }
            self.payout_accounts = [row]
            return httpx.Response(200, json=row)
        if path == "/rest/v1/rpc/deactivate_tutor_payout_account":
            args = json.loads(req.content)
            self.rpc_calls.append(("deactivate_tutor_payout_account", args))
            for r in self.payout_accounts:
                r["is_active"] = False
            return httpx.Response(200, json={"deactivated": True})
        if path == "/rest/v1/rpc/review_tutor_payout_account":
            args = json.loads(req.content)
            self.rpc_calls.append(("review_tutor_payout_account", args))
            return httpx.Response(200, json=args["p_payout_account_id"])
        if path == "/rest/v1/email_notifications":
            return httpx.Response(201, json=[{"id": "em-1", "attempt_count": 0}])
        return httpx.Response(200, json=[])

    async def test_fault_isolated_enqueue_notification_and_signed_evidence_url(self):
        os.environ["SUPABASE_SERVICE_ROLE_KEY"] = ""
        dummy_app = SimpleNamespace(state=SimpleNamespace(supabase_privileged=None, http_client=None))
        dummy_req = SimpleNamespace(app=dummy_app)

        notif_res = await enqueue_notification(
            dummy_req,
            source_event_type="payment_reconciled",
            source_event_id=OB_ID,
            recipient_id=TUTOR_ID,
            recipient_email="tutor@example.com",
            template_key="payment_received",
            body_context={"amount_vnd": 480_000},
        )
        self.assertIsNone(notif_res)

        signed_url = await create_signed_evidence_url(dummy_req, "support/evidence/test.png")
        self.assertIsNone(signed_url)

    async def test_sepay_live_payload_parsing_utc7_decimal_narrative_and_outbound_ignore(self):
        parsed = parse_webhook_event(
            "sepay",
            {
                "id": 998877,
                "transferType": "in",
                "transferAmount": Decimal("480000.00"),
                "code": None,
                "content": "MBVCB.88912.tb0123456789abcd thanh toan phi lop",
                "transactionDate": "2026-12-06 14:05:12",
            },
        )
        self.assertEqual(parsed.provider_transaction_id, "998877")
        self.assertEqual(parsed.reference, "TB0123456789ABCD")
        self.assertEqual(parsed.amount_received_vnd, 480_000)
        self.assertEqual(parsed.bank_completed_at, datetime(2026, 12, 6, 7, 5, 12, tzinfo=timezone.utc))

        with self.assertRaises(OutboundTransferIgnored):
            parse_webhook_event(
                "sepay",
                {
                    "id": 998878,
                    "transferType": "out",
                    "transferAmount": "100000.00",
                    "content": "Chuyen hoan",
                    "transactionDate": "2026-12-06 14:10:00",
                },
            )

        out_res = await self.client.post(
            "/api/webhooks/payments/sepay",
            headers={"Authorization": "Apikey sepay-test-secret"},
            json={
                "id": 998878,
                "transferType": "out",
                "transferAmount": "100000.00",
                "content": "Chuyen hoan",
                "transactionDate": "2026-12-06 14:10:00",
            },
        )
        self.assertEqual(out_res.status_code, 200)
        self.assertEqual(
            out_res.json(),
            {"success": True, "ignored": True, "status": "ignored_outbound", "reason": "outbound_transfer"},
        )
        self.assertEqual(len(self.ledger), 0)

        bad_provider = await self.client.post(
            "/api/webhooks/payments/stripe",
            headers={"Authorization": "Apikey sepay-test-secret"},
            json={"id": 1},
        )
        self.assertEqual(bad_provider.status_code, 404)

        now_ict = (datetime.now(timezone.utc) + timedelta(hours=7, seconds=5)).strftime("%Y-%m-%d %H:%M:%S")
        in_res = await self.client.post(
            "/api/webhooks/payments/sepay",
            headers={"Authorization": "Apikey sepay-test-secret"},
            json={
                "id": 998879,
                "transferType": "in",
                "transferAmount": "480000.00",
                "code": None,
                "content": "FT26341 tb0123456789abcd",
                "transactionDate": now_ict,
            },
        )
        self.assertEqual(in_res.status_code, 200)
        self.assertTrue(in_res.json()["success"])
        self.assertEqual(self.obligations[0]["status"], "paid")
        self.assertEqual(self.engagement["status"], "assigned")

    async def test_sepay_same_minute_truncated_seconds_matches_and_after_due_stays_late(self):
        self.sessions[0]["qr_created_at"] = "2026-12-08T15:30:24.760598+00:00"
        self.sessions[0]["payment_due_at"] = "2026-12-08T15:45:24.760598+00:00"
        self.obligations[0]["amount_due_vnd"] = 100_000
        self.obligations[0]["kind"] = "postpaid_deposit"
        self.sessions[0]["amount_vnd"] = 100_000

        # Bank webhook truncates seconds to :00 within the first minute (22:30:00 ICT == 15:30:00Z < 15:30:24.76Z)
        res_ok = await self.client.post(
            "/api/webhooks/payments/sepay",
            headers={"Authorization": "Apikey sepay-test-secret"},
            json={
                "id": 771100,
                "transferType": "in",
                "transferAmount": "100000.00",
                "content": "TB0123456789ABCD coc",
                "transactionDate": "2026-12-08 22:30:00",
            },
        )
        self.assertEqual(res_ok.status_code, 200)
        self.assertEqual(res_ok.json()["status"], "matched")
        self.assertEqual(self.ledger[0]["status"], "matched")
        self.assertIsNone(self.ledger[0].get("exception_reason"))

        # Reset for after-due check: 22:46:00 ICT == 15:46:00Z > 15:45:24.76Z -> MUST be marked 'late'
        self.ledger.clear()
        self.obligations[0]["status"] = "pending"
        self.sessions[0]["status"] = "open"
        self.engagement["status"] = "fee_pending"
        self.engagement["contact_released_at"] = None
        self.engagement["assigned_at"] = None

        res_late = await self.client.post(
            "/api/webhooks/payments/sepay",
            headers={"Authorization": "Apikey sepay-test-secret"},
            json={
                "id": 771101,
                "transferType": "in",
                "transferAmount": "100000.00",
                "content": "TB0123456789ABCD coc tre",
                "transactionDate": "2026-12-08 22:46:00",
            },
        )
        self.assertEqual(res_late.status_code, 200)
        self.assertEqual(res_late.json()["status"], "recorded_exception")
        self.assertEqual(self.ledger[0]["status"], "exception")
        self.assertEqual(self.ledger[0]["exception_reason"], "late")

    async def test_duplicate_transfer_preserves_paid_obligation_and_assigned_engagement(self):
        self.obligations[0]["status"] = "paid"
        self.sessions[0]["status"] = "paid"
        self.engagement["status"] = "assigned"
        now_ict = (datetime.now(timezone.utc) + timedelta(hours=7, seconds=5)).strftime("%Y-%m-%d %H:%M:%S")

        dup_res = await self.client.post(
            "/api/webhooks/payments/sepay",
            headers={"Authorization": "Apikey sepay-test-secret"},
            json={
                "id": 555222,
                "transferType": "in",
                "transferAmount": "480000.00",
                "content": "Chuyen nham lan 2 TB0123456789ABCD",
                "transactionDate": now_ict,
            },
        )
        self.assertEqual(dup_res.status_code, 200)
        body = dup_res.json()
        self.assertTrue(body["success"])
        self.assertEqual(body["exception_reason"], "duplicate")
        self.assertEqual(self.obligations[0]["status"], "paid")
        self.assertEqual(self.engagement["status"], "assigned")
        self.assertEqual(len(self.ledger), 1)
        self.assertEqual(self.ledger[0]["exception_reason"], "duplicate")

    async def test_sandbox_simulate_scenarios_and_production_block(self):
        self.assertTrue(is_sandbox_simulation_enabled())

        sim_res = await self.client.post(
            f"/api/payments/sessions/{SESS_ID}/sandbox-simulate",
            headers={"Authorization": "Bearer tutor-token"},
            json={
                "operation_id": "88888888-8888-4888-8888-888888888888",
                "scenario": "timely",
            },
        )
        self.assertEqual(sim_res.status_code, 200)
        self.assertEqual(self.obligations[0]["status"], "paid")

        os.environ["VERCEL_ENV"] = "production"
        self.assertFalse(is_sandbox_simulation_enabled())
        blocked = await self.client.post(
            f"/api/payments/sessions/{SESS_ID}/sandbox-simulate",
            headers={"Authorization": "Bearer tutor-token"},
            json={
                "operation_id": "88888888-8888-4888-8888-888888888889",
                "scenario": "timely",
            },
        )
        self.assertEqual(blocked.status_code, 403)

    async def test_plans_quote_uses_db_pilot_clock_and_strips_fr018_code(self):
        self.engagement["status"] = "selected"
        plans_res = await self.client.get(
            f"/api/transactions/{ENG_ID}/plans",
            headers={"Authorization": "Bearer tutor-token"},
        )
        self.assertEqual(plans_res.status_code, 200)
        self.assertTrue(plans_res.json()["is_pilot_window"])
        self.assertTrue(any(name == "get_payment_pilot_clock" for name, _ in self.rpc_calls))
        payout_queries = [p for path, p in self.seen_queries if path == "/rest/v1/tutor_payout_accounts"]
        self.assertTrue(any(p.get("is_active") == "eq.true" for p in payout_queries))

        # Host OS clock says pilot open (True), while DB pilot clock says closed (False) -> DB clock wins!
        self.pilot_window_open = False
        with patch("routers.transactions.is_within_launch_window_ict", return_value=True):
            plans_closed = await self.client.get(
                f"/api/transactions/{ENG_ID}/plans",
                headers={"Authorization": "Bearer tutor-token"},
            )
        self.assertEqual(plans_closed.status_code, 200)
        self.assertFalse(plans_closed.json()["is_pilot_window"])
        self.assertTrue(
            all(
                offer["payment_plan"] != "postpaid" or not offer["selectable"]
                for offer in plans_closed.json()["offers"]
            )
        )

        commit_res = await self.client.post(
            f"/api/transactions/{ENG_ID}/plans",
            headers={"Authorization": "Bearer tutor-token"},
            json={
                "operation_id": "22222222-2222-4222-8222-222222222222",
                "payment_plan": "postpaid",
                "expected_monthly_vnd": 1_600_000,
                "expected_fee_vnd": 560_000,
            },
        )
        self.assertEqual(commit_res.status_code, 409)
        detail = commit_res.json().get("detail", "")
        self.assertNotIn("FR-018", detail)
        self.assertNotIn("Postpaid requires", detail)
        self.assertIn("tài khoản ngân hàng", detail)

        # Compound spec-code prefixes and trailing internal error tags scrubbed & translated to Vietnamese
        compound_raw = "FR-013 / FR-031: Explicit Learner consent required to reopen recruitment"
        self.assertNotIn("FR-013", sanitize_spec_codes(compound_raw))
        self.assertNotIn("FR-031", sanitize_spec_codes(compound_raw))
        self.assertIn("đồng ý", translate_sql_error_vi(compound_raw))
        stale_raw = "Tutor suspension version conflict (STALE_STATE)"
        self.assertNotIn("STALE_STATE", sanitize_spec_codes(stale_raw))
        self.assertIn("tải lại trang", translate_sql_error_vi(stale_raw))

    async def test_tutor_and_admin_payout_accounts_routes(self):
        self.active_role = "learner"
        create_res = await self.client.post(
            "/api/tutors/me/payout-accounts",
            headers={"Authorization": "Bearer tutor-token"},
            json={
                "bank_code": "970436",
                "bank_name": "Vietcombank",
                "account_number": "0071001235678",
                "account_holder_name": "Nguyen Gia Su",
            },
        )
        self.assertEqual(create_res.status_code, 200)
        self.assertEqual(NAPAS_BANK_NAMES["970436"], "Vietcombank")
        self.assertEqual(create_res.json()["active_account"]["account_number_last4"], "5678")
        self.assertEqual(create_res.json()["active_account"]["verification_status"], "pending")

        get_res = await self.client.get(
            "/api/tutors/me/payout-accounts",
            headers={"Authorization": "Bearer tutor-token"},
        )
        self.assertEqual(get_res.status_code, 200)
        self.assertIsNotNone(get_res.json()["active_account"])

        del_res = await self.client.delete(
            f"/api/tutors/me/payout-accounts/{PAYOUT_ACC_ID}",
            headers={"Authorization": "Bearer tutor-token"},
        )
        self.assertEqual(del_res.status_code, 200)

        self.caller_id = ADMIN_ID
        self.is_admin = True
        bad_reject = await self.client.post(
            f"/api/admin/payout-accounts/{PAYOUT_ACC_ID}/review",
            headers={"Authorization": "Bearer admin-token"},
            json={"status": "rejected"},
        )
        self.assertEqual(bad_reject.status_code, 422)

        ok_verify = await self.client.post(
            f"/api/admin/payout-accounts/{PAYOUT_ACC_ID}/review",
            headers={"Authorization": "Bearer admin-token"},
            json={"status": "verified"},
        )
        self.assertEqual(ok_verify.status_code, 200)
        self.assertEqual(ok_verify.json()["verification_status"], "verified")

        # T054: UC-09.2 suspended tutor (is_tutor=False, verification_status='suspended') CAN view/upsert/deactivate
        # payout accounts and Admin CAN review them, while Postpaid plan commitment stays 403!
        self.caller_id = TUTOR_ID
        self.is_admin = False
        self.is_tutor = False
        self.active_role = "learner"
        self.has_tutor_profile = True
        self.tutor_verification_status = "suspended"

        susp_create = await self.client.post(
            "/api/tutors/me/payout-accounts",
            headers={"Authorization": "Bearer suspended-tutor-token"},
            json={
                "bank_code": "970422",
                "bank_name": "MB Bank",
                "account_number": "888877776666",
                "account_holder_name": "Nguyen Gia Su Tam Ngung",
            },
        )
        self.assertEqual(susp_create.status_code, 200)
        self.assertEqual(susp_create.json()["active_account"]["account_number_last4"], "6666")

        susp_get = await self.client.get(
            "/api/tutors/me/payout-accounts",
            headers={"Authorization": "Bearer suspended-tutor-token"},
        )
        self.assertEqual(susp_get.status_code, 200)
        self.assertEqual(susp_get.json()["active_account"]["account_number_last4"], "6666")

        susp_postpaid = await self.client.post(
            f"/api/transactions/{ENG_ID}/plans",
            headers={"Authorization": "Bearer suspended-tutor-token"},
            json={
                "operation_id": "22222222-2222-4222-8222-222222222222",
                "payment_plan": "postpaid",
                "expected_monthly_vnd": 1_600_000,
                "expected_fee_vnd": 560_000,
            },
        )
        self.assertEqual(susp_postpaid.status_code, 403)

        self.caller_id = ADMIN_ID
        self.is_admin = True
        susp_admin_verify = await self.client.post(
            f"/api/admin/payout-accounts/{PAYOUT_ACC_ID}/review",
            headers={"Authorization": "Bearer admin-token"},
            json={"status": "verified"},
        )
        self.assertEqual(susp_admin_verify.status_code, 200)

        self.caller_id = TUTOR_ID
        self.is_admin = False
        susp_del = await self.client.delete(
            f"/api/tutors/me/payout-accounts/{PAYOUT_ACC_ID}",
            headers={"Authorization": "Bearer suspended-tutor-token"},
        )
        self.assertEqual(susp_del.status_code, 200)

        # T054: Unverified learner (is_tutor=False, no tutor_profiles row) receives 403 on payout endpoints
        self.caller_id = LEARNER_ID
        self.is_tutor = False
        self.active_role = "learner"
        self.has_tutor_profile = False
        learner_get = await self.client.get(
            "/api/tutors/me/payout-accounts",
            headers={"Authorization": "Bearer learner-token"},
        )
        self.assertEqual(learner_get.status_code, 403)
        learner_post = await self.client.post(
            "/api/tutors/me/payout-accounts",
            headers={"Authorization": "Bearer learner-token"},
            json={
                "bank_code": "970436",
                "bank_name": "Vietcombank",
                "account_number": "0071001235678",
                "account_holder_name": "Nguoi Hoc",
            },
        )
        self.assertEqual(learner_post.status_code, 403)

    def test_raise_upstream_error_maps_23505_to_409_and_migration17_role_guards_to_403(self):
        with self.assertRaises(HTTPException) as dup_ctx:
            raise_upstream_error(
                httpx.Response(
                    409,
                    json={
                        "code": "23505",
                        "message": 'duplicate key value violates unique constraint "schedule_reports_one_submitted_per_engagement"',
                    },
                )
            )
        self.assertEqual(dup_ctx.exception.status_code, 409)
        self.assertIn("trùng lặp", str(dup_ctx.exception.detail).lower())

        for role_err in (
            "Participant in active role or Administrator required",
            "Verified tutor account required",
        ):
            with self.assertRaises(HTTPException) as role_ctx:
                raise_upstream_error(
                    httpx.Response(400, json={"code": "P0001", "message": role_err})
                )
            self.assertEqual(role_ctx.exception.status_code, 403)

    async def test_overdue_selected_engagement_swept_and_plans_locked(self):
        os.environ["SUPABASE_SERVICE_ROLE_KEY"] = "svc-key"
        self.caller_id = TUTOR_ID
        self.is_tutor = True
        self.active_role = "tutor"
        self.sessions = []
        self.ledger = []
        self.engagement["status"] = "selected"
        self.obligations[0]["open_due_at"] = (datetime.now(timezone.utc) - timedelta(hours=2)).isoformat()
        self.obligations[0]["status"] = "pending"
        self.requests[0]["status"] = "paused"

        plans_res = await self.client.get(
            f"/api/transactions/{ENG_ID}/plans",
            headers={"Authorization": "Bearer tutor-token"},
        )
        self.assertEqual(plans_res.status_code, 200)
        plans_body = plans_res.json()
        self.assertTrue(plans_body["is_open_window_expired"])
        self.assertEqual(plans_body["engagement"]["status"], "cancelled")
        self.assertTrue(all(offer["selectable"] is False for offer in plans_body["offers"]))
        self.assertEqual(self.engagement["status"], "cancelled")
        self.assertEqual(self.obligations[0]["status"], "expired")
        self.assertEqual(self.applications[0]["status"], "closed_unselected")

        list_res = await self.client.get(
            "/api/transactions",
            headers={"Authorization": "Bearer tutor-token"},
        )
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(list_res.json()["items"][0]["status"], "cancelled")

    async def test_role_switch_self_heals_verified_tutor_and_never_403_on_learner(self):
        self.caller_id = TUTOR_ID
        self.is_tutor = False
        self.active_role = "learner"
        self.has_tutor_profile = True
        self.tutor_verification_status = "verified"

        to_tutor = await self.client.patch(
            "/api/account/role",
            headers={"Authorization": "Bearer tutor-token"},
            json={"active_role": "tutor"},
        )
        self.assertEqual(to_tutor.status_code, 200)
        self.assertTrue(to_tutor.json()["is_tutor"])
        self.assertEqual(to_tutor.json()["active_role"], "tutor")
        self.assertTrue(self.is_tutor)

        self.is_tutor = False
        to_learner = await self.client.patch(
            "/api/account/role",
            headers={"Authorization": "Bearer tutor-token"},
            json={"active_role": "learner"},
        )
        self.assertEqual(to_learner.status_code, 200)
        self.assertEqual(to_learner.json()["active_role"], "learner")

    async def test_arbitrated_cancelled_engagement_returns_cause_summary_and_not_open_window_expired(self):
        self.caller_id = TUTOR_ID
        self.is_tutor = True
        self.active_role = "tutor"
        self.engagement["status"] = "cancelled"
        self.engagement["contact_released_at"] = "2026-12-01T10:00:00Z"
        self.engagement["selected_at"] = (datetime.now(timezone.utc) - timedelta(days=5)).isoformat()
        self.obligations = [
            {
                "id": str(OB_ID),
                "engagement_id": str(ENG_ID),
                "kind": "prepaid_fee",
                "amount_due_vnd": 480_000,
                "open_due_at": (datetime.now(timezone.utc) - timedelta(days=4)).isoformat(),
                "status": "paid",
            }
        ]
        self.ledger = [
            {
                "id": "led-paid-1",
                "obligation_id": str(OB_ID),
                "status": "matched",
                "amount_received_vnd": 480_000,
                "provider_transaction_id": "FT999000",
                "bank_completed_at": "2026-12-01T10:00:00Z",
                "reconciled_at": "2026-12-01T10:00:05Z",
            }
        ]
        self.tickets = [{"id": "tkt-1", "engagement_id": str(ENG_ID), "category": "insurance", "description": "PH huy lop", "status": "resolved", "created_at": "2026-12-03T08:00:00Z"}]
        self.claims = [{"id": "cl-1", "engagement_id": str(ENG_ID), "status": "approved", "calculated_refund_vnd": 480_000}]
        self.decisions = [{"id": "dec-1", "ticket_id": "tkt-1", "outcome": "approve_insurance_refund", "reason": "Phu huynh bao huy truoc buoi dau.", "decided_at": "2026-12-04T09:00:00Z"}]
        self.requests[0]["status"] = "available"
        self.requests[0]["recruitment_pause_reason"] = "class_cancelled"

        detail_res = await self.client.get(
            f"/api/transactions/{ENG_ID}",
            headers={"Authorization": "Bearer tutor-token"},
        )
        self.assertEqual(detail_res.status_code, 200)
        detail = detail_res.json()
        self.assertEqual(detail["cancellation_summary"]["cause"], "arbitrated_cancelled")
        self.assertIn("bảo hiểm 30 ngày", detail["cancellation_summary"]["title"].lower())
        self.assertIn("Phu huynh bao huy truoc buoi dau", detail["cancellation_summary"]["detail"])
        self.assertEqual(len(detail["decisions"]), 1)

        plans_res = await self.client.get(
            f"/api/transactions/{ENG_ID}/plans",
            headers={"Authorization": "Bearer tutor-token"},
        )
        self.assertEqual(plans_res.status_code, 200)
        plans_body = plans_res.json()
        self.assertFalse(plans_body["is_open_window_expired"])
        self.assertIn("kết thúc hoặc bị hủy", plans_body["offers"][0]["disabled_reason"])


if __name__ == "__main__":
    unittest.main()
