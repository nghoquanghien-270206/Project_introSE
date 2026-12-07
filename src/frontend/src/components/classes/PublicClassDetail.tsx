"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, RotateCcw, ShieldCheck } from "lucide-react";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { Dialog } from "@/components/ui/Dialog";
import { useAuth } from "@/context/AuthContext";
import { authDestination } from "@/lib/authReturn";
import { isSupabaseConfigured } from "@/lib/supabase";
import { getVerificationStatus } from "@/lib/tutors/api";
import {
  applyToClass,
  fetchClassViewerState,
  fetchPublicClassDetail,
  TuitionApiError,
} from "@/lib/tuition/api";
import {
  APPLICATION_STATUS_META,
  DAY_LABEL_BY_VALUE,
  GRADE_LABEL_BY_VALUE,
  TUITION_STATUS_META,
  type ClassApplicationSummary,
  type ClassViewerState,
  type PublicClassDetail as PublicClassDetailType,
} from "@/lib/tuition/constants";
import {
  formatDurationMinutes,
  formatPublicClassLocation,
  formatScheduleSummary,
  formatTuitionRate,
  formatVnd,
  FOUR_WEEK_ESTIMATE_DISCLAIMER,
} from "@/lib/tuition/formatters";

const BADGE_CLASSES: Record<"success" | "warning" | "neutral" | "danger", string> = {
  success: "bg-[#e9f5ed] text-[#21573f] border-[#bbdecb]",
  warning: "bg-[#fff7dc] text-[#805400] border-[#e8c76e]",
  neutral: "bg-soft text-muted border-line",
  danger: "bg-[#fff0ef] text-[#8a242b] border-[#edc6c2]",
};

interface PublicClassDetailProps {
  classId: string;
}

export function PublicClassDetail({ classId }: PublicClassDetailProps) {
  const { user, profile, mode, isTutor, isLoading: authLoading, switchMode } = useAuth();
  const signedIn = Boolean(user || profile);

  const [detail, setDetail] = useState<PublicClassDetailType | null>(null);
  const [viewerState, setViewerState] = useState<ClassViewerState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [viewerError, setViewerError] = useState("");
  const [switchingRole, setSwitchingRole] = useState(false);
  const [isSuspendedTutor, setIsSuspendedTutor] = useState(false);
  const [suspendedReason, setSuspendedReason] = useState<string | null>(null);

  const [applyOpen, setApplyOpen] = useState(false);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [proposedRateInput, setProposedRateInput] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [applyError, setApplyError] = useState("");
  const [applying, setApplying] = useState(false);
  const [submittedApp, setSubmittedApp] = useState<ClassApplicationSummary | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError("");
    setSubmittedApp(null);
    setViewerState(null);
    try {
      const data = await fetchPublicClassDetail(classId);
      setDetail(data);
    } catch (err) {
      setError(
        err instanceof TuitionApiError
          ? err.message
          : "Không tìm thấy thông tin lớp học hoặc máy chủ tạm gián đoạn.",
      );
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [classId]);

  const loadViewerState = useCallback(async () => {
    if (authLoading || !signedIn || !detail) {
      setViewerState(null);
      setViewerError("");
      return;
    }
    setViewerError("");
    try {
      const state = await fetchClassViewerState(classId);
      setViewerState(state);
      if (state.existing_application) {
        setSubmittedApp(state.existing_application);
      }
    } catch (err) {
      setViewerState(null);
      setViewerError(
        err instanceof TuitionApiError
          ? err.message
          : "Chưa kiểm tra được điều kiện ứng tuyển hiện tại.",
      );
    }
  }, [authLoading, classId, detail, mode, profile?.id, signedIn, user?.id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    loadViewerState();
  }, [loadViewerState]);

  useEffect(() => {
    if (authLoading || !signedIn || isTutor || !isSupabaseConfigured) {
      setIsSuspendedTutor((prev) => (prev ? false : prev));
      setSuspendedReason((prev) => (prev !== null ? null : prev));
      return;
    }
    let cancelled = false;
    getVerificationStatus()
      .then((status) => {
        if (cancelled) return;
        const suspended =
          status.tutor_profile?.verification_status === "suspended" ||
          status.suspension?.verification_status === "suspended";
        setIsSuspendedTutor(suspended);
        setSuspendedReason(
          suspended
            ? status.suspension?.suspended_reason || status.tutor_profile?.suspended_reason || null
            : null,
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authLoading, isTutor, profile?.id, signedIn, user?.id]);

  const handleOpenApply = () => {
    setApplyError("");
    if (!signedIn) {
      setAuthDialogOpen(true);
      return;
    }
    setApplyOpen(true);
  };

  const handleSwitchToTutor = async () => {
    setSwitchingRole(true);
    try {
      const res = await switchMode("tutor");
      if (!res.success) {
        setViewerError(res.error || "Chưa chuyển sang chế độ Gia sư được.");
      } else {
        await loadViewerState();
      }
    } finally {
      setSwitchingRole(false);
    }
  };

  const handleConfirmApply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!detail) return;
    setApplyError("");

    let parsedRate: number | null = null;
    if (proposedRateInput.trim()) {
      const numeric = Number(proposedRateInput);
      if (!Number.isFinite(numeric) || numeric <= 0) {
        setApplyError("Học phí đề xuất phải là số dương lớn hơn 0.");
        return;
      }
      parsedRate = numeric;
    }

    setApplying(true);
    try {
      const created = await applyToClass(detail.id, {
        note: noteInput.trim(),
        proposed_rate: parsedRate,
        proposed_rate_unit: detail.price_unit,
      });
      setSubmittedApp(created);
      setViewerState({
        can_apply: false,
        reason: "already_applied",
        message: "Bạn đã gửi đơn ứng tuyển cho lớp học này rồi.",
        existing_application: created,
      });
      setApplyOpen(false);
    } catch (err) {
      setApplyError(
        err instanceof TuitionApiError
          ? err.message
          : "Không gửi được đơn ứng tuyển. Vui lòng thử lại.",
      );
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-line bg-surface p-6 text-sm text-muted">
          Đang tải chi tiết lớp học…
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto max-w-[920px] px-4 py-8 sm:px-6 lg:px-8 space-y-4">
        <Link
          href="/classes"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Bảng tin lớp
        </Link>
        <div className="rounded-2xl border border-[var(--error-line)] bg-[var(--error-bg)] p-6 space-y-3">
          <h1 className="text-xl font-bold text-[var(--error)]">Không tìm thấy lớp học</h1>
          <p className="text-sm text-[var(--error)]">{error || "Lớp học không còn mở công khai."}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={loadDetail}
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-bold text-ink hover:bg-soft"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Thử lại
            </button>
            <Link
              href="/classes"
              className="inline-flex items-center rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white hover:bg-accent-hover"
            >
              Về bảng tin lớp
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const statusMeta = TUITION_STATUS_META[detail.status];
  const allSubjects = [detail.subject, ...detail.additional_subjects].join(", ");
  const shortCode = `REQ-${detail.id.slice(0, 6).toUpperCase()}`;
  const rateUnitLabel = detail.price_unit === "session" ? "₫/buổi" : "₫/giờ";
  const returnPath = `/classes/${detail.id}`;
  const signInNextHref = authDestination("/sign-in", returnPath);

  const existingApp = submittedApp || viewerState?.existing_application || null;
  const effectiveReason = existingApp
    ? "already_applied"
    : detail.recruitment_paused && viewerState?.reason === "ok"
      ? "recruitment_paused"
      : viewerState?.reason;

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div>
        <Link
          href="/classes"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Bảng tin lớp
        </Link>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-bold ${
              detail.recruitment_paused ? BADGE_CLASSES.warning : BADGE_CLASSES[statusMeta.tone]
            }`}
          >
            {detail.recruitment_paused ? "Đang tạm dừng tuyển" : statusMeta.label}
          </span>
          <span className="inline-flex items-center rounded-full border border-line bg-soft px-3 py-1 text-sm font-bold text-ink">
            {detail.schedule_type === "fixed" ? "Lịch cố định" : "Giờ rảnh linh hoạt"}
          </span>
          <span className="text-xs font-mono text-muted">{shortCode}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">{detail.title}</h1>
        <p className="text-sm text-muted">
          {allSubjects} · {GRADE_LABEL_BY_VALUE[detail.grade]} ·{" "}
          {detail.learning_mode === "online" ? "Trực tuyến (Online)" : "Trực tiếp (tại nhà)"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.65fr_1fr] items-start">
        <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8 shadow-sm space-y-6">
          <h2 className="text-xl font-bold text-ink">Thông tin lớp học</h2>

          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-sm font-bold text-muted">Môn học chính &amp; bổ sung</dt>
              <dd className="mt-0.5 font-bold text-ink">{allSubjects}</dd>
            </div>
            <div>
              <dt className="text-sm font-bold text-muted">Trình độ / Lớp</dt>
              <dd className="mt-0.5 font-bold text-ink">
                {GRADE_LABEL_BY_VALUE[detail.grade]}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-bold text-muted">Hình thức học</dt>
              <dd className="mt-0.5 font-normal text-ink">
                {detail.learning_mode === "online" ? "Trực tuyến (Online)" : "Trực tiếp (tại nhà)"}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-bold text-muted">Địa chỉ công khai</dt>
              <dd className="mt-0.5 font-normal text-ink">{formatPublicClassLocation(detail)}</dd>
            </div>
            <div>
              <dt className="text-sm font-bold text-muted">
                {detail.price_unit === "session" ? "Học phí/buổi" : "Học phí/giờ (lớp cũ)"}
              </dt>
              <dd className="mt-0.5 text-base font-bold text-accent">
                {formatTuitionRate(detail.budget, detail.price_unit)}
              </dd>
              {detail.price_unit === "hour" && (
                <p className="mt-0.5 text-sm text-[#805400]">
                  Lớp cũ lưu đơn vị theo giờ — không quy đổi sang theo buổi.
                </p>
              )}
            </div>
            <div>
              <dt className="text-sm font-bold text-muted">Thời lượng &amp; số buổi</dt>
              <dd className="mt-0.5 font-bold text-ink">
                {detail.sessions_per_week} buổi/tuần · {formatDurationMinutes(detail.session_minutes)}
              </dd>
            </div>
            {detail.four_week_estimate_vnd !== null && (
              <div className="sm:col-span-2 rounded-xl border border-line bg-soft p-3.5">
                <dt className="text-sm font-bold text-muted">{FOUR_WEEK_ESTIMATE_DISCLAIMER}</dt>
                <dd className="mt-0.5 text-base font-bold text-ink">
                  {formatVnd(detail.four_week_estimate_vnd)}
                </dd>
              </div>
            )}
          </dl>

          <div className="space-y-2 border-t border-line pt-4">
            <h3 className="text-base font-bold text-ink">Lịch học chính thức</h3>
            <p className="text-sm text-ink">{formatScheduleSummary(detail.schedule_slots)}</p>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-1">
              {detail.schedule_slots.map((slot, index) => (
                <li
                  key={`${slot.day_of_week}-${slot.start_time}-${index}`}
                  className="rounded-lg border border-line bg-soft px-3 py-2 text-sm text-ink"
                >
                  <strong>{DAY_LABEL_BY_VALUE[slot.day_of_week]}</strong>: {slot.start_time}–
                  {slot.end_time}
                </li>
              ))}
            </ul>
            {detail.schedule_type === "flexible" && (
              <p className="text-sm text-muted">
                Các khoảng giờ rảnh là lựa chọn để trao đổi sắp xếp {detail.sessions_per_week} buổi/tuần, không phải toàn bộ các khung giờ đều là buổi học phải trả phí.
              </p>
            )}
          </div>

          <div className="space-y-3 border-t border-line pt-4 text-sm">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
                Thông tin người học
              </h3>
              <p className="mt-1 text-ink">
                {detail.student_information || "Chưa cung cấp thêm."}
              </p>
            </div>
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
                Yêu cầu gia sư
              </h3>
              <p className="mt-1 text-ink">
                {detail.tutor_requirements || "Chưa có yêu cầu bổ sung."}
              </p>
            </div>
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
                Mục tiêu &amp; ghi chú học tập
              </h3>
              <p className="mt-1 text-ink">{detail.student_notes || "Chưa có ghi chú thêm."}</p>
            </div>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-950">
            <strong>Bảo vệ thông tin riêng tư:</strong> Tin chỉ hiển thị tên đường, quận/huyện và khu vực công khai. Số nhà cụ thể và thông tin liên hệ chỉ mở khóa theo quy trình giao lớp hợp lệ.
          </div>
        </section>

        <aside className="rounded-2xl border border-line bg-surface p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-accent">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-lg font-bold text-ink">Ứng tuyển lớp học</h2>
          </div>

          <p className="text-sm text-muted">
            Gia sư đã xác minh ở chế độ <strong>Gia sư</strong> có thể gửi tối đa 1 đơn ứng tuyển cho lớp này. Việc ứng tuyển chưa đồng nghĩa đã giao lớp và chưa phát sinh thanh toán.
          </p>

          {!authLoading && !signedIn && detail.recruitment_paused && (
            <div className="rounded-xl border border-[#e8c76e] bg-[#fff7dc] p-4 text-sm text-[#805400]">
              Lớp học hiện đang tạm dừng nhận đơn ứng tuyển mới.
            </div>
          )}

          {!authLoading && !signedIn && !detail.recruitment_paused && (
            <div className="space-y-3 rounded-xl border border-line bg-soft p-4">
              <p className="text-sm text-ink">
                Bạn cần đăng nhập bằng tài khoản Gia sư đã xác minh để gửi đơn ứng tuyển.
              </p>
              <div className="flex flex-col gap-2">
                <Link
                  href={signInNextHref}
                  className="inline-flex w-full items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-hover"
                >
                  Đăng nhập để ứng tuyển
                </Link>
                <button
                  type="button"
                  onClick={handleOpenApply}
                  className="inline-flex w-full items-center justify-center rounded-lg border border-line bg-surface px-4 py-2 text-sm font-bold text-ink hover:bg-soft"
                >
                  Ứng tuyển nhận lớp
                </button>
              </div>
            </div>
          )}

          {!authLoading && signedIn && viewerError && (
            <div className="rounded-xl border border-[var(--warning-line)] bg-[var(--warning-bg)] p-4 text-sm text-[var(--ink)] space-y-2">
              <p>{viewerError}</p>
              <button
                type="button"
                onClick={loadViewerState}
                className="min-h-[44px] rounded-lg border border-[var(--warning-line)] bg-surface px-3 py-1.5 text-sm font-bold text-[var(--warning)] hover:bg-soft"
              >
                Kiểm tra lại
              </button>
            </div>
          )}

          {!authLoading && signedIn && !viewerError && effectiveReason === "already_applied" && existingApp && (
            <div className={`rounded-xl border p-4 space-y-2 ${BADGE_CLASSES[APPLICATION_STATUS_META[existingApp.status].tone]}`}>
              <div className="flex items-center gap-2 font-bold text-sm">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Đã gửi đơn ứng tuyển
              </div>
              <p className="text-sm">
                Đơn của bạn đang ở trạng thái <strong>{APPLICATION_STATUS_META[existingApp.status].label}</strong>. Mỗi gia sư chỉ gửi 1 đơn cho mỗi lớp.
              </p>
              {existingApp.proposed_rate !== null && existingApp.proposed_rate_unit && (
                <p className="text-sm font-bold">
                  Học phí đề xuất:{" "}
                  {formatTuitionRate(existingApp.proposed_rate, existingApp.proposed_rate_unit)}
                </p>
              )}
              {existingApp.note && (
                <p className="text-sm">Lời nhắn: “{existingApp.note}”</p>
              )}
              <div className="pt-1">
                <Link
                  href="/applications"
                  className="inline-flex items-center rounded-lg border border-[#bbdecb] bg-white px-3 py-1.5 text-sm font-bold text-[#21573f] hover:bg-[#f4fbf7]"
                >
                  Xem ứng tuyển của tôi
                </Link>
              </div>
            </div>
          )}

          {!authLoading && signedIn && !viewerError && effectiveReason === "self_owned" && (
            <div className="rounded-xl border border-line bg-soft p-4 text-sm text-ink space-y-2">
              <p className="font-bold">Đây là yêu cầu học của chính bạn</p>
              <p className="text-sm text-muted">
                Hệ thống chặn tự ứng tuyển vào yêu cầu học do tài khoản của bạn đăng.
              </p>
              <Link
                href="/requests"
                className="inline-flex items-center rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-bold text-ink hover:bg-soft"
              >
                Về yêu cầu học của tôi
              </Link>
            </div>
          )}

          {!authLoading &&
            signedIn &&
            !viewerError &&
            (effectiveReason === "not_tutor_role" || effectiveReason === "not_verified_tutor") &&
            isSuspendedTutor && (
              <div className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 text-sm text-[var(--error)] space-y-2.5">
                <p className="font-bold">Hồ sơ gia sư đang tạm ngưng</p>
                <p className="text-sm">
                  Hồ sơ gia sư của bạn hiện đang bị tạm ngưng nên tạm thời không thể gửi đơn ứng tuyển lớp học.
                </p>
                {suspendedReason ? (
                  <p className="rounded-lg border border-[var(--error-line)] bg-surface px-3 py-2 text-sm text-[var(--error)]">
                    Lý do tạm ngưng: {suspendedReason}
                  </p>
                ) : null}
                <Link
                  href="/verification-status"
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--error-line)] bg-surface px-3 py-1.5 text-sm font-bold text-[var(--error)] hover:bg-soft"
                >
                  Xem trạng thái xác minh
                </Link>
              </div>
            )}

          {!authLoading && signedIn && !viewerError && effectiveReason === "not_tutor_role" && !isSuspendedTutor && (
            <div className="rounded-xl border border-[var(--warning-line)] bg-[var(--warning-bg)] p-4 text-sm text-[var(--ink)] space-y-3">
              <p className="font-bold">Cần ở chế độ Gia sư để ứng tuyển</p>
              <p className="text-sm">
                Bạn đang ở chế độ <strong>{mode === "learner" ? "Người học" : "Gia sư"}</strong>.
                {isTutor
                  ? " Chuyển sang chế độ Gia sư để nộp đơn nhận lớp."
                  : " Tài khoản của bạn hiện chưa đăng ký hoặc chưa có hồ sơ Gia sư được phê duyệt."}
              </p>
              {isTutor ? (
                <button
                  type="button"
                  disabled={switchingRole}
                  onClick={handleSwitchToTutor}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white hover:bg-accent-hover disabled:opacity-60"
                >
                  {switchingRole ? "Đang chuyển chế độ…" : "Chuyển sang chế độ Gia sư"}
                </button>
              ) : (
                <Link
                  href="/verification-status"
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--warning-line)] bg-surface px-3 py-1.5 text-sm font-bold text-[var(--warning)] hover:bg-soft"
                >
                  Đăng ký hoặc kiểm tra xác minh Gia sư
                </Link>
              )}
            </div>
          )}

          {!authLoading && signedIn && !viewerError && effectiveReason === "not_verified_tutor" && !isSuspendedTutor && (
            <div className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 text-sm text-[var(--error)] space-y-2">
              <p className="font-bold">Hồ sơ gia sư chưa đủ điều kiện ứng tuyển</p>
              <p className="text-sm">
                Chỉ gia sư có hồ sơ ở trạng thái <strong>đã xác minh</strong> mới được phép gửi đơn ứng tuyển lớp học.
              </p>
              <Link
                href="/verification-status"
                className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--error-line)] bg-surface px-3 py-1.5 text-sm font-bold text-[var(--error)] hover:bg-soft"
              >
                Kiểm tra trạng thái xác minh
              </Link>
            </div>
          )}

          {!authLoading && signedIn && !viewerError && effectiveReason === "recruitment_paused" && (
            <div className="rounded-xl border border-[var(--warning-line)] bg-[var(--warning-bg)] p-4 text-sm text-[var(--warning)]">
              Lớp học này hiện đang tạm dừng tuyển gia sư nên chưa nhận đơn ứng tuyển mới.
            </div>
          )}

          {!authLoading && signedIn && !viewerError && effectiveReason === "class_not_available" && (
            <div className="rounded-xl border border-line bg-soft p-4 text-sm text-muted">
              Lớp học này hiện không còn ở trạng thái đang tuyển để nhận đơn ứng tuyển mới.
            </div>
          )}

          {!authLoading && signedIn && !viewerError && effectiveReason === "ok" && (
            <button
              type="button"
              onClick={handleOpenApply}
              className="inline-flex w-full items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-hover"
            >
              Ứng tuyển nhận lớp
            </button>
          )}
        </aside>
      </div>

      {authDialogOpen && (
        <SignInRequired
          action="ứng tuyển lớp học"
          next={returnPath}
          onClose={() => setAuthDialogOpen(false)}
        />
      )}

      {applyOpen && (
        <Dialog
          title="Xác nhận gửi đơn ứng tuyển?"
          onClose={() => {
            if (!applying) setApplyOpen(false);
          }}
        >
          <form onSubmit={handleConfirmApply} className="space-y-4">
          <p className="text-sm text-muted">
            Bạn đang ứng tuyển vào lớp <strong>{detail.title}</strong> ({shortCode}). Quản trị viên sẽ xét duyệt hồ sơ ứng viên; việc gửi đơn chưa giao lớp và chưa phát sinh thanh toán.
          </p>

          <div className="rounded-lg border border-line bg-soft px-3.5 py-2.5 text-sm text-ink">
            Mức học phí yêu cầu của lớp:{" "}
            <strong>{formatTuitionRate(detail.budget, detail.price_unit)}</strong>
            {detail.session_minutes ? ` · ${formatDurationMinutes(detail.session_minutes)}` : ""}
          </div>

          <div className="space-y-1">
            <label htmlFor="apply-proposed-rate" className="block text-sm font-bold text-ink">
              Học phí đề xuất ({rateUnitLabel}) — tùy chọn
            </label>
            <input
              id="apply-proposed-rate"
              type="number"
              min={1000}
              step={1000}
              placeholder={`Để trống nếu đồng ý mức ${formatTuitionRate(detail.budget, detail.price_unit)}`}
              value={proposedRateInput}
              onChange={(e) => setProposedRateInput(e.target.value)}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
            />
            <p className="text-sm text-muted">
              Đơn vị đề xuất được khóa theo đơn vị của lớp (
              <strong>{detail.price_unit === "session" ? "theo buổi" : "theo giờ (lớp cũ)"}</strong>
              ), không quy đổi ngầm.
            </p>
          </div>

          <div className="space-y-1">
            <label htmlFor="apply-note" className="block text-sm font-bold text-ink">
              Lời nhắn gửi người học (tùy chọn)
            </label>
            <textarea
              id="apply-note"
              rows={3}
              maxLength={1000}
              placeholder="Giới thiệu ngắn gọn kinh nghiệm phù hợp với môn học và lịch học của lớp..."
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
            />
          </div>

          {applyError && (
            <p className="rounded-lg border border-[var(--error-line)] bg-[var(--error-bg)] px-3 py-2 text-sm text-[var(--error)]">
              {applyError}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={applying}
              onClick={() => setApplyOpen(false)}
              className="rounded-lg border border-line px-4 py-2 text-sm font-bold text-ink hover:bg-soft disabled:opacity-50"
            >
              Quay lại
            </button>
            <button
              type="submit"
              disabled={applying}
              aria-busy={applying}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white hover:bg-accent-hover disabled:opacity-60"
            >
              {applying ? "Đang gửi đơn…" : "Xác nhận ứng tuyển"}
            </button>
          </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
