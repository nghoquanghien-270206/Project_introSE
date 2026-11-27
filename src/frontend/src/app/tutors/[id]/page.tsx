import { TutorDetails } from "@/components/requests/TutorViews";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TutorDetails id={id} />;
}
