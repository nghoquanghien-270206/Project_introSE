from uuid import UUID

import httpx
from fastapi import APIRouter, Request, Response

from dependencies.auth import Authenticated
from routers.payments import reconcile_transfer_event
from schemas.applications import TutorApplicationListResponse, WithdrawApplicationResponse
from services.applications import list_my_applications, withdraw_my_application
from services.deadline_sweep import sweep_overdue_opening_windows

router = APIRouter(prefix="/api/applications", tags=["Tutor Applications"])


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "private, no-store"


@router.get("/mine", response_model=TutorApplicationListResponse)
async def list_tutor_applications(
    request: Request,
    response: Response,
    auth: Authenticated,
) -> TutorApplicationListResponse:
    _no_store(response)
    await sweep_overdue_opening_windows(
        request,
        tutor_id=auth.user.id,
        reconcile_callback=reconcile_transfer_event,
    )
    client: httpx.AsyncClient = request.app.state.supabase
    items = await list_my_applications(client, auth)
    return TutorApplicationListResponse(items=items)


@router.delete("/{application_id}", response_model=WithdrawApplicationResponse)
async def withdraw_tutor_application(
    application_id: UUID,
    request: Request,
    response: Response,
    auth: Authenticated,
) -> WithdrawApplicationResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await withdraw_my_application(client, auth, application_id)
