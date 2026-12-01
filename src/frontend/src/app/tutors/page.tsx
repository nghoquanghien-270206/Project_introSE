import React, { Suspense } from "react";
import { PublicTutorDirectory } from "@/components/tutors/PublicTutorDirectory";

export default function TutorsDirectoryPage() {
  return (
    <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      <Suspense fallback={<div className="py-8 text-center text-[var(--muted)]">Đang tải danh sách gia sư…</div>}>
        <PublicTutorDirectory />
      </Suspense>
    </main>
  );
}
