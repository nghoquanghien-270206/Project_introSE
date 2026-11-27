"use client";

import React from "react";
import { Dialog } from "@/components/ui/Dialog";
import "./tutor-motion.css";

export function UnsavedChangesDialog({
  open,
  title = "Bạn có thay đổi chưa lưu",
  description = "Nếu rời khỏi màn hình này ngay bây giờ, các chỉnh sửa chưa lưu sẽ bị hủy.",
  onContinueEditing,
  onDiscard,
}: {
  open: boolean;
  title?: string;
  description?: string;
  onContinueEditing: () => void;
  onDiscard: () => void;
}) {
  if (!open) return null;

  return (
    <Dialog title={title} onClose={onContinueEditing}>
      <p className="mb-6 text-[16px] leading-6 text-[var(--muted)]">{description}</p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="shared-button tutor-btn-press"
          onClick={onContinueEditing}
        >
          Tiếp tục chỉnh sửa
        </button>
        <button
          type="button"
          className="shared-button secondary tutor-btn-press text-[var(--error)]"
          onClick={onDiscard}
        >
          Bỏ thay đổi
        </button>
      </div>
    </Dialog>
  );
}
