"use client";

import React, { Suspense } from "react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { TutorProfileWorkspace } from "@/components/tutors/TutorProfileWorkspace";

export default function TutorProfileWrapperPage() {
  return (
    <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      <Suspense fallback={null}>
        <PrivateArea action="quản lý hồ sơ gia sư" next="/tutor/profile">
          <TutorProfileWorkspace />
        </PrivateArea>
      </Suspense>
    </main>
  );
}
