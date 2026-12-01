"use client";

import React, { Suspense } from "react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { TutorRegistrationWizard } from "@/components/tutors/TutorRegistrationWizard";

export default function TutorRegisterPage() {
  return (
    <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      <Suspense fallback={null}>
        <PrivateArea action="đăng ký làm gia sư" next="/tutors/register">
          <TutorRegistrationWizard />
        </PrivateArea>
      </Suspense>
    </main>
  );
}
