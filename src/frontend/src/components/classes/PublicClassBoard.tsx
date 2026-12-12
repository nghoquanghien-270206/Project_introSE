"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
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
import { useAuth } from "@/context/AuthContext";
import { fetchPublicClasses, TuitionApiError } from "@/lib/tuition/api";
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

const SALARY_RANGE_OPTIONS: ReadonlyArray<{
  value: SalaryRangeKey;
  label: string;
  minBudget?: number;
  maxBudget?: number;
}> = [
  { value: "", label: "Mức lương" },
  { value: "under_200", label: "Dưới 200k/buổi", maxBudget: 199999 },
  { value: "200_300", label: "Từ 200k - 300k/buổi", minBudget: 200000, maxBudget: 300000 },
  { value: "300_400", label: "Từ 300k - 400k/buổi", minBudget: 300000, maxBudget: 400000 },
  { value: "over_400", label: "Trên 400k/buổi", minBudget: 400001 },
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

function formatDirectDeadlineLabel(iso: string | null | undefined): string {
  if (!iso) return "Còn 7 ngày phản hồi";
  const diffMs = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return "Sắp hết hạn phản hồi";
  const days = Math.max(1, Math.ceil(diffMs / 86_400_000));
  return `Còn ${days} ngày phản hồi`;
}

function ClassBoardContent({
  embedded = false,
  showMonthlyIncome = true,
}: PublicClassBoardProps) {
  const { user, profile, mode, isLoading: authLoading } = useAuth();
  const authViewerKey = `${user?.id || profile?.id || "guest"}:${mode}`;
  const searchParams = useSearchParams();
  const pageSizeParam = Number(searchParams.get("page_size") || "12");
  const pageSize =
    Number.isInteger(pageSizeParam) && pageSizeParam >= 1 && pageSizeParam <= 50
      ? pageSizeParam
      : 12;

  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PublicClassSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setError("");
    const selectedSalary = SALARY_RANGE_OPTIONS.find((opt) => opt.value === filters.salaryRange);
    const effectivePriceUnit: PriceUnit | "" = filters.salaryRange ? "session" : "";

    try {
      const result = await fetchPublicClasses({
        subject: filters.subject || undefined,
        grade: filters.grade,
        area: filters.area || undefined,
        schedule_type: filters.scheduleType,
        price_unit: effectivePriceUnit,
        min_budget_vnd: selectedSalary?.minBudget,
        max_budget_vnd: selectedSalary?.maxBudget,
        page,
        page_size: pageSize,
      });
      setItems(result.items);
      setTotal(result.total);
    } catch (err) {
      setError(
        err instanceof TuitionApiError
          ? err.message
          : "Không tải được bảng tin lớp học. Vui lòng thử lại.",
      );
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [filters, page, pageSize]);

  useEffect(() => {
    if (authLoading) return;
    loadClasses();
  }, [authLoading, authViewerKey, loadClasses]);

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
        chips.push({ key: "salaryRange", label: `Mức lương: ${salaryLabel}` });
      }
    }
    return chips;
  }, [filters]);

  const updateFilter = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setPage(1);
    setFilters(INITIAL_FILTERS);
  };

  return (
    <div
      className={
        embedded
          ? "w-full space-y-4"
          : "w-full py-4 sm:py-5 space-y-4"
      }
    >
      <div className="min-w-0">
        {embedded ? (
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
            Bảng tin lớp
          </h2>
        ) : (
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
            Bảng tin lớp
          </h1>
        )}
        <p className="mt-0.5 text-sm text-muted">
          Tìm lớp học phù hợp với chuyên môn và thời gian của bạn. Thông tin địa chỉ riêng tư không được công khai tại đây.
        </p>
      </div>

      <section
        aria-label="Bộ lọc lớp học"
        className="rounded-xl border border-line bg-surface p-3.5 sm:p-4 shadow-xs space-y-3"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor="class-filter-subject" className="block text-sm font-bold text-ink">
              Môn học
            </label>
            <select
              id="class-filter-subject"
              value={filters.subject}
              onChange={(e) => updateFilter("subject", e.target.value)}
              className="w-full min-h-[44px] md:min-h-[38px] rounded-lg border border-line bg-surface px-2.5 py-1.5 text-base md:text-sm text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <option value="">Tất cả môn</option>
              {SUBJECT_OPTIONS.map((subject) => (
                <option key={subject} value={subject}>
                  {subject}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="class-filter-grade" className="block text-sm font-bold text-ink">
              Trình độ / Lớp
            </label>
            <select
              id="class-filter-grade"
              value={filters.grade}
              onChange={(e) => updateFilter("grade", e.target.value as GradeLevel | "")}
              className="w-full min-h-[44px] md:min-h-[38px] rounded-lg border border-line bg-surface px-2.5 py-1.5 text-base md:text-sm text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <option value="">Tất cả trình độ</option>
              {GRADE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="class-filter-area" className="block text-sm font-bold text-ink">
              Khu vực
            </label>
            <select
              id="class-filter-area"
              value={filters.area}
              onChange={(e) => updateFilter("area", e.target.value)}
              className="w-full min-h-[44px] md:min-h-[38px] rounded-lg border border-line bg-surface px-2.5 py-1.5 text-base md:text-sm text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <option value="">Tất cả khu vực</option>
              {AREA_FILTER_OPTIONS.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="class-filter-schedule" className="block text-sm font-bold text-ink">
              Loại lịch học
            </label>
            <select
              id="class-filter-schedule"
              value={filters.scheduleType}
              onChange={(e) => updateFilter("scheduleType", e.target.value as ScheduleType | "")}
              className="w-full min-h-[44px] md:min-h-[38px] rounded-lg border border-line bg-surface px-2.5 py-1.5 text-base md:text-sm text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <option value="">Tất cả loại lịch</option>
              <option value="fixed">Lịch cố định</option>
              <option value="flexible">Lịch sắp xếp</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="class-filter-salary" className="block text-sm font-bold text-ink">
              Mức lương
            </label>
            <select
              id="class-filter-salary"
              value={filters.salaryRange}
              onChange={(e) => updateFilter("salaryRange", e.target.value as SalaryRangeKey)}
              className="w-full min-h-[44px] md:min-h-[38px] rounded-lg border border-line bg-surface px-2.5 py-1.5 text-base md:text-sm text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {SALARY_RANGE_OPTIONS.map((option) => (
                <option key={option.value || "all"} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="tb-tab-btn inline-flex w-full min-h-[44px] md:min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-line bg-paper px-3 py-1.5 text-sm font-bold text-ink hover:bg-soft cursor-pointer"
            >
              <RotateCcw className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
              Đặt lại bộ lọc
            </button>
          </div>
        </div>

        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => updateFilter(chip.key, "")}
                className="tb-tab-btn inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 rounded-full border border-line bg-soft px-3 py-1 text-sm font-bold text-ink hover:bg-soft/80 cursor-pointer"
              >
                {chip.label} <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-bold text-ink">Lớp học đang tuyển</h2>
          <span role="status" aria-live="polite" className="text-sm font-semibold text-muted tb-tabular">
            {total} lớp học đang tuyển
          </span>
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

        {!loading && error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-2.5">
            <h3 className="text-base font-bold text-rose-900">Không tải được bảng tin lớp</h3>
            <p className="text-sm text-rose-800">{error}</p>
            <button
              type="button"
              onClick={loadClasses}
              className="inline-flex min-h-[44px] md:min-h-[38px] items-center gap-2 rounded-lg bg-accent px-4 py-1.5 text-sm font-bold text-white hover:bg-accent-hover cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Thử lại
            </button>
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <div className="rounded-xl border border-line bg-surface p-6 text-center space-y-2.5">
            <Search className="mx-auto h-7 w-7 text-muted" aria-hidden="true" />
            <h3 className="text-base font-bold text-ink">Chưa có lớp học nào</h3>
            <p className="text-sm text-muted">
              Thử bỏ bớt tiêu chí lọc hoặc đặt lại bộ lọc để xem toàn bộ các lớp đang mở.
            </p>
            <div>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center rounded-lg bg-accent px-4 py-1.5 text-sm font-bold text-white hover:bg-accent-hover cursor-pointer"
              >
                Đặt lại bộ lọc
              </button>
            </div>
          </div>
        )}

        {!loading && !error && items.length > 0 && (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 tb-stagger-grid">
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
                        className={`flex items-center justify-between gap-2 px-3.5 py-2 text-white ${
                          isPinnedDirect ? "bg-[#8a5a00]" : "bg-accent"
                        }`}
                      >
                        <span className="font-mono text-sm font-bold tracking-tight shrink-0">
                          MS: {shortCode}
                        </span>
                        <span className="truncate text-sm font-semibold text-white/95 inline-flex items-center gap-1">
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
                          className="text-[15px] font-bold leading-snug text-accent line-clamp-1"
                          title={item.title}
                        >
                          {item.title}
                        </h3>

                        <p className="flex items-start gap-2">
                          <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                          <span className="min-w-0 line-clamp-1" title={`${allSubjects} · ${GRADE_LABEL_BY_VALUE[item.grade]}`}>
                            <strong className="font-semibold text-muted">Lớp dạy: </strong>
                            <strong className="font-bold text-ink">
                              {allSubjects} · {GRADE_LABEL_BY_VALUE[item.grade]}
                            </strong>
                          </span>
                        </p>

                        <p className="flex items-start gap-2">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                          <span className="min-w-0 line-clamp-1" title={formatPublicClassLocation(item)}>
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
                          <span className="min-w-0 line-clamp-1" title={formatScheduleSummary(item.schedule_slots)}>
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
                            <span className="min-w-0 line-clamp-1" title={requirementText}>
                              <strong className="font-semibold text-muted">Yêu cầu: </strong>
                              {requirementText}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end border-t border-line bg-paper/40 px-3.5 py-2">
                      <Link
                        href={`/classes/${item.id}`}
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
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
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
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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
