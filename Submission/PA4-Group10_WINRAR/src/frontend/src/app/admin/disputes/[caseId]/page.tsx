import React, { Suspense } from "react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { AdminCaseKind, AdminDisputeDetail } from "@/components/admin/disputes/AdminDisputeDetail";

export default async function AdminDisputeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ caseId: string }>;
  searchParams: Promise<{ kind?: string }>;
}) {
  const { caseId } = await params;
  const { kind } = await searchParams;
  const caseKind: AdminCaseKind =
    kind === "deposit_refund" || kind === "payment_exception" ? kind : "ticket";

  return (
    <Suspense fallback={null}>
      <PrivateArea action="thẩm định hồ sơ quản trị" next={`/admin/disputes/${caseId}?kind=${caseKind}`} admin>
        <AdminDisputeDetail caseId={caseId} caseKind={caseKind} />
      </PrivateArea>
    </Suspense>
  );
}
