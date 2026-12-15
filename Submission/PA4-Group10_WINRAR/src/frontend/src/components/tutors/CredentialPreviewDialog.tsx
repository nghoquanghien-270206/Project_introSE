"use client";

import React, { useEffect, useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { createCredentialSignedUrl } from "@/lib/tutors/api";
import { ExternalLink, FileText, RotateCcw } from "lucide-react";
import { TutorSkeleton } from "./StatusBadge";

export interface PreviewTarget {
  id?: string;
  file_name: string;
  mime_type: string;
  localObjectUrl?: string;
}

export function CredentialPreviewDialog({
  target,
  onClose,
}: {
  target: PreviewTarget | null;
  onClose: () => void;
}) {
  const [url, setUrl] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [reloadKey, setReloadKey] = useState<number>(0);

  useEffect(() => {
    if (!target) {
      setUrl("");
      setError("");
      setLoading(false);
      return;
    }
    if (target.localObjectUrl) {
      setUrl(target.localObjectUrl);
      setError("");
      setLoading(false);
      return;
    }
    if (!target.id) {
      setError("Không tìm thấy tệp để xem trước.");
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");
    createCredentialSignedUrl(target.id)
      .then((res) => {
        if (!cancelled) {
          setUrl(res.signed_url);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Chưa thể tải bản xem trước tệp.");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [target, reloadKey]);

  if (!target) return null;

  const isPdf = target.mime_type === "application/pdf";

  return (
    <Dialog title={target.file_name} onClose={onClose} wide>
      <div className="space-y-4">
        {loading && (
          <div className="space-y-3" role="status" aria-label="Đang tải tệp xem trước">
            <TutorSkeleton className="h-[360px] w-full" />
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 text-[14px] text-[var(--error)] space-y-3"
          >
            <p>{error}</p>
            <button
              type="button"
              className="shared-button secondary tutor-btn-press"
              onClick={() => setReloadKey((k) => k + 1)}
            >
              <RotateCcw size={16} aria-hidden="true" />
              Thử lại
            </button>
          </div>
        )}

        {!loading && !error && url && (
          <div className="space-y-3 tutor-view-fade">
            {isPdf ? (
              <iframe
                title={target.file_name}
                src={url}
                className="h-[460px] w-full rounded-xl border border-[var(--line)] bg-[var(--soft)]"
              />
            ) : (
              <div className="flex max-h-[480px] items-center justify-center overflow-auto rounded-xl border border-[var(--line)] bg-[var(--soft)] p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={target.file_name}
                  className="max-h-[440px] w-auto rounded-lg object-contain"
                />
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-[14px] text-[var(--muted)]">
                <FileText size={16} aria-hidden="true" />
                {isPdf ? "Tài liệu PDF" : "Hình ảnh minh chứng"}
              </span>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="shared-button secondary tutor-btn-press"
              >
                <ExternalLink size={16} aria-hidden="true" />
                Mở trong thẻ mới
              </a>
            </div>
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="button"
            className="shared-button tutor-btn-press"
            onClick={onClose}
          >
            Đóng
          </button>
        </div>
      </div>
    </Dialog>
  );
}
