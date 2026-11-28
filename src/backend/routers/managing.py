"""Engagement, support ticket, and administrator endpoints using caller JWT."""
from uuid import UUID
from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field, model_validator
from fastapi import APIRouter, HTTPException, Request, Response
from dependencies.auth import Authenticated
from .insurance_db import rows, post, call

router = APIRouter(tags=["Managing"])

def admin_only(auth: Authenticated):
    if not auth.user.is_admin:
        raise HTTPException(403, "Chức năng này dành cho quản trị viên.")

class TicketInput(BaseModel):
    engagement_id: UUID
    category: Literal["insurance", "deposit", "trial_dispute", "payment", "general"]
    description: str = Field(min_length=10, max_length=2000)

class EvidenceInput(BaseModel):
    storage_path: str = Field(min_length=4, max_length=500)

class DecisionInput(BaseModel):
    outcome: Literal["approve_insurance_refund", "approve_deposit_refund", "reject", "no_payout"]
    reason: str = Field(min_length=5, max_length=2000)

class PayoutInput(BaseModel):
    decision_id: UUID

class SettlementInput(BaseModel):
    status: Literal["approved", "processing", "completed", "failed", "cancelled"]
    transfer_reference: str | None = None
    proof_storage_path: str | None = None
    completed_at: datetime | None = None

    @model_validator(mode="after")
    def completed_has_proof(self):
        if self.status == "completed" and (not self.transfer_reference or not self.transfer_reference.strip()
                                           or not self.proof_storage_path or not self.completed_at):
            raise ValueError("Completed settlement requires transfer reference, proof and timestamp")
        return self

class DepositSettlementInput(SettlementInput):
    status: Literal["pending_review", "approved", "rejected", "processing", "completed", "failed"]

def validate_proof(payload: SettlementInput, auth: Authenticated):
    path = payload.proof_storage_path
    if path and (not path.startswith(f"{auth.user.id}/") or ".." in path or path.lower().startswith(("http://", "https://"))):
        raise HTTPException(422, "Đường dẫn chứng từ không hợp lệ.")

async def owned_engagement(engagement_id: UUID, request: Request, auth: Authenticated):
    found = await rows(request, auth, "class_engagements", {"id": f"eq.{engagement_id}", "select": "*", "limit": "1"})
    if not found or (not auth.user.is_admin and str(auth.user.id) not in
                     (found[0]["learner_id"], found[0]["tutor_id"])):
        raise HTTPException(404, "Không tìm thấy lớp học.")
    return found[0]

@router.get("/api/engagements")
async def list_engagements(request: Request, auth: Authenticated, response: Response):
    response.headers["Cache-Control"] = "private, no-store"
    params = {"select": "*", "order": "created_at.desc"}
    if not auth.user.is_admin:
        key = "tutor_id" if auth.user.is_tutor and auth.user.active_role == "tutor" else "learner_id"
        params[key] = f"eq.{auth.user.id}"
    engagements = await rows(request, auth, "class_engagements", params)
    if not engagements:
        return []
    request_ids = ",".join({item["tuition_request_id"] for item in engagements})
    requests = await rows(request, auth, "tuition_requests", {
        "id": f"in.({request_ids})", "select": "id,title,subject,grade,schedule_type"})
    request_by_id = {item["id"]: item for item in requests}
    tutor_view = auth.user.is_admin or auth.user.active_role == "tutor"
    engagement_ids = ",".join(item["id"] for item in engagements)
    obligations = await rows(request, auth, "payment_obligations", {
        "engagement_id": f"in.({engagement_ids})", "select": "id,engagement_id,kind,amount_due_vnd,status"}) if tutor_view else []
    obligation_ids = ",".join(item["id"] for item in obligations)
    ledger = await rows(request, auth, "payment_ledger", {
        "obligation_id": f"in.({obligation_ids})",
        "select": "obligation_id,amount_received_vnd,status,bank_completed_at"}) if obligation_ids else []
    refunds = await rows(request, auth, "deposit_refunds", {
        "engagement_id": f"in.({engagement_ids})", "select": "engagement_id,approved_amount_vnd,status,completed_at"}) if tutor_view else []
    obligation_to_engagement = {item["id"]: item["engagement_id"] for item in obligations}
    for engagement in engagements:
        engagement["request"] = request_by_id.get(engagement["tuition_request_id"])
        if not tutor_view:
            continue
        engagement["payment_obligations"] = [item for item in obligations if item["engagement_id"] == engagement["id"]]
        engagement["payment_ledger"] = [item for item in ledger if obligation_to_engagement.get(item["obligation_id"]) == engagement["id"]]
        engagement["deposit_refunds"] = [item for item in refunds if item["engagement_id"] == engagement["id"]]
    return engagements

@router.get("/api/engagements/{engagement_id}")
async def get_engagement(engagement_id: UUID, request: Request, auth: Authenticated, response: Response):
    response.headers["Cache-Control"] = "private, no-store"
    return await owned_engagement(engagement_id, request, auth)

@router.get("/api/engagements/{engagement_id}/schedule-context")
async def get_schedule_context(engagement_id: UUID, request: Request, auth: Authenticated, response: Response):
    response.headers["Cache-Control"] = "private, no-store"
    engagement = await owned_engagement(engagement_id, request, auth)
    if not auth.user.is_tutor or auth.user.active_role != "tutor" or engagement["tutor_id"] != str(auth.user.id):
        raise HTTPException(403, "Chỉ gia sư của lớp mới được báo lịch.")
    request_rows = await rows(request, auth, "tuition_requests", {
        "id": f"eq.{engagement['tuition_request_id']}", "select": "id,title,schedule_type", "limit": "1"})
    slots = await rows(request, auth, "availability_slots", {
        "request_id": f"eq.{engagement['tuition_request_id']}", "select": "day_of_week,start_time,end_time"})
    reports = await rows(request, auth, "schedule_reports", {
        "engagement_id": f"eq.{engagement_id}", "status": "eq.submitted", "select": "id", "limit": "1"})
    overview = await rows(request, auth, "tutor_schedule_overview", {
        "engagement_id": f"eq.{engagement_id}", "select": "learner_display_name,class_title", "limit": "1"})
    payment_kind = "prepaid_fee" if engagement["payment_plan"] == "prepaid" else "postpaid_deposit"
    obligations = await rows(request, auth, "payment_obligations", {
        "engagement_id": f"eq.{engagement_id}", "kind": f"eq.{payment_kind}", "select": "id"})
    payment_ids = ",".join(item["id"] for item in obligations)
    ledger = await rows(request, auth, "payment_ledger", {
        "obligation_id": f"in.({payment_ids})", "status": "eq.matched",
        "select": "bank_completed_at", "order": "bank_completed_at.desc", "limit": "1"}) if payment_ids else []
    return {"engagement": engagement, "request": request_rows[0] if request_rows else None,
            "availability_slots": slots, "already_reported": bool(reports),
            "overview": overview[0] if overview else None,
            "payment_verified_at": ledger[0]["bank_completed_at"] if ledger else None}

@router.post("/api/support-tickets", status_code=201)
async def create_ticket(payload: TicketInput, request: Request, auth: Authenticated):
    engagement = await owned_engagement(payload.engagement_id, request, auth)
    if str(auth.user.id) not in (engagement["learner_id"], engagement["tutor_id"]):
        raise HTTPException(403, "Chỉ thành viên của lớp mới được gửi yêu cầu.")
    result = await post(request, auth, "support_tickets", {"engagement_id": str(payload.engagement_id),
        "opened_by": str(auth.user.id), "category": payload.category, "description": payload.description})
    return result[0]

@router.post("/api/support-tickets/{ticket_id}/evidence", status_code=201)
async def attach_evidence(ticket_id: UUID, payload: EvidenceInput, request: Request, auth: Authenticated):
    if not payload.storage_path.startswith(str(auth.user.id) + "/") or ".." in payload.storage_path:
        raise HTTPException(422, "Đường dẫn bằng chứng không hợp lệ.")
    result = await post(request, auth, "ticket_evidence", {"ticket_id": str(ticket_id),
        "uploaded_by": str(auth.user.id), "storage_path": payload.storage_path})
    return result[0]

@router.get("/api/admin/disputes")
async def list_disputes(request: Request, auth: Authenticated):
    admin_only(auth)
    return {name: await rows(request, auth, name, {"select": "*"}) for name in
            ("support_tickets", "insurance_claims", "ticket_evidence", "arbitration_decisions", "payouts")}

@router.get("/api/admin/transactions")
async def list_transactions(request: Request, auth: Authenticated):
    admin_only(auth)
    return {name: await rows(request, auth, name, {"select": "*"}) for name in
            ("payment_obligations", "payment_ledger", "deposit_refunds")}

@router.post("/api/admin/disputes/{ticket_id}/decisions", status_code=201)
async def create_decision(ticket_id: UUID, payload: DecisionInput, request: Request, auth: Authenticated):
    admin_only(auth)
    tickets = await rows(request, auth, "support_tickets", {
        "id": f"eq.{ticket_id}", "select": "id,category", "limit": "1"})
    if not tickets:
        raise HTTPException(404, "Không tìm thấy yêu cầu hỗ trợ.")
    if payload.outcome == "approve_insurance_refund" and tickets[0]["category"] != "insurance":
        raise HTTPException(422, "Quyết định bảo hiểm không khớp loại yêu cầu.")
    if payload.outcome == "approve_deposit_refund" and tickets[0]["category"] != "deposit":
        raise HTTPException(422, "Quyết định hoàn cọc không khớp loại yêu cầu.")
    return await post(request, auth, "rpc/decide_support_ticket", {"p_ticket_id": str(ticket_id),
        "p_outcome": payload.outcome, "p_reason": payload.reason})

@router.post("/api/admin/payouts", status_code=201)
async def create_payout(payload: PayoutInput, request: Request, auth: Authenticated):
    admin_only(auth)
    decisions = await rows(request, auth, "arbitration_decisions", {
        "id": f"eq.{payload.decision_id}", "select": "id,ticket_id,outcome", "limit": "1"})
    if not decisions:
        raise HTTPException(404, "Không tìm thấy quyết định.")
    decision = decisions[0]
    tickets = await rows(request, auth, "support_tickets", {
        "id": f"eq.{decision['ticket_id']}", "select": "engagement_id", "limit": "1"})
    if not tickets:
        raise HTTPException(404, "Không tìm thấy yêu cầu hỗ trợ.")
    if decision["outcome"] == "approve_insurance_refund":
        claims = await rows(request, auth, "insurance_claims", {
            "ticket_id": f"eq.{decision['ticket_id']}", "select": "calculated_refund_vnd", "limit": "1"})
        if not claims:
            raise HTTPException(422, "Chưa có hồ sơ bảo hiểm để chi hoàn.")
        kind, amount = "insurance_refund", int(claims[0]["calculated_refund_vnd"])
    elif decision["outcome"] == "approve_deposit_refund":
        refunds = await rows(request, auth, "deposit_refunds", {
            "engagement_id": f"eq.{tickets[0]['engagement_id']}",
            "status": "in.(approved,processing,completed)", "select": "id", "limit": "1"})
        if refunds:
            raise HTTPException(409, "Khoản hoàn cọc đã được xử lý theo quy trình riêng.")
        obligations = await rows(request, auth, "payment_obligations", {
            "engagement_id": f"eq.{tickets[0]['engagement_id']}", "kind": "eq.postpaid_deposit", "select": "id,amount_due_vnd"})
        ids = ",".join(item["id"] for item in obligations)
        ledger = await rows(request, auth, "payment_ledger", {"obligation_id": f"in.({ids})",
            "status": "eq.matched", "select": "amount_received_vnd"}) if ids else []
        kind, amount = "deposit_refund", min(sum(int(item["amount_received_vnd"]) for item in ledger),
                                              sum(int(item["amount_due_vnd"]) for item in obligations))
    else:
        raise HTTPException(422, "Quyết định này không cho phép chi hoàn.")
    if amount <= 0:
        raise HTTPException(422, "Số tiền chi hoàn phải lớn hơn 0.")
    result = await post(request, auth, "payouts", {"decision_id": str(payload.decision_id),
        "kind": kind, "amount_vnd": amount, "status": "approved"})
    return result[0]

@router.patch("/api/admin/payouts/{payout_id}")
async def settle_payout(payout_id: UUID, payload: SettlementInput, request: Request, auth: Authenticated):
    admin_only(auth)
    validate_proof(payload, auth)
    data = payload.model_dump(exclude_none=True, mode="json")
    if payload.status == "completed":
        data["processed_by"] = str(auth.user.id)
    result = await call(request, auth, "PATCH", "payouts", params={"id": f"eq.{payout_id}"}, json=data)
    if not result:
        raise HTTPException(404, "Không tìm thấy khoản chi.")
    return result[0]

@router.patch("/api/admin/deposit-refunds/{refund_id}")
async def settle_deposit(refund_id: UUID, payload: DepositSettlementInput, request: Request, auth: Authenticated):
    admin_only(auth)
    validate_proof(payload, auth)
    data = payload.model_dump(exclude_none=True, mode="json")
    if payload.status == "completed":
        data["processed_by"] = str(auth.user.id)
    result = await call(request, auth, "PATCH", "deposit_refunds", params={"id": f"eq.{refund_id}"}, json=data)
    if not result:
        raise HTTPException(404, "Không tìm thấy khoản hoàn cọc.")
    return result[0]
