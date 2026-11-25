import { Suspense } from "react";
import { RouteLoading } from "@/components/navigation/RouteLoading";
import NeedsListClient from "./NeedsListClient";
import { getNeedListData } from "@/lib/data/need-list";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function NeedsPageContent() {
  const data = await getNeedListData({ includeMine: true }).catch((error) => {
    console.error("[needs:page] initial server render failed", error);
    return null;
  });
  return <NeedsListClient initialNeeds={data?.needs ?? []} initialTotal={data?.pagination.total ?? 0}
    initialStatuses={data?.availableStatuses ?? []} initialDataLoaded={Boolean(data)} />;
}

export default function NeedsPage() {
  return (
    <Suspense fallback={<RouteLoading kind="list" label="در حال بارگذاری نیازها…" />}>
      <NeedsPageContent />
    </Suspense>
  );
}
