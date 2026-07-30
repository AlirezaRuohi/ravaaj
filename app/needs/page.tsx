import NeedsListClient, { type ApiNeed } from "./NeedsListClient";
import { dbListNeeds, deriveNeedSolutionStatuses } from "@/lib/data/needs";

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
    const solutionStatuses = await deriveNeedSolutionStatuses(rows).catch(() => new Map());

    return rows.map((need) => {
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
        visibility: "public",
        createdAt: need.createdAt.toISOString(),
      };
    });
  } catch (error) {
    console.error("[needs:page] initial server render failed", error);
    return [];
  }
}

export default async function NeedsPage() {
  const initialNeeds = await getInitialNeeds();
  return <NeedsListClient initialNeeds={initialNeeds} />;
}
