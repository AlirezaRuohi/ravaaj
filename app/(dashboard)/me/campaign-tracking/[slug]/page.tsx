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
  searchParams: Promise<{ returnTo?: string | string[] }>;
};


function safeDashboardReturnHref(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || raw.startsWith("//")) return "/me?view=campaign-tracking";
  try {
    const url = new URL(raw, "https://rawag.ir");
    if (url.origin !== "https://rawag.ir" || url.pathname !== "/me") return "/me?view=campaign-tracking";
    if (url.searchParams.get("view") !== "campaign-tracking") return "/me?view=campaign-tracking";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/me?view=campaign-tracking";
  }
}

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default async function SupportedCampaignDetailPage({ params, searchParams }: PageProps) {
  const [{ slug: encodedSlug }, query] = await Promise.all([params, searchParams]);
  const slug = safeDecode(encodedSlug).trim();
  const returnHref = safeDashboardReturnHref(query.returnTo);
  const userId = await getSessionUserId();

  if (!userId) {
    const next = `/me/campaign-tracking/${encodeURIComponent(slug)}?returnTo=${encodeURIComponent(returnHref)}`;
    redirect(`/auth2?next=${encodeURIComponent(next)}`);
  }

  const campaign = await getUserTrackedCampaign(userId, slug);
  if (!campaign) notFound();

  return <SupportedCampaignDetailClient initialCampaign={campaign} returnHref={returnHref} />;
}
