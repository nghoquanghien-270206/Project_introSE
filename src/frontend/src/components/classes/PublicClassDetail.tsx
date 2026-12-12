"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, RotateCcw, ShieldCheck, Sparkles, XCircle } from "lucide-react";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { Dialog } from "@/components/ui/Dialog";
import { useAuth } from "@/context/AuthContext";
import { authDestination } from "@/lib/authReturn";
import { isSupabaseConfigured } from "@/lib/supabase";
import { getVerificationStatus } from "@/lib/tutors/api";
import {
  acceptDirectClass,
  applyToClass,
  declineDirectClass,
  fetchClassViewerState,
  fetchPublicClassDetail,
  TuitionApiError,
  TuitionOutcomeUnknownError,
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
  formatTuitionRate,
  formatVnd,
  FOUR_WEEK_ESTIMATE_DISCLAIMER,
} from "@/lib/tuition/formatters";

const BADGE_CLASSES: Record<"info" | "success" | "warning" | "neutral" | "danger", string> = {
  info: "bg-[#ebf3ff] text-[#1d4ed8] border-[#bfd7ff]",
  success: "bg-[#e9f5ed] text-[#21573f] border-[#bbdecb]",
  warning: "bg-[#fff7dc] text-[#805400] border-[#e8c76e]",
  neutral: "bg-soft text-muted border-line",
  danger: "bg-[#fff0ef] text-[#8a242b] border-[#edc6c2]",
};

interface PublicClassDetailProps {
  classId: string;
}

const DEFAULT_APPLY_NOTE = "Hân hạnh được kết nối học tập với bạn!";

function resolveSafeReturnTo(raw: string | null | undefined, fallback: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}

function PublicClassDetailContent({ classId }: PublicClassDetailProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profile, mode, isTutor, isLoading: authLoading, switchMode } = useAuth();
  const signedIn = Boolean(user || profile);
  const viewerScopeKey = `${user?.id || profile?.id || "guest"}:${mode}`;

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
  const [noteInput, setNoteInput] = useState(DEFAULT_APPLY_NOTE);
  const [applyError, setApplyError] = useState("");
  const [applyUncertain, setApplyUncertain] = useState(false);
  const [checkingApplyOutcome, setCheckingApplyOutcome] = useState(false);
  const [applying, setApplying] = useState(false);
  const [submittedApp, setSubmittedApp] = useState<ClassApplicationSummary | null>(null);

  const [directBusy, setDirectBusy] = useState(false);
  const [directError, setDirectError] = useState("");
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const [declinedClosureReason, setDeclinedClosureReason] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError("");
    setSubmittedApp(null);
    setViewerState(null);
    setDirectError("");
    setDeclinedClosureReason(null);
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
  }, [classId, viewerScopeKey]);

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
    if (authLoading) return;
    loadDetail();
  }, [authLoading, loadDetail]);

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
    setApplyUncertain(false);
    if (!signedIn) {
      setAuthDialogOpen(true);
      return;
    }
    const existingNote = (submittedApp || viewerState?.existing_application)?.note?.trim() || "";
    setNoteInput((prev) => {
      if (viewerState?.reason === "can_reapply" && existingNote && prev === DEFAULT_APPLY_NOTE) {
        return existingNote;
      }
      return prev.trim() ? prev : DEFAULT_APPLY_NOTE;
    });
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
    if (!detail || applying || applyUncertain) return;
    setApplyError("");
    setApplyUncertain(false);

    setApplying(true);
    try {
      const created = await applyToClass(detail.id, {
        note: noteInput.trim(),
        proposed_rate: null,
        proposed_rate_unit: detail.price_unit,
      });
      setSubmittedApp(created);
      setViewerState((prev) => ({
        can_apply: false,
        can_reapply: false,
        reason: "already_applied",
        message: "Bạn đã gửi đơn ứng tuyển cho lớp học này rồi.",
        existing_application: created,
        is_preferred_tutor: prev?.is_preferred_tutor,
      }));
      setApplyOpen(false);
    } catch (err) {
      if (err instanceof TuitionOutcomeUnknownError) {
        setApplyUncertain(true);
        setApplyError(err.message);
      } else if (err instanceof TuitionApiError) {
        setApplyError(err.message);
        if (err.status === 409) {
          void loadViewerState();
          void loadDetail();
        }
      } else {
        setApplyError("Không gửi được đơn ứng tuyển. Vui lòng thử lại.");
      }
    } finally {
      setApplying(false);
    }
  };

  const handleCheckApplyOutcome = async () => {
    if (!detail || checkingApplyOutcome) return;
    setCheckingApplyOutcome(true);
    try {
      const freshState = await fetchClassViewerState(detail.id);
      setViewerState(freshState);
      if (freshState.existing_application) {
        setSubmittedApp(freshState.existing_application);
      }
      if (freshState.existing_application?.status === "pending") {
        setApplyUncertain(false);
        setApplyError("");
        setApplyOpen(false);
      } else {
        setApplyUncertain(false);
        setApplyError(
          "Hệ thống chưa ghi nhận đơn đang chờ cho lớp này. Bạn có thể bấm gửi lại hoặc kiểm tra tại Ứng tuyển của tôi.",
        );
      }
    } catch (err) {
      setApplyError(
        err instanceof TuitionApiError
          ? err.message
          : "Vẫn chưa kiểm tra được trạng thái đơn. Vui lòng mở mục Ứng tuyển của tôi.",
      );
    } finally {
      setCheckingApplyOutcome(false);
    }
  };

  const handleAcceptDirect = async () => {
    if (!detail || directBusy) return;
    setDirectBusy(true);
    setDirectError("");
    try {
      const res = await acceptDirectClass(detail.id);
      router.push(res.redirect_path || `/transactions/${res.engagement_id}/plans`);
    } catch (err) {
      setDirectError(
        err instanceof TuitionApiError
          ? err.message
          : "Không thể xác nhận dạy lớp này lúc này. Vui lòng thử lại.",
      );
      setDirectBusy(false);
    }
  };

  const handleConfirmDeclineDirect = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!detail || directBusy) return;
    setDirectBusy(true);
    setDirectError("");
    try {
      const res = await declineDirectClass(detail.id, declineReason.trim());
      setDeclineOpen(false);
      setDeclinedClosureReason(
        res.closure_reason || "Bạn đã từ chối lời mời đăng ký học trực tiếp này.",
      );
      setViewerState((prev) =>
        prev
          ? {
              ...prev,
              can_apply: false,
              can_accept_direct: false,
              can_decline_direct: false,
              reason: "class_not_available",
              message: "Bạn đã từ chối lời mời đăng ký học trực tiếp.",
            }
          : prev,
      );
    } catch (err) {
      setDirectError(
        err instanceof TuitionApiError
          ? err.message
          : "Không thể từ chối lời mời dạy lúc này. Vui lòng thử lại.",
      );
    } finally {
      setDirectBusy(false);
    }
  };

  const backToBoardHref = resolveSafeReturnTo(
    searchParams?.get("returnTo"),
    mode === "tutor" ? "/#market" : "/classes",
  );

  if (loading) {
    return (
      <div className="w-full py-8">
        <div className="rounded-xl border border-line bg-surface p-6 text-sm text-muted">
          Đang tải chi tiết lớp học…
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="w-full py-8 space-y-4">
        <Link
          href={backToBoardHref}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"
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
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-bold text-ink hover:bg-soft"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Thử lại
            </button>
            <Link
              href={backToBoardHref}
              className="inline-flex min-h-[44px] items-center rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white hover:bg-accent-hover"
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
  const returnPath = `/classes/${detail.id}`;
  const signInNextHref = authDestination("/sign-in", returnPath);

  const existingApp = submittedApp || viewerState?.existing_application || null;
  const isDirectBooking = Boolean(detail.is_direct_booking || viewerState?.is_direct_booking);
  const directEngagementId = viewerState?.direct_engagement_id || null;
  const directExpiresAt = viewerState?.direct_booking_expires_at || detail.direct_booking_expires_at || null;
  const effectiveReason =
    viewerState?.reason === "can_reapply" && viewerState.can_apply && !detail.recruitment_paused
      ? "can_reapply"
      : existingApp
        ? "already_applied"
        : detail.recruitment_paused && viewerState?.reason === "ok"
          ? "recruitment_paused"
          : viewerState?.reason;
  const isReapplyMode = effectiveReason === "can_reapply";
  const isPreferredTutor = Boolean(!authLoading && signedIn && viewerState?.is_preferred_tutor === true);

  return (
    <div className="w-full py-4 sm:py-5 space-y-4 tb-page-enter">
      <div>
        <Link
          href={backToBoardHref}
          className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Bảng tin lớp
        </Link>
      </div>

      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-sm font-bold ${
              detail.recruitment_paused ? BADGE_CLASSES.warning : BADGE_CLASSES[statusMeta.tone]
            }`}
          >
            {detail.recruitment_paused ? "Đang tạm dừng tuyển" : statusMeta.label}
          </span>
          <span className="inline-flex items-center rounded-full border border-line bg-soft px-2.5 py-0.5 text-sm font-bold text-ink">
            {detail.schedule_type === "fixed" ? "Lịch cố định" : "Giờ rảnh linh hoạt"}
          </span>
          <span className="text-sm font-mono text-muted">{shortCode}</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">{detail.title}</h1>
        <p className="text-sm text-muted">
          {allSubjects} · {GRADE_LABEL_BY_VALUE[detail.grade]} ·{" "}
          {detail.learning_mode === "online" ? "Trực tuyến (Online)" : "Trực tiếp (tại nhà)"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.65fr_1fr] items-start">
        <section className="rounded-xl border border-line bg-surface p-4 sm:p-5 shadow-xs space-y-4">
          <h2 className="text-lg font-bold text-ink">Thông tin lớp học</h2>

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
              <dd className="mt-0.5 text-base font-bold text-accent tb-tabular">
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
              <dd className="mt-0.5 font-bold text-ink tb-tabular">
                {detail.sessions_per_week} buổi/tuần · {formatDurationMinutes(detail.session_minutes)}
              </dd>
            </div>
            {detail.four_week_estimate_vnd !== null && (
              <div className="sm:col-span-2 rounded-xl border border-line bg-soft p-3.5">
                <dt className="text-sm font-bold text-muted">{FOUR_WEEK_ESTIMATE_DISCLAIMER}</dt>
                <dd className="mt-0.5 text-base font-bold text-ink tb-tabular">
                  {formatVnd(detail.four_week_estimate_vnd)}
                </dd>
              </div>
            )}
          </dl>

          <div className="space-y-2 border-t border-line pt-4">
            <h3 className="text-base font-bold text-ink">
              {detail.schedule_type === "fixed" ? "Lịch học cố định" : "Giờ rảnh của người học"}
            </h3>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-1">
              {detail.schedule_slots.map((slot, index) => (
                <li
                  key={`${slot.day_of_week}-${slot.start_time}-${index}`}
                  className="rounded-lg border border-line bg-soft px-3 py-2 text-sm text-ink tb-tabular"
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
          {isPreferredTutor && !isDirectBooking && (
            <div
              role="status"
              data-testid="preferred-tutor-invite-banner"
              className="tb-alert-reveal rounded-xl border border-[#bbdecb] bg-[#e9f5ed] p-4 text-sm text-[#21573f] space-y-1.5"
            >
              <div className="flex items-center gap-2 font-bold">
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Bạn được người học đề xuất cho lớp này</span>
              </div>
              <p>
                Người học đã gửi lời mời ứng tuyển trực tiếp tới hồ sơ của bạn. Hãy kiểm tra lịch học, học phí và gửi đơn ứng tuyển nếu phù hợp — Quản trị viên vẫn sẽ xem xét và chọn gia sư chính thức.
              </p>
            </div>
          )}

          {isDirectBooking && isPreferredTutor && (
            <div
              role="status"
              data-testid="direct-booking-invite-banner"
              className="tb-alert-reveal rounded-xl border border-[#e8c76e] bg-[#fffaf0] p-4 text-sm text-[#734b00] space-y-1.5"
            >
              <div className="flex items-center gap-2 font-bold">
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Đăng ký học trực tiếp dành riêng cho bạn</span>
              </div>
              <p>
                Người học đã chọn bạn và gửi lớp này riêng tới hồ sơ của bạn. Bấm <strong>Xác nhận dạy</strong> để chuyển thẳng sang chọn phương án đóng phí, hoặc <strong>Từ chối dạy</strong> nếu chưa sắp xếp được lịch.
              </p>
              {directExpiresAt ? (
                <p className="font-bold">
                  Hạn phản hồi:{" "}
                  {new Date(directExpiresAt).toLocaleDateString("vi-VN")} (tự động hủy sau 7 ngày nếu chưa phản hồi).
                </p>
              ) : null}
            </div>
          )}

          <div className="flex items-center gap-2 text-accent">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-lg font-bold text-ink">
              {isDirectBooking ? "Xác nhận nhận lớp trực tiếp" : "Ứng tuyển lớp học"}
            </h2>
          </div>

          <p className="text-sm text-muted">
            {isDirectBooking
              ? "Lớp đăng ký trực tiếp không cần qua bước chọn ứng viên của Quản trị viên. Khi bạn xác nhận dạy, hệ thống sẽ chuyển ngay tới trang chọn phương án phí nhận lớp."
              : "Gia sư đã xác minh ở chế độ Gia sư có thể gửi tối đa 1 đơn ứng tuyển cho lớp này. Việc ứng tuyển chưa đồng nghĩa đã giao lớp và chưa phát sinh thanh toán."}
          </p>

          {declinedClosureReason ? (
            <div
              data-testid="direct-booking-declined-panel"
              className="tb-alert-reveal rounded-xl border border-line bg-soft p-4 space-y-2.5"
            >
              <div className="flex items-center gap-2 font-bold text-sm text-ink">
                <XCircle className="h-4 w-4 text-[var(--error)]" aria-hidden="true" />
                <span>Đã từ chối lời mời dạy</span>
              </div>
              <p className="text-sm text-muted">{declinedClosureReason}</p>
              <Link
                href={backToBoardHref}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-line bg-surface px-3.5 py-2 text-sm font-bold text-ink hover:bg-paper"
              >
                Quay lại Bảng tin lớp
              </Link>
            </div>
          ) : null}

          {!authLoading && signedIn && !viewerError && isDirectBooking && directEngagementId ? (
            <div
              data-testid="direct-booking-accepted-panel"
              className="tb-alert-reveal rounded-xl border border-[#bbdecb] bg-[#e9f5ed] p-4 space-y-2.5 text-[#21573f]"
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Bạn đã xác nhận dạy lớp học này</span>
              </div>
              <p className="text-sm">
                Lớp đã tạo giao dịch nhận lớp. Vui lòng hoàn tất chọn phương án phí và thanh toán trong 24 giờ.
              </p>
              <Link
                href={`/transactions/${directEngagementId}/plans`}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[var(--success)] px-4 py-2 text-sm font-bold text-white hover:bg-[#194531]"
              >
                Chọn phương án &amp; đóng phí nhận lớp
              </Link>
            </div>
          ) : null}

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
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-hover"
                >
                  Đăng nhập để ứng tuyển
                </Link>
                <button
                  type="button"
                  onClick={handleOpenApply}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-line bg-surface px-4 py-2 text-sm font-bold text-ink hover:bg-soft"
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

          {!authLoading && signedIn && !viewerError && !declinedClosureReason && !directEngagementId && effectiveReason === "already_applied" && existingApp && (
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
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-[#bbdecb] bg-white px-3 py-1.5 text-sm font-bold text-[#21573f] hover:bg-[#f4fbf7]"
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
                className="inline-flex min-h-[44px] items-center rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-bold text-ink hover:bg-soft"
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

          {!authLoading && signedIn && !viewerError && !declinedClosureReason && effectiveReason === "class_not_available" && (
            <div className="rounded-xl border border-line bg-soft p-4 text-sm text-muted">
              Lớp học này hiện không còn ở trạng thái đang tuyển để nhận đơn ứng tuyển mới.
            </div>
          )}

          {!authLoading && signedIn && !viewerError && !declinedClosureReason && !directEngagementId && viewerState?.can_accept_direct && (
            <div className="space-y-2.5">
              {directError && (
                <p
                  role="alert"
                  className="rounded-lg border border-[var(--error-line)] bg-[var(--error-bg)] px-3 py-2 text-sm text-[var(--error)]"
                >
                  {directError}
                </p>
              )}
              <button
                type="button"
                disabled={directBusy}
                aria-busy={directBusy}
                onClick={() => void handleAcceptDirect()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--success)] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#194531] disabled:opacity-60 cursor-pointer"
              >
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                {directBusy ? "Đang xác nhận…" : "Xác nhận dạy"}
              </button>
              <button
                type="button"
                disabled={directBusy}
                onClick={() => {
                  setDirectError("");
                  setDeclineOpen(true);
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[var(--error-line)] bg-surface px-4 py-2 text-sm font-bold text-[var(--error)] hover:bg-[var(--error-bg)] disabled:opacity-60 cursor-pointer"
              >
                <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                Từ chối dạy
              </button>
            </div>
          )}

          {!authLoading && signedIn && !viewerError && effectiveReason === "ok" && viewerState?.can_apply && (
            <button
              type="button"
              onClick={handleOpenApply}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-hover cursor-pointer"
            >
              Ứng tuyển nhận lớp
            </button>
          )}

          {!authLoading && signedIn && !viewerError && effectiveReason === "can_reapply" && viewerState?.can_apply && (
            <div className="space-y-3">
              <div className="rounded-xl border border-line bg-soft p-3.5 text-sm text-ink space-y-1.5">
                <p className="font-bold">Bạn đã rút đơn trước đó</p>
                <p className="text-muted">
                  Lớp học vẫn đang mở nhận đơn. Bạn có thể gửi ứng tuyển lại ngay nếu đã sắp xếp lại được lịch dạy.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenApply}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-hover cursor-pointer"
              >
                Ứng tuyển lại
              </button>
            </div>
          )}
        </aside>
      </div>

      {declineOpen && (
        <Dialog
          title="Xác nhận từ chối lời mời dạy?"
          onClose={() => {
            if (!directBusy) setDeclineOpen(false);
          }}
        >
          <form onSubmit={handleConfirmDeclineDirect} className="space-y-4">
            <p className="text-sm text-muted">
              Sau khi từ chối, yêu cầu đăng ký học trực tiếp sẽ đóng lại và hệ thống sẽ gửi thông báo cho người học.
            </p>
            <div className="space-y-1">
              <label htmlFor="direct-decline-reason" className="block text-sm font-bold text-ink">
                Lý do từ chối (tùy chọn)
              </label>
              <textarea
                id="direct-decline-reason"
                rows={3}
                maxLength={300}
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
                placeholder="Ví dụ: Lịch giảng dạy trong khung giờ này đã kín…"
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-base md:text-sm text-ink"
              />
            </div>
            {directError && (
              <p
                role="alert"
                className="rounded-lg border border-[var(--error-line)] bg-[var(--error-bg)] px-3 py-2 text-sm text-[var(--error)]"
              >
                {directError}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={directBusy}
                onClick={() => setDeclineOpen(false)}
                className="min-h-[44px] rounded-lg border border-line px-4 py-2 text-sm font-bold text-ink hover:bg-soft disabled:opacity-50"
              >
                Quay lại
              </button>
              <button
                type="submit"
                disabled={directBusy}
                aria-busy={directBusy}
                className="min-h-[44px] rounded-lg bg-[var(--error)] px-4 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60"
              >
                {directBusy ? "Đang xử lý…" : "Xác nhận từ chối"}
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {authDialogOpen && (
        <SignInRequired
          action="ứng tuyển lớp học"
          next={returnPath}
          onClose={() => setAuthDialogOpen(false)}
        />
      )}

      {applyOpen && (
        <Dialog
          title={isReapplyMode ? "Xác nhận ứng tuyển lại?" : "Xác nhận gửi đơn ứng tuyển?"}
          onClose={() => {
            if (!applying && !checkingApplyOutcome) setApplyOpen(false);
          }}
        >
          <form onSubmit={handleConfirmApply} className="space-y-4">
          <p className="text-sm text-muted">
            {isReapplyMode ? (
              <>
                Bạn đang ứng tuyển lại vào lớp <strong>{detail.title}</strong> ({shortCode}). Hệ thống sẽ khôi phục đơn của bạn về trạng thái Đang chờ và giữ nguyên lịch sử rút đơn trước đó.
              </>
            ) : (
              <>
                Bạn đang ứng tuyển vào lớp <strong>{detail.title}</strong> ({shortCode}). Quản trị viên sẽ xét duyệt hồ sơ ứng viên; việc gửi đơn chưa giao lớp và chưa phát sinh thanh toán.
              </>
            )}
          </p>

          <div className="rounded-lg border border-line bg-soft px-3.5 py-2.5 text-sm text-ink">
            Mức học phí yêu cầu của lớp:{" "}
            <strong>{formatTuitionRate(detail.budget, detail.price_unit)}</strong>
            {detail.session_minutes ? ` · ${formatDurationMinutes(detail.session_minutes)}` : ""}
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
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-base md:text-sm text-ink"
            />
          </div>

          {applyError && (
            <div
              role="alert"
              className={
                applyUncertain
                  ? "rounded-lg border border-[#e8c76e] bg-[#fff7dc] px-3.5 py-3 text-sm text-[#805400] space-y-2.5"
                  : "rounded-lg border border-[var(--error-line)] bg-[var(--error-bg)] px-3 py-2 text-sm text-[var(--error)]"
              }
            >
              <div className="flex items-start gap-2">
                {applyUncertain ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : null}
                <p>{applyError}</p>
              </div>
              {applyUncertain && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={checkingApplyOutcome}
                    onClick={() => void handleCheckApplyOutcome()}
                    className="min-h-[44px] rounded-lg bg-accent px-3.5 py-1.5 text-sm font-bold text-white hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
                  >
                    {checkingApplyOutcome ? "Đang kiểm tra…" : "Kiểm tra trạng thái đơn"}
                  </button>
                  <Link
                    href="/applications"
                    className="inline-flex min-h-[44px] items-center rounded-lg border border-[#e8c76e] bg-surface px-3 py-1.5 text-sm font-bold text-[#805400] hover:bg-soft"
                  >
                    Mở Ứng tuyển của tôi
                  </Link>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={applying || checkingApplyOutcome}
              onClick={() => setApplyOpen(false)}
              className="min-h-[44px] rounded-lg border border-line px-4 py-2 text-sm font-bold text-ink hover:bg-soft disabled:opacity-50"
            >
              Quay lại
            </button>
            <button
              type="submit"
              disabled={applying || applyUncertain || checkingApplyOutcome}
              aria-busy={applying}
              className="min-h-[44px] rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white hover:bg-accent-hover disabled:opacity-60"
            >
              {applying
                ? "Đang gửi đơn…"
                : isReapplyMode
                  ? "Xác nhận ứng tuyển lại"
                  : "Xác nhận ứng tuyển"}
            </button>
          </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}

export function PublicClassDetail({ classId }: PublicClassDetailProps) {
  return (
    <Suspense
      fallback={
        <div className="w-full py-8">
          <div className="rounded-xl border border-line bg-surface p-6 text-sm text-muted">
            Đang tải chi tiết lớp học…
          </div>
        </div>
      }
    >
      <PublicClassDetailContent classId={classId} />
    </Suspense>
  );
}
