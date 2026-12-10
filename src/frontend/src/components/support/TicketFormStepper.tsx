"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Info } from "lucide-react";
import { apiFetch, ApiClientError, createOperationId } from "@/lib/apiClient";
import { formatVnDate } from "@/lib/formatters";
import { ENGAGEMENT_STATUS_UI, getStatusUi } from "@/lib/insuranceStatus";
import { useAuth } from "@/context/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Stepper } from "@/components/ui/Stepper";
import { ErrorSummary, type ValidationErrorItem } from "@/components/ui/ErrorSummary";
import { PrivateEvidenceUploader, type UploadedEvidenceFile } from "@/components/support/PrivateEvidenceUploader";
import { useToast } from "@/components/ui/ToastHost";

const ALL_CATEGORIES = [
  { value: "insurance", label: "Hoàn phí bảo hiểm 30 ngày", tutorOnly: true },
  { value: "deposit", label: "Hoàn cọc do phía người học", tutorOnly: true },
  { value: "trial_dispute", label: "Không tiếp tục dạy / sự cố buổi đầu", tutorOnly: false },
  { value: "payment", label: "Hỗ trợ đối soát giao dịch / thanh toán", tutorOnly: false },
  { value: "general", label: "Hỗ trợ chung", tutorOnly: false },
] as const;

interface BookingEngagementOption {
  engagement_id: string;
  class_title: string;
  status: string;
}

export function TicketFormStepper({
  initialEngagementId = "",
  initialCategory = "general",
  claimKind = "in_coverage",
  declaredStartDate = "",
  stopDate = "",
  sessionsTaught = 0,
}: {
  initialEngagementId?: string;
  initialCategory?: string;
  claimKind?: string;
  declaredStartDate?: string;
  stopDate?: string;
  sessionsTaught?: number;
}) {
  const router = useRouter();
  const { mode, isTutor } = useAuth();
  const { pushToast } = useToast();

  const isTutorMode = mode === "tutor" && isTutor;
  const availableCategories = useMemo(
    () => ALL_CATEGORIES.filter((c) => !c.tutorOnly || isTutorMode),
    [isTutorMode],
  );

  const initialValidCategory = availableCategories.some((c) => c.value === initialCategory)
    ? initialCategory
    : "general";

  const [stepIndex, setStepIndex] = useState(0);
  const [engagementId, setEngagementId] = useState(initialEngagementId);
  const [engagementOptions, setEngagementOptions] = useState<BookingEngagementOption[]>([]);
  const [loadingEngagements, setLoadingEngagements] = useState(true);
  const [category, setCategory] = useState(initialValidCategory);
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<UploadedEvidenceFile[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationErrorItem[]>([]);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [discardOpen, setDiscardOpen] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [outcomeUnknown, setOutcomeUnknown] = useState(false);
  const [checkingLookup, setCheckingLookup] = useState(false);
  const [savedTicketId, setSavedTicketId] = useState<string | null>(null);
  const [opId] = useState(() => createOperationId());

  useEffect(() => {
    if (!availableCategories.some((c) => c.value === category)) {
      setCategory("general");
    }
  }, [availableCategories, category]);

  useEffect(() => {
    let cancelled = false;
    setLoadingEngagements(true);
    apiFetch<{ items?: Array<Record<string, any>> }>("/api/bookings/overview")
      .then((res) => {
        if (cancelled) return;
        const rawItems = Array.isArray(res?.items) ? res.items : [];
        const seen = new Set<string>();
        const opts: BookingEngagementOption[] = [];
        for (const item of rawItems) {
          const eid = String(item.engagement_id || "").trim();
          if (!eid || seen.has(eid)) continue;
          seen.add(eid);
          opts.push({
            engagement_id: eid,
            class_title: String(item.class_title || "Lớp học TutorBridge"),
            status: String(item.status || item.engagement_status || ""),
          });
        }
        setEngagementOptions(opts);
        if (!initialEngagementId && opts.length === 1) {
          setEngagementId(opts[0].engagement_id);
        }
      })
      .catch(() => {
        if (!cancelled) setEngagementOptions([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingEngagements(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialEngagementId, isTutorMode]);

  const isTutorInsuranceHandoff = isTutorMode && category === "insurance";
  const descriptionError = validationErrors.find((item) => item.fieldId === "ticket-description")?.message;

  const validateStep1 = (): ValidationErrorItem[] => {
    const errs: ValidationErrorItem[] = [];
    if (!engagementId.trim()) {
      errs.push({ fieldId: "ticket-engagement", message: "Vui lòng chọn lớp học liên quan." });
    }
    if (!isTutorInsuranceHandoff && !description.trim()) {
      errs.push({ fieldId: "ticket-description", message: "Vui lòng mô tả rõ lý do và sự việc." });
    }
    return errs;
  };

  const handleGoToReview = () => {
    const errs = validateStep1();
    setValidationErrors(errs);
    if (errs.length > 0) {
      setFocusTrigger((x) => x + 1);
      return;
    }
    if (isTutorInsuranceHandoff) {
      router.push(`/transactions/${encodeURIComponent(engagementId.trim())}/insurance`);
      return;
    }
    setStepIndex(1);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setOutcomeUnknown(false);
    setValidationErrors([]);
    try {
      const evidencePaths = files.map((f) => f.storagePath);
      const safeSessions = Number.isFinite(sessionsTaught) && sessionsTaught >= 0 ? Math.floor(sessionsTaught) : 0;
      if (category === "insurance") {
        const res = await apiFetch<{ ticket_id: string }>(`/api/transactions/${engagementId}/insurance/claim`, {
          method: "POST",
          body: {
            operation_id: opId,
            claim_kind: claimKind === "pre_start" ? "pre_start" : "in_coverage",
            reason: description.trim(),
            declared_start_date: claimKind === "pre_start" ? undefined : declaredStartDate || undefined,
            stop_date: claimKind === "pre_start" ? undefined : stopDate || undefined,
            sessions_taught: claimKind === "pre_start" ? 0 : safeSessions,
            evidence_paths: evidencePaths,
          },
        });
        setSavedTicketId(res.ticket_id);
      } else {
        const res = await apiFetch<{ ticket_id: string }>("/api/support/tickets", {
          method: "POST",
          body: {
            operation_id: opId,
            engagement_id: engagementId.trim(),
            category,
            description: description.trim(),
            evidence_paths: evidencePaths,
          },
        });
        setSavedTicketId(res.ticket_id);
      }
      pushToast("Đã gửi yêu cầu hỗ trợ thành công.", "success");
      setStepIndex(2);
    } catch (err) {
      if (err instanceof ApiClientError && err.kind === "outcome_unknown") {
        setOutcomeUnknown(true);
      } else if (err instanceof ApiClientError && err.kind === "conflict" && err.existingId) {
        setSavedTicketId(err.existingId);
        setStepIndex(2);
      } else {
        setValidationErrors([
          {
            fieldId: "ticket-description",
            message: err instanceof Error ? err.message : "Không thể gửi yêu cầu hỗ trợ.",
          },
        ]);
        setStepIndex(0);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const checkSubmissionStatus = async () => {
    setCheckingLookup(true);
    try {
      const res = await apiFetch<{ found: boolean; ticket?: { id: string } }>(
        `/api/support/tickets/lookup?operation_id=${encodeURIComponent(opId)}`,
      );
      if (res.found && res.ticket) {
        setSavedTicketId(res.ticket.id);
        setOutcomeUnknown(false);
        setStepIndex(2);
        pushToast("Hệ thống xác nhận yêu cầu của bạn đã được lưu trước đó.", "success");
      } else {
        setOutcomeUnknown(false);
        pushToast("Chưa ghi nhận yêu cầu trên máy chủ. Bạn có thể bấm Gửi yêu cầu lại.", "info");
      }
    } catch {
      pushToast("Chưa thể kiểm tra trạng thái lúc này; vui lòng thử lại sau.", "error");
    } finally {
      setCheckingLookup(false);
    }
  };

  const hasInitialOutsideList =
    Boolean(initialEngagementId) && !engagementOptions.some((o) => o.engagement_id === initialEngagementId);

  return (
    <div className="py-4 sm:py-5 form-shell space-y-4">
      <div className="space-y-1">
        <Link
          href={isTutorMode ? "/transactions" : "/bookings"}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-[var(--accent)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {isTutorMode ? "Quay lại Giao dịch" : "Quay lại Lịch học"}
        </Link>
        <h1 className="text-2xl font-bold text-[var(--ink)]">Gửi yêu cầu hỗ trợ và hoàn tiền</h1>
      </div>

      <Stepper
        steps={[
          { key: "info", label: "Thông tin" },
          { key: "review", label: "Kiểm tra" },
          { key: "done", label: "Đã gửi" },
        ]}
        currentIndex={stepIndex}
      />

      {stepIndex === 0 ? (
        <Card className="space-y-5 tb-panel-enter">
          <ErrorSummary errors={validationErrors} focusTrigger={focusTrigger} />

          <div className="space-y-1.5">
            <label htmlFor="ticket-engagement" className="block text-[14px] font-bold">
              Lớp học liên quan <span className="text-[var(--error)]">*</span>
            </label>
            <select
              id="ticket-engagement"
              value={engagementId}
              disabled={loadingEngagements && engagementOptions.length === 0 && !initialEngagementId}
              onChange={(e) => {
                setEngagementId(e.target.value);
                setValidationErrors((prev) => prev.filter((item) => item.fieldId !== "ticket-engagement"));
              }}
              className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3.5 text-base sm:text-sm"
            >
              <option value="">
                {loadingEngagements ? "Đang tải danh sách lớp học…" : "— Chọn lớp học liên quan —"}
              </option>
              {hasInitialOutsideList ? (
                <option value={initialEngagementId}>
                  Lớp học đã chọn (#{initialEngagementId.slice(0, 8)})
                </option>
              ) : null}
              {engagementOptions.map((opt) => {
                const stMeta = getStatusUi(ENGAGEMENT_STATUS_UI, opt.status);
                return (
                  <option key={opt.engagement_id} value={opt.engagement_id}>
                    {opt.class_title} · {stMeta.label} (#{opt.engagement_id.slice(0, 8)})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ticket-category" className="block text-[14px] font-bold">
              Loại yêu cầu <span className="text-[var(--error)]">*</span>
            </label>
            <select
              id="ticket-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3.5 text-base sm:text-sm font-bold"
            >
              {availableCategories.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {isTutorInsuranceHandoff ? (
            <Alert type="info" className="mb-0">
              <div className="space-y-1.5">
                <p className="font-bold text-[var(--ink)]">
                  Yêu cầu hoàn phí bảo hiểm 30 ngày được thực hiện trên trang thẩm định bảo hiểm riêng của lớp học
                </p>
                <p className="text-sm text-[var(--muted)]">
                  Hệ thống sẽ chuyển bạn tới công cụ ước tính số tiền hoàn phí theo số buổi thực dạy và ngày bắt đầu thực tế khi bạn bấm Tiếp tục.
                </p>
              </div>
            </Alert>
          ) : (
            <>
              <div className="rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--soft)] p-3.5 flex items-start gap-2.5 text-[14px]">
                <Info className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {category === "deposit"
                    ? "Hoàn cọc do phía người học cần minh chứng hoặc xác minh liên hệ từ quản trị viên trước khi duyệt. Nếu chưa có tệp ngay, bạn vẫn có thể gửi để được hướng dẫn bổ sung."
                    : "Minh chứng không bắt buộc cho yêu cầu từ chối tiếp tục, đối soát thanh toán hoặc hỗ trợ chung."}
                </span>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ticket-description" className="block text-[14px] font-bold">
                  Nội dung chi tiết / Lý do <span className="text-[var(--error)]">*</span>
                </label>
                <textarea
                  id="ticket-description"
                  rows={4}
                  value={description}
                  aria-invalid={Boolean(descriptionError)}
                  aria-describedby={descriptionError ? "ticket-description-error" : undefined}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setValidationErrors((prev) => prev.filter((item) => item.fieldId !== "ticket-description"));
                  }}
                  placeholder="Mô tả rõ sự việc, thời điểm phát sinh và đề xuất xử lý…"
                  className={`w-full rounded-[var(--radius-control)] border p-3.5 text-base sm:text-sm ${
                    descriptionError ? "border-[var(--error)]" : "border-[var(--line)]"
                  }`}
                />
                {descriptionError ? (
                  <p id="ticket-description-error" role="alert" className="text-sm font-bold text-[var(--error)]">
                    {descriptionError}
                  </p>
                ) : null}
              </div>

              <PrivateEvidenceUploader files={files} onChange={setFiles} />
            </>
          )}

          <div className="flex flex-wrap justify-between gap-3 pt-2">
            <Button variant="secondary" onClick={() => setDiscardOpen(true)}>
              Hủy bỏ
            </Button>
            <Button onClick={handleGoToReview}>
              {isTutorInsuranceHandoff ? (
                <>
                  Tiếp tục đến trang bảo hiểm 30 ngày
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              ) : (
                "Kiểm tra yêu cầu"
              )}
            </Button>
          </div>
        </Card>
      ) : null}

      {stepIndex === 1 ? (
        <Card className="space-y-4 tb-panel-enter">
          <h2 className="text-lg font-bold text-[var(--ink)]">Kiểm tra yêu cầu trước khi gửi</h2>
          <dl className="space-y-2 text-[14px]">
            <div>
              <dt className="text-[var(--muted)]">Loại yêu cầu</dt>
              <dd className="font-bold">{ALL_CATEGORIES.find((c) => c.value === category)?.label}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">Nội dung</dt>
              <dd className="whitespace-pre-wrap text-[var(--ink)]">{description}</dd>
            </div>
            {category === "insurance" ? (
              <div>
                <dt className="text-[var(--muted)]">Thông tin bảo hiểm đính kèm</dt>
                <dd className="font-bold">
                  {claimKind === "pre_start"
                    ? "Hủy trước buổi đầu tiên (0 buổi đã dạy)"
                    : `Bắt đầu ${formatVnDate(declaredStartDate)} · Dừng lớp ${formatVnDate(stopDate)} · ${sessionsTaught} buổi đã dạy`}
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-[var(--muted)]">Minh chứng riêng tư</dt>
              <dd className="font-bold">{files.length > 0 ? `${files.length} tệp đính kèm` : "Không đính kèm tệp"}</dd>
            </div>
          </dl>

          {outcomeUnknown ? (
            <Card className="border-[var(--warning-line)] bg-[var(--warning-bg)] space-y-3 tb-alert-reveal">
              <p className="text-[15px] font-bold text-[var(--ink)]">Chưa xác định được kết quả gửi</p>
              <p className="text-[14px] text-[var(--ink)]">
                Kết nối bị gián đoạn khi đang gửi. Hãy kiểm tra trạng thái trước để tránh tạo trùng yêu cầu.
              </p>
              <Button variant="secondary" loading={checkingLookup} loadingText="Đang kiểm tra…" onClick={() => void checkSubmissionStatus()}>
                Kiểm tra trạng thái
              </Button>
            </Card>
          ) : null}

          <div className="flex flex-wrap justify-between gap-3 pt-2">
            <Button variant="secondary" onClick={() => setStepIndex(0)} disabled={submitting}>
              Chỉnh sửa
            </Button>
            <Button loading={submitting} loadingText="Đang gửi…" disabled={outcomeUnknown} onClick={() => void handleSubmit()}>
              Gửi yêu cầu
            </Button>
          </div>
        </Card>
      ) : null}

      {stepIndex === 2 ? (
        <Card className="border-[var(--success-line)] bg-[var(--success-bg)] space-y-4 tb-panel-enter">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="h-6 w-6 text-[var(--success)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[var(--success)]">Đã tiếp nhận yêu cầu hỗ trợ</h2>
              <p className="text-[14px] text-[var(--ink)]">
                Trạng thái hiện tại: <strong>Chờ thẩm định</strong> · Người xử lý tiếp theo: <strong>Quản trị viên xem xét</strong>.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {savedTicketId ? (
              <Link className="shared-button" href={`/support/tickets/${savedTicketId}`}>
                Xem chi tiết yêu cầu
              </Link>
            ) : null}
            <Link className="shared-button secondary" href="/bookings">
              Về Lịch học
            </Link>
          </div>
        </Card>
      ) : null}

      {discardOpen ? (
        <Dialog title="Hủy bỏ soạn yêu cầu?" onClose={() => setDiscardOpen(false)}>
          <div className="space-y-4">
            <p className="text-[15px] text-[var(--ink)]">
              Thông tin bạn vừa nhập sẽ không được lưu. Bạn có chắc muốn rời khỏi biểu mẫu không?
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDiscardOpen(false)}>
                Tiếp tục soạn
              </Button>
              <Link className="shared-button" href="/bookings">
                Xác nhận hủy
              </Link>
            </div>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
