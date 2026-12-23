import React from "react";
import { TutorAccessGuard } from "@/components/transactions/TutorAccessGuard";
import { TransactionDetailView } from "@/components/transactions/TransactionDetailView";

export default async function TransactionDetailPage({
  params,
}: {
  params: Promise<{ engagementId: string }>;
}) {
  const { engagementId } = await params;
  return (
    <TutorAccessGuard action="xem chi tiết giao dịch lớp học" next={`/transactions/${engagementId}`}>
      <TransactionDetailView engagementId={engagementId} />
    </TutorAccessGuard>
  );
}
