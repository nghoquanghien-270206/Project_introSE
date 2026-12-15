"use client";

import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import "./tutor-motion.css";

export function UncertainOutcomeBanner({
  operationId,
  checking,
  statusMessage,
  confirmedAbsent,
  onCheckStatus,
  onRetry,
}: {
  operationId: string;
  checking: boolean;
  statusMessage?: string;
  confirmedAbsent: boolean;
  onCheckStatus: () => void;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="tutor-item-enter rounded-2xl border border-[var(--warning-line)] bg-[var(--warning-bg)] p-4 text-[var(--ink)] space-y-3"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle size={20} className="mt-0.5 shrink-0 text-[var(--warning)]" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-[16px] font-bold">Chưa xác định được kết quả gửi</p>
          <p className="text-[14px] text-[var(--muted)]">
            {statusMessage ||
              "Kết nối bị gián đoạn khi đang lưu dữ liệu. Vui lòng kiểm tra trạng thái trước khi gửi lại để tránh trùng lặp."}
          </p>
          <p className="text-[12px] text-[var(--muted)]">Mã đối chiếu: {operationId}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={checking}
          onClick={onCheckStatus}
          className="shared-button tutor-btn-press"
        >
          <RefreshCw size={16} className={checking ? "animate-spin" : ""} aria-hidden="true" />
          {checking ? "Đang kiểm tra…" : "Kiểm tra trạng thái"}
        </button>

        {confirmedAbsent && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="shared-button secondary tutor-btn-press"
          >
            Thử lại với mã đối chiếu này
          </button>
        )}
      </div>
    </div>
  );
}
