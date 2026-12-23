"use client";

import React, { useState } from "react";
import { RefreshCw, CheckCircle2 } from "lucide-react";
import { apiFetch, createOperationId } from "@/lib/apiClient";
import { clearPublicClassCache } from "@/lib/tuition/publicClassCache";
import { formatVnDateTimeIct } from "@/lib/formatters";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useToast } from "@/components/ui/ToastHost";

export interface PausedReopenItem {
  engagement_id: string;
  tuition_request_id: string;
  class_title: string;
  pause_reason: string;
  paused_at: string;
}

export function ReopenRecruitmentCard({
  item,
  onReopened,
}: {
  item: PausedReopenItem;
  onReopened: () => void;
}) {
  const { pushToast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [opId] = useState(() => createOperationId());

  const submitReopen = async () => {
    if (!consentChecked) {
      setError("Vui lòng đánh dấu xác nhận đồng ý mở lại tuyển gia sư cho lớp học này.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await apiFetch(`/api/bookings/engagements/${item.engagement_id}/reopen`, {
        method: "POST",
        body: { operation_id: opId, learner_consent: true },
      });
      clearPublicClassCache();
      setDone(true);
      setConfirmOpen(false);
      pushToast("Đã mở lại tuyển gia sư và giữ nguyên danh sách ứng viên dự bị.", "success");
      onReopened();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể mở lại tuyển lúc này.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="border-[var(--warning-line)] bg-[var(--warning-bg)] space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-[16px] font-bold text-[var(--ink)]">{item.class_title}</h3>
          <p className="text-[14px] text-[var(--ink)]">
            Lượt chọn gia sư trước đã hủy lúc {formatVnDateTimeIct(item.paused_at)}. Tin tuyển lớp đang được tạm dừng để bảo vệ danh sách ứng viên dự bị của bạn.
          </p>
        </div>
        {done ? (
          <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[var(--success)]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Đã mở lại tuyển
          </span>
        ) : (
          <Button onClick={() => setConfirmOpen(true)}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Mở lại tuyển gia sư
          </Button>
        )}
      </div>

      {confirmOpen ? (
        <Dialog title="Xác nhận mở lại tuyển gia sư" onClose={() => setConfirmOpen(false)}>
          <div className="space-y-4">
            <p className="text-[15px] text-[var(--ink)]">
              Khi mở lại tuyển cho lớp <strong>{item.class_title}</strong>, các gia sư dự bị đang ở trạng thái chờ vẫn được giữ nguyên để quản trị viên tiếp tục xét duyệt và chọn ứng viên.
            </p>
            <label className="flex items-start gap-2.5 min-h-[44px] cursor-pointer text-[14px] font-bold text-[var(--ink)]">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => {
                  setConsentChecked(e.target.checked);
                  setError("");
                }}
                className="mt-1 h-4 w-4 accent-[var(--accent)]"
              />
              <span>Tôi xác nhận đồng ý mở lại tuyển gia sư cho yêu cầu học này.</span>
            </label>
            {error ? (
              <p role="alert" className="text-[14px] font-bold text-[var(--error)]">
                {error}
              </p>
            ) : null}
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={submitting}>
                Để sau
              </Button>
              <Button loading={submitting} loadingText="Đang mở lại…" onClick={() => void submitReopen()}>
                Xác nhận mở lại tuyển
              </Button>
            </div>
          </div>
        </Dialog>
      ) : null}
    </Card>
  );
}
