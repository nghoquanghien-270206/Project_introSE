"""Verified Tutor Payout Bank Account Lifecycle Routes (FR-003 / FR-018)."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Request

from dependencies.auth import VerifiedTutorProfileAccount
from schemas.insurance import PayoutAccountUpsertRequest
from services.supabase_client import user_rest_get, user_rpc

router = APIRouter(prefix="/api/tutors/me/payout-accounts", tags=["Tutor Payout Accounts"])

PAYOUT_ACCOUNT_SELECT = (
    "id,bank_code,bank_name,account_number_last4,account_holder_name,"
    "verification_status,rejection_reason,reviewed_at,is_active,created_at,updated_at"
)


@router.get("")
async def get_my_active_payout_account(
    context: VerifiedTutorProfileAccount,
    request: Request,
) -> dict[str, Any]:
    rows = await user_rest_get(
        request,
        context.access_token,
        "tutor_payout_accounts",
        {
            "account_id": f"eq.{context.user.id}",
            "is_active": "eq.true",
            "select": PAYOUT_ACCOUNT_SELECT,
            "order": "updated_at.desc",
            "limit": "1",
        },
    )
    return {"active_account": rows[0] if rows else None}


@router.post("")
async def upsert_my_payout_account(
    payload: PayoutAccountUpsertRequest,
    context: VerifiedTutorProfileAccount,
    request: Request,
) -> dict[str, Any]:
    active = await user_rpc(
        request,
        context.access_token,
        "upsert_tutor_payout_account",
        {
            "p_bank_code": payload.bank_code,
            "p_bank_name": payload.bank_name,
            "p_account_number": payload.account_number,
            "p_account_holder_name": payload.account_holder_name,
        },
    )
    return {"active_account": active}


@router.delete("/{payout_account_id}")
async def deactivate_my_payout_account(
    payout_account_id: UUID,
    context: VerifiedTutorProfileAccount,
    request: Request,
) -> dict[str, Any]:
    return await user_rpc(
        request,
        context.access_token,
        "deactivate_tutor_payout_account",
        {"p_payout_account_id": str(payout_account_id)},
    )
