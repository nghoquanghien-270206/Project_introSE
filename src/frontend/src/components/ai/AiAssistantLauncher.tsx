"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Bot, FileEdit, Sparkles, X } from "lucide-react";

export function AiAssistantLauncher() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  if (pathname === "/ai-assistant" || pathname === "/tutor/ai-cv") {
    return null;
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label="Trợ lý AI TutorBridge"
          className="w-80 rounded-2xl border border-gold-line bg-surface p-5 shadow-xl sm:w-96"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-warm text-accent">
                <Bot size={18} />
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-ink">Trợ lý AI TutorBridge</h3>
                <p className="text-xs text-muted">Chọn công cụ hỗ trợ bạn cần</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng hộp trợ lý"
              className="rounded-lg p-1 text-muted hover:bg-soft hover:text-ink"
            >
              <X size={16} />
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-2.5">
            <Link
              href="/ai-assistant"
              onClick={() => setOpen(false)}
              className="inline-flex w-full items-center justify-between rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-hover"
            >
              <span className="inline-flex items-center gap-2">
                <Sparkles size={15} /> Trợ lý tìm gia sư
              </span>
              <ArrowRight size={15} />
            </Link>
            <Link
              href="/tutor/ai-cv"
              onClick={() => setOpen(false)}
              className="inline-flex w-full items-center justify-between rounded-xl border border-gold-line bg-warm px-4 py-2.5 text-sm font-bold text-ink hover:bg-soft"
            >
              <span className="inline-flex items-center gap-2">
                <FileEdit size={15} className="text-accent" /> Viết giới thiệu gia sư (AI CV)
              </span>
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Mở trợ lý AI"
        aria-expanded={open}
        className="group inline-flex items-center gap-2 rounded-full border border-gold-line bg-accent px-4 py-3 text-sm font-bold text-white shadow-lg transition-transform hover:scale-105 hover:bg-accent-hover"
      >
        <Sparkles size={18} />
        <span>Trợ lý AI</span>
      </button>
    </div>
  );
}
