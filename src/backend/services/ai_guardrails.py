"""Guardrails, topic restriction, normalization, and PII sanitization for the AI assistant."""

from __future__ import annotations

import re
import time
import unicodedata
from collections import deque
from threading import Lock

from schemas.ai_assistant import GradeLevel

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

UNFILTERED_PREF_RE = re.compile(
    r"(buoi toi|buoi sang|buoi chieu|cuoi tuan|thu \d|chu nhat|"
    r"quan \d+|binh thanh|thu duc|go vap|tan binh|ha noi|ho chi minh|tphcm|"
    r"truc tuyen|online|truc tiep|offline|tai nha|ngan sach|gia re|duoi \d+|trieu|nghin|vnd)"
)

GRADE_NUMBER_RE = re.compile(r"\b(?:lop|khoi|grade[_\s]*)\s*(1[0-2]|[1-9])\b")


def strip_accents(text: str) -> str:
    normalized = unicodedata.normalize("NFD", text)
    without_marks = "".join(ch for ch in normalized if unicodedata.category(ch) != "Mn")
    return without_marks.replace("đ", "d").replace("Đ", "D").lower()


def validate_message_length(raw: str) -> tuple[str | None, str | None]:
    trimmed = raw.strip()
    if len(trimmed) < MIN_MESSAGE_LENGTH:
        return None, "Vui lòng nhập ít nhất 2 ký tự (ví dụ: Toán lớp 9 hoặc hỏi về chính sách bảo hiểm)."
    if len(trimmed) > MAX_MESSAGE_LENGTH:
        return None, "Tin nhắn tối đa 500 ký tự. Vui lòng rút gọn nội dung cần hỏi."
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


def normalize_subject(raw: str | None) -> str | None:
    """Normalize common Vietnamese subject aliases while preserving valid custom subject strings."""
    if not raw or not raw.strip():
        return None
    trimmed = re.sub(r"\s+", " ", raw.strip())[:60]
    cleaned = strip_accents(trimmed)
    if cleaned in SUBJECT_ALIASES:
        return SUBJECT_ALIASES[cleaned]
    for alias, canonical in sorted(SUBJECT_ALIASES.items(), key=lambda kv: -len(kv[0])):
        if re.search(rf"\b{re.escape(alias)}\b", cleaned):
            return canonical
    # Preserve valid custom subjects (e.g., IELTS, Piano, Vẽ) outside the common list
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


def grade_matches_levels(grade_level: str, approved_grade_levels: list[str]) -> bool:
    """Match canonical grade_level against public_tutors.approved_grade_levels."""
    target_norm = strip_accents(grade_level)
    level_tokens = [strip_accents(lv) for lv in approved_grade_levels if lv]
    if any(target_norm == tok for tok in level_tokens):
        return True

    m = re.fullmatch(r"grade_(\d+)", target_norm)
    if m:
        num = int(m.group(1))
        vn_label = f"lop {num}"
        if any(vn_label in tok for tok in level_tokens):
            return True
        if 1 <= num <= 5 and any("tieu hoc" in tok or "cap 1" in tok for tok in level_tokens):
            return True
        if 6 <= num <= 9 and any("thcs" in tok or "cap 2" in tok for tok in level_tokens):
            return True
        if 10 <= num <= 12 and any("thpt" in tok or "cap 3" in tok for tok in level_tokens):
            return True
    if target_norm == "university" and any("dai hoc" in tok or "cao dang" in tok for tok in level_tokens):
        return True
    if target_norm == "other" and any(tok in ("khac", "other") for tok in level_tokens):
        return True
    return False


def subject_matches_list(target_subject: str, approved_subjects: list[str]) -> bool:
    norm_target = strip_accents(target_subject)
    return any(
        norm_target in strip_accents(sub) or strip_accents(sub) in norm_target
        for sub in approved_subjects
        if sub
    )


def detect_unfiltered_preferences(text: str) -> bool:
    return bool(UNFILTERED_PREF_RE.search(strip_accents(text)))


def sanitize_output_text(text: str) -> str:
    cleaned = HTML_TAG_RE.sub("", text)
    cleaned = EMAIL_RE.sub("[đã ẩn email]", cleaned)
    cleaned = CCCD_12_RE.sub("[đã ẩn CCCD]", cleaned)
    cleaned = VN_PHONE_RE.sub("[đã ẩn số điện thoại]", cleaned)
    cleaned = JWT_RE.sub("[đã ẩn token]", cleaned)
    cleaned = AUTH_HEADER_RE.sub("[đã ẩn thông tin xác thực]", cleaned)
    return cleaned.strip()


class AssistantRateLimiter:
    """In-memory sliding-window rate limiter keyed by user ID or client IP."""

    def __init__(self, max_requests: int = 20, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._buckets: dict[str, deque[float]] = {}
        self._lock = Lock()

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            q = self._buckets.setdefault(key, deque())
            while q and q[0] <= cutoff:
                q.popleft()
            if len(q) >= self.max_requests:
                return False
            q.append(now)
            return True

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()
