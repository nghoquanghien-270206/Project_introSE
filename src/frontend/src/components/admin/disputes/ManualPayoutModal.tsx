"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { apiFetch, ApiClientError, createOperationId } from "@/lib/apiClient";
import { formatVnd } from "@/lib/formatters";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { FormField } from "@/components/ui/FormField";
import { useToast } from "@/components/ui/ToastHost";
import { PrivateEvidenceUploader, UploadedEvidenceFile } from "@/components/support/PrivateEvidenceUploader";

export interface AdminPayoutAccountSummary {
  bank_code?: string | null;
  bank_name?: string | null;
  account_number_ref?: string | null;
  account_number_last4?: string | null;
  account_holder_name?: string | null;
  verification_status?: string | null;
}

export function ManualPayoutModal({
  payoutKind,
  payoutId,
  amountVnd,
  destinationLabel,
  destinationAccount,
  onClose,
  onCompleted,
}: {
  payoutKind: "payout" | "deposit_refund" | "payment_exception";
  payoutId: string;
  amountVnd: number;
  destinationLabel?: string;
  destinationAccount?: AdminPayoutAccountSummary | null;
  onClose: () => void;
  onCompleted: () => void;
}) {
  const { pushToast } = useToast();
  const [operationId, setOperationId] = useState<string>(() => createOperationId());
  const [transferReference, setTransferReference] = useState("");
  const [proofFiles, setProofFiles] = useState<UploadedEvidenceFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedAccount, setCopiedAccount] = useState(false);

  const handleCopyAccount = async (accNumber: string) => {
    try {
      await navigator.clipboard?.writeText(accNumber);
    } catch {
      // Fallback: copy prompt still stays non-blocking even if clipboard permission denied
    } finally {
      setCopiedAccount(true);
      window.setTimeout(() => setCopiedAccount(false), 2000);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg("");

    const cleanRef = transferReference.trim();
    if (cleanRef.length < 3) {
      setErrorMsg("Vui lòng nhập mã giao dịch chuyển khoản ngân hàng (tối thiểu 3 ký tự).");
      return;
    }
    if (proofFiles.length === 0) {
      setErrorMsg("Vui lòng tải lên ít nhất 1 ảnh chụp biên lai hoặc chứng từ chuyển tiền.");
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch(`/api/admin/payouts/${payoutKind}/${payoutId}/complete`, {
        method: "POST",
        body: {
          operation_id: operationId,
          transfer_reference: cleanRef,
          proof_storage_path: proofFiles[0].storagePath,
        },
      });
      pushToast("Đã xác nhận chuyển hoàn thủ công và đính kèm chứng từ.", "success");
      onCompleted();
    } catch (err) {
      if (err instanceof ApiClientError && err.kind === "outcome_unknown") {
        setErrorMsg("Kết quả lưu chứng từ chưa rõ do kết nối gián đoạn. Bấm lại để đối chiếu an toàn mà không ghi trùng.");
      } else {
        setOperationId(createOperationId());
        setErrorMsg(err instanceof ApiClientError ? err.message : "Không thể hoàn tất xác nhận chi hoàn.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog title="Xác nhận chuyển khoản chi hoàn thủ công" onClose={onClose} wide>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-[14px] space-y-1">
          <p className="text-[var(--ink)]">
            Số tiền chuyển hoàn đã duyệt: <strong className="text-[var(--accent)]">{formatVnd(amountVnd)}</strong>
          </p>
          {destinationAccount?.account_number_ref ? (
            <div className="space-y-0.5 text-[var(--ink)]">
              <p>
                Ngân hàng thụ hưởng:{" "}
                <strong>
                  {destinationAccount.bank_name}
                  {destinationAccount.bank_code ? ` (${destinationAccount.bank_code})` : ""}
                </strong>
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  Số tài khoản:{" "}
                  <strong className="font-mono select-all text-[var(--ink)]">{destinationAccount.account_number_ref}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyAccount(destinationAccount.account_number_ref || "")}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-sm font-bold text-[var(--accent)] hover:bg-[var(--soft)]"
                >
                  {copiedAccount ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  {copiedAccount ? "Đã sao chép" : "Sao chép số TK"}
                </button>
              </div>
              {destinationAccount.account_holder_name ? (
                <p>
                  Chủ tài khoản: <strong>{destinationAccount.account_holder_name}</strong>
                </p>
              ) : null}
            </div>
          ) : destinationLabel ? (
            <p className="text-[var(--muted)]">Tài khoản thụ hưởng: {destinationLabel}</p>
          ) : null}
        </div>

        {errorMsg ? <Alert type="error">{errorMsg}</Alert> : null}

        <FormField
          id="manual-payout-ref"
          label="Mã giao dịch chuyển khoản ngân hàng"
          required
          hint="Nhập chính xác mã bút toán / mã tham chiếu trên sao kê ngân hàng."
        >
          <input
            id="manual-payout-ref"
            type="text"
            value={transferReference}
            onChange={(e) => setTransferReference(e.target.value)}
            placeholder="Ví dụ: FT2633489120"
            className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-base sm:text-sm text-[var(--ink)]"
          />
        </FormField>

        <PrivateEvidenceUploader
          files={proofFiles}
          onChange={setProofFiles}
          label="Chứng từ / biên lai chuyển khoản (bắt buộc)"
          maxFiles={2}
        />

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Đóng
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? "Đang xác nhận..." : "Xác nhận đã chuyển hoàn"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
