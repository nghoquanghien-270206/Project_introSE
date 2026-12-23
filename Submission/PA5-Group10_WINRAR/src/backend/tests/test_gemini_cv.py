import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx
from fastapi import HTTPException

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from services.tutor_cv import build_tutor_cv_card
from services.gemini_cv import (
    DEFAULT_GEMINI_CV_FALLBACK_MODEL,
    PRIMARY_TIMEOUT_WITH_FALLBACK,
    SECTIONS,
    generate_cv_with_gemini,
)


class GeminiCvTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.card = build_tutor_cv_card(
            display_name="Tên không gửi ra AI", avatar_url="https://private.invalid/avatar",
            record={"approved_bio": "Kiên nhẫn hướng dẫn học sinh.",
                    "approved_teaching_methods": "Luyện tập từng bước.",
                    "approved_strengths": "Kiên nhẫn.", "hourly_rate_vnd": 200000},
            source_context="profile_edit",
        )
        self.draft = {name: [getattr(self.card, name)] if getattr(self.card, name) else [] for name in SECTIONS}
        self.status = 200
        self.finish = "STOP"
        self.mode = "normal"
        self.per_model = {}
        self.calls = []

    def transport(self, request):
        self.calls.append(request)
        path = str(request.url.path)
        for model_name, action in self.per_model.items():
            if f"/models/{model_name}:" in path:
                if action == "timeout":
                    raise httpx.ReadTimeout("private provider details", request=request)
                if action == "hallucinate":
                    bad = {**self.draft, "bio_summary": ["Đạt IELTS 9.0 với 10 năm kinh nghiệm."]}
                    return httpx.Response(200, json={"candidates": [{"finishReason": "STOP",
                        "content": {"parts": [{"text": json.dumps(bad)}]}}]})
                if isinstance(action, int) and action != 200:
                    return httpx.Response(action, json={"error": {"message": "upstream failure"}})
                return httpx.Response(200, json={"candidates": [{"finishReason": self.finish,
                    "content": {"parts": [{"text": json.dumps(self.draft)}]}}]})
        if self.mode == "timeout":
            raise httpx.ReadTimeout("private provider details", request=request)
        if self.mode == "malformed":
            return httpx.Response(200, json={"candidates": []})
        return httpx.Response(self.status, json={"candidates": [{"finishReason": self.finish,
            "content": {"parts": [{"text": json.dumps(self.draft)}]}}]})

    async def generate(self, configured=True, fallback: str | None = None):
        env = {"GEMINI_API_KEY": "test-only-key" if configured else "",
               "GEMINI_MODEL": "gemini-3.6-flash"}
        if fallback is not None:
            env["GEMINI_CV_FALLBACK_MODEL"] = fallback
        with patch.dict("os.environ", env):
            async with httpx.AsyncClient(transport=httpx.MockTransport(self.transport)) as client:
                return await generate_cv_with_gemini(self.card, client)

    async def test_real_request_contract_and_authoritative_fields(self):
        card, model = await self.generate()
        self.assertEqual(model, "gemini-3.6-flash")
        self.assertEqual(card, self.card)
        self.assertEqual(len(self.calls), 1)
        request = self.calls[0]
        self.assertTrue(str(request.url).endswith('/models/gemini-3.6-flash:generateContent'))
        config = json.loads(request.content)["generationConfig"]
        self.assertEqual(config["thinkingConfig"]["thinkingLevel"], "MINIMAL")
        self.assertEqual(request.extensions["timeout"]["read"], PRIMARY_TIMEOUT_WITH_FALLBACK)
        body = request.content.decode()
        self.assertNotIn(self.card.full_name, body)
        self.assertNotIn("private.invalid", body)
        self.assertNotIn("200000", body)
        self.assertNotIn("test-only-key", str(request.url))

    async def test_missing_config_does_not_call_provider(self):
        with self.assertRaises(HTTPException) as error:
            await self.generate(configured=False)
        self.assertEqual(error.exception.status_code, 503)
        self.assertEqual(self.calls, [])

    async def test_invented_qualification_rejected(self):
        self.draft['bio_summary'] = ['Đạt IELTS 9.0 với 10 năm kinh nghiệm.']
        with self.assertRaises(HTTPException) as error:
            await self.generate()
        self.assertEqual(error.exception.status_code, 502)

    async def test_extra_model_fields_rejected(self):
        self.draft['verified_badge'] = 'Đã xác minh'
        with self.assertRaises(HTTPException):
            await self.generate()

    async def test_incomplete_or_malformed_output_rejected(self):
        for finish, mode in [('MAX_TOKENS', 'normal'), ('STOP', 'malformed')]:
            self.finish, self.mode = finish, mode
            with self.assertRaises(HTTPException) as error:
                await self.generate()
            self.assertEqual(error.exception.status_code, 502)

    async def test_quota_and_errors_are_safe_without_retry(self):
        for status, expected in [(429, 429), (401, 502)]:
            self.status = status
            before = len(self.calls)
            with self.assertRaises(HTTPException) as error:
                await self.generate()
            self.assertEqual(error.exception.status_code, expected)
            self.assertNotIn('test-only-key', error.exception.detail)
            self.assertEqual(len(self.calls), before + 1)

        self.status = 503
        before = len(self.calls)
        with self.assertRaises(HTTPException) as error:
            await self.generate(fallback="none")
        self.assertEqual(error.exception.status_code, 502)
        self.assertEqual(len(self.calls), before + 1)

    async def test_timeout_does_not_expose_provider_details(self):
        self.mode = 'timeout'
        with self.assertRaises(HTTPException) as error:
            await self.generate()
        self.assertEqual(error.exception.status_code, 504)
        self.assertEqual(len(self.calls), 2)
        self.assertNotIn('private provider', error.exception.detail)

    async def test_fallback_succeeds_on_primary_timeout_or_503_and_rejects_hallucination(self):
        for failure in ("timeout", 503):
            self.calls.clear()
            self.per_model = {"gemini-3.6-flash": failure, DEFAULT_GEMINI_CV_FALLBACK_MODEL: 200}
            card, model = await self.generate()
            self.assertEqual(model, DEFAULT_GEMINI_CV_FALLBACK_MODEL)
            self.assertEqual(card, self.card)
            self.assertEqual(len(self.calls), 2)
            self.assertIn("gemini-3.6-flash", str(self.calls[0].url))
            self.assertIn(DEFAULT_GEMINI_CV_FALLBACK_MODEL, str(self.calls[1].url))
            fallback_cfg = json.loads(self.calls[1].content)["generationConfig"]
            self.assertNotIn("thinkingConfig", fallback_cfg)

        self.calls.clear()
        self.per_model = {"gemini-3.6-flash": 503, DEFAULT_GEMINI_CV_FALLBACK_MODEL: "hallucinate"}
        with self.assertRaises(HTTPException) as caught:
            await self.generate()
        self.assertEqual(caught.exception.status_code, 502)
        self.assertEqual(len(self.calls), 2)
