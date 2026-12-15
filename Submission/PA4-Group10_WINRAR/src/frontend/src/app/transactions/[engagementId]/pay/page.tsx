import React from "react";
import { TutorAccessGuard } from "@/components/transactions/TutorAccessGuard";
import { VietQrPaymentView } from "@/components/transactions/VietQrPaymentView";

export default async function VietQrPayPage({
  params,
}: {
  params: Promise<{ engagementId: string }>;
}) {
  const { engagementId } = await params;
  return (
    <TutorAccessGuard action="thanh toán phí nhận lớp" next={`/transactions/${engagementId}/pay`}>
      <VietQrPaymentView engagementId={engagementId} />
    </TutorAccessGuard>
  );
}
