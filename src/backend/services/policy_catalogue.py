"""Curated public policy catalogue loader and date-versioned search (Zone A)."""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, datetime
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

from schemas.ai_assistant import PolicyCitation
from services.ai_guardrails import strip_accents

VN_TZ = ZoneInfo("Asia/Ho_Chi_Minh")
POLICY_FILE_PATH = Path(__file__).resolve().parents[3] / "docs" / "policies" / "learner-public-policy-catalogue.md"

BLOCK_RE = re.compile(
    r"<!--\s*policy:start\s*-->(.*?)<!--\s*policy:body\s*-->(.*?)<!--\s*policy:end\s*-->",
    re.DOTALL,
)


@dataclass(frozen=True)
class PolicyEntry:
    id: str
    topic: str
    title: str
    source: str
    section: str
    effective_date: str
    effective_from: date | None
    effective_until: date | None
    version: str
    keywords: tuple[str, ...]
    body: str


def _parse_iso_date(raw: str) -> date | None:
    cleaned = raw.strip()
    if not cleaned:
        return None
    return date.fromisoformat(cleaned)


@lru_cache(maxsize=1)
def load_policy_entries(path: Path = POLICY_FILE_PATH) -> tuple[PolicyEntry, ...]:
    if not path.exists():
        return ()
    text = path.read_text(encoding="utf-8")
    entries: list[PolicyEntry] = []
    for meta_raw, body_raw in BLOCK_RE.findall(text):
        meta: dict[str, str] = {}
        for line in meta_raw.strip().splitlines():
            if ":" not in line:
                continue
            key, val = line.split(":", 1)
            meta[key.strip()] = val.strip()
        keywords = tuple(
            strip_accents(k.strip())
            for k in meta.get("keywords", "").split(",")
            if k.strip()
        )
        entries.append(
            PolicyEntry(
                id=meta["id"],
                topic=meta["topic"],
                title=meta["title"],
                source=meta["source"],
                section=meta["section"],
                effective_date=meta["effective_date"],
                effective_from=_parse_iso_date(meta.get("effective_from", "")),
                effective_until=_parse_iso_date(meta.get("effective_until", "")),
                version=meta.get("version", "PA4-v1"),
                keywords=keywords,
                body=body_raw.strip(),
            )
        )
    return tuple(entries)


def _is_active_on(entry: PolicyEntry, target_date: date) -> bool:
    if entry.effective_from and target_date < entry.effective_from:
        return False
    if entry.effective_until and target_date > entry.effective_until:
        return False
    return True


def current_vietnam_date() -> date:
    return datetime.now(VN_TZ).date()


def search_policy_catalogue(
    topic: str | None,
    query: str,
    as_of_date: date | None = None,
) -> list[PolicyCitation]:
    target_date = as_of_date or current_vietnam_date()
    entries = load_policy_entries()
    if not entries:
        return []

    norm_query = strip_accents(query)
    scored: list[tuple[int, PolicyEntry]] = []

    for entry in entries:
        if not _is_active_on(entry, target_date):
            continue
        score = 0
        if topic and topic != "other" and entry.topic == topic:
            score += 6
        for kw in entry.keywords:
            if kw and kw in norm_query:
                score += 2
        if strip_accents(entry.title) in norm_query:
            score += 3
        if score > 0:
            scored.append((score, entry))

    scored.sort(key=lambda item: -item[0])
    if not scored or scored[0][0] < 2:
        return []

    return [
        PolicyCitation(
            id=entry.id,
            title=entry.title,
            source=entry.source,
            section=entry.section,
            effective_date=entry.effective_date,
            version=entry.version,
            excerpt=entry.body,
        )
        for _, entry in scored[:2]
    ]
