"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, RefreshCw, Clock, AlertCircle, CheckCircle2, FlaskConical } from "lucide-react";
import { apiFetch, createOperationId } from "@/lib/apiClient";
import { formatVnd, formatVnDateTimeIct } from "@/lib/formatters";
import { formatPaymentExceptionReason } from "@/lib/insuranceStatus";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastHost";

interface QrSessionResponse {
  session: {
    id: string;
    reference: string;
    amount_vnd: number;
    qr_created_at: string;
    payment_due_at: string;
    status: string;
  };
  qr: {
    reference: string;
    qr_image_url: string;
    qr_payload: string;
    bank_name: string;
    bank_bin: string;
    account_no: string;
    account_name: string;
    amount_vnd: number;
  };
  sandbox_enabled?: boolean;
}

interface SessionStatusResponse {
  session: {
    id: string;
    status: string;
    payment_due_at: string;
  };
  ledger: {
    status: string;
    exception_reason: string | null;
    amount_received_vnd: number;
  } | null;
  bank_completed_at: string | null;
  payment_reconciled_at: string | null;
  sandbox_enabled?: boolean;
}

type SandboxScenario = "timely" | "late" | "underpaid" | "duplicate";

function computeRemainingSeconds(dueIso: string): number {
  const dueMs = new Date(dueIso).getTime();
  if (Number.isNaN(dueMs)) return 0;
  return Math.max(0, Math.floor((dueMs - Date.now()) / 1000));
}

function formatAccountNoChunks(accountNo: string): string {
  const compact = accountNo.replace(/\s+/g, "");
  return compact.replace(/(.{4})(?=.)/g, "$1 ").trim();
}

export function VietQrPaymentView({ engagementId }: { engagementId: string }) {
  const { pushToast } = useToast();
  const [obligationKind, setObligationKind] = useState<"prepaid_fee" | "postpaid_deposit" | "postpaid_fee">("prepaid_fee");
  const [state, setState] = useState<"loading" | "ready" | "paid_receipt" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [qrData, setQrData] = useState<QrSessionResponse | null>(null);
  const [statusInfo, setStatusInfo] = useState<SessionStatusResponse | null>(null);
  const [paidReceiptMeta, setPaidReceiptMeta] = useState<{ amount_vnd: number; reconciled_at?: string | null } | null>(null);
  const [checking, setChecking] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [sandboxScenario, setSandboxScenario] = useState<SandboxScenario>("timely");
  const [secondsLeft, setSecondsLeft] = useState<number>(900);
  const opIdRef = useRef<string>(createOperationId());

  const initSession = useCallback(
    async (overrideOpId?: string) => {
      if (overrideOpId) {
        opIdRef.current = overrideOpId;
      }
      const effectiveOpId = opIdRef.current;
      setState("loading");
      setErrorMessage("");
      try {
        const detail = await apiFetch<{ engagement: any; obligations: any[]; ledger?: any[] }>(
          `/api/transactions/${engagementId}`,
        );
        const openOrPendingOb = detail.obligations.find((o) => o.status === "open" || o.status === "pending");
        const paidOb = [...detail.obligations].reverse().find((o) => o.status === "paid");

        if (!openOrPendingOb && paidOb) {
          const matchedLed = (detail.ledger || []).find(
            (l) => l.obligation_id === paidOb.id && l.status === "matched",
          );
          setObligationKind((paidOb.kind as "prepaid_fee" | "postpaid_deposit" | "postpaid_fee") || "prepaid_fee");
          setPaidReceiptMeta({
            amount_vnd: Number(paidOb.amount_due_vnd || 0),
            reconciled_at: matchedLed?.reconciled_at || detail.engagement?.contact_released_at || null,
          });
          setState("paid_receipt");
          return;
        }

        const activeOb = openOrPendingOb ?? detail.obligations[detail.obligations.length - 1];
        const kind = (activeOb?.kind as "prepaid_fee" | "postpaid_deposit" | "postpaid_fee") || "prepaid_fee";
        setObligationKind(kind);

        const sessionRes = await apiFetch<QrSessionResponse>(`/api/payments/${engagementId}/sessions`, {
          method: "POST",
          body: { operation_id: effectiveOpId, obligation_kind: kind },
        });
        setSecondsLeft(computeRemainingSeconds(sessionRes.session.payment_due_at));
        setQrData(sessionRes);
        setStatusInfo(null);
        setState("ready");
      } catch (err) {
        setState("error");
        setErrorMessage(err instanceof Error ? err.message : "Không thể mở phiên thanh toán QR.");
      }
    },
    [engagementId],
  );

  useEffect(() => {
    void initSession();
  }, [initSession]);

  useEffect(() => {
    if (!qrData || state !== "ready") return;
    const tick = () => {
      setSecondsLeft(computeRemainingSeconds(qrData.session.payment_due_at));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [qrData, state]);

  const checkStatus = useCallback(
    async (silent = false) => {
      if (!qrData) return;
      if (!silent) setChecking(true);
      try {
        const res = await apiFetch<SessionStatusResponse>(`/api/payments/sessions/${qrData.session.id}/status`);
        setStatusInfo(res);
        if (res.ledger?.status === "matched" && !silent) {
          pushToast("Hệ thống đã đối soát thành công giao dịch chuyển khoản.", "success");
        }
      } catch (err) {
        if (!silent) {
          pushToast(
            err instanceof Error ? err.message : "Chưa xác định kết quả thanh toán; vui lòng kiểm tra lại sau.",
            "error",
          );
        }
      } finally {
        if (!silent) setChecking(false);
      }
    },
    [pushToast, qrData],
  );

  const isQrExpired = secondsLeft <= 0;

  // Auto-poll every 5 seconds while QR is active and unsettled
  useEffect(() => {
    if (
      state !== "ready" ||
      !qrData ||
      isQrExpired ||
      statusInfo?.ledger?.status === "matched" ||
      statusInfo?.ledger?.status === "exception"
    ) {
      return;
    }
    const pollId = setInterval(() => {
      void checkStatus(true);
    }, 5000);
    return () => clearInterval(pollId);
  }, [checkStatus, isQrExpired, qrData, state, statusInfo?.ledger?.status]);

  const handleRegenerateQr = () => {
    const freshOpId = createOperationId();
    void initSession(freshOpId);
  };

  const handleSimulateSandbox = async (scenario: SandboxScenario) => {
    if (!qrData || simulating) return;
    setSimulating(true);
    try {
      await apiFetch(`/api/payments/sessions/${qrData.session.id}/sandbox-simulate`, {
        method: "POST",
        body: {
          operation_id: createOperationId(),
          scenario,
        },
      });
      await checkStatus(false);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Không thể mô phỏng giao dịch thử nghiệm.", "error");
    } finally {
      setSimulating(false);
    }
  };

  const copyReference = async () => {
    if (!qrData) return;
    try {
      await navigator.clipboard.writeText(qrData.qr.reference);
      pushToast("Đã sao chép nội dung chuyển khoản; chưa xác nhận thanh toán.", "info");
    } catch {
      pushToast("Vui lòng chọn và sao chép thủ công mã tham chiếu.", "error");
    }
  };

  const copyAccountNo = async () => {
    if (!qrData) return;
    try {
      await navigator.clipboard.writeText(qrData.qr.account_no);
      pushToast("Đã sao chép số tài khoản thụ hưởng.", "info");
    } catch {
      pushToast("Vui lòng chọn và sao chép thủ công số tài khoản.", "error");
    }
  };

  if (state === "loading") {
    return (
      <div className="py-4 sm:py-5 form-shell space-y-4">
        <div className="h-8 w-64 rounded-[var(--radius-control)] tb-skeleton" />
        <div className="h-80 rounded-[var(--radius-card)] border border-[var(--line)] tb-skeleton" />
      </div>
    );
  }

  const renderPaidConfirmationCard = ({
    amountVnd,
    bankCompletedAt,
    reconciledAt,
    headingTag = "h2",
  }: {
    amountVnd: number;
    bankCompletedAt?: string | null;
    reconciledAt?: string | null;
    headingTag?: "h1" | "h2";
  }) => {
    const isDeposit = obligationKind === "postpaid_deposit";
    const isPostpaidFee = obligationKind === "postpaid_fee";
    const title = isDeposit ? "Thanh toán tiền cọc thành công" : "Đóng phí nhận lớp thành công";
    const primaryLabel = isPostpaidFee ? "Về chi tiết giao dịch" : "Xem thông tin người học";
    const Heading = headingTag;

    return (
      <Card className="border-[var(--success-line)] bg-[var(--success-bg)] p-5 sm:p-6 text-center space-y-4 tb-alert-reveal">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface)] border border-[var(--success-line)]">
          <CheckCircle2 className="h-7 w-7 text-[var(--success)]" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <div className="flex justify-center">
            <Badge variant="success">Đã đối soát thanh toán thành công</Badge>
          </div>
          <Heading className="text-xl font-bold text-[var(--success)]">{title}</Heading>
          <p className="text-[15px] font-bold text-[var(--ink)]">
            Số tiền đã thanh toán: {formatVnd(amountVnd)}
          </p>
          {bankCompletedAt || reconciledAt ? (
            <p className="text-[14px] text-[var(--muted)]">
              {bankCompletedAt ? `Ngân hàng hoàn tất lúc ${formatVnDateTimeIct(bankCompletedAt)}` : "Hệ thống đã ghi nhận hoàn tất"}
              {reconciledAt ? ` · Hệ thống đối soát lúc ${formatVnDateTimeIct(reconciledAt)}` : ""}.
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link className="shared-button" href={`/transactions/${engagementId}`}>
            {primaryLabel}
          </Link>
          {!isPostpaidFee ? (
            <Link className="shared-button secondary" href={`/bookings/${engagementId}/schedule-report`}>
              Thông báo lịch học
            </Link>
          ) : null}
        </div>
      </Card>
    );
  };

  if (state === "paid_receipt") {
    return (
      <div className="py-4 sm:py-5 form-shell space-y-4">
        <Link href={`/transactions/${engagementId}`} className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-[var(--accent)]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại chi tiết giao dịch
        </Link>
        {renderPaidConfirmationCard({
          amountVnd: paidReceiptMeta?.amount_vnd ?? 0,
          reconciledAt: paidReceiptMeta?.reconciled_at,
          headingTag: "h1",
        })}
      </div>
    );
  }

  if (state === "error" || !qrData) {
    return (
      <div className="py-4 sm:py-5 form-shell">
        <Card className="border-[var(--error-line)] bg-[var(--error-bg)] space-y-3">
          <h1 className="text-xl font-bold text-[var(--error)]">Không thể mở mã thanh toán QR</h1>
          <p className="text-[15px] text-[var(--ink)]">{errorMessage}</p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={handleRegenerateQr}>Thử kiểm tra lại</Button>
            <Link className="shared-button secondary" href={`/transactions/${engagementId}`}>
              Về chi tiết giao dịch
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const isMatched = statusInfo?.ledger?.status === "matched" || qrData.session.status === "paid";
  const isException = statusInfo?.ledger?.status === "exception";
  const isExpired = secondsLeft === 0 && !isMatched && !isException;

  return (
    <div className="py-4 sm:py-5 form-shell space-y-4">
      <div className="space-y-1">
        <Link href={`/transactions/${engagementId}`} className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-[var(--accent)]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại chi tiết giao dịch
        </Link>
        <h1 className="text-2xl font-bold text-[var(--ink)]">
          {obligationKind === "postpaid_deposit" ? "Thanh toán tiền cọc giữ chỗ 100.000 ₫" : "Thanh toán phí nhận lớp"}
        </h1>
      </div>

      {isMatched ? (
        renderPaidConfirmationCard({
          amountVnd: statusInfo?.ledger?.amount_received_vnd ?? qrData.qr.amount_vnd,
          bankCompletedAt: statusInfo?.bank_completed_at,
          reconciledAt: statusInfo?.payment_reconciled_at,
          headingTag: "h2",
        })
      ) : (
        <>

          {isException ? (
            <Card className="border-[var(--error-line)] bg-[var(--error-bg)] space-y-2">
              <p className="text-[15px] font-bold text-[var(--error)]">
                Thanh toán đang chờ quản trị viên đối soát ({formatPaymentExceptionReason(statusInfo?.ledger?.exception_reason)})
              </p>
              <p className="text-[14px] text-[var(--ink)]">
                Số tiền nhận: {formatVnd(statusInfo?.ledger?.amount_received_vnd)}. Vui lòng không chuyển lặp; bạn có thể gửi yêu cầu hỗ trợ để đối soát.
              </p>
              <Link className="shared-button secondary" href={`/support/new?engagementId=${engagementId}&type=payment`}>
                Mở yêu cầu hỗ trợ giao dịch
              </Link>
            </Card>
          ) : null}

          <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <span className="text-[15px] font-bold">
              Thời gian còn lại của phiên QR (15 phút): <span className="text-[var(--accent)]">{mm}:{ss}</span>
            </span>
          </div>
          <Badge variant={isMatched ? "success" : isExpired ? "error" : "warning"}>
            {isMatched ? "Đã đối soát" : isExpired ? "Phiên QR đã hết hạn" : "Chờ xác nhận thanh toán"}
          </Badge>
        </div>

        <p className="text-[14px] text-[var(--muted)]">
          Hạn phiên QR: <strong>{formatVnDateTimeIct(qrData.session.payment_due_at)}</strong>. Mở lại màn hình này không kéo dài hay đặt lại đồng hồ 15 phút.
        </p>

        {isExpired ? (
          <div className="rounded-[var(--radius-control)] border border-[var(--warning-line)] bg-[var(--warning-bg)] p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] font-bold text-[var(--ink)]">
              Phiên mã QR 15 phút này đã hết hạn. Nếu vẫn còn trong hạn 24 giờ kể từ lúc được chọn, bạn có thể tạo mã QR mới.
            </p>
            <Button type="button" onClick={handleRegenerateQr}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Tạo mã QR mới
            </Button>
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--soft)] p-4">
          <div className="flex flex-col items-center justify-center rounded-[var(--radius-card)] bg-white p-4 border border-[var(--line)]">
            <div className="text-center space-y-2">
              <p className="text-[14px] font-bold text-[var(--ink)]">Mã chuyển khoản VietQR</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrData.qr.qr_image_url} alt="Mã chuyển khoản của phiên thanh toán" width={240} height={240} className="mx-auto h-60 w-60 max-w-full object-contain" />
              <p className="text-sm text-[var(--muted)]">Chuyển đúng số tiền và nội dung để hệ thống tự đối soát.</p>
            </div>
          </div>

          <div className="space-y-3 text-[14px]">
            <div>
              <p className="text-[var(--muted)]">Ngân hàng thụ hưởng</p>
              <p className="font-bold text-[var(--ink)]">{qrData.qr.bank_name}</p>
            </div>
            <div>
              <p className="text-[var(--muted)]">Số tài khoản · Tên tài khoản</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <p className="font-bold text-[var(--ink)]">
                  <span className="font-mono">{formatAccountNoChunks(qrData.qr.account_no)}</span> · {qrData.qr.account_name}
                </p>
                <Button variant="secondary" onClick={() => void copyAccountNo()}>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Sao chép số TK
                </Button>
              </div>
            </div>
            <div>
              <p className="text-[var(--muted)]">Số tiền cần chuyển</p>
              <p className="text-xl font-bold text-[var(--accent)]">{formatVnd(qrData.qr.amount_vnd)}</p>
            </div>
            <div>
              <p className="text-[var(--muted)]">Nội dung chuyển khoản bắt buộc</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <code className="rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-3 py-2 font-bold text-[var(--ink)]">
                  {qrData.qr.reference}
                </code>
                <Button variant="secondary" onClick={() => void copyReference()}>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Sao chép nội dung CK
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <p className="text-[14px] text-[var(--muted)] inline-flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Chỉ hiển thị trạng thái đã thanh toán sau khi ngân hàng hoàn tất và hệ thống đối soát.
          </p>
          <Button variant="secondary" loading={checking} loadingText="Đang kiểm tra…" onClick={() => void checkStatus(false)}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Kiểm tra trạng thái thanh toán
          </Button>
        </div>
      </Card>

      {qrData.sandbox_enabled ? (
        <Card className="border-dashed border-[var(--accent)] bg-[var(--sage)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[14px] font-bold text-[var(--accent)]">
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
              Chế độ thử nghiệm (Sandbox) — Không phát sinh giao dịch ngân hàng thật
            </span>
            <Badge variant="accent">Sandbox</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              loading={simulating}
              loadingText="Đang mô phỏng…"
              onClick={() => void handleSimulateSandbox("timely")}
            >
              Mô phỏng thanh toán đúng hạn (Sandbox)
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="sandbox-scenario-select" className="sr-only">
                Chọn kịch bản mô phỏng Sandbox
              </label>
              <select
                id="sandbox-scenario-select"
                value={sandboxScenario}
                onChange={(e) => setSandboxScenario(e.target.value as SandboxScenario)}
                className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] font-bold text-[var(--ink)]"
              >
                <option value="timely">Đúng hạn &amp; đủ tiền</option>
                <option value="late">Chuyển trễ hạn</option>
                <option value="underpaid">Chuyển thiếu tiền</option>
                <option value="duplicate">Chuyển trùng lần 2</option>
              </select>
              <Button
                type="button"
                variant="secondary"
                disabled={simulating}
                onClick={() => void handleSimulateSandbox(sandboxScenario)}
              >
                Chạy kịch bản
              </Button>
            </div>
          </div>
        </Card>
      ) : null}
        </>
      )}
    </div>
  );
}
