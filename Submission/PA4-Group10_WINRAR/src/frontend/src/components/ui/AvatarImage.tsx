"use client";
import { useEffect, useState, type ReactNode } from "react";

export function AvatarImage({ src, alt, fallback }: { src?: string; alt: string; fallback: ReactNode }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return src && !failed ? <img src={src} alt={alt} className="w-full h-full object-cover" onError={() => setFailed(true)} /> : <>{fallback}</>;
}
