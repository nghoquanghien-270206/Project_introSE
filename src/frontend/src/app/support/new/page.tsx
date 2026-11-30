import React from "react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { TicketFormStepper } from "@/components/support/TicketFormStepper";

export default async function SupportNewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (key: string) => (typeof sp[key] === "string" ? sp[key] : "");
  return (
    <PrivateArea action="gửi yêu cầu hỗ trợ và hoàn tiền" next="/support/new">
      <TicketFormStepper
        initialEngagementId={pick("engagementId")}
        initialCategory={pick("type") || "general"}
        claimKind={pick("claim_kind") || "in_coverage"}
        declaredStartDate={pick("declared_start_date")}
        stopDate={pick("stop_date")}
        sessionsTaught={Number(pick("sessions_taught") || "0")}
      />
    </PrivateArea>
  );
}
