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
  const engagementId = pick("engagementId") || pick("engagement_id");
  const category = pick("category") || pick("type") || "general";
  const rawSessions = Number(pick("sessions_taught") || pick("sessionsTaught") || "0");
  const safeSessions = Number.isFinite(rawSessions) && rawSessions >= 0 ? Math.floor(rawSessions) : 0;

  return (
    <PrivateArea action="gửi yêu cầu hỗ trợ và hoàn tiền" next="/support/new">
      <TicketFormStepper
        initialEngagementId={engagementId}
        initialCategory={category}
        claimKind={pick("claim_kind") || "in_coverage"}
        declaredStartDate={pick("declared_start_date")}
        stopDate={pick("stop_date")}
        sessionsTaught={safeSessions}
      />
    </PrivateArea>
  );
}
