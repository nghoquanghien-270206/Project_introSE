"use client";

import React, { useId, useState } from "react";
import { UploadCloud, FileText, Trash2, Eye } from "lucide-react";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

export interface UploadedEvidenceFile {
  storagePath: string;
  fileName: string;
  sizeBytes: number;
  mimeType: string;
  localPreviewUrl?: string;
}

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME = new Set(["application/pdf", "image/png", "image/jpeg"]);

async function hasValidMagicHeader(file: File): Promise<boolean> {
  try {
    const slice = await file.slice(0, 8).arrayBuffer();
    const bytes = new Uint8Array(slice);
    if (file.type === "application/pdf") {
      return bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
    }
    if (file.type === "image/png") {
      return bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    }
    if (file.type === "image/jpeg") {
      return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    }
    return false;
  } catch {
    return false;
  }
}

export function PrivateEvidenceUploader({
  files,
  onChange,
  label = "Tệp minh chứng / chứng từ (PDF, PNG, JPG tối đa 10 MB)",
  maxFiles = 5,
}: {
  files: UploadedEvidenceFile[];
  onChange: (next: UploadedEvidenceFile[]) => void;
  label?: string;
  maxFiles?: number;
}) {
  const { user } = useAuth();
  const inputId = useId();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [previewFile, setPreviewFile] = useState<UploadedEvidenceFile | null>(null);

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    event.target.value = "";
    // Retain prior valid attachments if user cancels or selects an invalid replacement (21-A1c)
    if (!picked) return;

    setError("");
    if (files.length >= maxFiles) {
      setError(`Tối đa ${maxFiles} tệp cho mỗi lần gửi.`);
      return;
    }
    if (!ALLOWED_MIME.has(picked.type)) {
      setError("Chỉ chấp nhận tệp PDF, PNG hoặc JPG/JPEG. Tệp hợp lệ trước đó vẫn được giữ nguyên.");
      return;
    }
    if (picked.size <= 0 || picked.size > MAX_BYTES) {
      setError("Dung lượng tệp phải lớn hơn 0 B và tối đa 10 MB. Tệp hợp lệ trước đó vẫn được giữ nguyên.");
      return;
    }
    const validHeader = await hasValidMagicHeader(picked);
    if (!validHeader) {
      setError("Nội dung tệp không khớp định dạng PDF/PNG/JPG hợp lệ.");
      return;
    }

    const ownerPrefix = user?.id || "local-participant";
    const safeName = picked.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const uniqueKey = `${ownerPrefix}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;

    setUploading(true);
    try {
      if (isSupabaseConfigured) {
        const { error: uploadErr } = await supabase.storage
          .from("insurance-evidence")
          .upload(uniqueKey, picked, { contentType: picked.type, upsert: false });
        if (uploadErr) {
          throw new Error(uploadErr.message);
        }
      }
      const localPreviewUrl = picked.type.startsWith("image/") ? URL.createObjectURL(picked) : undefined;
      onChange([
        ...files,
        {
          storagePath: uniqueKey,
          fileName: picked.name,
          sizeBytes: picked.size,
          mimeType: picked.type,
          localPreviewUrl,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? `Không thể tải lên "${picked.name}": ${err.message}. Tệp hợp lệ trước đó vẫn được giữ nguyên.`
          : "Không thể tải tệp lên.",
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-[14px] font-bold text-[var(--ink)]">
          {label}
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor={inputId}
          className="shared-button secondary cursor-pointer"
          aria-disabled={uploading}
        >
          <UploadCloud className="h-4 w-4" aria-hidden="true" />
          {uploading ? "Đang tải lên…" : "Chọn tệp riêng tư"}
        </label>
        <input
          id={inputId}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          onChange={(e) => void handleFileSelect(e)}
          disabled={uploading}
          className="sr-only"
        />
        <span className="text-[13px] text-[var(--muted)]">Lưu trữ riêng tư · chỉ người liên quan & quản trị viên xem được.</span>
      </div>

      {error ? (
        <p role="alert" className="text-[14px] font-bold text-[var(--error)] tb-alert-reveal">
          {error}
        </p>
      ) : null}

      {files.length > 0 ? (
        <ul className="space-y-2">
          {files.map((file) => (
            <li
              key={file.storagePath}
              className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-[14px]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                <span className="font-bold truncate">{file.fileName}</span>
                <span className="text-[var(--muted)]">({Math.max(1, Math.round(file.sizeBytes / 1024))} KB)</span>
              </div>
              <div className="flex items-center gap-2">
                {file.localPreviewUrl ? (
                  <Button variant="ghost" onClick={() => setPreviewFile(file)}>
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    Xem trước
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  onClick={() => {
                    if (file.localPreviewUrl) URL.revokeObjectURL(file.localPreviewUrl);
                    onChange(files.filter((f) => f.storagePath !== file.storagePath));
                  }}
                >
                  <Trash2 className="h-4 w-4 text-[var(--error)]" aria-hidden="true" />
                  Gỡ tệp
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {previewFile ? (
        <Dialog title={`Xem trước: ${previewFile.fileName}`} onClose={() => setPreviewFile(null)} wide>
          <div className="space-y-3">
            {previewFile.localPreviewUrl ? (
              <img
                src={previewFile.localPreviewUrl}
                alt={previewFile.fileName}
                className="max-h-[70vh] w-auto mx-auto rounded-[var(--radius-control)] border border-[var(--line)]"
              />
            ) : (
              <p className="text-[14px] text-[var(--muted)]">Tệp PDF đã sẵn sàng gửi kèm hồ sơ.</p>
            )}
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
