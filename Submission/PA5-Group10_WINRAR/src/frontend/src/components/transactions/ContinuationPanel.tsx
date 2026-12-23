"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import { apiFetch, ApiClientError, createOperationId } from "@/lib/apiClient";
import { formatVnd, formatVnDateTimeIct } from "@/lib/formatters";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useToast } from "@/components/ui/ToastHost";

export function ContinuationPanel({ engagementId }: { engagementId: string }) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [detail, setDetail] = useState<any>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [opId] = useState(() => createOperationId());

  const load = useCallback(async () => {
    setState("loading");
    try {
      const res = await apiFetch<any>(`/api/transactions/${engagementId}`);
      setDetail(res);
      setState("ready");
    } catch (err) {
      setState("error");
      setErrorMessage(err instanceof Error ? err.message : "Không thể tải thông tin xác nhận tiếp tục.");
    }
  }, [engagementId]);

  useEffect(() => {
    void load();
  }, [load]);

  const confirmContinue = async () => {
    setSubmitting(true);
    setErrorMessage("");
    try {
      await apiFetch(`/api/transactions/${engagementId}/continue`, {
        method: "POST",
        body: { operation_id: opId },
      });
      setConfirmOpen(false);
      pushToast("Đã xác nhận tiếp tục nhận lớp. Vui lòng hoàn tất phí 35% trong phiên QR.", "success");
      router.push(`/transactions/${engagementId}/pay`);
    } catch (err) {
      if (err instanceof ApiClientError && err.kind === "outcome_unknown") {
        setErrorMessage("Chưa xác định được kết quả xác nhận. Vui lòng làm mới trạng thái trước khi thử lại.");
      } else {
        setErrorMessage(err instanceof Error ? err.message : "Không thể xác nhận tiếp tục.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (state === "loading") {
    return (
      <div className="py-4 sm:py-5 form-shell space-y-4">
        <div className="h-56 rounded-[var(--radius-card)] border border-[var(--line)] tb-skeleton" />
      </div>
    );
  }

  if (state === "error" || !detail) {
    return (
      <div className="py-4 sm:py-5 form-shell">
        <Card className="border-[var(--error-line)] bg-[var(--error-bg)] space-y-3">
          <p className="text-[15px] font-bold text-[var(--error)]">{errorMessage}</p>
          <Button onClick={() => void load()}>Thử lại</Button>
        </Card>
      </div>
    );
  }

  const ce = detail.engagement;
  const trialEnd = detail.schedule_report?.first_trial_end_at;

  return (
    <div className="py-4 sm:py-5 form-shell space-y-4">
      <div className="space-y-1">
        <Link href={`/transactions/${engagementId}`} className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-[var(--accent)]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại chi tiết giao dịch
        </Link>
        <h1 className="text-2xl font-bold text-[var(--ink)]">Xác nhận tiếp tục nhận lớp sau buổi học đầu tiên</h1>
      </div>

      <Card className="space-y-4">
        <p className="text-[15px] text-[var(--ink)]">
          Lớp: <strong>{detail.tuition_request.title}</strong>
        </p>
        <p className="text-[14px] text-[var(--muted)]">
          {trialEnd
            ? `Buổi đầu tiên đã kết thúc lúc ${formatVnDateTimeIct(trialEnd)}. Bạn có 24 giờ kể từ thời điểm kết thúc để xác nhận tiếp tục hoặc gửi lý do hủy.`
            : "Vui lòng hoàn tất báo lịch buổi đầu tiên trước khi xác nhận tiếp tục nhận lớp."}
        </p>

        <div className="rounded-[var(--radius-control)] border border-[var(--warning-line)] bg-[var(--warning-bg)] p-4 flex items-start gap-2.5">
          <AlertTriangle className="h-5 w-5 text-[var(--warning)] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 text-[14px]">
            <p className="font-bold text-[var(--ink)]">Khoản cọc 100.000 ₫ KHÔNG trừ vào phí môi giới 35%</p>
            <p>
              Khi chọn tiếp tục, bạn cần thanh toán đủ phí môi giới 35% là <strong>{formatVnd(ce.fee_due_vnd)}</strong>. Khoản cọc 100.000 ₫ sẽ được lên lịch hoàn trả riêng về tài khoản đã xác minh của bạn sau khi phí 35% đối soát thành công.
            </p>
          </div>
        </div>

        {errorMessage ? (
          <p role="alert" className="text-[14px] font-bold text-[var(--error)]">
            {errorMessage}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-between gap-3 pt-2">
          <Link
            className="shared-button secondary"
            href={`/support/new?engagementId=${engagementId}&type=trial_dispute`}
          >
            Không tiếp tục · Ghi nhận lý do
          </Link>
          <Button onClick={() => setConfirmOpen(true)} disabled={!trialEnd}>
            Tiếp tục nhận lớp & Mở QR 35%
          </Button>
        </div>
      </Card>

      {confirmOpen ? (
        <Dialog title="Xác nhận tiếp tục và mở thanh toán phí 35%" onClose={() => setConfirmOpen(false)}>
          <div className="space-y-4">
            <p className="text-[15px] text-[var(--ink)]">
              Số tiền phí môi giới cần chuyển là <strong>{formatVnd(ce.fee_due_vnd)}</strong> (chưa bao gồm cọc 100.000 ₫ sẽ hoàn riêng).
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={submitting}>
                Xem lại
              </Button>
              <Button loading={submitting} loadingText="Đang tạo nghĩa vụ…" onClick={() => void confirmContinue()}>
                Xác nhận tiếp tục
              </Button>
            </div>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
