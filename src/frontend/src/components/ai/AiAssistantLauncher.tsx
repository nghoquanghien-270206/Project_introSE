"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Bot, Sparkles, X } from "lucide-react";

export function AiAssistantLauncher() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  if (pathname === "/ai-assistant") {
    return null;
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label="Trợ lý tìm gia sư nhanh"
          className="w-80 rounded-2xl border border-gold-line bg-surface p-5 shadow-xl sm:w-96"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-warm text-accent">
                <Bot size={18} />
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-ink">Trợ lý tìm gia sư</h3>
                <p className="text-xs text-muted">Gợi ý hồ sơ phù hợp chỉ trong vài giây</p>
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

          <p className="mt-3 text-sm leading-6 text-muted">
            Bạn chỉ cần mô tả môn học, lớp và khu vực mong muốn (ví dụ:{" "}
            <em>&ldquo;Tìm gia sư Toán lớp 9 ở Quận 5&rdquo;</em>).
          </p>

          <div className="mt-4">
            <Link
              href="/ai-assistant"
              onClick={() => setOpen(false)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-hover"
            >
              Bắt đầu trò chuyện <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Mở trợ lý tìm gia sư"
        aria-expanded={open}
        className="group inline-flex items-center gap-2 rounded-full border border-gold-line bg-accent px-4 py-3 text-sm font-bold text-white shadow-lg transition-transform hover:scale-105 hover:bg-accent-hover"
      >
        <Sparkles size={18} />
        <span>Hỏi trợ lý tìm gia sư</span>
      </button>
    </div>
  );
}
