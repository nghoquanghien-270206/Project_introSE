"""VietQR Payment Sessions, Status Reconciliation, Sandbox Simulation & Inbound Webhook routes (UC-18)."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Header, HTTPException, Request

from dependencies.auth import VerifiedTutorAccount
from schemas.insurance import OpenQrRequest, SandboxSimulateRequest
from services.deadline_sweep import sweep_overdue_opening_windows
from services.money import POSTPAID_DEPOSIT_VND, is_within_launch_window_ict
from services.notifications import enqueue_notification
from services.payment_provider import (
    OutboundTransferIgnored,
    WebhookTransferEvent,
    generate_vietqr_session,
    get_payment_provider_mode,
    is_sandbox_simulation_enabled,
    lookup_transfer_by_reference,
    parse_webhook_event,
    verify_webhook_signature,
)
from services.privileged_supabase import privileged_client
from services.supabase_client import user_rest_get

router = APIRouter(tags=["Payments & Webhooks"])


@router.post("/api/payments/{engagement_id}/sessions")
async def create_or_get_payment_session(
    engagement_id: UUID,
    payload: OpenQrRequest,
    context: VerifiedTutorAccount,
    request: Request,
) -> dict[str, Any]:
    # 1. Verify ownership via User-JWT RLS first
    ce_rows = await user_rest_get(
        request,
        context.access_token,
        "class_engagements",
        {"id": f"eq.{engagement_id}", "tutor_id": f"eq.{context.user.id}", "limit": "1"},
    )
    if not ce_rows:
        raise HTTPException(404, "Không tìm thấy giao dịch.")
    ce = ce_rows[0]
    if ce["status"] == "cancelled":
        raise HTTPException(409, "Lượt chọn lớp đã bị hủy.")

    # Re-check active verified tutor_payout_accounts before generating a postpaid_deposit QR
    if payload.obligation_kind == "postpaid_deposit":
        verified_accounts = await user_rest_get(
            request,
            context.access_token,
            "tutor_payout_accounts",
            {
                "account_id": f"eq.{context.user.id}",
                "is_active": "eq.true",
                "verification_status": "eq.verified",
                "limit": "1",
            },
        )
        if not verified_accounts:
            raise HTTPException(
                409,
                "Bạn cần có tài khoản nhận hoàn đã được xác minh trước khi mở mã QR đặt cọc trả sau.",
            )

    ob_rows = await user_rest_get(
        request,
        context.access_token,
        "payment_obligations",
        {
            "engagement_id": f"eq.{engagement_id}",
            "kind": f"eq.{payload.obligation_kind}",
            "status": "not.in.(expired,cancelled)",
            "limit": "1",
        },
    )
    if not ob_rows:
        raise HTTPException(409, "Chưa có nghĩa vụ thanh toán hợp lệ cho loại giao dịch này.")
    ob = ob_rows[0]
    if ob["status"] == "paid":
        raise HTTPException(409, "Nghĩa vụ thanh toán này đã được đối soát hoàn tất.")

    now = datetime.now(timezone.utc)
    sandbox_enabled = is_sandbox_simulation_enabled()

    # Check existing sessions via User-JWT (only reuse when still unexpired or paid!)
    existing_sessions = await user_rest_get(
        request,
        context.access_token,
        "payment_sessions",
        {"obligation_id": f"eq.{ob['id']}", "order": "qr_created_at.desc"},
    )
    for sess in existing_sessions:
        due_dt = datetime.fromisoformat(sess["payment_due_at"].replace("Z", "+00:00"))
        if sess.get("operation_id") == str(payload.operation_id):
            if sess["status"] == "paid" or (sess["status"] == "open" and due_dt > now):
                qr_meta = await generate_vietqr_session(sess["reference"], int(sess["amount_vnd"]))
                return {
                    "session": sess,
                    "qr": qr_meta.__dict__,
                    "reused": True,
                    "sandbox_enabled": sandbox_enabled,
                }
        if sess["status"] == "open" and due_dt > now:
            qr_meta = await generate_vietqr_session(sess["reference"], int(sess["amount_vnd"]))
            return {
                "session": sess,
                "qr": qr_meta.__dict__,
                "reused": True,
                "sandbox_enabled": sandbox_enabled,
            }

    open_due = datetime.fromisoformat(ob["open_due_at"].replace("Z", "+00:00"))
    if now > open_due:
        await sweep_overdue_opening_windows(
            request,
            engagement_id=engagement_id,
            tutor_id=context.user.id,
            reconcile_callback=reconcile_transfer_event,
        )
        raise HTTPException(409, "Đã hết thời hạn 24 giờ để mở phiên thanh toán QR mới; lượt nhận lớp này đã bị hủy.")

    # Create fresh 15-minute session via strictly isolated service_role helper
    due_at = now + timedelta(minutes=15)
    reference = f"TB{str(engagement_id).replace('-', '')[:8].upper()}{uuid.uuid4().hex[:6].upper()}"
    async with privileged_client(request) as priv:
        created_res = await priv.post(
            "/rest/v1/payment_sessions",
            headers={"Prefer": "return=representation"},
            json={
                "obligation_id": ob["id"],
                "qr_created_at": now.isoformat(),
                "payment_due_at": due_at.isoformat(),
                "reference": reference,
                "amount_vnd": int(ob["amount_due_vnd"]),
                "status": "open",
                "operation_id": str(payload.operation_id),
            },
        )
        if not created_res.is_success:
            raise HTTPException(503, "Không thể tạo phiên thanh toán QR.")
        session_row = created_res.json()[0]
        await priv.patch(
            "/rest/v1/payment_obligations",
            params={"id": f"eq.{ob['id']}", "status": "eq.pending"},
            json={"status": "open", "updated_at": now.isoformat()},
        )

    qr_meta = await generate_vietqr_session(reference, int(ob["amount_due_vnd"]))
    return {
        "session": session_row,
        "qr": qr_meta.__dict__,
        "reused": False,
        "sandbox_enabled": sandbox_enabled,
    }


@router.get("/api/payments/sessions/{session_id}/status")
async def get_payment_session_status(
    session_id: UUID,
    context: VerifiedTutorAccount,
    request: Request,
) -> dict[str, Any]:
    sessions = await user_rest_get(
        request,
        context.access_token,
        "payment_sessions",
        {"id": f"eq.{session_id}", "limit": "1"},
    )
    if not sessions:
        raise HTTPException(404, "Không tìm thấy phiên thanh toán.")
    sess = sessions[0]
    ledger_rows = await user_rest_get(
        request,
        context.access_token,
        "payment_ledger",
        {"session_id": f"eq.{session_id}", "order": "created_at.desc"},
    )
    if not ledger_rows and sess["status"] in ("open", "uncertain"):
        tx_event = await lookup_transfer_by_reference(request, sess["reference"])
        if tx_event is not None:
            await reconcile_transfer_event(request, tx_event)
            sessions = await user_rest_get(
                request, context.access_token, "payment_sessions", {"id": f"eq.{session_id}", "limit": "1"}
            )
            sess = sessions[0] if sessions else sess
            ledger_rows = await user_rest_get(
                request, context.access_token, "payment_ledger", {"session_id": f"eq.{session_id}"}
            )

    matched = next((r for r in ledger_rows if r["status"] == "matched"), None)
    exception = next((r for r in ledger_rows if r["status"] == "exception"), None)
    return {
        "session": sess,
        "ledger": matched or exception or (ledger_rows[0] if ledger_rows else None),
        "bank_completed_at": (matched or exception or {}).get("bank_completed_at"),
        "payment_reconciled_at": (matched or exception or {}).get("reconciled_at"),
        "sandbox_enabled": is_sandbox_simulation_enabled(),
    }


@router.post("/api/payments/sessions/{session_id}/sandbox-simulate")
async def simulate_sandbox_payment(
    session_id: UUID,
    payload: SandboxSimulateRequest,
    context: VerifiedTutorAccount,
    request: Request,
) -> dict[str, Any]:
    if not is_sandbox_simulation_enabled():
        raise HTTPException(
            403,
            "Chức năng mô phỏng thanh toán chỉ khả dụng trên môi trường thử nghiệm (Sandbox).",
        )

    sessions = await user_rest_get(
        request,
        context.access_token,
        "payment_sessions",
        {"id": f"eq.{session_id}", "limit": "1"},
    )
    if not sessions:
        raise HTTPException(404, "Không tìm thấy phiên thanh toán.")
    sess = sessions[0]

    obs = await user_rest_get(
        request,
        context.access_token,
        "payment_obligations",
        {"id": f"eq.{sess['obligation_id']}", "limit": "1"},
    )
    if not obs:
        raise HTTPException(404, "Không tìm thấy nghĩa vụ thanh toán.")
    ob = obs[0]

    engs = await user_rest_get(
        request,
        context.access_token,
        "class_engagements",
        {"id": f"eq.{ob['engagement_id']}", "tutor_id": f"eq.{context.user.id}", "limit": "1"},
    )
    if not engs:
        raise HTTPException(403, "Bạn không có quyền mô phỏng thanh toán cho phiên này.")

    now = datetime.now(timezone.utc)
    qr_created = datetime.fromisoformat(sess["qr_created_at"].replace("Z", "+00:00"))
    qr_due = datetime.fromisoformat(sess["payment_due_at"].replace("Z", "+00:00"))
    full_amount = int(sess["amount_vnd"])

    timely_dt = min(max(now, qr_created + timedelta(seconds=1)), qr_due - timedelta(seconds=1))
    if timely_dt < qr_created:
        timely_dt = qr_created

    if payload.scenario == "duplicate" and ob["status"] != "paid":
        init_event = WebhookTransferEvent(
            provider="sandbox",
            provider_transaction_id=f"SANDBOX-INIT-{sess['id']}",
            reference=sess["reference"],
            amount_received_vnd=full_amount,
            bank_completed_at=timely_dt,
            raw_payload={"simulated": True, "scenario": "timely_seed"},
        )
        await reconcile_transfer_event(request, init_event)

    if payload.scenario == "late":
        amount = full_amount
        bank_dt = qr_due + timedelta(seconds=60)
    elif payload.scenario == "underpaid":
        amount = max(1_000, full_amount - 10_000)
        bank_dt = timely_dt
    else:
        amount = full_amount
        bank_dt = timely_dt

    sim_event = WebhookTransferEvent(
        provider="sandbox",
        provider_transaction_id=f"SANDBOX-{payload.scenario.upper()}-{payload.operation_id}",
        reference=sess["reference"],
        amount_received_vnd=amount,
        bank_completed_at=bank_dt,
        raw_payload={"simulated": True, "scenario": payload.scenario},
    )
    result = await reconcile_transfer_event(request, sim_event)
    return {"success": True, "scenario": payload.scenario, **result}


@router.post("/api/webhooks/payments/{provider}")
async def inbound_payment_webhook(
    provider: str,
    request: Request,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    prov = provider.strip().lower()
    mode = get_payment_provider_mode()
    if prov not in {"sepay", "vietqr", "sandbox"} or (mode == "sepay" and prov != "sepay"):
        raise HTTPException(404, "Unsupported payment webhook provider.")

    raw_body = await request.body()
    verify_webhook_signature(prov, authorization, raw_body)
    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except ValueError as exc:
        raise HTTPException(422, "Invalid webhook JSON body.") from exc
    if not isinstance(payload, dict):
        raise HTTPException(422, "Webhook payload must be an object.")

    try:
        event = parse_webhook_event(prov, payload)
    except OutboundTransferIgnored:
        return {
            "success": True,
            "ignored": True,
            "status": "ignored_outbound",
            "reason": "outbound_transfer",
        }

    return await reconcile_transfer_event(request, event)


async def reconcile_transfer_event(
    request: Request | None,
    event: WebhookTransferEvent,
) -> dict[str, Any]:
    """Reconcile inbound transfer deterministically using bank_completed_at (idempotent on provider_transaction_id)."""
    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()

    async with privileged_client(request) as priv:
        # 1. Deduplicate by unique provider_transaction_id (18-A10d)
        dup_res = await priv.get(
            "/rest/v1/payment_ledger",
            params={"provider_transaction_id": f"eq.{event.provider_transaction_id}", "limit": "1"},
        )
        if dup_res.is_success and isinstance(dup_res.json(), list) and dup_res.json():
            return {"success": True, "status": "ignored_duplicate", "ledger": dup_res.json()[0]}

        # 2. Match session by reference
        sess_res = await priv.get(
            "/rest/v1/payment_sessions",
            params={"reference": f"eq.{event.reference}", "limit": "1"},
        )
        sess_rows = sess_res.json() if sess_res.is_success and isinstance(sess_res.json(), list) else []
        if not sess_rows:
            return {"success": True, "status": "ignored_unknown_reference", "reference": event.reference}
        sess = sess_rows[0]

        ob_res = await priv.get(
            "/rest/v1/payment_obligations",
            params={"id": f"eq.{sess['obligation_id']}", "limit": "1"},
        )
        ob = ob_res.json()[0]
        ce_res = await priv.get(
            "/rest/v1/class_engagements",
            params={"id": f"eq.{ob['engagement_id']}", "limit": "1"},
        )
        ce = ce_res.json()[0]

        # Check timeliness by bank_completed_at against [qr_created_floor, payment_due_at]
        # Floor qr_created_at to the start of the minute minus a 2-minute tolerance so
        # bank webhooks that truncate seconds to :00 within the first minute are not falsely marked late.
        qr_created = datetime.fromisoformat(sess["qr_created_at"].replace("Z", "+00:00"))
        qr_created_floor = qr_created.replace(second=0, microsecond=0) - timedelta(minutes=2)
        qr_due = datetime.fromisoformat(sess["payment_due_at"].replace("Z", "+00:00"))
        bank_dt = event.bank_completed_at if event.bank_completed_at.tzinfo else event.bank_completed_at.replace(tzinfo=timezone.utc)

        exception_reason: str | None = None
        if event.amount_received_vnd < int(ob["amount_due_vnd"]):
            exception_reason = "underpaid"
        elif event.amount_received_vnd > int(ob["amount_due_vnd"]):
            exception_reason = "overpaid"
        elif bank_dt > qr_due or bank_dt < qr_created_floor:
            exception_reason = "late"
        elif ob["kind"] == "postpaid_deposit" and not is_within_launch_window_ict(bank_dt):
            exception_reason = "wrong_reference"
        elif ce["status"] == "cancelled":
            exception_reason = "late"

        # Check if obligation already matched (duplicate transfer)
        existing_match = await priv.get(
            "/rest/v1/payment_ledger",
            params={"obligation_id": f"eq.{ob['id']}", "status": "eq.matched", "limit": "1"},
        )
        already_settled = bool(
            (existing_match.is_success and isinstance(existing_match.json(), list) and existing_match.json())
            or ob["status"] == "paid"
        )
        if already_settled:
            exception_reason = "duplicate"

        ledger_status = "exception" if exception_reason else "matched"
        led_res = await priv.post(
            "/rest/v1/payment_ledger",
            headers={"Prefer": "return=representation"},
            json={
                "obligation_id": ob["id"],
                "session_id": sess["id"],
                "provider_transaction_id": event.provider_transaction_id,
                "bank_completed_at": bank_dt.isoformat(),
                "reconciled_at": now_iso,
                "amount_received_vnd": event.amount_received_vnd,
                "status": ledger_status,
                "exception_reason": exception_reason,
            },
        )
        if not led_res.is_success:
            raise HTTPException(503, f"Failed writing payment_ledger: {led_res.text}")
        ledger_row = led_res.json()[0]

        if exception_reason:
            # P1-SEPAY-DUP: Never downgrade an already paid obligation or active/assigned engagement on duplicate transfers!
            if not (
                exception_reason == "duplicate"
                and (ob["status"] == "paid" or ce["status"] in ("trial_pending", "awaiting_postpaid_fee", "assigned"))
            ):
                await priv.patch(
                    "/rest/v1/payment_obligations",
                    params={"id": f"eq.{ob['id']}"},
                    json={"status": "exception", "updated_at": now_iso},
                )
                await priv.patch(
                    "/rest/v1/class_engagements",
                    params={"id": f"eq.{ce['id']}"},
                    json={"status": "disputed", "updated_at": now_iso},
                )
            return {
                "success": True,
                "status": "recorded_exception",
                "exception_reason": exception_reason,
                "ledger": ledger_row,
            }

        # Valid timely full match!
        await priv.patch(
            "/rest/v1/payment_sessions",
            params={"id": f"eq.{sess['id']}"},
            json={"status": "paid", "updated_at": now_iso},
        )
        await priv.patch(
            "/rest/v1/payment_obligations",
            params={"id": f"eq.{ob['id']}"},
            json={"status": "paid", "updated_at": now_iso},
        )

        if ob["kind"] == "postpaid_deposit":
            # Contact released, reserves stay Pending, engagement enters trial_pending
            await priv.patch(
                "/rest/v1/class_engagements",
                params={"id": f"eq.{ce['id']}"},
                json={
                    "status": "trial_pending",
                    "contact_released_at": ce.get("contact_released_at") or now_iso,
                    "updated_at": now_iso,
                },
            )
            await priv.patch(
                "/rest/v1/class_applications",
                params={"id": f"eq.{ce['selected_application_id']}", "status": "eq.selected"},
                json={"status": "trial_scheduled"},
            )
        else:
            # Prepaid fee OR Postpaid 35% fee -> mark assigned, close reserves, notify reserves
            await priv.patch(
                "/rest/v1/class_engagements",
                params={"id": f"eq.{ce['id']}"},
                json={
                    "status": "assigned",
                    "contact_released_at": ce.get("contact_released_at") or now_iso,
                    "assigned_at": ce.get("assigned_at") or now_iso,
                    "updated_at": now_iso,
                },
            )
            await priv.patch(
                "/rest/v1/class_applications",
                params={"id": f"eq.{ce['selected_application_id']}"},
                json={"status": "assigned"},
            )

            # For postpaid_fee settlement: schedule 100,000 VND deposit_refunds within +24h
            if ob["kind"] == "postpaid_fee":
                dep_ob_res = await priv.get(
                    "/rest/v1/payment_obligations",
                    params={"engagement_id": f"eq.{ce['id']}", "kind": "eq.postpaid_deposit", "limit": "1"},
                )
                dep_obs = dep_ob_res.json() if dep_ob_res.is_success else []
                if dep_obs:
                    dep_led_res = await priv.get(
                        "/rest/v1/payment_ledger",
                        params={"obligation_id": f"eq.{dep_obs[0]['id']}", "status": "eq.matched", "limit": "1"},
                    )
                    dep_leds = dep_led_res.json() if dep_led_res.is_success else []
                    tpa_res = await priv.get(
                        "/rest/v1/tutor_payout_accounts",
                        params={
                            "account_id": f"eq.{ce['tutor_id']}",
                            "is_active": "eq.true",
                            "verification_status": "eq.verified",
                            "order": "is_default.desc",
                            "limit": "1",
                        },
                    )
                    tpas = tpa_res.json() if tpa_res.is_success else []
                    if dep_leds and tpas:
                        tpa = tpas[0]
                        return_due = (now + timedelta(hours=24)).isoformat()
                        await priv.post(
                            "/rest/v1/deposit_refunds",
                            headers={"Prefer": "resolution=ignore-duplicates"},
                            params={"on_conflict": "deposit_ledger_id"},
                            json={
                                "engagement_id": ce["id"],
                                "deposit_ledger_id": dep_leds[0]["id"],
                                "approved_amount_vnd": POSTPAID_DEPOSIT_VND,
                                "return_due_at": return_due,
                                "payout_account_id": tpa["id"],
                                "payout_destination_ref": f"{tpa['bank_name']} ****{tpa['account_number_last4']}",
                                "status": "approved",
                            },
                        )

            # Notify reserve applicants (closed_unselected) via X5 deduplicated outbox
            closed_res = await priv.get(
                "/rest/v1/class_applications",
                params={
                    "request_id": f"eq.{ce['tuition_request_id']}",
                    "closed_by_assignment_id": f"eq.{ce['selected_application_id']}",
                    "select": "id,tutor_id",
                },
            )
            closed_apps = closed_res.json() if closed_res.is_success and isinstance(closed_res.json(), list) else []
            for reserve in closed_apps:
                await enqueue_notification(
                    request,
                    source_event_type="class_assigned_reserve_closed",
                    source_event_id=ce["id"],
                    recipient_id=reserve["tutor_id"],
                    recipient_email="",
                    template_key="class_assigned_reserve_closed",
                )

            # UC-20 PA5-CHAT-01: In-app-only notification that direct chat unlocked (never email)
            for recipient_id, recipient_role in (
                (ce.get("learner_id"), "learner"),
                (ce.get("tutor_id"), "tutor"),
            ):
                if recipient_id:
                    await enqueue_notification(
                        request,
                        source_event_type="direct_message_unlocked",
                        source_event_id=ce["id"],
                        recipient_id=recipient_id,
                        recipient_email="",
                        template_key="direct_message_unlocked",
                        body_context={
                            "engagement_id": str(ce["id"]),
                            "recipient_role": recipient_role,
                        },
                        in_app_only=True,
                    )

        # Receipt email to Tutor (failures never roll back reconciled ledger)
        await enqueue_notification(
            request,
            source_event_type="payment_receipt",
            source_event_id=ledger_row["id"],
            recipient_id=ce["tutor_id"],
            recipient_email="",
            template_key="payment_receipt",
        )

    return {"success": True, "status": "matched", "ledger": ledger_row}
