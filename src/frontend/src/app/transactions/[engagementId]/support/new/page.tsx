import { redirect } from "next/navigation";

export default async function LegacyTutorSupportRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ engagementId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { engagementId } = await params;
  const sp = await searchParams;
  const qs = new URLSearchParams({ engagementId });
  for (const [key, val] of Object.entries(sp)) {
    if (typeof val === "string") qs.set(key, val);
  }
  redirect(`/support/new?${qs.toString()}`);
}
