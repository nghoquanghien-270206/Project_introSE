import React from "react";
import { TutorAccessGuard } from "@/components/transactions/TutorAccessGuard";
import { InsuranceEstimatorView } from "@/components/transactions/InsuranceEstimatorView";

export default async function InsuranceEstimatorPage({
  params,
}: {
  params: Promise<{ engagementId: string }>;
}) {
  const { engagementId } = await params;
  return (
    <TutorAccessGuard action="kiểm tra bảo hiểm lớp học 30 ngày" next={`/transactions/${engagementId}/insurance`}>
      <InsuranceEstimatorView engagementId={engagementId} />
    </TutorAccessGuard>
  );
}
