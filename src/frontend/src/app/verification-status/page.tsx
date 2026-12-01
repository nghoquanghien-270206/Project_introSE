"use client";

import React, { Suspense } from "react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { VerificationStatusView } from "@/components/tutors/VerificationStatusView";

export default function VerificationStatusPage() {
  return (
    <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      <Suspense fallback={null}>
        <PrivateArea action="xem trạng thái xác minh" next="/verification-status">
          <VerificationStatusView />
        </PrivateArea>
      </Suspense>
    </main>
  );
}
