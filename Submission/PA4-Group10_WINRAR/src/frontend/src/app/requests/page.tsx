import React, { Suspense } from "react";
import { MyRequestsList } from "@/components/requests/MyRequestsList";

export default function MyTuitionRequestsPage() {
  return (
    <Suspense fallback={<p role="status" className="py-12">Đang tải yêu cầu học…</p>}>
      <MyRequestsList />
    </Suspense>
  );
}
