"use client";

import React, { useEffect, useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { useAuth } from "@/context/AuthContext";
import {
  approveAdminResource,
  checkOperationStatus,
  getAdminApplicationDetail,
  getAdminQueue,
  getAdminRevisionDetail,
  rejectAdminResource,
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
  formatCurrencyVnd,
  formatDateTimeVn,
  formatGenderLabel,
  type AdminQueueResponse,
  type AdminRevisionDetailResponse,
  type ApplicationRecord,
  type CredentialMetadata,
} from "@/lib/tutors/types";
import { CheckCircle2, Eye, RotateCcw, XCircle } from "lucide-react";
import { CredentialPreviewDialog, type PreviewTarget } from "./CredentialPreviewDialog";
import { StatusBadge, TutorSkeleton } from "./StatusBadge";
import { UncertainOutcomeBanner } from "./UncertainOutcomeBanner";
import "./tutor-motion.css";

const QUEUE_PAGE_SIZE = 50;

export function AdminVerificationPortal() {
  const { user, profile } = useAuth();
  const adminId = profile?.id || user?.id || "";

  const [statusFilter, setStatusFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [kindFilter, setKindFilter] = useState<"all" | "initial" | "revision">("all");
  const [page, setPage] = useState(0);
  const [queue, setQueue] = useState<AdminQueueResponse | null>(null);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [queueError, setQueueError] = useState("");

  const [selected, setSelected] = useState<{ kind: "application" | "revision"; id: string } | null>(null);
  const [appDetail, setAppDetail] = useState<ApplicationRecord | null>(null);
  const [revDetail, setRevDetail] = useState<AdminRevisionDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState("");

  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const [approveConfirmOpen, setApproveConfirmOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionFeedback, setRejectionFeedback] = useState("");
  const [feedbackError, setFeedbackError] = useState("");

  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [decisionBanner, setDecisionBanner] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [decisionOpId, setDecisionOpId] = useState<string>(() => createOperationId());
  const [uncertainState, setUncertainState] = useState<{
    operationId: string;
    checking: boolean;
    confirmedAbsent: boolean;
    action: "approve" | "reject";
    message?: string;
  } | null>(null);

  const loadQueue = async () => {
    setLoadingQueue(true);
    setQueueError("");
    try {
      const res = await getAdminQueue({
        status: statusFilter,
        kind: kindFilter,
        limit: QUEUE_PAGE_SIZE,
        offset: page * QUEUE_PAGE_SIZE,
      });
      const currentPageCount =
        (kindFilter === "revision" ? 0 : res.initial_applications.length) +
        (kindFilter === "initial" ? 0 : res.profile_revisions.length);
      const totalAvailableCount =
        (kindFilter === "revision" ? 0 : res.initial_total ?? res.initial_applications.length) +
        (kindFilter === "initial" ? 0 : res.revision_total ?? res.profile_revisions.length);
      if (page > 0 && currentPageCount === 0 && totalAvailableCount > 0) {
        setPage((p) => Math.max(0, p - 1));
        return;
      }
      setQueue(res);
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
    const recovered = loadRecoveryRecord<{ kind: "application" | "revision"; id: string; action: "approve" | "reject" }>(
      adminId,
      "admin_decision"
    );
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

  const openDetail = async (kind: "application" | "revision", id: string) => {
    setSelected({ kind, id });
    setAppDetail(null);
    setRevDetail(null);
    setDetailError("");
    setDecisionBanner(null);
    setLoadingDetail(true);
    try {
      if (kind === "application") {
        const res = await getAdminApplicationDetail(id);
        setAppDetail(res);
      } else {
        const res = await getAdminRevisionDetail(id);
        setRevDetail(res);
      }
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Chưa tải được chi tiết hồ sơ.");
    } finally {
      setLoadingDetail(false);
    }
  };

  async function runDecision(action: "approve" | "reject", opId: string) {
    if (!selected || submittingDecision) return;
    const version =
      selected.kind === "application"
        ? appDetail?.review_version
        : revDetail?.revision.review_version;
    if (!version) return;

    if (action === "reject" && !rejectionFeedback.trim()) {
      setFeedbackError("Vui lòng nhập phản hồi cho gia sư trước khi từ chối.");
      return;
    }

    setSubmittingDecision(true);
    setFeedbackError("");
    setDecisionBanner(null);
    if (adminId) {
      saveRecoveryRecord(adminId, "admin_decision", opId, {
        kind: selected.kind,
        id: selected.id,
        action,
      });
    }

    try {
      const res =
        action === "approve"
          ? await approveAdminResource(selected.kind, selected.id, {
              review_version: version,
              decision_operation_id: opId,
            })
          : await rejectAdminResource(selected.kind, selected.id, {
              review_version: version,
              decision_operation_id: opId,
              rejection_feedback: rejectionFeedback.trim(),
            });

      if (adminId) clearRecoveryRecord(adminId, "admin_decision");
      setUncertainState(null);
      setApproveConfirmOpen(false);
      setRejectModalOpen(false);
      setRejectionFeedback("");
      setDecisionBanner({ tone: "success", text: res.message });
      setDecisionOpId(createOperationId());
      await openDetail(selected.kind, selected.id);
      await loadQueue();
    } catch (err: unknown) {
      const apiErr = err as { status?: number; isUncertain?: boolean; message?: string };
      if (apiErr?.isUncertain) {
        setApproveConfirmOpen(false);
        setRejectModalOpen(false);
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
              <p className="truncate text-[12px] text-[var(--muted)]">{cred.file_name}</p>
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
    (queue?.initial_applications.length || 0) + (queue?.profile_revisions.length || 0);

  return (
    <div className="space-y-6 tutor-view-fade">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[32px] font-bold text-[var(--ink)]">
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
              setStatusFilter(e.target.value as typeof statusFilter);
            }}
            className="min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] font-bold"
          >
            <option value="pending">Chờ xét duyệt</option>
            <option value="approved">Đã xác minh</option>
            <option value="rejected">Bị từ chối</option>
            <option value="all">Tất cả trạng thái</option>
          </select>

          <select
            aria-label="Lọc theo loại hồ sơ"
            value={kindFilter}
            onChange={(e) => {
              setPage(0);
              setKindFilter(e.target.value as typeof kindFilter);
            }}
            className="min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] font-bold"
          >
            <option value="all">Tất cả loại hồ sơ</option>
            <option value="initial">Hồ sơ đăng ký mới</option>
            <option value="revision">Yêu cầu cập nhật</option>
          </select>
        </div>
      </div>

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
      ) : totalPendingCount === 0 ? (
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
            {(kindFilter === "all" || kindFilter === "initial") && (
              <section className="space-y-2.5">
                <h2 className="text-[16px] font-bold text-[var(--ink)]">
                  Hồ sơ đăng ký mới ({queue?.initial_total ?? queue?.initial_applications.length ?? 0})
                </h2>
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
                        <span className="text-[12px] font-bold text-[var(--muted)]">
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
                      <p className="text-[12px] text-[var(--muted)]">
                        {item.application_code} · {formatDateTimeVn(item.created_at)}
                      </p>
                    </button>
                  );
                })}
              </section>
            )}

            {(kindFilter === "all" || kindFilter === "revision") && (
              <section className="space-y-2.5">
                <h2 className="text-[16px] font-bold text-[var(--ink)]">
                  Yêu cầu cập nhật hồ sơ ({queue?.revision_total ?? queue?.profile_revisions.length ?? 0})
                </h2>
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
                        <span className="font-bold text-[16px] text-[var(--ink)]">
                          Cập nhật #{rev.review_version}
                        </span>
                        <span className="text-[12px] font-bold text-[var(--muted)]">
                          {rev.status === "pending"
                            ? "Đang chờ duyệt"
                            : rev.status === "approved"
                            ? "Đã xác minh"
                            : "Bị từ chối"}
                        </span>
                      </div>
                      <p className="text-[14px] text-[var(--muted)]">
                        Môn đề xuất: {rev.proposed_subjects.join(", ")}
                      </p>
                      <p className="text-[12px] text-[var(--muted)]">
                        Gửi lúc {formatDateTimeVn(rev.created_at)}
                      </p>
                    </button>
                  );
                })}
              </section>
            )}

            {(page > 0 ||
              (page + 1) * QUEUE_PAGE_SIZE <
                Math.max(
                  kindFilter === "revision"
                    ? 0
                    : queue?.initial_total ?? queue?.initial_applications.length ?? 0,
                  kindFilter === "initial"
                    ? 0
                    : queue?.revision_total ?? queue?.profile_revisions.length ?? 0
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
                      kindFilter === "revision"
                        ? 0
                        : queue?.initial_total ?? queue?.initial_applications.length ?? 0,
                      kindFilter === "initial"
                        ? 0
                        : queue?.revision_total ?? queue?.profile_revisions.length ?? 0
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
                    <p className="text-[12px] text-[var(--muted)]">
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

                <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 grid gap-2 sm:grid-cols-2 text-[14px]">
                  <p><strong>Giới tính:</strong> {formatGenderLabel(appDetail.gender)}</p>
                  <p><strong>Nhóm:</strong> {APPLICANT_GROUP_LABELS[appDetail.applicant_group]}</p>
                  <p><strong>SĐT:</strong> {appDetail.application_phone}</p>
                  <p><strong>Email:</strong> {appDetail.application_email}</p>
                  <p className="sm:col-span-2"><strong>Đơn vị:</strong> {appDetail.institution}</p>
                  <p className="sm:col-span-2"><strong>Học vấn/Chuyên môn:</strong> {appDetail.academic_details}</p>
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
                  <p><strong>Học phí mong muốn:</strong> {formatCurrencyVnd(appDetail.proposed_hourly_rate_vnd)}</p>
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
                    <p className="text-[12px] text-[var(--muted)]">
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
                        <th className="p-3 font-bold">Đang công khai</th>
                        <th className="p-3 font-bold">Đề xuất cập nhật</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      <tr>
                        <td className="p-3 font-bold">Nhóm ứng viên</td>
                        <td className="p-3">{APPLICANT_GROUP_LABELS[revDetail.approved_profile.approved_applicant_group]}</td>
                        <td className="p-3">
                          {revDetail.revision.proposed_applicant_group
                            ? APPLICANT_GROUP_LABELS[revDetail.revision.proposed_applicant_group]
                            : "Giữ nguyên"}
                        </td>
                      </tr>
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
                    </tbody>
                  </table>
                </div>

                <div className="space-y-2">
                  <h3 className="text-[16px] font-bold text-[var(--ink)]">Minh chứng đính kèm</h3>
                  {renderCredentialsList(revDetail.revision.credentials)}
                </div>

                {revDetail.revision.status === "pending" && (
                  <div className="flex flex-wrap gap-3 border-t border-[var(--line)] pt-4">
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
                )}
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
              : "Phê duyệt sẽ công khai toàn bộ nội dung chuyên môn mới của bản cập nhật và vẫn giữ nguyên học phí, hình thức và khu vực hiện tại của gia sư."}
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

      <CredentialPreviewDialog target={previewTarget} onClose={() => setPreviewTarget(null)} />
    </div>
  );
}
