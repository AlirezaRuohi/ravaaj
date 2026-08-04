import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { getSessionUserId } from "@/lib/auth/session";
import { getUserTrackedCampaign } from "@/lib/data/campaign-tracking";
import SupportedCampaignDetailClient from "./SupportedCampaignDetailClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "جزئیات حمایت | رواج",
  robots: { index: false, follow: false },
};

type PageProps = {
  params: Promise<{ slug: string }>;
};

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default async function SupportedCampaignDetailPage({ params }: PageProps) {
  const { slug: encodedSlug } = await params;
  const slug = safeDecode(encodedSlug).trim();
  const userId = await getSessionUserId();

  if (!userId) {
    const next = `/me/campaign-tracking/${encodeURIComponent(slug)}`;
    redirect(`/auth2?next=${encodeURIComponent(next)}`);
  }

  const campaign = await getUserTrackedCampaign(userId, slug);
  if (!campaign) notFound();

  return <SupportedCampaignDetailClient initialCampaign={campaign} />;
}
