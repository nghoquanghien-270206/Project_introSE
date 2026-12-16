"""Regression checks for PR69 authentication, staging secrets and sandbox images."""
import os
import unittest
from types import SimpleNamespace as NS
from unittest.mock import patch
from urllib.parse import unquote
import httpx
from fastapi import HTTPException
from dependencies.auth import AuthContext, require_verified_tutor_context
from routers.internal_jobs import verify_cron_secret
from services.payment_provider import generate_vietqr_session, verify_webhook_signature

class ReviewSecurityTest(unittest.IsolatedAsyncioTestCase):
    async def test_tutor_verification_fails_closed(self):
        ctx = AuthContext(user=NS(is_tutor=True, active_role="tutor", id="tutor"), access_token="test")
        for status, body, expected in [(403, [], 503), (500, [], 503), (200, [], 403), (200, {}, 403), (200, [None], 403), (200, [{"verification_status":"pending"}], 403), (200, None, 503), (401, [], 401), (200, [{"verification_status":"verified"}], None)]:
            with self.subTest(status=status, body=body):
                res = httpx.Response(status, json=body) if body is not None else httpx.Response(status, content=b"invalid json")
                async with httpx.AsyncClient(base_url="https://test.local", transport=httpx.MockTransport(lambda req: res)) as client:
                    req = NS(app=NS(state=NS(supabase=client)))
                    if expected:
                        with self.assertRaises(HTTPException) as caught:
                            await require_verified_tutor_context(ctx, req)
                        self.assertEqual(caught.exception.status_code, expected)
                    else:
                        self.assertIs(await require_verified_tutor_context(ctx, req), ctx)

    async def test_public_secrets(self):
        for env in ("staging", "production"):
            for secret in ("", "dev-cron-secret"):
                with self.subTest(env=env, cron=secret), patch.dict(os.environ, {"APP_ENV":env,"CRON_SECRET":secret}):
                    with self.assertRaises(HTTPException) as caught:
                        verify_cron_secret("dev-cron-secret")
                    self.assertEqual(caught.exception.status_code, 503)
            for secret in ("", "sandbox-webhook-secret"):
                with self.subTest(env=env, webhook=secret), patch.dict(os.environ, {"APP_ENV":env,"PAYMENT_PROVIDER_MODE":"sepay","PAYMENT_WEBHOOK_SECRET":secret}):
                    with self.assertRaises(HTTPException) as caught:
                        verify_webhook_signature("sepay", "Apikey sandbox-webhook-secret", b"{}")
                    self.assertEqual(caught.exception.status_code, 503)
            with patch.dict(os.environ, {"APP_ENV":env,"CRON_SECRET":"configured-test-cron","PAYMENT_PROVIDER_MODE":"sepay","PAYMENT_WEBHOOK_SECRET":"configured-test-hook"}):
                verify_cron_secret("configured-test-cron")
                verify_webhook_signature("sepay", "Apikey configured-test-hook", b"{}")
                with self.assertRaises(HTTPException) as caught:
                    verify_webhook_signature("sepay", "Apikey wrong", b"{}")
                self.assertEqual(caught.exception.status_code, 401)

        for vercel_env in ("production", "preview"):
            for secret in ("", "dev-cron-secret", "CHANGE_ME_CRON_SECRET"):
                with self.subTest(vercel_env=vercel_env, cron=secret), patch.dict(
                    os.environ,
                    {"APP_ENV": "development", "VERCEL_ENV": vercel_env, "CRON_SECRET": secret},
                ):
                    with self.assertRaises(HTTPException) as caught:
                        verify_cron_secret("dev-cron-secret")
                    self.assertEqual(caught.exception.status_code, 503)

        with patch.dict(
            os.environ,
            {"APP_ENV": "development", "VERCEL_ENV": "production", "CRON_SECRET": "vercel-prod-secret"},
        ):
            verify_cron_secret("vercel-prod-secret")
            for non_ascii in ("bí-mật", b"\xe9".decode("latin-1")):
                with self.subTest(non_ascii=non_ascii):
                    with self.assertRaises(HTTPException) as caught:
                        verify_cron_secret(non_ascii)
                    self.assertEqual(caught.exception.status_code, 401)

    async def test_local_defaults_and_sandbox_image(self):
        with patch.dict(os.environ, {"APP_ENV":"development","CRON_SECRET":"","PAYMENT_PROVIDER_MODE":"sandbox","PAYMENT_WEBHOOK_SECRET":""}):
            verify_cron_secret("dev-cron-secret")
            verify_webhook_signature("sandbox", "Bearer sandbox-webhook-secret", b"{}")
            qr = await generate_vietqr_session("test-ref", 100000)
            self.assertTrue(qr.qr_image_url.startswith("data:image/svg+xml,"))
            self.assertIn("SANDBOX", unquote(qr.qr_image_url))
