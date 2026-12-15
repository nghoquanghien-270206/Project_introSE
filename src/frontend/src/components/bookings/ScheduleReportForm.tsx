"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, ChevronDown, CheckCircle2, AlertTriangle } from "lucide-react";
import { apiFetch, ApiClientError, createOperationId } from "@/lib/apiClient";
import { formatDurationMinutesVi, formatVnDate, formatVnDateTimeIct, formatWeekdayVi } from "@/lib/formatters";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ErrorSummary, type ValidationErrorItem } from "@/components/ui/ErrorSummary";
import { useToast } from "@/components/ui/ToastHost";

export interface WeeklyScheduleSlot {
  weekday: string;
  start_time: string;
  end_time: string;
}

export interface ScheduleReportSubmission {
  operation_id: string;
  weekly_weekdays?: string[];
  weekly_slots?: WeeklyScheduleSlot[];
  first_trial_start_at?: string;
  first_trial_end_at?: string;
}

export interface SubmittedScheduleReport {
  reported_at: string;
  weekly_weekdays?: string[] | null;
  weekly_slots?: WeeklyScheduleSlot[] | null;
  first_trial_start_at?: string | null;
  first_trial_end_at?: string | null;
}

export interface ScheduleReportContext {
  engagement: Record<string, any>;
  class_title: string;
  schedule_type: "fixed" | "flexible";
  payment_plan: "prepaid" | "postpaid";
  applicable_case: "prepaid_fixed" | "prepaid_flexible" | "postpaid_fixed" | "postpaid_flexible";
  sessions_per_week: number;
  session_duration_minutes: number;
  available_weekdays: string[];
  posted_slots: { day_of_week: string; start_time: string; end_time: string }[];
  contact_released: boolean;
  paid_at: string | null;
  report_due_at: string | null;
  is_overdue: boolean;
  submitted_report: SubmittedScheduleReport | null;
}

const formatScheduleDateTime = (value: string | null | undefined) => formatVnDateTimeIct(value);

function computeAutoEndTime(startHhmm: string, durationMinutes: number): string {
  if (!startHhmm || !Number.isFinite(durationMinutes) || durationMinutes <= 0) return "";
  const [hStr, mStr] = startHhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isInteger(h) || !Number.isInteger(m)) return "";
  const endMin = h * 60 + m + durationMinutes;
  if (endMin >= 24 * 60 || endMin % 15 !== 0) return "";
  return `${String(Math.floor(endMin / 60)).padStart(2, "0")}:${String(endMin % 60).padStart(2, "0")}`;
}

function Time24Select({ id, value, onChange }: { id: string; value: string; onChange: (next: string) => void }) {
  return (
    <select
      id={id}
      aria-label={id.startsWith("weekly-") ? (id.includes("start") ? "Giờ bắt đầu hằng tuần" : "Giờ kết thúc hằng tuần") : (id === "trial-start" ? "Giờ bắt đầu" : "Giờ kết thúc")}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full min-h-[44px] rounded-[var(--radius-pill)] border border-[var(--line)] bg-[var(--surface)] px-4 text-[15px]"
    >
      <option value="">Chọn giờ</option>
      {Array.from({ length: 96 }, (_, index) => {
        const minutes = index * 15;
        const time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
        return <option key={time} value={time}>{time}</option>;
      })}
    </select>
  );
}

function WeekdayCombobox({
  id,
  label,
  value,
  options,
  selectedElsewhere,
  onChange,
  error,
}: {
  id: string;
  label: string;
  value: string;
  options: string[];
  selectedElsewhere: Set<string>;
  onChange: (next: string) => void;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxId = useId();

  useEffect(() => {
    if (open) containerRef.current?.querySelector<HTMLUListElement>("[role='listbox']")?.focus();
  }, [open]);

  useEffect(() => {
    const onOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const enabledIndices = options
    .map((day, idx) => (!selectedElsewhere.has(day) || day === value ? idx : -1))
    .filter((i) => i >= 0);

  const openMenu = () => {
    const currentIdx = options.indexOf(value);
    const initial = currentIdx >= 0 ? currentIdx : (enabledIndices[0] ?? 0);
    setHighlightedIdx(initial);
    setOpen(true);
  };

  const selectIndex = (idx: number) => {
    const day = options[idx];
    if (!day) return;
    if (selectedElsewhere.has(day) && day !== value) return;
    onChange(day);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!open) openMenu();
      else selectIndex(highlightedIdx);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
  };

  const handleListKeyDown = (event: React.KeyboardEvent<HTMLUListElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      const pos = enabledIndices.indexOf(highlightedIdx);
      const next = enabledIndices[(pos + 1) % Math.max(1, enabledIndices.length)] ?? 0;
      setHighlightedIdx(next);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const pos = enabledIndices.indexOf(highlightedIdx);
      const prev =
        enabledIndices[(pos - 1 + enabledIndices.length) % Math.max(1, enabledIndices.length)] ?? 0;
      setHighlightedIdx(prev);
    } else if (event.key === "Home") {
      event.preventDefault();
      if (enabledIndices.length > 0) setHighlightedIdx(enabledIndices[0]);
    } else if (event.key === "End") {
      event.preventDefault();
      if (enabledIndices.length > 0) setHighlightedIdx(enabledIndices[enabledIndices.length - 1]);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectIndex(highlightedIdx);
    }
  };

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      <label htmlFor={id} className="block text-[14px] font-bold text-[var(--ink)]">
        {label} <span className="text-[var(--error)]" aria-hidden="true">*</span>
      </label>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={`flex w-full min-h-[44px] items-center justify-between rounded-[var(--radius-pill)] border bg-[var(--surface)] px-3.5 py-2.5 text-left text-[15px] font-bold ${
          error ? "border-[var(--error)]" : "border-[var(--line)]"
        }`}
      >
        <span className={value ? "text-[var(--ink)]" : "text-[var(--muted)] font-normal"}>
          {value ? formatWeekdayVi(value) : "Chọn thứ"}
        </span>
        <ChevronDown className={`h-4 w-4 text-[var(--muted)] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open ? (
        <ul
          id={listboxId}
          role="listbox"
          tabIndex={0}
          aria-label={label}
          aria-activedescendant={`${id}-opt-${highlightedIdx}`}
          onKeyDown={handleListKeyDown}
          onBlur={(e) => {
            if (!containerRef.current?.contains(e.relatedTarget as Node)) {
              setOpen(false);
            }
          }}
          className="tb-listbox-open absolute z-30 mt-1 w-full rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-overlay)]"
        >
          {options.map((day, idx) => {
            const disabled = selectedElsewhere.has(day) && day !== value;
            const selected = day === value;
            const highlighted = idx === highlightedIdx;
            return (
              <li
                key={day}
                id={`${id}-opt-${idx}`}
                role="option"
                aria-selected={selected}
                aria-disabled={disabled}
                onMouseEnter={() => {
                  if (!disabled) setHighlightedIdx(idx);
                }}
                onClick={() => selectIndex(idx)}
                className={`weekday-option flex min-h-[44px] items-center justify-between rounded-[var(--radius-control)] px-3 py-2 text-[14px] ${
                  disabled
                    ? "cursor-not-allowed select-none opacity-45 bg-[var(--soft)] text-[var(--muted)]"
                    : highlighted
                      ? "cursor-pointer bg-[var(--sage)] text-[var(--accent)] font-bold"
                      : "cursor-pointer text-[var(--ink)] hover:bg-[var(--soft)]"
                }`}
              >
                <span>{formatWeekdayVi(day)}</span>
                {disabled ? (
                  <span className="text-sm font-normal">Đã chọn</span>
                ) : selected ? (
                  <span className="text-sm font-bold">Đang chọn</span>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      {error ? (
        <p role="alert" className="text-[14px] font-bold text-[var(--error)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type ScheduleTransport = {
  load: (id: string) => Promise<ScheduleReportContext>;
  submit: (id: string, body: ScheduleReportSubmission) => Promise<unknown>;
};
const scheduleApi: ScheduleTransport = {
  load: (id) => apiFetch(`/api/bookings/engagements/${id}/schedule-report`),
  submit: (id, body) => apiFetch(`/api/bookings/engagements/${id}/schedule-report`, { method: "POST", body }),
};

export function ScheduleReportForm({ engagementId, transport = scheduleApi }: { engagementId: string; transport?: ScheduleTransport }) {
  const { pushToast } = useToast();
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [ctx, setCtx] = useState<ScheduleReportContext | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  const [weekdays, setWeekdays] = useState<string[]>([]);
  const [weeklyTimes, setWeeklyTimes] = useState<Array<{ start: string; end: string }>>([]);
  const [trialDate, setTrialDate] = useState("");
  const [trialStartTime, setTrialStartTime] = useState("");
  const [trialEndTime, setTrialEndTime] = useState("");
  const [step, setStep] = useState<"form" | "review" | "submitted">("form");
  const [validationErrors, setValidationErrors] = useState<ValidationErrorItem[]>([]);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [opId] = useState(() => createOperationId());

  const load = useCallback(async () => {
    setState("loading");
    try {
      const res = await transport.load(engagementId);
      setCtx(res);
      setWeekdays(Array.from({ length: res.sessions_per_week }, () => ""));
      setWeeklyTimes(Array.from({ length: res.sessions_per_week }, () => ({ start: "", end: "" })));
      if (res.submitted_report) {
        setStep("submitted");
      }
      setState("ready");
    } catch (err) {
      setState("error");
      setErrorMessage(err instanceof Error ? err.message : "Không thể tải thông tin báo lịch học.");
    }
  }, [engagementId, transport]);

  useEffect(() => {
    void load();
  }, [load]);

  if (state === "loading") {
    return (
      <div className="py-4 sm:py-5 form-shell space-y-4">
        <div className="h-8 w-64 rounded-[var(--radius-control)] tb-skeleton" />
        <div className="h-72 rounded-[var(--radius-card)] border border-[var(--line)] tb-skeleton" />
      </div>
    );
  }

  if (state === "error" || !ctx) {
    return (
      <div className="py-4 sm:py-5 form-shell">
        <Card className="border-[var(--error-line)] bg-[var(--error-bg)] space-y-3">
          <p className="text-[15px] font-bold text-[var(--error)]">{errorMessage}</p>
          <Button onClick={() => void load()}>Thử lại</Button>
        </Card>
      </div>
    );
  }

  const needsWeekdays = ctx.applicable_case === "prepaid_flexible" || ctx.applicable_case === "postpaid_flexible";
  const needsTrial = ctx.applicable_case === "postpaid_fixed" || ctx.applicable_case === "postpaid_flexible";
  const needsWeeklyTimes = ctx.applicable_case === "prepaid_flexible" || ctx.applicable_case === "postpaid_flexible";
  const enforceDistinctWeekdays = ctx.available_weekdays.length >= ctx.sessions_per_week;

  const validateBeforeReview = (): ValidationErrorItem[] => {
    const errs: ValidationErrorItem[] = [];
    if (needsWeekdays) {
      weekdays.forEach((d, idx) => {
        if (!d) {
          errs.push({ fieldId: `weekday-${idx}`, message: `Vui lòng chọn thứ cho Buổi thứ ${idx + 1}.` });
        }
      });
      const chosen = weekdays.filter(Boolean);
      if (enforceDistinctWeekdays && new Set(chosen).size !== chosen.length) {
        errs.push({ fieldId: "weekday-0", message: "Mỗi buổi học hàng tuần phải là một thứ khác nhau." });
      }
    }
    if (needsWeeklyTimes) {
      const windowsByDay: Record<string, Array<[number, number]>> = {};
      (ctx.posted_slots || []).forEach((ps) => {
        if (ps.day_of_week && ps.start_time && ps.end_time) {
          const [sh, sm] = String(ps.start_time).split(":").map(Number);
          const [eh, em] = String(ps.end_time).split(":").map(Number);
          (windowsByDay[ps.day_of_week] ||= []).push([sh * 60 + sm, eh * 60 + em]);
        }
      });
      const rangesByDay: Record<string, Array<[number, number]>> = {};

      weeklyTimes.forEach((slot, idx) => {
        if (!slot.start || !slot.end) {
          errs.push({ fieldId: `weekly-start-${idx}`, message: `Vui lòng nhập giờ bắt đầu và kết thúc cho Buổi thứ ${idx + 1}.` });
        } else {
          const [startHour, startMinute] = slot.start.split(":").map(Number);
          const [endHour, endMinute] = slot.end.split(":").map(Number);
          const sMin = startHour * 60 + startMinute;
          const eMin = endHour * 60 + endMinute;
          const minutes = eMin - sMin;
          if (startMinute % 15 !== 0 || endMinute % 15 !== 0) {
            errs.push({ fieldId: `weekly-start-${idx}`, message: "Chỉ chọn giờ theo mốc 15 phút (:00, :15, :30, :45)." });
          }
          if (minutes <= 0 || minutes !== ctx.session_duration_minutes) {
            errs.push({ fieldId: `weekly-end-${idx}`, message: `Buổi thứ ${idx + 1} phải kết thúc sau khi bắt đầu và kéo dài ${ctx.session_duration_minutes} phút.` });
          } else if (weekdays[idx]) {
            const dayWindows = windowsByDay[weekdays[idx]] || [];
            if (dayWindows.length > 0 && !dayWindows.some(([ws, we]) => sMin >= ws && eMin <= we)) {
              errs.push({
                fieldId: `weekly-start-${idx}`,
                message: `Khung giờ Buổi thứ ${idx + 1} phải nằm trọn trong giờ rảnh đã đăng của người học.`,
              });
            }
            const prior = (rangesByDay[weekdays[idx]] ||= []);
            if (prior.some(([ps, pe]) => sMin < pe && ps < eMin)) {
              errs.push({
                fieldId: `weekly-start-${idx}`,
                message: `Buổi thứ ${idx + 1} đang trùng hoặc chồng lấn giờ với buổi khác trong cùng thứ.`,
              });
            }
            prior.push([sMin, eMin]);
          }
        }
      });
    }
    if (needsTrial) {
      if (!trialDate) {
        errs.push({ fieldId: "trial-date", message: "Vui lòng chọn ngày diễn ra buổi học đầu tiên." });
      }
      if (!trialStartTime) {
        errs.push({ fieldId: "trial-start", message: "Vui lòng nhập giờ bắt đầu buổi đầu tiên." });
      }
      if (!trialEndTime) {
        errs.push({ fieldId: "trial-end", message: "Vui lòng nhập giờ kết thúc buổi đầu tiên." });
      }
      if (trialDate && trialStartTime && trialEndTime) {
        const startDt = new Date(`${trialDate}T${trialStartTime}:00+07:00`);
        const endDt = new Date(`${trialDate}T${trialEndTime}:00+07:00`);
        if (Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime())) {
          errs.push({ fieldId: "trial-date", message: "Ngày hoặc giờ không hợp lệ." });
        } else if (startDt.getMinutes() % 15 !== 0 || endDt.getMinutes() % 15 !== 0) {
          errs.push({ fieldId: "trial-start", message: "Chỉ chọn giờ theo mốc 15 phút (:00, :15, :30, :45)." });
        } else {
          if (endDt <= startDt) {
            errs.push({ fieldId: "trial-end", message: "Giờ kết thúc phải sau giờ bắt đầu." });
          } else {
            const diffMin = Math.round((endDt.getTime() - startDt.getTime()) / 60000);
            if (diffMin !== ctx.session_duration_minutes) {
              errs.push({
                fieldId: "trial-end",
                message: `Thời lượng buổi đầu (${diffMin} phút) phải khớp thời lượng đã thỏa thuận (${ctx.session_duration_minutes} phút).`,
              });
            }
          }

        }
      }
    }
    return errs;
  };

  const handleReviewClick = () => {
    const errs = validateBeforeReview();
    setValidationErrors(errs);
    if (errs.length > 0) {
      setFocusTrigger((x) => x + 1);
      return;
    }
    setStep("review");
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setErrorMessage("");
    try {
      await transport.submit(engagementId, {
          operation_id: opId,
          weekly_weekdays: needsWeekdays ? weekdays : undefined,
          weekly_slots: needsWeeklyTimes ? weekdays.map((weekday, idx) => ({ weekday, start_time: weeklyTimes[idx].start, end_time: weeklyTimes[idx].end })) : undefined,
          first_trial_start_at: needsTrial ? `${trialDate}T${trialStartTime}:00+07:00` : undefined,
          first_trial_end_at: needsTrial ? `${trialDate}T${trialEndTime}:00+07:00` : undefined,
      });
      pushToast("Đã ghi nhận thông báo lịch học và gửi thông báo cho người học.", "success");
      await load();
      setStep("submitted");
    } catch (err) {
      if (err instanceof ApiClientError && err.kind === "outcome_unknown") {
        setErrorMessage("Chưa xác định được kết quả lưu lịch học. Vui lòng tải lại để kiểm tra trạng thái.");
      } else {
        setErrorMessage(err instanceof Error ? err.message : "Không thể gửi thông báo lịch học.");
      }
      setStep("form");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="py-4 sm:py-5 form-shell space-y-4">
      <div className="space-y-1">
        <Link href="/tutors/schedule" className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-[var(--accent)]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại Lịch dạy
        </Link>
        <h1 className="text-2xl font-bold text-[var(--ink)]">Thông báo lịch học</h1>
        <p className="text-[14px] text-[var(--muted)]">
          Lớp: <strong>{ctx.class_title}</strong> · {ctx.payment_plan === "prepaid" ? "Trả trước" : "Trả sau"} ·{" "}
          {ctx.schedule_type === "fixed" ? "Lịch cố định" : "Lịch linh hoạt"}
        </p>
      </div>

      {/* Deadline Summary Card */}
      <Card className="space-y-2 bg-[var(--soft)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[14px] font-bold text-[var(--ink)]">Thời hạn báo lịch</span>
          <Badge variant={ctx.applicable_case === "prepaid_fixed" ? "neutral" : ctx.is_overdue ? "warning" : "accent"}>
            {ctx.applicable_case === "prepaid_fixed"
              ? "Không áp dụng"
              : ctx.report_due_at
                ? formatScheduleDateTime(ctx.report_due_at)
                : "Chưa mở khóa"}
          </Badge>
        </div>
        <p className="text-[14px] text-[var(--muted)]">
          Thời lượng mỗi buổi theo thỏa thuận: <strong>{formatDurationMinutesVi(ctx.session_duration_minutes)}</strong> ({ctx.sessions_per_week} buổi/tuần).
        </p>
      </Card>

      {!ctx.contact_released && ctx.applicable_case !== "prepaid_fixed" ? (
        <Card className="border-[var(--warning-line)] bg-[var(--warning-bg)] space-y-3">
          <p className="text-[15px] font-bold text-[var(--ink)]">
            Cần hoàn tất thanh toán phí hoặc tiền cọc trước khi thông báo lịch học
          </p>
          <Link className="shared-button" href={`/transactions/${engagementId}`}>
            Đi tới giao dịch lớp học
          </Link>
        </Card>
      ) : ctx.applicable_case === "prepaid_fixed" ? (
        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[var(--ink)]">Lịch học cố định đã chốt</h2>
            <Badge variant="neutral">Không áp dụng</Badge>
          </div>
          <p className="text-[14px] text-[var(--muted)]">
            Lớp học theo hình thức Trả trước · Lịch cố định giữ nguyên các khung giờ đã thống nhất từ tin đăng lớp; bạn không cần nộp biểu mẫu báo lịch lại.
          </p>
          <ul className="space-y-2">
            {ctx.posted_slots.map((s, idx) => (
              <li key={idx} className="rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--soft)] px-4 py-2.5 text-[14px] font-bold">
                {formatWeekdayVi(s.day_of_week)}: {String(s.start_time).slice(0, 5)} – {String(s.end_time).slice(0, 5)}
              </li>
            ))}
          </ul>
        </Card>
      ) : step === "submitted" && ctx.submitted_report ? (
        <Card className="border-[var(--success-line)] bg-[var(--success-bg)] space-y-4 tb-panel-enter">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="h-6 w-6 text-[var(--success)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[var(--success)]">Đã thông báo lịch học</h2>
              <p className="text-[14px] text-[var(--ink)]">
                Hệ thống đã ghi nhận lịch học lúc {formatScheduleDateTime(ctx.submitted_report.reported_at)} và gửi thông báo cho người học. Không thể tự sửa trực tiếp sau khi đã nộp.
              </p>
            </div>
          </div>
          {ctx.submitted_report.weekly_weekdays ? (
            <p className="text-[14px] text-[var(--ink)]">
              Lịch chính thức hàng tuần: <strong>{ctx.submitted_report.weekly_weekdays.map(formatWeekdayVi).join(", ")}</strong>
            </p>
          ) : null}
          {Array.isArray(ctx.submitted_report.weekly_slots) ? (
            <ul className="list-disc pl-5 text-[14px]">
              {ctx.submitted_report.weekly_slots.map((slot, idx) => (
                <li key={idx}>{formatWeekdayVi(slot.weekday || (slot as unknown as Record<string, string>).day_of_week || "")}: {slot.start_time}–{slot.end_time}</li>
              ))}
            </ul>
          ) : null}
          {ctx.submitted_report.first_trial_start_at ? (
            <p className="text-[14px] text-[var(--ink)]">
              Buổi học đầu tiên: <strong>{formatScheduleDateTime(ctx.submitted_report.first_trial_start_at)}</strong> →{" "}
              <strong>{formatScheduleDateTime(ctx.submitted_report.first_trial_end_at)}</strong>
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <Link className="shared-button secondary" href="/tutors/schedule">
              Về Lịch dạy
            </Link>
            <Link className="shared-button secondary" href={`/support/new?engagementId=${engagementId}&type=general`}>
              Yêu cầu điều chỉnh lịch qua Hỗ trợ
            </Link>
          </div>
        </Card>
      ) : step === "review" ? (
        <Card className="space-y-4 tb-panel-enter">
          <h2 className="text-lg font-bold text-[var(--ink)]">Kiểm tra thông tin trước khi gửi</h2>
          {needsWeekdays ? (
            <div>
              <p className="text-[14px] text-[var(--muted)]">Lịch chính thức hàng tuần (các thứ đã chọn)</p>
              <ul className="mt-1.5 list-disc pl-5 text-[15px] font-bold">
                {weekdays.map((d, i) => (
                  <li key={i}>Buổi thứ {i + 1}: {formatWeekdayVi(d)}{needsWeeklyTimes ? `, ${weeklyTimes[i].start}–${weeklyTimes[i].end}` : ""}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {needsTrial ? (
            <div>
              <p className="text-[14px] text-[var(--muted)]">Buổi học đầu tiên (làm mốc xác nhận tiếp tục sau 24 giờ)</p>
              <p className="text-[15px] font-bold mt-1">
                Ngày {formatVnDate(trialDate)} · {trialStartTime} – {trialEndTime}
              </p>
            </div>
          ) : null}
          <div className="flex flex-wrap justify-between gap-3 pt-2">
            <Button variant="secondary" onClick={() => setStep("form")} disabled={submitting}>
              Chỉnh sửa
            </Button>
            <Button loading={submitting} loadingText="Đang gửi…" onClick={() => void handleSubmit()}>
              Gửi thông báo lịch học
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="space-y-5 tb-panel-enter">
          {ctx.is_overdue ? (
            <div className="rounded-[var(--radius-control)] border border-[var(--warning-line)] bg-[var(--warning-bg)] p-3.5 flex items-start gap-2.5 text-[14px]">
              <AlertTriangle className="h-5 w-5 text-[var(--warning)] shrink-0 mt-0.5" aria-hidden="true" />
              <span>Đã qua mốc 24 giờ dự kiến. Lớp học vẫn đang hiệu lực — vui lòng hoàn tất gửi thông báo lịch học ngay để đồng bộ với người học.</span>
            </div>
          ) : null}

          <ErrorSummary errors={validationErrors} focusTrigger={focusTrigger} />

          {errorMessage ? (
            <p role="alert" className="text-[14px] font-bold text-[var(--error)]">
              {errorMessage}
            </p>
          ) : null}

          {needsWeekdays ? (
            <section className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-[var(--ink)]">1. Lịch học hàng tuần</h2>
                <p className="text-[14px] text-[var(--muted)]">
                  {needsWeeklyTimes ? "Chọn thứ và giờ học cho từng buổi trong tuần." : "Chọn thứ học cho từng buổi trong tuần."}
                </p>
              </div>
              {Array.isArray(ctx.posted_slots) && ctx.posted_slots.length > 0 ? (
                <div className="rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--soft)] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[14px] font-bold text-[var(--ink)]">Khung giờ rảnh người học đã đăng</p>
                    <Badge variant="neutral">
                      Thời lượng mỗi buổi: {formatDurationMinutesVi(ctx.session_duration_minutes)}
                    </Badge>
                  </div>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[14px] text-[var(--ink)]">
                    {ctx.posted_slots.map((slot, slotIdx) => (
                      <li key={slotIdx} className="rounded-[var(--radius-control)] bg-[var(--surface)] border border-[var(--line)] px-3 py-1.5 font-medium">
                        {formatWeekdayVi(slot.day_of_week)}: {String(slot.start_time).slice(0, 5)} – {String(slot.end_time).slice(0, 5)}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <div className="space-y-3">
                {weekdays.map((day, idx) => {
                  const chosenElsewhere = enforceDistinctWeekdays
                    ? new Set(weekdays.filter((d, i) => d && i !== idx))
                    : new Set<string>();
                  const err = validationErrors.find((e) => e.fieldId === `weekday-${idx}`)?.message;
                  return (
                    <div key={idx} className="space-y-2">
                    <WeekdayCombobox
                      id={`weekday-${idx}`}
                      label={`Buổi thứ ${idx + 1}`}
                      value={day}
                      options={ctx.available_weekdays}
                      selectedElsewhere={chosenElsewhere}
                      onChange={(next) => {
                        setWeekdays((prev) => prev.map((v, i) => (i === idx ? next : v)));
                        setValidationErrors((prev) => prev.filter((e) => e.fieldId !== `weekday-${idx}`));
                      }}
                      error={err}
                    />
                    {needsWeeklyTimes ? (
                      <div className="grid grid-cols-2 gap-3">
                        <label className="text-[14px]">Giờ bắt đầu
                          <Time24Select
                            id={`weekly-start-${idx}`}
                            value={weeklyTimes[idx]?.start ?? ""}
                            onChange={(next) => {
                              const suggestedEnd = computeAutoEndTime(next, ctx.session_duration_minutes);
                              setWeeklyTimes((prev) =>
                                prev.map((v, i) =>
                                  i === idx ? { start: next, end: next ? suggestedEnd || v.end : "" } : v,
                                ),
                              );
                            }}
                          />
                        </label>
                        <label className="text-[14px]">Giờ kết thúc
                          <Time24Select id={`weekly-end-${idx}`} value={weeklyTimes[idx]?.end ?? ""} onChange={(next) => setWeeklyTimes((prev) => prev.map((v, i) => i === idx ? { ...v, end: next } : v))} />
                        </label>
                      </div>
                    ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : (
            <section className="space-y-2">
              <h2 className="text-lg font-bold text-[var(--ink)]">1. Lịch học hàng tuần (cố định từ tin đăng)</h2>
              <div className="flex flex-wrap gap-2">
                {ctx.available_weekdays.map((d) => (
                  <Badge key={d} variant="neutral">
                    {formatWeekdayVi(d)}
                  </Badge>
                ))}
              </div>
            </section>
          )}

          {needsTrial ? (
            <section className="space-y-4 border-t border-[var(--line)] pt-5">
              <div>
                <h2 className="text-lg font-bold text-[var(--ink)]">
                  {needsWeekdays ? "2. Buổi dạy đầu tiên" : "2. Thời gian buổi dạy đầu tiên"}
                </h2>
                <p className="text-[14px] text-[var(--muted)]">
                  Nhập thời gian buổi dạy đầu tiên đã thống nhất với người học.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="trial-date" className="block text-[14px] font-bold">
                    Ngày dạy đầu tiên <span className="text-[var(--error)]">*</span>
                  </label>
                  <div className="relative">
                    <Calendar className="h-4 w-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <input
                      id="trial-date"
                      type="date"
                      value={trialDate}
                      onChange={(e) => setTrialDate(e.target.value)}
                      className="w-full min-h-[44px] rounded-[var(--radius-pill)] border border-[var(--line)] pl-10 pr-4 text-[15px]"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="trial-start" className="block text-[14px] font-bold">
                    Giờ bắt đầu <span className="text-[var(--error)]">*</span>
                  </label>
                  <Time24Select
                    id="trial-start"
                    value={trialStartTime}
                    onChange={(next) => {
                      setTrialStartTime(next);
                      if (!next) {
                        setTrialEndTime("");
                        return;
                      }
                      const suggestedEnd = computeAutoEndTime(next, ctx.session_duration_minutes);
                      if (suggestedEnd) setTrialEndTime(suggestedEnd);
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="trial-end" className="block text-[14px] font-bold">
                    Giờ kết thúc <span className="text-[var(--error)]">*</span>
                  </label>
                  <Time24Select id="trial-end" value={trialEndTime} onChange={setTrialEndTime} />
                </div>
              </div>
            </section>
          ) : null}

          <div className="flex justify-end pt-2">
            <Button onClick={handleReviewClick}>Kiểm tra thông tin</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
