from decimal import Decimal, ROUND_HALF_UP
import httpx
from fastapi import HTTPException


async def provider(client, method, path, *, token=None, **kwargs):
    headers = dict(kwargs.pop("headers", {}))
    if token:
        headers["Authorization"] = f"Bearer {token}"
    try:
        res = await client.request(method, path, headers=headers, **kwargs)
        if not res.is_success:
            error_body = (
                res.json()
                if res.headers.get("content-type", "").startswith("application/json")
                else None
            )
            code = error_body.get("code") if isinstance(error_body, dict) else None
            if res.status_code == 401:
                raise HTTPException(401, "Sign in with a verified account.")
            if res.status_code == 403 or code == "42501":
                raise HTTPException(403, "Operation not permitted.")
            if code == "23505":
                raise HTTPException(409, "Record already exists.")
            if code in ("P0001", "23503", "23514"):
                raise HTTPException(
                    409,
                    "Record changed or operation no longer eligible. Refresh before retrying.",
                )
            if res.status_code in (400, 422):
                raise HTTPException(422, "Invalid request data.")
            raise HTTPException(
                503,
                "Data service unavailable. A write may have completed; check its recorded result before retrying.",
            )
        return (res.json() if res.content else None), res.headers
    except (httpx.RequestError, ValueError, TypeError) as error:
        raise HTTPException(
            503,
            "Data service unavailable. A write may have completed; check its recorded result before retrying.",
        ) from error


def request_record(row):
    slots = row.get("availability_slots") or []
    if row["price_unit"] == "session":
        units = Decimal(row["sessions_per_week"])
    elif row["schedule_type"] == "flexible":
        units = Decimal(row["sessions_per_week"] * row["session_minutes"]) / 60
    else:

        def minutes(t):
            h, m = map(int, t[:5].split(":"))
            return h * 60 + m

        units = sum(
            (
                Decimal(minutes(s["end_time"]) - minutes(s["start_time"])) / 60
                for s in slots
            ),
            Decimal(0),
        )
    return {
        **row,
        "slots": slots,
        "monthly_estimate": (Decimal(str(row["budget"])) * units * 4).quantize(
            Decimal(".01"), rounding=ROUND_HALF_UP
        ),
    }


PUBLIC_COLUMNS = "id,title,subject,additional_subjects,grade,budget,price_unit,learning_mode,public_street,district,public_area,student_information,tutor_requirements,student_notes,schedule_type,sessions_per_week,session_minutes,status,availability_slots(id,request_id,day_of_week,start_time,end_time)"
