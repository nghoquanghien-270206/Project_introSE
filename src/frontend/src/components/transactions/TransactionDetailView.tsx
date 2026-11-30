"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink, Lock, Phone, MapPin, ShieldCheck } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/apiClient";
import { formatVnd, formatVnDateTimeIct } from "@/lib/formatters";
import {
  DEPOSIT_STATUS_UI,
  ENGAGEMENT_STATUS_UI,
  EXCEPTION_DISPOSITION_UI,
  LEDGER_STATUS_UI,
  PAYMENT_STATUS_UI,
  PAYOUT_STATUS_UI,
  TICKET_STATUS_UI,
  getStatusUi,
} from "@/lib/insuranceStatus";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Accordion } from "@/components/ui/Accordion";

interface TransactionDetailResponse {
  engagement: Record<string, any>;
  tuition_request: Record<string, any>;
  obligations: Record<string, any>[];
  sessions: Record<string, any>[];
  ledger: Record<string, any>[];
  deposit_refunds: Record<string, any>[];
  payouts: Record<string, any>[];
  payment_exception_dispositions: Record<string, any>[];
  insurance_claim: Record<string, any> | null;
  schedule_report: Record<string, any> | null;
  tickets: Record<string, any>[];
  released_contact: {
    learner_display_name: string;
    learner_contact_phone: string;
    full_address: string;
    contact_released_at: string;
  } | null;
}

export function TransactionDetailView({ engagementId }: { engagementId: string }) {
  const [state, setState] = useState<"loading" | "ready" | "error" | "forbidden">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [data, setData] = useState<TransactionDetailResponse | null>(null);

  const load = useCallback(async () => {
    setState("loading");
    try {
      const res = await apiFetch<TransactionDetailResponse>(`/api/transactions/${engagementId}`);
      setData(res);
      setState("ready");
    } catch (err) {
      if (err instanceof ApiClientError && err.kind === "forbidden") {
        setState("forbidden");
        setErrorMessage(err.message);
      } else {
        setState("error");
        setErrorMessage(err instanceof Error ? err.message : "Không thể tải chi tiết giao dịch.");
      }
    }
  }, [engagementId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (state === "forbidden") {
    return (
      <div className="py-10 form-shell">
        <Card className="space-y-3">
          <h1 className="text-xl font-bold">Bạn không có quyền truy cập giao dịch này</h1>
          <p className="text-[15px] text-[var(--muted)]">{errorMessage}</p>
          <Link className="shared-button secondary" href="/transactions">
            Quay lại Giao dịch
          </Link>
        </Card>
      </div>
    );
  }

  if (state === "loading") {
    return (
      <div className="py-8 space-y-4">
        <div className="h-10 w-64 rounded-[var(--radius-control)] tb-skeleton" />
        <div className="h-44 rounded-[var(--radius-card)] border border-[var(--line)] tb-skeleton" />
        <div className="h-44 rounded-[var(--radius-card)] border border-[var(--line)] tb-skeleton" />
      </div>
    );
  }

  if (state === "error" || !data) {
    return (
      <div className="py-10 form-shell">
        <Card className="border-[var(--error-line)] bg-[var(--error-bg)] space-y-3">
          <p className="text-[15px] font-bold text-[var(--error)]">{errorMessage || "Không tìm thấy giao dịch."}</p>
          <div className="flex gap-3">
            <Button onClick={() => void load()}>Thử lại</Button>
            <Link className="shared-button secondary" href="/transactions">
              Về danh sách
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const { engagement: ce, tuition_request: tr, obligations, ledger, deposit_refunds, payouts, payment_exception_dispositions, insurance_claim, tickets, released_contact } = data;
  const engStatus = getStatusUi(ENGAGEMENT_STATUS_UI, ce.status);
  const feePaid = ledger.some((l) => l.status === "matched" && obligations.some((o) => o.id === l.obligation_id && o.kind !== "postpaid_deposit"));

  return (
    <div className="py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link href="/transactions" className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-[var(--accent)]">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Quay lại danh sách giao dịch
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-[var(--ink)]">{tr.title}</h1>
            <Badge variant={engStatus.variant}>{engStatus.label}</Badge>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {ce.status === "selected" ? (
            <Link className="shared-button" href={`/transactions/${engagementId}/plans`}>
              Chọn phương án phí
            </Link>
          ) : null}
          {ce.status === "awaiting_payment" || ce.status === "awaiting_postpaid_fee" ? (
            <Link className="shared-button" href={`/transactions/${engagementId}/pay`}>
              Thanh toán VietQR
            </Link>
          ) : null}
          {ce.status === "trial_pending" ? (
            <Link className="shared-button" href={`/transactions/${engagementId}/continue`}>
              Xác nhận sau buổi đầu
            </Link>
          ) : null}
          {released_contact && ce.status !== "cancelled" ? (
            <Link className="shared-button secondary" href={`/bookings/${engagementId}/schedule-report`}>
              Thông báo lịch học
            </Link>
          ) : null}
          {feePaid ? (
            <Link className="shared-button secondary" href={`/transactions/${engagementId}/insurance`}>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {insurance_claim ? "Xem yêu cầu bảo hiểm" : "Bảo hiểm lớp học"}
            </Link>
          ) : null}
          <Link className="shared-button secondary" href={`/support/new?engagementId=${engagementId}`}>
            Gửi yêu cầu hỗ trợ
          </Link>
        </div>
      </div>

      {/* Learner PII Lock / Release Gate */}
      <Card>
        <h2 className="text-lg font-bold text-[var(--ink)] mb-3">Thông tin liên hệ người học</h2>
        {released_contact && ce.status !== "cancelled" ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-[var(--radius-control)] border border-[var(--success-line)] bg-[var(--success-bg)] p-4">
            <div>
              <p className="text-[14px] text-[var(--muted)]">Người học / Phụ huynh</p>
              <p className="text-[15px] font-bold text-[var(--ink)]">{released_contact.learner_display_name}</p>
            </div>
            <div className="flex items-start gap-2">
              <Phone className="h-4 w-4 text-[var(--success)] mt-1 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-[14px] text-[var(--muted)]">Số điện thoại</p>
                <p className="text-[15px] font-bold text-[var(--ink)]">{released_contact.learner_contact_phone || "—"}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-[var(--success)] mt-1 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-[14px] text-[var(--muted)]">Địa chỉ chi tiết</p>
                <p className="text-[15px] font-bold text-[var(--ink)]">{released_contact.full_address || "Học trực tuyến"}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--soft)] p-4">
            <Lock className="h-5 w-5 text-[var(--muted)] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-[14px] text-[var(--muted)]">
              {ce.status === "cancelled"
                ? "Lượt nhận lớp đã hủy; quyền xem số điện thoại và địa chỉ chi tiết đã bị thu hồi."
                : "Số điện thoại và địa chỉ chi tiết chỉ mở khóa sau khi hệ thống đối soát thành công phí môi giới hoặc tiền cọc 100.000 ₫."}
            </p>
          </div>
        )}
      </Card>

      {/* Separate Fee & Deposit Obligation Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="space-y-3">
          <h2 className="text-lg font-bold text-[var(--ink)]">Phí môi giới nhận lớp</h2>
          <p className="text-[14px] text-[var(--muted)]">
            Học phí 4 tuần: <strong>{formatVnd(ce.monthly_tuition_vnd)}</strong> · Mức phí ({Math.round(Number(ce.commission_rate) * 100)}%):{" "}
            <strong>{formatVnd(ce.fee_due_vnd)}</strong>
          </p>
          {obligations.filter((o) => o.kind !== "postpaid_deposit").length === 0 ? (
            <p className="text-[14px] text-[var(--muted)]">Chưa tạo nghĩa vụ phí. Hãy chọn phương án phí nhận lớp.</p>
          ) : (
            obligations
              .filter((o) => o.kind !== "postpaid_deposit")
              .map((ob) => {
                const badge = getStatusUi(PAYMENT_STATUS_UI, ob.status);
                return (
                  <div key={ob.id} className="rounded-[var(--radius-control)] border border-[var(--line)] p-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[14px] font-bold">{ob.kind === "prepaid_fee" ? "Phí trả trước" : "Phí trả sau 35% (không trừ cọc)"}</p>
                      <p className="text-[14px] text-[var(--muted)]">
                        {formatVnd(ob.amount_due_vnd)} · Hạn mở QR: {formatVnDateTimeIct(ob.open_due_at)}
                      </p>
                    </div>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </div>
                );
              })
          )}
        </Card>

        <Card className="space-y-3">
          <h2 className="text-lg font-bold text-[var(--ink)]">Khoản cọc tách biệt & Hoàn tiền</h2>
          {ce.payment_plan === "prepaid" ? (
            <p className="text-[14px] text-[var(--muted)]">Phương án Trả trước không áp dụng khoản cọc 100.000 ₫.</p>
          ) : (
            obligations
              .filter((o) => o.kind === "postpaid_deposit")
              .map((ob) => {
                const badge = getStatusUi(PAYMENT_STATUS_UI, ob.status);
                return (
                  <div key={ob.id} className="rounded-[var(--radius-control)] border border-[var(--line)] p-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[14px] font-bold">Tiền cọc giữ chỗ 100.000 ₫ (tách biệt với phí 35%)</p>
                      <p className="text-[14px] text-[var(--muted)]">Hạn mở QR: {formatVnDateTimeIct(ob.open_due_at)}</p>
                    </div>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </div>
                );
              })
          )}

          {deposit_refunds.map((dr) => {
            const st = getStatusUi(DEPOSIT_STATUS_UI, dr.status);
            return (
              <div key={dr.id} className="rounded-[var(--radius-control)] border border-[var(--line)] p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-bold">Hoàn cọc: {formatVnd(dr.approved_amount_vnd)}</span>
                  <Badge variant={st.variant}>{st.label}</Badge>
                </div>
                <p className="text-[14px] text-[var(--muted)]">
                  Tài khoản nhận: {dr.payout_destination_ref} {dr.return_due_at ? `· Hạn trả: ${formatVnDateTimeIct(dr.return_due_at)}` : ""}
                </p>
                {dr.transfer_reference ? (
                  <p className="text-[14px] text-[var(--ink)]">Mã giao dịch chuyển hoàn: <strong>{dr.transfer_reference}</strong></p>
                ) : null}
                {dr.proof_signed_url ? (
                  <a href={dr.proof_signed_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[14px] font-bold text-[var(--accent)] underline">
                    Xem chứng từ chuyển khoản <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            );
          })}

          {payouts.map((pay) => {
            const st = getStatusUi(PAYOUT_STATUS_UI, pay.status);
            return (
              <div key={pay.id} className="rounded-[var(--radius-control)] border border-[var(--line)] p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-bold">Chi hoàn thẩm định: {formatVnd(pay.amount_vnd)}</span>
                  <Badge variant={st.variant}>{st.label}</Badge>
                </div>
                {pay.transfer_reference ? <p className="text-[14px]">Mã giao dịch: <strong>{pay.transfer_reference}</strong></p> : null}
                {pay.proof_signed_url ? (
                  <a href={pay.proof_signed_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[14px] font-bold text-[var(--accent)] underline">
                    Xem chứng từ hoàn tiền <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            );
          })}

          {payment_exception_dispositions.map((ed) => {
            const st = getStatusUi(EXCEPTION_DISPOSITION_UI, ed.disposition);
            return (
              <div key={ed.id} className="rounded-[var(--radius-control)] border border-[var(--line)] p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-bold">Xử lý ngoại lệ thanh toán</span>
                  <Badge variant={st.variant}>{st.label}</Badge>
                </div>
                <p className="text-[14px] text-[var(--muted)]">{ed.participant_reason}</p>
                {ed.proof_signed_url ? (
                  <a href={ed.proof_signed_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[14px] font-bold text-[var(--accent)] underline">
                    Xem chứng từ hoàn khoản chuyển <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            );
          })}
        </Card>
      </div>

      {/* Ledger & Tickets Accordion */}
      <Accordion title="Lịch sử đối soát ngân hàng" subtitle={`${ledger.length} bút toán`}>
        {ledger.length === 0 ? (
          <p className="text-[14px] text-[var(--muted)]">Chưa có giao dịch chuyển khoản nào được ghi nhận.</p>
        ) : (
          <div className="space-y-3">
            {ledger.map((row) => {
              const badge = getStatusUi(LEDGER_STATUS_UI, row.exception_reason === "late" ? "late" : row.status);
              return (
                <div key={row.id} className="rounded-[var(--radius-control)] border border-[var(--line)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-1">
                    <p className="text-[14px] font-bold">
                      Số tiền nhận: {formatVnd(row.amount_received_vnd)} · Mã tham chiếu ngân hàng: {row.provider_transaction_id}
                    </p>
                    <p className="text-[14px] text-[var(--muted)]">
                      Ngân hàng ghi nhận lúc: <strong>{formatVnDateTimeIct(row.bank_completed_at)}</strong> · Hệ thống đối soát lúc:{" "}
                      <strong>{formatVnDateTimeIct(row.reconciled_at)}</strong>
                    </p>
                  </div>
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                </div>
              );
            })}
          </div>
        )}
      </Accordion>

      {tickets.length > 0 ? (
        <Card className="space-y-3">
          <h2 className="text-lg font-bold text-[var(--ink)]">Yêu cầu hỗ trợ & Bảo hiểm đã gửi</h2>
          <div className="space-y-2">
            {tickets.map((t) => {
              const st = getStatusUi(TICKET_STATUS_UI, t.status);
              return (
                <div key={t.id} className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--line)] p-3">
                  <div>
                    <p className="text-[14px] font-bold">{t.description}</p>
                    <p className="text-[14px] text-[var(--muted)]">Gửi lúc {formatVnDateTimeIct(t.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <Badge variant={st.variant}>{st.label}</Badge>
                    <Link className="shared-button secondary" href={`/support/tickets/${t.id}`}>
                      Mở yêu cầu
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
