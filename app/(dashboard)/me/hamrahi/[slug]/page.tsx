import type { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { getCreatorCampaignDashboardItem } from "@/lib/data/my-campaigns";
import CampaignManagementPageClient from "./CampaignManagementPageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "مدیریت همراهی | رواج",
  description: "مدیریت جزئیات، هدیه‌ها، سفارش‌ها و مسیر ساخت همراهی در داشبورد رواج.",
  robots: { index: false, follow: false },
};

type CampaignManagementPageProps = {
  params: Promise<{ slug: string }>;
};

function safeDecodeSlug(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default async function CampaignManagementPage({ params }: CampaignManagementPageProps) {
  const { slug: encodedSlug } = await params;
  const slug = safeDecodeSlug(encodedSlug).trim();
  const userId = await getSessionUserId();

  if (!userId) {
    const nextPath = `/me/hamrahi/${encodeURIComponent(slug)}`;
    redirect(`/auth2?next=${encodeURIComponent(nextPath)}`);
  }

  const campaign = await getCreatorCampaignDashboardItem(userId, slug);
  if (!campaign) notFound();

  return <CampaignManagementPageClient initialCampaign={campaign} />;
}
