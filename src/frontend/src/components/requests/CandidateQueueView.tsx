"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, RefreshCw, RotateCcw, ShieldAlert, Sparkles, UserCheck } from "lucide-react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, createOperationId } from "@/lib/apiClient";
import { formatRecruitmentPauseReason } from "@/lib/insuranceStatus";
import {
  fetchCandidateQueue,
  selectCandidate,
  TuitionApiError,
} from "@/lib/tuition/api";
import { clearPublicClassCache } from "@/lib/tuition/publicClassCache";
import {
  APPLICATION_STATUS_META,
  GRADE_LABEL_BY_VALUE,
  type CandidateQueueApplicant,
  type CandidateQueueResponse,
} from "@/lib/tuition/constants";
import {
  formatDurationMinutes,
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

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getApplicantBadge(
  applicant: CandidateQueueApplicant,
  requestStatus: CandidateQueueResponse["request_status"],
): { label: string; tone: "success" | "warning" | "neutral" | "danger" } {
  if (applicant.status === "closed_unselected" && requestStatus === "assigned") {
    return { label: "Đã đóng · Lớp đã giao", tone: "neutral" };
  }
  if (applicant.status === "pending" && requestStatus === "in_trial") {
    return { label: "Đang chờ · Dự phòng", tone: "neutral" };
  }
  return APPLICATION_STATUS_META[applicant.status];
}

const POLL_INTERVAL_MS = 10_000;

function buildQueueFingerprint(data: CandidateQueueResponse): string {
  const itemsKey = data.items
    .map((a) => `${a.id}:${a.status}:${a.updated_at}:${a.applied_at}:${a.note}`)
    .join("|");
  return [
    data.request_status,
    data.request_recruitment_paused_at ?? "",
    data.has_active_selection ? "1" : "0",
    data.selected_application_id ?? "",
    String(data.items.length),
    itemsKey,
  ].join("::");
}

function CandidateQueueBody({
  requestId,
  isAdminMode = false,
}: {
  requestId: string;
  isAdminMode?: boolean;
}) {
  const { mode, profile, switchMode } = useAuth();
  const isAuthorizedAdmin = isAdminMode && Boolean(profile?.is_admin);
  const backHref = isAdminMode ? "/admin?view=selections" : "/requests";
  const backLabel = isAdminMode ? "Danh sách lớp chọn gia sư" : "Yêu cầu học của tôi";
  const [queue, setQueue] = useState<CandidateQueueResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [switchingRole, setSwitchingRole] = useState(false);

  const [selectingCandidate, setSelectingCandidate] =
    useState<CandidateQueueApplicant | null>(null);
  const [selectingBusy, setSelectingBusy] = useState(false);
  const [selectError, setSelectError] = useState("");
  const [selectUncertain, setSelectUncertain] = useState(false);
  const [staleBanner, setStaleBanner] = useState("");
  const [successBanner, setSuccessBanner] = useState("");
  const [profileModalApplicant, setProfileModalApplicant] =
    useState<CandidateQueueApplicant | null>(null);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenConsent, setReopenConsent] = useState(false);
  const [reopenBusy, setReopenBusy] = useState(false);
  const [reopenError, setReopenError] = useState("");
  const [reopenOpId, setReopenOpId] = useState(() => createOperationId());
  const [pendingQueueUpdate, setPendingQueueUpdate] = useState<CandidateQueueResponse | null>(null);
  const queueRef = useRef<CandidateQueueResponse | null>(null);
  queueRef.current = queue;
  const pollInFlightRef = useRef(false);
  const modalOpenRef = useRef(false);
  modalOpenRef.current = Boolean(selectingCandidate || profileModalApplicant || reopenOpen);
  const hasQueue = Boolean(queue);

  const loadQueue = useCallback(async () => {
    if (!isAdminMode && mode !== "learner") return;
    if (isAdminMode && !profile?.is_admin) return;
    setLoading(true);
    setError("");
    setPendingQueueUpdate(null);
    try {
      const data = await fetchCandidateQueue(requestId);
      setQueue(data);
    } catch (err) {
      setError(
        err instanceof TuitionApiError
          ? err.message
          : "Không tải được hàng đợi ứng viên của lớp học.",
      );
      setQueue(null);
    } finally {
      setLoading(false);
    }
  }, [isAdminMode, mode, profile?.is_admin, requestId]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    if (!isAuthorizedAdmin || !hasQueue) return;
    const timer = window.setInterval(async () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      if (modalOpenRef.current || pollInFlightRef.current) return;
      const current = queueRef.current;
      if (!current) return;
      pollInFlightRef.current = true;
      try {
        const latest = await fetchCandidateQueue(requestId);
        if (modalOpenRef.current) return;
        if (buildQueueFingerprint(latest) !== buildQueueFingerprint(current)) {
          setPendingQueueUpdate(latest);
        }
      } catch {
        // Silent background polling never disrupts active Admin review
      } finally {
        pollInFlightRef.current = false;
      }
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [hasQueue, isAuthorizedAdmin, requestId]);

  if (!isAdminMode && mode !== "learner") {
    return (
      <section className="w-full py-8">
        <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8 shadow-sm space-y-4">
          <h1 className="text-2xl font-bold text-ink">Chuyển sang chế độ Người học</h1>
          <p className="text-sm text-muted">
            Bạn đang ở chế độ <strong>Gia sư</strong>. Vui lòng chuyển sang chế độ{" "}
            <strong>Người học</strong> để theo dõi trạng thái ứng viên cho yêu cầu học của bạn.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={switchingRole}
              onClick={async () => {
                setSwitchingRole(true);
                await switchMode("learner");
                setSwitchingRole(false);
              }}
              className="shared-button"
            >
              {switchingRole ? "Đang chuyển..." : "Chuyển sang Người học"}
            </button>
            <Link href="/applications" className="shared-button secondary">
              Về ứng tuyển của tôi
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const handleConfirmSelect = async () => {
    if (!selectingCandidate || selectingBusy) return;
    setSelectingBusy(true);
    setSelectError("");
    setSelectUncertain(false);
    setStaleBanner("");
    try {
      const res = await selectCandidate(requestId, selectingCandidate.id);
      setSelectingCandidate(null);
      setSuccessBanner(
        res.engagement_id
          ? `Đã chọn gia sư ${selectingCandidate.tutor_display_name} (mã kết nối ${res.engagement_id}). Các ứng viên còn lại vẫn giữ ở hàng đợi dự phòng.`
          : `Đã chọn gia sư ${selectingCandidate.tutor_display_name}. Các ứng viên còn lại vẫn giữ ở hàng đợi dự phòng; bước lịch học/thanh toán chờ xử lý ở phân hệ tiếp theo.`,
      );
      await loadQueue();
    } catch (err) {
      const apiErr = err instanceof TuitionApiError ? err : null;
      if (apiErr && apiErr.status === 409) {
        setSelectingCandidate(null);
        setStaleBanner(apiErr.message);
        await loadQueue();
      } else {
        if (apiErr && apiErr.status >= 500) {
          setSelectUncertain(true);
        }
        setSelectError(
          apiErr?.message ||
            "Chưa xác định được kết quả chọn ứng viên. Vui lòng tải lại hàng đợi trước khi thử lại.",
        );
      }
    } finally {
      setSelectingBusy(false);
    }
  };

  const handleConfirmAdminReopen = async () => {
    if (!queue?.reopenable_engagement_id || reopenBusy) return;
    if (!reopenConsent) {
      setReopenError("Vui lòng xác nhận người học đã đồng ý mở lại tuyển gia sư cho lớp học này.");
      return;
    }
    setReopenBusy(true);
    setReopenError("");
    try {
      await apiFetch(`/api/bookings/engagements/${queue.reopenable_engagement_id}/reopen`, {
        method: "POST",
        body: { operation_id: reopenOpId, learner_consent: true },
      });
      clearPublicClassCache();
      setReopenOpen(false);
      setReopenConsent(false);
      setReopenOpId(createOperationId());
      setSuccessBanner("Đã mở lại tuyển gia sư theo xác nhận của người học.");
      await loadQueue();
    } catch (err) {
      setReopenError(
        err instanceof Error ? err.message : "Không thể mở lại tuyển gia sư lúc này.",
      );
    } finally {
      setReopenBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full py-8">
        <div className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted">
          Đang tải hàng đợi ứng viên...
        </div>
      </div>
    );
  }

  if (error || !queue) {
    return (
      <div className="w-full py-8 space-y-4">
        <Link
          href={backHref}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {backLabel}
        </Link>
        <div
          role="alert"
          className="rounded-2xl border border-[#edc6c2] bg-[#fff0ef] p-6 space-y-3 text-sm text-[#8a242b]"
        >
          <h1 className="text-lg font-bold">Không tải được hàng đợi ứng viên</h1>
          <p>{error || "Không tìm thấy yêu cầu học."}</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={loadQueue} className="shared-button secondary">
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Thử lại
            </button>
            <Link href={backHref} className="shared-button">
              {backLabel}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const shortCode = `REQ-${queue.request_id.slice(0, 6).toUpperCase()}`;
  const selectedApplicant = queue.items.find((it) => it.id === queue.selected_application_id);
  const isPaused = Boolean(queue.request_recruitment_paused_at);

  return (
    <div className="w-full py-4 sm:py-5 space-y-4">
      <div>
        <Link
          href={backHref}
          className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {backLabel}
        </Link>
      </div>

      {!isAdminMode && (
        <div className="rounded-xl border border-line bg-soft p-3.5 text-sm text-ink">
          <strong>Chế độ theo dõi kết quả:</strong> Quản trị viên TutorBridge sẽ xem xét hồ sơ ứng viên và chọn gia sư phù hợp cho lớp của bạn. Bạn có thể theo dõi trạng thái hàng đợi và kết quả chọn lớp tại đây.
        </div>
      )}

      <div className="space-y-1.5">
        <h1 className="text-xl sm:text-2xl font-bold text-ink">
          Ứng viên cho {queue.request_title}
        </h1>
        <p className="text-sm text-muted">
          {shortCode} · {queue.request_subject} · {GRADE_LABEL_BY_VALUE[queue.request_grade]} ·{" "}
          {queue.request_public_location}
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink pt-1">
          <span>
            <strong>
              {formatTuitionRate(queue.request_budget, queue.request_price_unit)}
            </strong>{" "}
            · {queue.request_sessions_per_week} buổi/tuần ·{" "}
            {formatDurationMinutes(queue.request_session_minutes)}
          </span>
          {queue.request_four_week_estimate_vnd !== null && (
            <span className="text-muted">
              {FOUR_WEEK_ESTIMATE_DISCLAIMER}:{" "}
              <strong className="text-ink">
                {formatVnd(queue.request_four_week_estimate_vnd)}
              </strong>
            </span>
          )}
        </div>
        {queue.request_schedule_slots.length > 0 && (
          <p className="text-sm text-muted">
            Lịch học: {formatScheduleSummary(queue.request_schedule_slots)}
          </p>
        )}
        {queue.preferred_tutor && (
          <p className="inline-flex flex-wrap items-center gap-2 pt-1 text-sm text-ink">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e8c76e] bg-[#fff7dc] px-3 py-1 text-sm font-bold text-[#805400]">
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              Gia sư người học đề xuất:
            </span>
            <Link
              href={`/tutors/${encodeURIComponent(queue.preferred_tutor.profile_id)}?from=${isAdminMode ? "admin-selections" : "applications"}&requestId=${encodeURIComponent(requestId)}`}
              className="font-bold text-accent hover:underline"
            >
              {queue.preferred_tutor.display_name}
            </Link>
          </p>
        )}
      </div>

      {successBanner && (
        <div
          role="status"
          className="rounded-xl border border-[#bbdecb] bg-[#e9f5ed] p-4 text-sm text-[#21573f] flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{successBanner}</span>
        </div>
      )}

      {staleBanner && (
        <div
          role="alert"
          className="rounded-xl border border-[#e8c76e] bg-[#fff7dc] p-4 text-sm text-[#805400] flex items-start gap-2.5"
        >
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{staleBanner}</span>
        </div>
      )}

      {isAuthorizedAdmin && pendingQueueUpdate && (
        <div
          role="status"
          aria-live="polite"
          data-testid="admin-queue-update-banner"
          className="tb-alert-reveal rounded-xl border border-[#e8c76e] bg-[#fff7dc] p-4 text-sm text-[#805400] flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Có ứng viên mới hoặc thay đổi trong danh sách.
              {pendingQueueUpdate.items.length > queue.items.length
                ? ` (+${pendingQueueUpdate.items.length - queue.items.length} ứng viên)`
                : ""}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setQueue(pendingQueueUpdate);
              setPendingQueueUpdate(null);
              setStaleBanner("");
            }}
            className="shared-button whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Cập nhật danh sách
          </button>
        </div>
      )}

      {queue.request_status === "assigned" ? (
        <div className="rounded-xl border border-[#bbdecb] bg-[#e9f5ed] p-4 text-sm text-[#21573f] space-y-1">
          <strong className="block">
            Đã giao lớp{selectedApplicant ? ` cho ${selectedApplicant.tutor_display_name}` : ""}
          </strong>
          <p>Các đơn dự phòng còn lại đã đóng; trạng thái chỉ đọc được hiển thị bên dưới.</p>
        </div>
      ) : queue.request_status === "in_trial" ? (
        <div className="rounded-xl border border-[#e8c76e] bg-[#fff7dc] p-4 text-sm text-[#805400] space-y-1">
          <strong className="block">Đang học thử · Giữ ứng viên dự phòng</strong>
          <p>
            Gia sư được chọn đang ở bước học thử thuộc phân hệ tiếp theo. Các đơn còn lại vẫn giữ ở trạng thái chờ dự phòng; lớp chưa giao chính thức.
          </p>
        </div>
      ) : queue.has_active_selection && selectedApplicant ? (
        <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-950 space-y-1">
          <strong className="block">
            Đã chọn {selectedApplicant.tutor_display_name} · Chờ gia sư hoàn tất các bước nhận lớp
          </strong>
          <p>
            Các ứng viên còn lại vẫn được giữ ở trạng thái Đang chờ (dự phòng). Lựa chọn này chưa tự giao lớp hay mở khóa thông tin liên hệ riêng tư.
          </p>
          {queue.engagement_id && (
            <p className="text-sm">
              Mã phiên kết nối: <code>{queue.engagement_id}</code>
            </p>
          )}
        </div>
      ) : isPaused ? (
        <div
          role="status"
          className="rounded-xl border border-[#e8c76e] bg-[#fff7dc] p-4 text-sm text-[#805400] space-y-2"
        >
          <strong className="block">
            {queue.request_status === "cancelled"
              ? "Lượt trước đã hủy · Đang tạm dừng chờ xác nhận mở lại"
              : "Đang tạm dừng tuyển gia sư"}
          </strong>
          <p>{formatRecruitmentPauseReason(queue.request_recruitment_pause_reason)}</p>
          {isAdminMode ? (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {queue.reopenable_engagement_id ? (
                <button
                  type="button"
                  onClick={() => {
                    setReopenError("");
                    setReopenConsent(false);
                    setReopenOpen(true);
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-[var(--ink)] px-3.5 py-2 text-sm font-bold text-white hover:opacity-90"
                >
                  Mở lại tuyển gia sư
                </button>
              ) : null}
              <Link href="/admin?view=disputes" className="inline-flex min-h-[44px] items-center font-bold underline">
                Kiểm tra tranh chấp / mở lại tại Quản trị
              </Link>
            </div>
          ) : (
            <Link href="/bookings" className="inline-flex min-h-[44px] items-center font-bold underline">
              Mở lại tuyển gia sư tại Lịch học
            </Link>
          )}
        </div>
      ) : queue.request_status === "cancelled" ? (
        <div className="rounded-xl border border-line bg-soft p-4 text-sm text-muted">
          Yêu cầu học này đã đóng nên không thể chọn thêm ứng viên.
        </div>
      ) : isAdminMode ? (
        <div className="rounded-xl border border-line bg-surface p-4 text-sm text-ink">
          Lớp hiện có <strong>{queue.items.length}</strong> ứng viên. Chọn 1 gia sư phù hợp; các ứng viên khác sẽ vẫn được giữ trong hàng đợi dự phòng.
        </div>
      ) : (
        <div className="rounded-xl border border-line bg-surface p-4 text-sm text-ink">
          Yêu cầu hiện có <strong>{queue.items.length}</strong> ứng viên. Quản trị viên sẽ xem xét hồ sơ và chọn 1 gia sư phù hợp; các ứng viên còn lại được giữ trong hàng đợi dự phòng.
        </div>
      )}

      {queue.released_contact && (
        <div className="rounded-xl border border-[#bbdecb] bg-[#e9f5ed] p-4 text-sm text-[#21573f] space-y-1">
          <strong className="block">Thông tin liên hệ đã mở khóa hợp lệ</strong>
          <p>
            {queue.released_contact.learner_display_name} ·{" "}
            {queue.released_contact.learner_contact_phone} · {queue.released_contact.full_address}
          </p>
        </div>
      )}

      {queue.items.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center space-y-3">
          <h2 className="text-lg font-bold text-ink">Chưa có gia sư ứng tuyển</h2>
          <p className="text-sm text-muted">
            Khi có gia sư đã xác minh gửi đơn cho lớp này, danh sách ứng viên sẽ xuất hiện tại đây.
          </p>
          <Link href={`/classes/${queue.request_id}`} className="shared-button secondary inline-flex">
            Xem tin công khai của lớp
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {queue.items.map((applicant) => {
            const badge = getApplicantBadge(applicant, queue.request_status);
            const canSelect =
              isAuthorizedAdmin &&
              !isPaused &&
              !queue.has_active_selection &&
              queue.request_status === "available" &&
              applicant.status === "pending";

            return (
              <article
                key={applicant.id}
                className="rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-4">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-soft border border-line font-bold text-accent text-sm"
                  >
                    {initialsFor(applicant.tutor_display_name)}
                  </span>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-ink">{applicant.tutor_display_name}</h2>
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full border text-sm font-bold whitespace-nowrap ${BADGE_CLASSES[badge.tone]}`}
                      >
                        {badge.label}
                      </span>
                      {applicant.is_preferred_tutor && (
                        <span
                          data-testid="preferred-tutor-applicant-badge"
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[#e8c76e] bg-[#fff7dc] text-sm font-bold text-[#805400] whitespace-nowrap"
                        >
                          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Người học đề xuất
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted">
                      {applicant.tutor_school || "Hồ sơ gia sư đã xác minh"}
                      {applicant.tutor_subjects.length > 0
                        ? ` · ${applicant.tutor_subjects.join(", ")}`
                        : ""}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      <span className="font-bold text-accent">
                        {applicant.proposed_rate !== null && applicant.proposed_rate_unit
                          ? `Đề xuất: ${formatTuitionRate(
                              applicant.proposed_rate,
                              applicant.proposed_rate_unit,
                            )}`
                          : `Đồng ý mức học phí của lớp (${formatTuitionRate(
                              queue.request_budget,
                              queue.request_price_unit,
                            )})`}
                      </span>
                    </div>
                    {applicant.note && (
                      <p className="text-sm text-ink rounded-lg bg-soft px-3 py-2 mt-1">
                        “{applicant.note}”
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {applicant.tutor_profile_id ? (
                    <Link
                      href={`/tutors/${encodeURIComponent(applicant.tutor_profile_id)}?from=${isAdminMode ? "admin-selections" : "applications"}&requestId=${encodeURIComponent(requestId)}`}
                      className="shared-button secondary whitespace-nowrap"
                    >
                      Xem hồ sơ công khai
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setProfileModalApplicant(applicant)}
                      className="shared-button secondary whitespace-nowrap"
                    >
                      Xem hồ sơ công khai
                    </button>
                  )}
                  {canSelect && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectingCandidate(applicant);
                        setSelectError("");
                        setSelectUncertain(false);
                      }}
                      className="shared-button whitespace-nowrap"
                    >
                      <UserCheck className="w-4 h-4" aria-hidden="true" />
                      Chọn gia sư
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectingCandidate && (
        <Dialog
          title={`Chọn gia sư ${selectingCandidate.tutor_display_name}?`}
          onClose={() => {
            if (!selectingBusy) setSelectingCandidate(null);
          }}
        >
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Hệ thống sẽ đánh dấu ứng viên này ở trạng thái <strong>Đã được chọn</strong> và giữ các ứng viên còn lại ở trạng thái <strong>Đang chờ (dự phòng)</strong>. Việc chọn này chưa giao lớp, chưa mở khóa liên hệ trả phí và chưa đặt lịch học thử.
            </p>
            <div className="rounded-xl border border-line bg-soft p-3.5 text-sm text-ink">
              Mức đề xuất:{" "}
              <strong>
                {selectingCandidate.proposed_rate !== null &&
                selectingCandidate.proposed_rate_unit
                  ? formatTuitionRate(
                      selectingCandidate.proposed_rate,
                      selectingCandidate.proposed_rate_unit,
                    )
                  : formatTuitionRate(queue.request_budget, queue.request_price_unit)}
              </strong>
            </div>

            {selectError && (
              <div
                role="alert"
                className={`rounded-xl border p-3 text-sm space-y-2 ${
                  selectUncertain
                    ? "border-[#e8c76e] bg-[#fff7dc] text-[#805400]"
                    : "border-[#edc6c2] bg-[#fff0ef] text-[#8a242b]"
                }`}
              >
                <p>{selectError}</p>
                {selectUncertain && (
                  <button
                    type="button"
                    onClick={async () => {
                      setSelectingCandidate(null);
                      await loadQueue();
                    }}
                    className="shared-button secondary"
                  >
                    Tải lại hàng đợi để kiểm tra
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                disabled={selectingBusy}
                onClick={() => setSelectingCandidate(null)}
                className="shared-button secondary flex-1"
              >
                Quay lại
              </button>
              <button
                type="button"
                disabled={selectingBusy || selectUncertain}
                aria-busy={selectingBusy}
                onClick={handleConfirmSelect}
                className="shared-button flex-1"
              >
                {selectingBusy ? "Đang xác nhận..." : "Xác nhận chọn gia sư"}
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {profileModalApplicant && (
        <Dialog
          title={`Hồ sơ công khai · ${profileModalApplicant.tutor_display_name}`}
          onClose={() => setProfileModalApplicant(null)}
        >
          <div className="space-y-3 text-sm">
            <p className="text-muted">
              Thông tin trích từ danh mục công khai (giữ nguyên ngữ cảnh hàng đợi ứng viên của lớp{" "}
              <strong>{shortCode}</strong>).
            </p>
            <dl className="grid grid-cols-1 gap-2 rounded-xl border border-line bg-soft p-4">
              <div>
                <dt className="text-sm font-bold text-muted">Trường / Đơn vị đào tạo</dt>
                <dd className="font-normal text-ink">
                  {profileModalApplicant.tutor_school || "Chưa công khai"}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-bold text-muted">Môn được duyệt</dt>
                <dd className="font-normal text-ink">
                  {profileModalApplicant.tutor_subjects.join(", ") || "Chưa công khai"}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-bold text-muted">Khu vực giảng dạy</dt>
                <dd className="font-normal text-ink">
                  {profileModalApplicant.tutor_areas.join(", ") || "Chưa công khai"}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-bold text-muted">Đánh giá</dt>
                <dd className="text-muted">Chưa có đánh giá xác thực</dd>
              </div>
            </dl>
            <p className="text-sm text-muted">
              Hồ sơ này chưa gắn mã trang công khai riêng trên danh mục gia sư. Số điện thoại và thông tin riêng tư chưa được mở khóa tại bước này.
            </p>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setProfileModalApplicant(null)}
                className="shared-button"
              >
                Đóng
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {reopenOpen && (
        <Dialog
          title="Xác nhận mở lại tuyển gia sư"
          onClose={() => !reopenBusy && setReopenOpen(false)}
        >
          <div className="space-y-4">
            <p className="text-[15px] text-ink">
              Khi mở lại tuyển cho lớp <strong>{queue.request_title}</strong>, các ứng viên dự bị đang chờ vẫn được giữ nguyên để quản trị viên tiếp tục xem xét và chọn lại.
            </p>
            <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 text-[14px] font-bold text-ink">
              <input
                type="checkbox"
                checked={reopenConsent}
                onChange={(e) => {
                  setReopenConsent(e.target.checked);
                  setReopenError("");
                }}
                className="mt-1 h-4 w-4 accent-[var(--accent)]"
              />
              <span>Tôi xác nhận người học đã đồng ý mở lại tuyển gia sư cho yêu cầu học này.</span>
            </label>
            {reopenError ? (
              <p role="alert" className="text-[14px] font-bold text-[var(--error)]">
                {reopenError}
              </p>
            ) : null}
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setReopenOpen(false)}
                disabled={reopenBusy}
              >
                Để sau
              </Button>
              <Button
                type="button"
                loading={reopenBusy}
                loadingText="Đang mở lại…"
                onClick={() => void handleConfirmAdminReopen()}
              >
                Xác nhận mở lại tuyển
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}

export function CandidateQueueView({
  requestId,
  isAdminMode = false,
}: {
  requestId: string;
  isAdminMode?: boolean;
}) {
  if (isAdminMode) {
    return <CandidateQueueBody requestId={requestId} isAdminMode />;
  }
  return (
    <PrivateArea
      action="theo dõi hàng đợi ứng viên"
      next={`/requests/${requestId}/applications`}
    >
      <CandidateQueueBody requestId={requestId} />
    </PrivateArea>
  );
}
