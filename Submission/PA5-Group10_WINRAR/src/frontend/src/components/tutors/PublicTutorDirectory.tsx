"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { useAuth } from "@/context/AuthContext";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { listPublicTutors } from "@/lib/tutors/api";
import { createLatestRequestController, isAbortError } from "@/lib/tutors/requestRace";
import {
  APPLICANT_GROUP_LABELS,
  COMMON_SUBJECT_OPTIONS,
  COMMON_TEACHING_AREAS,
  COMMON_TUTOR_INSTITUTIONS,
  GRADE_LEVEL_LABELS,
  GRADE_LEVEL_OPTIONS,
  TEACHING_FORMAT_LABELS,
  formatGenderLabel,
  type GradeLevel,
  type PublicTutorSummary,
  type TeachingFormat,
} from "@/lib/tutors/types";
import {
  AREA_FILTER_OPTIONS,
  SUBJECT_OPTIONS,
  normalizeAreaName,
  normalizeSubjectName,
} from "@/lib/tuition/constants";
import { AvatarImage, tutorInitials } from "@/components/ui/AvatarImage";
import { ArrowRight, BookOpen, GraduationCap, MapPin, RotateCcw, Search, ShieldCheck } from "lucide-react";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { TutorSkeleton } from "./StatusBadge";
import "./tutor-motion.css";

// Standalone pages fill 1, 2 or 3 columns without changing offsets on resize.
export const PUBLIC_TUTORS_PAGE_SIZE = 12;
const HOME_TUTORS_PAGE_SIZE = 10;
const KEYWORD_PROMPT = "Tìm theo tên, mã số gia sư, trường học";
const SCROLL_STORAGE_KEY = "tb_tutors_scroll_state";
const EMBEDDED_SCROLL_STORAGE_KEY = "tb_home_tutors_scroll_state";

export interface PublicTutorDirectoryProps {
  embedded?: boolean;
  featured?: React.ReactNode;
}

type PublicGenderFilter = "" | "male" | "female" | "other";

interface TutorSearchFilters {
  q: string;
  subject: string;
  grade: GradeLevel | "";
  gender: PublicGenderFilter;
  school: string;
  area: string;
  format: TeachingFormat | "";
  page: number; // 1-based
}

const VALID_GRADES = new Set<string>(GRADE_LEVEL_OPTIONS.map((opt) => opt.value));
const VALID_GENDERS = new Set<string>(["male", "female", "other"]);
const VALID_FORMATS = new Set<string>(["online", "in_person"]);

const SUBJECT_FILTER_CHOICES: readonly string[] = (() => {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const raw of [...SUBJECT_OPTIONS, ...COMMON_SUBJECT_OPTIONS]) {
    const normalized = normalizeSubjectName(raw);
    const key = normalized.toLowerCase();
    if (normalized && !seen.has(key)) {
      seen.add(key);
      list.push(normalized);
    }
  }
  return list;
})();

const AREA_FILTER_CHOICES: readonly string[] = (() => {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const raw of [...AREA_FILTER_OPTIONS, ...COMMON_TEACHING_AREAS]) {
    const normalized = normalizeAreaName(raw);
    const key = normalized.toLowerCase();
    if (normalized && key !== "online" && !seen.has(key)) {
      seen.add(key);
      list.push(normalized);
    }
  }
  list.push("Online");
  return list;
})();

function normalizeAreaSelection(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  if (cleaned.toLowerCase() === "online") return "Online";
  return normalizeAreaName(cleaned);
}

function parseFiltersFromSearchParams(sp: Readonly<URLSearchParams>): TutorSearchFilters {
  const rawGrade = (sp.get("grade") || "").trim();
  const rawGender = (sp.get("gender") || "").trim();
  const rawFormat = (sp.get("format") || "").trim();
  const rawPage = Number(sp.get("page") || "1");

  return {
    q: (sp.get("q") || "").trim(),
    subject: normalizeSubjectName(sp.get("subject") || ""),
    grade: VALID_GRADES.has(rawGrade) ? (rawGrade as GradeLevel) : "",
    gender: VALID_GENDERS.has(rawGender) ? (rawGender as PublicGenderFilter) : "",
    school: (sp.get("school") || "").trim(),
    area: normalizeAreaSelection(sp.get("area") || ""),
    format: VALID_FORMATS.has(rawFormat) ? (rawFormat as TeachingFormat) : "",
    page: Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1,
  };
}

function buildSearchQuery(filters: TutorSearchFilters): string {
  const sp = new URLSearchParams();
  if (filters.q) sp.set("q", filters.q);
  if (filters.subject) sp.set("subject", filters.subject);
  if (filters.grade) sp.set("grade", filters.grade);
  if (filters.gender) sp.set("gender", filters.gender);
  if (filters.school) sp.set("school", filters.school);
  if (filters.area) sp.set("area", filters.area);
  if (filters.format) sp.set("format", filters.format);
  if (filters.page > 1) sp.set("page", String(filters.page));
  return sp.toString();
}

export function PublicTutorDirectory({ embedded = false, featured }: PublicTutorDirectoryProps = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawQuery = searchParams.toString();
  const basePath = embedded ? "/" : "/tutors";
  const pageSize = embedded ? HOME_TUTORS_PAGE_SIZE : PUBLIC_TUTORS_PAGE_SIZE;
  const scrollStorageKey = embedded ? EMBEDDED_SCROLL_STORAGE_KEY : SCROLL_STORAGE_KEY;

  const filters = useMemo(
    () => parseFiltersFromSearchParams(new URLSearchParams(rawQuery)),
    [rawQuery]
  );

  const { user, isLoading } = useAuth();
  const [prompt, setPrompt] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const extraCount = [filters.gender, filters.school, filters.area, filters.format].filter(Boolean).length;
  const [qInput, setQInput] = useState(filters.q);
  const keywordRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<PublicTutorSummary[]>([]);
  const [observedSchools, setObservedSchools] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const keywordPending = qInput.trim() !== filters.q;
  const [reloadNonce, setReloadNonce] = useState(0);
  const requestCtrlRef = useRef(createLatestRequestController());
  const latestFiltersRef = useRef<TutorSearchFilters>(filters);

  useEffect(() => {
    latestFiltersRef.current = filters;
  }, [filters]);

  useEffect(() => setQInput(filters.q), [filters.q]);

  const navigateWithFilters = (next: TutorSearchFilters) => {
    latestFiltersRef.current = next;
    const params = new URLSearchParams(rawQuery);
    Object.keys(next).forEach((key) => params.delete(key));
    new URLSearchParams(buildSearchQuery(next)).forEach((value, key) => params.set(key, value));
    const qs = params.toString();
    if (qs === rawQuery) return;
    const target = qs ? `${basePath}?${qs}` : basePath;
    router.replace(target, { scroll: false });
  };

  const updateFilter = <K extends keyof Omit<TutorSearchFilters, "page">>(
    key: K,
    value: TutorSearchFilters[K]
  ) => {
    navigateWithFilters({
      ...latestFiltersRef.current,
      [key]: value,
      page: 1,
    });
  };

  const resetFilters = () => {
    setQInput("");
    keywordRef.current?.focus();
    navigateWithFilters({
      q: "",
      subject: "",
      grade: "",
      gender: "",
      school: "",
      area: "",
      format: "",
      page: 1,
    });
  };

  useEffect(() => {
    let active = true;
    const controller = requestCtrlRef.current;
    const { requestId, signal } = controller.begin();
    setLoading(true);
    setError("");

    const run = async () => {
      try {
        const res = await listPublicTutors(
          {
            q: filters.q || undefined,
            subject: filters.subject || undefined,
            grade_level: filters.grade || undefined,
            gender: filters.gender || undefined,
            school: filters.school || undefined,
            teaching_area: filters.area || undefined,
            teaching_format: filters.format || undefined,
            limit: pageSize,
            offset: (filters.page - 1) * pageSize,
          },
          { signal }
        );
        if (!active || !controller.isCurrent(requestId)) return;
        setItems(res.items);
        setTotal(res.total);
        const batchSchools = res.items
          .map((item) => item.approved_institution?.trim())
          .filter((val): val is string => Boolean(val));
        if (batchSchools.length > 0) {
          setObservedSchools((prev) => {
            const seen = new Set(prev.map((s) => s.toLowerCase()));
            const merged = [...prev];
            for (const inst of batchSchools) {
              if (!seen.has(inst.toLowerCase())) {
                seen.add(inst.toLowerCase());
                merged.push(inst);
              }
            }
            return merged;
          });
        }
      } catch (err) {
        if (!active || isAbortError(err) || !controller.isCurrent(requestId)) return;
        setError(err instanceof Error ? err.message : "Chưa tải được danh sách gia sư.");
      } finally {
        if (active && controller.isCurrent(requestId)) {
          setLoading(false);
        }
      }
    };

    void run();

    return () => {
      active = false;
      controller.abort();
    };
  }, [filters, pageSize, reloadNonce]);

  useEffect(() => {
    if (loading || typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(scrollStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        basePath?: string;
        query?: string;
        y?: number;
        containerTop?: number;
      };
      const matchesBase = !parsed.basePath || parsed.basePath === basePath;
      if (matchesBase && parsed.query === rawQuery) {
        window.sessionStorage.removeItem(scrollStorageKey);
        if (typeof parsed.y === "number" && Number.isFinite(parsed.y) && typeof window.scrollTo === "function") {
          window.scrollTo({ top: parsed.y });
        }
      }
    } catch {
      // Ignore storage access failures cleanly
    }
  }, [basePath, embedded, loading, rawQuery, scrollStorageKey]);

  const schoolOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of [...observedSchools, ...COMMON_TUTOR_INSTITUTIONS, filters.school]) {
      const cleaned = raw.trim();
      const key = cleaned.toLowerCase();
      if (cleaned && !seen.has(key)) {
        seen.add(key);
        list.push(cleaned);
      }
    }
    return list.sort((a, b) => a.localeCompare(b, "vi"));
  }, [filters.school, observedSchools]);

  const activeChips = useMemo(() => {
    const chips: Array<{ key: keyof Omit<TutorSearchFilters, "page">; label: string }> = [];
    if (filters.q) chips.push({ key: "q", label: `Từ khóa: ${filters.q}` });
    if (filters.subject) chips.push({ key: "subject", label: `Môn học: ${filters.subject}` });
    if (filters.grade) {
      chips.push({ key: "grade", label: `Trình độ: ${GRADE_LEVEL_LABELS[filters.grade]}` });
    }
    if (filters.gender) {
      chips.push({ key: "gender", label: `Giới tính: ${formatGenderLabel(filters.gender)}` });
    }
    if (filters.school) chips.push({ key: "school", label: `Trường: ${filters.school}` });
    if (filters.area) chips.push({ key: "area", label: `Khu vực: ${filters.area}` });
    if (filters.format) {
      chips.push({ key: "format", label: `Hình thức: ${TEACHING_FORMAT_LABELS[filters.format]}` });
    }
    return chips;
  }, [filters]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const saveScrollPosition = () => {
    if (typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(
        scrollStorageKey,
        JSON.stringify({
          basePath,
          query: rawQuery,
          y: window.scrollY || 0,
        })
      );
    } catch {
      // Ignore storage access failures cleanly
    }
  };

  const detailHrefFor = (profileId: string): string => {
    const returnTarget = embedded
      ? rawQuery
        ? `/?${rawQuery}#tutor-search`
        : "/#tutor-search"
      : rawQuery
      ? `/tutors?${rawQuery}`
      : "/tutors";
    return `/tutors/${encodeURIComponent(profileId)}?returnTo=${encodeURIComponent(returnTarget)}`;
  };

  const directoryContent = (
    <div className={embedded ? "tb-directory tutor-view-fade" : "py-4 sm:py-5 space-y-4 tutor-view-fade"}>
      {!embedded && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-[var(--ink)]">
              Tìm gia sư
            </h1>
            <p className="text-[14px] text-[var(--muted)] mt-0.5">
              Tìm người dạy đã được xác minh phù hợp với mục tiêu và lịch học của bạn.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {prompt && !isLoading && !user && (
              <SignInRequired action="đăng yêu cầu học" next="/requests/new" onClose={() => setPrompt(false)} />
            )}
            <Link href="/requests/new" className="shared-button tutor-btn-press whitespace-nowrap"
              onClick={(event) => {
                if (user || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                setPrompt(true);
              }}
            >
              Đăng yêu cầu học
            </Link>
          </div>
        </div>
      )}

      <section
        aria-label="Bộ lọc gia sư"
        className="tb-finder rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3.5 sm:p-4 space-y-3 shadow-xs"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateFilter("q", qInput.trim());
          }}
          className="flex flex-col sm:flex-row sm:items-end gap-2.5"
        >
          <div className="tb-keyword-field flex-1 min-w-0">
            <label htmlFor="tutor-keyword" className="tb-keyword-label text-sm">{KEYWORD_PROMPT}</label>
            <div className="flex items-center gap-2 rounded-lg border border-[var(--line)] px-3 bg-[var(--surface)] focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[var(--accent)]">
              <Search size={16} className="text-[var(--muted)] shrink-0" aria-hidden="true" />
              <input
                type="search"
                id="tutor-keyword"
                ref={keywordRef}
                aria-describedby={keywordPending ? "tutor-search-pending" : undefined}
                value={qInput}
                onChange={(e) => setQInput(e.target.value)}
                placeholder={KEYWORD_PROMPT}
                className="min-w-0 w-full min-h-[44px] md:min-h-[38px] bg-transparent text-base md:text-sm outline-none text-[var(--ink)]"
              />
            </div>
          </div>
          <button type="submit" className="shared-button tutor-btn-press px-5">
            Tìm kiếm
          </button>
        </form>
        {keywordPending && (
          <p id="tutor-search-pending" role="status" className="text-sm text-muted">
            Từ khóa chưa áp dụng. Nhấn Enter hoặc Tìm kiếm để cập nhật kết quả.
          </p>
        )}

        <div className="grid grid-cols-1 items-end gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1 min-w-0">
            <label htmlFor="tutor-filter-subject" className="block text-[14px] font-bold text-[var(--ink)]">
              Môn học
            </label>
            <FilterSelect
              id="tutor-filter-subject"
              aria-label="Lọc theo môn học"
              value={filters.subject}
              onChange={(e) => updateFilter("subject", e.target.value)}
            >
              <option value="">Tất cả môn học</option>
              {SUBJECT_FILTER_CHOICES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </FilterSelect>
          </div>

          <div className="space-y-1 min-w-0">
            <label htmlFor="tutor-filter-grade" className="block text-[14px] font-bold text-[var(--ink)]">
              Trình độ / Lớp
            </label>
            <FilterSelect
              id="tutor-filter-grade"
              aria-label="Lọc theo trình độ"
              value={filters.grade}
              onChange={(e) => updateFilter("grade", e.target.value as GradeLevel | "")}
            >
              <option value="">Tất cả trình độ</option>
              {GRADE_LEVEL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </FilterSelect>
          </div>

          <div className="sm:hidden">
            <button type="button" aria-expanded={expanded} aria-controls="tutor-extra-filters"
              className="shared-button secondary w-full" onClick={() => setExpanded(!expanded)}>
              {expanded ? "Thu gọn" : "Bộ lọc khác"}{extraCount > 0 ? ` (${extraCount})` : ""}
            </button>
          </div>
          <div id="tutor-extra-filters" className={expanded ? "contents" : "hidden sm:contents"}>
            <div className="space-y-1 min-w-0">
              <label htmlFor="tutor-filter-gender" className="block text-[14px] font-bold text-[var(--ink)]">
                Giới tính
              </label>
              <FilterSelect
                id="tutor-filter-gender"
                aria-label="Lọc theo giới tính"
                value={filters.gender}
                onChange={(e) => updateFilter("gender", e.target.value as PublicGenderFilter)}
              >
                <option value="">Tất cả giới tính</option>
                <option value="male">Nam</option>
                <option value="female">Nữ</option>
                <option value="other">Khác</option>
              </FilterSelect>
            </div>

            <div className="space-y-1 min-w-0">
              <label htmlFor="tutor-filter-school" className="block text-[14px] font-bold text-[var(--ink)] xl:whitespace-nowrap">
                Trường đào tạo
              </label>
              <FilterSelect
                id="tutor-filter-school"
                aria-label="Lọc theo trường"
                value={filters.school}
                onChange={(e) => updateFilter("school", e.target.value)}
              >
                <option value="">Tất cả trường</option>
                {schoolOptions.map((inst) => (
                  <option key={inst} value={inst}>
                    {inst}
                  </option>
                ))}
              </FilterSelect>
            </div>

            <div className="space-y-1 min-w-0">
              <label htmlFor="tutor-filter-area" className="block text-[14px] font-bold text-[var(--ink)]">
                Khu vực
              </label>
              <FilterSelect
                id="tutor-filter-area"
                aria-label="Lọc theo khu vực"
                value={filters.area}
                onChange={(e) => updateFilter("area", e.target.value)}
              >
                <option value="">Tất cả khu vực</option>
                {AREA_FILTER_CHOICES.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </FilterSelect>
            </div>

            <div className="space-y-1 min-w-0">
              <label htmlFor="tutor-filter-format" className="block text-[14px] font-bold text-[var(--ink)]">
                Hình thức dạy
              </label>
              <FilterSelect
                id="tutor-filter-format"
                aria-label="Lọc theo hình thức dạy"
                value={filters.format}
                onChange={(e) => updateFilter("format", e.target.value as TeachingFormat | "")}
              >
                <option value="">Mọi hình thức</option>
                <option value="online">Học trực tuyến (Online)</option>
                <option value="in_person">Dạy trực tiếp</option>
              </FilterSelect>
            </div>
          </div>
        </div>

        {activeChips.length > 0 && (
          <div className="tb-applied-filters" role="group" aria-label="Bộ lọc đang áp dụng">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                aria-label={`Bỏ lọc ${chip.label}`}
                onClick={() => {
                  if (chip.key === "q") setQInput("");
                  updateFilter(chip.key, "");
                }}
                className="tb-tab-btn inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--soft)] px-3 py-1 text-[14px] font-normal text-[var(--ink)] hover:opacity-85 cursor-pointer"
              >
                <span className="min-w-0 text-left [overflow-wrap:anywhere]">{chip.label}</span>
                <span aria-hidden="true">×</span>
              </button>
            ))}
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="tb-clear-filters"
            >
              <RotateCcw size={14} aria-hidden="true" />
              Đặt lại bộ lọc
            </button>
          </div>
        )}
      </section>

      {featured}

      <section className="tb-directory-results min-w-0 space-y-3">
        {(!embedded || activeChips.length > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-bold text-[var(--ink)]">Gia sư phù hợp</h2>
            <span role="status" aria-live="polite" className="text-[14px] font-semibold text-[var(--muted)] tb-tabular">
              {!loading && !error ? `${total} kết quả` : null}
            </span>
          </div>
        )}

        {loading ? (
          <div
            className={embedded ? "grid gap-4 sm:grid-cols-2" : "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"}
            role="status"
            aria-label="Đang tải danh sách gia sư"
          >
            <TutorSkeleton className="h-52 w-full" />
            <TutorSkeleton className="h-52 w-full" />
            <TutorSkeleton className="h-52 w-full" />
          </div>
        ) : error ? (
          <div role="alert" className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 space-y-2.5">
            <p className="text-[15px] text-[var(--error)]">{error}</p>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="shared-button tutor-btn-press"
            >
              Thử lại
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 text-center space-y-2.5">
            <p className="text-base font-bold text-[var(--ink)]">
              {activeChips.length || filters.page > 1 ? "Không tìm thấy gia sư phù hợp" : "Chưa có gia sư công khai"}
            </p>
            <p className="text-[14px] text-[var(--muted)]">
              {activeChips.length || filters.page > 1
                ? "Thử bỏ bớt tiêu chí hoặc đặt lại bộ lọc. Các lựa chọn phía trên vẫn được giữ để bạn điều chỉnh."
                : "Bạn có thể quay lại sau để xem các hồ sơ mới."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {filters.page > 1 && (
                <button
                  type="button"
                  onClick={() => navigateWithFilters({ ...filters, page: Math.max(1, filters.page - 1) })}
                  className="shared-button secondary tutor-btn-press"
                >
                  Trang trước
                </button>
              )}
              {activeChips.length > 0 && (
                <button
                  type="button"
                  onClick={() => keywordRef.current?.focus()}
                  className="shared-button secondary tutor-btn-press"
                >
                  Điều chỉnh bộ lọc
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className={embedded ? "grid gap-4 sm:grid-cols-2 tb-stagger-grid" : "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 tb-stagger-grid"}>
              {items.map((tutor) => {
                const subjectsLabel = tutor.approved_subjects.join(", ");
                const gradesLabel = tutor.approved_grade_levels
                  .map((g) => GRADE_LEVEL_LABELS[g] || g)
                  .join(", ");
                const locationParts = [
                  tutor.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f]).join(" · "),
                  tutor.teaching_areas.length > 0 ? tutor.teaching_areas.join(", ") : "",
                ].filter(Boolean);
                const locationLabel = locationParts.join(" · ");

                return (
                  <article
                    key={tutor.profile_id}
                    data-testid="tutor-directory-card"
                    className="tutor-card-interactive flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3.5 shadow-xs min-w-0"
                  >
                    <div className="space-y-2.5 min-w-0">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="tb-avatar-zoom w-[52px] aspect-[3/4] shrink-0 overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--soft)] grid place-items-center text-sm font-bold text-[var(--accent)]">
                          <AvatarImage
                            src={tutor.tutor_avatar_url || tutor.avatar_url}
                            alt=""
                            fallback={tutorInitials(tutor.display_name)}
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <h3
                            className="text-base font-bold leading-snug text-[var(--ink)] [overflow-wrap:anywhere]"
                            title={tutor.display_name}
                          >
                            {tutor.display_name?.trim() || "Gia sư đã xác minh"}
                          </h3>
                          {tutor.tutor_code && (
                            <p className="text-sm font-bold text-[var(--accent)] leading-snug tb-tabular">
                              Mã số: {tutor.tutor_code}
                            </p>
                          )}
                          <p
                            className="text-sm text-[var(--muted)] [overflow-wrap:anywhere] leading-snug"
                            title={tutor.approved_institution}
                          >
                            {tutor.approved_institution}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1 border-t border-[var(--line)] pt-2 text-sm leading-snug text-[var(--ink)]">
                        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span className="inline-flex items-center gap-1 font-bold text-[var(--success)]">
                            <ShieldCheck size={14} aria-hidden="true" />
                            <span>{APPLICANT_GROUP_LABELS[tutor.approved_applicant_group]}</span>
                          </span>
                          <span className="text-[var(--muted)]">
                            · Giới tính: {formatGenderLabel(tutor.approved_gender)}
                          </span>
                        </p>

                        <p className="flex items-start gap-1.5">
                          <BookOpen size={14} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                          <span className="min-w-0 [overflow-wrap:anywhere]" title={subjectsLabel}>
                            <strong className="font-semibold text-[var(--muted)]">Môn dạy: </strong>
                            <strong className="font-bold text-[var(--ink)]">{subjectsLabel}</strong>
                          </span>
                        </p>

                        <p className="flex items-start gap-1.5">
                          <GraduationCap size={14} className="mt-0.5 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                          <span className="min-w-0 [overflow-wrap:anywhere]" title={gradesLabel}>
                            <strong className="font-semibold text-[var(--muted)]">Nhận dạy: </strong>
                            {gradesLabel}
                          </span>
                        </p>

                        <p className="flex items-start gap-1.5">
                          <MapPin size={14} className="mt-0.5 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                          <span className="min-w-0 [overflow-wrap:anywhere]" title={locationLabel}>
                            <strong className="font-semibold text-[var(--muted)]">Khu vực: </strong>
                            {locationLabel}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-2.5 min-w-0">
                      <span className="min-w-0 flex-auto text-sm text-[var(--muted)] flex flex-wrap items-center gap-1.5 tb-tabular">
                        {tutor.rating_count && tutor.rating_count > 0 && tutor.rating_avg != null ? (
                          <>
                            <strong className="text-[#996600]">
                              ★ {Number(tutor.rating_avg).toFixed(1)}
                            </strong>
                            <span>({tutor.rating_count} đánh giá)</span>
                            {tutor.is_featured_tutor && (
                              <span className="inline-flex items-center rounded-full border border-[#e6c15c] bg-[#fff5d6] px-2 py-0.5 text-sm font-bold text-[#734b00]">
                                Nổi bật
                              </span>
                            )}
                          </>
                        ) : (
                          "Chưa có đánh giá xác thực"
                        )}
                      </span>
                      <Link
                        href={detailHrefFor(tutor.profile_id)}
                        onClick={saveScrollPosition}
                        className="shared-button secondary tutor-btn-press tb-arrow-nudge shrink-0 px-3 py-1.5"
                      >
                        Xem hồ sơ
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            {(filters.page > 1 || totalPages > 1) && (
              <nav
                aria-label="Phân trang danh sách gia sư"
                className="flex flex-wrap items-center justify-between gap-3 pt-1"
              >
                <button
                  type="button"
                  disabled={filters.page <= 1}
                  onClick={() => navigateWithFilters({ ...filters, page: Math.max(1, filters.page - 1) })}
                  className="shared-button secondary tutor-btn-press"
                >
                  Trang trước
                </button>
                <span className="text-[14px] text-[var(--muted)] tb-tabular">
                  Trang {filters.page} / {totalPages} ({total} gia sư)
                </span>
                <button
                  type="button"
                  disabled={filters.page >= totalPages}
                  onClick={() => navigateWithFilters({ ...filters, page: filters.page + 1 })}
                  className="shared-button secondary tutor-btn-press"
                >
                  Trang sau
                </button>
              </nav>
            )}
          </div>
        )}
      </section>
    </div>
  );

  if (!embedded) {
    return directoryContent;
  }

  return (
    <div
      id="tutor-search"
      data-testid="home-tutor-directory"
      className="min-w-0 w-full"
    >
      {directoryContent}
    </div>
  );
}
