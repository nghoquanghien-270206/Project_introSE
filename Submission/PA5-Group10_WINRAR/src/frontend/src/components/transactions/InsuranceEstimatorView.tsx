"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Calculator } from "lucide-react";
import { apiFetch, ApiClientError, createOperationId } from "@/lib/apiClient";
import { formatVnd, formatVnDateTimeIct } from "@/lib/formatters";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ErrorSummary, type ValidationErrorItem } from "@/components/ui/ErrorSummary";
import { PrivateEvidenceUploader, type UploadedEvidenceFile } from "@/components/support/PrivateEvidenceUploader";

type InsuranceTransport = {
  load: (engagementId: string) => Promise<any>;
  estimate?: (engagementId: string, body: Record<string, unknown>) => Promise<any>;
  submit: (engagementId: string, body: Record<string, unknown>) => Promise<{ ticket_id: string }>;
  lookup: (operationId: string) => Promise<{ found: boolean; ticket?: { id: string } }>;
};

const insuranceApi: InsuranceTransport = {
  load: (id) => apiFetch(`/api/transactions/${id}/insurance`),
  estimate: (id, body) => apiFetch(`/api/transactions/${id}/insurance/estimate`, { method: "POST", body }),
  submit: (id, body) => apiFetch(`/api/transactions/${id}/insurance/claim`, { method: "POST", body }),
  lookup: (operationId) => apiFetch(`/api/support/tickets/lookup?operation_id=${encodeURIComponent(operationId)}`),
};

interface EstimatePreview {
  claim_kind: "pre_start" | "in_coverage";
  estimated_refund_vnd: number;
  coverage_end_at?: string | null;
  label?: string;
}

export function InsuranceEstimatorView({
  engagementId,
  transport = insuranceApi,
}: {
  engagementId: string;
  transport?: InsuranceTransport;
}) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [ctx, setCtx] = useState<any>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [sessionsTaught, setSessionsTaught] = useState("1");
  const [declaredStartDate, setDeclaredStartDate] = useState("");
  const [stopDate, setStopDate] = useState("");
  const [reason, setReason] = useState("");
  const [files, setFiles] = useState<UploadedEvidenceFile[]>([]);
  const [estimate, setEstimate] = useState<EstimatePreview | null>(null);
  const [estimateError, setEstimateError] = useState("");
  const [estimating, setEstimating] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [checking, setChecking] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [conflictTicketId, setConflictTicketId] = useState<string | null>(null);
  const [operationId] = useState(createOperationId);
  const [validationErrors, setValidationErrors] = useState<ValidationErrorItem[]>([]);
  const [focusTrigger, setFocusTrigger] = useState(0);

  const load = useCallback(async () => {
    setState("loading");
    setErrorMessage("");
    try {
      const res = await transport.load(engagementId);
      setCtx(res);
      const prefillStart = res?.engagement?.official_start_date || res?.trial_reference_date || "";
      if (prefillStart) {
        setDeclaredStartDate(String(prefillStart).slice(0, 10));
      }
      setState("ready");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Không thể tải thông tin bảo hiểm.");
      setState("error");
    }
  }, [engagementId, transport]);

  useEffect(() => {
    void load();
  }, [load]);

  const sessions = Number(sessionsTaught);
  const isPreStart = sessions === 0;
  const sessionsPerWeek = Number(ctx?.engagement?.sessions_per_week ?? 0);
  const maxSessions =
    typeof ctx?.max_sessions_in_coverage === "number" && ctx.max_sessions_in_coverage > 0
      ? ctx.max_sessions_in_coverage
      : Number.isInteger(sessionsPerWeek) && sessionsPerWeek > 0
        ? sessionsPerWeek * 4
        : 60;

  useEffect(() => {
    if (state !== "ready" || !ctx?.eligible || ticketId || ctx?.existing_claim?.ticket_id) {
      return;
    }
    const estFn = transport.estimate ?? insuranceApi.estimate;
    if (!estFn) return;

    if (!isPreStart && sessions > maxSessions) {
      setEstimate(null);
      setEstimateError(`Số buổi đã dạy không được vượt quá ${maxSessions} buổi trong chu kỳ bảo hiểm 4 tuần của lớp.`);
      return;
    }

    if (!isPreStart && (!declaredStartDate || !stopDate || stopDate < declaredStartDate)) {
      setEstimate(null);
      setEstimateError("");
      return;
    }

    let cancelled = false;
    setEstimating(true);
    setEstimateError("");

    const body = isPreStart
      ? { claim_kind: "pre_start", sessions_taught: 0 }
      : {
          claim_kind: "in_coverage",
          declared_start_date: declaredStartDate,
          stop_date: stopDate,
          sessions_taught: sessions,
        };

    estFn(engagementId, body)
      .then((res) => {
        if (!cancelled) {
          setEstimate(res as EstimatePreview);
          setEstimateError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setEstimate(null);
          if (err instanceof ApiClientError && err.kind === "conflict" && err.existingId) {
            setConflictTicketId(err.existingId);
          }
          setEstimateError(err instanceof Error ? err.message : "Không thể ước tính số tiền hoàn phí.");
        }
      })
      .finally(() => {
        if (!cancelled) setEstimating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [ctx?.eligible, ctx?.existing_claim?.ticket_id, declaredStartDate, engagementId, isPreStart, maxSessions, sessions, state, stopDate, ticketId, transport.estimate]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || unknown || ticketId) return;
    const errors: ValidationErrorItem[] = [];
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    if (!Number.isInteger(sessions) || sessions < 0) {
      errors.push({ fieldId: "ins-sessions", message: "Vui lòng chọn số buổi đã dạy." });
    } else if (sessions > maxSessions) {
      errors.push({ fieldId: "ins-sessions", message: `Số buổi đã dạy không được vượt quá ${maxSessions} buổi trong chu kỳ bảo hiểm 4 tuần của lớp.` });
    }

    if (!isPreStart) {
      if (!declaredStartDate) {
        errors.push({ fieldId: "ins-start-date", message: "Vui lòng chọn ngày dạy buổi học đầu tiên thực tế." });
      } else if (declaredStartDate > today) {
        errors.push({ fieldId: "ins-start-date", message: "Ngày dạy buổi đầu tiên không được ở tương lai." });
      }
      if (!stopDate) {
        errors.push({ fieldId: "ins-stop-date", message: "Vui lòng chọn ngày dừng lớp thực tế." });
      } else if (stopDate > today) {
        errors.push({ fieldId: "ins-stop-date", message: "Ngày dừng lớp thực tế không được ở tương lai." });
      }
      if (declaredStartDate && stopDate && stopDate < declaredStartDate) {
        errors.push({ fieldId: "ins-stop-date", message: "Ngày dừng lớp không được trước ngày bắt đầu thực tế." });
      }
    }

    if (!reason.trim()) {
      errors.push({ fieldId: "ins-reason", message: "Vui lòng nhập lý do dừng lớp và đề nghị hoàn phí." });
    }

    setValidationErrors(errors);
    if (errors.length) {
      setFocusTrigger((value) => value + 1);
      return;
    }

    setSubmitting(true);
    setErrorMessage("");
    try {
      const result = await transport.submit(engagementId, {
        operation_id: operationId,
        claim_kind: isPreStart ? "pre_start" : "in_coverage",
        declared_start_date: isPreStart ? undefined : declaredStartDate,
        stop_date: isPreStart ? undefined : stopDate,
        sessions_taught: sessions,
        reason: reason.trim(),
        evidence_paths: files.map((f) => f.storagePath),
      });
      setTicketId(result.ticket_id);
    } catch (error) {
      if (error instanceof ApiClientError && error.kind === "outcome_unknown") {
        setUnknown(true);
      } else if (error instanceof ApiClientError && error.kind === "conflict" && error.existingId) {
        setConflictTicketId(error.existingId);
      }
      setErrorMessage(error instanceof Error ? error.message : "Không thể gửi yêu cầu hoàn phí.");
    } finally {
      setSubmitting(false);
    }
  };

  const checkStatus = async () => {
    setChecking(true);
    try {
      const result = await transport.lookup(operationId);
      if (result.found && result.ticket) setTicketId(result.ticket.id);
      setUnknown(false);
      setErrorMessage(result.found ? "" : "Chưa ghi nhận yêu cầu. Bạn có thể gửi lại.");
    } catch {
      setErrorMessage("Chưa kiểm tra được trạng thái yêu cầu. Vui lòng thử lại.");
    } finally {
      setChecking(false);
    }
  };

  if (state === "loading") {
    return (
      <p role="status" className="py-4 sm:py-5 form-shell">
        Đang tải thông tin bảo hiểm…
      </p>
    );
  }

  if (state === "error" || !ctx) {
    return (
      <div className="py-4 sm:py-5 form-shell">
        <Card className="space-y-3">
          <p role="alert">{errorMessage}</p>
          <Button onClick={() => void load()}>Thử lại</Button>
        </Card>
      </div>
    );
  }

  const existingTicket = ticketId || conflictTicketId || ctx.existing_claim?.ticket_id;

  return (
    <div className="py-4 sm:py-5 form-shell space-y-4">
      <div className="space-y-2">
        <Link
          href={`/transactions/${engagementId}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-[var(--accent)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Quay lại chi tiết giao dịch
        </Link>
        <h1 className="text-2xl font-bold text-[var(--ink)]">Bảo hiểm lớp học 30 ngày</h1>
        <p className="text-[14px] text-[var(--muted)]">
          Phí môi giới đã đối soát: <strong>{formatVnd(ctx.fee_paid_vnd)}</strong> ({Math.round(ctx.commission_rate * 100)}%) · Đơn giá/buổi:{" "}
          <strong>{formatVnd(ctx.tuition_per_session_vnd)}</strong>.
        </p>
      </div>

      {existingTicket ? (
        <Card className="space-y-4">
          <p role="status" className="font-bold">
            {ticketId ? "Đã gửi yêu cầu hoàn phí" : "Lớp học đã có yêu cầu bảo hiểm"}
          </p>
          {errorMessage && !ticketId ? <p className="text-[14px] text-[var(--muted)]">{errorMessage}</p> : null}
          <Link className="shared-button" href={`/support/tickets/${existingTicket}`}>
            Xem yêu cầu hoàn phí
          </Link>
        </Card>
      ) : !ctx.eligible ? (
        <Card className="space-y-3">
          <p>{ctx.ineligible_reason || "Lớp học chưa đủ điều kiện gửi yêu cầu bảo hiểm."}</p>
          <Link className="shared-button secondary" href={`/support/new?engagementId=${engagementId}&type=general`}>
            Liên hệ hỗ trợ
          </Link>
        </Card>
      ) : (
        <form onSubmit={(event) => void handleSubmit(event)} noValidate>
          <Card className="space-y-5">
            <ErrorSummary errors={validationErrors} focusTrigger={focusTrigger} />

            <div className="space-y-1.5">
              <label htmlFor="ins-sessions" className="block text-[15px] font-bold">
                Số buổi đã dạy (tính cả buổi đầu) <span className="text-[var(--error)]">*</span>
              </label>
              <select
                id="ins-sessions"
                value={sessionsTaught}
                disabled={submitting || unknown}
                onChange={(event) => {
                  setSessionsTaught(event.target.value);
                  setValidationErrors([]);
                }}
                className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[15px]"
              >
                {Array.from({ length: maxSessions + 1 }, (_, count) => (
                  <option key={count} value={count}>
                    {count === 0 ? "0 buổi — Hủy trước buổi học đầu tiên" : `${count} buổi`}
                  </option>
                ))}
              </select>
              {maxSessions < 60 ? (
                <p className="text-[13px] text-[var(--muted)]">
                  Tối đa {maxSessions} buổi trong chu kỳ bảo hiểm 4 tuần của lớp.
                </p>
              ) : null}
            </div>

            {!isPreStart ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="ins-start-date" className="block text-[15px] font-bold">
                    Ngày dạy buổi đầu tiên thực tế <span className="text-[var(--error)]">*</span>
                  </label>
                  <input
                    id="ins-start-date"
                    type="date"
                    value={declaredStartDate}
                    disabled={submitting || unknown}
                    onChange={(event) => {
                      setDeclaredStartDate(event.target.value);
                      setValidationErrors([]);
                    }}
                    className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[15px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ins-stop-date" className="block text-[15px] font-bold">
                    Ngày dừng lớp thực tế <span className="text-[var(--error)]">*</span>
                  </label>
                  <input
                    id="ins-stop-date"
                    type="date"
                    value={stopDate}
                    disabled={submitting || unknown}
                    onChange={(event) => {
                      setStopDate(event.target.value);
                      setValidationErrors([]);
                    }}
                    className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[15px]"
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--soft)] p-3.5 text-[14px] text-[var(--ink)]">
                Trường hợp <strong>0 buổi (hủy trước buổi học đầu tiên)</strong> không cần nhập ngày bắt đầu hoặc ngày dừng lớp.
              </div>
            )}

            {/* Live Estimate Preview */}
            <div className="rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--sage)] p-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[var(--accent)]">
                  <Calculator className="h-4 w-4" aria-hidden="true" />
                  Dự tính số tiền hoàn phí bảo hiểm
                </span>
                <Badge variant="warning">{estimate?.label || "Ước tính hoàn phí · Chưa được duyệt"}</Badge>
              </div>
              {estimating ? (
                <p className="text-[14px] text-[var(--muted)]">Đang tính toán mức hoàn phí dự kiến…</p>
              ) : estimate ? (
                <div className="space-y-1">
                  <p className="text-xl font-bold text-[var(--ink)]">{formatVnd(estimate.estimated_refund_vnd)}</p>
                  {estimate.coverage_end_at ? (
                    <p className="text-sm text-[var(--muted)]">
                      Hiệu lực bảo hiểm 30 ngày đến: {formatVnDateTimeIct(estimate.coverage_end_at)}
                    </p>
                  ) : null}
                </div>
              ) : estimateError ? (
                <p role="alert" className="text-[14px] font-bold text-[var(--error)]">
                  {estimateError}
                </p>
              ) : (
                <p className="text-[14px] text-[var(--muted)]">
                  Chọn đầy đủ ngày dạy buổi đầu và ngày dừng lớp để xem mức hoàn phí dự kiến.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ins-reason" className="block text-[15px] font-bold">
                Lý do dừng lớp &amp; chi tiết sự việc <span className="text-[var(--error)]">*</span>
              </label>
              <textarea
                id="ins-reason"
                rows={4}
                value={reason}
                disabled={submitting || unknown}
                onChange={(event) => {
                  setReason(event.target.value);
                  setValidationErrors([]);
                }}
                placeholder="Mô tả rõ lý do lớp học phải dừng sớm hoặc bị hủy trước buổi đầu…"
                className="w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] p-3 text-[15px]"
              />
            </div>

            <PrivateEvidenceUploader files={files} onChange={setFiles} />

            {errorMessage ? (
              <p role="alert" className="text-[14px] font-bold text-[var(--error)]">
                {errorMessage}
              </p>
            ) : null}

            <div className="flex flex-wrap justify-end gap-3">
              {unknown ? (
                <Button loading={checking} onClick={() => void checkStatus()}>
                  Kiểm tra trạng thái yêu cầu
                </Button>
              ) : (
                <Button type="submit" loading={submitting} loadingText="Đang gửi…">
                  Gửi yêu cầu hoàn phí
                </Button>
              )}
            </div>
          </Card>
        </form>
      )}
    </div>
  );
}
