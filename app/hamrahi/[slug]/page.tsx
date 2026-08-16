import { dbGetHamrahiBySlug } from "@/lib/data/campaigns";
import { notFound } from "next/navigation";
import HamrahiDetailClient from "./HamrahiDetailClient";
import AnalyticsTracker from "@/components/analytics/AnalyticsTracker";

export const dynamic = "force-dynamic";

export default async function HamrahiDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = await dbGetHamrahiBySlug(slug).catch(() => null);
  if (!item) notFound();
  return <><AnalyticsTracker eventType="CAMPAIGN_VIEW" entityType="campaign" entitySlug={slug} /><HamrahiDetailClient initialItem={item} /></>;
}
