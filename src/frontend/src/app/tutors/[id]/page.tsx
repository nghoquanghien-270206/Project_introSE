import React from "react";
import { PublicTutorDetail } from "@/components/tutors/PublicTutorDetail";

export default async function TutorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      <PublicTutorDetail profileId={id} />
    </main>
  );
}
