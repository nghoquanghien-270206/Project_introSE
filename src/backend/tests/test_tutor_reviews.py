"""Backend unit tests for UC-23 Verified Rating, Review & Featured Tutor (/api/reviews/*)."""

from __future__ import annotations

import unittest
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from uuid import UUID

import httpx
from fastapi import HTTPException

from dependencies.auth import AuthContext, get_auth_context
from main import app
from services.reviews import (
    compute_review_lifecycle_state,
    mask_reviewer_display_name,
    normalize_masked_reviewer_name,
)


def _make_context(user_id: str, *, active_role: str = "learner", is_tutor: bool = False, is_admin: bool = False) -> AuthContext:
    user = SimpleNamespace(
        id=UUID(user_id),
        display_name="Nguyễn Minh Anh",
        active_role=active_role,
        is_tutor=is_tutor,
        is_admin=is_admin,
        email="learner@example.com",
        avatar_url="",
    )
    return AuthContext(user=user, access_token="test-token")


class TutorReviewsApiTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.learner_id = "10000000-0000-4000-8000-000000000011"
        self.tutor_id = "10000000-0000-4000-8000-000000000012"
        self.tutor_profile_id = "10000000-0000-4000-8000-000000000099"
        self.eng_id = "20000000-0000-4000-8000-000000000011"
        self.rev_id = "30000000-0000-4000-8000-000000000011"

    def tearDown(self):
        app.dependency_overrides.clear()

    def test_masking_and_all_7_review_lifecycle_states(self):
        self.assertEqual(mask_reviewer_display_name("Nguyễn Minh Anh"), "Nguyễn M*** A***")
        self.assertEqual(mask_reviewer_display_name("Lê Hoàng"), "Lê H***")
        self.assertEqual(mask_reviewer_display_name("Lan"), "L***")
        self.assertEqual(mask_reviewer_display_name("   "), "Người học")
        self.assertEqual(mask_reviewer_display_name("Phụ huynh Gia Huy"), "Phụ huynh G*** H***")
        self.assertEqual(mask_reviewer_display_name("Phụ huynh"), "Phụ huynh")
        self.assertEqual(mask_reviewer_display_name("Học viên Minh Khang"), "Học viên M*** K***")
        self.assertEqual(normalize_masked_reviewer_name("Phụ h*** G*** H***"), "Phụ huynh G*** H***")
        self.assertEqual(normalize_masked_reviewer_name("Học v*** A***"), "Học viên A***")

        now = datetime(2026, 12, 15, 12, 0, tzinfo=timezone.utc)
        assigned_recent = (now - timedelta(days=5)).isoformat()
        assigned_old = (now - timedelta(days=31)).isoformat()

        self.assertEqual(compute_review_lifecycle_state(engagement_status="awaiting_payment", assigned_at=None, review=None, now=now)[0], "not_assigned")
        self.assertEqual(compute_review_lifecycle_state(engagement_status="assigned", assigned_at=assigned_recent, review=None, now=now)[0], "eligible")
        self.assertEqual(compute_review_lifecycle_state(engagement_status="assigned", assigned_at=assigned_old, review=None, now=now)[0], "expired_30d")
        self.assertEqual(compute_review_lifecycle_state(engagement_status="disputed", assigned_at=assigned_recent, review=None, now=now)[0], "locked_disputed")
        self.assertEqual(compute_review_lifecycle_state(engagement_status="cancelled", assigned_at=assigned_recent, review=None, now=now)[0], "revoked")

        editable_rev = {"edit_deadline_at": (now + timedelta(days=2)).isoformat(), "is_revoked": False}
        locked_rev = {"edit_deadline_at": (now - timedelta(minutes=5)).isoformat(), "is_revoked": False}
        self.assertEqual(compute_review_lifecycle_state(engagement_status="assigned", assigned_at=assigned_recent, review=editable_rev, now=now)[0], "submitted_editable")
        self.assertEqual(compute_review_lifecycle_state(engagement_status="assigned", assigned_at=assigned_recent, review=locked_rev, now=now)[0], "locked_7d")

    async def test_submit_and_update_review_validation_and_in_app_notification(self):
        app.dependency_overrides[get_auth_context] = lambda: _make_context(self.learner_id)
        rpc_res = {
            "id": self.rev_id,
            "engagement_id": self.eng_id,
            "tutor_profile_id": self.tutor_profile_id,
            "tutor_id": self.tutor_id,
            "stars": 5,
            "comment": "Giảng rất dễ hiểu.",
            "created_at": "2026-12-11T10:00:00Z",
            "updated_at": "2026-12-11T10:00:00Z",
            "edit_deadline_at": "2026-12-18T10:00:00Z",
            "is_edited": False,
            "is_revoked": False,
            "rating_avg": 5.0,
            "rating_count": 1,
            "is_featured_tutor": True,
        }
        with (
            patch("services.reviews.user_rpc", new=AsyncMock(return_value=rpc_res)),
            patch("services.reviews.enqueue_notification", new=AsyncMock()) as mock_notify,
        ):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                r_bad = await client.post(f"/api/reviews/engagements/{self.eng_id}", json={"stars": None, "comment": "Thiếu sao"})
                self.assertEqual(r_bad.status_code, 422)

                r_ok = await client.post(f"/api/reviews/engagements/{self.eng_id}", json={"stars": 5, "comment": "Giảng rất dễ hiểu."})
                self.assertEqual(r_ok.status_code, 201)
                self.assertTrue(r_ok.json()["is_featured_tutor"])
                self.assertEqual(mock_notify.await_count, 1)
                _, kwargs = mock_notify.call_args
                self.assertTrue(kwargs["in_app_only"])
                self.assertEqual(kwargs["template_key"], "tutor_review_submitted")

    async def test_update_review_emits_valid_deterministic_uuid_source_event_id(self):
        app.dependency_overrides[get_auth_context] = lambda: _make_context(self.learner_id)
        rpc_res_v1 = {
            "id": self.rev_id,
            "engagement_id": self.eng_id,
            "tutor_profile_id": self.tutor_profile_id,
            "tutor_id": self.tutor_id,
            "stars": 4,
            "comment": "Cập nhật lần 1.",
            "created_at": "2026-12-11T10:00:00Z",
            "updated_at": "2026-12-12T10:00:00Z",
            "edit_deadline_at": "2026-12-18T10:00:00Z",
            "is_edited": True,
            "is_revoked": False,
            "rating_avg": 4.0,
            "rating_count": 1,
            "is_featured_tutor": True,
        }
        rpc_res_v2 = {**rpc_res_v1, "updated_at": "2026-12-13T10:00:00Z"}

        with (
            patch("services.reviews.user_rpc", new=AsyncMock(side_effect=[rpc_res_v1, rpc_res_v1, rpc_res_v2])),
            patch("services.reviews.enqueue_notification", new=AsyncMock()) as mock_notify,
        ):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                r1 = await client.patch(f"/api/reviews/{self.rev_id}", json={"stars": 4, "comment": "Cập nhật lần 1."})
                r1_replay = await client.patch(f"/api/reviews/{self.rev_id}", json={"stars": 4, "comment": "Cập nhật lần 1."})
                r2 = await client.patch(f"/api/reviews/{self.rev_id}", json={"stars": 5, "comment": "Cập nhật lần 2."})

            self.assertEqual(r1.status_code, 200)
            self.assertEqual(r1_replay.status_code, 200)
            self.assertEqual(r2.status_code, 200)
            self.assertEqual(mock_notify.await_count, 3)
            ev1 = mock_notify.call_args_list[0].kwargs["source_event_id"]
            ev1_replay = mock_notify.call_args_list[1].kwargs["source_event_id"]
            ev2 = mock_notify.call_args_list[2].kwargs["source_event_id"]

            # Must be valid PostgreSQL UUID strings (never composite review_id:updated_at text)
            self.assertEqual(str(UUID(ev1)), ev1)
            self.assertEqual(str(UUID(ev2)), ev2)
            self.assertEqual(ev1, ev1_replay)
            self.assertNotEqual(ev1, ev2)
            self.assertTrue(mock_notify.call_args_list[0].kwargs["in_app_only"])
            self.assertEqual(mock_notify.call_args_list[0].kwargs["template_key"], "tutor_review_updated")

    async def test_rpc_conflict_errors_map_to_409_and_403(self):
        app.dependency_overrides[get_auth_context] = lambda: _make_context(self.learner_id)
        for code, expected in (
            ("REVIEW_FORBIDDEN", 403),
            ("REVIEW_REVOKED_CANCELLED", 409),
            ("REVIEW_WINDOW_EXPIRED", 409),
            ("REVIEW_EDIT_WINDOW_EXPIRED", 409),
        ):
            with patch("services.reviews.user_rpc", new=AsyncMock(side_effect=HTTPException(400, f"err ({code})"))):
                transport = httpx.ASGITransport(app=app)
                async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                    res = await client.patch(f"/api/reviews/{self.rev_id}", json={"stars": 4, "comment": "Update"})
                    self.assertEqual(res.status_code, expected)


if __name__ == "__main__":
    unittest.main()
