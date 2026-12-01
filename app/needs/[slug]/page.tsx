import { Suspense } from "react";
import { RouteLoading } from "@/components/navigation/RouteLoading";
import { prisma } from "@/lib/db/prisma";
import { decodeSlug } from "@/lib/slugify";
import { getNeedViewerSignalState } from "@/lib/data/interactions";
import { notFound, redirect } from "next/navigation";
import NeedDetailsClient from "./NeedDetailsClient";
import { dbGetNeedDetailBySlug } from "@/lib/data/needs";
import { getSessionUserId } from "@/lib/auth/session";
import AnalyticsTracker from "@/components/analytics/AnalyticsTracker";

export const dynamic = "force-dynamic";

export default async function NeedPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const viewerUserId = await getSessionUserId();
  const need = await dbGetNeedDetailBySlug(slug, { viewerUserId });
  if (!need) {
    const removed = await prisma.need.findFirst({ where: { slug: decodeSlug(slug), contentKind: "need", status: "removed" }, select: { id: true } });
    if (removed) redirect(`/removed/needs/${encodeURIComponent(decodeSlug(slug))}`);
    notFound();
  }
  return (
    <Suspense fallback={<RouteLoading kind="need-detail" label="در حال بارگذاری جزئیات نیاز…" routeBoundary />}>
      <NeedPageContent need={need} viewerUserId={viewerUserId} />
    </Suspense>
  );
}

async function NeedPageContent({ need, viewerUserId }: {
  need: NonNullable<Awaited<ReturnType<typeof dbGetNeedDetailBySlug>>>;
  viewerUserId: string | null;
}) {
  const signals = viewerUserId ? await getNeedViewerSignalState(viewerUserId, need.slug) : { tester: false };
  return <><AnalyticsTracker eventType="NEED_VIEW" entityType="need" entitySlug={need.slug} /><NeedDetailsClient initialNeed={need} key={need.slug} initialViewer={{ isTester: signals.tester }} /></>;
}
