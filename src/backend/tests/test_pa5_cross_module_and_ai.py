"""Wave 006 PA5 regression suite (T034): UC-09.2 suspended/Admin profile names, UC-11 flexible + prepaid_fixed projection, UC-25 Gemini CV guardrails, and UC-24 AI Assistant hardening."""

from __future__ import annotations

import json
import os
import sys
import unittest
from datetime import date
from pathlib import Path
from types import SimpleNamespace
from uuid import UUID

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from dependencies.auth import AuthContext  # noqa: E402
from routers.ai_assistant import resolve_client_rate_key_ip  # noqa: E402
from schemas.auth import CurrentUser  # noqa: E402
from services.ai_guardrails import AssistantRateLimiter  # noqa: E402
from services.gemini_cv import DEFAULT_GEMINI_CV_MODEL, gemini_config, generate_cv_with_gemini  # noqa: E402
from services.mcp_assistant_tools import McpToolRegistry  # noqa: E402
from services.tutor_cv import _strip_pii, build_tutor_cv_card  # noqa: E402
from services.tutor_profiles import _fetch_display_name_map, get_admin_revision_detail  # noqa: E402
from services.tutor_schedule import project_schedule_rows  # noqa: E402

ADMIN_ID = UUID("00000000-0000-4000-8000-000000000001")
SUSPENDED_TUTOR_ID = UUID("00000000-0000-4000-8000-000000000009")
ENG_FLEX_ID = UUID("aaaaaaaa-aaaa-4aaa-8aaa-111111111111")
ENG_FIXED_ID = UUID("aaaaaaaa-aaaa-4aaa-8aaa-222222222222")


class Pa5CrossModuleAndAiRegressionTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self._saved_env = dict(os.environ)
        self.addCleanup(self._restore_env)

    def _restore_env(self):
        os.environ.clear()
        os.environ.update(self._saved_env)

    async def test_uc09_2_admin_display_name_lookup_reads_profiles_for_suspended_tutors_and_admins(self):
        queried_paths: list[str] = []

        def mock_supa(req: httpx.Request) -> httpx.Response:
            queried_paths.append(req.url.path)
            if req.url.path == "/rest/v1/profiles":
                return httpx.Response(
                    200,
                    json=[
                        {"id": str(ADMIN_ID), "display_name": "Quản trị viên Minh"},
                        {"id": str(SUSPENDED_TUTOR_ID), "display_name": "Gia sư Tạm Ngưng"},
                    ],
                )
            if req.url.path == "/rest/v1/tutor_profile_revisions":
                return httpx.Response(
                    200,
                    json=[
                        {
                            "id": "33333333-3333-4333-8333-333333333333",
                            "tutor_profile_id": "44444444-4444-4444-8444-444444444444",
                            "account_id": str(SUSPENDED_TUTOR_ID),
                            "revision_kind": "profile_update",
                            "review_version": 1,
                            "proposed_declared_full_name": "Gia sư Tạm Ngưng Mới",
                            "proposed_subjects": ["Toán"],
                            "proposed_grade_levels": ["grade_10"],
                            "proposed_bio": "Cập nhật tiểu sử chuyên môn đầy đủ.",
                            "proposed_teaching_methods": "Cập nhật phương pháp giảng dạy.",
                            "status": "pending",
                            "created_at": "2026-12-06T08:00:00Z",
                            "updated_at": "2026-12-06T08:00:00Z",
                        }
                    ],
                )
            if req.url.path == "/rest/v1/tutor_profiles":
                return httpx.Response(
                    200,
                    json=[
                        {
                            "id": "44444444-4444-4444-8444-444444444444",
                            "account_id": str(SUSPENDED_TUTOR_ID),
                            "verification_status": "suspended",
                            "is_public": False,
                            "teaching_formats": ["online"],
                            "teaching_areas": [],
                            "approved_applicant_group": "student",
                            "approved_institution": "ĐH Bách khoa TP.HCM",
                            "approved_academic_details": "Kỹ thuật Máy tính",
                            "approved_subjects": ["Toán"],
                            "approved_grade_levels": ["grade_10"],
                            "approved_bio": "Tiểu sử chuyên môn gốc.",
                            "approved_teaching_methods": "Phương pháp giảng dạy gốc.",
                            "created_at": "2026-12-01T08:00:00Z",
                            "updated_at": "2026-12-05T08:00:00Z",
                        }
                    ],
                )
            if req.url.path == "/rest/v1/public_tutor_identities":
                return httpx.Response(200, json=[])
            return httpx.Response(200, json=[])

        admin_ctx = AuthContext(
            user=CurrentUser(
                id=ADMIN_ID,
                email="admin@test.local",
                display_name="Quản trị viên Minh",
                contact_phone="",
                avatar_url="",
                is_parent=True,
                is_tutor=False,
                is_admin=True,
                active_role="learner",
            ),
            access_token="admin-tok",
        )
        async with httpx.AsyncClient(
            base_url="https://supabase.example.test",
            transport=httpx.MockTransport(mock_supa),
        ) as client:
            names = await _fetch_display_name_map(
                client,
                admin_ctx,
                [str(ADMIN_ID), str(SUSPENDED_TUTOR_ID)],
            )
            rev_detail = await get_admin_revision_detail(
                client,
                admin_ctx,
                UUID("33333333-3333-4333-8333-333333333333"),
            )
        self.assertIn("/rest/v1/profiles", queried_paths)
        self.assertEqual(names[str(ADMIN_ID)], "Quản trị viên Minh")
        self.assertEqual(names[str(SUSPENDED_TUTOR_ID)], "Gia sư Tạm Ngưng")
        self.assertEqual(rev_detail.account_display_name, "Gia sư Tạm Ngưng")
        self.assertIn("declared_full_name", rev_detail.changed_fields)

    async def test_uc11_project_schedule_rows_flexible_and_prepaid_fixed_projection(self):
        rows = [
            {
                "engagement_id": str(ENG_FLEX_ID),
                "class_title": "Toán 9 Linh Hoạt",
                "subject": "Toán",
                "grade": "grade_9",
                "learner_display_name": "Phụ huynh Lan",
                "learning_mode": "online",
                "schedule_type": "flexible",
                "engagement_status": "trial_pending",
                "payment_plan": "postpaid",
                "commission_rate": 0.35,
                "contact_released_at": "2026-12-06T08:00:00+07:00",
                "official_start_date": "2026-12-08",
                "schedule_report_id": None,
                "weekly_slots": [],
                "request_availability_slots": [{"day_of_week": "tuesday", "start_time": "18:00", "end_time": "20:00"}],
            },
            {
                "engagement_id": str(ENG_FIXED_ID),
                "class_title": "Anh 11 Trả Trước Cố Định",
                "subject": "Tiếng Anh",
                "grade": "grade_11",
                "learner_display_name": "Phụ huynh Hùng",
                "learning_mode": "in_person",
                "schedule_type": "fixed",
                "engagement_status": "assigned",
                "payment_plan": "prepaid",
                "commission_rate": 0.30,
                "contact_released_at": "2026-12-06T09:00:00+07:00",
                "official_start_date": "2026-12-07",
                "schedule_report_id": None,
                "weekly_slots": [],
                "request_availability_slots": [
                    {"day_of_week": "wednesday", "start_time": "18:30", "end_time": "20:00"},
                    {"day_of_week": "friday", "start_time": "18:30", "end_time": "20:00"},
                ],
            },
        ]
        projected = project_schedule_rows(
            rows,
            week_start=date(2026, 12, 7),
            monitoring_filter="monitoring",
            today_vn=date(2026, 12, 7),
        )
        unresolved_ids = [str(item.engagement_id) for item in projected.unresolved_classes]
        self.assertIn(str(ENG_FLEX_ID), unresolved_ids)
        self.assertNotIn(str(ENG_FIXED_ID), unresolved_ids)

        fixed_lessons = [item for item in projected.lessons if item.engagement_id == ENG_FIXED_ID]
        self.assertEqual(len(fixed_lessons), 2)
        self.assertTrue(all(item.schedule_type == "fixed" for item in fixed_lessons))

    async def test_uc25_gemini_cv_default_model_pii_scrubbing_and_temperature(self):
        os.environ["GEMINI_API_KEY"] = "fake-gemini-key"
        os.environ.pop("GEMINI_MODEL", None)
        _, resolved_model = gemini_config()
        self.assertEqual(resolved_model, DEFAULT_GEMINI_CV_MODEL)
        self.assertEqual(resolved_model, "gemini-3.6-flash")

        scrubbed = _strip_pii("Liên hệ +84 909.123.456 hoặc 0909-123-456, CCCD 079203001234, mail a@b.vn.")
        self.assertNotIn("909.123.456", scrubbed)
        self.assertNotIn("0909-123-456", scrubbed)
        self.assertNotIn("079203001234", scrubbed)
        self.assertNotIn("a@b.vn", scrubbed)

        no_exp_card = build_tutor_cv_card(
            display_name="Trần Gia Sư",
            avatar_url="",
            record={
                "approved_applicant_group": "student",
                "approved_institution": "ĐH Khoa học Tự nhiên",
                "approved_academic_details": "CNTT",
                "approved_subjects": ["Toán"],
                "approved_grade_levels": ["grade_10"],
                "teaching_formats": ["online"],
                "teaching_areas": [],
                "approved_bio": "Giải thích rõ ràng từng bước cơ bản.",
                "approved_teaching_methods": "Luyện tập theo chuyên đề.",
                "approved_strengths": "Kiên nhẫn và bám sát lộ trình.",
                "approved_has_experience": False,
                "approved_experience_summary": None,
            },
            source_context="profile_edit",
        )
        self.assertEqual(no_exp_card.experience_summary, "Chưa khai báo kinh nghiệm giảng dạy.")

        captured_bodies: list[dict] = []

        def mock_gemini(req: httpx.Request) -> httpx.Response:
            captured_bodies.append(json.loads(req.content))
            payload = {
                "bio_summary": ["Giải thích rõ ràng từng bước cơ bản."],
                "teaching_methods": ["Luyện tập theo chuyên đề."],
                "strengths": ["Kiên nhẫn và bám sát lộ trình."],
                "experience_summary": [],
            }
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {
                            "finishReason": "STOP",
                            "content": {"parts": [{"text": "```json\n" + json.dumps(payload, ensure_ascii=False) + "\n```"}]},
                        }
                    ]
                },
            )

        async with httpx.AsyncClient(transport=httpx.MockTransport(mock_gemini)) as gem_client:
            curated, used_model = await generate_cv_with_gemini(no_exp_card, gem_client)

        self.assertEqual(used_model, "gemini-3.6-flash")
        self.assertEqual(captured_bodies[0]["generationConfig"]["temperature"], 0.25)
        self.assertEqual(curated.bio_summary, "Giải thích rõ ràng từng bước cơ bản.")

    async def test_uc24_ai_assistant_rate_limiter_filter_pushdown_and_policy_sync(self):
        os.environ["APP_ENV"] = "production"
        os.environ.pop("TRUST_PROXY_HEADERS", None)
        spoof_req = SimpleNamespace(
            client=SimpleNamespace(host="203.0.113.50"),
            headers={"x-forwarded-for": "198.51.100.1"},
        )
        self.assertEqual(resolve_client_rate_key_ip(spoof_req), "203.0.113.50")

        limiter = AssistantRateLimiter(max_requests=5, window_seconds=60.0, max_buckets=3)
        for idx in range(5):
            self.assertTrue(limiter.allow(f"198.51.100.{idx}"))
        self.assertLessEqual(len(limiter._buckets), 3)

        seen_params: list[dict[str, str]] = []

        def mock_tutor_search(req: httpx.Request) -> httpx.Response:
            seen_params.append(dict(req.url.params))
            return httpx.Response(200, json=[])

        async with httpx.AsyncClient(
            base_url="https://supabase.example.test",
            transport=httpx.MockTransport(mock_tutor_search),
        ) as supa:
            registry = McpToolRegistry()
            await registry.invoke(
                "search_public_tutors",
                {
                    "subject": "Toán",
                    "grade_level": "grade_9",
                    "applicant_groups": ["student"],
                },
                supabase=supa,
            )

        tp_params = seen_params[0]
        self.assertEqual(tp_params.get("approved_applicant_group"), "eq.student")
        self.assertIn("approved_subjects", tp_params)
        self.assertEqual(tp_params.get("approved_grade_levels"), "cs.{grade_9}")

        bundled = (BACKEND_ROOT / "data" / "learner-public-policy-catalogue.md").read_text(encoding="utf-8")
        self.assertIn("quản trị viên", bundled.lower())
        self.assertIn("bảng lớp học", bundled.lower())
        self.assertIn("chế độ chỉ xem", bundled.lower())


if __name__ == "__main__":
    unittest.main()
