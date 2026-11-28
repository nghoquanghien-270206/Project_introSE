import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from services.ai_assistant import build_tutor_cv_card, extract_search_criteria


class AiAssistantSearchAndCvTest(unittest.TestCase):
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

    def test_build_cv_card_from_nhan_profile_and_strip_pii(self):
        profile_row = {
            "approved_applicant_group": "student",
            "approved_institution": "Đại học Sư phạm TP.HCM",
            "approved_academic_details": "Sư phạm Toán · GPA 3.7/4.0",
            "approved_subjects": ["Toán", "Vật lý"],
            "approved_grade_levels": ["grade_8", "grade_9"],
            "teaching_formats": ["in_person", "online"],
            "teaching_areas": ["Quận 5", "Quận 10"],
            "hourly_rate_vnd": 200000,
            "approved_bio": "Thích giảng bài dễ hiểu. Liên hệ 0912345678 hoặc tutor@example.com.",
            "approved_teaching_methods": "Hệ thống hóa kiến thức nền và luyện đề.",
            "approved_strengths": "Kiên nhẫn, bám sát năng lực học sinh",
            "approved_has_experience": True,
            "approved_experience_workplace": "Trung tâm Gia sư ABC",
            "approved_experience_period": "2024–2026",
            "approved_experience_summary": "Kèm 1-1 học sinh THCS.",
        }
        cv = build_tutor_cv_card(
            display_name="Nguyễn Minh Anh",
            avatar_url="",
            record=profile_row,
            source_context="profile_edit",
        )
        self.assertEqual(cv.full_name, "Nguyễn Minh Anh")
        self.assertEqual(cv.initials, "MA")
        self.assertEqual(cv.hourly_rate_display, "200.000 ₫ / giờ")
        self.assertIn("Lớp 8", cv.grade_levels_display)
        self.assertNotIn("0912345678", cv.bio_summary)
        self.assertNotIn("tutor@example.com", cv.bio_summary)


if __name__ == "__main__":
    unittest.main()
