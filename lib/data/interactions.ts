import { prisma } from "@/lib/db/prisma";
import { decodeSlug } from "@/lib/slugify";

// Generic save / support / follow / vote across products, needs and campaigns.
export const INTERACTION_TYPES = ["save", "support", "follow", "vote"] as const;
export type InteractionType = (typeof INTERACTION_TYPES)[number];

export const ENTITY_TYPES = ["product", "need", "campaign"] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

export function isInteractionType(v: unknown): v is InteractionType {
  return typeof v === "string" && (INTERACTION_TYPES as readonly string[]).includes(v);
}
export function isEntityType(v: unknown): v is EntityType {
  return typeof v === "string" && (ENTITY_TYPES as readonly string[]).includes(v);
}

export type InteractionState = Record<InteractionType, boolean>;
export type InteractionCounts = Record<InteractionType, number>;

export async function toggleEntityInteraction(
  userId: string,
  entityType: EntityType,
  slug: string,
  type: InteractionType,
) {
  slug = decodeSlug(slug);
  const existing = await prisma.entityInteraction.findFirst({ where: { userId, entityType, slug, type } });
  if (existing) {
    await prisma.entityInteraction.delete({ where: { id: existing.id } });
    return { active: false as const, type };
  }
  await prisma.entityInteraction.create({ data: { userId, entityType, slug, type } });
  return { active: true as const, type };
}

export async function getEntityState(userId: string, entityType: EntityType, slug: string): Promise<InteractionState> {
  slug = decodeSlug(slug);
  const rows = await prisma.entityInteraction.findMany({ where: { userId, entityType, slug }, select: { type: true } });
  const set = new Set(rows.map((r) => r.type));
  return { save: set.has("save"), support: set.has("support"), follow: set.has("follow"), vote: set.has("vote") };
}

// وضعیت تعامل کاربر برای چند slug در یک کوئری (برای seed سمت‌سرور و حذف flash)
export async function getEntityStatesForSlugs(
  userId: string,
  entityType: EntityType,
  slugs: string[],
): Promise<Record<string, InteractionState>> {
  const result: Record<string, InteractionState> = {};
  for (const s of slugs) result[s] = { save: false, support: false, follow: false, vote: false };
  if (slugs.length === 0) return result;
  const rows = await prisma.entityInteraction.findMany({
    where: { userId, entityType, slug: { in: slugs } },
    select: { slug: true, type: true },
  });
  for (const r of rows) {
    if (result[r.slug] && isInteractionType(r.type)) result[r.slug][r.type] = true;
  }
  return result;
}

export async function getEntityCounts(entityType: EntityType, slug: string): Promise<InteractionCounts> {
  slug = decodeSlug(slug);
  const rows = await prisma.entityInteraction.groupBy({
    by: ["type"],
    where: { entityType, slug },
    _count: { _all: true },
  });
  const counts: InteractionCounts = { save: 0, support: 0, follow: 0, vote: 0 };
  for (const r of rows) {
    if (isInteractionType(r.type)) counts[r.type] = r._count._all;
  }
  return counts;
}

export type InteractionCard = {
  entityType: EntityType;
  slug: string;
  title: string;
  subtitle: string | null;
  category: string | null;
  cover: string | null;
};

export async function listUserInteractions(userId: string) {
  const rows = await prisma.entityInteraction.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });

  const slugsByType = (t: EntityType) => [...new Set(rows.filter((r) => r.entityType === t).map((r) => r.slug))];
  const [products, needs, campaigns] = await Promise.all([
    prisma.product.findMany({ where: { slug: { in: slugsByType("product") } }, select: { slug: true, title: true, tagline: true, category: true, coverImage: true } }),
    prisma.need.findMany({ where: { slug: { in: slugsByType("need") } }, select: { slug: true, title: true, description: true, category: true } }),
    prisma.campaign.findMany({ where: { slug: { in: slugsByType("campaign") } }, select: { slug: true, title: true, summary: true, metadata: true } }),
  ]);

  const lookup = new Map<string, InteractionCard>();
  for (const p of products) lookup.set(`product:${p.slug}`, { entityType: "product", slug: p.slug, title: p.title, subtitle: p.tagline, category: p.category, cover: p.coverImage });
  for (const n of needs) lookup.set(`need:${n.slug}`, { entityType: "need", slug: n.slug, title: n.title, subtitle: n.description, category: n.category, cover: null });
  for (const c of campaigns) {
    const meta = (c.metadata ?? {}) as { image?: string };
    lookup.set(`campaign:${c.slug}`, { entityType: "campaign", slug: c.slug, title: c.title, subtitle: c.summary, category: "همراهی", cover: meta.image ?? null });
  }

  const grouped: Record<InteractionType, InteractionCard[]> = { save: [], support: [], follow: [], vote: [] };
  for (const r of rows) {
    const card = lookup.get(`${r.entityType}:${r.slug}`);
    if (card && isInteractionType(r.type)) grouped[r.type].push(card);
  }
  return grouped;
}
