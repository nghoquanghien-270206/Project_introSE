"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { AdminDisputeQueue } from "@/components/admin/disputes/AdminDisputeQueue";

function AdminContent() {
  const view = useSearchParams().get("view") || "disputes";
  // Reserved for the Tutor verification module (PR #68). Never mount Insurance here.
  if (view !== "disputes" && view !== "transactions") {
    return <section className="form-shell py-8"><h1 className="text-2xl font-bold">Quản trị xác minh gia sư</h1></section>;
  }
  return <AdminDisputeQueue key={view} />;
}

export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <PrivateArea action="vào trang quản trị" next="/admin" admin>
        <AdminContent />
      </PrivateArea>
    </Suspense>
  );
}
