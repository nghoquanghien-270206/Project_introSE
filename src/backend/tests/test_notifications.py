"""X5 notification delivery and class-match behavior without external services."""

import json
import os
import sys
import unittest
from contextlib import asynccontextmanager
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

import httpx

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from services import notifications  # noqa: E402
from services.class_match_notifications import matches_tutor, notify_matching_tutors  # noqa: E402


class NotificationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.account_id = str(uuid4())
        self.class_id = str(uuid4())
        self.rows = []
        self.send_count = 0
        self.fail_smtp = False
        self.confirmed_email = "tutor@example.test"
        self.tutors = []
        self.client = httpx.AsyncClient(
            base_url="https://supabase.example.test",
            transport=httpx.MockTransport(self.respond),
        )
        self.addAsyncCleanup(self.client.aclose)

        @asynccontextmanager
        async def fake_privileged(_request):
            yield self.client

        self.priv_patch = patch.object(notifications, "privileged_client", fake_privileged)
        self.match_patch = patch("services.class_match_notifications.privileged_client", fake_privileged)
        self.priv_patch.start()
        self.match_patch.start()
        self.addCleanup(self.priv_patch.stop)
        self.addCleanup(self.match_patch.stop)

    def respond(self, req):
        path = req.url.path
        if path.startswith("/auth/v1/admin/users/"):
            return httpx.Response(200, json={"email": self.confirmed_email, "email_confirmed_at": "2026-12-01T00:00:00Z"})
        if path == "/rest/v1/tutor_profiles":
            return httpx.Response(200, json=self.tutors)
        if path == "/rest/v1/email_notifications":
            if req.method == "POST":
                row = json.loads(req.content)
                key = tuple(row[k] for k in ("source_event_type", "source_event_id", "recipient_id", "template_key"))
                if any(tuple(x[k] for k in ("source_event_type", "source_event_id", "recipient_id", "template_key")) == key for x in self.rows):
                    return httpx.Response(201, json=[])
                row.update(id=str(uuid4()), attempt_count=0)
                self.rows.append(row)
                return httpx.Response(201, json=[row])
            if req.method == "PATCH":
                row = next(x for x in self.rows if x["id"] == req.url.params["id"][3:])
                row.update(json.loads(req.content))
                return httpx.Response(200, json=[row])
            params = req.url.params
            if params.get("status"):
                return httpx.Response(200, json=[x for x in self.rows if x["status"] in ("pending", "failed")])
            return httpx.Response(200, json=self.rows[:1])
        return httpx.Response(404)

    def smtp_factory(self, *_args, **_kwargs):
        owner = self

        class SMTP:
            def __enter__(self):
                return self
            def __exit__(self, *_args):
                return None
            def starttls(self):
                return None
            def login(self, *_args):
                return None
            def send_message(self, _message):
                owner.send_count += 1
                if owner.fail_smtp:
                    raise OSError("SMTP unavailable")
        return SMTP()

    async def test_smtp_delivery_dedup_and_retry(self):
        env = {"EMAIL_PROVIDER": "smtp", "EMAIL_FROM": "TutorBridge <tutor@example.test>",
               "SMTP_HOST": "smtp.example.test", "SMTP_USER": "user", "SMTP_PASSWORD": "fake"}
        with patch.dict(os.environ, env), patch.object(notifications.smtplib, "SMTP", self.smtp_factory):
            self.fail_smtp = True
            first = await notifications.enqueue_notification(None, source_event_type="payment_receipt",
                source_event_id=self.class_id, recipient_id=self.account_id,
                recipient_email=f"tutor-{self.account_id}@tutorbridge.local", template_key="payment_receipt")
            self.assertEqual(first["status"], "failed")
            self.assertEqual(first["attempt_count"], 1)
            self.assertIn("SMTP unavailable", first["last_error"])
            self.fail_smtp = False
            result = await notifications.dispatch_pending_notifications(None)
            self.assertEqual(result["sent"], 1)
            self.assertEqual(self.rows[0]["status"], "sent")
            self.assertTrue(self.rows[0]["sent_at"])
            self.assertTrue(self.rows[0]["provider_message_id"])
            await notifications.enqueue_notification(None, source_event_type="payment_receipt",
                source_event_id=self.class_id, recipient_id=self.account_id,
                recipient_email="tutor@example.test", template_key="payment_receipt")
            self.assertEqual(len(self.rows), 1)
            self.assertEqual(self.send_count, 2)

    async def test_disabled_keeps_pending_and_templates_have_real_links(self):
        with patch.dict(os.environ, {"EMAIL_PROVIDER": "disabled", "FRONTEND_ORIGIN": "http://localhost:3000,https://web.example.test"}):
            row = await notifications.enqueue_notification(None, source_event_type="tuition_request_published",
                source_event_id=self.class_id, recipient_id=self.account_id,
                recipient_email="tutor@example.test", template_key="class_match_alert")
            self.assertEqual(row["status"], "pending")
            self.assertEqual(row["attempt_count"], 0)
            for key in ("schedule_report_submitted", "schedule_report_overdue", "selection_expired_cancelled",
                        "class_assigned_reserve_closed", "payment_receipt", "payout_completed", "class_match_alert",
                        "candidate_selected", "ticket_submitted", "arbitration_decided"):
                body = notifications.render_body(key, {"source_event_id": self.class_id})
                self.assertIn("https://web.example.test/", body)
                self.assertNotIn("template_key", body)
            self.assertIn(f"/support/tickets/{self.class_id}",
                notifications.render_body("ticket_submitted", {"source_event_id": self.class_id}))
            self.assertIn("/bookings", notifications.render_body("arbitration_decided"))
            self.assertNotIn("xác nhận", notifications.render_body("schedule_report_submitted"))

    async def test_class_matching_only_approved_public_and_confirmed(self):
        base = {"verification_status": "verified", "is_public": True, "approved_subjects": ["Toán"],
                "approved_grade_levels": ["grade_9"], "teaching_formats": ["in_person"], "teaching_areas": ["Quận 5"]}
        request = {"id": self.class_id, "status": "available", "subject": "Toán", "grade": "grade_9",
                   "learning_mode": "in_person", "district": "Quận 5"}
        self.assertTrue(matches_tutor(base, request))
        self.assertFalse(matches_tutor({**base, "verification_status": "suspended"}, request))
        self.assertFalse(matches_tutor({**base, "is_public": False}, request))
        self.assertFalse(matches_tutor({**base, "approved_grade_levels": ["grade_8"]}, request))
        self.assertFalse(matches_tutor({**base, "teaching_areas": ["Quận 3"]}, request))
        self.assertTrue(matches_tutor({**base, "approved_subjects": ["Anh văn"], "teaching_areas": ["TP. Thủ Đức"]},
            {**request, "subject": "Tiếng Anh", "district": "Thủ Đức"}))
        self.assertFalse(matches_tutor({**base, "account_id": self.account_id}, {**request, "user_id": self.account_id}))
        self.assertFalse(matches_tutor(base, {**request, "recruitment_paused_at": "2026-12-01T00:00:00Z"}))
        self.assertFalse(matches_tutor(base, {**request, "needs_spec_review": True}))
        self.assertFalse(matches_tutor(base, {**request, "subject": ""}))
        self.tutors = [{**base, "account_id": self.account_id}, {**base, "account_id": str(uuid4()), "is_public": False}]
        with patch.dict(os.environ, {"EMAIL_PROVIDER": "disabled"}):
            count = await notify_matching_tutors(None, request)
            self.assertEqual(count, 1)
            self.assertEqual(self.rows[0]["recipient_email"], "tutor@example.test")

    async def test_class_match_fanout_queues_without_sending_and_dispatch_sends(self):
        self.tutors = [{"account_id": self.account_id, "verification_status": "verified", "is_public": True,
                        "approved_subjects": ["Toán"], "approved_grade_levels": ["grade_9"],
                        "teaching_formats": ["online"], "teaching_areas": []}]
        tuition = {"id": self.class_id, "status": "available", "subject": "Toán", "grade": "grade_9", "learning_mode": "online"}
        env = {"EMAIL_PROVIDER": "smtp", "EMAIL_FROM": "tutor@example.test", "SMTP_HOST": "smtp.example.test"}
        with patch.dict(os.environ, env), patch.object(notifications.smtplib, "SMTP", self.smtp_factory):
            self.assertEqual(await notify_matching_tutors(None, tuition), 1)
            self.assertEqual(self.send_count, 0)
            self.assertEqual(self.rows[0]["status"], "pending")
            self.assertEqual((await notifications.dispatch_pending_notifications(None))["sent"], 1)
            self.assertEqual(self.send_count, 1)

    async def test_retry_cap_and_unresolved_legacy_recipient(self):
        row = {"id": str(uuid4()), "recipient_id": self.account_id,
               "recipient_email": "tutor-old@tutorbridge.local", "template_key": "payment_receipt",
               "source_event_id": self.class_id, "status": "failed", "attempt_count": 4}
        self.rows.append(row)
        self.confirmed_email = None
        with patch.dict(os.environ, {"EMAIL_PROVIDER": "smtp"}):
            result = await notifications.deliver_notification_row(None, row)
            self.assertEqual(result["attempt_count"], 5)
            self.assertEqual(result["status"], "failed")
            self.assertEqual(self.send_count, 0)
            await notifications.deliver_notification_row(None, result)
            self.assertEqual(self.rows[0]["attempt_count"], 5)

    async def test_outbox_failure_does_not_raise_to_business_route(self):
        @asynccontextmanager
        async def broken_client(_request):
            raise httpx.ConnectError("database unavailable")
            yield  # pragma: no cover

        with patch.object(notifications, "privileged_client", broken_client):
            result = await notifications.enqueue_notification(None,
                source_event_type="payment_receipt", source_event_id=self.class_id,
                recipient_id=self.account_id, recipient_email="tutor@example.test",
                template_key="payment_receipt")
        self.assertIsNone(result)


if __name__ == "__main__":
    unittest.main()
