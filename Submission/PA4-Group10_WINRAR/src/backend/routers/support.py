"""Support Tickets, Operation ID Lookup, Evidence Signed URLs & Supplementation (UC-21 & UC-17c)."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Request

from dependencies.auth import Authenticated
from schemas.insurance import SupportTicketCreate, SupportTicketSupplementRequest
from services.notifications import enqueue_notification
from services.privileged_supabase import create_signed_evidence_url
from services.supabase_client import user_rest_get, user_rest_insert, user_rpc

router = APIRouter(prefix="/api/support", tags=["Support Tickets & Evidence"])


@router.post("/tickets", status_code=201)
async def create_support_ticket(
    payload: SupportTicketCreate,
    context: Authenticated,
    request: Request,
) -> dict[str, Any]:
    result = await user_rpc(
        request,
        context.access_token,
        "submit_support_ticket",
        {
            "p_engagement_id": str(payload.engagement_id),
            "p_operation_id": str(payload.operation_id),
            "p_category": payload.category,
            "p_description": payload.description,
            "p_evidence_paths": payload.evidence_paths,
        },
    )
    if not result.get("deduplicated"):
        await enqueue_notification(
            request,
            source_event_type="ticket_submitted",
            source_event_id=result["ticket_id"],
            recipient_id=context.user.id,
            recipient_email=context.user.email,
            template_key="ticket_submitted",
        )
    return result


@router.get("/tickets/lookup")
async def lookup_ticket_by_operation_id(
    context: Authenticated,
    request: Request,
    operation_id: UUID = Query(...),
) -> dict[str, Any]:
    rows = await user_rest_get(
        request,
        context.access_token,
        "support_tickets",
        {
            "opened_by": f"eq.{context.user.id}",
            "operation_id": f"eq.{operation_id}",
            "limit": "1",
        },
    )
    if rows:
        return {"found": True, "ticket": rows[0]}
    return {"found": False, "ticket": None}


@router.get("/tickets/{ticket_id}")
async def get_support_ticket_detail(
    ticket_id: UUID,
    context: Authenticated,
    request: Request,
) -> dict[str, Any]:
    tickets = await user_rest_get(
        request,
        context.access_token,
        "support_tickets",
        {"id": f"eq.{ticket_id}", "limit": "1"},
    )
    if not tickets:
        raise HTTPException(404, "Không tìm thấy yêu cầu hỗ trợ hoặc bạn không có quyền xem.")
    ticket = tickets[0]

    evidence = await user_rest_get(
        request,
        context.access_token,
        "ticket_evidence",
        {"ticket_id": f"eq.{ticket_id}", "order": "created_at.asc"},
    )
    for ev in evidence:
        ev["signed_url"] = await create_signed_evidence_url(request, ev["storage_path"], 120)

    claims = await user_rest_get(
        request,
        context.access_token,
        "insurance_claims",
        {"ticket_id": f"eq.{ticket_id}", "limit": "1"},
    )
    decisions = await user_rest_get(
        request,
        context.access_token,
        "arbitration_decisions",
        {"ticket_id": f"eq.{ticket_id}", "order": "decided_at.desc"},
    )
    engs = await user_rest_get(
        request,
        context.access_token,
        "class_engagements",
        {"id": f"eq.{ticket['engagement_id']}", "limit": "1"},
    )

    payout = None
    if decisions and (context.user.is_admin or (context.user.is_tutor and context.user.active_role == "tutor")):
        dec_ids = [d["id"] for d in decisions]
        payouts = await user_rest_get(
            request,
            context.access_token,
            "payouts",
            {"decision_id": f"in.({','.join(dec_ids)})", "limit": "1"},
        )
        if payouts:
            payout = payouts[0]
            if payout.get("proof_storage_path"):
                payout["proof_signed_url"] = await create_signed_evidence_url(
                    request, payout["proof_storage_path"], 120
                )

    return {
        "ticket": ticket,
        "engagement": engs[0] if engs else None,
        "evidence": evidence,
        "insurance_claim": claims[0] if claims else None,
        "decisions": decisions,
        "payout": payout,
        "can_supplement": ticket["status"] in ("open", "under_review", "awaiting_evidence"),
    }


@router.post("/tickets/{ticket_id}/supplement")
async def supplement_support_ticket(
    ticket_id: UUID,
    payload: SupportTicketSupplementRequest,
    context: Authenticated,
    request: Request,
) -> dict[str, Any]:
    tickets = await user_rest_get(
        request,
        context.access_token,
        "support_tickets",
        {"id": f"eq.{ticket_id}", "limit": "1"},
    )
    if not tickets:
        raise HTTPException(404, "Không tìm thấy yêu cầu hỗ trợ.")
    ticket = tickets[0]

    if ticket["status"] not in ("open", "under_review", "awaiting_evidence"):
        raise HTTPException(409, "Yêu cầu hỗ trợ đã xử lý hoặc đã đóng, không thể bổ sung thêm tệp.")

    inserted_evidence: list[dict[str, Any]] = []
    prefix = f"{context.user.id}/"
    for path in payload.evidence_paths:
        if not path.startswith(prefix) or path.lower().startswith(("http://", "https://")):
            raise HTTPException(422, "Đường dẫn tệp minh chứng không hợp lệ.")
        created = await user_rest_insert(
            request,
            context.access_token,
            "ticket_evidence",
            {
                "ticket_id": str(ticket_id),
                "storage_path": path,
                "uploaded_by": str(context.user.id),
            },
        )
        if isinstance(created, list) and created:
            inserted_evidence.extend(created)
        elif isinstance(created, dict):
            inserted_evidence.append(created)

    return {
        "ticket_id": str(ticket_id),
        "operation_id": str(payload.operation_id),
        "added_evidence_count": len(inserted_evidence),
        "note_recorded": bool(payload.description and payload.description.strip()),
    }
