"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, RefreshCw, Clock, AlertCircle, CheckCircle2 } from "lucide-react";
import { apiFetch, createOperationId } from "@/lib/apiClient";
import { formatVnd, formatVnDateTimeIct } from "@/lib/formatters";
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
}

export function VietQrPaymentView({ engagementId }: { engagementId: string }) {
  const { pushToast } = useToast();
  const [obligationKind, setObligationKind] = useState<"prepaid_fee" | "postpaid_deposit" | "postpaid_fee">("prepaid_fee");
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [qrData, setQrData] = useState<QrSessionResponse | null>(null);
  const [statusInfo, setStatusInfo] = useState<SessionStatusResponse | null>(null);
  const [checking, setChecking] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [opId] = useState(() => createOperationId());

  const initSession = useCallback(async () => {
    setState("loading");
    setErrorMessage("");
    try {
      const detail = await apiFetch<{ engagement: any; obligations: any[] }>(`/api/transactions/${engagementId}`);
      const activeOb =
        detail.obligations.find((o) => o.status === "open" || o.status === "pending") ??
        detail.obligations[detail.obligations.length - 1];
      const kind = (activeOb?.kind as "prepaid_fee" | "postpaid_deposit" | "postpaid_fee") || "prepaid_fee";
      setObligationKind(kind);

      const sessionRes = await apiFetch<QrSessionResponse>(`/api/payments/${engagementId}/sessions`, {
        method: "POST",
        body: { operation_id: opId, obligation_kind: kind },
      });
      setQrData(sessionRes);
      setState("ready");
    } catch (err) {
      setState("error");
      setErrorMessage(err instanceof Error ? err.message : "Không thể mở phiên thanh toán QR.");
    }
  }, [engagementId, opId]);

  useEffect(() => {
    void initSession();
  }, [initSession]);

  useEffect(() => {
    if (!qrData) return;
    const dueMs = new Date(qrData.session.payment_due_at).getTime();
    const tick = () => {
      setSecondsLeft(Math.max(0, Math.floor((dueMs - Date.now()) / 1000)));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [qrData]);

  const checkStatus = async () => {
    if (!qrData) return;
    setChecking(true);
    try {
      const res = await apiFetch<SessionStatusResponse>(`/api/payments/sessions/${qrData.session.id}/status`);
      setStatusInfo(res);
      if (res.ledger?.status === "matched") {
        pushToast("Hệ thống đã đối soát thành công giao dịch chuyển khoản.", "success");
      }
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Chưa xác định kết quả thanh toán; vui lòng kiểm tra lại sau.",
        "error",
      );
    } finally {
      setChecking(false);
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

  if (state === "loading") {
    return (
      <div className="py-8 form-shell space-y-4">
        <div className="h-8 w-64 rounded-[var(--radius-control)] tb-skeleton" />
        <div className="h-80 rounded-[var(--radius-card)] border border-[var(--line)] tb-skeleton" />
      </div>
    );
  }

  if (state === "error" || !qrData) {
    return (
      <div className="py-8 form-shell">
        <Card className="border-[var(--error-line)] bg-[var(--error-bg)] space-y-3">
          <h1 className="text-xl font-bold text-[var(--error)]">Không thể mở mã thanh toán QR</h1>
          <p className="text-[15px] text-[var(--ink)]">{errorMessage}</p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => void initSession()}>Thử kiểm tra lại</Button>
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
  const isMatched = statusInfo?.ledger?.status === "matched";
  const isException = statusInfo?.ledger?.status === "exception";
  const isExpired = secondsLeft === 0 && !isMatched;

  return (
    <div className="py-8 form-shell space-y-6">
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
        <Card className="border-[var(--success-line)] bg-[var(--success-bg)] space-y-3 tb-alert-reveal">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="h-6 w-6 text-[var(--success)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[var(--success)]">Đã đối soát thanh toán thành công</h2>
              <p className="text-[14px]">
                Ngân hàng hoàn tất lúc {formatVnDateTimeIct(statusInfo?.bank_completed_at)} · Hệ thống đối soát lúc{" "}
                {formatVnDateTimeIct(statusInfo?.payment_reconciled_at)}.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link className="shared-button" href={`/transactions/${engagementId}`}>
              Xem liên hệ người học & chi tiết
            </Link>
            <Link className="shared-button secondary" href={`/bookings/${engagementId}/schedule-report`}>
              Thông báo lịch học
            </Link>
          </div>
        </Card>
      ) : null}

      {isException ? (
        <Card className="border-[var(--error-line)] bg-[var(--error-bg)] space-y-2">
          <p className="text-[15px] font-bold text-[var(--error)]">
            Thanh toán đang chờ quản trị viên đối soát ({statusInfo?.ledger?.exception_reason})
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--soft)] p-4">
          <div className="flex flex-col items-center justify-center rounded-[var(--radius-card)] bg-white p-4 border border-[var(--line)]">
            <div className="text-center space-y-2">
              <p className="text-[14px] font-bold text-[var(--ink)]">Mã chuyển khoản VietQR</p>
              {/* Provider image can be an external VietQR PNG or an inline sandbox SVG. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrData.qr.qr_image_url} alt="Mã chuyển khoản của phiên thanh toán" width={240} height={240} className="mx-auto h-60 w-60 max-w-full object-contain" />
              <p className="text-[13px] text-[var(--muted)]">Chuyển đúng số tiền và nội dung để hệ thống tự đối soát.</p>
            </div>
          </div>

          <div className="space-y-3 text-[14px]">
            <div>
              <p className="text-[var(--muted)]">Ngân hàng thụ hưởng</p>
              <p className="font-bold text-[var(--ink)]">{qrData.qr.bank_name}</p>
            </div>
            <div>
              <p className="text-[var(--muted)]">Số tài khoản · Tên tài khoản</p>
              <p className="font-bold text-[var(--ink)]">
                {qrData.qr.account_no} · {qrData.qr.account_name}
              </p>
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
                  Sao chép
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
          <Button variant="secondary" loading={checking} loadingText="Đang kiểm tra…" onClick={() => void checkStatus()}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Kiểm tra trạng thái thanh toán
          </Button>
        </div>
      </Card>
    </div>
  );
}
