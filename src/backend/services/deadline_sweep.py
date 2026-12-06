"""Reconcile-before-expire deadline sweeps for QR sessions, opening windows, continuation windows & overdue notices."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import Request

from services.notifications import enqueue_notification
from services.payment_provider import WebhookTransferEvent, lookup_transfer_by_reference
from services.privileged_supabase import privileged_client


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
                await client.patch(
                    "/rest/v1/tuition_requests",
                    params={"id": f"eq.{ce['tuition_request_id']}", "status": "eq.available"},
                    json={
                        "recruitment_paused_at": now_iso,
                        "recruitment_pause_reason": "selection_expired",
                        "updated_at": now_iso,
                    },
                )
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
            await client.patch(
                "/rest/v1/tuition_requests",
                params={"id": f"eq.{ce['tuition_request_id']}", "status": "eq.available"},
                json={
                    "recruitment_paused_at": now_iso,
                    "recruitment_pause_reason": "selection_expired",
                    "updated_at": now_iso,
                },
            )
            stats["cancelled_open_windows"] += 1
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
            await client.patch(
                "/rest/v1/tuition_requests",
                params={"id": f"eq.{ce['tuition_request_id']}", "status": "in.(available,in_trial)"},
                json={
                    "status": "available",
                    "recruitment_paused_at": now_iso,
                    "recruitment_pause_reason": "postpaid_continuation_expired",
                    "updated_at": now_iso,
                },
            )
            stats["forfeited_continuations"] += 1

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
                    recipient_email=f"tutor-{ce['tutor_id']}@tutorbridge.local",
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
    for role_key, uid in (("tutor", ce["tutor_id"]), ("learner", ce["learner_id"])):
        await enqueue_notification(
            request,
            source_event_type="selection_expired_cancelled",
            source_event_id=ce["id"],
            recipient_id=uid,
            recipient_email=f"{role_key}-{uid}@tutorbridge.local",
            template_key="selection_expired_cancelled",
        )
