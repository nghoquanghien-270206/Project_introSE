import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from services.ai_assistant import extract_search_criteria, generate_tutor_bio_draft


class AiAssistantSearchTest(unittest.TestCase):
    def test_math_grade9_district5_matches(self):
        criteria, tutors = extract_search_criteria("Tìm gia sư Toán lớp 9 ở Quận 5, học trực tiếp buổi tối")
        self.assertIn("Toán", criteria)
        self.assertIn("Lớp 9", criteria)
        self.assertIn("Quận 5", criteria)
        self.assertGreaterEqual(len(tutors), 1)

    def test_english_online_matches(self):
        criteria, tutors = extract_search_criteria("Tìm gia sư tiếng Anh lớp 6 dạy trực tuyến")
        self.assertIn("Tiếng Anh", criteria)
        self.assertIn("Học trực tuyến", criteria)
        self.assertEqual(len(tutors), 1)

    def test_ambiguous_request_returns_empty_criteria(self):
        criteria, tutors = extract_search_criteria("Mình cần tìm người dạy kèm")
        self.assertEqual(criteria, [])
        self.assertEqual(tutors, [])

    def test_tutor_bio_draft_ready(self):
        result = generate_tutor_bio_draft(
            major="Sư phạm Toán",
            subjects="Toán lớp 6–9",
            notes="Thích giải thích bằng ví dụ gần gũi và theo sát tiến độ của học sinh.",
        )
        self.assertEqual(result.status, "ready")
        self.assertIn("Sư phạm Toán", result.draft_text)
        self.assertIn("Toán lớp 6–9", result.draft_text)

    def test_tutor_bio_draft_rejects_pii(self):
        result = generate_tutor_bio_draft(
            major="Sư phạm Anh",
            subjects="Tiếng Anh lớp 8",
            notes="Liên hệ số 0912345678 để trao đổi lịch dạy trực tiếp.",
        )
        self.assertEqual(result.status, "rejected")
        self.assertEqual(result.draft_text, "")


if __name__ == "__main__":
    unittest.main()
