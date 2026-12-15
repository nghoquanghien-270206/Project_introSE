"""Tests for Dual-Channel Notifications (In-App Bell + X5 Email), Class Match Alerts, DEC-02 & Vietnamese Exceptions."""

from __future__ import annotations

import json
import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch
from uuid import UUID

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app  # noqa: E402
from routers.admin_disputes import EXCEPTION_REASON_LABELS, format_exception_reason_vi  # noqa: E402
from services.class_match_notifications import (
    matches_tutor,
    notify_matching_tutors,
    notify_preferred_tutor,
)  # noqa: E402
from services.deadline_sweep import notify_parties_on_expiry  # noqa: E402
from services.notifications import (  # noqa: E402
    build_notification_content,
    deliver_notification_row,
    dispatch_pending_notifications,
    enqueue_notification,
    render_body,
    render_html_body,
)

LEARNER_ID = UUID("00000000-0000-4000-8000-000000000002")
TUTOR_ID = UUID("00000000-0000-4000-8000-000000000005")
EVENT_ID = UUID("11111111-1111-4111-8111-111111111111")
NOTIF_ID = UUID("22222222-2222-4222-8222-222222222222")


class DualChannelNotificationsTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.user_notifications: list[dict] = []
        self.email_notifications: list[dict] = []
        self.notification_post_params: list[tuple[str, dict[str, str]]] = []
        self.email_get_calls: int = 0
        self.last_email_get_params: dict[str, str] = {}
        self.rpc_calls: list[tuple[str, dict]] = []
        self.confirmed_emails: dict[str, str] = {
            str(TUTOR_ID): "tutor@example.com",
            str(LEARNER_ID): "learner@example.com",
        }
        self.tutor_profiles_pool: list[dict] = [
            {
                "id": "55555555-5555-4555-8555-555555555551",
                "account_id": str(TUTOR_ID),
                "verification_status": "verified",
                "is_public": True,
                "approved_subjects": ["Toán học"],
                "approved_grade_levels": ["grade_9"],
                "teaching_formats": ["in_person"],
                "teaching_areas": ["TP. Thủ Đức"],
            },
            {
                "id": "55555555-5555-4555-8555-555555555552",
                "account_id": str(LEARNER_ID),
                "verification_status": "verified",
                "is_public": True,
                "approved_subjects": ["Toán học"],
                "approved_grade_levels": ["grade_9"],
                "teaching_formats": ["in_person"],
                "teaching_areas": ["Quận Thủ Đức"],
            },
        ]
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

    def _mock_supabase(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path == "/auth/v1/user":
            return httpx.Response(
                200,
                json={
                    "id": str(LEARNER_ID),
                    "email": "learner@example.com",
                    "email_confirmed_at": "2026-11-20T00:00:00Z",
                },
            )
        if path.startswith("/auth/v1/admin/users/"):
            uid = path.rsplit("/", 1)[-1]
            email = self.confirmed_emails.get(uid)
            if not email:
                return httpx.Response(404, json={"message": "Not found"})
            return httpx.Response(
                200,
                json={
                    "id": uid,
                    "email": email,
                    "email_confirmed_at": "2026-11-20T00:00:00Z",
                },
            )
        if path == "/rest/v1/profiles":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": str(LEARNER_ID),
                        "display_name": "Phụ huynh A",
                        "contact_phone": "0901234567",
                        "avatar_url": "",
                        "active_role": "learner",
                        "is_parent": True,
                        "is_tutor": False,
                        "is_admin": False,
                    }
                ],
            )
        if path == "/rest/v1/tutor_profiles":
            rows = list(self.tutor_profiles_pool)
            id_eq = request.url.params.get("id")
            if id_eq and id_eq.startswith("eq."):
                target_pid = id_eq[3:]
                rows = [r for r in rows if str(r.get("id")) == target_pid]
            return httpx.Response(200, json=rows)
        if path == "/rest/v1/user_notifications":
            if request.method == "POST":
                self.notification_post_params.append((path, dict(request.url.params)))
                body = json.loads(request.content.decode("utf-8"))
                for existing in self.user_notifications:
                    if (
                        existing["source_event_type"] == body["source_event_type"]
                        and existing["source_event_id"] == body["source_event_id"]
                        and existing["recipient_id"] == body["recipient_id"]
                        and existing["template_key"] == body["template_key"]
                    ):
                        if request.url.params.get("on_conflict") != "source_event_type,source_event_id,recipient_id,template_key":
                            return httpx.Response(409, json={"code": "23505", "message": "duplicate key"})
                        return httpx.Response(201, json=[])
                row = {
                    "id": str(NOTIF_ID) if not self.user_notifications else f"33333333-3333-4333-8333-00000000000{len(self.user_notifications)}",
                    "read_at": None,
                    "created_at": "2026-12-07T07:00:00Z",
                    **body,
                }
                self.user_notifications.append(row)
                return httpx.Response(201, json=[row])
            if request.method == "GET":
                if "read_at" in request.url.params:
                    unread = [{"id": r["id"]} for r in self.user_notifications if r.get("read_at") is None]
                    return httpx.Response(200, json=unread)
                return httpx.Response(200, json=list(reversed(self.user_notifications)))
        if path == "/rest/v1/email_notifications":
            if request.method == "POST":
                self.notification_post_params.append((path, dict(request.url.params)))
                body = json.loads(request.content.decode("utf-8"))
                for existing in self.email_notifications:
                    if (
                        existing["source_event_type"] == body["source_event_type"]
                        and existing["source_event_id"] == body["source_event_id"]
                        and existing["recipient_id"] == body["recipient_id"]
                        and existing["template_key"] == body["template_key"]
                    ):
                        if request.url.params.get("on_conflict") != "source_event_type,source_event_id,recipient_id,template_key":
                            return httpx.Response(409, json={"code": "23505", "message": "duplicate key"})
                        return httpx.Response(201, json=[])
                row = {
                    "id": f"em-{len(self.email_notifications) + 1}",
                    "attempt_count": 0,
                    "created_at": "2026-12-07T07:00:00Z",
                    **body,
                }
                self.email_notifications.append(row)
                return httpx.Response(201, json=[row])
            if request.method == "PATCH":
                patch_body = json.loads(request.content.decode("utf-8"))
                target_id = request.url.params.get("id", "").replace("eq.", "")
                for row in self.email_notifications:
                    if row["id"] == target_id:
                        row.update(patch_body)
                        return httpx.Response(200, json=[row])
                return httpx.Response(200, json=[])
            if request.method == "GET":
                self.email_get_calls += 1
                self.last_email_get_params = dict(request.url.params)
                return httpx.Response(200, json=[r for r in self.email_notifications if r.get("status") in ("pending", "failed")])
        if path == "/rest/v1/rpc/mark_user_notifications_read":
            body = json.loads(request.content.decode("utf-8"))
            self.rpc_calls.append((path, body))
            pid = body.get("p_notification_id")
            updated = 0
            for row in self.user_notifications:
                if row.get("read_at") is None and (pid is None or row["id"] == pid):
                    row["read_at"] = "2026-12-07T07:05:00Z"
                    updated += 1
            unread = sum(1 for r in self.user_notifications if r.get("read_at") is None)
            return httpx.Response(200, json={"updated_count": updated, "unread_count": unread})
        return httpx.Response(200, json=[])

    async def test_enqueue_writes_in_app_bell_even_when_email_disabled_or_unconfirmed(self):
        fake_req = type("Req", (), {"app": app})()
        self.confirmed_emails.pop(str(TUTOR_ID), None)

        with patch.dict(os.environ, {"EMAIL_PROVIDER": "smtp", "SUPABASE_SERVICE_ROLE_KEY": "svc-key"}):
            await enqueue_notification(
                fake_req,
                source_event_type="candidate_selected",
                source_event_id=str(EVENT_ID),
                recipient_id=str(TUTOR_ID),
                recipient_email="",
                template_key="candidate_selected",
            )

        with patch.dict(os.environ, {"EMAIL_PROVIDER": "disabled", "SUPABASE_SERVICE_ROLE_KEY": "svc-key"}):
            await enqueue_notification(
                fake_req,
                source_event_type="payment_receipt",
                source_event_id=str(NOTIF_ID),
                recipient_id=str(TUTOR_ID),
                recipient_email="",
                template_key="payment_receipt",
            )
            self.assertEqual(len(self.email_notifications), 0, "Disabled email mode must never write .local email rows")

    async def test_dec02_role_separated_expiry_never_leaks_tutor_fees_to_learner(self):
        fake_req = type("Req", (), {"app": app})()
        ce = {"id": str(EVENT_ID), "tutor_id": str(TUTOR_ID), "learner_id": str(LEARNER_ID)}

        with patch.dict(os.environ, {"EMAIL_PROVIDER": "disabled", "SUPABASE_SERVICE_ROLE_KEY": "svc-key"}):
            await notify_parties_on_expiry(fake_req, self.supa, ce)

        self.assertEqual(len(self.user_notifications), 2)
        self.assertEqual(len(self.email_notifications), 2)
        tutor_notif = next(n for n in self.user_notifications if n["recipient_id"] == str(TUTOR_ID))
        learner_notif = next(n for n in self.user_notifications if n["recipient_id"] == str(LEARNER_ID))

        self.assertEqual(tutor_notif["template_key"], "selection_expired_cancelled_tutor")
        self.assertEqual(tutor_notif["action_href"], "/applications")
        self.assertEqual(learner_notif["template_key"], "selection_expired_cancelled_learner")
        self.assertEqual(learner_notif["action_href"], "/bookings")

        learner_text = f"{learner_notif['title']} {learner_notif['body']}".lower()
        for forbidden in ("phí môi giới", "tiền cọc", "100.000", "30%", "35%"):
            self.assertNotIn(forbidden, learner_text)

    def test_schedule_report_overdue_and_multi_slot_content(self):
        overdue = build_notification_content("schedule_report_overdue")
        self.assertEqual(overdue["target_area"], "tutor")
        self.assertEqual(overdue["action_href"], "/tutors/schedule")

        multi_slot = build_notification_content(
            "schedule_report_submitted",
            body_context={
                "weekly_slots": [
                    {"day_of_week": "monday", "start_time": "17:00", "end_time": "18:30"},
                    {"day_of_week": "monday", "start_time": "19:00", "end_time": "20:30"},
                ]
            },
        )
        self.assertEqual(multi_slot["target_area"], "learner")
        self.assertIn("Thứ 2 (17:00–18:30)", multi_slot["body"])
        self.assertIn("Thứ 2 (19:00–20:30)", multi_slot["body"])
        self.assertIn("/bookings", render_body("schedule_report_submitted"))

        payment_learner = build_notification_content(
            "arbitration_decided",
            body_context={
                "ticket_id": str(EVENT_ID),
                "recipient_role": "learner",
                "ticket_category": "payment",
                "action": "approve_unapplied_payment_refund",
            },
        )
        self.assertEqual(payment_learner["action_href"], "/bookings")
        self.assertEqual(payment_learner["target_area"], "learner")
        self.assertNotIn("hoàn phí", payment_learner["body"].lower())

    async def test_class_match_notifications_skip_owner_and_match_normalized_area(self):
        fake_req = type("Req", (), {"app": app})()
        tuition = {
            "id": str(EVENT_ID),
            "user_id": str(LEARNER_ID),
            "status": "available",
            "subject": "Toán",
            "additional_subjects": [],
            "grade": "grade_9",
            "learning_mode": "in_person",
            "district": "Thủ Đức",
            "recruitment_paused_at": None,
            "needs_spec_review": False,
        }
        self.assertTrue(matches_tutor(self.tutor_profiles_pool[0], tuition))
        self.assertFalse(matches_tutor(self.tutor_profiles_pool[1], tuition))

        with patch.dict(os.environ, {"EMAIL_PROVIDER": "disabled", "SUPABASE_SERVICE_ROLE_KEY": "svc-key"}):
            queued = await notify_matching_tutors(fake_req, tuition)
        self.assertEqual(queued, 1)
        self.assertEqual(len(self.user_notifications), 1)
        self.assertEqual(self.user_notifications[0]["action_href"], f"/classes/{EVENT_ID}")

    async def test_exponential_backoff_and_abandoned_transition(self):
        fake_req = type("Req", (), {"app": app})()
        self.email_notifications.append(
            {
                "id": "em-retry-1",
                "source_event_type": "payment_receipt",
                "source_event_id": str(EVENT_ID),
                "recipient_id": str(TUTOR_ID),
                "recipient_email": "tutor@example.com",
                "template_key": "payment_receipt",
                "status": "failed",
                "attempt_count": 4,
                "next_retry_at": (datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat(),
            }
        )
        self.email_notifications.append(
            {
                "id": "em-future-2",
                "source_event_type": "payment_receipt",
                "source_event_id": str(NOTIF_ID),
                "recipient_id": str(TUTOR_ID),
                "recipient_email": "tutor@example.com",
                "template_key": "payment_receipt",
                "status": "failed",
                "attempt_count": 1,
                "next_retry_at": (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat(),
            }
        )
        with patch.dict(os.environ, {"EMAIL_PROVIDER": "smtp", "SMTP_HOST": "", "SUPABASE_SERVICE_ROLE_KEY": "svc-key"}):
            stats = await dispatch_pending_notifications(fake_req)
        self.assertEqual(self.email_get_calls, 1)
        self.assertIn("next_retry_at.is.null", self.last_email_get_params.get("or", ""))
        self.assertEqual(stats["abandoned"], 1)
        self.assertEqual(stats["skipped_backoff"], 1)
        self.assertEqual(self.email_notifications[0]["status"], "abandoned")
        self.assertIsNone(self.email_notifications[0]["next_retry_at"])

    async def test_notifications_rest_endpoints_list_read_and_read_all(self):
        fake_req = type("Req", (), {"app": app})()
        with patch.dict(os.environ, {"EMAIL_PROVIDER": "disabled", "SUPABASE_SERVICE_ROLE_KEY": "svc-key"}):
            await enqueue_notification(
                fake_req,
                source_event_type="ticket_submitted",
                source_event_id=str(EVENT_ID),
                recipient_id=str(LEARNER_ID),
                recipient_email="learner@example.com",
                template_key="ticket_submitted",
            )
            await enqueue_notification(
                fake_req,
                source_event_type="arbitration_decided",
                source_event_id=str(NOTIF_ID),
                recipient_id=str(LEARNER_ID),
                recipient_email="learner@example.com",
                template_key="arbitration_decided",
                body_context={"ticket_id": str(EVENT_ID)},
            )

        headers = {"Authorization": "Bearer test-token"}
        res_list = await self.client.get("/api/notifications", headers=headers)
        self.assertEqual(res_list.status_code, 200)
        self.assertEqual(res_list.headers.get("cache-control"), "private, no-store")
        body = res_list.json()
        self.assertEqual(body["unread_count"], 2)
        self.assertEqual(len(body["items"]), 2)

        first_id = body["items"][0]["id"]
        res_one = await self.client.post(f"/api/notifications/{first_id}/read", headers=headers)
        self.assertEqual(res_one.status_code, 200)
        self.assertEqual(res_one.json()["unread_count"], 1)

        res_all = await self.client.post("/api/notifications/read-all", headers=headers)
        self.assertEqual(res_all.status_code, 200)
        self.assertEqual(res_all.json()["unread_count"], 0)

    async def test_enqueue_drops_local_placeholder_even_when_email_disabled(self):
        fake_req = type("Req", (), {"app": app})()
        self.confirmed_emails.pop(str(TUTOR_ID), None)

        with patch.dict(os.environ, {"EMAIL_PROVIDER": "disabled", "SUPABASE_SERVICE_ROLE_KEY": "svc-key"}):
            res = await enqueue_notification(
                fake_req,
                source_event_type="candidate_selected",
                source_event_id=str(EVENT_ID),
                recipient_id=str(TUTOR_ID),
                recipient_email=f"tutor-{TUTOR_ID}@tutorbridge.local",
                template_key="candidate_selected",
            )
            self.assertIsNotNone(res)
            self.assertEqual(len(self.user_notifications), 1)
            self.assertEqual(len(self.email_notifications), 0)
            notif = self.user_notifications[0]
            self.assertEqual(notif["target_area"], "tutor")
            self.assertEqual(notif["action_href"], "/applications")
            self.assertIn("Quản trị viên", notif["body"])
            self.assertNotIn("người học chọn", notif["body"].lower())

    async def test_deliver_notification_row_abandons_local_address_and_dispatch_early_returns_when_disabled(self):
        fake_req = type("Req", (), {"app": app})()
        legacy_row = {
            "id": "em-local-1",
            "source_event_type": "payment_receipt",
            "source_event_id": str(EVENT_ID),
            "recipient_id": str(TUTOR_ID),
            "recipient_email": f"tutor-{TUTOR_ID}@tutorbridge.local",
            "template_key": "payment_receipt",
            "status": "pending",
            "attempt_count": 0,
        }
        self.email_notifications.append(legacy_row)

        with patch.dict(
            os.environ,
            {"EMAIL_PROVIDER": "resend", "RESEND_API_KEY": "", "SUPABASE_SERVICE_ROLE_KEY": "svc-key"},
        ):
            updated = await deliver_notification_row(fake_req, legacy_row)
            self.assertEqual(updated["status"], "abandoned")
            self.assertEqual(self.email_notifications[0]["status"], "abandoned")

        with patch.dict(os.environ, {"EMAIL_PROVIDER": "disabled", "SUPABASE_SERVICE_ROLE_KEY": "svc-key"}):
            stats_disabled = await dispatch_pending_notifications(fake_req)
            self.assertEqual(stats_disabled["checked"], 0)
            self.assertEqual(self.email_get_calls, 0)

    def test_vietnamese_payment_exception_reason_labels(self):
        for code in ("underpaid", "overpaid", "wrong_reference", "late", "duplicate", "unknown"):
            label = format_exception_reason_vi(code)
            self.assertIn(code, EXCEPTION_REASON_LABELS)
            self.assertNotEqual(label.lower(), code)

    async def test_preferred_tutor_invite_template_and_deduplication_with_class_match_alert(self):
        content = build_notification_content("preferred_tutor_invite", source_event_id=str(EVENT_ID))
        self.assertEqual(content["target_area"], "tutor")
        self.assertEqual(content["action_href"], f"/classes/{EVENT_ID}")
        self.assertIn("mời bạn ứng tuyển", content["title"].lower())

        fake_req = type("Req", (), {"app": app})()
        other_tutor_id = UUID("00000000-0000-4000-8000-000000000099")
        self.confirmed_emails[str(other_tutor_id)] = "other-tutor@example.com"
        self.tutor_profiles_pool.append(
            {
                "id": "55555555-5555-4555-8555-555555555553",
                "account_id": str(other_tutor_id),
                "verification_status": "verified",
                "is_public": True,
                "approved_subjects": ["Toán học"],
                "approved_grade_levels": ["grade_9"],
                "teaching_formats": ["in_person"],
                "teaching_areas": ["TP. Thủ Đức"],
            }
        )
        tuition = {
            "id": str(EVENT_ID),
            "user_id": str(LEARNER_ID),
            "status": "available",
            "subject": "Toán",
            "additional_subjects": [],
            "grade": "grade_9",
            "learning_mode": "in_person",
            "district": "Thủ Đức",
            "recruitment_paused_at": None,
            "needs_spec_review": False,
            "preferred_tutor_profile_id": "55555555-5555-4555-8555-555555555551",
        }

        with patch.dict(os.environ, {"EMAIL_PROVIDER": "disabled", "SUPABASE_SERVICE_ROLE_KEY": "svc-key"}):
            preferred_acc = await notify_preferred_tutor(fake_req, tuition)
            self.assertEqual(preferred_acc, str(TUTOR_ID))
            queued = await notify_matching_tutors(
                fake_req,
                tuition,
                exclude_account_ids={preferred_acc},
            )

        self.assertEqual(queued, 1)
        by_recipient = {n["recipient_id"]: n for n in self.user_notifications}
        self.assertEqual(len(self.user_notifications), 2)
        self.assertEqual(by_recipient[str(TUTOR_ID)]["template_key"], "preferred_tutor_invite")
        self.assertEqual(by_recipient[str(other_tutor_id)]["template_key"], "class_match_alert")

    async def test_duplicate_schedule_report_overdue_uses_on_conflict_without_warnings(self):
        fake_req = type("Req", (), {"app": app})()
        with patch.dict(os.environ, {"EMAIL_PROVIDER": "disabled", "SUPABASE_SERVICE_ROLE_KEY": "svc-key"}):
            with self.assertNoLogs("services.notifications", level="WARNING"):
                first = await enqueue_notification(
                    fake_req,
                    source_event_type="schedule_report_overdue",
                    source_event_id=EVENT_ID,
                    recipient_id=TUTOR_ID,
                    template_key="schedule_report_overdue",
                    deliver_now=False,
                )
                second = await enqueue_notification(
                    fake_req,
                    source_event_type="schedule_report_overdue",
                    source_event_id=EVENT_ID,
                    recipient_id=TUTOR_ID,
                    template_key="schedule_report_overdue",
                    deliver_now=False,
                )

        self.assertIsNotNone(first)
        self.assertIsNotNone(second)
        self.assertEqual(len(self.user_notifications), 1)
        self.assertEqual(len(self.email_notifications), 1)
        expected_conflict = "source_event_type,source_event_id,recipient_id,template_key"
        for post_path, post_params in self.notification_post_params:
            self.assertIn(post_path, ("/rest/v1/user_notifications", "/rest/v1/email_notifications"))
            self.assertEqual(post_params.get("on_conflict"), expected_conflict)

    async def test_in_app_only_notifications_skip_email_outbox_for_uc20_and_uc23(self):
        fake_req = type("Req", (), {"app": app})()
        with patch.dict(os.environ, {"EMAIL_PROVIDER": "disabled", "SUPABASE_SERVICE_ROLE_KEY": "svc-key"}):
            for key, ctx in (
                ("direct_message_unlocked", {"engagement_id": "eng-1", "recipient_role": "learner"}),
                ("direct_message_received", {"engagement_id": "eng-1", "recipient_role": "tutor"}),
                ("tutor_review_submitted", {"tutor_profile_id": "prof-1"}),
                ("tutor_review_updated", {"tutor_profile_id": "prof-1"}),
            ):
                rec = await enqueue_notification(
                    fake_req,
                    source_event_type=key,
                    source_event_id=f"src-{key}",
                    recipient_id=TUTOR_ID,
                    recipient_email="real.user@example.com",
                    template_key=key,
                    body_context=ctx,
                    in_app_only=True,
                )
                self.assertIsNotNone(rec)

        self.assertEqual(len(self.user_notifications), 4)
        self.assertEqual(len(self.email_notifications), 0)

    def test_html_email_template_minimalist_left_aligned_and_xss_escaped(self):
        with patch.dict(os.environ, {"FRONTEND_ORIGIN": "https://tutorbridge-web-chi.vercel.app"}):
            html_out = render_html_body(
                "direct_booking_declined",
                body_context={"decline_reason": '<script>alert("xss")</script>'},
                source_event_id=str(EVENT_ID),
            )
            self.assertIn("background-color:#f6f9fc", html_out)
            self.assertIn("text-align:left", html_out)
            self.assertIn(">Lớp học<", html_out)
            self.assertNotIn("X5 ·", html_out)
            self.assertNotIn("Auth ·", html_out)
            self.assertNotIn("<script>", html_out)
            self.assertIn("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;", html_out)
            self.assertIn("https://tutorbridge-web-chi.vercel.app/requests", html_out)

            chat_unlocked = build_notification_content(
                "direct_message_unlocked",
                source_event_id=str(EVENT_ID),
                body_context={"engagement_id": str(EVENT_ID), "recipient_role": "learner"},
            )
            self.assertIn("khung Chat", chat_unlocked["body"])
            self.assertNotIn("mục Tin nhắn", chat_unlocked["body"])

            suspended = build_notification_content(
                "tutor_profile_suspended",
                body_context={"suspended_reason": "Thiếu hồ sơ", "action_time_label": "15/12/2026 20:00"},
            )
            self.assertIn("giờ Việt Nam", suspended["body"])
            self.assertNotIn("UTC+7", suspended["body"])

    async def test_smtp_delivery_sends_multipart_alternative_plain_and_html(self):
        fake_req = type("Req", (), {"app": app})()
        record = {
            "id": "em-smtp-html-1",
            "source_event_type": "payment_receipt",
            "source_event_id": str(EVENT_ID),
            "recipient_id": str(TUTOR_ID),
            "recipient_email": "tutor@example.com",
            "template_key": "payment_receipt",
            "status": "pending",
            "attempt_count": 0,
        }
        self.email_notifications.append(record)
        sent_messages: list = []

        class _FakeSMTP:
            def __init__(self, host, port, timeout=10):
                self.host = host
                self.port = port

            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc, tb):
                return False

            def starttls(self):
                pass

            def login(self, user, password):
                pass

            def send_message(self, msg):
                sent_messages.append(msg)

        with (
            patch.dict(
                os.environ,
                {
                    "EMAIL_PROVIDER": "smtp",
                    "SMTP_HOST": "smtp.gmail.com",
                    "SMTP_PORT": "587",
                    "SMTP_USER": "sender@gmail.com",
                    "SMTP_PASSWORD": "secret",
                    "EMAIL_FROM": "TutorBridge <sender@gmail.com>",
                    "FRONTEND_ORIGIN": "https://tutorbridge-web-chi.vercel.app",
                    "SUPABASE_SERVICE_ROLE_KEY": "svc-key",
                },
            ),
            patch("services.notifications.smtplib.SMTP", _FakeSMTP),
        ):
            updated = await deliver_notification_row(fake_req, record)

        self.assertEqual(updated["status"], "sent")
        self.assertEqual(len(sent_messages), 1)
        msg = sent_messages[0]
        self.assertEqual(msg.get_content_type(), "multipart/alternative")
        parts = list(msg.iter_parts())
        self.assertEqual([p.get_content_type() for p in parts], ["text/plain", "text/html"])
        self.assertIn("https://tutorbridge-web-chi.vercel.app/transactions", parts[0].get_content())
        self.assertIn("background-color:#f6f9fc", parts[1].get_content())
        self.assertIn(">Giao dịch<", parts[1].get_content())

    async def test_resend_delivery_sends_both_plain_text_and_html(self):
        fake_req = type("Req", (), {"app": app})()
        record = {
            "id": "em-resend-html-1",
            "source_event_type": "direct_booking_invite",
            "source_event_id": str(EVENT_ID),
            "recipient_id": str(TUTOR_ID),
            "recipient_email": "tutor@example.com",
            "template_key": "direct_booking_invite",
            "status": "pending",
            "attempt_count": 0,
        }
        self.email_notifications.append(record)
        captured_payloads: list[dict] = []

        class _FakeAsyncClient:
            def __init__(self, timeout=10):
                self.timeout = timeout

            async def __aenter__(self):
                return self

            async def __aexit__(self, exc_type, exc, tb):
                return False

            async def post(self, url, headers=None, json=None):
                captured_payloads.append({"url": url, "json": json})
                return httpx.Response(200, json={"id": "re_12345"})

        with (
            patch.dict(
                os.environ,
                {
                    "EMAIL_PROVIDER": "resend",
                    "RESEND_API_KEY": "re_test_key",
                    "EMAIL_FROM": "TutorBridge <no-reply@tutorbridge.vn>",
                    "FRONTEND_ORIGIN": "https://tutorbridge-web-chi.vercel.app",
                    "SUPABASE_SERVICE_ROLE_KEY": "svc-key",
                },
            ),
            patch("services.notifications.httpx.AsyncClient", _FakeAsyncClient),
        ):
            updated = await deliver_notification_row(fake_req, record)

        self.assertEqual(updated["status"], "sent")
        self.assertEqual(updated["provider_message_id"], "re_12345")
        self.assertEqual(len(captured_payloads), 1)
        payload = captured_payloads[0]["json"]
        self.assertIn("text", payload)
        self.assertIn("html", payload)
        self.assertIn("background-color:#f6f9fc", payload["html"])
        self.assertIn(">Lớp học<", payload["html"])
        self.assertIn("Ghim ở đầu Bảng tin lớp", payload["html"])

    async def test_vercel_disable_background_sweep_delivers_direct_and_match_invites_immediately(self):
        fake_req = type("Req", (), {"app": app})()
        tuition = {
            "id": str(EVENT_ID),
            "user_id": str(LEARNER_ID),
            "status": "available",
            "subject": "Toán",
            "additional_subjects": [],
            "grade": "grade_9",
            "learning_mode": "in_person",
            "district": "Thủ Đức",
            "recruitment_paused_at": None,
            "needs_spec_review": False,
            "preferred_tutor_profile_id": "55555555-5555-4555-8555-555555555551",
        }
        deliver_flags: list[tuple[str, bool]] = []

        async def _capture_enqueue(request, **kwargs):
            deliver_flags.append((kwargs["template_key"], bool(kwargs.get("deliver_now"))))
            return {"id": "captured"}

        with patch("services.class_match_notifications.enqueue_notification", side_effect=_capture_enqueue):
            with patch.dict(os.environ, {"DISABLE_BACKGROUND_SWEEP": "true", "SUPABASE_SERVICE_ROLE_KEY": "svc-key"}):
                await notify_preferred_tutor(fake_req, tuition, template_key="direct_booking_invite")
                await notify_matching_tutors(fake_req, tuition)

            with patch.dict(os.environ, {"DISABLE_BACKGROUND_SWEEP": "false", "SUPABASE_SERVICE_ROLE_KEY": "svc-key"}):
                await notify_preferred_tutor(fake_req, tuition, template_key="direct_booking_invite")
                await notify_matching_tutors(fake_req, tuition)

        self.assertEqual(
            deliver_flags,
            [
                ("direct_booking_invite", True),
                ("class_match_alert", True),
                ("direct_booking_invite", False),
                ("class_match_alert", False),
            ],
        )


if __name__ == "__main__":
    unittest.main()
