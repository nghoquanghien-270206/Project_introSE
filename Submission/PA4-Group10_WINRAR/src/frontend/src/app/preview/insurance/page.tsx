import { notFound } from "next/navigation";
import { InsurancePreview } from "@/components/transactions/InsurancePreview";

export default function InsurancePreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <InsurancePreview />;
}
