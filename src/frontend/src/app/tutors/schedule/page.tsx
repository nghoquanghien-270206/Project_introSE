"use client";

import React, { Suspense } from "react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { TutorScheduleCalendar } from "@/components/tutors/TutorScheduleCalendar";

export default function TutorSchedulePage() {
  return (
    <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      <Suspense fallback={null}>
        <PrivateArea action="xem lịch dạy gia sư" next="/tutors/schedule">
          <TutorScheduleCalendar />
        </PrivateArea>
      </Suspense>
    </main>
  );
}
