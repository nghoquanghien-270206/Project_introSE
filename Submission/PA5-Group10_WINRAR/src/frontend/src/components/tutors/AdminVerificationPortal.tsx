"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Dialog } from "@/components/ui/Dialog";
import { useAuth } from "@/context/AuthContext";
import {
  approveAdminResource,
  checkOperationStatus,
  dismissAdminSuspensionReferral,
  getAdminApplicationDetail,
  getAdminQueue,
  getAdminRevisionDetail,
  getAdminSuspensionReferralDetail,
  getAdminTutorProfileDetail,
  listAdminSuspensionReferrals,
  reinstateAdminTutorProfile,
  rejectAdminResource,
  suspendAdminTutorProfile,
} from "@/lib/tutors/api";
import {
  clearRecoveryRecord,
  createOperationId,
  loadRecoveryRecord,
  saveRecoveryRecord,
} from "@/lib/tutors/recovery";
import {
  APPLICANT_GROUP_LABELS,
  CREDENTIAL_CATEGORY_LABELS,
  GRADE_LEVEL_LABELS,
  TEACHING_FORMAT_LABELS,
  formatDateTimeVn,
  formatGenderLabel,
  type AdminQueueKind,
  type AdminQueueResponse,
  type AdminQueueStatus,
  type AdminRevisionDetailResponse,
  type AdminSuspensionReferralDetailResponse,
  type AdminTutorProfileSummary,
  type ApplicationRecord,
  type CredentialMetadata,
  type TutorSuspensionReferralItem,
} from "@/lib/tutors/types";
import { CheckCircle2, ExternalLink, Eye, RotateCcw, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";
import { CredentialPreviewDialog, type PreviewTarget } from "./CredentialPreviewDialog";
import { StatusBadge, TutorSkeleton } from "./StatusBadge";
import { UncertainOutcomeBanner } from "./UncertainOutcomeBanner";
import "./tutor-motion.css";

const QUEUE_PAGE_SIZE = 50;

type SelectedResource =
  | { kind: "application"; id: string }
  | { kind: "revision"; id: string }
  | { kind: "referral"; id: string }
  | { kind: "profile"; id: string };

type AdminActionKind = "approve" | "reject" | "suspend" | "dismiss" | "reinstate";

export function AdminVerificationPortal() {
  const { user, profile } = useAuth();
  const searchParams = useSearchParams();
  const referralIdParam = searchParams.get("referralId");
  const adminId = profile?.id || user?.id || "";

  const [statusFilter, setStatusFilter] = useState<AdminQueueStatus>("pending");
  const [kindFilter, setKindFilter] = useState<AdminQueueKind>("all");
  const [page, setPage] = useState(0);
  const [queue, setQueue] = useState<AdminQueueResponse | null>(null);
  const [referrals, setReferrals] = useState<TutorSuspensionReferralItem[]>([]);
  const [referralsError, setReferralsError] = useState("");
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [queueError, setQueueError] = useState("");

  const [selected, setSelected] = useState<SelectedResource | null>(null);
  const [appDetail, setAppDetail] = useState<ApplicationRecord | null>(null);
  const [revDetail, setRevDetail] = useState<AdminRevisionDetailResponse | null>(null);
  const [refDetail, setRefDetail] = useState<AdminSuspensionReferralDetailResponse | null>(null);
  const [profDetail, setProfDetail] = useState<AdminTutorProfileSummary | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState("");

  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const [approveConfirmOpen, setApproveConfirmOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionFeedback, setRejectionFeedback] = useState("");
  const [feedbackError, setFeedbackError] = useState("");

  const [suspendModalOpen, setSuspendModalOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");
  const [suspendReasonError, setSuspendReasonError] = useState("");
  const [dismissModalOpen, setDismissModalOpen] = useState(false);
  const [dismissNote, setDismissNote] = useState("");
  const [reinstateModalOpen, setReinstateModalOpen] = useState(false);
  const [reinstateNote, setReinstateNote] = useState("");

  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [decisionBanner, setDecisionBanner] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [decisionOpId, setDecisionOpId] = useState<string>(() => createOperationId());
  const [uncertainState, setUncertainState] = useState<{
    operationId: string;
    checking: boolean;
    confirmedAbsent: boolean;
    action: AdminActionKind;
    message?: string;
  } | null>(null);

  const loadQueue = async () => {
    setLoadingQueue(true);
    setQueueError("");
    setReferralsError("");
    try {
      const [res, refList] = await Promise.all([
        getAdminQueue({
          status: statusFilter,
          kind: kindFilter,
          limit: QUEUE_PAGE_SIZE,
          offset: page * QUEUE_PAGE_SIZE,
        }),
        listAdminSuspensionReferrals({ status: "all" }).catch((err) => {
          setReferralsError(err instanceof Error ? err.message : "Chưa tải được danh sách đề xuất tạm ngưng.");
          return null;
        }),
      ]);
      const currentPageCount =
        (kindFilter === "all" || kindFilter === "initial" ? res.initial_applications.length : 0) +
        (kindFilter === "all" || kindFilter === "revision" ? res.profile_revisions.length : 0) +
        (res.suspended_profiles?.length || 0) +
        (res.suspension_referrals?.length || 0);
      const totalAvailableCount =
        (kindFilter === "all" || kindFilter === "initial" ? res.initial_total ?? res.initial_applications.length : 0) +
        (kindFilter === "all" || kindFilter === "revision" ? res.revision_total ?? res.profile_revisions.length : 0) +
        (res.suspended_total ?? res.suspended_profiles?.length ?? 0) +
        (res.referral_total ?? res.suspension_referrals?.length ?? 0);
      if (page > 0 && currentPageCount === 0 && totalAvailableCount > 0) {
        setPage((p) => Math.max(0, p - 1));
        return;
      }
      setQueue(res);
      if (refList) {
        const sorted = [...refList].sort((a, b) => {
          if (a.status === "pending" && b.status !== "pending") return -1;
          if (a.status !== "pending" && b.status === "pending") return 1;
          return a.referred_at.localeCompare(b.referred_at);
        });
        setReferrals(sorted);
      }
    } catch (err) {
      setQueueError(err instanceof Error ? err.message : "Chưa tải được hàng đợi xét duyệt.");
    } finally {
      setLoadingQueue(false);
    }
  };

  useEffect(() => {
    void loadQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, kindFilter, page]);

  useEffect(() => {
    if (!adminId) return;
    const recovered = loadRecoveryRecord<{
      kind: SelectedResource["kind"];
      id: string;
      action: AdminActionKind;
    }>(adminId, "admin_decision");
    if (recovered) {
      setDecisionOpId(recovered.operationId);
      setUncertainState({
        operationId: recovered.operationId,
        checking: false,
        confirmedAbsent: false,
        action: recovered.draft.action,
      });
    }
  }, [adminId]);

  const openDetail = async (kind: SelectedResource["kind"], id: string) => {
    setSelected({ kind, id });
    setAppDetail(null);
    setRevDetail(null);
    setRefDetail(null);
    setProfDetail(null);
    setDetailError("");
    setDecisionBanner(null);
    setLoadingDetail(true);
    try {
      if (kind === "application") {
        setAppDetail(await getAdminApplicationDetail(id));
      } else if (kind === "revision") {
        setRevDetail(await getAdminRevisionDetail(id));
      } else if (kind === "referral") {
        setRefDetail(await getAdminSuspensionReferralDetail(id));
      } else {
        setProfDetail(await getAdminTutorProfileDetail(id));
      }
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Chưa tải được chi tiết hồ sơ.");
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    if (!referralIdParam) return;
    void openDetail("referral", referralIdParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [referralIdParam]);

  async function runDecision(action: AdminActionKind, opId: string) {
    if (!selected || submittingDecision) return;

    const targetProfileId =
      selected.kind === "profile"
        ? profDetail?.id
        : selected.kind === "referral"
        ? refDetail?.profile.id
        : undefined;
    const targetSuspensionVersion =
      selected.kind === "profile"
        ? profDetail?.suspension_version
        : selected.kind === "referral"
        ? refDetail?.profile.suspension_version
        : undefined;

    if (action === "approve" || action === "reject") {
      if (selected.kind !== "application" && selected.kind !== "revision") return;
      const version =
        selected.kind === "application"
          ? appDetail?.review_version
          : revDetail?.revision.review_version;
      if (!version) return;
      if (action === "reject" && !rejectionFeedback.trim()) {
        setFeedbackError("Vui lòng nhập phản hồi cho gia sư trước khi từ chối.");
        return;
      }
    } else if (action === "suspend") {
      if (!targetProfileId || targetSuspensionVersion === undefined) return;
      if (!suspendReason.trim()) {
        setSuspendReasonError("Vui lòng nhập lý do tạm ngưng hồ sơ gia sư.");
        return;
      }
    } else if (action === "dismiss") {
      if (selected.kind !== "referral" || !refDetail) return;
    } else if (action === "reinstate") {
      if (!targetProfileId || targetSuspensionVersion === undefined) return;
    }

    setSubmittingDecision(true);
    setFeedbackError("");
    setSuspendReasonError("");
    setDecisionBanner(null);
    if (adminId) {
      saveRecoveryRecord(adminId, "admin_decision", opId, {
        kind: selected.kind,
        id: selected.id,
        action,
      });
    }

    try {
      let bannerText = "Đã ghi nhận quyết định xét duyệt.";
      if (action === "approve" && (selected.kind === "application" || selected.kind === "revision")) {
        const version =
          selected.kind === "application"
            ? appDetail!.review_version
            : revDetail!.revision.review_version;
        const res = await approveAdminResource(selected.kind, selected.id, {
          review_version: version,
          decision_operation_id: opId,
        });
        bannerText = res.message;
      } else if (action === "reject" && (selected.kind === "application" || selected.kind === "revision")) {
        const version =
          selected.kind === "application"
            ? appDetail!.review_version
            : revDetail!.revision.review_version;
        const res = await rejectAdminResource(selected.kind, selected.id, {
          review_version: version,
          decision_operation_id: opId,
          rejection_feedback: rejectionFeedback.trim(),
        });
        bannerText = res.message;
      } else if (action === "suspend" && targetProfileId && targetSuspensionVersion !== undefined) {
        await suspendAdminTutorProfile(targetProfileId, {
          reason: suspendReason.trim(),
          suspension_version: targetSuspensionVersion,
          decision_operation_id: opId,
          referral_id: selected.kind === "referral" ? selected.id : null,
        });
        bannerText = "Đã tạm ngưng hồ sơ gia sư và khóa quyền chuyển sang chế độ Gia sư.";
      } else if (action === "dismiss" && refDetail) {
        await dismissAdminSuspensionReferral(refDetail.referral.id, {
          review_version: refDetail.referral.review_version,
          decision_operation_id: opId,
          note: dismissNote.trim() || null,
        });
        bannerText = "Đã đóng đề xuất với kết quả Không tạm ngưng; hồ sơ gia sư vẫn hoạt động bình thường.";
      } else if (action === "reinstate" && targetProfileId && targetSuspensionVersion !== undefined) {
        await reinstateAdminTutorProfile(targetProfileId, {
          note: reinstateNote.trim() || null,
          suspension_version: targetSuspensionVersion,
          decision_operation_id: opId,
        });
        bannerText = "Đã gỡ tạm ngưng và khôi phục quyền hoạt động cho gia sư.";
      }

      if (adminId) clearRecoveryRecord(adminId, "admin_decision");
      setUncertainState(null);
      setApproveConfirmOpen(false);
      setRejectModalOpen(false);
      setSuspendModalOpen(false);
      setDismissModalOpen(false);
      setReinstateModalOpen(false);
      setRejectionFeedback("");
      setSuspendReason("");
      setDismissNote("");
      setReinstateNote("");
      setDecisionBanner({ tone: "success", text: bannerText });
      setDecisionOpId(createOperationId());
      await openDetail(selected.kind, selected.id);
      await loadQueue();
    } catch (err: unknown) {
      const apiErr = err as { status?: number; isUncertain?: boolean; message?: string };
      if (apiErr?.isUncertain) {
        setApproveConfirmOpen(false);
        setRejectModalOpen(false);
        setSuspendModalOpen(false);
        setDismissModalOpen(false);
        setReinstateModalOpen(false);
        setUncertainState({
          operationId: opId,
          checking: false,
          confirmedAbsent: false,
          action,
        });
      } else {
        if (adminId) clearRecoveryRecord(adminId, "admin_decision");
        setApproveConfirmOpen(false);
        setRejectModalOpen(false);
        setSuspendModalOpen(false);
        setDismissModalOpen(false);
        setReinstateModalOpen(false);
        setDecisionBanner({
          tone: "error",
          text: apiErr?.message || "Chưa thể ghi nhận quyết định. Vui lòng tải lại.",
        });
        if (apiErr?.status === 409) {
          await openDetail(selected.kind, selected.id);
          await loadQueue();
        }
      }
    } finally {
      setSubmittingDecision(false);
    }
  }

  async function handleCheckUncertainDecision() {
    if (!uncertainState) return;
    setUncertainState((prev) => (prev ? { ...prev, checking: true } : null));
    try {
      const result = await checkOperationStatus(uncertainState.operationId);
      if (result.state === "recorded") {
        if (adminId) clearRecoveryRecord(adminId, "admin_decision");
        setUncertainState(null);
        setDecisionBanner({
          tone: "success",
          text: result.summary || "Quyết định xét duyệt đã được ghi nhận trên hệ thống.",
        });
        if (selected) await openDetail(selected.kind, selected.id);
        await loadQueue();
      } else {
        setUncertainState((prev) =>
          prev
            ? {
                ...prev,
                checking: false,
                confirmedAbsent: true,
                message: "Hệ thống chưa ghi nhận quyết định này. Bạn có thể thử lại.",
              }
            : null
        );
      }
    } catch {
      setUncertainState((prev) =>
        prev
          ? {
              ...prev,
              checking: false,
              confirmedAbsent: false,
              message: "Chưa kiểm tra được trạng thái quyết định. Vui lòng thử lại sau.",
            }
          : null
      );
    }
  }

  function renderCredentialsList(credentials: CredentialMetadata[]) {
    if (credentials.length === 0) {
      return <p className="text-[14px] text-[var(--muted)]">Không có tệp đính kèm.</p>;
    }
    return (
      <ul className="space-y-2">
        {credentials.map((cred) => (
          <li
            key={cred.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-[14px]"
          >
            <div className="min-w-0">
              <p className="font-bold text-[var(--ink)]">{CREDENTIAL_CATEGORY_LABELS[cred.category]}</p>
              <p className="truncate text-sm text-[var(--muted)]">{cred.file_name}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setPreviewTarget({
                  id: cred.id,
                  file_name: cred.file_name,
                  mime_type: cred.mime_type,
                })
              }
              className="shared-button secondary tutor-btn-press px-3"
            >
              <Eye size={16} aria-hidden="true" />
              Xem minh chứng
            </button>
          </li>
        ))}
      </ul>
    );
  }

  const totalPendingCount =
    (queue?.initial_applications.length || 0) +
    (queue?.profile_revisions.length || 0) +
    (queue?.suspended_profiles?.length || 0) +
    (queue?.suspension_referrals?.length || 0);
  const pendingReferralsCount = referrals.filter((r) => r.status === "pending").length;

  return (
    <div className="py-4 sm:py-5 space-y-4 tb-page-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--ink)]">
            Xác minh gia sư
          </h1>
          <p className="text-[14px] text-[var(--muted)]">
            Đối chiếu giấy tờ định danh, học vấn và xét duyệt hồ sơ đăng ký hoặc yêu cầu cập nhật.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Lọc theo trạng thái"
            value={statusFilter}
            onChange={(e) => {
              setPage(0);
              setStatusFilter(e.target.value as AdminQueueStatus);
            }}
            className="min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] font-bold"
          >
            <option value="pending">Chờ xét duyệt</option>
            <option value="approved">Đã xác minh</option>
            <option value="rejected">Bị từ chối</option>
            <option value="suspended">Tạm ngưng</option>
            <option value="all">Tất cả trạng thái</option>
          </select>

          <select
            aria-label="Lọc theo loại hồ sơ"
            value={kindFilter}
            onChange={(e) => {
              setPage(0);
              setKindFilter(e.target.value as AdminQueueKind);
            }}
            className="min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] font-bold"
          >
            <option value="all">Tất cả loại hồ sơ</option>
            <option value="initial">Hồ sơ đăng ký mới</option>
            <option value="revision">Yêu cầu cập nhật</option>
            <option value="profile">Hồ sơ gia sư</option>
            <option value="referral">Đề xuất tạm ngưng</option>
          </select>
        </div>
      </div>

      {/* Hồ sơ đề xuất tạm ngưng (escalated from dispute management) */}
      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[18px] font-bold text-[var(--ink)]">
              Hồ sơ đề xuất tạm ngưng ({pendingReferralsCount} chờ xử lý / {referrals.length} tổng)
            </h2>
            <p className="text-sm text-[var(--muted)]">
              Các trường hợp vi phạm nghiêm trọng được chuyển từ trang xử lý tranh chấp để Quản trị viên xác minh lần cuối trước khi khóa quyền gia sư.
            </p>
          </div>
          {pendingReferralsCount > 0 && (
            <StatusBadge tone="pending" label={`${pendingReferralsCount} đề xuất mới`} />
          )}
        </div>

        {referralsError ? (
          <p role="alert" className="text-[14px] text-[var(--error)]">
            {referralsError}
          </p>
        ) : referrals.length === 0 ? (
          <p className="text-[14px] text-[var(--muted)]">
            Hiện chưa có hồ sơ đề xuất tạm ngưng nào cần xử lý.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--line)]">
            <table className="w-full text-left text-[14px]">
              <thead className="bg-[var(--soft)] text-[var(--ink)]">
                <tr>
                  <th className="p-3 font-bold">Gia sư</th>
                  <th className="p-3 font-bold">Tóm tắt lý do</th>
                  <th className="p-3 font-bold">Thời điểm chuyển</th>
                  <th className="p-3 font-bold">Trạng thái</th>
                  <th className="p-3 font-bold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {referrals.map((ref) => (
                  <tr
                    key={ref.id}
                    className={selected?.kind === "referral" && selected.id === ref.id ? "bg-[var(--soft)]" : ""}
                  >
                    <td className="p-3 font-bold text-[var(--ink)]">
                      {ref.tutor_display_name || "Gia sư TutorBridge"}
                    </td>
                    <td className="p-3 text-[var(--muted)] max-w-[340px]">
                      <p className="line-clamp-2">{ref.reason_summary}</p>
                    </td>
                    <td className="p-3 text-sm text-[var(--muted)] whitespace-nowrap">
                      {formatDateTimeVn(ref.referred_at)}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <StatusBadge
                        tone={
                          ref.status === "pending"
                            ? "pending"
                            : ref.status === "suspended"
                            ? "suspended"
                            : "neutral"
                        }
                        label={
                          ref.status === "pending"
                            ? "Chờ xử lý"
                            : ref.status === "suspended"
                            ? "Đã tạm ngưng"
                            : "Không tạm ngưng"
                        }
                      />
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                        <Link
                          href={`/admin/disputes/${ref.source_ticket_id}?kind=ticket`}
                          className="shared-button secondary px-3 text-sm"
                        >
                          <ExternalLink size={14} aria-hidden="true" />
                          Xem tranh chấp gốc
                        </Link>
                        <button
                          type="button"
                          onClick={() => void openDetail("referral", ref.id)}
                          className="shared-button tutor-btn-press px-3 text-sm"
                        >
                          Xem &amp; quyết định
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {uncertainState && (
        <UncertainOutcomeBanner
          operationId={uncertainState.operationId}
          checking={uncertainState.checking}
          statusMessage={uncertainState.message}
          confirmedAbsent={uncertainState.confirmedAbsent}
          onCheckStatus={() => void handleCheckUncertainDecision()}
          onRetry={() => void runDecision(uncertainState.action, uncertainState.operationId)}
        />
      )}

      {decisionBanner && (
        <div
          role="alert"
          className={`tutor-item-enter rounded-2xl border p-4 text-[14px] font-bold ${
            decisionBanner.tone === "success"
              ? "border-[var(--success-line)] bg-[var(--success-bg)] text-[var(--success)]"
              : "border-[var(--error-line)] bg-[var(--error-bg)] text-[var(--error)]"
          }`}
        >
          {decisionBanner.text}
        </div>
      )}

      {loadingQueue ? (
        <div className="grid gap-4 lg:grid-cols-12" role="status" aria-label="Đang tải hàng đợi">
          <div className="lg:col-span-5 space-y-3">
            <TutorSkeleton className="h-24 w-full" />
            <TutorSkeleton className="h-24 w-full" />
          </div>
          <div className="lg:col-span-7">
            <TutorSkeleton className="h-80 w-full" />
          </div>
        </div>
      ) : queueError ? (
        <div role="alert" className="rounded-2xl border border-[var(--error-line)] bg-[var(--error-bg)] p-6 space-y-3">
          <p className="text-[16px] text-[var(--error)]">{queueError}</p>
          <button type="button" onClick={() => void loadQueue()} className="shared-button tutor-btn-press">
            <RotateCcw size={16} aria-hidden="true" />
            Thử lại
          </button>
        </div>
      ) : totalPendingCount === 0 && !selected ? (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-3">
          <p className="text-[20px] font-bold text-[var(--ink)]">Không có hồ sơ chờ duyệt</p>
          <p className="text-[14px] text-[var(--muted)]">
            {page > 0
              ? "Trang hiện tại không còn hồ sơ nào. Bạn có thể quay về trang trước."
              : "Thay đổi bộ lọc trạng thái hoặc loại hồ sơ để xem các hồ sơ đã xử lý trước đó."}
          </p>
          {page > 0 && (
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="shared-button secondary tutor-btn-press"
            >
              Trang trước
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Queue Column */}
          <div className="lg:col-span-5 space-y-5">
            {(statusFilter === "suspended" || kindFilter === "profile") && (
              <section className="space-y-2.5">
                <h2 className="text-[16px] font-bold text-[var(--ink)] tb-tabular">
                  Hồ sơ gia sư ({queue?.suspended_total ?? queue?.suspended_profiles?.length ?? 0})
                </h2>
                <div className="space-y-2.5 tb-stagger-grid">
                {queue?.suspended_profiles?.map((prof) => {
                  const isSel = selected?.kind === "profile" && selected.id === prof.id;
                  return (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() => void openDetail("profile", prof.id)}
                      className={`tutor-card-interactive w-full rounded-2xl border p-4 text-left space-y-1.5 ${
                        isSel
                          ? "border-[var(--accent)] bg-[var(--soft)]"
                          : "border-[var(--line)] bg-[var(--surface)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[16px] text-[var(--ink)]">
                          {prof.account_display_name || "Gia sư TutorBridge"}
                          {prof.tutor_code ? ` · #${prof.tutor_code}` : ""}
                        </span>
                        <StatusBadge
                          tone={prof.verification_status === "suspended" ? "suspended" : "approved"}
                          label={prof.verification_status === "suspended" ? "Tạm ngưng" : "Đã xác minh"}
                        />
                      </div>
                      <p className="text-[14px] text-[var(--muted)]">
                        {APPLICANT_GROUP_LABELS[prof.approved_applicant_group]} · {prof.approved_subjects.join(", ")}
                      </p>
                      {prof.suspended_reason && prof.verification_status === "suspended" && (
                        <p className="text-sm text-[var(--error)] line-clamp-2">
                          Lý do: {prof.suspended_reason}
                        </p>
                      )}
                    </button>
                  );
                })}
                </div>
              </section>
            )}

            {(kindFilter === "all" || kindFilter === "initial") && statusFilter !== "suspended" && (
              <section className="space-y-2.5">
                <h2 className="text-[16px] font-bold text-[var(--ink)] tb-tabular">
                  Hồ sơ đăng ký mới ({queue?.initial_total ?? queue?.initial_applications.length ?? 0})
                </h2>
                <div className="space-y-2.5 tb-stagger-grid">
                {queue?.initial_applications.map((item) => {
                  const isSel = selected?.kind === "application" && selected.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void openDetail("application", item.id)}
                      className={`tutor-card-interactive w-full rounded-2xl border p-4 text-left space-y-1.5 ${
                        isSel
                          ? "border-[var(--accent)] bg-[var(--soft)]"
                          : "border-[var(--line)] bg-[var(--surface)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[16px] text-[var(--ink)]">
                          {item.declared_full_name}
                        </span>
                        <span className="text-sm font-bold text-[var(--muted)]">
                          {item.status === "pending"
                            ? "Chờ xét duyệt"
                            : item.status === "approved"
                            ? "Đã xác minh"
                            : "Bị từ chối"}
                        </span>
                      </div>
                      <p className="text-[14px] text-[var(--muted)]">
                        {APPLICANT_GROUP_LABELS[item.applicant_group]} · {item.proposed_subjects.join(", ")}
                      </p>
                      <p className="text-sm text-[var(--muted)] tb-tabular">
                        {item.application_code} · {formatDateTimeVn(item.created_at)}
                      </p>
                    </button>
                  );
                })}
                </div>
              </section>
            )}

            {(kindFilter === "all" || kindFilter === "revision") && statusFilter !== "suspended" && (
              <section className="space-y-2.5">
                <h2 className="text-[16px] font-bold text-[var(--ink)] tb-tabular">
                  Yêu cầu cập nhật hồ sơ ({queue?.revision_total ?? queue?.profile_revisions.length ?? 0})
                </h2>
                <div className="space-y-2.5 tb-stagger-grid">
                {queue?.profile_revisions.map((rev) => {
                  const isSel = selected?.kind === "revision" && selected.id === rev.id;
                  return (
                    <button
                      key={rev.id}
                      type="button"
                      onClick={() => void openDetail("revision", rev.id)}
                      className={`tutor-card-interactive w-full rounded-2xl border p-4 text-left space-y-1.5 ${
                        isSel
                          ? "border-[var(--accent)] bg-[var(--soft)]"
                          : "border-[var(--line)] bg-[var(--surface)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[16px] text-[var(--ink)] tb-tabular">
                          Cập nhật #{rev.review_version}
                        </span>
                        <span className="text-sm font-bold text-[var(--muted)]">
                          {rev.status === "pending"
                            ? "Đang chờ duyệt"
                            : rev.status === "approved"
                            ? "Đã xác minh"
                            : "Bị từ chối"}
                        </span>
                      </div>
                      <p className="text-[14px] text-[var(--muted)]">
                        {rev.moderated_only
                          ? `Cập nhật định danh / học vấn · Môn dạy hiện tại: ${rev.proposed_subjects.join(", ")}`
                          : `Môn đề xuất: ${rev.proposed_subjects.join(", ")}`}
                      </p>
                      <p className="text-sm text-[var(--muted)] tb-tabular">
                        Gửi lúc {formatDateTimeVn(rev.created_at)}
                      </p>
                    </button>
                  );
                })}
                </div>
              </section>
            )}

            {kindFilter === "referral" && (
              <section className="space-y-2.5">
                <h2 className="text-[16px] font-bold text-[var(--ink)]">
                  Đề xuất tạm ngưng ({queue?.referral_total ?? queue?.suspension_referrals?.length ?? 0})
                </h2>
                {queue?.suspension_referrals?.map((item) => {
                  const isSel = selected?.kind === "referral" && selected.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void openDetail("referral", item.id)}
                      className={`tutor-card-interactive w-full rounded-2xl border p-4 text-left space-y-1.5 ${
                        isSel
                          ? "border-[var(--accent)] bg-[var(--soft)]"
                          : "border-[var(--line)] bg-[var(--surface)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[16px] text-[var(--ink)]">
                          {item.tutor_display_name || "Gia sư TutorBridge"}
                        </span>
                        <StatusBadge
                          tone={
                            item.status === "pending"
                              ? "pending"
                              : item.status === "suspended"
                              ? "suspended"
                              : "neutral"
                          }
                          label={
                            item.status === "pending"
                              ? "Chờ xử lý"
                              : item.status === "suspended"
                              ? "Đã tạm ngưng"
                              : "Không tạm ngưng"
                          }
                        />
                      </div>
                      <p className="text-[14px] text-[var(--muted)] line-clamp-2">
                        {item.reason_summary}
                      </p>
                      <p className="text-sm text-[var(--muted)]">
                        Chuyển lúc {formatDateTimeVn(item.referred_at)}
                      </p>
                    </button>
                  );
                })}
              </section>
            )}

            {(page > 0 ||
              (page + 1) * QUEUE_PAGE_SIZE <
                Math.max(
                  kindFilter === "all" || kindFilter === "initial"
                    ? queue?.initial_total ?? queue?.initial_applications.length ?? 0
                    : 0,
                  kindFilter === "all" || kindFilter === "revision"
                    ? queue?.revision_total ?? queue?.profile_revisions.length ?? 0
                    : 0,
                  queue?.suspended_total ?? queue?.suspended_profiles?.length ?? 0,
                  queue?.referral_total ?? queue?.suspension_referrals?.length ?? 0
                )) && (
              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="shared-button secondary tutor-btn-press"
                >
                  Trang trước
                </button>
                <span className="text-[14px] text-[var(--muted)]">Trang {page + 1}</span>
                <button
                  type="button"
                  disabled={
                    (page + 1) * QUEUE_PAGE_SIZE >=
                    Math.max(
                      kindFilter === "all" || kindFilter === "initial"
                        ? queue?.initial_total ?? queue?.initial_applications.length ?? 0
                        : 0,
                      kindFilter === "all" || kindFilter === "revision"
                        ? queue?.revision_total ?? queue?.profile_revisions.length ?? 0
                        : 0,
                      queue?.suspended_total ?? queue?.suspended_profiles?.length ?? 0,
                      queue?.referral_total ?? queue?.suspension_referrals?.length ?? 0
                    )
                  }
                  onClick={() => setPage((p) => p + 1)}
                  className="shared-button secondary tutor-btn-press"
                >
                  Trang sau
                </button>
              </div>
            )}
          </div>

          {/* Right Detail Column */}
          <div className="lg:col-span-7">
            {!selected ? (
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-[16px] text-[var(--muted)]">
                Chọn một hồ sơ ở danh sách bên trái để kiểm tra thông tin và minh chứng.
              </div>
            ) : loadingDetail ? (
              <TutorSkeleton className="h-96 w-full" />
            ) : detailError ? (
              <div role="alert" className="rounded-2xl border border-[var(--error-line)] bg-[var(--error-bg)] p-6 space-y-3">
                <p className="text-[16px] text-[var(--error)]">{detailError}</p>
                <button
                  type="button"
                  onClick={() => void openDetail(selected.kind, selected.id)}
                  className="shared-button tutor-btn-press"
                >
                  Thử lại
                </button>
              </div>
            ) : selected.kind === "application" && appDetail ? (
              <section className="tutor-step-enter rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[20px] font-bold text-[var(--ink)]">
                      {appDetail.declared_full_name}
                    </h2>
                    <p className="text-sm text-[var(--muted)]">
                      {appDetail.application_code} · Phiên bản xét duyệt #{appDetail.review_version}
                    </p>
                  </div>
                  <StatusBadge
                    tone={appDetail.status}
                    label={
                      appDetail.status === "approved"
                        ? "Đã xác minh"
                        : appDetail.status === "rejected"
                        ? "Bị từ chối"
                        : "Chờ xét duyệt"
                    }
                  />
                </div>

                <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 flex flex-col sm:flex-row gap-4 text-[14px]">
                  <div className="w-[104px] aspect-[3/4] shrink-0 overflow-hidden rounded-xl border border-[var(--line)] bg-white flex items-center justify-center">
                    {appDetail.tutor_avatar_url ? (
                      <img
                        src={appDetail.tutor_avatar_url}
                        alt={`Ảnh thẻ 3×4 của ${appDetail.declared_full_name}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="px-2 text-center text-[14px] text-[var(--muted)]">
                        Chưa có ảnh thẻ
                      </span>
                    )}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 flex-1">
                    <p><strong>Giới tính:</strong> {formatGenderLabel(appDetail.gender)}</p>
                    <p><strong>Nhóm:</strong> {APPLICANT_GROUP_LABELS[appDetail.applicant_group]}</p>
                    <p><strong>SĐT:</strong> {appDetail.application_phone}</p>
                    <p><strong>Email:</strong> {appDetail.application_email}</p>
                    <p className="sm:col-span-2"><strong>Đơn vị:</strong> {appDetail.institution}</p>
                    <p className="sm:col-span-2"><strong>Học vấn/Chuyên môn:</strong> {appDetail.academic_details}</p>
                  </div>
                </div>

                <div className="space-y-1.5 text-[14px]">
                  <p><strong>Môn dạy:</strong> {appDetail.proposed_subjects.join(", ")}</p>
                  <p>
                    <strong>Khối lớp:</strong>{" "}
                    {appDetail.proposed_grade_levels.map((g) => GRADE_LEVEL_LABELS[g]).join(", ")}
                  </p>
                  <p>
                    <strong>Hình thức:</strong>{" "}
                    {appDetail.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f]).join(", ")}
                    {appDetail.teaching_areas.length > 0
                      ? ` · Khu vực: ${appDetail.teaching_areas.join(", ")}`
                      : ""}
                  </p>
                  <p><strong>Giới thiệu:</strong> {appDetail.bio}</p>
                  <p><strong>Phương pháp:</strong> {appDetail.teaching_methods}</p>
                  {appDetail.strengths && <p><strong>Điểm mạnh:</strong> {appDetail.strengths}</p>}
                  <p>
                    <strong>Kinh nghiệm:</strong>{" "}
                    {appDetail.has_experience
                      ? `${appDetail.experience_workplace} (${appDetail.experience_period})`
                      : "Chưa kê khai kinh nghiệm giảng dạy"}
                  </p>
                </div>

                <div className="space-y-2">
                  <h3 className="text-[16px] font-bold text-[var(--ink)]">Minh chứng đính kèm</h3>
                  {renderCredentialsList(appDetail.credentials)}
                </div>

                {appDetail.status === "rejected" && appDetail.rejection_feedback && (
                  <div className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 text-[14px]">
                    <p className="font-bold text-[var(--error)]">Phản hồi từ chối đã ghi nhận:</p>
                    <p>{appDetail.rejection_feedback}</p>
                  </div>
                )}

                {appDetail.status === "pending" && (
                  <div className="flex flex-wrap gap-3 border-t border-[var(--line)] pt-4">
                    <button
                      type="button"
                      onClick={() => setApproveConfirmOpen(true)}
                      className="shared-button tutor-btn-press"
                    >
                      <CheckCircle2 size={16} aria-hidden="true" />
                      Phê duyệt hồ sơ
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFeedbackError("");
                        setRejectModalOpen(true);
                      }}
                      className="shared-button secondary tutor-btn-press text-[var(--error)]"
                    >
                      <XCircle size={16} aria-hidden="true" />
                      Từ chối
                    </button>
                  </div>
                )}
              </section>
            ) : selected.kind === "revision" && revDetail ? (
              <section className="tutor-step-enter rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[20px] font-bold text-[var(--ink)]">
                      Đối chiếu yêu cầu cập nhật ({revDetail.account_display_name || "Gia sư"})
                    </h2>
                    <p className="text-sm text-[var(--muted)]">
                      Phiên bản xét duyệt #{revDetail.revision.review_version}
                    </p>
                  </div>
                  <StatusBadge
                    tone={revDetail.revision.status}
                    label={
                      revDetail.revision.status === "approved"
                        ? "Đã xác minh"
                        : revDetail.revision.status === "rejected"
                        ? "Bị từ chối"
                        : "Đang chờ duyệt"
                    }
                  />
                </div>

                <div className="overflow-x-auto rounded-xl border border-[var(--line)]">
                  <table className="w-full text-left text-[14px]">
                    <thead className="bg-[var(--soft)] text-[var(--ink)]">
                      <tr>
                        <th className="p-3 font-bold">Trường thông tin</th>
                        <th className="p-3 font-bold">Hiện đang áp dụng</th>
                        <th className="p-3 font-bold">Đề xuất cập nhật</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      <tr>
                        <td className="p-3 font-bold">Nhóm ứng viên</td>
                        <td className="p-3">{APPLICANT_GROUP_LABELS[revDetail.approved_profile.approved_applicant_group]}</td>
                        <td
                          className={`p-3 ${
                            revDetail.changed_fields.includes("applicant_group")
                              ? "font-bold text-[var(--accent)]"
                              : ""
                          }`}
                        >
                          {revDetail.changed_fields.includes("applicant_group") &&
                          revDetail.revision.proposed_applicant_group
                            ? APPLICANT_GROUP_LABELS[revDetail.revision.proposed_applicant_group]
                            : "Giữ nguyên"}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-3 font-bold">Họ và tên CCCD (riêng tư)</td>
                        <td className="p-3">
                          {revDetail.approved_profile.declared_full_name || "Theo hồ sơ gốc"}
                        </td>
                        <td
                          className={`p-3 ${
                            revDetail.changed_fields.includes("declared_full_name")
                              ? "font-bold text-[var(--accent)]"
                              : ""
                          }`}
                        >
                          {revDetail.changed_fields.includes("declared_full_name") &&
                          revDetail.revision.proposed_declared_full_name
                            ? revDetail.revision.proposed_declared_full_name
                            : "Giữ nguyên"}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-3 font-bold">Trường / Đơn vị đào tạo</td>
                        <td className="p-3">{revDetail.approved_profile.approved_institution}</td>
                        <td
                          className={`p-3 ${
                            revDetail.changed_fields.includes("institution")
                              ? "font-bold text-[var(--accent)]"
                              : ""
                          }`}
                        >
                          {revDetail.changed_fields.includes("institution") &&
                          revDetail.revision.proposed_institution
                            ? revDetail.revision.proposed_institution
                            : "Giữ nguyên"}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-3 font-bold">Học vấn / Chuyên môn &amp; Chi tiết bằng cấp</td>
                        <td className="p-3">{revDetail.approved_profile.approved_academic_details}</td>
                        <td
                          className={`p-3 ${
                            revDetail.changed_fields.includes("academic_details")
                              ? "font-bold text-[var(--accent)]"
                              : ""
                          }`}
                        >
                          {revDetail.changed_fields.includes("academic_details") &&
                          revDetail.revision.proposed_academic_details
                            ? revDetail.revision.proposed_academic_details
                            : "Giữ nguyên"}
                        </td>
                      </tr>
                      {(revDetail.changed_fields.includes("tutor_avatar_url") ||
                        Boolean(revDetail.revision.proposed_tutor_avatar_url)) && (
                        <tr>
                          <td className="p-3 font-bold">Ảnh thẻ gia sư (3×4)</td>
                          <td className="p-3">
                            {revDetail.approved_profile.tutor_avatar_url ? (
                              <img
                                src={revDetail.approved_profile.tutor_avatar_url}
                                alt="Ảnh thẻ hiện tại"
                                className="w-[72px] aspect-[3/4] rounded-lg border border-[var(--line)] object-cover"
                              />
                            ) : (
                              "Chưa có"
                            )}
                          </td>
                          <td className="p-3">
                            {revDetail.revision.proposed_tutor_avatar_url ? (
                              <img
                                src={revDetail.revision.proposed_tutor_avatar_url}
                                alt="Ảnh thẻ đề xuất mới"
                                className={`w-[72px] aspect-[3/4] rounded-lg object-cover ${
                                  revDetail.changed_fields.includes("tutor_avatar_url")
                                    ? "border-2 border-[var(--accent)]"
                                    : "border border-[var(--line)]"
                                }`}
                              />
                            ) : (
                              "Giữ nguyên"
                            )}
                          </td>
                        </tr>
                      )}
                      {!revDetail.revision.moderated_only && (
                        <>
                          <tr>
                            <td className="p-3 font-bold">Giới tính</td>
                            <td className="p-3">{formatGenderLabel(revDetail.approved_profile.approved_gender)}</td>
                            <td className="p-3">
                              {revDetail.revision.proposed_gender
                                ? formatGenderLabel(revDetail.revision.proposed_gender)
                                : "Giữ nguyên"}
                            </td>
                          </tr>
                          <tr>
                            <td className="p-3 font-bold">Môn dạy</td>
                            <td className="p-3">{revDetail.approved_profile.approved_subjects.join(", ")}</td>
                            <td className="p-3 font-bold text-[var(--accent)]">
                              {revDetail.revision.proposed_subjects.join(", ")}
                            </td>
                          </tr>
                          <tr>
                            <td className="p-3 font-bold">Khối lớp</td>
                            <td className="p-3">
                              {revDetail.approved_profile.approved_grade_levels
                                .map((g) => GRADE_LEVEL_LABELS[g])
                                .join(", ")}
                            </td>
                            <td className="p-3">
                              {revDetail.revision.proposed_grade_levels
                                .map((g) => GRADE_LEVEL_LABELS[g])
                                .join(", ")}
                            </td>
                          </tr>
                          <tr>
                            <td className="p-3 font-bold">Giới thiệu</td>
                            <td className="p-3">{revDetail.approved_profile.approved_bio}</td>
                            <td className="p-3">{revDetail.revision.proposed_bio}</td>
                          </tr>
                          <tr>
                            <td className="p-3 font-bold">Phương pháp</td>
                            <td className="p-3">{revDetail.approved_profile.approved_teaching_methods}</td>
                            <td className="p-3">{revDetail.revision.proposed_teaching_methods}</td>
                          </tr>
                          <tr>
                            <td className="p-3 font-bold">Điểm mạnh</td>
                            <td className="p-3">{revDetail.approved_profile.approved_strengths || "Không có"}</td>
                            <td className="p-3">{revDetail.revision.proposed_strengths || "Không có"}</td>
                          </tr>
                        </>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-2">
                  <h3 className="text-[16px] font-bold text-[var(--ink)]">Minh chứng đính kèm</h3>
                  {renderCredentialsList(revDetail.revision.credentials)}
                </div>

                {revDetail.approved_profile.verification_status === "suspended" && (
                  <div className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 flex flex-wrap items-center justify-between gap-3 text-[14px]">
                    <p className="text-[var(--error)] font-bold">
                      Hồ sơ gia sư gốc hiện đang bị Tạm ngưng nên không thể phê duyệt bản cập nhật này.
                    </p>
                    <button
                      type="button"
                      onClick={() => void openDetail("profile", revDetail.approved_profile.id)}
                      className="shared-button secondary px-3 text-sm"
                    >
                      Xem hồ sơ gia sư
                    </button>
                  </div>
                )}

                {revDetail.revision.status === "pending" && (
                  <div className="space-y-3 border-t border-[var(--line)] pt-4">
                    <p className="text-sm text-[var(--muted)]">
                      Thông báo kết quả sẽ được gửi tới email tài khoản đã xác thực của gia sư (không đính kèm giấy tờ cá nhân).
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => setApproveConfirmOpen(true)}
                        className="shared-button tutor-btn-press"
                      >
                        <CheckCircle2 size={16} aria-hidden="true" />
                        Phê duyệt cập nhật
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFeedbackError("");
                          setRejectModalOpen(true);
                        }}
                        className="shared-button secondary tutor-btn-press text-[var(--error)]"
                      >
                        <XCircle size={16} aria-hidden="true" />
                        Từ chối
                      </button>
                    </div>
                  </div>
                )}
              </section>
            ) : selected.kind === "referral" && refDetail ? (
              <section className="tutor-step-enter rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[20px] font-bold text-[var(--ink)]">
                      Đề xuất tạm ngưng: {refDetail.profile.account_display_name || "Gia sư TutorBridge"}
                    </h2>
                    <p className="text-sm text-[var(--muted)]">
                      Chuyển lúc {formatDateTimeVn(refDetail.referral.referred_at)} · Phiên bản #{refDetail.referral.review_version}
                    </p>
                  </div>
                  <StatusBadge
                    tone={
                      refDetail.referral.status === "pending"
                        ? "pending"
                        : refDetail.referral.status === "suspended"
                        ? "suspended"
                        : "neutral"
                    }
                    label={
                      refDetail.referral.status === "pending"
                        ? "Chờ xử lý"
                        : refDetail.referral.status === "suspended"
                        ? "Đã tạm ngưng"
                        : "Không tạm ngưng"
                    }
                  />
                </div>

                <div className="rounded-xl border border-[var(--warning-line)] bg-[var(--warning-bg)] p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[14px] font-bold text-[var(--ink)]">
                      Nội dung đề xuất từ xử lý tranh chấp
                    </p>
                    <Link
                      href={refDetail.source_dispute_url}
                      className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[var(--accent)] hover:underline"
                    >
                      <ExternalLink size={14} aria-hidden="true" />
                      Xem tranh chấp gốc
                    </Link>
                  </div>
                  <p className="text-[14px] text-[var(--ink)]">{refDetail.referral.reason_summary}</p>
                  {refDetail.referral.decision_note && (
                    <p className="text-sm text-[var(--muted)] pt-1">
                      <strong>Ghi chú quyết định:</strong> {refDetail.referral.decision_note}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-2 text-[14px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-[var(--ink)]">Trạng thái hồ sơ gia sư hiện tại</p>
                    <StatusBadge
                      tone={refDetail.profile.verification_status === "suspended" ? "suspended" : "approved"}
                      label={refDetail.profile.verification_status === "suspended" ? "Tạm ngưng" : "Đã xác minh"}
                    />
                  </div>
                  <p>
                    <strong>Đơn vị:</strong> {refDetail.profile.approved_institution} ·{" "}
                    <strong>Môn dạy:</strong> {refDetail.profile.approved_subjects.join(", ")}
                  </p>
                  <p>
                    <strong>Trạng thái công khai:</strong>{" "}
                    {refDetail.profile.is_public ? "Đang hiển thị công khai" : "Đang ẩn"}
                  </p>
                  {refDetail.profile.has_pending_revision && (
                    <p className="text-sm text-[var(--warning)] font-bold">
                      Hồ sơ này đang có bản cập nhật chuyên môn chờ duyệt.
                    </p>
                  )}
                  {refDetail.profile.suspended_reason && refDetail.profile.verification_status === "suspended" && (
                    <p className="text-[var(--error)]">
                      <strong>Lý do tạm ngưng hiện tại:</strong> {refDetail.profile.suspended_reason}
                    </p>
                  )}
                </div>

                <div className="space-y-3 border-t border-[var(--line)] pt-4">
                  <p className="text-sm text-[var(--muted)]">
                    Thông báo kết quả sẽ được gửi qua email tài khoản đã xác thực của gia sư (không đính kèm giấy tờ cá nhân hoặc ghi chú nội bộ).
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {refDetail.referral.status === "pending" && refDetail.profile.verification_status === "verified" && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setSuspendReason(refDetail.referral.reason_summary);
                            setSuspendReasonError("");
                            setSuspendModalOpen(true);
                          }}
                          className="shared-button tutor-btn-press bg-[var(--error)] border-[var(--error)]"
                        >
                          <ShieldAlert size={16} aria-hidden="true" />
                          Tạm ngưng gia sư
                        </button>
                        <button
                          type="button"
                          onClick={() => setDismissModalOpen(true)}
                          className="shared-button secondary tutor-btn-press"
                        >
                          Không tạm ngưng
                        </button>
                      </>
                    )}
                    {refDetail.profile.verification_status === "suspended" && (
                      <button
                        type="button"
                        onClick={() => setReinstateModalOpen(true)}
                        className="shared-button tutor-btn-press"
                      >
                        <ShieldCheck size={16} aria-hidden="true" />
                        Gỡ tạm ngưng
                      </button>
                    )}
                  </div>
                </div>
              </section>
            ) : selected.kind === "profile" && profDetail ? (
              <section className="tutor-step-enter rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[20px] font-bold text-[var(--ink)]">
                      Hồ sơ gia sư: {profDetail.account_display_name || "Gia sư TutorBridge"}
                    </h2>
                    <p className="text-sm text-[var(--muted)]">
                      Phiên bản tạm ngưng #{profDetail.suspension_version} · {APPLICANT_GROUP_LABELS[profDetail.approved_applicant_group]}
                    </p>
                  </div>
                  <StatusBadge
                    tone={profDetail.verification_status === "suspended" ? "suspended" : "approved"}
                    label={profDetail.verification_status === "suspended" ? "Tạm ngưng" : "Đã xác minh"}
                  />
                </div>

                <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-2 text-[14px]">
                  <p><strong>Đơn vị:</strong> {profDetail.approved_institution}</p>
                  <p><strong>Học vấn/Chuyên môn:</strong> {profDetail.approved_academic_details}</p>
                  <p><strong>Môn dạy:</strong> {profDetail.approved_subjects.join(", ")}</p>
                  <p>
                    <strong>Hình thức:</strong>{" "}
                    {profDetail.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f]).join(", ")}
                    {profDetail.teaching_areas.length > 0 ? ` · Khu vực: ${profDetail.teaching_areas.join(", ")}` : ""}
                  </p>
                </div>

                {profDetail.verification_status === "suspended" && (
                  <div className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 space-y-1.5 text-[14px]">
                    <p className="font-bold text-[var(--error)]">
                      Đang tạm ngưng {profDetail.suspended_at ? `từ ${formatDateTimeVn(profDetail.suspended_at)}` : ""}
                      {profDetail.suspended_by_display ? ` · ${profDetail.suspended_by_display}` : ""}
                    </p>
                    <p className="text-[var(--ink)]">{profDetail.suspended_reason || "Chưa có lý do."}</p>
                  </div>
                )}

                {(profDetail.reinstated_at || profDetail.reinstated_note) && (
                  <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-1 text-[14px]">
                    <p className="font-bold text-[var(--ink)]">
                      Lịch sử gỡ tạm ngưng {profDetail.reinstated_at ? `(${formatDateTimeVn(profDetail.reinstated_at)})` : ""}
                      {profDetail.reinstated_by_display ? ` · ${profDetail.reinstated_by_display}` : ""}
                    </p>
                    {profDetail.reinstated_note && (
                      <p className="text-[var(--muted)]">
                        <strong>Ghi chú nội bộ (chỉ Quản trị viên):</strong> {profDetail.reinstated_note}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-3 border-t border-[var(--line)] pt-4">
                  <p className="text-sm text-[var(--muted)]">
                    Thông báo kết quả sẽ được gửi qua email tài khoản đã xác thực của gia sư (không đính kèm giấy tờ cá nhân hoặc ghi chú nội bộ).
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {profDetail.verification_status === "verified" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSuspendReason("");
                          setSuspendReasonError("");
                          setSuspendModalOpen(true);
                        }}
                        className="shared-button tutor-btn-press bg-[var(--error)] border-[var(--error)]"
                      >
                        <ShieldAlert size={16} aria-hidden="true" />
                        Tạm ngưng gia sư
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReinstateModalOpen(true)}
                        className="shared-button tutor-btn-press"
                      >
                        <ShieldCheck size={16} aria-hidden="true" />
                        Gỡ tạm ngưng
                      </button>
                    )}
                  </div>
                </div>
              </section>
            ) : null}
          </div>
        </div>
      )}

      {/* Approve Confirmation Dialog */}
      {approveConfirmOpen && selected && (
        <Dialog title="Xác nhận phê duyệt" onClose={() => setApproveConfirmOpen(false)}>
          <p className="mb-6 text-[16px] text-[var(--muted)]">
            {selected.kind === "application"
              ? "Phê duyệt hồ sơ sẽ kích hoạt trạng thái Gia sư đã xác minh và mở quyền chuyển sang chế độ Gia sư cho tài khoản này."
              : revDetail?.revision.moderated_only === false
                ? "Phê duyệt bản cập nhật đầy đủ sẽ áp dụng các thay đổi về thông tin giảng dạy, học vấn, định danh và minh chứng của gia sư lên hồ sơ đã duyệt."
                : "Phê duyệt sẽ áp dụng các thay đổi định danh CCCD (giữ riêng tư), ảnh thẻ, học vấn và minh chứng đã duyệt, đồng thời giữ nguyên thông tin giảng dạy, hình thức và khu vực cập nhật tức thì hiện tại của gia sư."}
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={submittingDecision}
              onClick={() => void runDecision("approve", decisionOpId)}
              className="shared-button tutor-btn-press min-w-[140px]"
            >
              {submittingDecision ? "Đang xử lý…" : "Xác nhận duyệt"}
            </button>
            <button
              type="button"
              disabled={submittingDecision}
              onClick={() => setApproveConfirmOpen(false)}
              className="shared-button secondary tutor-btn-press"
            >
              Quay lại
            </button>
          </div>
        </Dialog>
      )}

      {/* Reject with Mandatory Feedback Dialog */}
      {rejectModalOpen && selected && (
        <Dialog title="Từ chối hồ sơ" onClose={() => setRejectModalOpen(false)}>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="rejection_feedback" className="block text-[14px] font-bold text-[var(--ink)]">
                Phản hồi cho gia sư <span className="text-[var(--error)]">*</span>
              </label>
              <textarea
                id="rejection_feedback"
                rows={4}
                value={rejectionFeedback}
                onChange={(e) => {
                  setRejectionFeedback(e.target.value);
                  if (feedbackError) setFeedbackError("");
                }}
                placeholder="Nêu rõ lý do từ chối và giấy tờ/thông tin cần chỉnh sửa để gia sư nộp lại"
                className="w-full rounded-[10px] border border-[var(--line)] p-3 text-[16px]"
              />
              {feedbackError && (
                <p role="alert" className="text-[14px] text-[var(--error)]">
                  {feedbackError}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={submittingDecision}
                onClick={() => void runDecision("reject", decisionOpId)}
                className="shared-button tutor-btn-press min-w-[140px]"
              >
                {submittingDecision ? "Đang gửi…" : "Xác nhận từ chối"}
              </button>
              <button
                type="button"
                disabled={submittingDecision}
                onClick={() => setRejectModalOpen(false)}
                className="shared-button secondary tutor-btn-press"
              >
                Hủy
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Suspend Tutor Dialog (560 px accessible modal) */}
      {suspendModalOpen && selected && (
        <Dialog title="Tạm ngưng gia sư" onClose={() => setSuspendModalOpen(false)}>
          <div className="w-full space-y-4">
            <p className="text-[14px] text-[var(--muted)]">
              Tạm ngưng sẽ ẩn hồ sơ khỏi danh sách công khai và thu hồi quyền chuyển sang chế độ Gia sư ngay lập tức. Lý do dưới đây sẽ hiển thị cho gia sư và trong email thông báo.
            </p>
            <div className="space-y-1.5">
              <label htmlFor="suspend_reason" className="block text-[14px] font-bold text-[var(--ink)]">
                Lý do tạm ngưng <span className="text-[var(--error)]">*</span>
              </label>
              <textarea
                id="suspend_reason"
                rows={4}
                value={suspendReason}
                onChange={(e) => {
                  setSuspendReason(e.target.value);
                  if (suspendReasonError) setSuspendReasonError("");
                }}
                placeholder="Nhập lý do tạm ngưng hồ sơ gia sư (hiển thị với gia sư)"
                className="w-full rounded-[10px] border border-[var(--line)] p-3 text-[16px]"
              />
              {suspendReasonError && (
                <p role="alert" className="text-[14px] text-[var(--error)]">
                  {suspendReasonError}
                </p>
              )}
            </div>
            <p className="text-sm text-[var(--muted)]">
              Thông báo qua email tài khoản đã xác thực không đính kèm giấy tờ cá nhân.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={submittingDecision}
                onClick={() => void runDecision("suspend", decisionOpId)}
                className="shared-button tutor-btn-press min-w-[150px] bg-[var(--error)] border-[var(--error)]"
              >
                {submittingDecision ? "Đang xử lý…" : "Xác nhận tạm ngưng"}
              </button>
              <button
                type="button"
                disabled={submittingDecision}
                onClick={() => setSuspendModalOpen(false)}
                className="shared-button secondary tutor-btn-press"
              >
                Hủy
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Dismiss Referral Dialog ("Không tạm ngưng", 560 px) */}
      {dismissModalOpen && selected?.kind === "referral" && (
        <Dialog title="Không tạm ngưng" onClose={() => setDismissModalOpen(false)}>
          <div className="w-full space-y-4">
            <p className="text-[14px] text-[var(--muted)]">
              Đóng đề xuất này mà vẫn giữ nguyên trạng thái Đã xác minh và quyền hoạt động của gia sư.
            </p>
            <div className="space-y-1.5">
              <label htmlFor="dismiss_note" className="block text-[14px] font-bold text-[var(--ink)]">
                Ghi chú nội bộ (tùy chọn)
              </label>
              <textarea
                id="dismiss_note"
                rows={3}
                value={dismissNote}
                onChange={(e) => setDismissNote(e.target.value)}
                placeholder="Ghi chú nội bộ lý do chưa tạm ngưng (không hiển thị công khai)"
                className="w-full rounded-[10px] border border-[var(--line)] p-3 text-[16px]"
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={submittingDecision}
                onClick={() => void runDecision("dismiss", decisionOpId)}
                className="shared-button tutor-btn-press min-w-[160px]"
              >
                {submittingDecision ? "Đang xử lý…" : "Xác nhận không tạm ngưng"}
              </button>
              <button
                type="button"
                disabled={submittingDecision}
                onClick={() => setDismissModalOpen(false)}
                className="shared-button secondary tutor-btn-press"
              >
                Quay lại
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Reinstate Tutor Dialog ("Gỡ tạm ngưng", 560 px) */}
      {reinstateModalOpen && selected && (
        <Dialog title="Gỡ tạm ngưng" onClose={() => setReinstateModalOpen(false)}>
          <div className="w-full space-y-4">
            <p className="text-[14px] text-[var(--muted)]">
              Khôi phục trạng thái Đã xác minh và mở lại quyền chuyển sang chế độ Gia sư cho tài khoản này.
            </p>
            <div className="space-y-1.5">
              <label htmlFor="reinstate_note" className="block text-[14px] font-bold text-[var(--ink)]">
                Ghi chú nội bộ khi gỡ tạm ngưng (tùy chọn)
              </label>
              <textarea
                id="reinstate_note"
                rows={3}
                value={reinstateNote}
                onChange={(e) => setReinstateNote(e.target.value)}
                placeholder="Chỉ lưu nội bộ cho Quản trị viên; không gửi trong email hoặc hiển thị với người học"
                className="w-full rounded-[10px] border border-[var(--line)] p-3 text-[16px]"
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={submittingDecision}
                onClick={() => void runDecision("reinstate", decisionOpId)}
                className="shared-button tutor-btn-press min-w-[150px]"
              >
                {submittingDecision ? "Đang xử lý…" : "Xác nhận gỡ tạm ngưng"}
              </button>
              <button
                type="button"
                disabled={submittingDecision}
                onClick={() => setReinstateModalOpen(false)}
                className="shared-button secondary tutor-btn-press"
              >
                Hủy
              </button>
            </div>
          </div>
        </Dialog>
      )}

      <CredentialPreviewDialog target={previewTarget} onClose={() => setPreviewTarget(null)} />
    </div>
  );
}
