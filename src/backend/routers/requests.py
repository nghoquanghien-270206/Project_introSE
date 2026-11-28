import json
from typing import Annotated
from uuid import UUID
from fastapi import APIRouter, HTTPException, Query, Request, Response
from dependencies.auth import Authenticated
from schemas.requests import (
    ClassApplicationCreate,
    ClassApplicationResponse,
    ClassApplicationUpdateStatus,
    CloseRequest,
    Grade,
    Mode,
    OwnedRequest,
    TuitionRequestCreate,
    TuitionRequestResponse,
)
from services.tuition import PUBLIC_COLUMNS, provider, request_record

router = APIRouter(tags=["Tuition Requests"])


def require_mode(context, mode):
    if context.user.active_role != mode or (
        mode == "tutor" and not context.user.is_tutor
    ):
        raise HTTPException(403, f"Eligible {mode} mode required.")


async def rows(request, path, *, token=None, params=None):
    data, _ = await provider(
        request.app.state.supabase, "GET", path, token=token, params=params
    )
    if not isinstance(data, list):
        raise HTTPException(503, "Invalid data service response.")
    return data


async def owned(request, context, request_id):
    result = await rows(
        request,
        "/rest/v1/tuition_requests",
        token=context.access_token,
        params={
            "id": f"eq.{request_id}",
            "user_id": f"eq.{context.user.id}",
            "select": PUBLIC_COLUMNS + ",publication_key,closure_reason,closed_at",
        },
    )
    if not result:
        raise HTTPException(404, "Owned tuition request not found.")
    return result[0]


async def owned_detail(request, context, row):
    private = await rows(
        request,
        "/rest/v1/tuition_request_private_details",
        token=context.access_token,
        params={"request_id": f'eq.{row["id"]}', "select": "full_address"},
    )
    return OwnedRequest.model_validate(
        {
            **request_record(row),
            "full_address": private[0]["full_address"] if private else "",
        }
    )


@router.post("/api/tuition-requests", response_model=OwnedRequest)
async def create_request(
    payload: TuitionRequestCreate,
    context: Authenticated,
    request: Request,
    response: Response,
):
    require_mode(context, "learner")
    response.headers["Cache-Control"] = "private, no-store"
    details = payload.model_dump(
        mode="json", exclude={"publication_key", "slots", "full_address"}
    )
    # Stable caller key makes unknown-result retries return the recorded request.
    key, _ = await provider(
        request.app.state.supabase,
        "POST",
        "/rest/v1/rpc/publish_tuition_request",
        token=context.access_token,
        json={
            "p_key": str(payload.publication_key),
            "p_details": details,
            "p_slots": [s.model_dump() for s in payload.slots],
            "p_private_address": payload.full_address,
        },
    )
    try:
        request_id = UUID(str(key))
    except ValueError as error:
        raise HTTPException(
            503, "Publication result unknown. Look up publication key before retrying."
        ) from error
    return await owned_detail(
        request, context, await owned(request, context, request_id)
    )


@router.get("/api/my/tuition-requests", response_model=list[OwnedRequest])
async def my_requests(
    context: Authenticated,
    request: Request,
    response: Response,
    publication_key: UUID | None = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    require_mode(context, "learner")
    response.headers["Cache-Control"] = "private, no-store"
    params = {
        "user_id": f"eq.{context.user.id}",
        "select": PUBLIC_COLUMNS + ",publication_key,closure_reason,closed_at",
        "order": "created_at.desc,id.asc",
        "limit": str(limit),
        "offset": str(offset),
    }
    if publication_key:
        params["publication_key"] = f"eq.{publication_key}"
    result = await rows(
        request, "/rest/v1/tuition_requests", token=context.access_token, params=params
    )
    if not result:
        return []
    private = await rows(
        request,
        "/rest/v1/tuition_request_private_details",
        token=context.access_token,
        params={
            "request_id": "in.(" + ",".join(str(UUID(r["id"])) for r in result) + ")",
            "select": "request_id,full_address",
        },
    )
    addresses = {p["request_id"]: p["full_address"] for p in private}
    return [
        OwnedRequest.model_validate(
            {**request_record(r), "full_address": addresses.get(r["id"], "")}
        )
        for r in result
    ]


@router.get("/api/my/tuition-requests/{request_id}", response_model=OwnedRequest)
async def my_request(
    request_id: UUID, context: Authenticated, request: Request, response: Response
):
    require_mode(context, "learner")
    response.headers["Cache-Control"] = "private, no-store"
    return await owned_detail(
        request, context, await owned(request, context, request_id)
    )


@router.get("/api/tuition-requests", response_model=list[TuitionRequestResponse])
async def board(
    request: Request,
    response: Response,
    subject: str | None = None,
    grade: Grade | None = None,
    learning_mode: Mode | None = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    response.headers["Cache-Control"] = "public, max-age=60"
    params = {
        "select": PUBLIC_COLUMNS,
        "status": "in.(available,in_trial)",
        "needs_spec_review": "eq.false",
        "order": "created_at.desc,id.asc",
        "limit": str(limit),
        "offset": str(offset),
    }
    for key, value in [
        ("grade", grade),
        ("learning_mode", learning_mode),
    ]:
        if value:
            params[key] = f"eq.{value}"
    if subject and subject.strip():
        value = json.dumps(subject.strip(), ensure_ascii=False)
        params["or"] = f"(subject.eq.{value},additional_subjects.cs.{{{value}}})"
    return [
        request_record(r)
        for r in await rows(request, "/rest/v1/tuition_requests", params=params)
    ]


@router.get("/api/tuition-requests/{request_id}", response_model=TuitionRequestResponse)
async def public_detail(request_id: UUID, request: Request, response: Response):
    response.headers["Cache-Control"] = "public, max-age=60"
    result = await rows(
        request,
        "/rest/v1/tuition_requests",
        params={
            "id": f"eq.{request_id}",
            "select": PUBLIC_COLUMNS,
            "status": "in.(available,in_trial)",
            "needs_spec_review": "eq.false",
        },
    )
    if not result:
        raise HTTPException(404, "Public tuition request not found.")
    return request_record(result[0])


@router.post("/api/tuition-requests/{request_id}/close", response_model=OwnedRequest)
async def close(
    request_id: UUID,
    payload: CloseRequest,
    context: Authenticated,
    request: Request,
    response: Response,
):
    require_mode(context, "learner")
    response.headers["Cache-Control"] = "private, no-store"
    await owned(request, context, request_id)
    await provider(
        request.app.state.supabase,
        "POST",
        "/rest/v1/rpc/close_tuition_request",
        token=context.access_token,
        json={"p_request": str(request_id), "p_reason": payload.reason},
    )
    return await owned_detail(
        request, context, await owned(request, context, request_id)
    )


@router.post(
    "/api/tuition-requests/{request_id}/apply",
    response_model=ClassApplicationResponse,
    status_code=201,
)
async def apply(
    request_id: UUID,
    payload: ClassApplicationCreate,
    context: Authenticated,
    request: Request,
    response: Response,
):
    require_mode(context, "tutor")
    response.headers["Cache-Control"] = "private, no-store"
    # Do not insert lifecycle columns; X1 grants only business payload columns.
    result, _ = await provider(
        request.app.state.supabase,
        "POST",
        "/rest/v1/class_applications",
        token=context.access_token,
        headers={"Prefer": "return=representation"},
        json={
            **payload.model_dump(mode="json"),
            "request_id": str(request_id),
            "tutor_id": str(context.user.id),
        },
    )
    if not isinstance(result, list) or len(result) != 1:
        raise HTTPException(
            503, "Application result unknown. Check My Applications before retrying."
        )
    return result[0]


@router.get(
    "/api/tuition-requests/{request_id}/applications",
    response_model=list[ClassApplicationResponse],
)
async def queue(
    request_id: UUID,
    context: Authenticated,
    request: Request,
    response: Response,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    require_mode(context, "learner")
    response.headers["Cache-Control"] = "private, no-store"
    await owned(request, context, request_id)
    result = await rows(
        request,
        "/rest/v1/class_applications",
        token=context.access_token,
        params={
            "request_id": f"eq.{request_id}",
            "order": "applied_at.asc,id.asc",
            "limit": str(limit),
            "offset": str(offset),
        },
    )
    names = (
        await rows(
            request,
            "/rest/v1/public_tutor_identities",
            params={
                "select": "id,display_name",
                "id": "in.(" + ",".join(str(UUID(r["tutor_id"])) for r in result) + ")",
            },
        )
        if result
        else []
    )
    names = {n["id"]: n["display_name"] for n in names}
    profiles = (
        await rows(
            request,
            "/rest/v1/public_tutors",
            params={
                "select": "account_id,profile_id,avatar_url,approved_academic_details,hourly_rate_vnd",
                "account_id": "in.("
                + ",".join(str(UUID(r["tutor_id"])) for r in result)
                + ")",
            },
        )
        if result
        else []
    )
    profiles = {p["account_id"]: p for p in profiles}
    return [
        {
            **r,
            "tutor_name": names.get(r["tutor_id"]),
            "tutor_avatar_url": profiles.get(r["tutor_id"], {}).get("avatar_url"),
            "tutor_profile_id": profiles.get(r["tutor_id"], {}).get("profile_id"),
            "tutor_qualification": profiles.get(r["tutor_id"], {}).get(
                "approved_academic_details"
            ),
            "tutor_hourly_rate": profiles.get(r["tutor_id"], {}).get("hourly_rate_vnd"),
        }
        for r in result
    ]


@router.get("/api/my/applications", response_model=list[ClassApplicationResponse])
async def my_applications(
    context: Authenticated,
    request: Request,
    response: Response,
    request_id: UUID | None = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    require_mode(context, "tutor")
    response.headers["Cache-Control"] = "private, no-store"
    result = await rows(
        request,
        "/rest/v1/class_applications",
        token=context.access_token,
        params={
            "tutor_id": f"eq.{context.user.id}",
            "select": "*,tuition_requests(title,subject,grade)",
            **({"request_id": f"eq.{request_id}"} if request_id else {}),
            "order": "applied_at.desc,id.asc",
            "limit": str(limit),
            "offset": str(offset),
        },
    )
    return [{**row,
             "request_title": (row.get("tuition_requests") or {}).get("title"),
             "request_subject": (row.get("tuition_requests") or {}).get("subject"),
             "request_grade": (row.get("tuition_requests") or {}).get("grade")}
            for row in result]


@router.patch(
    "/api/class-applications/{application_id}/status",
    response_model=ClassApplicationResponse,
)
async def change_status(
    application_id: UUID,
    payload: ClassApplicationUpdateStatus,
    context: Authenticated,
    request: Request,
    response: Response,
):
    require_mode(context, "learner" if payload.status == "selected" else "tutor")
    response.headers["Cache-Control"] = "private, no-store"
    operation = (
        "select_tuition_candidate"
        if payload.status == "selected"
        else "withdraw_tuition_application"
    )
    await provider(
        request.app.state.supabase,
        "POST",
        "/rest/v1/rpc/" + operation,
        token=context.access_token,
        json={"p_application": str(application_id)},
    )
    result = await rows(
        request,
        "/rest/v1/class_applications",
        token=context.access_token,
        params={"id": f"eq.{application_id}"},
    )
    if not result:
        raise HTTPException(404, "Application unavailable.")
    return result[0]


@router.get(
    "/api/my/applications/{application_id}/request",
    response_model=TuitionRequestResponse,
)
async def application_request(
    application_id: UUID, context: Authenticated, request: Request, response: Response
):
    require_mode(context, "tutor")
    response.headers["Cache-Control"] = "private, no-store"
    applications = await rows(
        request,
        "/rest/v1/class_applications",
        token=context.access_token,
        params={"id": f"eq.{application_id}", "tutor_id": f"eq.{context.user.id}"},
    )
    if not applications:
        raise HTTPException(404, "Application unavailable.")
    result = await rows(
        request,
        "/rest/v1/tuition_requests",
        token=context.access_token,
        params={"id": f'eq.{applications[0]["request_id"]}', "select": PUBLIC_COLUMNS},
    )
    if not result:
        raise HTTPException(404, "Request unavailable.")
    return request_record(result[0])
