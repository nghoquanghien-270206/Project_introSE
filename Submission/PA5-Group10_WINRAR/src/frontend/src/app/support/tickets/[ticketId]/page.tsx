import React from "react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { TicketDetailView } from "@/components/support/TicketDetailView";

export default async function SupportTicketDetailPage({
  params,
}: {
  params: Promise<{ ticketId: string }>;
}) {
  const { ticketId } = await params;
  return (
    <PrivateArea action="xem chi tiết yêu cầu hỗ trợ" next={`/support/tickets/${ticketId}`}>
      <TicketDetailView ticketId={ticketId} />
    </PrivateArea>
  );
}
