import logging
import os
from uuid import UUID

import httpx
from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, Request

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
from services.class_match_notifications import notify_matching_tutors, notify_preferred_tutor
from services.deadline_sweep import sweep_expired_direct_bookings
from services.notifications import enqueue_notification, is_background_sweep_disabled
from services.privileged_supabase import privileged_client
from services.supabase_client import user_rest_get
from services.tuition_requests import (
    close_owned_request,
    find_request_by_publication_key,
    list_owned_requests,
    publish_tuition_request,
)
from services.tuition_validation import TuitionValidationError

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/requests", tags=["Tuition Requests"])


async def _dispatch_class_match_alerts(request: Request, tuition_snapshot: dict) -> None:
    if tuition_snapshot.get("preferred_tutor_profile_id") or tuition_snapshot.get("is_direct_booking"):
        try:
            await notify_preferred_tutor(
                request,
                tuition_snapshot,
                template_key="direct_booking_invite",
            )
        except Exception:  # noqa: BLE001 - notification failure never invalidates a published class
            logger.exception(
                "Direct-booking tutor invitation failed for tuition request %s",
                tuition_snapshot.get("id"),
            )
        return
    try:
        await notify_matching_tutors(request, tuition_snapshot)
    except Exception:  # noqa: BLE001 - notification failure never invalidates a published class
        logger.exception("Class-match alert failed for tuition request %s", tuition_snapshot.get("id"))


@router.post("", response_model=OwnedTuitionRequest, status_code=201)
async def create_tuition_request(
    payload: CreateTuitionRequestPayload,
    request: Request,
    background_tasks: BackgroundTasks,
    auth: LearnerAccount,
) -> OwnedTuitionRequest:
    client: httpx.AsyncClient = request.app.state.supabase
    try:
        created = await publish_tuition_request(client, auth, payload)
        background_tasks.add_task(_dispatch_class_match_alerts, request, created.model_dump(mode="json"))
        return created
    except TuitionValidationError as error:
        raise HTTPException(422, str(error)) from error


@router.get("/mine", response_model=OwnedTuitionRequestListResponse)
async def list_my_tuition_requests(
    request: Request,
    auth: LearnerAccount,
    status: TuitionStatus | None = Query(default=None),
) -> OwnedTuitionRequestListResponse:
    await sweep_expired_direct_bookings(request)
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
    pending_tutor_ids: list[str] = []
    if os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip():
        try:
            async with privileged_client(request) as priv:
                app_res = await priv.get(
                    "/rest/v1/class_applications",
                    params={"request_id": f"eq.{request_id}", "status": "eq.pending", "select": "tutor_id"},
                )
                if app_res.is_success and isinstance(app_res.json(), list):
                    pending_tutor_ids = list(
                        dict.fromkeys(str(row["tutor_id"]) for row in app_res.json() if row.get("tutor_id"))
                    )
        except Exception:  # noqa: BLE001 - best-effort pending applicant lookup
            pending_tutor_ids = []

    closed = await close_owned_request(client, auth, request_id, payload.closure_reason)
    deliver_now_serverless = is_background_sweep_disabled()
    for tutor_id in pending_tutor_ids:
        try:
            await enqueue_notification(
                request,
                source_event_type="tuition_request_closed_tutor",
                source_event_id=str(request_id),
                recipient_id=tutor_id,
                recipient_email="",
                template_key="tuition_request_closed_tutor",
                deliver_now=deliver_now_serverless,
            )
        except Exception:  # noqa: BLE001 - notification failure cannot undo request closure
            logger.exception("Request-closed notification failed for %s / %s", request_id, tutor_id)
    return closed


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
    result = await select_candidate_for_request(
        client,
        auth,
        request_id,
        payload.application_id,
    )
    try:
        applications = await user_rest_get(
            request,
            auth.access_token,
            "class_applications",
            {"id": f"eq.{payload.application_id}", "select": "tutor_id", "limit": "1"},
        )
        if applications and applications[0].get("tutor_id"):
            tutor_id = applications[0]["tutor_id"]
            await enqueue_notification(
                request,
                source_event_type="candidate_selected",
                source_event_id=str(payload.application_id),
                recipient_id=tutor_id,
                recipient_email="",
                template_key="candidate_selected",
                deliver_now=is_background_sweep_disabled(),
            )
    except Exception:  # noqa: BLE001 - notification failure cannot undo candidate selection
        logger.exception("Candidate selected notification failed for %s", payload.application_id)
    return result
