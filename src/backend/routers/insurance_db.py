"""User-JWT PostgREST adapter; provider errors are logged, never shown to users."""
import logging
import httpx
from fastapi import HTTPException, Request
from dependencies.auth import AuthContext, unauthorized

logger = logging.getLogger(__name__)

async def call(request: Request, auth: AuthContext, method: str, path: str, **kwargs):
    try:
        res = await request.app.state.supabase.request(
            method, "/rest/v1/" + path,
            headers={"Authorization": f"Bearer {auth.access_token}", "Prefer": "return=representation"},
            **kwargs,
        )
    except httpx.RequestError as error:
        logger.warning("Supabase %s failed: %s", path, error)
        raise HTTPException(503, "Dịch vụ dữ liệu tạm gián đoạn.") from error
    if res.status_code == 401:
        raise unauthorized()
    if res.status_code == 403:
        raise HTTPException(403, "Bạn không có quyền thực hiện thao tác này.")
    if res.status_code == 409:
        raise HTTPException(409, "Yêu cầu đã tồn tại hoặc dữ liệu đã thay đổi.")
    if not res.is_success:
        logger.warning("Supabase %s %s: %s %s", method, path, res.status_code, res.text)
        raise HTTPException(503 if res.status_code >= 500 else 400,
                            "Không thể xử lý dữ liệu lúc này." if res.status_code >= 500 else "Dữ liệu chưa hợp lệ.")
    return res.json()

async def rows(request: Request, auth: AuthContext, table: str, params: dict):
    result = await call(request, auth, "GET", table, params=params)
    if not isinstance(result, list):
        raise HTTPException(503, "Dữ liệu trả về không hợp lệ.")
    return result

async def post(request: Request, auth: AuthContext, path: str, data: dict):
    return await call(request, auth, "POST", path, json=data)
