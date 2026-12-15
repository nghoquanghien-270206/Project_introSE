"use client";

import React, { Suspense } from "react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { VerificationStatusView } from "@/components/tutors/VerificationStatusView";

export default function VerificationStatusPage() {
  return (
    <div className="py-8">
      <Suspense fallback={null}>
        <PrivateArea action="xem trạng thái xác minh" next="/verification-status">
          <VerificationStatusView />
        </PrivateArea>
      </Suspense>
    </div>
  );
}
