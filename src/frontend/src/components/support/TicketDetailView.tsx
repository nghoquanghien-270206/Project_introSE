"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { apiFetch, createOperationId } from "@/lib/apiClient";
import { formatVnd, formatVnDate, formatVnDateTimeIct } from "@/lib/formatters";
import { PAYOUT_STATUS_UI, TICKET_STATUS_UI, getStatusUi } from "@/lib/insuranceStatus";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PrivateEvidenceUploader, type UploadedEvidenceFile } from "@/components/support/PrivateEvidenceUploader";
import { useToast } from "@/components/ui/ToastHost";
import { useAuth } from "@/context/AuthContext";

export function TicketDetailView({ ticketId }: { ticketId: string }) {
  const { pushToast } = useToast();
  const { isAdmin, mode } = useAuth();
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [data, setData] = useState<any>(null);

  const [note, setNote] = useState("");
  const [newFiles, setNewFiles] = useState<UploadedEvidenceFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [opId, setOpId] = useState(() => createOperationId());

  const load = useCallback(async () => {
    setState("loading");
    try {
      const res = await apiFetch<any>(`/api/support/tickets/${ticketId}`);
      setData(res);
      setState("ready");
    } catch (err) {
      setState("error");
      setErrorMessage(err instanceof Error ? err.message : "Không thể tải chi tiết yêu cầu hỗ trợ.");
    }
  }, [ticketId]);

  useEffect(() => {
    void load();
  }, [load]);

  const submitSupplement = async () => {
    setSubmitting(true);
    setErrorMessage("");
    try {
      await apiFetch(`/api/support/tickets/${ticketId}/supplement`, {
        method: "POST",
        body: {
          operation_id: opId,
          description: note.trim() || undefined,
          evidence_paths: newFiles.map((f) => f.storagePath),
        },
      });
      setNote("");
      setNewFiles([]);
      setOpId(createOperationId());
      pushToast("Đã bổ sung thông tin vào hồ sơ yêu cầu.", "success");
      await load();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Không thể bổ sung yêu cầu.");
    } finally {
      setSubmitting(false);
    }
  };

  if (state === "loading") {
    return (
      <div className="py-8 form-shell space-y-4">
        <div className="h-64 rounded-[var(--radius-card)] border border-[var(--line)] tb-skeleton" />
      </div>
    );
  }

  if (state === "error" || !data) {
    return (
      <div className="py-8 form-shell">
        <Card className="border-[var(--error-line)] bg-[var(--error-bg)] space-y-3">
          <p className="text-[15px] font-bold text-[var(--error)]">{errorMessage}</p>
          <Button onClick={() => void load()}>Thử lại</Button>
        </Card>
      </div>
    );
  }

  const { ticket, evidence, supplements = [], insurance_claim: claim, decisions, payout, can_supplement } = data;
  const st = getStatusUi(TICKET_STATUS_UI, ticket.status);
  const nextActor =
    ticket.status === "awaiting_evidence"
      ? "Người gửi bổ sung thông tin / minh chứng"
      : ticket.status === "resolved" || ticket.status === "closed"
        ? "Đã kết thúc xử lý"
        : "Quản trị viên xem xét";

  const backLink = isAdmin
    ? { href: "/admin?view=disputes", label: "Quay lại Bảo hiểm & tranh chấp" }
    : mode === "tutor"
      ? {
          href: ticket.engagement_id ? `/transactions/${ticket.engagement_id}` : "/transactions",
          label: ticket.engagement_id ? "Quay lại chi tiết giao dịch" : "Quay lại Giao dịch",
        }
      : { href: "/bookings", label: "Quay lại Lịch học" };

  return (
    <div className="py-8 form-shell space-y-6">
      <div className="space-y-1">
        <Link href={backLink.href} className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-[var(--accent)]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {backLink.label}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-[var(--ink)]">Chi tiết yêu cầu hỗ trợ</h1>
          <Badge variant={st.variant}>{st.label}</Badge>
        </div>
        <p className="text-[14px] text-[var(--muted)]">
          Gửi lúc {formatVnDateTimeIct(ticket.created_at)} · Bước tiếp theo: <strong>{nextActor}</strong>
        </p>
      </div>

      <Card className="space-y-3">
        <h2 className="text-lg font-bold text-[var(--ink)]">Nội dung yêu cầu</h2>
        <p className="text-[15px] whitespace-pre-wrap text-[var(--ink)]">{ticket.description}</p>
        {claim ? (
          <div className="rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--soft)] p-3.5 text-[14px] space-y-1">
            <p className="font-bold text-[var(--ink)]">
              Yêu cầu bảo hiểm 30 ngày ({claim.claim_kind === "pre_start" ? "Hủy trước buổi đầu" : "Trong thời hạn 30 ngày"})
            </p>
            <p>
              {claim.official_start_date
                ? `Ngày bắt đầu: ${formatVnDate(claim.official_start_date)} · Hết hạn: ${formatVnDateTimeIct(claim.coverage_end_at)}`
                : "Chưa có buổi dạy chính thức nào diễn ra (0 buổi)."}
            </p>
            <p>
              Số buổi đã dạy: <strong>{claim.sessions_taught}</strong> · Số tiền dự kiến / thẩm định:{" "}
              <strong>{formatVnd(claim.calculated_refund_vnd)}</strong>
            </p>
          </div>
        ) : null}
      </Card>

      {decisions && decisions.length > 0 ? (
        <Card className="space-y-3">
          <h2 className="text-lg font-bold text-[var(--ink)]">Kết quả thẩm định</h2>
          {decisions.map((d: any) => (
            <div key={d.id} className="rounded-[var(--radius-control)] border border-[var(--line)] p-3 space-y-1 text-[14px]">
              <p className="font-bold">{d.reason || d.participant_reason}</p>
              <p className="text-[var(--muted)]">Ghi nhận lúc {formatVnDateTimeIct(d.decided_at)}</p>
            </div>
          ))}
          {payout ? (
            <div className="rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--soft)] p-3 flex flex-wrap items-center justify-between gap-2 text-[14px]">
              <div>
                <p className="font-bold">Khoản chi hoàn: {formatVnd(payout.amount_vnd)}</p>
                {payout.transfer_reference ? <p>Mã chuyển khoản: <strong>{payout.transfer_reference}</strong></p> : null}
                {payout.proof_signed_url ? (
                  <a href={payout.proof_signed_url} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center gap-1 text-[var(--accent)] font-bold underline">
                    Xem chứng từ chuyển hoàn <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
              <Badge variant={getStatusUi(PAYOUT_STATUS_UI, payout.status).variant}>
                {getStatusUi(PAYOUT_STATUS_UI, payout.status).label}
              </Badge>
            </div>
          ) : null}
        </Card>
      ) : null}

      {Array.isArray(supplements) && supplements.length > 0 ? (
        <Card className="space-y-3">
          <h2 className="text-lg font-bold text-[var(--ink)]">Lịch sử trao đổi &amp; bổ sung thông tin</h2>
          <div className="space-y-2.5">
            {supplements.map((s: any) => {
              const roleLabel =
                s.author_role === "admin"
                  ? "Quản trị viên"
                  : s.author_role === "tutor"
                    ? "Gia sư"
                    : "Người học";
              return (
                <div
                  key={s.id}
                  className="rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--soft)] p-3 space-y-1 text-[14px]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={s.author_role === "admin" ? "accent" : "neutral"}>{roleLabel}</Badge>
                    <span className="text-[12px] text-[var(--muted)]">{formatVnDateTimeIct(s.created_at)}</span>
                  </div>
                  <p className="whitespace-pre-wrap text-[var(--ink)]">{s.note}</p>
                </div>
              );
            })}
          </div>
        </Card>
      ) : null}

      <Card className="space-y-3">
        <h2 className="text-lg font-bold text-[var(--ink)]">Tệp minh chứng đã nộp</h2>
        {evidence.length === 0 ? (
          <p className="text-[14px] text-[var(--muted)]">Chưa có tệp minh chứng nào.</p>
        ) : (
          <ul className="space-y-2">
            {evidence.map((ev: any) => (
              <li key={ev.id} className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--line)] p-3 text-[14px]">
                <span className="font-bold truncate">{(ev.storage_path || ev.file_name || "tep-minh-chung").split("/").pop()}</span>
                {ev.signed_url ? (
                  <a href={ev.signed_url} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center gap-1 font-bold text-[var(--accent)] underline shrink-0">
                    Mở tệp riêng tư <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="text-[var(--muted)]">Đã lưu nội bộ</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {can_supplement ? (
        <Card className="space-y-4">
          <h2 className="text-lg font-bold text-[var(--ink)]">
            {ticket.status === "awaiting_evidence" ? "Bổ sung thông tin theo yêu cầu" : "Bổ sung thông tin vào hồ sơ"}
          </h2>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Nhập thông tin bổ sung (không tạo khiếu nại mới)…"
            className="w-full rounded-[var(--radius-control)] border border-[var(--line)] p-3 text-[15px]"
          />
          <PrivateEvidenceUploader files={newFiles} onChange={setNewFiles} />
          {errorMessage ? <p role="alert" className="text-[14px] font-bold text-[var(--error)]">{errorMessage}</p> : null}
          <div className="flex justify-end">
            <Button loading={submitting} loadingText="Đang bổ sung…" onClick={() => void submitSupplement()}>
              Gửi bổ sung trên yêu cầu này
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
