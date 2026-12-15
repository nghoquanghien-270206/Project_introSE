"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { apiFetch, ApiClientError, createOperationId } from "@/lib/apiClient";
import { formatVnd } from "@/lib/formatters";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ErrorSummary, type ValidationErrorItem } from "@/components/ui/ErrorSummary";

type InsuranceTransport = {
  load: (engagementId: string) => Promise<any>;
  submit: (engagementId: string, body: Record<string, unknown>) => Promise<{ ticket_id: string }>;
  lookup: (operationId: string) => Promise<{ found: boolean; ticket?: { id: string } }>;
};
const insuranceApi: InsuranceTransport = {
  load: (id) => apiFetch(`/api/transactions/${id}/insurance`),
  submit: (id, body) => apiFetch(`/api/transactions/${id}/insurance/claim`, { method: "POST", body }),
  lookup: (operationId) => apiFetch(`/api/support/tickets/lookup?operation_id=${encodeURIComponent(operationId)}`),
};

export function InsuranceEstimatorView({ engagementId, transport = insuranceApi }: { engagementId: string; transport?: InsuranceTransport }) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [ctx, setCtx] = useState<any>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [sessionsTaught, setSessionsTaught] = useState("1");
  const [stopDate, setStopDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [checking, setChecking] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [operationId] = useState(createOperationId);
  const [validationErrors, setValidationErrors] = useState<ValidationErrorItem[]>([]);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const load = useCallback(async () => {
    setState("loading");
    setErrorMessage("");
    try { setCtx(await transport.load(engagementId)); setState("ready"); }
    catch (error) { setErrorMessage(error instanceof Error ? error.message : "Không thể tải thông tin bảo hiểm."); setState("error"); }
  }, [engagementId, transport]);
  useEffect(() => { void load(); }, [load]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || unknown || ticketId) return;
    const sessions = Number(sessionsTaught);
    const startDate = ctx?.engagement?.official_start_date || ctx?.trial_reference_date;
    const errors: ValidationErrorItem[] = [];
    if (!Number.isInteger(sessions) || sessions < 0) errors.push({ fieldId: "ins-sessions", message: "Vui lòng chọn số buổi đã dạy." });
    if (!stopDate) errors.push({ fieldId: "ins-stop-date", message: "Vui lòng chọn ngày dừng lớp thực tế." });
    if (sessions > 0 && !startDate) errors.push({ fieldId: "ins-sessions", message: "Lịch học chưa có ngày bắt đầu thực tế. Vui lòng cập nhật lịch học trước khi gửi yêu cầu." });
    if (sessions > 0 && startDate && stopDate && stopDate < startDate) errors.push({ fieldId: "ins-stop-date", message: "Ngày dừng lớp không được trước ngày bắt đầu thực tế." });
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    if (stopDate > today) errors.push({ fieldId: "ins-stop-date", message: "Ngày dừng lớp thực tế không được ở tương lai." });
    setValidationErrors(errors);
    if (errors.length) { setFocusTrigger((value) => value + 1); return; }
    setSubmitting(true); setErrorMessage("");
    try {
      const result = await transport.submit(engagementId, {
        operation_id: operationId,
        claim_kind: sessions === 0 ? "pre_start" : "in_coverage",
        declared_start_date: sessions > 0 ? startDate : undefined,
        stop_date: stopDate,
        sessions_taught: sessions,
        reason: `Đề nghị thẩm định hoàn phí bảo hiểm. Ngày dừng lớp thực tế: ${stopDate}. Số buổi đã dạy (tính cả buổi đầu): ${sessions}.`,
        evidence_paths: [],
      });
      setTicketId(result.ticket_id);
    } catch (error) {
      if (error instanceof ApiClientError && error.kind === "outcome_unknown") setUnknown(true);
      setErrorMessage(error instanceof Error ? error.message : "Không thể gửi yêu cầu hoàn phí.");
    } finally { setSubmitting(false); }
  };
  const checkStatus = async () => {
    setChecking(true);
    try {
      const result = await transport.lookup(operationId);
      if (result.found && result.ticket) setTicketId(result.ticket.id);
      setUnknown(false); setErrorMessage(result.found ? "" : "Chưa ghi nhận yêu cầu. Bạn có thể gửi lại.");
    } catch { setErrorMessage("Chưa kiểm tra được trạng thái yêu cầu. Vui lòng thử lại."); }
    finally { setChecking(false); }
  };
  if (state === "loading") return <p role="status" className="py-8 form-shell">Đang tải thông tin bảo hiểm…</p>;
  if (state === "error" || !ctx) return <div className="py-8 form-shell"><Card className="space-y-3"><p role="alert">{errorMessage}</p><Button onClick={() => void load()}>Thử lại</Button></Card></div>;
  const existingTicket = ticketId || ctx.existing_claim?.ticket_id;
  return (
    <div className="py-8 form-shell space-y-6">
      <div className="space-y-2">
        <Link href={`/transactions/${engagementId}`} className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-[var(--accent)]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Quay lại chi tiết giao dịch
        </Link>
        <h1 className="text-2xl font-bold text-[var(--ink)]">Bảo hiểm lớp học 30 ngày</h1>
        <p className="text-[14px] text-[var(--muted)]">
          Phí môi giới đã đối soát: <strong>{formatVnd(ctx.fee_paid_vnd)}</strong> ({Math.round(ctx.commission_rate * 100)}%) · Đơn giá/buổi: <strong>{formatVnd(ctx.tuition_per_session_vnd)}</strong>.
        </p>
      </div>
      {existingTicket ? <Card className="space-y-4">
        <p role="status" className="font-bold">{ticketId ? "Đã gửi yêu cầu hoàn phí" : "Lớp học đã có yêu cầu bảo hiểm"}</p>
        <Link className="shared-button" href={`/support/tickets/${existingTicket}`}>Xem yêu cầu hoàn phí</Link>
      </Card> : !ctx.eligible ? <Card className="space-y-3">
        <p>{ctx.ineligible_reason || "Lớp học chưa đủ điều kiện gửi yêu cầu bảo hiểm."}</p>
        <Link className="shared-button secondary" href={`/support/new?engagementId=${engagementId}&type=general`}>Liên hệ hỗ trợ</Link>
      </Card> : <form onSubmit={(event) => void handleSubmit(event)}>
        <Card className="space-y-5">
          <ErrorSummary errors={validationErrors} focusTrigger={focusTrigger} />
          <div className="space-y-1.5">
            <label htmlFor="ins-sessions" className="block text-[15px] font-bold">Số buổi đã dạy (tính cả buổi đầu)</label>
            <select id="ins-sessions" value={sessionsTaught} disabled={submitting || unknown}
              onChange={(event) => { setSessionsTaught(event.target.value); setValidationErrors([]); }}
              className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[15px]">
              {Array.from({ length: 61 }, (_, count) => <option key={count} value={count}>{count === 0 ? "0 buổi — Chưa dạy buổi nào" : `${count} buổi`}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ins-stop-date" className="block text-[15px] font-bold">Ngày dừng lớp thực tế</label>
            <input id="ins-stop-date" type="date" value={stopDate} disabled={submitting || unknown}
              onChange={(event) => { setStopDate(event.target.value); setValidationErrors([]); }}
              className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[15px]" />
          </div>
          {errorMessage && <p role="alert" className="text-[14px] text-[var(--error)]">{errorMessage}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            {unknown ? <Button loading={checking} onClick={() => void checkStatus()}>Kiểm tra trạng thái yêu cầu</Button>
              : <Button type="submit" loading={submitting} loadingText="Đang gửi…">Gửi yêu cầu hoàn phí</Button>}
          </div>
        </Card>
      </form>}
    </div>
  );
}
