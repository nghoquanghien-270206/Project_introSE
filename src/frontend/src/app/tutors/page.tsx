import React, { Suspense } from "react";
import { PublicTutorDirectory } from "@/components/tutors/PublicTutorDirectory";

export default function TutorsDirectoryPage() {
  return (
    <div className="py-8">
      <Suspense fallback={<p role="status" className="py-8 text-sm text-muted">Đang tải danh sách gia sư…</p>}>
        <PublicTutorDirectory />
      </Suspense>
    </div>
  );
}
