"use client";

import React, { Suspense } from "react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { TutorScheduleCalendar } from "@/components/tutors/TutorScheduleCalendar";

export default function TutorSchedulePage() {
  return (
    <div className="py-8">
      <Suspense fallback={null}>
        <PrivateArea action="xem lịch dạy gia sư" next="/tutors/schedule">
          <TutorScheduleCalendar />
        </PrivateArea>
      </Suspense>
    </div>
  );
}
