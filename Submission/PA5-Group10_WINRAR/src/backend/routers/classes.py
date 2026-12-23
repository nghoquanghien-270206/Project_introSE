from uuid import UUID

import httpx
from fastapi import APIRouter, Query, Request

from dependencies.auth import Authenticated, OptionalAuthenticated, VerifiedTutorAccount
from schemas.classes import (
    AcceptDirectClassResponse,
    ApplyClassPayload,
    ClassApplicationSummary,
    ClassViewerState,
    DeclineDirectClassPayload,
    DeclineDirectClassResponse,
    PublicClassDetail,
    PublicClassListResponse,
)
from schemas.tuition_common import GradeLevel, PriceUnit, ScheduleType
from services.classes import (
    accept_direct_class,
    apply_to_class,
    decline_direct_class,
    get_class_viewer_state,
    get_open_class_detail,
    list_open_classes,
)
from services.deadline_sweep import is_background_sweep_active, sweep_expired_direct_bookings

router = APIRouter(prefix="/api/classes", tags=["Public Classes & Applications"])


@router.get("", response_model=PublicClassListResponse)
async def list_classes(
    request: Request,
    auth: OptionalAuthenticated,
    subject: str | None = Query(default=None, max_length=100),
    grade: GradeLevel | None = Query(default=None),
    area: str | None = Query(default=None, max_length=120),
    schedule_type: ScheduleType | None = Query(default=None),
    min_budget_vnd: int | None = Query(default=None, ge=0),
    max_budget_vnd: int | None = Query(default=None, ge=1),
    price_unit: PriceUnit | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
) -> PublicClassListResponse:
    if not is_background_sweep_active(request):
        await sweep_expired_direct_bookings(request)
    client: httpx.AsyncClient = request.app.state.supabase
    return await list_open_classes(
        client,
        auth=auth,
        subject=subject,
        grade=grade,
        area=area,
        schedule_type=schedule_type,
        min_budget_vnd=min_budget_vnd,
        max_budget_vnd=max_budget_vnd,
        price_unit=price_unit,
        page=page,
        page_size=page_size,
    )


@router.get("/{request_id}", response_model=PublicClassDetail)
async def get_class_detail(
    request_id: UUID,
    request: Request,
    auth: OptionalAuthenticated,
) -> PublicClassDetail:
    if not is_background_sweep_active(request):
        await sweep_expired_direct_bookings(request)
    client: httpx.AsyncClient = request.app.state.supabase
    return await get_open_class_detail(client, request_id, auth=auth)


@router.get("/{request_id}/viewer-state", response_model=ClassViewerState)
async def viewer_state(
    request_id: UUID,
    request: Request,
    auth: Authenticated,
) -> ClassViewerState:
    if not is_background_sweep_active(request):
        await sweep_expired_direct_bookings(request)
    client: httpx.AsyncClient = request.app.state.supabase
    return await get_class_viewer_state(client, auth, request_id)


@router.post("/{request_id}/apply", response_model=ClassApplicationSummary, status_code=201)
async def apply_class(
    request_id: UUID,
    payload: ApplyClassPayload,
    request: Request,
    auth: VerifiedTutorAccount,
) -> ClassApplicationSummary:
    client: httpx.AsyncClient = request.app.state.supabase
    return await apply_to_class(client, auth, request_id, payload)


@router.post("/{request_id}/direct-accept", response_model=AcceptDirectClassResponse)
async def accept_direct_class_route(
    request_id: UUID,
    request: Request,
    auth: VerifiedTutorAccount,
) -> AcceptDirectClassResponse:
    client: httpx.AsyncClient = request.app.state.supabase
    return await accept_direct_class(request, client, auth, request_id)


@router.post("/{request_id}/direct-decline", response_model=DeclineDirectClassResponse)
async def decline_direct_class_route(
    request_id: UUID,
    payload: DeclineDirectClassPayload,
    request: Request,
    auth: VerifiedTutorAccount,
) -> DeclineDirectClassResponse:
    client: httpx.AsyncClient = request.app.state.supabase
    return await decline_direct_class(request, client, auth, request_id, payload.reason)
