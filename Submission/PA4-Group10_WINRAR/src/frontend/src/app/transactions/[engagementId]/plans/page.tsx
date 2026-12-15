import React from "react";
import { TutorAccessGuard } from "@/components/transactions/TutorAccessGuard";
import { FeePlanSelector } from "@/components/transactions/FeePlanSelector";

export default async function FeePlanSelectorPage({
  params,
}: {
  params: Promise<{ engagementId: string }>;
}) {
  const { engagementId } = await params;
  return (
    <TutorAccessGuard action="chọn phương án phí nhận lớp" next={`/transactions/${engagementId}/plans`}>
      <FeePlanSelector engagementId={engagementId} />
    </TutorAccessGuard>
  );
}
