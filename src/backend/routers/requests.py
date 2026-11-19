from decimal import Decimal
from typing import Annotated
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status

from dependencies.auth import Authenticated, CurrentAccount
from schemas.requests import (
    AvailabilitySlotResponse,
    ClassApplicationCreate,
    ClassApplicationResponse,
    ClassApplicationUpdateStatus,
    TuitionRequestCreate,
    TuitionRequestResponse,
)

router = APIRouter(tags=["Tuition Requests"])


@router.post(
    "/api/tuition-requests",
    response_model=TuitionRequestResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_tuition_request(
    payload: TuitionRequestCreate,
    context: Authenticated,
    request: Request,
    response: Response,
) -> TuitionRequestResponse:
    response.headers["Cache-Control"] = "private, no-store"

    if context.user.active_role != "learner":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tuition requests can only be created in learner mode.",
        )

    client: httpx.AsyncClient = request.app.state.supabase
    headers = {
        "Authorization": f"Bearer {context.access_token}",
        "Prefer": "return=representation",
    }

    req_data = {
        "user_id": str(context.user.id),
        "title": payload.title,
        "subject": payload.subject,
        "grade": payload.grade,
        "budget": float(payload.budget),
        "learning_mode": payload.learning_mode,
        "location": payload.location,
        "sessions_per_week": payload.sessions_per_week,
        "student_notes": payload.student_notes,
        "status": "available",
    }

    try:
        req_res = await client.post("/rest/v1/tuition_requests", headers=headers, json=req_data)
        if req_res.status_code == 401:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in with a verified account.")
        if req_res.status_code == 403:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Tuition requests can only be created in learner mode.")
        if not req_res.is_success:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The tuition request service is temporarily unavailable.")

        created_rows = req_res.json()
        if not created_rows or not isinstance(created_rows, list):
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Failed to persist tuition request.")

        created_req = created_rows[0]
        request_id = created_req["id"]

        # Insert availability slots associated with the created request
        slots_payload = [
            {
                "request_id": request_id,
                "day_of_week": slot.day_of_week,
                "shift": slot.shift,
                "start_time": slot.start_time,
                "end_time": slot.end_time,
            }
            for slot in payload.slots
        ]

        slots_res = await client.post("/rest/v1/availability_slots", headers=headers, json=slots_payload)
        created_slots = slots_res.json() if slots_res.is_success and isinstance(slots_res.json(), list) else []

        return TuitionRequestResponse(
            id=UUID(created_req["id"]),
            user_id=UUID(created_req["user_id"]),
            title=created_req["title"],
            subject=created_req["subject"],
            grade=created_req["grade"],
            budget=Decimal(str(created_req["budget"])),
            learning_mode=created_req.get("learning_mode", "in_person"),
            location=created_req.get("location", ""),
            status=created_req.get("status", "available"),
            sessions_per_week=created_req.get("sessions_per_week", 2),
            student_notes=created_req.get("student_notes", ""),
            created_at=created_req.get("created_at"),
            updated_at=created_req.get("updated_at"),
            slots=[
                AvailabilitySlotResponse(
                    id=UUID(s["id"]),
                    request_id=UUID(s["request_id"]) if s.get("request_id") else None,
                    day_of_week=s["day_of_week"],
                    shift=s["shift"],
                    start_time=s["start_time"],
                    end_time=s["end_time"],
                    created_at=s.get("created_at"),
                )
                for s in created_slots
            ],
            application_count=0,
        )

    except httpx.RequestError as error:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The tuition request service is temporarily unavailable.") from error


@router.get("/api/tuition-requests", response_model=list[TuitionRequestResponse])
async def list_tuition_requests(
    request: Request,
    response: Response,
    status_filter: Annotated[str | None, Query(alias="status")] = "available",
    subject: Annotated[str | None, Query()] = None,
    grade: Annotated[str | None, Query()] = None,
    learning_mode: Annotated[str | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[TuitionRequestResponse]:
    response.headers["Cache-Control"] = "public, max-age=60"
    client: httpx.AsyncClient = request.app.state.supabase

    params: dict[str, str] = {
        "select": "*,availability_slots(*)",
        "limit": str(limit),
        "offset": str(offset),
        "order": "created_at.desc",
    }
    if status_filter:
        params["status"] = f"eq.{status_filter}"
    if subject:
        params["subject"] = f"ilike.%{subject}%"
    if grade:
        params["grade"] = f"eq.{grade}"
    if learning_mode:
        params["learning_mode"] = f"eq.{learning_mode}"

    try:
        res = await client.get("/rest/v1/tuition_requests", params=params)
        if not res.is_success:
            return []
        rows = res.json()
        if not isinstance(rows, list):
            return []

        results = []
        for r in rows:
            raw_slots = r.get("availability_slots") or []
            slots = [
                AvailabilitySlotResponse(
                    id=UUID(s["id"]),
                    request_id=UUID(s["request_id"]) if s.get("request_id") else None,
                    day_of_week=s["day_of_week"],
                    shift=s["shift"],
                    start_time=s["start_time"],
                    end_time=s["end_time"],
                    created_at=s.get("created_at"),
                )
                for s in raw_slots
            ]
            results.append(
                TuitionRequestResponse(
                    id=UUID(r["id"]),
                    user_id=UUID(r["user_id"]),
                    title=r["title"],
                    subject=r["subject"],
                    grade=r["grade"],
                    budget=Decimal(str(r["budget"])),
                    learning_mode=r.get("learning_mode", "in_person"),
                    location=r.get("location", ""),
                    status=r.get("status", "available"),
                    sessions_per_week=r.get("sessions_per_week", 2),
                    student_notes=r.get("student_notes", ""),
                    created_at=r.get("created_at"),
                    updated_at=r.get("updated_at"),
                    slots=slots,
                    application_count=0,
                )
            )
        return results
    except (httpx.RequestError, ValueError):
        return []


@router.get("/api/tuition-requests/{request_id}", response_model=TuitionRequestResponse)
async def get_tuition_request(
    request_id: UUID,
    request: Request,
    response: Response,
) -> TuitionRequestResponse:
    response.headers["Cache-Control"] = "public, max-age=60"
    client: httpx.AsyncClient = request.app.state.supabase

    try:
        res = await client.get(
            "/rest/v1/tuition_requests",
            params={
                "id": f"eq.{request_id}",
                "select": "*,availability_slots(*)",
                "limit": "1",
            },
        )
        if not res.is_success:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The tuition request service is temporarily unavailable.")
        rows = res.json()
        if not rows or not isinstance(rows, list):
            raise HTTPException(status.HTTP_404_NOT_FOUND, f"Tuition request {request_id} not found.")

        r = rows[0]
        raw_slots = r.get("availability_slots") or []
        slots = [
            AvailabilitySlotResponse(
                id=UUID(s["id"]),
                request_id=UUID(s["request_id"]) if s.get("request_id") else None,
                day_of_week=s["day_of_week"],
                shift=s["shift"],
                start_time=s["start_time"],
                end_time=s["end_time"],
                created_at=s.get("created_at"),
            )
            for s in raw_slots
        ]

        return TuitionRequestResponse(
            id=UUID(r["id"]),
            user_id=UUID(r["user_id"]),
            title=r["title"],
            subject=r["subject"],
            grade=r["grade"],
            budget=Decimal(str(r["budget"])),
            learning_mode=r.get("learning_mode", "in_person"),
            location=r.get("location", ""),
            status=r.get("status", "available"),
            sessions_per_week=r.get("sessions_per_week", 2),
            student_notes=r.get("student_notes", ""),
            created_at=r.get("created_at"),
            updated_at=r.get("updated_at"),
            slots=slots,
            application_count=0,
        )
    except httpx.RequestError as error:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The tuition request service is temporarily unavailable.") from error


@router.post(
    "/api/tuition-requests/{request_id}/apply",
    response_model=ClassApplicationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def apply_for_tuition_request(
    request_id: UUID,
    payload: ClassApplicationCreate,
    context: Authenticated,
    request: Request,
    response: Response,
) -> ClassApplicationResponse:
    response.headers["Cache-Control"] = "private, no-store"

    # Strictly enforce Tutor Mode and verified tutor status
    if not context.user.is_tutor or context.user.active_role != "tutor":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Applying for classes requires an approved tutor profile in tutor mode.",
        )

    client: httpx.AsyncClient = request.app.state.supabase
    headers = {
        "Authorization": f"Bearer {context.access_token}",
        "Prefer": "return=representation",
    }

    # Strict Trial Reserve Protocol: Force status = 'pending' on insert
    app_data = {
        "request_id": str(request_id),
        "tutor_id": str(context.user.id),
        "proposed_hourly_rate": float(payload.proposed_hourly_rate) if payload.proposed_hourly_rate else None,
        "note": payload.note,
        "status": "pending",
    }

    try:
        res = await client.post("/rest/v1/class_applications", headers=headers, json=app_data)
        if res.status_code == 409 or (res.status_code == 400 and "duplicate key" in res.text):
            raise HTTPException(status.HTTP_409_CONFLICT, "You have already applied for this tuition request.")
        if res.status_code in (400, 403):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Cannot apply for this tuition request.")
        if not res.is_success:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The application service is temporarily unavailable.")

        rows = res.json()
        if not rows or not isinstance(rows, list):
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Failed to persist application.")

        row = rows[0]
        return ClassApplicationResponse(
            id=UUID(row["id"]),
            request_id=UUID(row["request_id"]),
            tutor_id=UUID(row["tutor_id"]),
            tutor_name=context.user.display_name,
            proposed_hourly_rate=Decimal(str(row["proposed_hourly_rate"])) if row.get("proposed_hourly_rate") else None,
            note=row.get("note", ""),
            status=row.get("status", "pending"),
            applied_at=row.get("applied_at"),
            updated_at=row.get("updated_at"),
        )
    except httpx.RequestError as error:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The application service is temporarily unavailable.") from error


@router.get(
    "/api/tuition-requests/{request_id}/applications",
    response_model=list[ClassApplicationResponse],
)
async def list_request_applications(
    request_id: UUID,
    context: Authenticated,
    request: Request,
    response: Response,
) -> list[ClassApplicationResponse]:
    response.headers["Cache-Control"] = "private, no-store"

    client: httpx.AsyncClient = request.app.state.supabase
    headers = {"Authorization": f"Bearer {context.access_token}"}

    try:
        res = await client.get(
            "/rest/v1/class_applications",
            headers=headers,
            params={"request_id": f"eq.{request_id}", "order": "applied_at.asc"},
        )
        if res.status_code in (401, 403):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Not authorized to view applicant queue for this class.")
        if not res.is_success:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The application service is temporarily unavailable.")

        rows = res.json()
        if not isinstance(rows, list):
            return []

        return [
            ClassApplicationResponse(
                id=UUID(r["id"]),
                request_id=UUID(r["request_id"]),
                tutor_id=UUID(r["tutor_id"]),
                tutor_name=None,
                proposed_hourly_rate=Decimal(str(r["proposed_hourly_rate"])) if r.get("proposed_hourly_rate") else None,
                note=r.get("note", ""),
                status=r.get("status", "pending"),
                applied_at=r.get("applied_at"),
                updated_at=r.get("updated_at"),
            )
            for r in rows
        ]
    except httpx.RequestError as error:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The application service is temporarily unavailable.") from error


@router.patch(
    "/api/class-applications/{application_id}/status",
    response_model=ClassApplicationResponse,
)
async def update_application_status(
    application_id: UUID,
    payload: ClassApplicationUpdateStatus,
    context: Authenticated,
    request: Request,
    response: Response,
) -> ClassApplicationResponse:
    response.headers["Cache-Control"] = "private, no-store"

    # Enforce role boundaries:
    # - Tutors can ONLY withdraw their application. Attempting self-assignment to trial or assigned is forbidden.
    if context.user.active_role == "tutor" and payload.status != "withdrawn":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tutors cannot self-assign status. Only the class owner can schedule trial or assign a tutor.",
        )

    client: httpx.AsyncClient = request.app.state.supabase
    headers = {
        "Authorization": f"Bearer {context.access_token}",
        "Prefer": "return=representation",
    }

    try:
        res = await client.patch(
            "/rest/v1/class_applications",
            headers=headers,
            params={"id": f"eq.{application_id}"},
            json={"status": payload.status},
        )
        if res.status_code in (400, 403):
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                "Unauthorized to update this application status or violates status transition rules.",
            )
        if not res.is_success:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The application service is temporarily unavailable.")

        rows = res.json()
        if not rows or not isinstance(rows, list):
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Application not found or update not permitted.")

        row = rows[0]
        return ClassApplicationResponse(
            id=UUID(row["id"]),
            request_id=UUID(row["request_id"]),
            tutor_id=UUID(row["tutor_id"]),
            tutor_name=None,
            proposed_hourly_rate=Decimal(str(row["proposed_hourly_rate"])) if row.get("proposed_hourly_rate") else None,
            note=row.get("note", ""),
            status=row.get("status"),
            applied_at=row.get("applied_at"),
            updated_at=row.get("updated_at"),
        )
    except httpx.RequestError as error:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The application service is temporarily unavailable.") from error
