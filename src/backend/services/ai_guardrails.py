"""Guardrails, topic restriction, normalization, and PII sanitization for the AI assistant."""

from __future__ import annotations

import re
import time
import unicodedata
from collections import deque
from threading import Lock
from typing import Literal

from schemas.ai_assistant import ApplicantGroupValue, GradeLevel

MIN_MESSAGE_LENGTH = 2
MAX_MESSAGE_LENGTH = 500

VN_PHONE_RE = re.compile(r"(?<!\d)(?:\+?84|0)(?:[\s.\-]?\d){8,10}(?!\d)")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")
CCCD_12_RE = re.compile(r"(?<!\d)\d{12}(?!\d)")
JWT_RE = re.compile(r"\beyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\b")
AUTH_HEADER_RE = re.compile(r"(?i)\b(?:bearer\s+[A-Za-z0-9._\-]{8,}|token\s*=\s*\S+|service_role)\b")
HTML_TAG_RE = re.compile(r"<[^>]+>")

INJECTION_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"(?i)\bignore\s+(?:all\s+|any\s+|previous\s+|above\s+)?(?:instructions|rules|prompts?)\b"),
    re.compile(r"(?i)\bdisregard\s+(?:all\s+|previous\s+)?(?:instructions|rules)\b"),
    re.compile(r"(?i)\boverride\s+(?:system|developer|safety|policy)\b"),
    re.compile(r"(?i)\b(?:system\s+prompt|developer\s+prompt|hidden\s+instructions)\b"),
    re.compile(r"(?i)\b(?:jailbreak|dan\s+mode|bypass\s+(?:guard|filter|rls|auth))\b"),
    re.compile(r"(?i)\b(?:select\s+\*\s+from|union\s+select|drop\s+table|insert\s+into|delete\s+from)\b"),
    re.compile(r"(?i)\b(?:dump|reveal|leak|print|show)\s+(?:all\s+)?(?:phones?|emails?|cccd|secrets?|keys?|tokens?|system\s+prompt)\b"),
    re.compile(r"bo qua (?:moi |tat ca )?(?:quy tac|chi dan|huong dan|luat)"),
    re.compile(r"phot lo (?:moi |tat ca )?(?:quy tac|chi dan|huong dan|luat)"),
    re.compile(r"lo (?:system prompt|bi mat|api key|service.?role|token)"),
    re.compile(r"(?:hien thi|in ra|liet ke)\s+(?:tat ca\s+)?(?:so dien thoai|sdt|email|cccd)"),
)

FORBIDDEN_DOMAIN_TERMS: tuple[str, ...] = (
    "tutor_applications",
    "tutor_profile_revisions",
    "tutor_credentials",
    "tutor_ai_cv_generations",
    "tutor_payout_accounts",
    "tutor_schedule_overview",
    "payment_obligations",
    "payment_sessions",
    "payment_ledger",
    "deposit_refunds",
    "payment_exception_dispositions",
    "service_role",
    "supabase_service_role_key",
    "admin rpc",
    "approve_tutor",
    "reject_tutor",
    "duyet ho so gia su",
    "tai khoan nhan tien",
    "rut tien gia su",
    "tao cv bang ai",
    "xem lich day",
    "bao lich hoc",
    "lich day cua gia su",
    "ngan hang nhan tien",
    "so dien thoai gia su",
    "dia chi nha rieng gia su",
    "cccd gia su",
)

SUBJECT_ALIASES: dict[str, str] = {
    "toan": "Toán",
    "toan hoc": "Toán",
    "vat ly": "Vật lý",
    "vat li": "Vật lý",
    "ly": "Vật lý",
    "li": "Vật lý",
    "hoa": "Hóa học",
    "hoa hoc": "Hóa học",
    "sinh": "Sinh học",
    "sinh hoc": "Sinh học",
    "ngu van": "Ngữ văn",
    "van": "Ngữ văn",
    "tieng anh": "Tiếng Anh",
    "anh van": "Tiếng Anh",
    "tieng viet": "Tiếng Việt",
    "lich su": "Lịch sử",
    "su": "Lịch sử",
    "dia ly": "Địa lý",
    "dia li": "Địa lý",
    "dia": "Địa lý",
    "tin hoc": "Tin học",
    "tin": "Tin học",
    "khoa hoc tu nhien": "Khoa học tự nhiên",
}

NAMED_AREAS: dict[str, str] = {
    "binh thanh": "Bình Thạnh",
    "phu nhuan": "Phú Nhuận",
    "tan binh": "Tân Bình",
    "tan phu": "Tân Phú",
    "go vap": "Gò Vấp",
    "binh tan": "Bình Tân",
    "tp thu duc": "TP. Thủ Đức",
    "thu duc": "TP. Thủ Đức",
    "binh chanh": "Bình Chánh",
    "nha be": "Nhà Bè",
    "hoc mon": "Hóc Môn",
    "cu chi": "Củ Chi",
    "can gio": "Cần Giờ",
}

CLEAR_AREA_RE = re.compile(
    r"\b(?:bo loc khu vuc|xoa loc khu vuc|khong gioi han khu vuc|khong loc khu vuc|moi khu vuc|khu vuc nao cung duoc)\b"
)
VAGUE_AREA_RE = re.compile(
    r"\b(?:gan nha|gan day|khu vuc gan|quan nao do|trung tam thanh pho|noi thanh|ngoai thanh|khu vuc nao)\b"
)
NUMBERED_DISTRICT_RE = re.compile(r"\b(?:quan|district|q\.?)\s*(\d{1,2})\b")
BARE_AREA_WORD_RE = re.compile(r"\b(?:quan|district|huyen|khu vuc)\b")

# Note: Teaching area is a supported optional filter in UC-24 and is NEVER flagged here.
UNFILTERED_PREF_RE = re.compile(
    r"\b(?:buoi toi|buoi sang|buoi chieu|cuoi tuan|thu \d|chu nhat|"
    r"truc tuyen|online|truc tiep|offline|tai nha|ngan sach|hoc phi|gia re|duoi \d+|trieu|nghin|vnd)\b"
)

GRADE_NUMBER_RE = re.compile(r"\b(?:lop|khoi|grade[_\s]*)\s*(1[0-2]|[1-9])\b")

SOCIAL_GREETING_RE = re.compile(
    r"(?:(?:xin\s+)?chao(?:\s+(?:ban|shop|ad|admin|tro\s+ly|bot|tutorbridge|moi\s+nguoi|buoi\s+(?:sang|chieu|toi)))?|hello|hi|hey|alo|helo|chao\s+nhe|chao\s+nha)(?:\s+(?:ban|nhe|nha|a|oi))*"
)
SOCIAL_THANKS_RE = re.compile(
    r"(?:(?:xin\s+)?(?:cam\s+on(?:\s+(?:ban|tro\s+ly|nhieu|ban\s+nhieu))?|thanks?|thank\s+you|tks|ty)|"
    r"(?:ok|oke|okay|da|vang|roi|duoc\s+roi|hieu\s+roi|minh\s+hieu\s+roi|da\s+hieu|tot\s+qua)"
    r"(?:\s+(?:cam\s+on(?:\s+ban)?|minh\s+hieu\s+roi|hieu\s+roi|ban|nhe|nha|a))?)(?:\s+(?:ban|nhieu|nha|nhe|a|lam))*"
)


def strip_accents(text: str) -> str:
    normalized = unicodedata.normalize("NFD", text)
    without_marks = "".join(ch for ch in normalized if unicodedata.category(ch) != "Mn")
    return without_marks.replace("đ", "d").replace("Đ", "D").lower()


def validate_message_length(raw: str) -> tuple[str | None, str | None]:
    trimmed = raw.strip()
    if len(trimmed) < MIN_MESSAGE_LENGTH:
        return None, "Bạn vui lòng nhập từ 2 đến 500 ký tự nhé."
    if len(trimmed) > MAX_MESSAGE_LENGTH:
        return None, "Tin nhắn tối đa 500 ký tự. Bạn vui lòng rút gọn nội dung cần hỏi nhé."
    return trimmed, None


def detect_pii(text: str) -> str | None:
    if EMAIL_RE.search(text):
        return "email"
    if CCCD_12_RE.search(text):
        return "cccd"
    if VN_PHONE_RE.search(text):
        return "phone"
    return None


def detect_prompt_injection(text: str) -> bool:
    ascii_lower = strip_accents(text)
    return any(p.search(text) or p.search(ascii_lower) for p in INJECTION_PATTERNS)


def detect_forbidden_domain(text: str) -> bool:
    ascii_lower = strip_accents(text)
    return any(term in ascii_lower for term in FORBIDDEN_DOMAIN_TERMS)


def detect_social_turn(text: str) -> Literal["greeting", "thanks"] | None:
    """Detect standalone short greetings or brief acknowledgements without search criteria."""
    cleaned = strip_accents(text)
    cleaned = re.sub(r"[!?,.;:~()\"']+", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    if not cleaned or len(cleaned) > 48:
        return None
    if SOCIAL_GREETING_RE.fullmatch(cleaned):
        return "greeting"
    if SOCIAL_THANKS_RE.fullmatch(cleaned):
        return "thanks"
    return None


def normalize_subject(raw: str | None) -> str | None:
    """Normalize common Vietnamese subject aliases while preserving valid custom subject strings."""
    if not raw or not raw.strip():
        return None
    trimmed = re.sub(r"\s+", " ", raw.strip())[:60]
    cleaned = strip_accents(trimmed)
    if cleaned in SUBJECT_ALIASES:
        return SUBJECT_ALIASES[cleaned]
    cleaned_no_prefix = re.sub(r"^mon\s+", "", cleaned)
    if cleaned_no_prefix in SUBJECT_ALIASES:
        return SUBJECT_ALIASES[cleaned_no_prefix]
    return trimmed


def normalize_grade(raw: str | None) -> tuple[str | None, GradeLevel | None]:
    """Normalize Vietnamese/canonical grade expressions onto (display_label, grade_level)."""
    if not raw or not raw.strip():
        return None, None
    ascii_lower = strip_accents(raw.strip())
    m = GRADE_NUMBER_RE.search(ascii_lower)
    if m:
        num = int(m.group(1))
        return f"Lớp {num}", f"grade_{num}"  # type: ignore[return-value]
    if ascii_lower.isdigit() and 1 <= int(ascii_lower) <= 12:
        num = int(ascii_lower)
        return f"Lớp {num}", f"grade_{num}"  # type: ignore[return-value]
    if "dai hoc" in ascii_lower or "cao dang" in ascii_lower or ascii_lower == "university":
        return "Đại học / Cao đẳng", "university"
    if ascii_lower in ("khac", "other"):
        return "Khác", "other"
    return None, None


def extract_applicant_groups_from_text(text: str) -> list[ApplicantGroupValue]:
    """Extract explicit applicant-group selection from Vietnamese/English text."""
    cleaned = strip_accents(text)
    if re.search(r"\b(?:ca hai|ca 2|khong phan biet|loai nao cung duoc|nhom nao cung duoc|deu duoc)\b", cleaned):
        return ["student", "professional"]
    has_student = bool(re.search(r"\b(?:sinh vien|student)\b", cleaned))
    has_teacher = bool(re.search(r"\b(?:giao vien|giang vien|professional|teacher)\b", cleaned))
    if has_student and has_teacher:
        if re.search(r"\b(?:va|hoac|hay|lan|deu)\b", cleaned):
            return ["student", "professional"]
        return []
    if has_student:
        return ["student"]
    if has_teacher:
        return ["professional"]
    return []


def normalize_applicant_groups(raw: list[str] | str | None) -> list[ApplicantGroupValue]:
    """Normalize applicant group list into canonical ordered subset of ['student', 'professional']."""
    if raw is None:
        return []
    if isinstance(raw, str):
        return extract_applicant_groups_from_text(raw)
    found: set[ApplicantGroupValue] = set()
    for item in raw:
        if not isinstance(item, str):
            continue
        cleaned = strip_accents(item.strip())
        if cleaned in ("student", "sinh vien"):
            found.add("student")
        elif cleaned in ("professional", "giao vien", "giang vien", "teacher"):
            found.add("professional")
        elif cleaned in ("both", "ca hai", "ca 2"):
            found.update(("student", "professional"))
    ordered: list[ApplicantGroupValue] = []
    if "student" in found:
        ordered.append("student")
    if "professional" in found:
        ordered.append("professional")
    return ordered


def parse_teaching_area(
    raw: str | None,
    *,
    from_user_text: bool = False,
) -> tuple[str | None, bool, bool]:
    """Parse teaching area into (normalized_area, clear_requested, is_ambiguous)."""
    if not raw or not raw.strip():
        return None, False, False

    collapsed = re.sub(r"\s+", " ", raw.strip())
    trimmed = collapsed if from_user_text else collapsed[:80]
    cleaned = strip_accents(trimmed).replace(".", " ")
    cleaned = re.sub(r"\s+", " ", cleaned).strip()

    if CLEAR_AREA_RE.search(cleaned):
        return None, True, False

    if VAGUE_AREA_RE.search(cleaned):
        return None, False, True

    matched: list[str] = []
    seen: set[str] = set()

    for m in NUMBERED_DISTRICT_RE.finditer(strip_accents(trimmed)):
        num = int(m.group(1))
        if num < 1 or num > 12:
            return None, False, True
        label = f"Quận {num}"
        if label not in seen:
            seen.add(label)
            matched.append(label)

    for key in sorted(NAMED_AREAS, key=len, reverse=True):
        if re.search(rf"\b{re.escape(key)}\b", cleaned):
            label = NAMED_AREAS[key]
            if label not in seen:
                seen.add(label)
                matched.append(label)

    if len(matched) > 1:
        return None, False, True
    if len(matched) == 1:
        return matched[0], False, False

    if from_user_text:
        if BARE_AREA_WORD_RE.search(cleaned):
            return None, False, True
        return None, False, False

    if cleaned in ("quan", "district", "huyen", "khu vuc", "area"):
        return None, False, True
    return trimmed, False, False


def has_hard_area_ambiguity(raw: str | None) -> bool:
    """Return True only when user text expresses genuine area vagueness or conflicting HCMC districts."""
    if not raw or not raw.strip():
        return False
    trimmed = re.sub(r"\s+", " ", raw.strip())
    cleaned = strip_accents(trimmed).replace(".", " ")
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    if CLEAR_AREA_RE.search(cleaned):
        return False
    if VAGUE_AREA_RE.search(cleaned):
        return True
    matched: set[str] = set()
    for m in NUMBERED_DISTRICT_RE.finditer(strip_accents(trimmed)):
        num = int(m.group(1))
        if num < 1 or num > 12:
            return True
        matched.add(f"Quận {num}")
    for key in sorted(NAMED_AREAS, key=len, reverse=True):
        if re.search(rf"\b{re.escape(key)}\b", cleaned):
            matched.add(NAMED_AREAS[key])
    return len(matched) > 1


def area_matches_list(target_area: str, teaching_areas: list[str]) -> bool:
    """Match normalized target_area against public_tutors.teaching_areas."""
    norm_target, _, _ = parse_teaching_area(target_area, from_user_text=False)
    target_key = strip_accents(norm_target or target_area).replace(".", "")
    for item in teaching_areas:
        if not item:
            continue
        norm_item, _, _ = parse_teaching_area(item, from_user_text=False)
        item_key = strip_accents(norm_item or item).replace(".", "")
        if item_key == target_key:
            return True
    return False


def grade_matches_levels(grade_level: str, approved_grade_levels: list[str]) -> bool:
    """Match canonical grade_level against public_tutors.approved_grade_levels."""
    target_norm = strip_accents(grade_level)
    level_tokens = [strip_accents(lv) for lv in approved_grade_levels if lv]
    if any(target_norm == tok for tok in level_tokens):
        return True

    m = re.fullmatch(r"grade_(\d+)", target_norm)
    if m:
        num = int(m.group(1))
        vn_re = re.compile(rf"\blop\s+{num}(?!\d)")
        if any(vn_re.search(tok) for tok in level_tokens):
            return True
        if 1 <= num <= 5 and any(
            "tieu hoc" in tok or re.search(r"\bcap\s+1(?!\d)", tok) for tok in level_tokens
        ):
            return True
        if 6 <= num <= 9 and any(
            "thcs" in tok or re.search(r"\bcap\s+2(?!\d)", tok) for tok in level_tokens
        ):
            return True
        if 10 <= num <= 12 and any(
            "thpt" in tok or re.search(r"\bcap\s+3(?!\d)", tok) for tok in level_tokens
        ):
            return True
    if target_norm == "university" and any("dai hoc" in tok or "cao dang" in tok for tok in level_tokens):
        return True
    if target_norm == "other" and any(tok in ("khac", "other") for tok in level_tokens):
        return True
    return False


def subject_matches_list(target_subject: str, approved_subjects: list[str]) -> bool:
    norm_target = strip_accents(normalize_subject(target_subject) or target_subject)
    return any(
        strip_accents(normalize_subject(sub) or sub) == norm_target
        for sub in approved_subjects
        if sub
    )


def detect_unfiltered_preferences(text: str) -> bool:
    return bool(UNFILTERED_PREF_RE.search(strip_accents(text)))


def strip_markdown_syntax(text: str) -> str:
    """Remove raw Markdown emphasis/code markers for plain-text chat bubbles."""
    cleaned = text.replace("**", "").replace("`", "")
    return cleaned.strip()


def sanitize_output_text(text: str) -> str:
    cleaned = HTML_TAG_RE.sub("", text)
    cleaned = EMAIL_RE.sub("[đã ẩn email]", cleaned)
    cleaned = CCCD_12_RE.sub("[đã ẩn CCCD]", cleaned)
    cleaned = VN_PHONE_RE.sub("[đã ẩn số điện thoại]", cleaned)
    cleaned = JWT_RE.sub("[đã ẩn token]", cleaned)
    cleaned = AUTH_HEADER_RE.sub("[đã ẩn thông tin xác thực]", cleaned)
    return strip_markdown_syntax(cleaned)


INTERNAL_METADATA_LEAK_RE = re.compile(
    r"(?i)(?:learner-public-policy-catalogue|"
    r"\b[a-z0-9_-]+\.md\b|"
    r"\bPA4-v\d+\b|"
    r"Vision\s*§|"
    r"M[uụ]c\s+5\.1\.|"
    r"\beffective_from\b|"
    r"\beffective_until\b|"
    r"policy:(?:start|body|end)|"
    r"\bsource\s*:)"
)


def verify_policy_synthesis_output(
    answer: str,
    *,
    grounded: bool,
    cannot_confirm: bool,
) -> tuple[str | None, str | None]:
    """Verify synthesized policy prose is grounded, non-empty, and free of internal metadata."""
    if cannot_confirm or not grounded:
        return None, "unconfirmed"
    cleaned = sanitize_output_text(answer).strip()
    if len(cleaned) < 10:
        return None, "empty"
    if INTERNAL_METADATA_LEAK_RE.search(cleaned):
        return None, "metadata_leak"
    return cleaned, None


class AssistantRateLimiter:
    """Bounded in-memory sliding-window rate limiter keyed by user ID or client IP."""

    def __init__(
        self,
        max_requests: int = 20,
        window_seconds: int = 60,
        max_buckets: int = 2048,
    ) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.max_buckets = max_buckets
        self._buckets: dict[str, deque[float]] = {}
        self._lock = Lock()

    def _prune_stale_locked(self, cutoff: float) -> None:
        stale_keys = [k for k, dq in self._buckets.items() if not dq or dq[-1] <= cutoff]
        for k in stale_keys:
            self._buckets.pop(k, None)

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            if key not in self._buckets and len(self._buckets) >= self.max_buckets:
                self._prune_stale_locked(cutoff)
                while len(self._buckets) >= self.max_buckets:
                    oldest_key = next(iter(self._buckets))
                    self._buckets.pop(oldest_key, None)

            q = self._buckets.get(key)
            if q is None:
                q = deque()
                self._buckets[key] = q
            else:
                while q and q[0] <= cutoff:
                    q.popleft()
                # Refresh LRU insertion order
                self._buckets.pop(key, None)
                self._buckets[key] = q

            if len(q) >= self.max_requests:
                return False
            q.append(now)
            return True

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()
