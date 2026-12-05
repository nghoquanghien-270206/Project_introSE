from uuid import UUID

import httpx
from fastapi import APIRouter, HTTPException, Query, Request

from dependencies.auth import AdminAccount, Authenticated, LearnerAccount
from schemas.candidate_queue import (
    AdminTuitionQueueListResponse,
    CandidateQueueResponse,
    CandidateSelectionPayload,
    CandidateSelectionResult,
)
from schemas.tuition_common import TuitionStatus
from schemas.tuition_requests import (
    CloseRequestPayload,
    CreateTuitionRequestPayload,
    OwnedTuitionRequest,
    OwnedTuitionRequestListResponse,
)
from services.candidate_queue import (
    get_request_candidate_queue,
    list_admin_tuition_requests,
    select_candidate_for_request,
)
from services.tuition_requests import (
    close_owned_request,
    find_request_by_publication_key,
    list_owned_requests,
    publish_tuition_request,
)
from services.tuition_validation import TuitionValidationError

router = APIRouter(prefix="/api/requests", tags=["Tuition Requests"])


@router.post("", response_model=OwnedTuitionRequest, status_code=201)
async def create_tuition_request(
    payload: CreateTuitionRequestPayload,
    request: Request,
    auth: LearnerAccount,
) -> OwnedTuitionRequest:
    client: httpx.AsyncClient = request.app.state.supabase
    try:
        return await publish_tuition_request(client, auth, payload)
    except TuitionValidationError as error:
        raise HTTPException(422, str(error)) from error


@router.get("/mine", response_model=OwnedTuitionRequestListResponse)
async def list_my_tuition_requests(
    request: Request,
    auth: LearnerAccount,
    status: TuitionStatus | None = Query(default=None),
) -> OwnedTuitionRequestListResponse:
    client: httpx.AsyncClient = request.app.state.supabase
    items = await list_owned_requests(client, auth, status_filter=status)
    return OwnedTuitionRequestListResponse(items=items)


@router.get("/by-publication/{publication_key}", response_model=OwnedTuitionRequest)
async def reconcile_request_by_publication(
    publication_key: UUID,
    request: Request,
    auth: LearnerAccount,
) -> OwnedTuitionRequest:
    client: httpx.AsyncClient = request.app.state.supabase
    return await find_request_by_publication_key(client, auth, publication_key)


@router.patch("/{request_id}/close", response_model=OwnedTuitionRequest)
async def close_tuition_request(
    request_id: UUID,
    payload: CloseRequestPayload,
    request: Request,
    auth: LearnerAccount,
) -> OwnedTuitionRequest:
    client: httpx.AsyncClient = request.app.state.supabase
    return await close_owned_request(client, auth, request_id, payload.closure_reason)


@router.get("/admin/queue", response_model=AdminTuitionQueueListResponse)
async def list_admin_candidate_queue(
    request: Request,
    auth: AdminAccount,
    status: TuitionStatus | None = Query(default=None),
) -> AdminTuitionQueueListResponse:
    client: httpx.AsyncClient = request.app.state.supabase
    items = await list_admin_tuition_requests(client, auth, status_filter=status)
    return AdminTuitionQueueListResponse(items=items)


@router.get("/{request_id}/applications", response_model=CandidateQueueResponse)
async def list_request_applications(
    request_id: UUID,
    request: Request,
    auth: Authenticated,
) -> CandidateQueueResponse:
    client: httpx.AsyncClient = request.app.state.supabase
    return await get_request_candidate_queue(client, auth, request_id)


@router.post("/{request_id}/select", response_model=CandidateSelectionResult)
async def select_tuition_candidate_route(
    request_id: UUID,
    payload: CandidateSelectionPayload,
    request: Request,
    auth: AdminAccount,
) -> CandidateSelectionResult:
    client: httpx.AsyncClient = request.app.state.supabase
    return await select_candidate_for_request(
        client,
        auth,
        request_id,
        payload.application_id,
        http_request=request,
    )
