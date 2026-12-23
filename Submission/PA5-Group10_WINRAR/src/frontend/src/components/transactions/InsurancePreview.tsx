"use client";

import { InsuranceEstimatorView } from "./InsuranceEstimatorView";

const engagementId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
// UI fixture only: production keeps its authenticated API and database checks.
const previewTransport = {
  load: async () => ({
    eligible: true, existing_claim: null,
    engagement: { id: engagementId, payment_plan: "prepaid", official_start_date: "2026-11-20" },
    fee_paid_vnd: 960000, commission_rate: 0.3, tuition_per_session_vnd: 400000,
    trial_reference_date: null,
  }),
  submit: async () => {
    await new Promise((resolve) => setTimeout(resolve, 250));
    return { ticket_id: "99999999-9999-4999-8999-999999999999" };
  },
  lookup: async () => ({ found: false }),
};

export function InsurancePreview() {
  return <InsuranceEstimatorView engagementId={engagementId} transport={previewTransport} />;
}
