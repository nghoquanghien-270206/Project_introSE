"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { AdminDisputeQueue } from "@/components/admin/disputes/AdminDisputeQueue";
import { AdminCandidateSelectionPortal } from "@/components/admin/selections/AdminCandidateSelectionPortal";
import { AdminVerificationPortal } from "@/components/tutors/AdminVerificationPortal";

function AdminContent() {
  const view = useSearchParams().get("view") || "disputes";

  if (view === "disputes" || view === "transactions") {
    return <AdminDisputeQueue key={view} />;
  }

  if (view === "selections") {
    return <AdminCandidateSelectionPortal />;
  }

  return (
    <div className="min-h-[calc(100vh-58px)] py-4 sm:py-5">
      <AdminVerificationPortal />
    </div>
  );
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
