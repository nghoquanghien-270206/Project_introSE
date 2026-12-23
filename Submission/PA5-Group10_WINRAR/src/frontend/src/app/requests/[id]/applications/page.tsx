import { CandidateQueueView } from "@/components/requests/CandidateQueueView";

interface RequestApplicationsPageProps {
  params: Promise<{ id: string }>;
}

export default async function RequestApplicationsPage({
  params,
}: RequestApplicationsPageProps) {
  const { id } = await params;
  return <CandidateQueueView requestId={id} />;
}
