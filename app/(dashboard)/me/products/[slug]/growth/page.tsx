import { notFound, redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { getGrowthToolsForManager, GrowthToolError } from "@/lib/revenue/growth-tools";
import GrowthToolsClient from "./GrowthToolsClient";

export const dynamic = "force-dynamic";

export default async function ProductGrowthToolsPage({ params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me");
  try {
    const data = await getGrowthToolsForManager(userId, decodeURIComponent((await params).slug));
    return <GrowthToolsClient initial={data} />;
  } catch (error) {
    if (error instanceof GrowthToolError && (error.status === 403 || error.status === 404)) notFound();
    throw error;
  }
}
