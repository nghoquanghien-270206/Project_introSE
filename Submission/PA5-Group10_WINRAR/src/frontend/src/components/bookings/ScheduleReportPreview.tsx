"use client";

import { useMemo } from "react";
import { ScheduleReportForm, type ScheduleReportContext, type ScheduleReportSubmission, type SubmittedScheduleReport } from "./ScheduleReportForm";

export function ScheduleReportPreview({ paymentPlan = "postpaid", scheduleType = "flexible" }: {
  paymentPlan?: "prepaid" | "postpaid";
  scheduleType?: "fixed" | "flexible";
}) {
  const transport = useMemo(() => {
    let submitted: SubmittedScheduleReport | null = null;
    return {
      load: async (): Promise<ScheduleReportContext> => ({
        engagement: { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", payment_plan: paymentPlan, status: "trial_pending" },
        class_title: "Toán 12 luyện thi đại học · Quận 3",
        schedule_type: scheduleType, payment_plan: paymentPlan,
        applicable_case: `${paymentPlan}_${scheduleType}`,
        sessions_per_week: 2, session_duration_minutes: 120,
        available_weekdays: scheduleType === "fixed" ? ["tuesday", "thursday"] : ["tuesday", "thursday", "saturday"],
        posted_slots: [
          { day_of_week: "tuesday", start_time: "18:00", end_time: "20:00" },
          { day_of_week: "thursday", start_time: "18:00", end_time: "20:00" },
        ],
        contact_released: true, paid_at: new Date().toISOString(),
        report_due_at: new Date(Date.now() + 86400000).toISOString(),
        is_overdue: false, submitted_report: submitted,
      }),
      submit: async (_id: string, body: ScheduleReportSubmission) => {
        submitted = { ...body, reported_at: new Date().toISOString() };
        return { report: submitted };
      },
    };
  }, [paymentPlan, scheduleType]);
  return <ScheduleReportForm engagementId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" transport={transport} />;
}
