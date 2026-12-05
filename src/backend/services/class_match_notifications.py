"""Notify verified public tutors when a newly published class matches approved subjects."""

from __future__ import annotations

import logging
from typing import Any

from fastapi import Request

from services.notifications import enqueue_notification
from services.privileged_supabase import privileged_client

logger = logging.getLogger(__name__)
PAGE_SIZE = 100


def _normalized(value: Any) -> str:
    return str(value or "").strip().casefold()


def matches_tutor(tutor: dict[str, Any], tuition: dict[str, Any]) -> bool:
    """Use approved tutor data and public request criteria only."""
    if tutor.get("verification_status") != "verified" or tutor.get("is_public") is not True:
        return False
    if _normalized(tuition.get("status")) != "available":
        return False
    subjects = {_normalized(s) for s in tutor.get("approved_subjects") or []}
    wanted = {_normalized(tuition.get("subject"))}
    wanted.update(_normalized(s) for s in tuition.get("additional_subjects") or [])
    if not subjects.intersection(wanted) or tuition.get("grade") not in (tutor.get("approved_grade_levels") or []):
        return False
    mode = tuition.get("learning_mode")
    formats = tutor.get("teaching_formats") or []
    if mode not in formats:
        return False
    if mode == "in_person":
        district = _normalized(tuition.get("district"))
        if not district or district not in {_normalized(a) for a in tutor.get("teaching_areas") or []}:
            return False
    return True


async def notify_matching_tutors(request: Request, tuition: dict[str, Any]) -> int:
    """Scan the full verified pool; one outbox key per tutor and published request."""
    request_id = str(tuition.get("id") or "")
    if not request_id or tuition.get("status") != "available":
        return 0
    queued = 0
    offset = 0
    async with privileged_client(request) as client:
        while True:
            response = await client.get(
                "/rest/v1/tutor_profiles",
                params={
                    "select": "account_id,verification_status,is_public,approved_subjects,approved_grade_levels,teaching_formats,teaching_areas",
                    "verification_status": "eq.verified",
                    "is_public": "eq.true",
                    "order": "account_id.asc",
                    "limit": str(PAGE_SIZE),
                    "offset": str(offset),
                },
            )
            if not response.is_success:
                logger.warning("Class-match tutor lookup failed: %s", response.status_code)
                break
            rows = response.json()
            if not isinstance(rows, list):
                break
            for tutor in rows:
                if not isinstance(tutor, dict) or not matches_tutor(tutor, tuition):
                    continue
                account_id = str(tutor.get("account_id") or "")
                if not account_id:
                    continue
                auth_response = await client.get(f"/auth/v1/admin/users/{account_id}")
                if not auth_response.is_success:
                    logger.warning("Class-match email lookup failed for tutor %s", account_id)
                    continue
                user = auth_response.json()
                email = user.get("email") if isinstance(user, dict) else None
                if not email or not user.get("email_confirmed_at"):
                    continue
                result = await enqueue_notification(
                    request,
                    source_event_type="tuition_request_published",
                    source_event_id=request_id,
                    recipient_id=account_id,
                    recipient_email=email,
                    template_key="class_match_alert",
                )
                if result is not None:
                    queued += 1
            if len(rows) < PAGE_SIZE:
                break
            offset += PAGE_SIZE
    return queued
