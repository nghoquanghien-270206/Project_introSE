import { notFound } from "next/navigation";
import { ScheduleReportPreview } from "@/components/bookings/ScheduleReportPreview";

export default async function SchedulePreviewPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const params = await searchParams;
  return <ScheduleReportPreview
    paymentPlan={params.plan === "prepaid" ? "prepaid" : "postpaid"}
    scheduleType={params.schedule === "fixed" ? "fixed" : "flexible"}
  />;
}
