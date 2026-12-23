import React from "react";
import { TutorAccessGuard } from "@/components/transactions/TutorAccessGuard";
import { ScheduleReportForm } from "@/components/bookings/ScheduleReportForm";

export default async function ScheduleReportPage({
  params,
}: {
  params: Promise<{ engagementId: string }>;
}) {
  const { engagementId } = await params;
  return (
    <TutorAccessGuard action="thông báo lịch học cho lớp đã nhận" next={`/bookings/${engagementId}/schedule-report`}>
      <ScheduleReportForm engagementId={engagementId} />
    </TutorAccessGuard>
  );
}
