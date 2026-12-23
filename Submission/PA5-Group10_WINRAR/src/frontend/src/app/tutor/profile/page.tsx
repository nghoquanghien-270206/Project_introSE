"use client";

import React, { Suspense } from "react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { TutorProfileWorkspace } from "@/components/tutors/TutorProfileWorkspace";

export default function TutorProfileWrapperPage() {
  return (
    <div className="py-8">
      <Suspense fallback={null}>
        <PrivateArea action="quản lý hồ sơ gia sư" next="/tutor/profile">
          <TutorProfileWorkspace />
        </PrivateArea>
      </Suspense>
    </div>
  );
}
