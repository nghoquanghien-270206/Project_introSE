"""Reconcile-before-expire deadline sweeps for QR sessions, opening windows, continuation windows & overdue notices."""

from __future__ import annotations

import logging
import os
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from fastapi import Request

from services.notifications import enqueue_notification
from services.payment_provider import WebhookTransferEvent, lookup_transfer_by_reference
from services.privileged_supabase import privileged_client

logger = logging.getLogger(__name__)


def has_privileged_access(request: Request | None) -> bool:
    injected = getattr(getattr(request, "app", None), "state", None)
    if injected is not None and getattr(injected, "supabase_privileged", None) is not None:
        return True
    return bool(os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip())


def is_background_sweep_active(request: Request | None) -> bool:
    """Return True when the in-process background maintenance loop is actively running."""
    state = getattr(getattr(request, "app", None), "state", None)
    if state is None:
        return False
    task = getattr(state, "background_sweep_task", None)
    if task is not None:
        return not task.done()
    return bool(getattr(state, "background_sweep_active", False))


def _parse_iso_utc(value: Any) -> datetime | None:
    raw = str(value or "").strip()
    if not raw:
        return None
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


async def _close_or_pause_request_after_cancellation(
    request: Request | None,
    client: Any,
    ce: dict[str, Any],
    now_iso: str,
    *,
    default_pause_reason: str,
    allowed_statuses: str = "eq.available",
    reset_to_available: bool = False,
) -> bool:
    """For direct-booking requests, cancel privately & notify Learner; for public requests, pause recruitment."""
    req_id = str(ce.get("tuition_request_id") or "").strip()
    is_direct = False
    if req_id:
        try:
            req_res = await client.get(
                "/rest/v1/tuition_requests",
                params={"id": f"eq.{req_id}", "select": "id,is_direct_booking", "limit": "1"},
            )
            req_rows = req_res.json() if req_res.is_success and isinstance(req_res.json(), list) else []
            if req_rows and isinstance(req_rows[0], dict):
                is_direct = bool(req_rows[0].get("is_direct_booking", False))
        except Exception:  # noqa: BLE001 - safe fallback to pause behavior
            is_direct = False

    if is_direct and req_id:
        await client.patch(
            "/rest/v1/tuition_requests",
            params={"id": f"eq.{req_id}"},
            json={
                "status": "cancelled",
                "closure_reason": "Gia sư chưa hoàn tất thủ tục đóng phí nhận lớp trong 24 giờ.",
                "closed_at": now_iso,
                "recruitment_paused_at": None,
                "recruitment_pause_reason": "",
                "updated_at": now_iso,
            },
        )
        if ce.get("learner_id"):
            await enqueue_notification(
                request,
                source_event_type="direct_booking_unpaid_cancelled",
                source_event_id=req_id,
                recipient_id=ce["learner_id"],
                recipient_email="",
                template_key="direct_booking_unpaid_cancelled",
                db_client=client,
            )
        return True

    payload: dict[str, Any] = {
        "recruitment_paused_at": now_iso,
        "recruitment_pause_reason": default_pause_reason,
        "updated_at": now_iso,
    }
    if reset_to_available:
        payload["status"] = "available"
    await client.patch(
        "/rest/v1/tuition_requests",
        params={"id": f"eq.{ce['tuition_request_id']}", "status": allowed_statuses},
        json=payload,
    )
    return False


async def sweep_expired_direct_bookings(
    request: Request | None,
    *,
    now_utc: datetime | None = None,
    db_client: Any | None = None,
) -> int:
    """Auto-cancel private direct tutor registrations that received no tutor response within 7 days."""
    if db_client is None and not has_privileged_access(request):
        return 0

    now = now_utc or datetime.now(timezone.utc)
    now_iso = now.isoformat()
    expired_rows: list[dict[str, Any]] = []

    try:
        async def _run_with(client: Any) -> None:
            nonlocal expired_rows
            try:
                rpc_resp = await client.post("/rest/v1/rpc/expire_direct_tuition_requests", json={})
                if rpc_resp.is_success:
                    rpc_payload = rpc_resp.json()
                    if isinstance(rpc_payload, list):
                        expired_rows = [r for r in rpc_payload if isinstance(r, dict)]
                        return
            except Exception:  # noqa: BLE001 - fallback for unit mocks without RPC handler
                pass

            due_res = await client.get(
                "/rest/v1/tuition_requests",
                params={
                    "is_direct_booking": "is.true",
                    "status": "eq.available",
                    "direct_booking_expires_at": f"lte.{now_iso}",
                    "select": "id,user_id,title,direct_booking_expires_at",
                },
            )
            candidates = due_res.json() if due_res.is_success and isinstance(due_res.json(), list) else []
            for row in candidates:
                rid = str(row.get("id") or "").strip()
                if not rid:
                    continue
                exp_dt = _parse_iso_utc(row.get("direct_booking_expires_at"))
                if exp_dt is not None and exp_dt > now:
                    continue
                app_res = await client.get(
                    "/rest/v1/class_applications",
                    params={
                        "request_id": f"eq.{rid}",
                        "status": "in.(selected,trial_scheduled,assigned)",
                        "limit": "1",
                    },
                )
                if app_res.is_success and isinstance(app_res.json(), list) and app_res.json():
                    continue
                patch_res = await client.patch(
                    "/rest/v1/tuition_requests",
                    params={"id": f"eq.{rid}", "status": "eq.available"},
                    json={
                        "status": "cancelled",
                        "closure_reason": "Đã quá hạn 7 ngày đăng ký nhưng gia sư chưa phản hồi.",
                        "closed_at": now_iso,
                        "recruitment_paused_at": None,
                        "recruitment_pause_reason": "",
                        "updated_at": now_iso,
                    },
                )
                if patch_res.is_success:
                    expired_rows.append(
                        {
                            "request_id": rid,
                            "learner_id": row.get("user_id"),
                            "title": row.get("title") or "",
                        }
                    )

        if db_client is not None:
            await _run_with(db_client)
        else:
            async with privileged_client(request) as client:
                await _run_with(client)

        if expired_rows:
            if db_client is not None:
                for row in expired_rows:
                    rid = str(row.get("request_id") or "").strip()
                    lid = str(row.get("learner_id") or "").strip()
                    if rid and lid:
                        await enqueue_notification(
                            request,
                            source_event_type="direct_booking_expired",
                            source_event_id=rid,
                            recipient_id=lid,
                            recipient_email="",
                            template_key="direct_booking_expired",
                            db_client=db_client,
                        )
            else:
                async with privileged_client(request) as client:
                    for row in expired_rows:
                        rid = str(row.get("request_id") or "").strip()
                        lid = str(row.get("learner_id") or "").strip()
                        if rid and lid:
                            await enqueue_notification(
                                request,
                                source_event_type="direct_booking_expired",
                                source_event_id=rid,
                                recipient_id=lid,
                                recipient_email="",
                                template_key="direct_booking_expired",
                                db_client=client,
                            )
        return len(expired_rows)
    except Exception as exc:  # noqa: BLE001 - non-blocking reactive sweep
        logger.warning("Direct booking 7-day expiry sweep skipped: %s", exc)
        return 0


async def sweep_overdue_opening_windows(
    request: Request | None,
    *,
    engagement_id: str | UUID | None = None,
    tutor_id: str | UUID | None = None,
    learner_id: str | UUID | None = None,
    reconcile_callback=None,
) -> int:
    """Reactively expire overdue 24h opening windows (FR-013 guarded) without surfacing 5xx on read endpoints."""
    if not has_privileged_access(request):
        return 0

    try:
        now = datetime.now(timezone.utc)
        now_iso = now.isoformat()
        eng_params: dict[str, str] = {
            "status": "in.(selected,awaiting_payment)",
            "select": "id,tuition_request_id,selected_application_id,learner_id,tutor_id,selected_at,status",
        }
        if engagement_id is not None:
            eng_params["id"] = f"eq.{engagement_id}"
        if tutor_id is not None:
            eng_params["tutor_id"] = f"eq.{tutor_id}"
        if learner_id is not None:
            eng_params["learner_id"] = f"eq.{learner_id}"

        cancelled_count = 0
        async with privileged_client(request) as client:
            eng_res = await client.get("/rest/v1/class_engagements", params=eng_params)
            if not eng_res.is_success or not isinstance(eng_res.json(), list):
                return 0
            engagements = eng_res.json()
            if not engagements:
                return 0

            for ce in engagements:
                ob_res = await client.get(
                    "/rest/v1/payment_obligations",
                    params={
                        "engagement_id": f"eq.{ce['id']}",
                        "kind": "in.(prepaid_fee,postpaid_deposit)",
                        "select": "id,kind,open_due_at,status",
                    },
                )
                obs = ob_res.json() if ob_res.is_success and isinstance(ob_res.json(), list) else []
                if any(ob.get("status") == "paid" for ob in obs):
                    continue

                active_obs = [ob for ob in obs if ob.get("status") in ("pending", "open")]
                has_protected_session_or_ledger = False
                for ob in active_obs:
                    sess_res = await client.get(
                        "/rest/v1/payment_sessions",
                        params={
                            "obligation_id": f"eq.{ob['id']}",
                            "status": "in.(open,uncertain)",
                            "select": "id,obligation_id,reference,amount_vnd,qr_created_at,payment_due_at,status",
                        },
                    )
                    sessions = sess_res.json() if sess_res.is_success and isinstance(sess_res.json(), list) else []
                    for sess in sessions:
                        if sess.get("status") == "uncertain":
                            has_protected_session_or_ledger = True
                            continue
                        due_dt = _parse_iso_utc(sess.get("payment_due_at"))
                        if due_dt is not None and due_dt >= now:
                            has_protected_session_or_ledger = True
                            continue

                        led_sess = await client.get(
                            "/rest/v1/payment_ledger",
                            params={"session_id": f"eq.{sess['id']}", "limit": "1"},
                        )
                        has_sess_ledger = bool(
                            led_sess.is_success and isinstance(led_sess.json(), list) and led_sess.json()
                        )
                        if not has_sess_ledger and reconcile_callback is not None:
                            tx_event = await lookup_transfer_by_reference(request, sess["reference"])
                            if tx_event is not None:
                                await reconcile_callback(request, tx_event)
                                has_protected_session_or_ledger = True
                                continue
                        await client.patch(
                            "/rest/v1/payment_sessions",
                            params={"id": f"eq.{sess['id']}", "status": "in.(open,uncertain)"},
                            json={"status": "expired", "updated_at": now_iso},
                        )

                    led_res = await client.get(
                        "/rest/v1/payment_ledger",
                        params={"obligation_id": f"eq.{ob['id']}", "status": "in.(received,matched)", "limit": "1"},
                    )
                    if led_res.is_success and isinstance(led_res.json(), list) and led_res.json():
                        has_protected_session_or_ledger = True

                if has_protected_session_or_ledger:
                    continue

                deadline_dt: datetime | None = None
                for ob in active_obs:
                    ob_due = _parse_iso_utc(ob.get("open_due_at"))
                    if ob_due is not None and (deadline_dt is None or ob_due > deadline_dt):
                        deadline_dt = ob_due
                if deadline_dt is None:
                    sel_dt = _parse_iso_utc(ce.get("selected_at"))
                    if sel_dt is not None:
                        deadline_dt = sel_dt + timedelta(hours=24)

                if deadline_dt is None or now <= deadline_dt:
                    continue

                for ob in active_obs:
                    await client.patch(
                        "/rest/v1/payment_obligations",
                        params={"id": f"eq.{ob['id']}", "status": "in.(pending,open)"},
                        json={"status": "expired", "updated_at": now_iso},
                    )
                ce_patch = await client.patch(
                    "/rest/v1/class_engagements",
                    headers={"Prefer": "return=representation"},
                    params={"id": f"eq.{ce['id']}", "status": "in.(selected,awaiting_payment)"},
                    json={"status": "cancelled", "updated_at": now_iso},
                )
                ce_rows = ce_patch.json() if ce_patch.is_success and isinstance(ce_patch.json(), list) else []
                if ce_rows:
                    updated_ce = ce_rows[0]
                    cancelled_count += 1
                    if updated_ce.get("selected_application_id"):
                        await client.patch(
                            "/rest/v1/class_applications",
                            params={"id": f"eq.{updated_ce['selected_application_id']}", "status": "eq.selected"},
                            json={"status": "closed_unselected", "updated_at": now_iso},
                        )
                    closed_direct = await _close_or_pause_request_after_cancellation(
                        request,
                        client,
                        updated_ce,
                        now_iso,
                        default_pause_reason="selection_expired",
                    )
                    if not closed_direct:
                        await notify_parties_on_expiry(request, client, updated_ce)

        return cancelled_count
    except Exception as exc:  # noqa: BLE001 - non-blocking reactive sweep on read paths
        logger.warning("Reactive overdue opening-window sweep skipped: %s", exc)
        return 0


async def run_deadline_sweep(
    request: Request | None,
    *,
    now_utc: datetime | None = None,
    reconcile_callback=None,
) -> dict[str, int]:
    """Run all deadline sweeps safely: always reconcile existing ledger or provider lookup before cancelling/expiring."""
    now = now_utc or datetime.now(timezone.utc)
    now_iso = now.isoformat()
    stats = {
        "expired_qr_sessions": 0,
        "reconciled_before_expire": 0,
        "cancelled_open_windows": 0,
        "paused_requests": 0,
        "expired_direct_bookings": 0,
        "forfeited_continuations": 0,
        "overdue_schedule_notices": 0,
        "overdue_deposit_refunds": 0,
    }

    async with privileged_client(request) as client:
        # 1. Reconcile & expire overdue open/uncertain 15-minute payment_sessions
        sess_res = await client.get(
            "/rest/v1/payment_sessions",
            params={
                "status": "in.(open,uncertain)",
                "payment_due_at": f"lt.{now_iso}",
                "select": "id,obligation_id,reference,amount_vnd,qr_created_at,payment_due_at,status",
            },
        )
        expired_candidates = sess_res.json() if sess_res.is_success and isinstance(sess_res.json(), list) else []

        for sess in expired_candidates:
            # Check if a ledger entry already exists
            led_res = await client.get(
                "/rest/v1/payment_ledger",
                params={"session_id": f"eq.{sess['id']}", "limit": "1"},
            )
            has_ledger = bool(led_res.is_success and isinstance(led_res.json(), list) and led_res.json())
            if not has_ledger:
                tx_event: WebhookTransferEvent | None = await lookup_transfer_by_reference(request, sess["reference"])
                if tx_event is not None and reconcile_callback is not None:
                    await reconcile_callback(request, tx_event)
                    stats["reconciled_before_expire"] += 1
                    continue

            await client.patch(
                "/rest/v1/payment_sessions",
                params={"id": f"eq.{sess['id']}", "status": "in.(open,uncertain)"},
                json={"status": "expired", "updated_at": now_iso},
            )
            stats["expired_qr_sessions"] += 1

        # 2. Check elapsed initial_payment_open_due_at (FR-013: NEVER cancel while active 15m QR or pending transfer exists)
        ob_res = await client.get(
            "/rest/v1/payment_obligations",
            params={
                "kind": "in.(prepaid_fee,postpaid_deposit)",
                "status": "in.(pending,open)",
                "open_due_at": f"lt.{now_iso}",
                "select": "id,engagement_id,kind,open_due_at,status",
            },
        )
        due_obs = ob_res.json() if ob_res.is_success and isinstance(ob_res.json(), list) else []

        for ob in due_obs:
            # Guard 2a: any active 15m QR session (open/uncertain with payment_due_at >= now) protects the engagement!
            active_sess_res = await client.get(
                "/rest/v1/payment_sessions",
                params={
                    "obligation_id": f"eq.{ob['id']}",
                    "status": "in.(open,uncertain)",
                    "select": "id,payment_due_at,status",
                },
            )
            sessions = active_sess_res.json() if active_sess_res.is_success and isinstance(active_sess_res.json(), list) else []
            still_valid_qr = any(
                s["status"] == "uncertain" or datetime.fromisoformat(s["payment_due_at"].replace("Z", "+00:00")) >= now
                for s in sessions
            )
            if still_valid_qr:
                continue

            # Guard 2b: any pending/received/matched ledger entry protects against cancellation!
            led_res = await client.get(
                "/rest/v1/payment_ledger",
                params={"obligation_id": f"eq.{ob['id']}", "status": "in.(received,matched)", "limit": "1"},
            )
            if led_res.is_success and isinstance(led_res.json(), list) and led_res.json():
                continue

            # Confirmed expired with zero open QR & zero pending transfer -> cancel obligation & engagement, pause UC-16 without auto-reopening!
            await client.patch(
                "/rest/v1/payment_obligations",
                params={"id": f"eq.{ob['id']}"},
                json={"status": "expired", "updated_at": now_iso},
            )
            ce_res = await client.patch(
                "/rest/v1/class_engagements",
                headers={"Prefer": "return=representation"},
                params={"id": f"eq.{ob['engagement_id']}", "status": "in.(selected,awaiting_payment)"},
                json={"status": "cancelled", "updated_at": now_iso},
            )
            ce_rows = ce_res.json() if ce_res.is_success and isinstance(ce_res.json(), list) else []
            if ce_rows:
                ce = ce_rows[0]
                stats["cancelled_open_windows"] += 1
                if ce.get("selected_application_id"):
                    await client.patch(
                        "/rest/v1/class_applications",
                        params={"id": f"eq.{ce['selected_application_id']}", "status": "eq.selected"},
                        json={"status": "closed_unselected", "updated_at": now_iso},
                    )
                closed_direct = await _close_or_pause_request_after_cancellation(
                    request,
                    client,
                    ce,
                    now_iso,
                    default_pause_reason="selection_expired",
                )
                if not closed_direct:
                    stats["paused_requests"] += 1
                    await notify_parties_on_expiry(request, client, ce)

        # 3. Also catch `selected` engagements (Tutor never even committed a plan) past selected_at + 24h
        sel_cutoff = (now - timedelta(hours=24)).isoformat()
        sel_res = await client.get(
            "/rest/v1/class_engagements",
            params={
                "status": "eq.selected",
                "selected_at": f"lt.{sel_cutoff}",
                "select": "id,tuition_request_id,selected_application_id,learner_id,tutor_id,selected_at",
            },
        )
        stale_selected = sel_res.json() if sel_res.is_success and isinstance(sel_res.json(), list) else []
        for ce in stale_selected:
            await client.patch(
                "/rest/v1/class_engagements",
                params={"id": f"eq.{ce['id']}", "status": "eq.selected"},
                json={"status": "cancelled", "updated_at": now_iso},
            )
            if ce.get("selected_application_id"):
                await client.patch(
                    "/rest/v1/class_applications",
                    params={"id": f"eq.{ce['selected_application_id']}", "status": "eq.selected"},
                    json={"status": "closed_unselected", "updated_at": now_iso},
                )
            closed_direct = await _close_or_pause_request_after_cancellation(
                request,
                client,
                ce,
                now_iso,
                default_pause_reason="selection_expired",
            )
            stats["cancelled_open_windows"] += 1
            if not closed_direct:
                stats["paused_requests"] += 1
                await notify_parties_on_expiry(request, client, ce)

        # 4. Postpaid continuation expiry (18-A4): only forfeit once first_trial_end_at + 24h has elapsed,
        # NO active 15m QR / pending ledger exists, AND NO active trial_dispute / deposit ticket is open!
        cont_cutoff = (now - timedelta(hours=24)).isoformat()
        trial_res = await client.get(
            "/rest/v1/class_engagements",
            params={
                "payment_plan": "eq.postpaid",
                "status": "in.(trial_pending,awaiting_postpaid_fee)",
                "select": "id,tuition_request_id,selected_application_id,learner_id,tutor_id,status",
            },
        )
        trial_engagements = trial_res.json() if trial_res.is_success and isinstance(trial_res.json(), list) else []
        for ce in trial_engagements:
            sr_res = await client.get(
                "/rest/v1/schedule_reports",
                params={
                    "engagement_id": f"eq.{ce['id']}",
                    "status": "eq.submitted",
                    "first_trial_end_at": f"lt.{cont_cutoff}",
                    "limit": "1",
                },
            )
            reports = sr_res.json() if sr_res.is_success and isinstance(sr_res.json(), list) else []
            if not reports:
                continue

            # Guard 4a: active trial_dispute or deposit ticket protects against default forfeiture
            tkt_res = await client.get(
                "/rest/v1/support_tickets",
                params={
                    "engagement_id": f"eq.{ce['id']}",
                    "category": "in.(trial_dispute,deposit)",
                    "status": "in.(open,under_review,awaiting_evidence)",
                    "limit": "1",
                },
            )
            if tkt_res.is_success and isinstance(tkt_res.json(), list) and tkt_res.json():
                continue

            # Guard 4b: if awaiting_postpaid_fee has an open/uncertain QR session or matched/received ledger, DO NOT forfeit!
            pf_res = await client.get(
                "/rest/v1/payment_obligations",
                params={
                    "engagement_id": f"eq.{ce['id']}",
                    "kind": "eq.postpaid_fee",
                    "status": "in.(pending,open,paid)",
                    "limit": "1",
                },
            )
            pf_obs = pf_res.json() if pf_res.is_success and isinstance(pf_res.json(), list) else []
            if pf_obs:
                pf_ob = pf_obs[0]
                if pf_ob["status"] == "paid":
                    continue
                s_res = await client.get(
                    "/rest/v1/payment_sessions",
                    params={"obligation_id": f"eq.{pf_ob['id']}", "status": "in.(open,uncertain)"},
                )
                s_rows = s_res.json() if s_res.is_success and isinstance(s_res.json(), list) else []
                if any(
                    s["status"] == "uncertain" or datetime.fromisoformat(s["payment_due_at"].replace("Z", "+00:00")) >= now
                    for s in s_rows
                ):
                    continue
                await client.patch(
                    "/rest/v1/payment_obligations",
                    params={"id": f"eq.{pf_ob['id']}"},
                    json={"status": "expired", "updated_at": now_iso},
                )

            await client.patch(
                "/rest/v1/class_engagements",
                params={"id": f"eq.{ce['id']}"},
                json={"status": "cancelled", "updated_at": now_iso},
            )
            if ce.get("selected_application_id"):
                await client.patch(
                    "/rest/v1/class_applications",
                    params={"id": f"eq.{ce['selected_application_id']}", "status": "in.(selected,trial_scheduled)"},
                    json={"status": "closed_unselected", "updated_at": now_iso},
                )
            await client.patch(
                "/rest/v1/deposit_refunds",
                params={"engagement_id": f"eq.{ce['id']}", "status": "eq.pending_review"},
                json={"status": "rejected", "updated_at": now_iso},
            )
            await _close_or_pause_request_after_cancellation(
                request,
                client,
                ce,
                now_iso,
                default_pause_reason="postpaid_continuation_expired",
                allowed_statuses="in.(available,in_trial)",
                reset_to_available=True,
            )
            stats["forfeited_continuations"] += 1

        # 4b. Auto-cancel private direct tutor registrations that passed 7-day tutor response deadline
        stats["expired_direct_bookings"] = await sweep_expired_direct_bookings(
            request,
            now_utc=now,
            db_client=client,
        )

        # 5. Schedule report overdue notices (FR-007: NEVER cancel an already-paid engagement; exclude prepaid_fixed!)
        sr_due_cutoff = (now - timedelta(hours=24)).isoformat()
        paid_res = await client.get(
            "/rest/v1/class_engagements",
            params={
                "contact_released_at": f"lt.{sr_due_cutoff}",
                "status": "in.(trial_pending,assigned)",
                "select": "id,tutor_id,payment_plan,tuition_request_id",
            },
        )
        paid_engs = paid_res.json() if paid_res.is_success and isinstance(paid_res.json(), list) else []
        for ce in paid_engs:
            if ce.get("payment_plan") == "prepaid" and ce.get("tuition_request_id"):
                req_res = await client.get(
                    "/rest/v1/tuition_requests",
                    params={"id": f"eq.{ce['tuition_request_id']}", "select": "schedule_type", "limit": "1"},
                )
                req_rows = req_res.json() if req_res.is_success and isinstance(req_res.json(), list) else []
                if req_rows and req_rows[0].get("schedule_type") == "fixed":
                    continue
            has_rep = await client.get(
                "/rest/v1/schedule_reports",
                params={"engagement_id": f"eq.{ce['id']}", "status": "eq.submitted", "limit": "1"},
            )
            if has_rep.is_success and isinstance(has_rep.json(), list) and not has_rep.json():
                await enqueue_notification(
                    request,
                    source_event_type="schedule_report_overdue",
                    source_event_id=ce["id"],
                    recipient_id=ce["tutor_id"],
                    recipient_email="",
                    template_key="schedule_report_overdue",
                )
                stats["overdue_schedule_notices"] += 1

        # 6. Overdue deposit_refunds check (18-A11c: count overdue without shifting return_due_at)
        dr_res = await client.get(
            "/rest/v1/deposit_refunds",
            params={
                "status": "in.(pending_review,approved,processing,failed)",
                "return_due_at": f"lt.{now_iso}",
                "select": "id,return_due_at",
            },
        )
        overdue_drs = dr_res.json() if dr_res.is_success and isinstance(dr_res.json(), list) else []
        stats["overdue_deposit_refunds"] = len(overdue_drs)

    return stats


async def notify_parties_on_expiry(request: Request | None, client: Any, ce: dict[str, Any]) -> None:
    role_templates = (
        ("tutor", ce["tutor_id"], "selection_expired_cancelled_tutor"),
        ("learner", ce["learner_id"], "selection_expired_cancelled_learner"),
    )
    for role_key, uid, tpl_key in role_templates:
        await enqueue_notification(
            request,
            source_event_type="selection_expired_cancelled",
            source_event_id=ce["id"],
            recipient_id=uid,
            recipient_email="",
            template_key=tpl_key,
            body_context={"recipient_role": role_key},
            db_client=client,
        )
