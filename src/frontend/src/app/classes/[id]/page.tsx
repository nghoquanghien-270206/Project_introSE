import { PublicClassDetail } from "@/components/classes/PublicClassDetail";

interface ClassDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ClassDetailPage({ params }: ClassDetailPageProps) {
  const { id } = await params;
  return <PublicClassDetail classId={id} />;
}
