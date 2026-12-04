import React, { Suspense } from "react";
import { PublicTutorDetail } from "@/components/tutors/PublicTutorDetail";

export default async function TutorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="py-8">
      <Suspense fallback={<p role="status" className="py-8 text-sm text-muted">Đang tải hồ sơ gia sư…</p>}>
        <PublicTutorDetail profileId={id} />
      </Suspense>
    </div>
  );
}
