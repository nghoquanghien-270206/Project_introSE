import { Suspense } from "react";
import { HomeMarketplace } from "@/components/home/HomeMarketplace";

export default function HomePage() {
  return <Suspense fallback={<p role="status" className="p-6 text-sm">Đang tải trang chủ...</p>}><HomeMarketplace /></Suspense>;
}
