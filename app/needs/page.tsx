import NeedsListClient, { type ApiNeed } from "./NeedsListClient";
import { dbListNeeds, deriveNeedSolutionStatuses } from "@/lib/data/needs";
import { resolvePublisherIdentities, toPublicPublisherSummary } from "@/lib/public-profiles/publisher-identity";
import { readPreviewPublicMirror } from "@/lib/data/preview-public-mirror";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

async function getInitialNeeds(): Promise<ApiNeed[]> {
  try {
    const rows = await dbListNeeds();
    const [solutionStatuses, publishers] = await Promise.all([
      deriveNeedSolutionStatuses(rows).catch(() => new Map()),
      resolvePublisherIdentities(
        rows.map((need) => need.ownerWorkspaceId).filter((id): id is string => Boolean(id)),
      ).catch(() => new Map()),
    ]);

    const local = rows.map((need) => {
      const metadata = asRecord(need.metadata);
      const solutionStatus = solutionStatuses.get(need.slug) ?? "بدون راه‌حل";
      const cover = text(metadata.coverImage) || text(metadata.cover) || text(metadata.image) || null;
      const summary = text(metadata.summary) || text(metadata.subtitle) || null;

      return {
        slug: need.slug,
        title: need.title,
        description: need.description,
        summary,
        category: need.category ?? null,
        cover,
        supportCount: need.wantsCount,
        readyCount: need.testersCount,
        collectedAmount: need.collectedAmount,
        rank: null,
        rankScore: 0,
        hasSolution: solutionStatus !== "بدون راه‌حل",
        hasRelatedProduct: solutionStatus === "محصول مرتبط دارد",
        solutionStatus,
        supported: false,
        loggedIn: false,
        reviewStatus: need.status,
        isOwner: false,
        visibility: "public" as const,
        createdAt: need.createdAt.toISOString(),
        publisher: need.ownerWorkspaceId && publishers.get(need.ownerWorkspaceId)
          ? toPublicPublisherSummary(publishers.get(need.ownerWorkspaceId)!)
          : null,
      };
    });
    const snapshot = await readPreviewPublicMirror<{ needs: ApiNeed[] }>("needs");
    return [...local, ...(snapshot?.needs ?? []).filter((item) => item.visibility === "public"
      && !local.some((entry) => entry.slug === item.slug))];
  } catch (error) {
    console.error("[needs:page] initial server render failed", error);
    return [];
  }
}

export default async function NeedsPage() {
  const initialNeeds = await getInitialNeeds();
  return <NeedsListClient initialNeeds={initialNeeds} />;
}
