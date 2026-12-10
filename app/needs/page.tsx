import type { Metadata } from "next";
import { publicListingIndexMetadata } from "@/lib/seo/indexing-policy";
import NeedsListClient from "./NeedsListClient";
import { getNeedListData } from "@/lib/data/need-list";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  return publicListingIndexMetadata("/needs", await searchParams);
}

export default async function NeedsPage() {
  const data = await getNeedListData({ includeMine: true }).catch((error) => {
    console.error("[needs:page] initial server render failed", error);
    return null;
  });
  return <NeedsListClient initialNeeds={data?.needs ?? []} initialTotal={data?.pagination.total ?? 0}
    initialStatuses={data?.availableStatuses ?? []} initialDataLoaded={Boolean(data)} />;
}
