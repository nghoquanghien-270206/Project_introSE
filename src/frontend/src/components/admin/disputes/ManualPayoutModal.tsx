"use client";

import React, { useState } from "react";
import { apiFetch, ApiClientError, createOperationId } from "@/lib/apiClient";
import { formatVnd } from "@/lib/formatters";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { FormField } from "@/components/ui/FormField";
import { useToast } from "@/components/ui/ToastHost";
import { PrivateEvidenceUploader, UploadedEvidenceFile } from "@/components/support/PrivateEvidenceUploader";

export function ManualPayoutModal({
  payoutKind,
  payoutId,
  amountVnd,
  destinationLabel,
  onClose,
  onCompleted,
}: {
  payoutKind: "payout" | "deposit_refund" | "payment_exception";
  payoutId: string;
  amountVnd: number;
  destinationLabel?: string;
  onClose: () => void;
  onCompleted: () => void;
}) {
  const { pushToast } = useToast();
  const [operationId, setOperationId] = useState<string>(() => createOperationId());
  const [transferReference, setTransferReference] = useState("");
  const [proofFiles, setProofFiles] = useState<UploadedEvidenceFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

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
        <div className="rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-[14px]">
          <p className="text-[var(--ink)]">
            Số tiền chuyển hoàn đã duyệt: <strong className="text-[var(--accent)]">{formatVnd(amountVnd)}</strong>
          </p>
          {destinationLabel ? (
            <p className="mt-1 text-[var(--muted)]">Tài khoản thụ hưởng: {destinationLabel}</p>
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
            className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] text-[var(--ink)]"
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
          <Button type="submit" variant="primary" disabled={submitting} className="submit-action">
            {submitting ? "Đang xác nhận..." : "Xác nhận đã chuyển hoàn"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
