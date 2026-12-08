"""Wave 006 PA5 regression suite (T033): UC-17a schedule_reports insert & multi-slot flexible capacity, /bookings & /transactions scoping, deadline_sweep, support supplements, and Admin U1 notes/disbursement."""

from __future__ import annotations

import json
import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from uuid import UUID

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app  # noqa: E402
from services.deadline_sweep import run_deadline_sweep  # noqa: E402

ADMIN_ID = UUID("00000000-0000-4000-8000-000000000001")
LEARNER_ID = UUID("00000000-0000-4000-8000-000000000002")
TUTOR_ID = UUID("00000000-0000-4000-8000-000000000005")
ENG_ID = UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")
ENG_FIXED_ID = UUID("aaaaaaaa-aaaa-4aaa-8aaa-bbbbbbbbbbbb")
ENG_PAUSED_CANCELLED_ID = UUID("aaaaaaaa-aaaa-4aaa-8aaa-cccccccccccc")
ENG_REOPENED_CANCELLED_ID = UUID("aaaaaaaa-aaaa-4aaa-8aaa-dddddddddddd")
REQ_ID = UUID("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")
REQ_FIXED_ID = UUID("bbbbbbbb-bbbb-4bbb-8bbb-cccccccccccc")
REQ_PAUSED_ID = UUID("bbbbbbbb-bbbb-4bbb-8bbb-eeeeeeeeeeee")
REQ_REOPENED_ID = UUID("bbbbbbbb-bbbb-4bbb-8bbb-dddddddddddd")
APP_ID = UUID("cccccccc-cccc-4ccc-8ccc-cccccccccccc")
RESERVE_ID = UUID("dddddddd-dddd-4ddd-8ddd-dddddddddddd")
TKT_ID = UUID("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee")
PAY_ID = UUID("ffffffff-ffff-4fff-8fff-ffffffffffff")


class Pa5BookingsSupportDisputesRegressionTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        os.environ["EMAIL_PROVIDER"] = "disabled"
        self.caller_id = TUTOR_ID
        self.is_admin = False
        self.is_tutor = True
        self.active_role = "tutor"

        now_utc = datetime.now(timezone.utc)
        paid_2h_ago = (now_utc - timedelta(hours=2)).isoformat()
        overdue_30h_ago = (now_utc - timedelta(hours=30)).isoformat()

        self.engagements = [
            {
                "id": str(ENG_ID),
                "tuition_request_id": str(REQ_ID),
                "selected_application_id": str(APP_ID),
                "learner_id": str(LEARNER_ID),
                "tutor_id": str(TUTOR_ID),
                "selected_at": paid_2h_ago,
                "payment_plan": "postpaid",
                "commission_rate": 0.35,
                "tuition_amount_vnd": 250_000,
                "tuition_unit": "session",
                "sessions_per_week": 2,
                "session_duration_minutes": 90,
                "monthly_tuition_vnd": 2_000_000,
                "fee_due_vnd": 700_000,
                "status": "trial_pending",
                "contact_released_at": paid_2h_ago,
                "official_start_date": None,
                "updated_at": paid_2h_ago,
            },
            {
                "id": str(ENG_FIXED_ID),
                "tuition_request_id": str(REQ_FIXED_ID),
                "selected_application_id": None,
                "learner_id": str(LEARNER_ID),
                "tutor_id": str(TUTOR_ID),
                "selected_at": overdue_30h_ago,
                "payment_plan": "prepaid",
                "commission_rate": 0.30,
                "tuition_amount_vnd": 250_000,
                "tuition_unit": "session",
                "sessions_per_week": 2,
                "session_duration_minutes": 90,
                "monthly_tuition_vnd": 2_000_000,
                "fee_due_vnd": 600_000,
                "status": "assigned",
                "contact_released_at": overdue_30h_ago,
                "official_start_date": None,
                "updated_at": overdue_30h_ago,
            },
            {
                "id": str(ENG_PAUSED_CANCELLED_ID),
                "tuition_request_id": str(REQ_PAUSED_ID),
                "selected_application_id": None,
                "learner_id": str(LEARNER_ID),
                "tutor_id": str(TUTOR_ID),
                "selected_at": overdue_30h_ago,
                "payment_plan": "prepaid",
                "commission_rate": 0.30,
                "tuition_amount_vnd": 250_000,
                "tuition_unit": "session",
                "sessions_per_week": 2,
                "session_duration_minutes": 90,
                "monthly_tuition_vnd": 2_000_000,
                "fee_due_vnd": 600_000,
                "status": "cancelled",
                "contact_released_at": None,
                "official_start_date": None,
                "updated_at": overdue_30h_ago,
            },
            {
                "id": str(ENG_REOPENED_CANCELLED_ID),
                "tuition_request_id": str(REQ_REOPENED_ID),
                "selected_application_id": None,
                "learner_id": str(LEARNER_ID),
                "tutor_id": str(TUTOR_ID),
                "selected_at": overdue_30h_ago,
                "payment_plan": "prepaid",
                "commission_rate": 0.30,
                "tuition_amount_vnd": 250_000,
                "tuition_unit": "session",
                "sessions_per_week": 2,
                "session_duration_minutes": 90,
                "monthly_tuition_vnd": 2_000_000,
                "fee_due_vnd": 600_000,
                "status": "cancelled",
                "contact_released_at": None,
                "official_start_date": None,
                "updated_at": overdue_30h_ago,
            },
        ]
        self.requests = [
            {
                "id": str(REQ_ID),
                "user_id": str(LEARNER_ID),
                "title": "Toán 10 Cuối Tuần",
                "subject": "Toán",
                "grade": "grade_10",
                "schedule_type": "flexible",
                "sessions_per_week": 2,
                "session_minutes": 90,
                "status": "available",
                "recruitment_paused_at": None,
            },
            {
                "id": str(REQ_FIXED_ID),
                "user_id": str(LEARNER_ID),
                "title": "Lý 11 Lịch Cố Định",
                "subject": "Vật lý",
                "grade": "grade_11",
                "schedule_type": "fixed",
                "sessions_per_week": 2,
                "session_minutes": 90,
                "status": "assigned",
                "recruitment_paused_at": None,
            },
            {
                "id": str(REQ_PAUSED_ID),
                "user_id": str(LEARNER_ID),
                "title": "Văn 9 Đang Tạm Dừng Tuyển",
                "subject": "Ngữ văn",
                "grade": "grade_9",
                "schedule_type": "flexible",
                "sessions_per_week": 2,
                "session_minutes": 90,
                "status": "available",
                "recruitment_paused_at": paid_2h_ago,
            },
            {
                "id": str(REQ_REOPENED_ID),
                "user_id": str(LEARNER_ID),
                "title": "Hóa 12 Đã Mở Lại Tuyển",
                "subject": "Hóa học",
                "grade": "grade_12",
                "schedule_type": "flexible",
                "sessions_per_week": 2,
                "session_minutes": 90,
                "status": "available",
                "recruitment_paused_at": None,
            },
        ]
        self.availability_slots = [
            {"day_of_week": "saturday", "start_time": "08:00", "end_time": "18:00"},
        ]
        self.schedule_reports: list[dict] = []
        self.raw_report_insert_payloads: list[dict] = []
        self.tickets = [
            {
                "id": str(TKT_ID),
                "engagement_id": str(ENG_ID),
                "opened_by": str(TUTOR_ID),
                "category": "insurance",
                "description": "Lớp dừng sớm",
                "status": "awaiting_evidence",
                "created_at": paid_2h_ago,
            }
        ]
        self.supplements = [
            {
                "id": "supp-1",
                "ticket_id": str(TKT_ID),
                "author_id": str(TUTOR_ID),
                "note": "Đã bổ sung ảnh tin nhắn.",
                "created_at": now_utc.isoformat(),
            }
        ]
        self.decisions = [
            {
                "id": "dec-1",
                "ticket_id": str(TKT_ID),
                "decided_by": str(ADMIN_ID),
                "outcome": "clarification_requested",
                "reason": "Vui lòng gửi thêm lịch sử buổi học.",
                "verified_start_date": None,
                "verified_sessions_taught": None,
                "approved_refund_vnd": None,
                "decided_at": now_utc.isoformat(),
            }
        ]
        self.obligations = [
            {
                "id": "ob-expired",
                "engagement_id": str(ENG_ID),
                "kind": "postpaid_deposit",
                "amount_due_vnd": 100_000,
                "open_due_at": (now_utc - timedelta(hours=25)).isoformat(),
                "status": "pending",
                "created_at": overdue_30h_ago,
            }
        ]
        self.applications = [
            {"id": str(APP_ID), "request_id": str(REQ_ID), "tutor_id": str(TUTOR_ID), "status": "selected"},
            {"id": str(RESERVE_ID), "request_id": str(REQ_ID), "tutor_id": "22222222-2222-4222-8222-222222222222", "status": "pending"},
        ]
        self.emails: list[dict] = []
        self.seen_queries: list[tuple[str, dict[str, str]]] = []
        self.rpc_calls: list[tuple[str, dict]] = []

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
        params = dict(req.url.params)
        self.seen_queries.append((path, params))

        if path == "/auth/v1/user":
            return httpx.Response(
                200,
                json={"id": str(self.caller_id), "email": "u@test.local", "email_confirmed_at": "2026-11-20T00:00:00Z"},
            )
        if path.startswith("/auth/v1/admin/users/"):
            uid = path.rsplit("/", 1)[-1]
            return httpx.Response(
                200,
                json={"id": uid, "email": f"{uid[:8]}@example.com", "email_confirmed_at": "2026-11-20T00:00:00Z"},
            )
        if path == "/rest/v1/profiles":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(self.caller_id),
                        "display_name": "Caller",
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
            return httpx.Response(200, json=[{"verification_status": "verified"}])
        if path == "/rest/v1/class_engagements":
            if req.method == "PATCH":
                patch = json.loads(req.content)
                target_id = params.get("id", "").replace("eq.", "")
                for e in self.engagements:
                    if not target_id or e["id"] == target_id:
                        e.update(patch)
                return httpx.Response(200, json=self.engagements)
            if "id" in params and params["id"].startswith("eq."):
                eid = params["id"].replace("eq.", "")
                return httpx.Response(200, json=[e for e in self.engagements if e["id"] == eid])
            rows = list(self.engagements)
            if "status" in params:
                sval = params["status"]
                if sval.startswith("eq."):
                    rows = [e for e in rows if e["status"] == sval[3:]]
                elif sval.startswith("in.(") and sval.endswith(")"):
                    allowed = set(sval[4:-1].split(","))
                    rows = [e for e in rows if e["status"] in allowed]
            return httpx.Response(200, json=rows)
        if path == "/rest/v1/tuition_requests":
            if req.method == "PATCH":
                patch = json.loads(req.content)
                target_id = params.get("id", "").replace("eq.", "")
                for r in self.requests:
                    if not target_id or r["id"] == target_id:
                        r.update(patch)
                return httpx.Response(200, json=self.requests)
            if "id" in params and params["id"].startswith("eq."):
                rid = params["id"].replace("eq.", "")
                return httpx.Response(200, json=[r for r in self.requests if r["id"] == rid])
            return httpx.Response(200, json=self.requests)
        if path == "/rest/v1/availability_slots":
            return httpx.Response(200, json=self.availability_slots)
        if path == "/rest/v1/payment_obligations":
            if req.method == "PATCH":
                patch = json.loads(req.content)
                for ob in self.obligations:
                    ob.update(patch)
                return httpx.Response(200, json=self.obligations)
            rows = list(self.obligations)
            if "kind" in params:
                kval = params["kind"]
                if kval.startswith("eq."):
                    rows = [o for o in rows if o["kind"] == kval[3:]]
                elif kval.startswith("in.(") and kval.endswith(")"):
                    allowed = set(kval[4:-1].split(","))
                    rows = [o for o in rows if o["kind"] in allowed]
            if "status" in params:
                sval = params["status"]
                if sval.startswith("eq."):
                    rows = [o for o in rows if o["status"] == sval[3:]]
                elif sval.startswith("in.(") and sval.endswith(")"):
                    allowed = set(sval[4:-1].split(","))
                    rows = [o for o in rows if o["status"] in allowed]
            return httpx.Response(200, json=rows)
        if path == "/rest/v1/payment_ledger":
            if params.get("obligation_id") == "eq.ob-expired":
                return httpx.Response(200, json=[])
            return httpx.Response(200, json=[{"id": "led-1", "reconciled_at": self.engagements[0]["contact_released_at"], "status": "matched"}])
        if path == "/rest/v1/schedule_reports":
            if req.method == "GET":
                return httpx.Response(200, json=self.schedule_reports)
            if req.method == "POST":
                body = json.loads(req.content)
                self.raw_report_insert_payloads.append(body)
                row = {"id": f"rep-{len(self.schedule_reports) + 1}", "status": "submitted", "reported_at": datetime.now(timezone.utc).isoformat(), **body}
                self.schedule_reports.append(row)
                return httpx.Response(201, json=[row])
        if path == "/rest/v1/support_tickets":
            return httpx.Response(200, json=self.tickets)
        if path == "/rest/v1/insurance_claims":
            return httpx.Response(200, json=[{"id": "cl-1", "engagement_id": str(ENG_ID), "ticket_id": str(TKT_ID), "calculated_refund_vnd": 300_000}])
        if path == "/rest/v1/rpc/submit_insurance_claim":
            return httpx.Response(409, json={"message": "19-A6: Duplicate insurance claim for engagement"})
        if path == "/rest/v1/ticket_supplements":
            return httpx.Response(200, json=self.supplements)
        if path == "/rest/v1/arbitration_decisions":
            return httpx.Response(200, json=[dict(d) for d in self.decisions])
        if path == "/rest/v1/deposit_refunds":
            return httpx.Response(
                200,
                json=[{"id": "dr-1", "engagement_id": str(ENG_ID), "approved_amount_vnd": 100_000, "status": "approved", "created_at": datetime.now(timezone.utc).isoformat()}],
            )
        if path == "/rest/v1/payouts":
            return httpx.Response(
                200,
                json=[{"id": str(PAY_ID), "decision_id": "dec-1", "amount_vnd": 300_000, "status": "approved", "created_at": datetime.now(timezone.utc).isoformat()}],
            )
        if path == "/rest/v1/class_applications":
            if req.method == "PATCH":
                patch = json.loads(req.content)
                target_id = params.get("id", "").replace("eq.", "")
                for a in self.applications:
                    if not target_id or a["id"] == target_id:
                        a.update(patch)
                return httpx.Response(200, json=self.applications)
            return httpx.Response(200, json=self.applications)
        if path == "/rest/v1/payment_sessions":
            return httpx.Response(200, json=[])
        if path == "/rest/v1/rpc/supplement_support_ticket":
            args = json.loads(req.content)
            self.rpc_calls.append(("supplement_support_ticket", args))
            return httpx.Response(200, json={"ticket_id": str(TKT_ID), "supplement_id": "supp-2", "status": "under_review", "deduplicated": False})
        if path == "/rest/v1/rpc/get_admin_arbitration_notes":
            args = json.loads(req.content)
            self.rpc_calls.append(("get_admin_arbitration_notes", args))
            return httpx.Response(
                200,
                json=[{"decision_id": "dec-1", "internal_note": "Đã gọi xác minh", "admin_contact_record": "Gọi 19h05 ngày 06/12"}],
            )
        if path == "/rest/v1/rpc/record_arbitration_decision":
            args = json.loads(req.content)
            self.rpc_calls.append(("record_arbitration_decision", args))
            return httpx.Response(
                200,
                json={
                    "ticket_id": str(TKT_ID),
                    "decision_id": "dec-2",
                    "payout_id": str(PAY_ID),
                    "ticket_status": "resolved",
                    "engagement_status": "cancelled" if args.get("p_action") == "approve_unapplied_payment_refund" else "assigned",
                    "deduplicated": False,
                },
            )
        if path == "/rest/v1/rpc/complete_manual_disbursement":
            args = json.loads(req.content)
            self.rpc_calls.append(("complete_manual_disbursement", args))
            return httpx.Response(
                200,
                json={
                    "kind": "payout",
                    "record_id": str(PAY_ID),
                    "status": "completed",
                    "tutor_id": str(TUTOR_ID),
                    "amount_vnd": 300_000,
                    "transfer_reference": args["p_transfer_reference"],
                    "deduplicated": False,
                },
            )
        if path == "/rest/v1/email_notifications":
            if req.method == "POST":
                body = json.loads(req.content)
                self.emails.append(body)
                return httpx.Response(201, json=[{"id": f"em-{len(self.emails)}", "attempt_count": 0, **body}])
            return httpx.Response(200, json=[])
        return httpx.Response(200, json=[])

    async def test_schedule_report_omits_status_allows_same_day_flexible_slots_and_strips_17a_a6(self):
        future_day = (datetime.now(timezone.utc) + timedelta(days=2)).replace(
            hour=9, minute=0, second=0, microsecond=0
        )
        trial_start = future_day.isoformat()
        trial_end = (future_day + timedelta(minutes=90)).isoformat()

        # Overlapping same-day slots -> 422
        overlap_res = await self.client.post(
            f"/api/bookings/engagements/{ENG_ID}/schedule-report",
            headers={"Authorization": "Bearer tutor-token"},
            json={
                "operation_id": "11111111-1111-4111-8111-111111111111",
                "first_trial_start_at": trial_start,
                "first_trial_end_at": trial_end,
                "weekly_slots": [
                    {"weekday": "saturday", "start_time": "08:30", "end_time": "10:00"},
                    {"weekday": "saturday", "start_time": "09:30", "end_time": "11:00"},
                ],
            },
        )
        self.assertEqual(overlap_res.status_code, 422)

        # Two non-overlapping Saturday slots within 08:00-18:00 window -> 201 and omits "status"
        ok_res = await self.client.post(
            f"/api/bookings/engagements/{ENG_ID}/schedule-report",
            headers={"Authorization": "Bearer tutor-token"},
            json={
                "operation_id": "22222222-2222-4222-8222-222222222222",
                "first_trial_start_at": trial_start,
                "first_trial_end_at": trial_end,
                "weekly_slots": [
                    {"weekday": "saturday", "start_time": "08:30", "end_time": "10:00"},
                    {"weekday": "saturday", "start_time": "14:00", "end_time": "15:30"},
                ],
            },
        )
        self.assertEqual(ok_res.status_code, 201)
        self.assertEqual(len(self.raw_report_insert_payloads), 1)
        self.assertNotIn("status", self.raw_report_insert_payloads[0])

        # Duplicate report with different operation_id -> 409 without "(17a-A6)"
        dup_res = await self.client.post(
            f"/api/bookings/engagements/{ENG_ID}/schedule-report",
            headers={"Authorization": "Bearer tutor-token"},
            json={
                "operation_id": "33333333-3333-4333-8333-333333333333",
                "first_trial_start_at": trial_start,
                "first_trial_end_at": trial_end,
                "weekly_slots": [
                    {"weekday": "saturday", "start_time": "08:30", "end_time": "10:00"},
                    {"weekday": "saturday", "start_time": "14:00", "end_time": "15:30"},
                ],
            },
        )
        self.assertEqual(dup_res.status_code, 409)
        self.assertNotIn("17a-A6", dup_res.json().get("detail", ""))

    async def test_bookings_overview_paused_reopen_and_strict_role_ownership_scoping(self):
        self.caller_id = LEARNER_ID
        self.active_role = "learner"
        res = await self.client.get(
            "/api/bookings/overview",
            headers={"Authorization": "Bearer learner-token"},
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        paused_req_ids = [item["tuition_request_id"] for item in body["paused_reopen_items"]]
        self.assertIn(str(REQ_PAUSED_ID), paused_req_ids)
        self.assertNotIn(str(REQ_REOPENED_ID), paused_req_ids)

        ticket_queries = [p for path, p in self.seen_queries if path == "/rest/v1/support_tickets"]
        self.assertTrue(any(p.get("opened_by") == f"eq.{LEARNER_ID}" for p in ticket_queries))

        # T044: Dual-role user in Tutor Mode with 0 tutor engagements must NOT leak Learner-opened tickets
        self.is_tutor = True
        self.active_role = "tutor"
        self.tickets.append(
            {
                "id": "tkt-learner-only",
                "engagement_id": "eng-learner-only",
                "opened_by": str(LEARNER_ID),
                "category": "general",
                "description": "Phiếu hỗ trợ phía người học",
                "status": "open",
            }
        )
        self.seen_queries.clear()
        tutor_empty_res = await self.client.get(
            "/api/bookings/overview",
            headers={"Authorization": "Bearer dual-role-tutor-token"},
        )
        self.assertEqual(tutor_empty_res.status_code, 200)
        self.assertEqual(tutor_empty_res.json()["role"], "tutor")
        self.assertEqual(tutor_empty_res.json()["tickets"], [])
        self.assertFalse(any(path == "/rest/v1/support_tickets" for path, _ in self.seen_queries))

    async def test_transactions_list_scoping_type_refund_filter_and_409_existing_id(self):
        tx_res = await self.client.get(
            "/api/transactions?type=refund",
            headers={"Authorization": "Bearer tutor-token"},
        )
        self.assertEqual(tx_res.status_code, 200)
        items = tx_res.json()["items"]
        self.assertEqual([item["engagement_id"] for item in items], [str(ENG_ID)])

        dr_queries = [p for path, p in self.seen_queries if path == "/rest/v1/deposit_refunds"]
        self.assertTrue(any("engagement_id" in p and "internal_note" not in p.get("select", "") for p in dr_queries))

        # Duplicate insurance claim returns 409 with existing_id
        self.engagements[0]["status"] = "active"
        dup_claim = await self.client.post(
            f"/api/transactions/{ENG_ID}/insurance/claim",
            headers={"Authorization": "Bearer tutor-token"},
            json={
                "operation_id": "44444444-4444-4444-8444-444444444444",
                "claim_kind": "pre_start",
                "reason": "Người học hủy lớp trước buổi đầu.",
                "sessions_taught": 0,
            },
        )
        self.assertEqual(dup_claim.status_code, 409)
        self.assertEqual(dup_claim.json().get("existing_id"), str(TKT_ID))

    async def test_deadline_sweep_marks_closed_unselected_and_skips_prepaid_fixed_overdue(self):
        self.engagements[0]["status"] = "fee_pending"
        fake_req = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(supabase_privileged=self.supa)))
        summary = await run_deadline_sweep(fake_req)
        self.assertEqual(summary["cancelled_open_windows"], 1)
        self.assertEqual(self.applications[0]["status"], "closed_unselected")
        self.assertEqual(self.applications[1]["status"], "pending")

        overdue_fixed = [
            em for em in self.emails
            if em.get("template_key") == "schedule_report_overdue" and str(ENG_FIXED_ID) in str(em.get("source_event_id", ""))
        ]
        self.assertEqual(len(overdue_fixed), 0)

    async def test_support_ticket_supplement_rpc_and_chronological_supplements_read(self):
        supp_res = await self.client.post(
            f"/api/support/tickets/{TKT_ID}/supplement",
            headers={"Authorization": "Bearer tutor-token"},
            json={
                "operation_id": "55555555-5555-4555-8555-555555555555",
                "description": "Gửi bổ sung minh chứng.",
                "evidence_paths": [f"{TUTOR_ID}/ev1.png"],
            },
        )
        self.assertEqual(supp_res.status_code, 200)
        self.assertTrue(any(name == "supplement_support_ticket" for name, _ in self.rpc_calls))

        detail_res = await self.client.get(
            f"/api/support/tickets/{TKT_ID}",
            headers={"Authorization": "Bearer tutor-token"},
        )
        self.assertEqual(detail_res.status_code, 200)
        self.assertEqual(len(detail_res.json()["supplements"]), 1)

    async def test_admin_disputes_forwards_internal_notes_merges_reader_rpcs_and_notifies_tutor_id(self):
        self.caller_id = ADMIN_ID
        self.is_admin = True

        detail_res = await self.client.get(
            f"/api/admin/disputes/{TKT_ID}",
            headers={"Authorization": "Bearer admin-token"},
        )
        self.assertEqual(detail_res.status_code, 200)
        dec0 = detail_res.json()["decisions"][0]
        self.assertEqual(dec0["outcome"], "clarification_requested")
        self.assertEqual(dec0["reason"], "Vui lòng gửi thêm lịch sử buổi học.")
        self.assertEqual(dec0["internal_note"], "Đã gọi xác minh")
        self.assertEqual(dec0["admin_contact_record"], "Gọi 19h05 ngày 06/12")

        post_dec = await self.client.post(
            f"/api/admin/disputes/{TKT_ID}/decisions",
            headers={"Authorization": "Bearer admin-token"},
            json={
                "operation_id": "66666666-6666-4666-8666-666666666666",
                "action": "approve_insurance_refund",
                "participant_reason": "Xác nhận hoàn theo tỷ lệ số buổi đã dạy.",
                "internal_note": "Đối chiếu sao kê khớp",
                "admin_contact_record": "Liên hệ học viên lúc 20:00",
                "verified_start_date": "2026-12-01",
                "verified_sessions_taught": 2,
                "approved_refund_vnd": 300_000,
                "learner_reopen_consent": True,
            },
        )
        self.assertEqual(post_dec.status_code, 201)
        rec_args = dict(self.rpc_calls)["record_arbitration_decision"]
        self.assertEqual(rec_args["p_internal_note"], "Đối chiếu sao kê khớp")
        self.assertEqual(rec_args["p_admin_contact_record"], "Liên hệ học viên lúc 20:00")

        self.emails.clear()
        comp_res = await self.client.post(
            f"/api/admin/payouts/payout/{PAY_ID}/complete",
            headers={"Authorization": "Bearer admin-token"},
            json={
                "operation_id": "77777777-7777-4777-8777-777777777777",
                "transfer_reference": "FT263419988",
                "proof_storage_path": "support/proof-ft263419988.png",
            },
        )
        self.assertEqual(comp_res.status_code, 200)
        self.assertEqual(len(self.emails), 1)
        self.assertEqual(self.emails[0]["recipient_id"], str(TUTOR_ID))

    async def test_schedule_report_rejects_duplicate_weekday_when_enough_distinct_days_available(self):
        self.availability_slots = [
            {"day_of_week": "tuesday", "start_time": "17:00", "end_time": "21:00"},
            {"day_of_week": "thursday", "start_time": "17:00", "end_time": "21:00"},
            {"day_of_week": "saturday", "start_time": "08:00", "end_time": "18:00"},
        ]
        future_day = (datetime.now(timezone.utc) + timedelta(days=2)).replace(
            hour=9, minute=0, second=0, microsecond=0
        )
        dup_weekday_res = await self.client.post(
            f"/api/bookings/engagements/{ENG_ID}/schedule-report",
            headers={"Authorization": "Bearer tutor-token"},
            json={
                "operation_id": "88888888-8888-4888-8888-888888888888",
                "first_trial_start_at": future_day.isoformat(),
                "first_trial_end_at": (future_day + timedelta(minutes=90)).isoformat(),
                "weekly_slots": [
                    {"weekday": "saturday", "start_time": "08:30", "end_time": "10:00"},
                    {"weekday": "saturday", "start_time": "14:00", "end_time": "15:30"},
                ],
            },
        )
        self.assertEqual(dup_weekday_res.status_code, 422)
        self.assertIn("khác nhau", dup_weekday_res.json()["detail"])

    async def test_admin_disputes_forwards_ledger_id_and_isolates_payment_ticket_learner_notifications(self):
        self.caller_id = ADMIN_ID
        self.is_admin = True
        self.tickets[0]["category"] = "payment"
        target_ledger_id = "99999999-9999-4999-8999-999999999991"

        res = await self.client.post(
            f"/api/admin/disputes/{TKT_ID}/decisions",
            headers={"Authorization": "Bearer admin-token"},
            json={
                "operation_id": "99999999-9999-4999-8999-999999999992",
                "action": "approve_unapplied_payment_refund",
                "participant_reason": "Hoàn tiền khoản chuyển khoản ngoại lệ cũ chưa xử lý.",
                "approved_refund_vnd": 480_000,
                "learner_reopen_consent": True,
                "ledger_id": target_ledger_id,
            },
        )
        self.assertEqual(res.status_code, 201)
        rec_args = dict(self.rpc_calls)["record_arbitration_decision"]
        self.assertEqual(rec_args["p_ledger_id"], target_ledger_id)

        learner_emails = [em for em in self.emails if em.get("recipient_id") == str(LEARNER_ID)]
        self.assertEqual(len(learner_emails), 1)
        self.assertEqual(learner_emails[0]["body_context"]["learner_href"], "/bookings")
        self.assertEqual(learner_emails[0]["body_context"]["ticket_category"], "payment")

    async def test_transactions_list_survives_non_blocking_sweep_failure(self):
        with patch("routers.transactions.sweep_overdue_opening_windows", side_effect=RuntimeError("transient sweep timeout")):
            res = await self.client.get(
                "/api/transactions?type=refund",
                headers={"Authorization": "Bearer tutor-token"},
            )
        self.assertEqual(res.status_code, 200)
        self.assertEqual([item["engagement_id"] for item in res.json()["items"]], [str(ENG_ID)])


if __name__ == "__main__":
    unittest.main()
