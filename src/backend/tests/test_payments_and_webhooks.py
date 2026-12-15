"""Tests for UC-18 fee plans, FR-018 payout account gate, FR-013 deadlines, VietQR 15m, webhooks & sweep."""

import hashlib
import hmac
import json
import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from uuid import UUID

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app  # noqa: E402
from services.deadline_sweep import run_deadline_sweep  # noqa: E402
from routers.payments import reconcile_transfer_event  # noqa: E402

TUTOR_ID = UUID("00000000-0000-4000-8000-000000000005")
LEARNER_ID = UUID("00000000-0000-4000-8000-000000000002")
ENG_ID = UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")
REQ_ID = UUID("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")
APP_ID = UUID("cccccccc-cccc-4ccc-8ccc-cccccccccccc")
RESERVE_ID = UUID("dddddddd-dddd-4ddd-8ddd-dddddddddddd")


class PaymentsAndWebhooksTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        os.environ["PAYMENT_PROVIDER_MODE"] = "sandbox"
        os.environ["PAYMENT_WEBHOOK_SECRET"] = "test-webhook-secret"
        os.environ["EMAIL_PROVIDER"] = "disabled"
        self.role = "tutor"
        self.verified_payout_accounts = [
            {
                "id": "99999999-9999-4999-8999-999999999999",
                "account_id": str(TUTOR_ID),
                "bank_name": "Vietcombank",
                "account_number_last4": "5678",
                "account_holder_name": "NGUYEN GIA SU",
                "verification_status": "verified",
                "is_default": True,
            }
        ]
        self.engagements = [
            {
                "id": str(ENG_ID),
                "tuition_request_id": str(REQ_ID),
                "selected_application_id": str(APP_ID),
                "learner_id": str(LEARNER_ID),
                "tutor_id": str(TUTOR_ID),
                "selected_at": datetime.now(timezone.utc).isoformat(),
                "payment_plan": "prepaid",
                "commission_rate": 0.30,
                "tuition_amount_vnd": 200_000,
                "tuition_unit": "hour",
                "sessions_per_week": 2,
                "session_duration_minutes": 120,
                "monthly_tuition_vnd": 3_200_000,
                "fee_due_vnd": 960_000,
                "status": "selected",
                "contact_released_at": None,
                "assigned_at": None,
                "official_start_date": None,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        ]
        self.requests = [
            {
                "id": str(REQ_ID),
                "title": "Toan 12 on thi",
                "subject": "Toan",
                "grade": "grade_12",
                "budget": 200_000,
                "price_unit": "hour",
                "schedule_type": "flexible",
                "sessions_per_week": 2,
                "session_minutes": 120,
                "district": "Quan 3",
                "status": "available",
                "recruitment_paused_at": None,
            }
        ]
        self.obligations: list[dict] = []
        self.sessions: list[dict] = []
        self.ledger: list[dict] = []
        self.deposit_refunds: list[dict] = []
        self.deposit_refund_post_params: list[dict[str, str]] = []
        self.emails: list[dict] = []
        self.applications = [
            {"id": str(APP_ID), "request_id": str(REQ_ID), "tutor_id": str(TUTOR_ID), "status": "selected"},
            {"id": str(RESERVE_ID), "request_id": str(REQ_ID), "tutor_id": "12345678-1234-4123-8123-123456789012", "status": "pending", "closed_by_assignment_id": None},
        ]
        self.reports: list[dict] = []
        self.tickets: list[dict] = []
        self.provider_lookup_transactions: list[dict] = []

        self.supa = httpx.AsyncClient(
            base_url="https://supabase.example.test",
            transport=httpx.MockTransport(self._mock_supabase),
        )
        self.provider_http = httpx.AsyncClient(
            base_url="https://sandbox.provider.test",
            transport=httpx.MockTransport(self._mock_provider_lookup),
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

    def _mock_provider_lookup(self, req: httpx.Request) -> httpx.Response:
        ref = req.url.params.get("reference")
        matches = [t for t in self.provider_lookup_transactions if t.get("reference") == ref]
        return httpx.Response(200, json={"transactions": matches})

    @staticmethod
    def _filter_rows(rows: list[dict], params) -> list[dict]:
        def _parse_dt(val: str) -> datetime | None:
            try:
                return datetime.fromisoformat(str(val).replace("Z", "+00:00"))
            except ValueError:
                return None

        out = list(rows)
        for key, expr in params.multi_items():
            if key in {"select", "limit", "order"}:
                continue
            if expr.startswith("eq."):
                val = expr[3:]
                out = [r for r in out if str(r.get(key)) == val]
            elif expr.startswith("in.(") and expr.endswith(")"):
                vals = set(expr[4:-1].split(","))
                out = [r for r in out if str(r.get(key)) in vals]
            elif expr.startswith("lt."):
                target_dt = _parse_dt(expr[3:])
                kept = []
                for r in out:
                    rv = r.get(key)
                    if rv is None:
                        continue
                    rdt = _parse_dt(rv)
                    if rdt is not None and target_dt is not None:
                        if rdt < target_dt:
                            kept.append(r)
                    elif str(rv) < expr[3:]:
                        kept.append(r)
                out = kept
        return out

    def _mock_supabase(self, req: httpx.Request) -> httpx.Response:
        path = req.url.path
        if path == "/auth/v1/user":
            uid = str(LEARNER_ID if self.role == "learner_user" else TUTOR_ID)
            return httpx.Response(200, json={"id": uid, "email": "user@test.local", "email_confirmed_at": "2026-11-20T00:00:00Z"})
        if path == "/rest/v1/profiles":
            is_tutor = self.role != "learner_user"
            active_role = "tutor" if self.role == "tutor" else "learner"
            uid = str(LEARNER_ID if self.role == "learner_user" else TUTOR_ID)
            return httpx.Response(200, json=[{
                "id": uid, "display_name": "Tester", "contact_phone": "", "avatar_url": "",
                "is_parent": True, "is_tutor": is_tutor, "is_admin": False, "active_role": active_role,
            }])
        if path == "/rest/v1/tutor_profiles":
            return httpx.Response(200, json=[{"verification_status": "verified"}])
        if path == "/rest/v1/class_engagements":
            matched = self._filter_rows(self.engagements, req.url.params)
            if req.method == "GET":
                return httpx.Response(200, json=matched)
            if req.method == "PATCH":
                patch_data = json.loads(req.content)
                for e in matched:
                    e.update(patch_data)
                return httpx.Response(200, json=matched)
        if path == "/rest/v1/tuition_requests":
            matched = self._filter_rows(self.requests, req.url.params)
            if req.method == "PATCH":
                patch_data = json.loads(req.content)
                for r in matched:
                    r.update(patch_data)
            return httpx.Response(200, json=matched)
        if path == "/rest/v1/availability_slots":
            return httpx.Response(200, json=[
                {"day_of_week": "tuesday", "start_time": "18:00", "end_time": "20:00"},
                {"day_of_week": "thursday", "start_time": "18:00", "end_time": "20:00"},
            ])
        if path == "/rest/v1/tutor_payout_accounts":
            return httpx.Response(200, json=self.verified_payout_accounts)
        if path == "/rest/v1/payment_obligations":
            matched = self._filter_rows(self.obligations, req.url.params)
            if req.method == "GET":
                return httpx.Response(200, json=matched)
            if req.method == "PATCH":
                patch_data = json.loads(req.content)
                for o in matched:
                    o.update(patch_data)
                return httpx.Response(200, json=matched)
        if path == "/rest/v1/payment_sessions":
            if req.method == "GET":
                return httpx.Response(200, json=self._filter_rows(self.sessions, req.url.params))
            if req.method == "POST":
                body = json.loads(req.content)
                row = {"id": f"55555555-5555-4555-8555-{len(self.sessions)+1:012d}", **body}
                self.sessions.append(row)
                return httpx.Response(201, json=[row])
            if req.method == "PATCH":
                matched = self._filter_rows(self.sessions, req.url.params)
                patch_data = json.loads(req.content)
                for s in matched:
                    s.update(patch_data)
                return httpx.Response(200, json=matched)
        if path == "/rest/v1/payment_ledger":
            if req.method == "GET":
                return httpx.Response(200, json=self._filter_rows(self.ledger, req.url.params))
            if req.method == "POST":
                body = json.loads(req.content)
                if any(l["provider_transaction_id"] == body["provider_transaction_id"] for l in self.ledger):
                    return httpx.Response(409, json={"code": "23505", "message": "Duplicate"})
                row = {"id": f"66666666-6666-4666-8666-{len(self.ledger)+1:012d}", **body}
                self.ledger.append(row)
                return httpx.Response(201, json=[row])
        if path == "/rest/v1/deposit_refunds":
            if req.method == "POST":
                self.deposit_refund_post_params.append(dict(req.url.params))
                body = json.loads(req.content)
                if not self.deposit_refunds:
                    self.deposit_refunds.append({"id": "77777777-7777-4777-8777-777777777777", **body})
                return httpx.Response(201, json=self.deposit_refunds)
            if req.method == "PATCH":
                patch_data = json.loads(req.content)
                for dr in self.deposit_refunds:
                    dr.update(patch_data)
            return httpx.Response(200, json=self.deposit_refunds)
        if path == "/rest/v1/class_applications":
            if req.method == "PATCH":
                patch_data = json.loads(req.content)
                self.applications[0].update(patch_data)
                if patch_data.get("status") == "assigned":
                    self.applications[1]["status"] = "closed_unselected"
                    self.applications[1]["closed_by_assignment_id"] = str(APP_ID)
            return httpx.Response(200, json=self.applications)
        if path == "/rest/v1/schedule_reports":
            return httpx.Response(200, json=self.reports)
        if path == "/rest/v1/support_tickets":
            return httpx.Response(200, json=self.tickets)
        if path == "/rest/v1/email_notifications":
            if req.method == "POST":
                body = json.loads(req.content)
                key = (body["source_event_type"], body["source_event_id"], body["recipient_id"], body["template_key"])
                if any((e["source_event_type"], e["source_event_id"], e["recipient_id"], e["template_key"]) == key for e in self.emails):
                    return httpx.Response(200, json=[])
                row = {"id": f"88888888-8888-4888-8888-{len(self.emails)+1:012d}", "attempt_count": 0, **body}
                self.emails.append(row)
                return httpx.Response(201, json=[row])
            if req.method == "PATCH":
                patch_data = json.loads(req.content)
                id_p = req.url.params.get("id", "")
                updated = []
                for e in self.emails:
                    if not id_p or id_p == f"eq.{e['id']}":
                        e.update(patch_data)
                        updated.append(e)
                return httpx.Response(200, json=updated)
            return httpx.Response(200, json=self.emails)
        if path == "/rest/v1/rpc/commit_engagement_plan":
            args = json.loads(req.content)
            if args["p_payment_plan"] == "postpaid" and not self.verified_payout_accounts:
                return httpx.Response(400, json={"message": "FR-018: Verified tutor payout account required"})
            existing = next((o for o in self.obligations if o.get("operation_id") == args["p_operation_id"]), None)
            if existing:
                return httpx.Response(200, json={"engagement_id": str(ENG_ID), "obligation_id": existing["id"], "deduplicated": True})
            ob_id = "44444444-4444-4444-8444-444444444444"
            kind = "postpaid_deposit" if args["p_payment_plan"] == "postpaid" else "prepaid_fee"
            amt = 100_000 if kind == "postpaid_deposit" else args["p_expected_fee_vnd"]
            open_due = (datetime.fromisoformat(self.engagements[0]["selected_at"]) + timedelta(hours=24)).isoformat()
            self.obligations = [{
                "id": ob_id, "engagement_id": str(ENG_ID), "kind": kind,
                "amount_due_vnd": amt, "open_due_at": open_due, "status": "pending",
                "operation_id": args["p_operation_id"],
            }]
            self.engagements[0]["payment_plan"] = args["p_payment_plan"]
            self.engagements[0]["status"] = "awaiting_payment"
            return httpx.Response(200, json={"engagement_id": str(ENG_ID), "obligation_id": ob_id, "status": "awaiting_payment", "deduplicated": False})
        if path == "/rest/v1/rpc/get_released_engagement_contact":
            if self.engagements[0].get("contact_released_at") and self.engagements[0]["status"] != "cancelled":
                return httpx.Response(200, json=[{"learner_display_name": "Minh", "learner_contact_phone": "0909123456", "full_address": "12 Le Loi", "contact_released_at": self.engagements[0]["contact_released_at"]}])
            return httpx.Response(200, json=[])
        return httpx.Response(200, json=[])

    async def test_role_isolation_blocks_learner_and_learner_mode(self):
        self.role = "learner_user"
        r1 = await self.client.get("/api/transactions", headers={"Authorization": "Bearer tok"})
        self.assertEqual(r1.status_code, 403)
        self.role = "tutor_learner_mode"
        r2 = await self.client.get(f"/api/transactions/{ENG_ID}/plans", headers={"Authorization": "Bearer tok"})
        self.assertEqual(r2.status_code, 403)

    async def test_fr018_blocks_postpaid_plan_and_deposit_qr_without_verified_payout(self):
        self.verified_payout_accounts = []
        op1 = "11111111-1111-4111-8111-111111111111"
        r = await self.client.post(
            f"/api/transactions/{ENG_ID}/plans",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": op1, "payment_plan": "postpaid", "expected_monthly_vnd": 3_200_000, "expected_fee_vnd": 1_120_000},
        )
        self.assertEqual(r.status_code, 409)

        # Even if obligation already existed, opening deposit QR re-checks verified payout account -> 409!
        self.obligations = [{
            "id": "44444444-4444-4444-8444-444444444444",
            "engagement_id": str(ENG_ID),
            "kind": "postpaid_deposit",
            "amount_due_vnd": 100_000,
            "open_due_at": (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat(),
            "status": "pending",
        }]
        qr_res = await self.client.post(
            f"/api/payments/{ENG_ID}/sessions",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": op1, "obligation_kind": "postpaid_deposit"},
        )
        self.assertEqual(qr_res.status_code, 409)

    async def test_2359_qr_full_15m_and_delayed_reconciliation_and_duplicate_webhook(self):
        # Selected 23h59m ago -> open_due_at is 1 minute from now!
        now = datetime.now(timezone.utc)
        open_due = (now + timedelta(minutes=1)).isoformat()
        self.engagements[0]["status"] = "awaiting_payment"
        self.engagements[0]["selected_at"] = (now - timedelta(hours=23, minutes=59)).isoformat()
        self.obligations = [{
            "id": "44444444-4444-4444-8444-444444444444",
            "engagement_id": str(ENG_ID),
            "kind": "prepaid_fee",
            "amount_due_vnd": 960_000,
            "open_due_at": open_due,
            "status": "pending",
        }]
        qr_res = await self.client.post(
            f"/api/payments/{ENG_ID}/sessions",
            headers={"Authorization": "Bearer tok"},
            json={"operation_id": "22222222-2222-4222-8222-222222222222", "obligation_kind": "prepaid_fee"},
        )
        self.assertEqual(qr_res.status_code, 200)
        sess = qr_res.json()["session"]
        qr_created = datetime.fromisoformat(sess["qr_created_at"].replace("Z", "+00:00"))
        qr_due = datetime.fromisoformat(sess["payment_due_at"].replace("Z", "+00:00"))
        self.assertAlmostEqual((qr_due - qr_created).total_seconds(), 900, delta=2)

        # FR-013: Even when open_due_at has elapsed (+2 minutes), active 15m QR session prevents sweep from cancelling!
        sweep_stats = await run_deadline_sweep(SimpleNamespace(app=app), now_utc=datetime.fromisoformat(open_due) + timedelta(minutes=2), reconcile_callback=reconcile_transfer_event)
        self.assertEqual(sweep_stats["cancelled_open_windows"], 0)
        self.assertIsNone(self.requests[0]["recruitment_paused_at"])

        # Delayed webhook reconciliation: bank_completed_at was inside [qr_created, qr_due] even though webhook arrives after!
        bank_completed = qr_due - timedelta(minutes=1)
        wh_body = json.dumps({
            "provider_transaction_id": "TX-ON-TIME-LATE-WEBHOOK",
            "reference": sess["reference"],
            "amount_received_vnd": 960_000,
            "bank_completed_at": bank_completed.isoformat(),
        }).encode("utf-8")
        wh_res = await self.client.post(
            "/api/webhooks/payments/sepay",
            headers={"Authorization": "Apikey test-webhook-secret", "Content-Type": "application/json"},
            content=wh_body,
        )
        self.assertEqual(wh_res.status_code, 200)
        self.assertEqual(wh_res.json()["status"], "matched")
        self.assertEqual(self.engagements[0]["status"], "assigned")
        self.assertEqual(self.applications[1]["status"], "closed_unselected")
        self.assertTrue(all(e["status"] == "pending" and e.get("sent_at") is None for e in self.emails))

        # Replay identical webhook -> idempotent ignore, zero duplicate emails/ledger (18-A10d)
        email_count_before = len(self.emails)
        wh_replay = await self.client.post(
            "/api/webhooks/payments/sepay",
            headers={"Authorization": "Apikey test-webhook-secret", "Content-Type": "application/json"},
            content=wh_body,
        )
        self.assertEqual(wh_replay.status_code, 200)
        self.assertEqual(wh_replay.json()["status"], "ignored_duplicate")
        self.assertEqual(len(self.emails), email_count_before)

    async def test_fr013_expired_open_window_pauses_and_late_underpaid_exceptions(self):
        now = datetime.now(timezone.utc)
        self.obligations = [{
            "id": "44444444-4444-4444-8444-444444444444",
            "engagement_id": str(ENG_ID),
            "kind": "postpaid_deposit",
            "amount_due_vnd": 100_000,
            "open_due_at": (now - timedelta(hours=2)).isoformat(),
            "status": "open",
        }]
        self.sessions = [{
            "id": "55555555-5555-4555-8555-000000000001",
            "obligation_id": "44444444-4444-4444-8444-444444444444",
            "qr_created_at": (now - timedelta(hours=1)).isoformat(),
            "payment_due_at": (now - timedelta(minutes=45)).isoformat(),
            "reference": "TBEXPIRED1",
            "amount_vnd": 100_000,
            "status": "open",
        }]
        # Expired QR & elapsed open window -> cancels engagement + sets recruitment_paused_at (FR-013)
        stats = await run_deadline_sweep(SimpleNamespace(app=app), now_utc=now, reconcile_callback=reconcile_transfer_event)
        self.assertEqual(stats["expired_qr_sessions"], 1)
        self.assertEqual(stats["cancelled_open_windows"], 1)
        self.assertIsNotNone(self.requests[0]["recruitment_paused_at"])
        self.assertEqual(self.applications[1]["status"], "pending")

        # Underpaid transfer webhook -> exception(underpaid), not assigned!
        sig = hmac.new(b"test-webhook-secret", b'{"provider_transaction_id":"TX-UNDER","reference":"TBEXPIRED1","amount_received_vnd":50000,"bank_completed_at":"2026-12-02T10:00:00+00:00"}', hashlib.sha256).hexdigest()
        res_u = await self.client.post(
            "/api/webhooks/payments/vietqr",
            headers={"Authorization": f"sha256={sig}", "Content-Type": "application/json"},
            content=b'{"provider_transaction_id":"TX-UNDER","reference":"TBEXPIRED1","amount_received_vnd":50000,"bank_completed_at":"2026-12-02T10:00:00+00:00"}',
        )
        self.assertEqual(res_u.status_code, 200)
        self.assertEqual(res_u.json()["exception_reason"], "underpaid")

    async def test_postpaid_deposit_refund_uses_on_conflict_deposit_ledger_id(self):
        now = datetime.now(timezone.utc)
        self.engagements[0]["status"] = "awaiting_payment"
        self.engagements[0]["payment_plan"] = "postpaid"
        self.obligations = [
            {
                "id": "44444444-4444-4444-8444-444444444444",
                "engagement_id": str(ENG_ID),
                "kind": "postpaid_fee",
                "amount_due_vnd": 960_000,
                "open_due_at": (now + timedelta(hours=12)).isoformat(),
                "status": "pending",
            },
            {
                "id": "44444444-4444-4444-8444-444444444445",
                "engagement_id": str(ENG_ID),
                "kind": "postpaid_deposit",
                "amount_due_vnd": 100_000,
                "open_due_at": (now - timedelta(hours=24)).isoformat(),
                "status": "paid",
            },
        ]
        self.ledger = [
            {
                "id": "66666666-6666-4666-8666-000000000099",
                "engagement_id": str(ENG_ID),
                "obligation_id": "44444444-4444-4444-8444-444444444445",
                "provider_transaction_id": "TX-DEP-01",
                "amount_received_vnd": 100_000,
                "status": "matched",
            }
        ]
        self.sessions = [
            {
                "id": "55555555-5555-4555-8555-000000000009",
                "obligation_id": "44444444-4444-4444-8444-444444444444",
                "qr_created_at": (now - timedelta(minutes=2)).isoformat(),
                "payment_due_at": (now + timedelta(minutes=13)).isoformat(),
                "reference": "TBPOSTPAID1",
                "amount_vnd": 960_000,
                "status": "open",
            }
        ]
        wh_body = json.dumps(
            {
                "provider_transaction_id": "TX-POSTPAID-FEE-1",
                "reference": "TBPOSTPAID1",
                "amount_received_vnd": 960_000,
                "bank_completed_at": now.isoformat(),
            }
        ).encode("utf-8")
        wh_res = await self.client.post(
            "/api/webhooks/payments/sepay",
            headers={"Authorization": "Apikey test-webhook-secret", "Content-Type": "application/json"},
            content=wh_body,
        )
        self.assertEqual(wh_res.status_code, 200, wh_res.text)
        self.assertEqual(len(self.deposit_refund_post_params), 1)
        self.assertEqual(self.deposit_refund_post_params[0].get("on_conflict"), "deposit_ledger_id")


if __name__ == "__main__":
    unittest.main()
