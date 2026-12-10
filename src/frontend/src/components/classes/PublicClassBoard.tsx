"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CalendarDays, RotateCcw, Search } from "lucide-react";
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
import {
  calculateMonthlyIncomeEstimate,
  formatMonthInputValue,
  getCurrentVietnamMonth,
  MONTHLY_INCOME_DISCLAIMER,
  MONTHLY_INCOME_FLEXIBLE_DISCLAIMER,
  MONTHLY_INCOME_UNDETERMINED_REASONS,
  parseMonthInputValue,
  type CalendarMonthValue,
} from "@/lib/tuition/monthlyIncome";

export interface PublicClassBoardProps {
  embedded?: boolean;
  showMonthlyIncome?: boolean;
}

const BADGE_CLASSES: Record<"success" | "warning" | "neutral", string> = {
  success: "bg-[#e9f5ed] text-[#21573f] border-[#bbdecb]",
  warning: "bg-[#fff7dc] text-[#805400] border-[#e8c76e]",
  neutral: "bg-soft text-muted border-line",
};

interface FilterState {
  subject: string;
  grade: GradeLevel | "";
  area: string;
  scheduleType: ScheduleType | "";
  priceUnit: PriceUnit | "";
  minBudget: string;
  maxBudget: string;
}

const INITIAL_FILTERS: FilterState = {
  subject: "",
  grade: "",
  area: "",
  scheduleType: "",
  priceUnit: "",
  minBudget: "",
  maxBudget: "",
};

function ClassBoardContent({
  embedded = false,
  showMonthlyIncome = true,
}: PublicClassBoardProps) {
  const searchParams = useSearchParams();
  const pageSizeParam = Number(searchParams.get("page_size") || "12");
  const pageSize =
    Number.isInteger(pageSizeParam) && pageSizeParam >= 1 && pageSizeParam <= 50
      ? pageSizeParam
      : 12;

  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [selectedMonth, setSelectedMonth] = useState<CalendarMonthValue>(() =>
    getCurrentVietnamMonth(),
  );
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PublicClassSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const minBudgetNum = filters.minBudget.trim() ? Number(filters.minBudget) : undefined;
  const maxBudgetNum = filters.maxBudget.trim() ? Number(filters.maxBudget) : undefined;

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setError("");
    if (
      minBudgetNum !== undefined &&
      maxBudgetNum !== undefined &&
      Number.isFinite(minBudgetNum) &&
      Number.isFinite(maxBudgetNum) &&
      minBudgetNum > maxBudgetNum
    ) {
      setItems([]);
      setTotal(0);
      setLoading(false);
      setError("Học phí tối thiểu không được lớn hơn học phí tối đa.");
      return;
    }

    const effectivePriceUnit: PriceUnit | "" =
      filters.priceUnit ||
      (minBudgetNum !== undefined || maxBudgetNum !== undefined ? "session" : "");

    try {
      const result = await fetchPublicClasses({
        subject: filters.subject || undefined,
        grade: filters.grade,
        area: filters.area || undefined,
        schedule_type: filters.scheduleType,
        price_unit: effectivePriceUnit,
        min_budget_vnd:
          minBudgetNum !== undefined && Number.isFinite(minBudgetNum) && minBudgetNum >= 0
            ? Math.floor(minBudgetNum)
            : undefined,
        max_budget_vnd:
          maxBudgetNum !== undefined && Number.isFinite(maxBudgetNum) && maxBudgetNum >= 1
            ? Math.floor(maxBudgetNum)
            : undefined,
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
  }, [filters, maxBudgetNum, minBudgetNum, page, pageSize]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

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
        label: `Loại lịch: ${filters.scheduleType === "fixed" ? "Lịch cố định" : "Giờ rảnh linh hoạt"}`,
      });
    }
    if (filters.priceUnit) {
      chips.push({
        key: "priceUnit",
        label: `Đơn vị: ${filters.priceUnit === "session" ? "Theo buổi (₫/buổi)" : "Theo giờ cũ (₫/giờ)"}`,
      });
    }
    if (filters.minBudget.trim()) {
      chips.push({ key: "minBudget", label: `Từ: ${formatVnd(Number(filters.minBudget))}` });
    }
    if (filters.maxBudget.trim()) {
      chips.push({ key: "maxBudget", label: `Đến: ${formatVnd(Number(filters.maxBudget))}` });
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

  const selectedMonthInputValue = formatMonthInputValue(selectedMonth);

  return (
    <div
      className={
        embedded
          ? "w-full space-y-6"
          : "w-full py-8 space-y-6"
      }
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {embedded ? (
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              Bảng tin lớp
            </h2>
          ) : (
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              Bảng tin lớp
            </h1>
          )}
          <p className="mt-1 text-sm text-muted">
            Tìm lớp học phù hợp với chuyên môn và thời gian của bạn. Thông tin địa chỉ riêng tư không được công khai tại đây.
          </p>
        </div>

        {showMonthlyIncome && (
          <div className="flex w-full sm:w-auto min-w-0 flex-col gap-1 sm:items-end">
            <label
              htmlFor="class-board-income-month"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-ink"
            >
              <CalendarDays className="h-4 w-4 text-accent shrink-0" aria-hidden="true" />
              Tháng dự kiến
            </label>
            <input
              id="class-board-income-month"
              type="month"
              aria-label="Tháng dự kiến"
              value={selectedMonthInputValue}
              onChange={(event) => {
                const parsed = parseMonthInputValue(event.target.value);
                if (parsed) setSelectedMonth(parsed);
              }}
              className="w-full sm:w-auto max-w-full min-w-0 min-h-[44px] rounded-lg border border-line bg-surface px-3 py-2 text-base md:text-sm font-bold text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            />
          </div>
        )}
      </div>

      <section
        aria-label="Bộ lọc lớp học"
        className="rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-sm space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <label htmlFor="class-filter-subject" className="block text-sm font-bold text-ink">
              Môn học
            </label>
            <select
              id="class-filter-subject"
              value={filters.subject}
              onChange={(e) => updateFilter("subject", e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-line bg-surface px-3 py-2 text-base md:text-sm text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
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
              className="w-full min-h-[44px] rounded-lg border border-line bg-surface px-3 py-2 text-base md:text-sm text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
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
              className="w-full min-h-[44px] rounded-lg border border-line bg-surface px-3 py-2 text-base md:text-sm text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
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
              className="w-full min-h-[44px] rounded-lg border border-line bg-surface px-3 py-2 text-base md:text-sm text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <option value="">Tất cả loại lịch</option>
              <option value="fixed">Lịch cố định</option>
              <option value="flexible">Giờ rảnh linh hoạt</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="class-filter-unit" className="block text-sm font-bold text-ink">
              Đơn vị học phí
            </label>
            <select
              id="class-filter-unit"
              value={filters.priceUnit}
              onChange={(e) => updateFilter("priceUnit", e.target.value as PriceUnit | "")}
              className="w-full min-h-[44px] rounded-lg border border-line bg-surface px-3 py-2 text-base md:text-sm text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <option value="">Tất cả đơn vị (theo buổi &amp; theo giờ cũ)</option>
              <option value="session">Theo buổi (₫/buổi)</option>
              <option value="hour">Lớp cũ theo giờ (₫/giờ)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="class-filter-min-budget" className="block text-sm font-bold text-ink">
              {filters.priceUnit === "hour" ? "Học phí/giờ tối thiểu (₫)" : "Học phí/buổi tối thiểu (₫)"}
            </label>
            <input
              id="class-filter-min-budget"
              type="number"
              min={0}
              step={10000}
              placeholder="Ví dụ: 150000"
              value={filters.minBudget}
              onChange={(e) => updateFilter("minBudget", e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-line bg-surface px-3 py-2 text-base md:text-sm text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="class-filter-max-budget" className="block text-sm font-bold text-ink">
              {filters.priceUnit === "hour" ? "Học phí/giờ tối đa (₫)" : "Học phí/buổi tối đa (₫)"}
            </label>
            <input
              id="class-filter-max-budget"
              type="number"
              min={10000}
              step={10000}
              placeholder="Ví dụ: 350000"
              value={filters.maxBudget}
              onChange={(e) => updateFilter("maxBudget", e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-line bg-surface px-3 py-2 text-base md:text-sm text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            />
          </div>
        </div>

        <p className="text-sm text-muted">
          Khi lọc theo khoảng học phí mà chưa chọn đơn vị, hệ thống chỉ lọc các lớp{" "}
          <strong>Học phí/buổi (₫/buổi)</strong> để không trộn dữ liệu theo giờ cũ.
        </p>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => updateFilter(chip.key, "")}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-soft px-3.5 py-1.5 text-sm font-bold text-ink hover:bg-soft/80"
            >
              {chip.label} <span aria-hidden="true">×</span>
            </button>
          ))}
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line px-3.5 py-1.5 text-sm font-bold text-ink hover:bg-soft"
          >
            Đặt lại bộ lọc
          </button>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-ink">Lớp học đang tuyển</h2>
          <span role="status" aria-live="polite" className="text-sm text-muted">
            {total} lớp học đang tuyển
          </span>
        </div>

        {loading && (
          <div className="rounded-xl border border-line bg-surface p-6 text-sm text-muted">
            Đang tải lớp học… Vui lòng chờ trong giây lát.
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 space-y-3">
            <h3 className="text-base font-bold text-rose-900">Không tải được bảng tin lớp</h3>
            <p className="text-sm text-rose-800">{error}</p>
            <button
              type="button"
              onClick={loadClasses}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white hover:bg-accent-hover"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Thử lại
            </button>
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <div className="rounded-2xl border border-line bg-surface p-8 text-center space-y-3">
            <Search className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
            <h3 className="text-base font-bold text-ink">Chưa có lớp học nào</h3>
            <p className="text-sm text-muted">
              Thử bỏ bớt tiêu chí lọc hoặc đặt lại bộ lọc để xem toàn bộ các lớp đang mở.
            </p>
            <div>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white hover:bg-accent-hover"
              >
                Đặt lại bộ lọc
              </button>
            </div>
          </div>
        )}

        {!loading && !error && items.length > 0 && (
          <>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {items.map((item) => {
                const statusMeta = TUITION_STATUS_META[item.status];
                const allSubjects = [item.subject, ...item.additional_subjects].join(", ");
                const shortCode = `REQ-${item.id.slice(0, 6).toUpperCase()}`;
                const monthlyEstimate = showMonthlyIncome
                  ? calculateMonthlyIncomeEstimate(item, selectedMonth)
                  : null;

                return (
                  <article
                    key={item.id}
                    className="min-w-0 break-words rounded-2xl border border-line border-t-[3px] border-t-accent bg-surface p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-bold ${BADGE_CLASSES[statusMeta.tone]}`}
                          >
                            {statusMeta.label}
                          </span>
                          <span className="inline-flex items-center rounded-full border border-line bg-soft px-3 py-1 text-sm font-bold text-ink">
                            {item.schedule_type === "fixed" ? "Lịch cố định" : "Giờ rảnh linh hoạt"}
                          </span>
                        </div>
                        <span className="text-sm font-mono text-muted">{shortCode}</span>
                      </div>

                      <div>
                        <h3 className="text-lg font-bold text-ink">{item.title}</h3>
                        <p className="mt-1 text-sm text-muted">
                          {allSubjects} · {GRADE_LABEL_BY_VALUE[item.grade]}
                        </p>
                      </div>

                      <dl className="grid grid-cols-1 gap-x-4 gap-y-2 border-t border-line pt-3 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="text-sm font-bold text-muted">Địa chỉ công khai</dt>
                          <dd className="font-normal text-ink">{formatPublicClassLocation(item)}</dd>
                        </div>
                        <div>
                          <dt className="text-sm font-bold text-muted">Hình thức</dt>
                          <dd className="font-normal text-ink">
                            {item.learning_mode === "online" ? "Trực tuyến (Online)" : "Trực tiếp (tại nhà)"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-sm font-bold text-muted">
                            {item.price_unit === "session" ? "Học phí/buổi" : "Học phí/giờ (lớp cũ)"}
                          </dt>
                          <dd className="font-bold text-accent">
                            {formatTuitionRate(item.budget, item.price_unit)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-sm font-bold text-muted">Thời lượng &amp; số buổi</dt>
                          <dd className="font-normal text-ink">
                            {item.sessions_per_week} buổi/tuần · {formatDurationMinutes(item.session_minutes)}
                          </dd>
                        </div>
                        <div className="sm:col-span-2">
                          <dt className="text-sm font-bold text-muted">Ngày và giờ học</dt>
                          <dd className="font-normal text-ink break-words">
                            {formatScheduleSummary(item.schedule_slots)}
                          </dd>
                        </div>
                        {[
                          ["Thông tin người học", item.student_information || "Chưa cung cấp."],
                          ["Yêu cầu gia sư", item.tutor_requirements || "Chưa có yêu cầu bổ sung."],
                          ["Mục tiêu học tập", item.student_notes || "Chưa có ghi chú bổ sung."],
                        ].map(([label, value]) => (
                          <div key={label} className="sm:col-span-2 min-w-0">
                            <dt className="text-sm font-bold text-muted">{label}</dt>
                            <dd className="font-normal text-ink whitespace-pre-wrap break-words">{value}</dd>
                          </div>
                        ))}
                        {item.schedule_type === "flexible" && (
                          <div className="sm:col-span-2 text-muted">
                            Giờ rảnh là các lựa chọn, không phải tất cả đều là buổi học.
                          </div>
                        )}
                        {monthlyEstimate && (
                          <div className="sm:col-span-2 rounded-xl border border-line bg-soft/60 p-3 space-y-1">
                            <dt className="text-sm font-bold text-ink">
                              Lương tháng {monthlyEstimate.monthLabel} dự kiến
                            </dt>
                            {monthlyEstimate.status === "determined" ? (
                              <>
                                <dd className="text-sm font-bold text-accent">
                                  {formatVnd(monthlyEstimate.estimatedVnd)}{" "}
                                  <span className="font-normal text-ink">
                                    {monthlyEstimate.isFlexibleEstimate
                                      ? `(${monthlyEstimate.sessionCount} buổi quy đổi 4 tuần · ${item.sessions_per_week} buổi/tuần)`
                                      : `(${monthlyEstimate.sessionCount} buổi trong tháng ${monthlyEstimate.monthLabel})`}
                                  </span>
                                </dd>
                                <dd className="text-sm text-muted">
                                  {monthlyEstimate.isFlexibleEstimate
                                    ? MONTHLY_INCOME_FLEXIBLE_DISCLAIMER
                                    : MONTHLY_INCOME_DISCLAIMER}
                                </dd>
                              </>
                            ) : (
                              <>
                                <dd className="text-sm font-bold text-ink">Chưa xác định</dd>
                                <dd className="text-sm text-muted">
                                  {MONTHLY_INCOME_UNDETERMINED_REASONS[monthlyEstimate.reason]}
                                </dd>
                              </>
                            )}
                          </div>
                        )}
                      </dl>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                      <span className="text-sm text-muted">
                        Chỉ hiển thị thông tin công khai
                      </span>
                      <Link
                        href={`/classes/${item.id}`}
                        className="inline-flex min-h-[44px] max-w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-center text-sm font-bold text-white hover:bg-accent-hover"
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
              <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-center gap-4 pt-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="min-h-[44px] rounded-lg border border-line bg-surface px-4 py-2 text-sm font-bold text-ink hover:bg-soft disabled:opacity-40"
                >
                  Trang trước
                </button>
                <span className="text-sm font-bold text-ink">
                  Trang {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="min-h-[44px] rounded-lg border border-line bg-surface px-4 py-2 text-sm font-bold text-ink hover:bg-soft disabled:opacity-40"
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
