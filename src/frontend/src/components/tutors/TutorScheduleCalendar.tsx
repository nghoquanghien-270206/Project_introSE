"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { getMyTutorSchedule, getVerificationStatus } from "@/lib/tutors/api";
import { buildWeekOverlays } from "@/lib/tutors/scheduleOverlap";
import {
  TEACHING_FORMAT_LABELS,
  formatDateVn,
  type MonitoringFilter,
  type ScheduleLessonEntry,
  type TutorScheduleResponse,
  type VerificationStatusResponse,
} from "@/lib/tutors/types";
import { AlertTriangle, Calendar, ChevronLeft, ChevronRight, List, RotateCcw } from "lucide-react";
import { Dialog } from "@/components/ui/Dialog";
import { StatusBadge, TutorSkeleton } from "./StatusBadge";
import "./tutor-motion.css";

const WEEKDAY_VI = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];

function addDaysIso(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function getWeekDates(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysIso(weekStart, i));
}

function formatPaymentPlanLabel(plan: string | null | undefined, rate: number | null | undefined): string {
  if (!plan) return "Chưa có thông tin gói phí";
  const pct = rate != null ? ` (${Math.round(rate * 100)}%)` : "";
  if (plan === "prepaid") return `Trả trước${pct}`;
  if (plan === "postpaid") return `Trả sau${pct}`;
  return `${plan}${pct}`;
}

function formatScheduleModeLabel(mode: string): string {
  if (mode === "fixed") return "Lịch cố định";
  if (mode === "flexible" || mode === "arrange_later") return "Lịch linh hoạt";
  return "Chưa rõ hình thức xếp lịch";
}

function formatLessonTypeLabel(lessonType: ScheduleLessonEntry["lesson_type"]): string {
  if (lessonType === "trial") return "Buổi học thử";
  if (lessonType === "official") return "Buổi chính thức";
  return "Chưa rõ loại buổi";
}

export function TutorScheduleCalendar() {
  const { user, isTutor, mode, switchMode } = useAuth();
  const accountId = user?.id || "";
  const [weekStart, setWeekStart] = useState<string | undefined>(undefined);
  const [monitoringFilter, setMonitoringFilter] = useState<MonitoringFilter>("monitoring");
  const [viewMode, setViewMode] = useState<"week" | "list">("week");
  const [compareId, setCompareId] = useState<string>("");
  const [reportDialogOpen, setReportDialogOpen] = useState(false);

  const [data, setData] = useState<TutorScheduleResponse | null>(null);
  const [suspendedInfo, setSuspendedInfo] = useState<VerificationStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    if (!isTutor || mode !== "tutor") {
      if (!isTutor && accountId) {
        setLoading(true);
        try {
          const vs = await getVerificationStatus();
          setSuspendedInfo(vs);
        } catch {
          setSuspendedInfo(null);
        } finally {
          setLoading(false);
        }
        return;
      }
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await getMyTutorSchedule({
        week_start: weekStart,
        monitoring_filter: monitoringFilter,
      });
      setData(res);
      if (!weekStart) setWeekStart(res.week_start);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chưa tải được lịch dạy.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTutor, mode, weekStart, monitoringFilter]);

  const weekDates = useMemo(
    () => (data ? getWeekDates(data.week_start) : []),
    [data]
  );

  // Instant client-side overlay computation when toggling Đối chiếu giờ rảnh
  const overlays = useMemo(() => {
    if (!data || !compareId) return [];
    const target = data.unresolved_classes.find((c) => c.engagement_id === compareId);
    if (!target) return [];
    return buildWeekOverlays(
      weekDates,
      target.request_availability_slots,
      data.lessons,
      target.engagement_id
    );
  }, [data, compareId, weekDates]);

  const sortedReportableClasses = useMemo(() => {
    const items = data?.reportable_classes ?? [];
    if (!compareId) return items;
    return [...items].sort((a, b) =>
      a.engagement_id === compareId ? -1 : b.engagement_id === compareId ? 1 : 0
    );
  }, [data?.reportable_classes, compareId]);

  const isAccountSuspended =
    !isTutor &&
    (suspendedInfo?.tutor_profile?.verification_status === "suspended" ||
      suspendedInfo?.suspension?.verification_status === "suspended");

  if (isAccountSuspended) {
    const reasonText =
      suspendedInfo?.suspension?.suspended_reason ||
      suspendedInfo?.tutor_profile?.suspended_reason;
    return (
      <section className="mx-auto max-w-[720px] tutor-view-fade rounded-2xl border border-[var(--error-line)] bg-[var(--surface)] p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[24px] sm:text-[32px] font-bold text-[var(--ink)]">
            Tài khoản gia sư đang bị tạm ngưng
          </h1>
          <StatusBadge tone="suspended" label="Tạm ngưng" />
        </div>
        <p className="text-[16px] text-[var(--muted)]">
          Lịch dạy và công cụ báo lịch học hiện tạm khóa trong thời gian hồ sơ gia sư bị tạm ngưng.
        </p>
        {reasonText && (
          <div className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 space-y-1">
            <p className="text-sm font-bold text-[var(--error)]">Lý do tạm ngưng</p>
            <p className="text-[14px] text-[var(--ink)]">{reasonText}</p>
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <Link href="/verification-status" className="shared-button">
            Xem trạng thái xác minh
          </Link>
          <Link href="/tutors/register" className="shared-button secondary">
            Nộp lại hồ sơ gia sư
          </Link>
        </div>
      </section>
    );
  }

  if (!isTutor || mode !== "tutor") {
    return (
      <section className="mx-auto max-w-[720px] tutor-view-fade rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4 shadow-sm">
        <h1 className="text-[24px] font-bold text-[var(--ink)]">Lịch dạy</h1>
        <p className="text-[16px] text-[var(--muted)]">
          {!isTutor
            ? "Bạn cần được xác minh làm gia sư để xem lịch giảng dạy."
            : "Vui lòng chuyển sang chế độ Gia sư trên thanh điều hướng để xem lịch dạy."}
        </p>
        <div className="flex flex-wrap gap-3">
          {isTutor ? (
            <button
              type="button"
              onClick={() => void switchMode("tutor")}
              className="shared-button tutor-btn-press"
            >
              Chuyển sang chế độ Gia sư
            </button>
          ) : null}
          <Link href="/verification-status" className="shared-button secondary">
            Xem trạng thái xác minh
          </Link>
          <Link href="/" className={isTutor ? "shared-button secondary" : "shared-button"}>
            Về trang chủ
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6 tutor-view-fade">
      <section className="rounded-2xl border border-[#e3cc8c] bg-[linear-gradient(135deg,#f8ecc6_0%,#f1df9d_100%)] p-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <h1 className="text-[24px] sm:text-[32px] font-bold text-[var(--ink)]">Lịch dạy</h1>
          <p className="text-[14px] text-[var(--muted)] mt-1">
            Lịch chỉ đọc theo múi giờ Việt Nam (UTC+7) trong giai đoạn theo dõi 30 ngày đầu của từng lớp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-feature-slot="schedule-report"
            onClick={() => setReportDialogOpen(true)}
            className="shared-button tutor-btn-press"
          >
            <Calendar size={16} aria-hidden="true" />
            Báo lịch học
          </button>

          {/* Desktop Week / List Toggle */}
          <div className="hidden lg:flex items-center rounded-full border border-[var(--line)] bg-[var(--soft)] p-1">
            <button
              type="button"
              onClick={() => setViewMode("week")}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-[14px] font-bold transition-colors ${
                viewMode === "week" ? "bg-[var(--surface)] text-[var(--accent)] shadow-sm" : "text-[var(--muted)]"
              }`}
            >
              <Calendar size={16} aria-hidden="true" />
              Theo tuần
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-[14px] font-bold transition-colors ${
                viewMode === "list" ? "bg-[var(--surface)] text-[var(--accent)] shadow-sm" : "text-[var(--muted)]"
              }`}
            >
              <List size={16} aria-hidden="true" />
              Danh sách
            </button>
          </div>
        </div>
      </section>

      {/* Filter & Week Controls */}
      <div className="grid gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 md:grid-cols-12 md:items-center">
        <div className="md:col-span-4 flex items-center gap-2">
          <button
            type="button"
            aria-label="Tuần trước"
            disabled={!data}
            onClick={() => data && setWeekStart(addDaysIso(data.week_start, -7))}
            className="shared-icon-button border border-[var(--line)]"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <span className="flex-1 text-center text-[14px] font-bold text-[var(--ink)]">
            {data
              ? `${formatDateVn(data.week_start)} – ${formatDateVn(data.week_end)}`
              : "Đang tải tuần…"}
          </span>
          <button
            type="button"
            aria-label="Tuần sau"
            disabled={!data}
            onClick={() => data && setWeekStart(addDaysIso(data.week_start, 7))}
            className="shared-icon-button border border-[var(--line)]"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="md:col-span-4">
          <select
            aria-label="Lọc trạng thái theo dõi"
            value={monitoringFilter}
            onChange={(e) => setMonitoringFilter(e.target.value as MonitoringFilter)}
            className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] font-bold"
          >
            <option value="monitoring">Đang được theo dõi</option>
            <option value="ended">Đã kết thúc theo dõi</option>
          </select>
        </div>

        <div className="md:col-span-4">
          <select
            aria-label="Đối chiếu giờ rảnh"
            value={compareId}
            onChange={(e) => setCompareId(e.target.value)}
            className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] font-bold"
          >
            <option value="">Đối chiếu giờ rảnh: Tắt</option>
            {data?.unresolved_classes.map((cls) => (
              <option key={cls.engagement_id} value={cls.engagement_id}>
                {cls.class_title} ({cls.learner_display_name})
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3" role="status" aria-label="Đang tải lịch dạy">
          <TutorSkeleton className="h-28 w-full" />
          <TutorSkeleton className="h-28 w-full" />
        </div>
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-[var(--error-line)] bg-[var(--error-bg)] p-6 space-y-3">
          <p className="text-[16px] text-[var(--error)]">{error}</p>
          <button type="button" onClick={() => void load()} className="shared-button tutor-btn-press">
            <RotateCcw size={16} aria-hidden="true" />
            Thử lại
          </button>
        </div>
      ) : !data || (data.lessons.length === 0 && overlays.length === 0) ? (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-2">
          <p className="text-[18px] font-bold text-[var(--ink)]">
            Không có buổi học nào trong khoảng thời gian này
          </p>
          <p className="text-[14px] text-[var(--muted)]">
            Bạn có thể chuyển tuần hoặc chọn lớp ở mục Đối chiếu giờ rảnh để xem khung giờ trống của người học.
          </p>
        </div>
      ) : (
        <div key={`${viewMode}-${data.week_start}-${compareId}`} className="tutor-view-fade space-y-4">
          {/* Desktop Week Grid */}
          {viewMode === "week" && (
            <div className="hidden lg:grid lg:grid-cols-7 gap-3">
              {weekDates.map((isoDate, idx) => {
                const dayLessons = data.lessons.filter((l) => l.date === isoDate);
                const dayOverlays = overlays.filter((o) => o.date === isoDate);
                return (
                  <div
                    key={isoDate}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3 space-y-2.5 min-h-[220px]"
                  >
                    <div className="border-b border-[var(--line)] pb-2">
                      <p className="text-[14px] font-bold text-[var(--ink)]">{WEEKDAY_VI[idx]}</p>
                      <p className="text-[12px] text-[var(--muted)]">{formatDateVn(isoDate)}</p>
                    </div>

                    {dayOverlays.map((ov, ovIdx) => (
                      <div
                        key={`${ov.engagement_id}-${ovIdx}`}
                        className="tutor-item-enter rounded-xl border-2 border-dashed border-[var(--accent)] bg-[var(--soft)] p-2.5 space-y-1.5 text-[12px]"
                      >
                        <p className="font-bold text-[var(--accent)]">
                          Giờ rảnh của người học · Chưa thống nhất lịch
                        </p>
                        <p className="font-bold text-[var(--ink)]">
                          {ov.start_time} – {ov.end_time}
                        </p>
                        <div className="space-y-1">
                          {ov.segments.map((seg, sIdx) => (
                            <div
                              key={sIdx}
                              className={`rounded-md px-2 py-1 ${
                                seg.kind === "conflict"
                                  ? "bg-[var(--warning-bg)] text-[var(--warning)] font-bold"
                                  : "bg-[var(--surface)] text-[var(--ink)]"
                              }`}
                            >
                              {seg.start_time}–{seg.end_time} ·{" "}
                              {seg.kind === "conflict"
                                ? `Trùng với ${seg.conflicting_classes.join(", ")}`
                                : "Phù hợp"}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}

                    {dayLessons.map((lesson) => (
                      <div
                        key={lesson.entry_id}
                        className={`rounded-xl border p-2.5 space-y-1 text-[12px] ${
                          lesson.status === "cancelled"
                            ? "border-[var(--line)] bg-[var(--paper)] opacity-75"
                            : "border-[var(--line)] bg-[var(--surface)] shadow-sm"
                        }`}
                      >
                        <p className="font-bold text-[var(--ink)]">
                          {lesson.start_time} – {lesson.end_time}
                        </p>
                        <p className="font-bold text-[var(--accent)]">{lesson.class_title}</p>
                        <p className="text-[var(--muted)]">
                          {formatLessonTypeLabel(lesson.lesson_type)} ·{" "}
                          {lesson.status === "cancelled" ? "Đã hủy" : "Đã ghi nhận"}
                        </p>
                        {lesson.overlap_warnings.map((w, wIdx) => (
                          <p
                            key={wIdx}
                            className="flex items-start gap-1 rounded bg-[var(--warning-bg)] p-1.5 font-bold text-[var(--warning)]"
                          >
                            <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                            <span>
                              Trùng {w.start_time}–{w.end_time} với {w.conflicting_class_title}
                            </span>
                          </p>
                        ))}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}

          {/* Chronological Date-Grouped List (always on mobile/tablet; optional on desktop) */}
          <div className={viewMode === "list" ? "space-y-4" : "lg:hidden space-y-4"}>
            {weekDates.map((isoDate, idx) => {
              const dayLessons = data.lessons.filter((l) => l.date === isoDate);
              const dayOverlays = overlays.filter((o) => o.date === isoDate);
              if (dayLessons.length === 0 && dayOverlays.length === 0) return null;
              return (
                <section
                  key={isoDate}
                  className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-3"
                >
                  <h2 className="text-[16px] font-bold text-[var(--ink)] border-b border-[var(--line)] pb-2">
                    {WEEKDAY_VI[idx]} · {formatDateVn(isoDate)}
                  </h2>

                  {dayOverlays.map((ov, ovIdx) => (
                    <div
                      key={`${ov.engagement_id}-${ovIdx}`}
                      className="tutor-item-enter rounded-xl border-2 border-dashed border-[var(--accent)] bg-[var(--soft)] p-3.5 space-y-2 text-[14px]"
                    >
                      <p className="font-bold text-[var(--accent)]">
                        Giờ rảnh của người học · Chưa thống nhất lịch ({ov.start_time} – {ov.end_time})
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {ov.segments.map((seg, sIdx) => (
                          <span
                            key={sIdx}
                            className={`rounded-lg px-2.5 py-1 text-[12px] font-bold ${
                              seg.kind === "conflict"
                                ? "bg-[var(--warning-bg)] text-[var(--warning)]"
                                : "bg-[var(--surface)] text-[var(--ink)]"
                            }`}
                          >
                            {seg.start_time}–{seg.end_time}:{" "}
                            {seg.kind === "conflict"
                              ? `Trùng ${seg.conflicting_classes.join(", ")}`
                              : "Khả dụng"}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}

                  {dayLessons.map((lesson) => (
                    <div
                      key={lesson.entry_id}
                      className={`rounded-xl border p-4 space-y-1.5 text-[14px] ${
                        lesson.status === "cancelled"
                          ? "border-[var(--line)] bg-[var(--paper)] opacity-75"
                          : "border-[var(--line)] bg-[var(--surface)]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[var(--ink)]">
                          {lesson.start_time} – {lesson.end_time} · {lesson.class_title}
                        </span>
                        <span className="text-[12px] font-bold text-[var(--muted)]">
                          {formatLessonTypeLabel(lesson.lesson_type)} ·{" "}
                          {lesson.status === "cancelled" ? "Đã hủy" : "Đã ghi nhận"}
                        </span>
                      </div>
                      <p className="text-[var(--muted)]">
                        Người học: <strong>{lesson.learner_display_name}</strong> ·{" "}
                        {TEACHING_FORMAT_LABELS[lesson.learning_mode]} ·{" "}
                        {formatScheduleModeLabel(lesson.schedule_type)}
                      </p>
                      <p className="text-[12px] text-[var(--muted)]">
                        Gói phí:{" "}
                        {formatPaymentPlanLabel(lesson.payment_plan, lesson.commission_rate)} · Theo dõi:{" "}
                        {lesson.monitoring_start_date && lesson.monitoring_end_date
                          ? `${formatDateVn(lesson.monitoring_start_date)} – ${formatDateVn(
                              lesson.monitoring_end_date
                            )}`
                          : "Chưa có ngày theo dõi"}
                      </p>
                      {lesson.overlap_warnings.map((w, wIdx) => (
                        <p
                          key={wIdx}
                          className="flex items-center gap-1.5 rounded-lg bg-[var(--warning-bg)] px-3 py-1.5 text-[12px] font-bold text-[var(--warning)]"
                        >
                          <AlertTriangle size={14} className="shrink-0" aria-hidden="true" />
                          <span>
                            Trùng khung giờ {w.start_time}–{w.end_time} với {w.conflicting_class_title}
                          </span>
                        </p>
                      ))}
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {reportDialogOpen && (
        <Dialog
          onClose={() => setReportDialogOpen(false)}
          title="Báo lịch học"
        >
        {sortedReportableClasses.length === 0 ? (
          <div className="space-y-4">
            <p className="text-[15px] text-[var(--ink)]">
              Hiện chưa có lớp nào đủ điều kiện báo lịch học.
            </p>
            <p className="text-[14px] text-[var(--muted)]">
              Chỉ các lớp đã mở liên hệ, chưa báo lịch và không thuộc gói trả trước lịch cố định mới cần báo lịch tại đây.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setReportDialogOpen(false)}
                className="shared-button tutor-btn-press"
              >
                Đóng
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-[14px] text-[var(--ink)]">
              Chỉ hiển thị các lớp đã mở liên hệ và cần báo lịch.
            </p>
            <div className="space-y-3">
              {sortedReportableClasses.map((cls) => (
                <section
                  key={cls.engagement_id}
                  className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-[16px] text-[var(--ink)]">{cls.class_title}</strong>
                    {cls.engagement_id === compareId && (
                      <StatusBadge tone="approved" label="Đang đối chiếu" />
                    )}
                  </div>
                  <p className="text-[14px] text-[var(--muted)]">
                    Người học: {cls.learner_display_name} ·{" "}
                    {formatPaymentPlanLabel(cls.payment_plan, cls.commission_rate)} ·{" "}
                    {formatScheduleModeLabel(cls.schedule_type)}
                  </p>
                  <p className="text-[12px] text-[var(--muted)]">
                    Đã mở liên hệ · Cần báo lịch
                  </p>
                  <div>
                    <Link
                      href={`/bookings/${cls.engagement_id}/schedule-report`}
                      className="shared-button tutor-btn-press"
                      onClick={() => setReportDialogOpen(false)}
                    >
                      Báo lịch học
                    </Link>
                  </div>
                </section>
              ))}
            </div>
            <p className="text-[12px] text-[var(--muted)]">
              Các lớp trả trước lịch cố định, đã báo lịch hoặc chưa mở liên hệ không hiển thị tại đây.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setReportDialogOpen(false)}
                className="shared-button secondary tutor-btn-press"
              >
                Đóng
              </button>
            </div>
          </div>
        )}
        </Dialog>
      )}
    </div>
  );
}
