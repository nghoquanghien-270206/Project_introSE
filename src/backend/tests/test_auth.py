import sys
import unittest
from pathlib import Path
from uuid import UUID

import httpx

# Ensure backend root is on sys.path regardless of execution working directory
BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from main import app, parse_allowed_origins


ACCOUNT_ID = UUID("11111111-1234-4123-8123-111111111111")


class CurrentAccountTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.confirmed = True
        self.profile_patch_error = None
        self.rows = [{
            "id": str(ACCOUNT_ID), "display_name": "Learner", "contact_phone": "",
            "avatar_url": "", "is_parent": True, "is_tutor": False,
            "is_admin": False, "active_role": "learner",
        }]
        self.provider = httpx.AsyncClient(
            base_url="https://supabase.example.test",
            transport=httpx.MockTransport(self.supabase),
        )
        app.state.supabase = self.provider
        self.local = httpx.AsyncClient(
            base_url="http://fastapi.test", transport=httpx.ASGITransport(app=app),
        )
        self.addAsyncCleanup(self.local.aclose)
        self.addAsyncCleanup(self.provider.aclose)

    def supabase(self, request):
        if request.headers.get("Authorization") != "Bearer verified":
            return httpx.Response(401)
        if request.url.path == "/auth/v1/user":
            return httpx.Response(200, json={
                "id": str(ACCOUNT_ID), "email": "learner@example.test",
                "email_confirmed_at": "2026-11-16T10:00:00Z" if self.confirmed else None,
            })
        self.assertEqual(request.url.path, "/rest/v1/profiles")
        self.assertEqual(request.url.params["id"], f"eq.{ACCOUNT_ID}")
        if request.method == "PATCH":
            if self.profile_patch_error is not None:
                return self.profile_patch_error
            import json
            patch_data = json.loads(request.content)
            if patch_data.get("active_role") == "tutor" and not self.rows[0]["is_tutor"]:
                return httpx.Response(400, json={"message": "check constraint violation"})
            for k, v in patch_data.items():
                self.rows[0][k] = v
            return httpx.Response(200, json=self.rows)
        return httpx.Response(200, json=self.rows)

    async def read(self, token="verified"):
        return await self.local.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})

    async def test_current_profile_and_no_token_in_output(self):
        response = await self.read()
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json(), {**self.rows[0], "email": "learner@example.test"})
        self.assertEqual(response.headers["Cache-Control"], "private, no-store")

    async def test_missing_invalid_and_unconfirmed_sessions(self):
        self.assertEqual((await self.local.get("/api/auth/me")).status_code, 401)
        self.assertEqual((await self.read("expired")).status_code, 401)
        self.confirmed = False
        self.assertEqual((await self.read()).status_code, 401)

    async def test_missing_profile(self):
        self.rows = []
        self.assertEqual((await self.read()).status_code, 409)

    async def test_mismatched_provider_profile_fails_closed(self):
        self.rows[0]["id"] = "22222222-1234-4123-8123-222222222222"
        self.assertEqual((await self.read()).status_code, 503)

    async def test_update_active_role_rejected_when_not_tutor(self):
        res = await self.local.patch(
            "/api/account/role",
            headers={"Authorization": "Bearer verified"},
            json={"active_role": "tutor"},
        )
        self.assertEqual(res.status_code, 403)
        self.assertEqual(self.rows[0]["active_role"], "learner")

    async def test_update_active_role_allowed_when_tutor(self):
        self.rows[0]["is_tutor"] = True
        res = await self.local.patch(
            "/api/account/role",
            headers={"Authorization": "Bearer verified"},
            json={"active_role": "tutor"},
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["active_role"], "tutor")

    async def test_update_profile_fields(self):
        res = await self.local.patch(
            "/api/account/profile",
            headers={"Authorization": "Bearer verified"},
            json={
                "display_name": "Nguyen Van A",
                "contact_phone": "0912345678",
                "avatar_url": "https://example.com/avatar.png",
            },
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["display_name"], "Nguyen Van A")
        self.assertEqual(res.json()["contact_phone"], "0912345678")
        self.assertEqual(res.json()["avatar_url"], "https://example.com/avatar.png")

    async def test_update_profile_400_returns_safe_message_without_leaking_db_text(self):
        self.profile_patch_error = httpx.Response(
            400,
            json={
                "message": 'new row for relation "profiles" violates check constraint "profiles_contact_phone_check"'
            },
        )
        res = await self.local.patch(
            "/api/account/profile",
            headers={"Authorization": "Bearer verified"},
            json={"contact_phone": "invalid-phone"},
        )
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.json()["detail"], "Invalid profile update data.")
        self.assertNotIn("profiles_contact_phone_check", res.text)

    async def test_update_profile_rejects_unsafe_avatar_url_schemes_and_maps_401_403(self):
        for unsafe_url in ("javascript:alert(1)", "data:text/html,<svg/onload=alert(1)>", "http://evil.example.test/a.png"):
            with self.subTest(unsafe_url=unsafe_url):
                res = await self.local.patch(
                    "/api/account/profile",
                    headers={"Authorization": "Bearer verified"},
                    json={"avatar_url": unsafe_url},
                )
                self.assertEqual(res.status_code, 422)

        self.profile_patch_error = httpx.Response(403, json={"message": "RLS denied"})
        res_403 = await self.local.patch(
            "/api/account/profile",
            headers={"Authorization": "Bearer verified"},
            json={"display_name": "Blocked"},
        )
        self.assertEqual(res_403.status_code, 403)

        self.profile_patch_error = httpx.Response(401, json={"message": "JWT expired"})
        res_401 = await self.local.patch(
            "/api/account/profile",
            headers={"Authorization": "Bearer verified"},
            json={"display_name": "Expired"},
        )
        self.assertEqual(res_401.status_code, 401)

    def test_parse_allowed_origins_supports_multiple_comma_separated_origins(self):
        self.assertEqual(
            parse_allowed_origins(None),
            ["http://localhost:3000", "http://127.0.0.1:3000"],
        )
        self.assertEqual(
            parse_allowed_origins("   "),
            ["http://localhost:3000", "http://127.0.0.1:3000"],
        )
        self.assertEqual(
            parse_allowed_origins(
                "http://localhost:3000/, https://staging.tutorbridge.app/ , http://localhost:3000 , "
            ),
            ["http://localhost:3000", "https://staging.tutorbridge.app"],
        )

    def test_parse_allowed_origins_rejects_wildcard_and_malformed_origins(self):
        invalid_values = [
            "*",
            "http://localhost:3000,*",
            "https://*.tutorbridge.app",
            "localhost:3000",
            "ftp://example.com",
            "https://staging.tutorbridge.app/path",
            "https://staging.tutorbridge.app?foo=bar",
            "https://user:pass@staging.tutorbridge.app",
        ]
        for raw in invalid_values:
            with self.subTest(raw=raw):
                with self.assertRaises(ValueError):
                    parse_allowed_origins(raw)

    async def test_cors_preflight_allows_configured_origin_and_rejects_unknown_origin(self):
        allowed = await self.local.options(
            "/api/account/profile",
            headers={
                "Origin": "http://localhost:3000",
                "Access-Control-Request-Method": "PATCH",
                "Access-Control-Request-Headers": "Authorization, Content-Type",
            },
        )
        self.assertEqual(allowed.status_code, 200)
        self.assertEqual(allowed.headers.get("access-control-allow-origin"), "http://localhost:3000")
        self.assertEqual(allowed.headers.get("access-control-allow-credentials"), "true")

        rejected = await self.local.options(
            "/api/account/profile",
            headers={
                "Origin": "https://evil.example.test",
                "Access-Control-Request-Method": "PATCH",
                "Access-Control-Request-Headers": "Authorization, Content-Type",
            },
        )
        self.assertEqual(rejected.status_code, 400)
        self.assertIsNone(rejected.headers.get("access-control-allow-origin"))


if __name__ == "__main__":
    unittest.main()
