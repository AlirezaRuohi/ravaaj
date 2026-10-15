import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUserId } from "@/lib/auth/session";
import PlusV2UsageClient from "./PlusV2UsageClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "سهمیه و امکانات رواج پلاس | رواج", robots: { index: false, follow: false } };

export default async function PlusV2UsagePage({ searchParams }: { searchParams: Promise<{ workspaceId?: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me/revenue/plus-v2");
  const params = await searchParams;
  return <PlusV2UsageClient workspaceId={params.workspaceId} />;
}
