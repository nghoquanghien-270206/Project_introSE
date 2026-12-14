"use client";
import { useEffect, useState, type ReactNode } from "react";

export function tutorInitials(name?: string | null): string {
  const words = name?.normalize("NFC").match(/\p{L}+/gu);
  if (!words?.length) return "GS";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return words.slice(-2).map((word) => word[0]).join("").toUpperCase();
}

export function AvatarImage({ src, alt, fallback }: { src?: string; alt: string; fallback: ReactNode }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return src && !failed ? <img src={src} alt={alt} className="w-full h-full object-cover" onError={() => setFailed(true)} /> : <>{fallback}</>;
}
