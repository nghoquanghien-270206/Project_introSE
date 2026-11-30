from uuid import UUID

import httpx
from fastapi import APIRouter, Query, Request, Response

from dependencies.auth import Authenticated
from schemas.classes import (
    ApplyClassPayload,
    ClassApplicationSummary,
    ClassViewerState,
    PublicClassDetail,
    PublicClassListResponse,
)
from schemas.tuition_common import GradeLevel, PriceUnit, ScheduleType
from services.classes import (
    apply_to_class,
    get_class_viewer_state,
    get_open_class_detail,
    list_open_classes,
)

router = APIRouter(prefix="/api/classes", tags=["Public Classes & Applications"])


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "private, no-store"


@router.get("", response_model=PublicClassListResponse)
async def list_classes(
    request: Request,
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
    client: httpx.AsyncClient = request.app.state.supabase
    return await list_open_classes(
        client,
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
) -> PublicClassDetail:
    client: httpx.AsyncClient = request.app.state.supabase
    return await get_open_class_detail(client, request_id)


@router.get("/{request_id}/viewer-state", response_model=ClassViewerState)
async def viewer_state(
    request_id: UUID,
    request: Request,
    response: Response,
    auth: Authenticated,
) -> ClassViewerState:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await get_class_viewer_state(client, auth, request_id)


@router.post("/{request_id}/apply", response_model=ClassApplicationSummary, status_code=201)
async def apply_class(
    request_id: UUID,
    payload: ApplyClassPayload,
    request: Request,
    response: Response,
    auth: Authenticated,
) -> ClassApplicationSummary:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await apply_to_class(client, auth, request_id, payload)
