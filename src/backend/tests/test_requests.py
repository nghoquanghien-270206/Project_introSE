import json
import sys
import unittest
from decimal import Decimal
from pathlib import Path
from uuid import UUID
import httpx

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from main import app
from dependencies.auth import AuthContext, get_auth_context
from schemas.auth import CurrentUser
from schemas.requests import TuitionRequestCreate
from services.tuition import request_record

L = "11111111-1111-4111-8111-111111111111"
T = "22222222-2222-4222-8222-222222222222"
R = "33333333-3333-4333-8333-333333333333"
A = "44444444-4444-4444-8444-444444444444"
K = "55555555-5555-4555-8555-555555555555"


def payload():
    return dict(
        publication_key=K,
        title="Adult English lessons",
        subject="English",
        additional_subjects=["Math"],
        grade="other",
        budget="80000",
        price_unit="session",
        learning_mode="in_person",
        public_street="Example street",
        district="District 5",
        public_area="",
        full_address="PRIVATE-101",
        student_information="",
        tutor_requirements="",
        student_notes="",
        schedule_type="fixed",
        sessions_per_week=1,
        session_minutes=None,
        slots=[dict(day_of_week="monday", start_time="18:00", end_time="19:30")],
    )


def record():
    p = payload()
    p.pop("slots")
    p.pop("full_address")
    return dict(
        **p,
        id=R,
        user_id=L,
        status="available",
        availability_slots=[
            dict(
                id=K,
                request_id=R,
                day_of_week="monday",
                start_time="18:00:00",
                end_time="19:30:00",
            )
        ],
        legacy_payload="SECRET"
    )


class ValidationTests(unittest.TestCase):
    def test_public_contact_rejected(self):
        for value in ["PRIVATE-101", "phone 0901234567", "mail person@example.test"]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                TuitionRequestCreate(**(payload() | {"student_notes": value}))

    def test_one_day_and_sub100k(self):
        self.assertEqual(TuitionRequestCreate(**payload()).budget, Decimal("80000"))

    def test_invalid_payload(self):
        for changes in (
            {"budget": 0},
            {"budget": "NaN"},
            {"grade": "Lop 6"},
            {"status": "assigned"},
            {"user_id": T},
            {"location": "PRIVATE"},
            {"full_address": ""},
            {"sessions_per_week": 2},
        ):
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                TuitionRequestCreate(**(payload() | changes))

    def test_bad_times(self):
        for start, end in [
            ("25:00", "26:00"),
            ("19:00", "18:00"),
            ("18:00:01", "19:00"),
        ]:
            with self.subTest(start=start), self.assertRaises(ValueError):
                TuitionRequestCreate(
                    **(
                        payload()
                        | {
                            "slots": [
                                dict(
                                    day_of_week="monday", start_time=start, end_time=end
                                )
                            ]
                        }
                    )
                )

    def test_overlap_and_flexible_capacity(self):
        p = payload()
        p["slots"] *= 2
        p["sessions_per_week"] = 2
        with self.assertRaises(ValueError):
            TuitionRequestCreate(**p)
        p = payload() | dict(
            schedule_type="flexible", sessions_per_week=2, session_minutes=90
        )
        with self.assertRaises(ValueError):
            TuitionRequestCreate(**p)
        p["slots"][0]["end_time"] = "21:00"
        TuitionRequestCreate(**p)

    def test_estimates(self):
        r = record()
        self.assertEqual(request_record(r)["monthly_estimate"], Decimal("320000"))
        r.update(price_unit="hour", budget="200000", sessions_per_week=2)
        r["availability_slots"] = [
            dict(start_time="18:00", end_time="19:00"),
            dict(start_time="18:00", end_time="20:30"),
        ]
        self.assertEqual(request_record(r)["monthly_estimate"], Decimal("2800000"))
        r.update(schedule_type="flexible", session_minutes=90, budget="150000")
        self.assertEqual(request_record(r)["monthly_estimate"], Decimal("1800000"))


class ApiTests(unittest.IsolatedAsyncioTestCase):
    async def test_application_lookup_keeps_owner_and_request_scope(self):
        self.tutor()
        result = await self.local.get('/api/my/applications', params={'request_id': R})
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(self.calls[0].url.params['tutor_id'], 'eq.' + T)
        self.assertEqual(self.calls[0].url.params['request_id'], 'eq.' + R)
    async def asyncSetUp(self):
        self.user = CurrentUser(
            id=L,
            email="a@example.test",
            display_name="Learner",
            contact_phone="",
            avatar_url="",
            is_parent=True,
            is_tutor=False,
            is_admin=False,
            active_role="learner",
        )
        app.dependency_overrides[get_auth_context] = lambda: AuthContext(
            self.user, "verified-token"
        )
        self.calls = []
        self.failure = None
        self.empty = False
        self.row = record()
        self.application = dict(
            id=A,
            request_id=R,
            tutor_id=T,
            proposed_rate="80000",
            proposed_rate_unit="session",
            status="pending",
            note="",
        )
        self.remote = httpx.AsyncClient(
            base_url="https://provider.test",
            transport=httpx.MockTransport(self.provider),
        )
        app.state.supabase = self.remote
        self.local = httpx.AsyncClient(
            base_url="http://api.test", transport=httpx.ASGITransport(app=app)
        )

    async def asyncTearDown(self):
        app.dependency_overrides.clear()
        await self.local.aclose()
        await self.remote.aclose()

    def tutor(self):
        self.user = self.user.model_copy(
            update={"id": UUID(T), "is_tutor": True, "active_role": "tutor"}
        )

    def provider(self, r):
        self.calls.append(r)
        path = r.url.path
        if self.failure:
            return httpx.Response(
                self.failure, json={"code": "XX000", "message": "SECRET SQL"}
            )
        if "/rpc/" in path:
            if path.endswith("publish_tuition_request"):
                return httpx.Response(200, json=R)
            if path.endswith("select_tuition_candidate"):
                self.application["status"] = "selected"
            if path.endswith("withdraw_tuition_application"):
                self.application["status"] = "withdrawn"
            return httpx.Response(200, content="null")
        if path.endswith("/tuition_request_private_details"):
            return httpx.Response(
                200, json=[{"full_address": "PRIVATE-101", "legacy_payload": "SECRET"}]
            )
        if path.endswith("/tuition_requests"):
            return httpx.Response(200, json=[] if self.empty else [self.row])
        if path.endswith("/class_applications"):
            return httpx.Response(200, json=[self.application])
        if path.endswith("/public_tutor_identities"):
            return httpx.Response(200, json=[{"id": T, "display_name": "Real tutor"}])
        if path.endswith("/public_tutors"):
            return httpx.Response(
                200,
                headers={"content-range": "0-0/1"},
                json=[
                    dict(
                        profile_id=A,
                        account_id=T,
                        display_name="Real tutor",
                        avatar_url="",
                        approved_institution="Real school",
                        approved_academic_details={},
                        hourly_rate_vnd=80000,
                        teaching_formats=["online"],
                        teaching_areas=["District 5"],
                        approved_subjects=["English"],
                        approved_grade_levels=["other"],
                        approved_bio="Real bio",
                        contact_phone="PRIVATE",
                    )
                ],
            )
        raise AssertionError(str(r.url))

    async def test_public_privacy(self):
        for path in ["/api/tuition-requests", "/api/tuition-requests/" + R]:
            r = await self.local.get(path)
            self.assertEqual(r.status_code, 200, r.text)
            for secret in ["PRIVATE", "legacy_payload", "user_id", "publication_key"]:
                self.assertNotIn(secret, r.text)
        self.assertNotIn("authorization", self.calls[-1].headers)
        self.assertNotIn("*", self.calls[-1].url.params["select"])

    async def test_publish_atomic_authoritative_retry(self):
        for _ in range(2):
            r = await self.local.post(
                "/api/tuition-requests",
                json=payload() | {"title": "Retry draft different"},
            )
            self.assertEqual(r.status_code, 200, r.text)
            self.assertEqual(r.json()["title"], self.row["title"])
            self.assertEqual(r.json()["full_address"], "PRIVATE-101")
        writes = [c for c in self.calls if c.method == "POST"]
        self.assertEqual(len(writes), 2)
        for c in writes:
            self.assertTrue(c.url.path.endswith("/rpc/publish_tuition_request"))
            data = json.loads(c.content)
            self.assertEqual(data["p_key"], K)
            self.assertNotIn("full_address", data["p_details"])
            self.assertNotIn("status", data["p_details"])
            self.assertEqual(c.headers["authorization"], "Bearer verified-token")

    async def test_lookup_publication(self):
        r = await self.local.get(
            "/api/my/tuition-requests", params={"publication_key": K}
        )
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(self.calls[0].url.params["publication_key"], "eq." + K)
        self.assertEqual(r.headers["cache-control"], "private, no-store")

    async def test_owner_missing(self):
        self.empty = True
        r = await self.local.get("/api/my/tuition-requests/" + R)
        self.assertEqual(r.status_code, 404)
        self.assertFalse(
            any(c.url.path.endswith("private_details") for c in self.calls)
        )

    async def test_tutor_publish_denied(self):
        self.tutor()
        r = await self.local.post("/api/tuition-requests", json=payload())
        self.assertEqual(r.status_code, 403)
        self.assertFalse(self.calls)

    async def test_apply_granted_columns(self):
        self.tutor()
        r = await self.local.post(
            "/api/tuition-requests/" + R + "/apply",
            json={"proposed_rate": "80000", "proposed_rate_unit": "session"},
        )
        self.assertEqual(r.status_code, 201, r.text)
        data = json.loads(self.calls[0].content)
        self.assertNotIn("status", data)
        self.assertNotIn("proposed_hourly_rate", data)
        self.assertEqual(data["tutor_id"], T)

    async def test_learner_apply_denied(self):
        r = await self.local.post("/api/tuition-requests/" + R + "/apply", json={})
        self.assertEqual(r.status_code, 403)

    async def test_select_rpc(self):
        r = await self.local.patch(
            "/api/class-applications/" + A + "/status", json={"status": "selected"}
        )
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["status"], "selected")
        self.assertTrue(self.calls[0].url.path.endswith("select_tuition_candidate"))

    async def test_financial_states_denied(self):
        for state in ["assigned", "trial_scheduled", "pending"]:
            r = await self.local.patch(
                "/api/class-applications/" + A + "/status", json={"status": state}
            )
            self.assertEqual(r.status_code, 422)
        self.assertFalse(self.calls)

    async def test_withdraw_rpc(self):
        self.tutor()
        r = await self.local.patch(
            "/api/class-applications/" + A + "/status", json={"status": "withdrawn"}
        )
        self.assertEqual(r.status_code, 200, r.text)
        self.assertTrue(self.calls[0].url.path.endswith("withdraw_tuition_application"))

    async def test_own_application_history(self):
        self.tutor()
        r = await self.local.get("/api/my/applications")
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(self.calls[0].url.params["tutor_id"], "eq." + T)
        r = await self.local.get("/api/my/applications/" + A + "/request")
        self.assertEqual(r.status_code, 200, r.text)
        self.assertNotIn("PRIVATE", r.text)

    async def test_queue_owner(self):
        r = await self.local.get("/api/tuition-requests/" + R + "/applications")
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()[0]["tutor_name"], "Real tutor")
        self.tutor()
        r = await self.local.get("/api/tuition-requests/" + R + "/applications")
        self.assertEqual(r.status_code, 403)

    async def test_close_rpc(self):
        r = await self.local.post(
            "/api/tuition-requests/" + R + "/close", json={"reason": "No longer needed"}
        )
        self.assertEqual(r.status_code, 200, r.text)
        self.assertTrue(
            any(c.url.path.endswith("close_tuition_request") for c in self.calls)
        )

    async def test_real_search_paging(self):
        r = await self.local.get(
            "/api/tutors/search",
            params={
                "subject": "English",
                "grade": "other",
                "min_price": 50000,
                "max_price": 90000,
                "sort": "price_asc",
                "page": 2,
            },
        )
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["total"], 1)
        self.assertIsNone(r.json()["items"][0]["rating"])
        self.assertNotIn("PRIVATE", r.text)
        c = self.calls[-1]
        self.assertEqual(c.url.path, "/rest/v1/public_tutors")
        self.assertEqual(c.url.params["offset"], "10")
        self.assertEqual(len(c.url.params.get_list("hourly_rate_vnd")), 2)

    async def test_real_tutor_detail(self):
        r = await self.local.get("/api/tutors/" + T)
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["university"], "Real school")

    async def test_unsupported_search(self):
        for p in (
            {"gender": "female"},
            {"sort": "rating"},
            {"limit": 11},
            {"min_price": 90000, "max_price": 50000},
        ):
            r = await self.local.get("/api/tutors/search", params=p)
            self.assertEqual(r.status_code, 422)

    async def test_outage_not_empty(self):
        self.failure = 500
        for path in ["/api/tutors/search", "/api/tuition-requests"]:
            r = await self.local.get(path)
            self.assertEqual(r.status_code, 503)
            self.assertNotIn("SECRET", r.text)

    async def test_timeout_unknown_no_retry(self):
        async def offline(r):
            raise httpx.ReadTimeout("provider secrets", request=r)

        await self.remote.aclose()
        self.remote = httpx.AsyncClient(
            base_url="https://provider.test", transport=httpx.MockTransport(offline)
        )
        app.state.supabase = self.remote
        r = await self.local.post("/api/tuition-requests", json=payload())
        self.assertEqual(r.status_code, 503)
        self.assertIn("may have completed", r.text)
        self.assertNotIn("secrets", r.text)
