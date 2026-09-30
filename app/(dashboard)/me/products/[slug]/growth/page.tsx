import { notFound, redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { getGrowthToolsForManager, GrowthToolError } from "@/lib/revenue/growth-tools";
import GrowthToolsClient from "./GrowthToolsClient";

export const dynamic = "force-dynamic";

export default async function ProductGrowthToolsPage({ params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me");

  const { slug } = await params;
  let data;

  try {
    data = await getGrowthToolsForManager(userId, decodeURIComponent(slug));
  } catch (error) {
    if (error instanceof GrowthToolError && (error.status === 403 || error.status === 404)) notFound();
    throw error;
  }

  return <GrowthToolsClient initial={data} />;
}
