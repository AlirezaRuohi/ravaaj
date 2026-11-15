import { ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { PUBLIC_CAMPAIGN_LIFECYCLES } from "@/lib/campaign-access-policy";

/** Cache freshness is never used as an authorization/publication decision. */
export async function retainPublicDiscovery<T extends { slug: string }>(type: "product" | "need" | "campaign", items: T[]): Promise<T[]> {
  if (!items.length) return items;
  const where = { slug: { in: items.map((item) => item.slug) }, status: { in: [ReviewStatus.approved, ReviewStatus.published] } };
  const rows = type === "product"
    ? await prisma.product.findMany({ where, select: { slug: true } })
    : type === "campaign"
      ? await prisma.campaign.findMany({ where: { ...where, lifecycleStatus: { in: [...PUBLIC_CAMPAIGN_LIFECYCLES] } }, select: { slug: true } })
      : await prisma.need.findMany({ where: { ...where, contentKind: "need" }, select: { slug: true, metadata: true } });
  const visible = new Set(rows.filter((row) => {
    if (!("metadata" in row)) return true;
    const meta = row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata) ? row.metadata as Record<string, unknown> : {};
    return meta.allowPublic !== false && meta.allowPublic !== "false";
  }).map((row) => row.slug));
  return items.filter((item) => visible.has(item.slug));
}
