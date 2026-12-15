"use client";

import React, { useRef, useState } from "react";
import { uploadCredentialFile } from "@/lib/tutors/api";
import {
  ACCEPTED_CREDENTIAL_MIME_TYPES,
  CREDENTIAL_CATEGORY_LABELS,
  MAX_CREDENTIAL_FILE_BYTES,
  type CredentialCategory,
  type StagedCredentialInput,
} from "@/lib/tutors/types";
import { Eye, FileText, Trash2, UploadCloud } from "lucide-react";
import type { PreviewTarget } from "./CredentialPreviewDialog";
import "./tutor-motion.css";

export interface UploadedFileItem extends StagedCredentialInput {
  id?: string;
  localObjectUrl?: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function CredentialUploader({
  category,
  label,
  hint,
  required = false,
  files,
  uploadOperationId,
  targetSubjects,
  error,
  onAddFile,
  onRemoveFile,
  onPreview,
}: {
  category: CredentialCategory;
  label?: string;
  hint?: string;
  required?: boolean;
  files: UploadedFileItem[];
  uploadOperationId: string;
  targetSubjects?: string[];
  error?: string;
  onAddFile: (item: UploadedFileItem) => void;
  onRemoveFile: (index: number, item: UploadedFileItem) => void;
  onPreview: (target: PreviewTarget) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState("");
  const [dragOver, setDragOver] = useState(false);

  const displayLabel = label || CREDENTIAL_CATEGORY_LABELS[category];
  const combinedError = localError || error || "";

  async function processFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return; // Cancelled picker preserves existing files
    setLocalError("");

    for (let i = 0; i < fileList.length; i += 1) {
      const file = fileList[i];
      if (file.size <= 0) {
        setLocalError("Tệp rỗng hoặc không đọc được. Các tệp hợp lệ trước đó vẫn được giữ nguyên.");
        continue;
      }
      if (file.size > MAX_CREDENTIAL_FILE_BYTES) {
        setLocalError(
          `Tệp "${file.name}" vượt quá 10 MB. Các tệp hợp lệ trước đó vẫn được giữ nguyên.`
        );
        continue;
      }
      const lower = file.name.toLowerCase();
      const validExt =
        lower.endsWith(".pdf") ||
        lower.endsWith(".png") ||
        lower.endsWith(".jpg") ||
        lower.endsWith(".jpeg");
      const validMime = ACCEPTED_CREDENTIAL_MIME_TYPES.includes(
        (file.type === "image/jpg" ? "image/jpeg" : file.type) as (typeof ACCEPTED_CREDENTIAL_MIME_TYPES)[number]
      );
      if (!validExt && !validMime) {
        setLocalError(
          `Tệp "${file.name}" không đúng định dạng PDF, PNG hoặc JPG/JPEG. Tệp cũ vẫn được giữ nguyên.`
        );
        continue;
      }

      setUploading(true);
      try {
        const staged = await uploadCredentialFile({
          file,
          category,
          uploadOperationId,
          targetSubjects,
        });
        const localObjectUrl = URL.createObjectURL(file);
        onAddFile({ ...staged, localObjectUrl });
      } catch (err) {
        setLocalError(
          err instanceof Error
            ? `${err.message} Tệp hợp lệ trước đó vẫn được giữ nguyên.`
            : "Tải tệp chưa thành công. Tệp hợp lệ trước đó vẫn được giữ nguyên."
        );
      } finally {
        setUploading(false);
      }
    }

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[14px] font-bold text-[var(--ink)]">
            {displayLabel}
            {required && <span className="ml-1 text-[var(--error)]">*</span>}
          </p>
          {hint && <p className="text-[12px] text-[var(--muted)] mt-0.5">{hint}</p>}
        </div>
        <span className="text-[12px] text-[var(--muted)]">PDF, PNG, JPG · Tối đa 10 MB/tệp</span>
      </div>

      <div
        data-drag-over={dragOver ? "true" : "false"}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void processFiles(e.dataTransfer.files);
        }}
        className="tutor-dropzone flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-dashed border-[var(--line)] bg-[var(--paper)] p-3.5"
      >
        <div className="flex items-center gap-3 text-[14px] text-[var(--muted)]">
          <UploadCloud size={20} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <span>Kéo thả tệp vào đây hoặc chọn từ thiết bị (có thể tải nhiều tệp)</span>
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          className="sr-only"
          aria-label={`Tải lên ${displayLabel}`}
          onChange={(e) => void processFiles(e.target.files)}
        />

        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="shared-button secondary tutor-btn-press shrink-0 min-w-[144px]"
        >
          {uploading ? "Đang tải lên…" : files.length > 0 ? "Thêm tệp" : "Chọn tệp"}
        </button>
      </div>

      {files.length > 0 && (
        <ul className="space-y-2" aria-label={`Danh sách tệp ${displayLabel}`}>
          {files.map((item, idx) => (
            <li
              key={`${item.storage_path}-${idx}`}
              className="tutor-item-enter flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                {item.localObjectUrl && item.mime_type !== "application/pdf" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.localObjectUrl}
                    alt={item.file_name}
                    className="h-10 w-10 shrink-0 rounded-lg border border-[var(--line)] object-cover"
                  />
                ) : (
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[var(--soft)] text-[var(--accent)]">
                    <FileText size={18} aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-bold text-[var(--ink)]">
                    {item.file_name}
                  </p>
                  <p className="text-[12px] text-[var(--muted)]">
                    {formatBytes(item.file_size_bytes)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onPreview({
                      id: item.id,
                      file_name: item.file_name,
                      mime_type: item.mime_type,
                      localObjectUrl: item.localObjectUrl,
                    })
                  }
                  className="shared-button ghost tutor-btn-press px-3"
                >
                  <Eye size={16} aria-hidden="true" />
                  Xem
                </button>
                <button
                  type="button"
                  aria-label={`Xóa tệp ${item.file_name}`}
                  onClick={() => onRemoveFile(idx, item)}
                  className="shared-icon-button text-[var(--error)] hover:bg-[var(--error-bg)]"
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {combinedError && (
        <p role="alert" className="text-[14px] text-[var(--error)]">
          {combinedError}
        </p>
      )}
    </div>
  );
}
