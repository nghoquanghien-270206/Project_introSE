import React from "react";
import { TutorAccessGuard } from "@/components/transactions/TutorAccessGuard";
import { ContinuationPanel } from "@/components/transactions/ContinuationPanel";

export default async function ContinuationPage({
  params,
}: {
  params: Promise<{ engagementId: string }>;
}) {
  const { engagementId } = await params;
  return (
    <TutorAccessGuard action="xác nhận tiếp tục nhận lớp" next={`/transactions/${engagementId}/continue`}>
      <ContinuationPanel engagementId={engagementId} />
    </TutorAccessGuard>
  );
}
