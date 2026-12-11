import React from "react";

interface AuthShellProps {
  children: React.ReactNode;
}

export function AuthShell({ children }: AuthShellProps) {
  return (
    <div className="auth-shell tb-page-enter my-4 md:my-10">
      {/* Brand panel (left side) */}
      <div className="brand-panel hidden md:flex" aria-hidden="true">
        <span className="brand-art">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.35"
            className="w-14 h-14"
          >
            <path d="M2 19h20M5 20V5m14 15V5M2 15c4 0 8-3 10-7 2 4 6 7 10 7M9 13v6m6-6v6" />
          </svg>
        </span>
        <div className="max-w-[360px] text-left tb-hero-stagger">
          <p className="text-[clamp(27px,3.4vw,45px)] font-bold leading-[1.1] tracking-[-0.055em] text-ink">
            Việc học bắt đầu từ{" "}
            <em className="text-[#214aa5] not-italic">một kết nối.</em>
          </p>
        </div>
      </div>

      {/* Main form screen (right side) */}
      <section className="p-6 sm:p-10 md:p-12 lg:p-16 flex flex-col justify-center">
        {children}
      </section>
    </div>
  );
}
