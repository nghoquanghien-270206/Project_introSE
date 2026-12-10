"use client";

import React from "react";
import { usePathname } from "next/navigation";

export function MainShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isHomepage = pathname === "/";

  return (
    <main
      id="main"
      tabIndex={-1}
      className={
        isHomepage
          ? "flex-1 w-full focus:outline-none"
          : "flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6 focus:outline-none"
      }
    >
      {children}
    </main>
  );
}
