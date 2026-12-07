"use client";

import React, { Suspense } from "react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { TutorRegistrationWizard } from "@/components/tutors/TutorRegistrationWizard";

export default function TutorRegisterPage() {
  return (
    <div className="py-8">
      <Suspense fallback={null}>
        <PrivateArea action="đăng ký làm gia sư" next="/tutors/register">
          <TutorRegistrationWizard />
        </PrivateArea>
      </Suspense>
    </div>
  );
}
