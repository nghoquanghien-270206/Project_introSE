"""Notify verified public tutors when a newly published class matches approved subjects & areas."""

from __future__ import annotations

import asyncio
import logging
import os
from typing import Any

from fastapi import Request

from schemas.tuition_common import normalize_area_name, normalize_subject_name
from services.notifications import (
    deliver_notification_row,
    enqueue_notification,
    is_background_sweep_disabled,
)
from services.privileged_supabase import privileged_client

logger = logging.getLogger(__name__)
PAGE_SIZE = 100
IMMEDIATE_BROADCAST_DELIVERY_CAP = 10
IMMEDIATE_BROADCAST_CONCURRENCY = 5


def _normalized(value: Any) -> str:
    return str(value or "").strip().casefold()


def matches_tutor(tutor: dict[str, Any], tuition: dict[str, Any]) -> bool:
    """Match strictly against approved tutor fields and public tuition request criteria."""
    if tutor.get("verification_status") != "verified" or tutor.get("is_public") is not True:
        return False
    if _normalized(tuition.get("status")) != "available" or tuition.get("recruitment_paused_at") or tuition.get("needs_spec_review"):
        return False
    if tutor.get("account_id") and str(tutor["account_id"]) == str(tuition.get("user_id") or ""):
        return False

    subjects = {
        _normalized(normalize_subject_name(str(s)))
        for s in (tutor.get("approved_subjects") or [])
        if str(s).strip()
    }
    wanted = {
        _normalized(normalize_subject_name(str(s)))
        for s in [tuition.get("subject"), *(tuition.get("additional_subjects") or [])]
        if s and str(s).strip()
    }
    if not subjects.intersection(wanted):
        return False
    if tuition.get("grade") not in (tutor.get("approved_grade_levels") or []):
        return False

    mode = tuition.get("learning_mode")
    formats = tutor.get("teaching_formats") or []
    if mode not in formats:
        return False

    if mode == "in_person":
        district = _normalized(normalize_area_name(str(tuition.get("district") or "")))
        areas = {
            _normalized(normalize_area_name(str(a)))
            for a in (tutor.get("teaching_areas") or [])
            if str(a).strip()
        }
        if not district or district not in areas:
            return False

    return True


async def notify_preferred_tutor(
    request: Request,
    tuition: dict[str, Any],
    *,
    template_key: str = "preferred_tutor_invite",
) -> str | None:
    """Enqueue a dedicated dual-channel direct invitation for a nominated verified public tutor.

    Returns the nominated tutor's account_id when resolved so general class_match_alert
    can skip sending a duplicate alert to the same tutor.
    """
    request_id = str(tuition.get("id") or "").strip()
    preferred_profile_id = str(tuition.get("preferred_tutor_profile_id") or "").strip()
    if (
        not request_id
        or not preferred_profile_id
        or _normalized(tuition.get("status")) != "available"
        or tuition.get("recruitment_paused_at")
        or tuition.get("needs_spec_review")
    ):
        return None

    async with privileged_client(request) as client:
        response = await client.get(
            "/rest/v1/tutor_profiles",
            params={
                "select": "id,account_id,verification_status,is_public",
                "id": f"eq.{preferred_profile_id}",
                "verification_status": "eq.verified",
                "is_public": "eq.true",
                "limit": "1",
            },
        )
        if not response.is_success:
            logger.warning(
                "Preferred-tutor lookup failed for request %s / profile %s: %s",
                request_id,
                preferred_profile_id,
                response.status_code,
            )
            return None
        rows = response.json()
        if not isinstance(rows, list) or not rows:
            return None
        tutor = rows[0] if isinstance(rows[0], dict) else {}
        account_id = str(tutor.get("account_id") or "").strip()
        if not account_id or account_id == str(tuition.get("user_id") or "").strip():
            return None

        await enqueue_notification(
            request,
            source_event_type="preferred_tutor_invite",
            source_event_id=request_id,
            recipient_id=account_id,
            recipient_email="",
            template_key=template_key,
            deliver_now=is_background_sweep_disabled(),
            db_client=client,
        )
        return account_id


async def notify_matching_tutors(
    request: Request,
    tuition: dict[str, Any],
    *,
    exclude_account_ids: set[str] | None = None,
) -> int:
    """Scan verified public tutors and enqueue dual-channel alerts without blocking class publication."""
    request_id = str(tuition.get("id") or "").strip()
    if (
        not request_id
        or _normalized(tuition.get("status")) != "available"
        or tuition.get("recruitment_paused_at")
        or tuition.get("needs_spec_review")
    ):
        return 0

    excluded = {str(aid).strip() for aid in (exclude_account_ids or set()) if str(aid).strip()}
    deliver_immediately = (
        is_background_sweep_disabled()
        and os.getenv("EMAIL_PROVIDER", "disabled").strip().lower() != "disabled"
    )
    queued = 0
    pending_email_rows: list[dict[str, Any]] = []
    offset = 0
    async with privileged_client(request) as client:
        # Phase 1: Persist 100% of in-app bell alerts and email outbox rows before any outbound SMTP/HTTP send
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
                account_id = str(tutor.get("account_id") or "").strip()
                if not account_id or account_id in excluded:
                    continue
                result = await enqueue_notification(
                    request,
                    source_event_type="tuition_request_published",
                    source_event_id=request_id,
                    recipient_id=account_id,
                    recipient_email="",
                    template_key="class_match_alert",
                    deliver_now=False,
                    db_client=client,
                )
                if result is not None:
                    queued += 1
                    # Only real pending email outbox rows count toward the immediate email delivery cap
                    if (
                        deliver_immediately
                        and isinstance(result, dict)
                        and bool(result.get("recipient_email"))
                        and result.get("status") == "pending"
                        and len(pending_email_rows) < IMMEDIATE_BROADCAST_DELIVERY_CAP
                    ):
                        pending_email_rows.append(result)
            if len(rows) < PAGE_SIZE:
                break
            offset += PAGE_SIZE

        # Phase 2: Deliver up to IMMEDIATE_BROADCAST_DELIVERY_CAP confirmed email outbox rows with bounded concurrency
        if pending_email_rows:
            sem = asyncio.Semaphore(IMMEDIATE_BROADCAST_CONCURRENCY)

            async def _deliver_one(row: dict[str, Any]) -> None:
                async with sem:
                    try:
                        await deliver_notification_row(request, row, db_client=client)
                    except Exception as exc:  # noqa: BLE001 - single delivery error never stops sibling sends
                        logger.warning("Immediate broadcast email failed for %s: %s", row.get("id"), exc)

            await asyncio.gather(*(_deliver_one(row) for row in pending_email_rows))
    return queued
