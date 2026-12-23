import React from "react";
import Image from "next/image";

interface AuthShellProps {
  children: React.ReactNode;
}

export function AuthShell({ children }: AuthShellProps) {
  return (
    <div className="auth-shell tb-page-enter my-4 md:my-10">
      {/* Brand panel (left side) */}
      <div className="brand-panel hidden md:flex" aria-hidden="true">
        <span className="brand-art">
          <Image src="/icon.svg" alt="" width={84} height={84} unoptimized />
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
