"use client";

import React from "react";
import { useParams } from "next/navigation";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { TutorReviewWorkspace } from "@/components/reviews/TutorReviewWorkspace";

export default function EngagementReviewPage() {
  const params = useParams<{ engagementId: string }>();
  const engagementId = typeof params?.engagementId === "string" ? params.engagementId : "";

  return (
    <PrivateArea
      action="đánh giá gia sư cho lớp học đã nhận"
      next={engagementId ? `/bookings/${engagementId}/review` : "/bookings"}
    >
      <TutorReviewWorkspace engagementId={engagementId} />
    </PrivateArea>
  );
}
