"""Backend unit tests for UC-20 Direct In-App Messaging (/api/messages/*)."""

from __future__ import annotations

import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from uuid import UUID, uuid4

import httpx
from fastapi import HTTPException

from dependencies.auth import AuthContext, get_auth_context
from main import app


def _make_context(user_id: str, *, active_role: str = "learner", is_tutor: bool = False, is_admin: bool = False) -> AuthContext:
    user = SimpleNamespace(
        id=UUID(user_id),
        display_name="Nguyễn Minh Anh" if active_role == "learner" else "Trần Hoàng Nam",
        active_role=active_role,
        is_tutor=is_tutor,
        is_admin=is_admin,
        email="user@example.com",
        avatar_url="",
    )
    return AuthContext(user=user, access_token="test-token")


class DirectMessagingApiTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.learner_id = "10000000-0000-4000-8000-000000000001"
        self.tutor_id = "10000000-0000-4000-8000-000000000002"
        self.admin_id = "10000000-0000-4000-8000-000000000003"
        self.eng_id = "20000000-0000-4000-8000-000000000001"
        self.conv_id = "30000000-0000-4000-8000-000000000001"
        self.req_id = "40000000-0000-4000-8000-000000000001"

    def tearDown(self):
        app.dependency_overrides.clear()

    async def test_admin_blocked_with_403_on_all_message_endpoints(self):
        app.dependency_overrides[get_auth_context] = lambda: _make_context(self.admin_id, is_admin=True)
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            r1 = await client.get("/api/messages/threads")
            r2 = await client.get(f"/api/messages/threads/{self.eng_id}")
            r3 = await client.post(
                f"/api/messages/threads/{self.eng_id}",
                json={"body": "Admin probe", "client_message_id": str(uuid4())},
            )
            self.assertEqual(r1.status_code, 403)
            self.assertEqual(r2.status_code, 403)
            self.assertEqual(r3.status_code, 403)

    async def test_validation_blocks_blank_overlength_and_extra_media_keys(self):
        app.dependency_overrides[get_auth_context] = lambda: _make_context(self.learner_id)
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            r_blank = await client.post(
                f"/api/messages/threads/{self.eng_id}",
                json={"body": "    ", "client_message_id": str(uuid4())},
            )
            r_long = await client.post(
                f"/api/messages/threads/{self.eng_id}",
                json={"body": "x" * 2001, "client_message_id": str(uuid4())},
            )
            r_media = await client.post(
                f"/api/messages/threads/{self.eng_id}",
                json={"body": "Hi", "client_message_id": str(uuid4()), "attachment_url": "https://x/a.png"},
            )
            self.assertEqual(r_blank.status_code, 422)
            self.assertEqual(r_long.status_code, 422)
            self.assertEqual(r_media.status_code, 422)

    async def test_send_message_idempotency_and_in_app_only_notification(self):
        app.dependency_overrides[get_auth_context] = lambda: _make_context(self.learner_id)
        client_msg_id = str(uuid4())
        rpc_first = {
            "id": "50000000-0000-4000-8000-000000000001",
            "conversation_id": self.conv_id,
            "engagement_id": self.eng_id,
            "sender_id": self.learner_id,
            "recipient_id": self.tutor_id,
            "body": "Chào thầy ạ",
            "client_message_id": client_msg_id,
            "created_at": "2026-12-11T10:00:00Z",
            "idempotent_replay": False,
        }
        rpc_replay = {**rpc_first, "idempotent_replay": True}

        with (
            patch("services.messages.user_rpc", new=AsyncMock(side_effect=[rpc_first, rpc_replay])),
            patch("services.messages.enqueue_notification", new=AsyncMock()) as mock_notify,
        ):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                r1 = await client.post(
                    f"/api/messages/threads/{self.eng_id}",
                    json={"body": "  Chào thầy ạ  ", "client_message_id": client_msg_id},
                )
                r2 = await client.post(
                    f"/api/messages/threads/{self.eng_id}",
                    json={"body": "  Chào thầy ạ  ", "client_message_id": client_msg_id},
                )
                self.assertEqual(r1.status_code, 201)
                self.assertEqual(r2.status_code, 200)
                self.assertTrue(r2.json()["idempotent_replay"])
                # Notification fired strictly once with in_app_only=True and zero message text in body_context
                self.assertEqual(mock_notify.await_count, 1)
                _, kwargs = mock_notify.call_args
                self.assertTrue(kwargs["in_app_only"])
                self.assertEqual(kwargs["template_key"], "direct_message_received")
                self.assertNotIn("Chào thầy", str(kwargs.get("body_context")))

    async def test_locked_cancelled_and_disputed_errors_return_409(self):
        app.dependency_overrides[get_auth_context] = lambda: _make_context(self.learner_id)
        for code in ("CHAT_LOCKED_BEFORE_FEE", "CHAT_CANCELLED", "CHAT_DISPUTED"):
            with patch("services.messages.user_rpc", new=AsyncMock(side_effect=HTTPException(400, f"err ({code})"))):
                transport = httpx.ASGITransport(app=app)
                async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                    res = await client.post(
                        f"/api/messages/threads/{self.eng_id}",
                        json={"body": "Test", "client_message_id": str(uuid4())},
                    )
                    self.assertEqual(res.status_code, 409)

    async def test_list_threads_scopes_cancelled_and_locked_without_messages(self):
        app.dependency_overrides[get_auth_context] = lambda: _make_context(self.learner_id)

        async def fake_rest_get(_req, _tok, table, _params):
            if table == "class_engagements":
                return [
                    {
                        "id": self.eng_id,
                        "tuition_request_id": self.req_id,
                        "learner_id": self.learner_id,
                        "tutor_id": self.tutor_id,
                        "status": "cancelled",
                        "updated_at": "2026-12-11T09:00:00Z",
                    }
                ]
            if table == "tuition_requests":
                return [{"id": self.req_id, "title": "Toán 9", "subject": "Toán"}]
            if table == "public_tutor_identities":
                return [{"id": self.tutor_id, "display_name": "Trần Hoàng Nam"}]
            return []

        with patch("services.messages.user_rest_get", new=AsyncMock(side_effect=fake_rest_get)):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                res = await client.get("/api/messages/threads")
                self.assertEqual(res.status_code, 200)
                items = res.json()["items"]
                self.assertEqual(len(items), 1)
                self.assertEqual(items[0]["chat_state"], "cancelled_deleted")
                self.assertIsNone(items[0]["conversation_id"])
                self.assertIsNone(items[0]["last_message_preview"])


if __name__ == "__main__":
    unittest.main()
