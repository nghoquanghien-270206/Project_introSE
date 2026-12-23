"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Banknote,
  BookOpen,
  CalendarDays,
  Clock,
  GraduationCap,
  MapPin,
  Pin,
  RotateCcw,
  Search,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { useAuth } from "@/context/AuthContext";
import { fetchPublicClasses, TuitionApiError } from "@/lib/tuition/api";
import {
  buildPublicClassQueryKey,
  clearPublicClassCache,
  getPublicClassCacheMutationEpoch,
  isSafePublicClassSummary,
  readPublicClassCache,
  reconcilePublicClassCacheViewer,
  writePublicClassCache,
} from "@/lib/tuition/publicClassCache";
import {
  AREA_FILTER_OPTIONS,
  GRADE_LABEL_BY_VALUE,
  GRADE_OPTIONS,
  SUBJECT_OPTIONS,
  TUITION_STATUS_META,
  type GradeLevel,
  type PriceUnit,
  type PublicClassSummary,
  type ScheduleType,
} from "@/lib/tuition/constants";
import {
  formatDurationMinutes,
  formatPublicClassLocation,
  formatScheduleSummary,
  formatTuitionRate,
  formatVnd,
} from "@/lib/tuition/formatters";
import { calculateFourWeekMonthlyTuition } from "@/lib/tuition/monthlyIncome";

export interface PublicClassBoardProps {
  embedded?: boolean;
  showMonthlyIncome?: boolean;
}

type SalaryRangeKey = "" | "under_200" | "200_300" | "300_400" | "over_400";

const CLASS_FILTER_STYLE = "w-full min-h-[44px] md:min-h-[38px] rounded-lg border border-line bg-surface px-2.5 py-1.5 text-base md:text-sm text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";

const SALARY_RANGE_OPTIONS: ReadonlyArray<{
  value: SalaryRangeKey;
  label: string;
  minBudget?: number;
  maxBudget?: number;
}> = [
  { value: "", label: "Học phí/buổi" },
  { value: "under_200", label: "Dưới 200.000 ₫/buổi", maxBudget: 199999 },
  { value: "200_300", label: "200.000–300.000 ₫/buổi", minBudget: 200000, maxBudget: 300000 },
  { value: "300_400", label: "300.000–400.000 ₫/buổi", minBudget: 300000, maxBudget: 400000 },
  { value: "over_400", label: "Trên 400.000 ₫/buổi", minBudget: 400001 },
];

interface FilterState {
  subject: string;
  grade: GradeLevel | "";
  area: string;
  scheduleType: ScheduleType | "";
  salaryRange: SalaryRangeKey;
}

const INITIAL_FILTERS: FilterState = {
  subject: "",
  grade: "",
  area: "",
  scheduleType: "",
  salaryRange: "",
};

const VALID_SALARY_KEYS = new Set<SalaryRangeKey>([
  "",
  "under_200",
  "200_300",
  "300_400",
  "over_400",
]);

function getBoardParamKeys(embedded: boolean) {
  return embedded
    ? {
        subject: "c_subject",
        grade: "c_grade",
        area: "c_area",
        scheduleType: "c_schedule_type",
        salaryRange: "c_salary_range",
        page: "c_page",
      }
    : {
        subject: "subject",
        grade: "grade",
        area: "area",
        scheduleType: "schedule_type",
        salaryRange: "salary_range",
        page: "page",
      };
}

function readFiltersFromSearchParams(
  params: { get: (key: string) => string | null },
  embedded: boolean,
): FilterState {
  const keys = getBoardParamKeys(embedded);
  const rawGrade = (params.get(keys.grade) || "") as GradeLevel | "";
  const validGrade = GRADE_OPTIONS.some((g) => g.value === rawGrade) ? rawGrade : "";
  const rawSchedule = params.get(keys.scheduleType) || "";
  const validSchedule: ScheduleType | "" =
    rawSchedule === "fixed" || rawSchedule === "flexible" ? rawSchedule : "";
  const rawSalary = (params.get(keys.salaryRange) || "") as SalaryRangeKey;
  const validSalary = VALID_SALARY_KEYS.has(rawSalary) ? rawSalary : "";
  return {
    subject: params.get(keys.subject) || "",
    grade: validGrade,
    area: params.get(keys.area) || "",
    scheduleType: validSchedule,
    salaryRange: validSalary,
  };
}

function readPageFromSearchParams(
  params: { get: (key: string) => string | null },
  embedded: boolean,
): number {
  const keys = getBoardParamKeys(embedded);
  const raw = Number(params.get(keys.page) || "1");
  return Number.isInteger(raw) && raw >= 1 ? raw : 1;
}

function formatDirectDeadlineLabel(iso: string | null | undefined): string {
  if (!iso) return "Còn 7 ngày phản hồi";
  const diffMs = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return "Sắp hết hạn phản hồi";
  const days = Math.max(1, Math.ceil(diffMs / 86_400_000));
  return `Còn ${days} ngày phản hồi`;
}

interface BoardState {
  scopeKey: string;
  queryKey: string;
  items: PublicClassSummary[];
  total: number;
  loading: boolean;
  refreshing: boolean;
  error: string;
  mutationEpoch: number;
}

function ClassBoardContent({
  embedded = false,
  showMonthlyIncome = true,
}: PublicClassBoardProps) {
  const { user, profile, mode, isAdmin, isLoading: authLoading } = useAuth();
  const viewerId = user?.id || profile?.id || "guest";
  const viewerRole = isAdmin ? "admin" : (mode || "learner");
  const authViewerKey = `${viewerId}:${viewerRole}`;
  const router = useRouter();
  const pathname = usePathname() || (embedded ? "/" : "/classes");
  const searchParams = useSearchParams();
  const rawSearchParams = searchParams.toString();
  const pageSizeParam = Number(searchParams.get("page_size") || "12");
  const pageSize =
    Number.isInteger(pageSizeParam) && pageSizeParam >= 1 && pageSizeParam <= 50
      ? pageSizeParam
      : 12;

  const [filters, setFilters] = useState<FilterState>(() =>
    readFiltersFromSearchParams(searchParams, embedded),
  );
  const [expanded, setExpanded] = useState(false);
  const secondaryCount = [filters.area, filters.scheduleType, filters.salaryRange].filter(Boolean).length;
  const [page, setPage] = useState(() => readPageFromSearchParams(searchParams, embedded));
  const queryKey = useMemo(
    () => buildPublicClassQueryKey(filters, page, pageSize),
    [filters, page, pageSize],
  );
  const [boardState, setBoardState] = useState<BoardState>(() => ({
    scopeKey: "",
    queryKey: "",
    items: [],
    total: 0,
    loading: true,
    refreshing: false,
    error: "",
    mutationEpoch: getPublicClassCacheMutationEpoch(),
  }));

  const isActiveScope =
    !authLoading &&
    boardState.scopeKey === authViewerKey &&
    boardState.queryKey === queryKey;
  const items = isActiveScope ? boardState.items : [];
  const total = isActiveScope ? boardState.total : 0;
  const loading = authLoading || !isActiveScope ? true : boardState.loading;
  const refreshing = isActiveScope ? boardState.refreshing : false;
  const error = isActiveScope ? boardState.error : "";

  const requestSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightTargetRef = useRef<string | null>(null);
  const restoredScrollRef = useRef(false);
  const prevSearchParamsRef = useRef(rawSearchParams);
  const prevResolvedViewerRef = useRef<string | null>(null);
  const boardStateRef = useRef(boardState);
  boardStateRef.current = boardState;
  const activeTargetRef = useRef({
    scopeKey: authViewerKey,
    queryKey,
    authLoading,
  });
  activeTargetRef.current = {
    scopeKey: authViewerKey,
    queryKey,
    authLoading,
  };
  const scrollStorageKey = `tb:class-board-scroll:${embedded ? "home" : "classes"}`;

  useEffect(() => {
    if (prevSearchParamsRef.current === rawSearchParams) return;
    prevSearchParamsRef.current = rawSearchParams;
    const urlParams = new URLSearchParams(rawSearchParams);
    const urlFilters = readFiltersFromSearchParams(urlParams, embedded);
    const urlPage = readPageFromSearchParams(urlParams, embedded);
    setFilters((prev) =>
      prev.subject === urlFilters.subject &&
      prev.grade === urlFilters.grade &&
      prev.area === urlFilters.area &&
      prev.scheduleType === urlFilters.scheduleType &&
      prev.salaryRange === urlFilters.salaryRange
        ? prev
        : urlFilters,
    );
    setPage((prev) => (prev === urlPage ? prev : urlPage));
  }, [embedded, rawSearchParams]);

  const syncUrlParams = useCallback(
    (nextFilters: FilterState, nextPage: number) => {
      const keys = getBoardParamKeys(embedded);
      const nextParams = new URLSearchParams(rawSearchParams);
      if (nextFilters.subject) nextParams.set(keys.subject, nextFilters.subject);
      else nextParams.delete(keys.subject);
      if (nextFilters.grade) nextParams.set(keys.grade, nextFilters.grade);
      else nextParams.delete(keys.grade);
      if (nextFilters.area) nextParams.set(keys.area, nextFilters.area);
      else nextParams.delete(keys.area);
      if (nextFilters.scheduleType) nextParams.set(keys.scheduleType, nextFilters.scheduleType);
      else nextParams.delete(keys.scheduleType);
      if (nextFilters.salaryRange) nextParams.set(keys.salaryRange, nextFilters.salaryRange);
      else nextParams.delete(keys.salaryRange);
      if (nextPage > 1) nextParams.set(keys.page, String(nextPage));
      else nextParams.delete(keys.page);

      const queryString = nextParams.toString();
      const targetHref = queryString ? `${pathname}?${queryString}` : pathname;
      (router as { replace?: (url: string, opts?: { scroll?: boolean }) => void } | null)?.replace?.(
        targetHref,
        { scroll: false },
      );
    },
    [embedded, pathname, rawSearchParams, router],
  );

  const loadClasses = useCallback(
    async function fetchBoard(options: { background?: boolean } = {}): Promise<void> {
      if (activeTargetRef.current.authLoading) return;

      const targetScopeKey = authViewerKey;
      const targetQueryKey = queryKey;
      const targetKey = `${targetScopeKey}::${targetQueryKey}`;
      const cacheScope = {
        viewer: viewerId,
        role: viewerRole,
        filters,
        page,
        pageSize,
      };

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      inFlightTargetRef.current = targetKey;
      const seq = ++requestSeqRef.current;

      const epochNow = getPublicClassCacheMutationEpoch();
      const currentBoard = boardStateRef.current;
      const sameBoardInMemory =
        currentBoard.scopeKey === targetScopeKey &&
        currentBoard.queryKey === targetQueryKey;
      const mutationOccurred = sameBoardInMemory && currentBoard.mutationEpoch !== epochNow;

      let nextState: BoardState | null = null;
      let strippedToEmpty = false;
      if (options.background && sameBoardInMemory && !mutationOccurred && !currentBoard.loading) {
        const candidateItems = currentBoard.items.filter(isSafePublicClassSummary);
        const removedPrivate = currentBoard.items.length - candidateItems.length;
        strippedToEmpty = removedPrivate > 0 && candidateItems.length === 0;
        if (candidateItems.length > 0 || (currentBoard.items.length === 0 && !currentBoard.error)) {
          nextState = {
            scopeKey: targetScopeKey,
            queryKey: targetQueryKey,
            items: candidateItems,
            total:
              removedPrivate > 0
                ? Math.max(candidateItems.length, currentBoard.total - removedPrivate)
                : currentBoard.total,
            loading: false,
            refreshing: true,
            error: "",
            mutationEpoch: epochNow,
          };
        }
      }

      if (!nextState) {
        const cached = readPublicClassCache(cacheScope);
        if (cached && !(strippedToEmpty && cached.items.length === 0)) {
          nextState = {
            scopeKey: targetScopeKey,
            queryKey: targetQueryKey,
            items: cached.items,
            total: cached.total,
            loading: false,
            refreshing: true,
            error: "",
            mutationEpoch: epochNow,
          };
        } else {
          nextState = {
            scopeKey: targetScopeKey,
            queryKey: targetQueryKey,
            items: [],
            total: 0,
            loading: true,
            refreshing: false,
            error: "",
            mutationEpoch: epochNow,
          };
        }
      }

      setBoardState(nextState);

      const selectedSalary = SALARY_RANGE_OPTIONS.find((opt) => opt.value === filters.salaryRange);
      const effectivePriceUnit: PriceUnit | "" = filters.salaryRange ? "session" : "";

      try {
        const result = await fetchPublicClasses(
          {
            subject: filters.subject || undefined,
            grade: filters.grade,
            area: filters.area || undefined,
            schedule_type: filters.scheduleType,
            price_unit: effectivePriceUnit,
            min_budget_vnd: selectedSalary?.minBudget,
            max_budget_vnd: selectedSalary?.maxBudget,
            page,
            page_size: pageSize,
          },
          { signal: controller.signal },
        );
        const currentTarget = activeTargetRef.current;
        if (
          seq !== requestSeqRef.current ||
          controller.signal.aborted ||
          currentTarget.authLoading ||
          currentTarget.scopeKey !== targetScopeKey ||
          currentTarget.queryKey !== targetQueryKey ||
          getPublicClassCacheMutationEpoch() !== epochNow
        ) {
          return;
        }
        writePublicClassCache(cacheScope, result);
        setBoardState({
          scopeKey: targetScopeKey,
          queryKey: targetQueryKey,
          items: result.items,
          total: result.total,
          loading: false,
          refreshing: false,
          error: "",
          mutationEpoch: getPublicClassCacheMutationEpoch(),
        });
      } catch (err) {
        if ((err instanceof DOMException && err.name === "AbortError") || controller.signal.aborted) {
          return;
        }
        const currentTarget = activeTargetRef.current;
        if (
          seq !== requestSeqRef.current ||
          currentTarget.authLoading ||
          currentTarget.scopeKey !== targetScopeKey ||
          currentTarget.queryKey !== targetQueryKey ||
          getPublicClassCacheMutationEpoch() !== epochNow
        ) {
          return;
        }
        const message =
          err instanceof TuitionApiError
            ? err.message
            : "Không tải được bảng tin lớp học. Vui lòng thử lại.";
        setBoardState((prev) => {
          const sameScope = prev.scopeKey === targetScopeKey && prev.queryKey === targetQueryKey;
          const retainedSafe = sameScope ? prev.items.filter(isSafePublicClassSummary) : [];
          if (retainedSafe.length > 0) {
            const removedPrivate = prev.items.length - retainedSafe.length;
            return {
              ...prev,
              items: retainedSafe,
              total:
                removedPrivate > 0
                  ? Math.max(retainedSafe.length, prev.total - removedPrivate)
                  : prev.total,
              loading: false,
              refreshing: false,
              error: message,
            };
          }
          return {
            scopeKey: targetScopeKey,
            queryKey: targetQueryKey,
            items: [],
            total: 0,
            loading: false,
            refreshing: false,
            error: message,
            mutationEpoch: getPublicClassCacheMutationEpoch(),
          };
        });
      } finally {
        if (inFlightTargetRef.current === targetKey && seq === requestSeqRef.current) {
          inFlightTargetRef.current = null;
          if (!controller.signal.aborted && getPublicClassCacheMutationEpoch() !== epochNow) {
            void fetchBoard();
          }
        }
      }
    },
    [authViewerKey, filters, page, pageSize, queryKey, viewerId, viewerRole],
  );

  useEffect(() => {
    if (authLoading) {
      abortControllerRef.current?.abort();
      inFlightTargetRef.current = null;
      requestSeqRef.current += 1;
      return;
    }
    const prevViewer = prevResolvedViewerRef.current;
    if (prevViewer !== null && prevViewer !== viewerId) {
      clearPublicClassCache();
      if (typeof window !== "undefined") {
        try {
          window.sessionStorage.removeItem(scrollStorageKey);
        } catch {
          // Ignore storage failures
        }
      }
    } else {
      reconcilePublicClassCacheViewer(viewerId);
    }
    prevResolvedViewerRef.current = viewerId;
    void loadClasses();
  }, [authLoading, authViewerKey, loadClasses, scrollStorageKey, viewerId]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;

    const handleRevalidate = (force = false) => {
      if (activeTargetRef.current.authLoading) return;
      if (document.visibilityState === "hidden") return;
      const targetKey = `${activeTargetRef.current.scopeKey}::${activeTargetRef.current.queryKey}`;
      if (!force && inFlightTargetRef.current === targetKey) return;
      void loadClasses({ background: true });
    };

    const onFocus = () => handleRevalidate(false);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        handleRevalidate(false);
      }
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        handleRevalidate(true);
      }
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pageshow", onPageShow);

    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [loadClasses]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      inFlightTargetRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (loading || restoredScrollRef.current || typeof window === "undefined") return;
    restoredScrollRef.current = true;
    try {
      const raw = window.sessionStorage.getItem(scrollStorageKey);
      if (!raw) return;
      window.sessionStorage.removeItem(scrollStorageKey);
      const y = Number(raw);
      if (Number.isFinite(y) && y > 0 && typeof window.scrollTo === "function") {
        window.requestAnimationFrame(() => {
          window.scrollTo({ top: y, behavior: "auto" });
        });
      }
    } catch {
      // Ignore storage failures in restricted browser environments
    }
  }, [loading, scrollStorageKey]);

  const currentBoardReturnTo = useMemo(() => {
    const keys = getBoardParamKeys(embedded);
    const params = new URLSearchParams();
    if (filters.subject) params.set(keys.subject, filters.subject);
    if (filters.grade) params.set(keys.grade, filters.grade);
    if (filters.area) params.set(keys.area, filters.area);
    if (filters.scheduleType) params.set(keys.scheduleType, filters.scheduleType);
    if (filters.salaryRange) params.set(keys.salaryRange, filters.salaryRange);
    if (page > 1) params.set(keys.page, String(page));
    if (pageSize !== 12) params.set("page_size", String(pageSize));
    const q = params.toString();
    const base = embedded ? "/" : pathname || "/classes";
    return `${base}${q ? `?${q}` : ""}${embedded ? "#market" : ""}`;
  }, [embedded, filters, page, pageSize, pathname]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const activeChips = useMemo(() => {
    const chips: Array<{ key: keyof FilterState; label: string }> = [];
    if (filters.subject) chips.push({ key: "subject", label: `Môn học: ${filters.subject}` });
    if (filters.grade) {
      chips.push({ key: "grade", label: `Trình độ: ${GRADE_LABEL_BY_VALUE[filters.grade]}` });
    }
    if (filters.area) chips.push({ key: "area", label: `Khu vực: ${filters.area}` });
    if (filters.scheduleType) {
      chips.push({
        key: "scheduleType",
        label: `Loại lịch: ${filters.scheduleType === "fixed" ? "Lịch cố định" : "Lịch sắp xếp"}`,
      });
    }
    if (filters.salaryRange) {
      const salaryLabel =
        SALARY_RANGE_OPTIONS.find((opt) => opt.value === filters.salaryRange)?.label || "";
      if (salaryLabel) {
        chips.push({ key: "salaryRange", label: salaryLabel });
      }
    }
    return chips;
  }, [filters]);

  const applyFilters = (nextFilters: FilterState) => {
    setPage(1);
    setFilters(nextFilters);
    syncUrlParams(nextFilters, 1);
  };

  const updateFilter = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    applyFilters({ ...filters, [key]: value });
  };

  const resetFilters = () => {
    if (embedded) document.getElementById("class-filter-subject")?.focus();
    applyFilters(INITIAL_FILTERS);
  };

  const changePage = (nextPage: number) => {
    setPage(nextPage);
    syncUrlParams(filters, nextPage);
  };

  return (
    <div
      className={
        embedded
          ? "w-full space-y-4"
          : "w-full py-4 sm:py-5 space-y-4"
      }
    >
      {!embedded && (
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
            Bảng tin lớp
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            Tìm lớp học phù hợp với chuyên môn và thời gian của bạn. Thông tin địa chỉ riêng tư không được công khai tại đây.
          </p>
        </div>
      )}

      <section
        role={embedded ? "search" : undefined}
        aria-label={embedded ? "Tìm lớp dạy" : "Bộ lọc lớp học"}
        className="tb-finder rounded-xl border border-line bg-surface p-3.5 sm:p-4 shadow-xs space-y-3"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="min-w-0 space-y-1">
            <label htmlFor="class-filter-subject" className="block text-sm font-bold text-ink">
              Môn học
            </label>
            <FilterSelect
              id="class-filter-subject"
              value={filters.subject}
              onChange={(e) => updateFilter("subject", e.target.value)}
              className={CLASS_FILTER_STYLE}
            >
              <option value="">Tất cả môn học</option>
              {SUBJECT_OPTIONS.map((subject) => (
                <option key={subject} value={subject}>
                  {subject}
                </option>
              ))}
            </FilterSelect>
          </div>

          <div className="min-w-0 space-y-1">
            <label htmlFor="class-filter-grade" className="block text-sm font-bold text-ink">
              Trình độ / Lớp
            </label>
            <FilterSelect
              id="class-filter-grade"
              value={filters.grade}
              onChange={(e) => updateFilter("grade", e.target.value as GradeLevel | "")}
              className={CLASS_FILTER_STYLE}
            >
              <option value="">Tất cả trình độ</option>
              {GRADE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </FilterSelect>
          </div>

          <div className="sm:hidden">
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls="class-secondary-filters"
              onClick={() => setExpanded((value) => !value)}
              className="shared-button secondary w-full"
            >
              {expanded ? "Thu gọn bộ lọc" : "Bộ lọc khác"}{secondaryCount > 0 ? ` (${secondaryCount})` : ""}
            </button>
          </div>
          <div id="class-secondary-filters" className={expanded ? "contents" : "hidden sm:contents"}>
            <div className="min-w-0 space-y-1">
              <label htmlFor="class-filter-area" className="block text-sm font-bold text-ink">
                Khu vực
              </label>
              <FilterSelect
                id="class-filter-area"
                value={filters.area}
                onChange={(e) => updateFilter("area", e.target.value)}
                className={CLASS_FILTER_STYLE}
              >
                <option value="">Tất cả khu vực</option>
                {AREA_FILTER_OPTIONS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </FilterSelect>
            </div>

            <div className="min-w-0 space-y-1">
              <label htmlFor="class-filter-schedule" className="block text-sm font-bold text-ink">
                Loại lịch học
              </label>
              <FilterSelect
                id="class-filter-schedule"
                value={filters.scheduleType}
                onChange={(e) => updateFilter("scheduleType", e.target.value as ScheduleType | "")}
                className={CLASS_FILTER_STYLE}
              >
                <option value="">Tất cả loại lịch</option>
                <option value="fixed">Lịch cố định</option>
                <option value="flexible">Lịch sắp xếp</option>
              </FilterSelect>
            </div>

            <div className="min-w-0 space-y-1">
              <label htmlFor="class-filter-salary" className="block text-sm font-bold text-ink">
                Học phí/buổi
              </label>
              <FilterSelect
                id="class-filter-salary"
                value={filters.salaryRange}
                onChange={(e) => updateFilter("salaryRange", e.target.value as SalaryRangeKey)}
                className={CLASS_FILTER_STYLE}
              >
                {SALARY_RANGE_OPTIONS.map((option) => (
                  <option key={option.value || "all"} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </FilterSelect>
            </div>
          </div>

          <div className="flex flex-col justify-end">
            <button
              type="button"
              disabled={!activeChips.length && page === 1}
              onClick={resetFilters}
              className="tb-tab-btn disabled:cursor-default disabled:text-muted inline-flex w-full min-h-[44px] md:min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-line bg-paper px-3 py-1.5 text-sm font-bold text-ink hover:bg-soft cursor-pointer"
            >
              <RotateCcw className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
              Đặt lại bộ lọc
            </button>
          </div>
        </div>

        {activeChips.length > 0 && (
          <div className="flex min-w-0 flex-wrap items-center gap-2 pt-0.5" role="group" aria-label="Bộ lọc đang áp dụng">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                aria-label={`Bỏ lọc ${chip.label}`}
                onClick={() => updateFilter(chip.key, "")}
                className="tb-tab-btn inline-flex min-w-0 max-w-full min-h-[44px] md:min-h-[36px] items-center gap-1.5 rounded-full border border-line bg-soft px-3 py-1 text-sm font-bold text-ink hover:bg-soft/80 cursor-pointer"
              >
                <span className="min-w-0 text-left [overflow-wrap:anywhere]">{chip.label}</span>
                <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3" aria-busy={loading || refreshing}>
        <div className={embedded && !activeChips.length ? "sr-only" : "flex flex-wrap items-center justify-between gap-2"}>
          <h2 className="text-base sm:text-lg font-bold text-ink">{embedded && activeChips.length ? "Lớp học phù hợp" : "Lớp học đang tuyển"}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <span role="status" aria-live="polite" className="text-sm font-semibold text-muted tb-tabular">
              {!loading && (!error || items.length > 0) ? `${total} lớp học đang tuyển` : null}
            </span>
            {!loading && refreshing && (
              <span role="status" aria-live="polite" className="text-xs font-medium text-muted">
                Đang cập nhật…
              </span>
            )}
          </div>
        </div>

        {loading && (
          <div className="space-y-4">
            <div className="rounded-xl border border-line bg-surface p-5 text-sm text-muted">
              Đang tải lớp học… Vui lòng chờ trong giây lát.
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="tb-skeleton h-64 rounded-xl" />
              ))}
            </div>
          </div>
        )}

        {!loading && error && items.length === 0 && (
          <div role="alert" className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 space-y-2.5">
            <h3 className="text-base font-bold text-[var(--error)]">Không tải được bảng tin lớp</h3>
            <p className="text-sm text-[var(--error)]">{error}</p>
            <button
              type="button"
              onClick={() => void loadClasses()}
              className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-2 rounded-lg bg-accent px-4 py-1.5 text-sm font-bold text-white hover:bg-accent-hover cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Thử lại
            </button>
          </div>
        )}

        {!loading && error && items.length > 0 && (
          <div role="alert" className="rounded-xl border border-[var(--warning-line)] bg-[var(--warning-bg)] p-3.5 flex flex-wrap items-center justify-between gap-2.5 text-sm text-[var(--warning)]">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadClasses({ background: true })}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--warning-line)] bg-surface px-3 py-1 text-sm font-bold text-[var(--warning)] hover:bg-soft cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Thử lại
            </button>
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <div className="rounded-xl border border-line bg-surface p-6 text-center space-y-2.5">
            <Search className="mx-auto h-7 w-7 text-muted" aria-hidden="true" />
            <h3 className="text-base font-bold text-ink">
              {activeChips.length ? "Không có lớp phù hợp với bộ lọc" : "Chưa có lớp học nào"}
            </h3>
            <p className="text-sm text-muted">
              {activeChips.length
                ? "Bỏ bớt tiêu chí hoặc đặt lại bộ lọc để xem các lớp đang tuyển."
                : "Các lớp mới sẽ xuất hiện tại đây khi có người đăng yêu cầu học."}
            </p>
          </div>
        )}

        {!loading && items.length > 0 && (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {items.map((item) => {
                const statusMeta = TUITION_STATUS_META[item.status];
                const allSubjects = [item.subject, ...item.additional_subjects].join(", ");
                const shortCode = `REQ-${item.id.slice(0, 6).toUpperCase()}`;
                const monthlyEstimate = showMonthlyIncome
                  ? calculateFourWeekMonthlyTuition(item)
                  : null;
                const requirementText = (item.tutor_requirements || "").trim();
                const isPinnedDirect = Boolean(item.is_direct_booking && item.is_targeted_for_viewer);

                return (
                  <article
                    key={item.id}
                    data-testid={isPinnedDirect ? "class-board-direct-card" : "class-board-card"}
                    className={`tb-card-hover min-w-0 break-words overflow-hidden rounded-xl border bg-surface shadow-xs flex flex-col justify-between ${
                      isPinnedDirect
                        ? "border-[#d4a634] ring-2 ring-[#f3de9c]"
                        : "border-line"
                    }`}
                  >
                    <div>
                      {/* Slim 1-line Header Bar */}
                      <header
                        className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-white ${
                          isPinnedDirect ? "bg-[#8a5a00]" : "bg-accent"
                        }`}
                      >
                        <span className="font-mono text-sm font-bold tracking-tight shrink-0">
                          MS: {shortCode}
                        </span>
                        <span className="min-w-0 [overflow-wrap:anywhere] text-sm font-semibold text-white/95 inline-flex items-center gap-1">
                          {isPinnedDirect ? (
                            <>
                              <Pin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              Đăng ký trực tiếp · {formatDirectDeadlineLabel(item.direct_booking_expires_at)}
                            </>
                          ) : (
                            `${statusMeta.label} · ${item.schedule_type === "fixed" ? "Lịch cố định" : "Lịch sắp xếp"}`
                          )}
                        </span>
                      </header>

                      {isPinnedDirect && (
                        <div className="border-b border-[#f0dfb1] bg-[#fffaf0] px-3.5 py-1.5 text-sm font-bold text-[#734b00] flex items-center gap-1.5">
                          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Dành riêng cho bạn · Ghim đầu trang</span>
                        </div>
                      )}

                      {/* Scannable Inline Label: Value Rows */}
                      <div className="p-3.5 space-y-1.5 text-sm leading-snug text-ink">
                        <h3
                          className="text-[15px] font-bold leading-snug text-accent [overflow-wrap:anywhere]"
                          title={item.title}
                        >
                          {item.title}
                        </h3>

                        <p className="flex items-start gap-2">
                          <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                          <span className="min-w-0 [overflow-wrap:anywhere]" title={`${allSubjects} · ${GRADE_LABEL_BY_VALUE[item.grade]}`}>
                            <strong className="font-semibold text-muted">Lớp dạy: </strong>
                            <strong className="font-bold text-ink">
                              {allSubjects} · {GRADE_LABEL_BY_VALUE[item.grade]}
                            </strong>
                          </span>
                        </p>

                        <p className="flex items-start gap-2">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                          <span className="min-w-0 [overflow-wrap:anywhere]" title={formatPublicClassLocation(item)}>
                            <strong className="font-semibold text-muted">Địa chỉ: </strong>
                            {formatPublicClassLocation(item)}
                          </span>
                        </p>

                        <p className="flex items-start gap-2 tb-tabular">
                          <Banknote className="mt-0.5 h-4 w-4 shrink-0 text-[var(--error)]" aria-hidden="true" />
                          <span className="min-w-0">
                            {monthlyEstimate ? (
                              monthlyEstimate.status === "determined" ? (
                                <>
                                  <strong className="font-semibold text-muted">Học phí: </strong>
                                  <strong className="font-bold text-[var(--error)]">
                                    {formatVnd(monthlyEstimate.estimatedVnd)}/tháng
                                  </strong>{" "}
                                  <span className="text-muted">ước tính cho 4 tuần, chưa trừ phí nhận lớp</span>{" "}
                                  <span className="text-muted">
                                    ({formatTuitionRate(item.budget, item.price_unit)})
                                  </span>
                                </>
                              ) : (
                                <>
                                  <strong className="font-semibold text-muted">Học phí: </strong>
                                  <strong className="font-bold text-ink">Chưa xác định</strong>{" "}
                                  <span className="text-muted">
                                    ({formatTuitionRate(item.budget, item.price_unit)})
                                  </span>
                                </>
                              )
                            ) : (
                              <>
                                <strong className="font-semibold text-muted">Học phí: </strong>
                                <strong className="font-bold text-[var(--error)]">
                                  {formatTuitionRate(item.budget, item.price_unit)}
                                </strong>
                              </>
                            )}
                          </span>
                        </p>

                        <p className="flex items-start gap-2 tb-tabular">
                          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                          <span className="min-w-0">
                            <strong className="font-semibold text-muted">Số buổi: </strong>
                            {item.sessions_per_week} buổi/tuần · {formatDurationMinutes(item.session_minutes)}
                          </span>
                        </p>

                        <p className="flex items-start gap-2">
                          <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                          <span className="min-w-0 [overflow-wrap:anywhere]" title={formatScheduleSummary(item.schedule_slots)}>
                            <strong className="font-semibold text-muted">Lịch học: </strong>
                            {formatScheduleSummary(item.schedule_slots)}
                          </span>
                        </p>

                        <p className="flex items-start gap-2">
                          <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                          <span className="min-w-0">
                            <strong className="font-semibold text-muted">Hình thức: </strong>
                            {item.learning_mode === "online" ? "Trực tuyến (Online)" : "Trực tiếp (tại nhà)"}
                          </span>
                        </p>

                        {requirementText && (
                          <p className="flex items-start gap-2">
                            <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                            <span className="min-w-0 [overflow-wrap:anywhere]" title={requirementText}>
                              <strong className="font-semibold text-muted">Yêu cầu: </strong>
                              {requirementText}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end border-t border-line bg-paper/40 px-3.5 py-2">
                      <Link
                        href={`/classes/${item.id}?returnTo=${encodeURIComponent(currentBoardReturnTo)}`}
                        onClick={() => {
                          if (typeof window !== "undefined") {
                            try {
                              window.sessionStorage.setItem(scrollStorageKey, String(window.scrollY));
                            } catch {
                              // Ignore storage errors
                            }
                          }
                        }}
                        className="tb-arrow-nudge inline-flex min-h-[44px] md:min-h-[36px] max-w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-center text-sm font-bold text-white hover:bg-accent-hover transition-[background-color,transform] duration-[var(--motion-fast)] active:scale-[0.98]"
                      >
                        Xem chi tiết
                        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            {totalPages > 1 && (
              <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => changePage(Math.max(1, page - 1))}
                  className="tb-tab-btn min-h-[44px] md:min-h-[38px] rounded-lg border border-line bg-surface px-3.5 py-1.5 text-sm font-bold text-ink hover:bg-soft disabled:opacity-40 cursor-pointer"
                >
                  Trang trước
                </button>
                <span className="text-sm font-bold text-ink tb-tabular">
                  Trang {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => changePage(Math.min(totalPages, page + 1))}
                  className="tb-tab-btn min-h-[44px] md:min-h-[38px] rounded-lg border border-line bg-surface px-3.5 py-1.5 text-sm font-bold text-ink hover:bg-soft disabled:opacity-40 cursor-pointer"
                >
                  Trang sau
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export function PublicClassBoard(props: PublicClassBoardProps = {}) {
  return (
    <Suspense
      fallback={
        <div className={props.embedded ? "py-4 text-sm text-muted" : "w-full py-8 text-sm text-muted"}>
          Đang tải bảng tin lớp…
        </div>
      }
    >
      <ClassBoardContent {...props} />
    </Suspense>
  );
}
