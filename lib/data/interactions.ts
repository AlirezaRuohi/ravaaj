import crypto from "node:crypto";
import { ReviewStatus } from "@prisma/client";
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
const PUBLIC_REVIEW_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];

function metadataIsPublic(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return true;
  return (value as Record<string, unknown>).allowPublic !== false;
}

export async function publicEntityExists(entityType: EntityType, rawSlug: string): Promise<boolean> {
  const slug = decodeSlug(rawSlug);
  if (!slug) return false;
  if (entityType === "need") {
    const row = await prisma.need.findUnique({ where: { slug }, select: { status: true, metadata: true } });
    return Boolean(row && PUBLIC_REVIEW_STATUSES.includes(row.status) && metadataIsPublic(row.metadata));
  }
  if (entityType === "product") {
    const row = await prisma.product.findUnique({ where: { slug }, select: { status: true } });
    return Boolean(row && PUBLIC_REVIEW_STATUSES.includes(row.status));
  }
  const row = await prisma.campaign.findUnique({ where: { slug }, select: { status: true } });
  return Boolean(row && PUBLIC_REVIEW_STATUSES.includes(row.status));
}


export type InteractionState = Record<InteractionType, boolean>;
export type InteractionCounts = Record<InteractionType, number>;

export type NeedSignalCounts = {
  support: number;
  follow: number;
  tester: number;
  willingToPay: number;
};

function emptyNeedSignalCounts(): NeedSignalCounts {
  return { support: 0, follow: 0, tester: 0, willingToPay: 0 };
}

export async function getNeedSignalCountsForSlugs(slugs: string[]): Promise<Map<string, NeedSignalCounts>> {
  const cleanSlugs = [...new Set(slugs.map((slug) => decodeSlug(slug)).filter(Boolean))];
  const result = new Map<string, NeedSignalCounts>(cleanSlugs.map((slug) => [slug, emptyNeedSignalCounts()]));
  if (!cleanSlugs.length) return result;

  const rows = await prisma.entityInteraction.groupBy({
    by: ["slug", "type"],
    where: {
      entityType: "need",
      slug: { in: cleanSlugs },
      type: { in: ["support", "follow", "tester", "willing_to_pay"] },
    },
    _count: { _all: true },
  });
  for (const row of rows) {
    const counts = result.get(String(row.slug));
    if (!counts) continue;
    const type = String(row.type);
    if (type === "support") counts.support = row._count._all;
    else if (type === "follow") counts.follow = row._count._all;
    else if (type === "tester") counts.tester = row._count._all;
    else if (type === "willing_to_pay") counts.willingToPay = row._count._all;
  }
  return result;
}

export async function getNeedSignalCounts(slug: string): Promise<NeedSignalCounts> {
  const cleanSlug = decodeSlug(slug);
  return (await getNeedSignalCountsForSlugs([cleanSlug])).get(cleanSlug) ?? emptyNeedSignalCounts();
}

export type NeedViewerSignalState = {
  tester: boolean;
  willingToPay: boolean;
};

export async function getNeedViewerSignalState(userId: string, slug: string): Promise<NeedViewerSignalState> {
  const cleanSlug = decodeSlug(slug);
  const rows = await prisma.entityInteraction.findMany({
    where: {
      userId,
      entityType: "need",
      slug: cleanSlug,
      type: { in: ["tester", "willing_to_pay"] },
    },
    select: { type: true },
  });
  const types = new Set(rows.map((row) => String(row.type)));
  return { tester: types.has("tester"), willingToPay: types.has("willing_to_pay") };
}

export async function setEntityInteractionState(
  userId: string,
  entityType: EntityType,
  slug: string,
  type: InteractionType,
  desiredState: boolean,
  requestId?: string,
  analyticsContext?: {
    sessionId?: string | null;
    anonymousId?: string | null;
    acquisitionChannel?: string | null;
    discoveryPlacement?: string | null;
  },
) {
  slug = decodeSlug(slug);
  return prisma.$transaction(async (tx) => {
    const existing = await tx.entityInteraction.findUnique({
      where: { userId_entityType_slug_type: { userId, entityType, slug, type } },
    });

    const product = entityType === "product"
      ? await tx.product.findUnique({ where: { slug }, select: { id: true } })
      : null;

    if (requestId && product) {
      const previous = await tx.productInteractionEvent.findUnique({ where: { requestId } });
      if (previous) {
        const rows = await tx.entityInteraction.groupBy({
          by: ["type"],
          where: { entityType, slug },
          _count: { _all: true },
        });
        const counts: InteractionCounts = { save: 0, support: 0, follow: 0, vote: 0 };
        for (const row of rows) {
          const interactionType = String(row.type);
          if (isInteractionType(interactionType)) counts[interactionType] = row._count._all;
        }
        return { active: existing !== null, type, counts, duplicate: true };
      }
    }

    const isActive = Boolean(existing);
    if (desiredState !== isActive) {
      if (desiredState) {
        await tx.entityInteraction.create({
          data: { userId, entityType, slug, type, productId: product?.id ?? null },
        });
      } else if (existing) {
        await tx.entityInteraction.delete({ where: { id: existing.id } });
      }

      if (product) {
        await tx.productInteractionEvent.create({
          data: {
            eventId: crypto.randomUUID(),
            requestId: requestId || crypto.randomUUID(),
            productId: product.id,
            userId,
            interactionType: type,
            transition: desiredState ? "added" : "removed",
            sessionId: analyticsContext?.sessionId?.slice(0, 96) || null,
            anonymousId: analyticsContext?.anonymousId?.slice(0, 96) || null,
            acquisitionChannel: analyticsContext?.acquisitionChannel?.slice(0, 48) || null,
            discoveryPlacement: analyticsContext?.discoveryPlacement?.slice(0, 64) || null,
          },
        });
      }
    }

    const rows = await tx.entityInteraction.groupBy({
      by: ["type"],
      where: { entityType, slug },
      _count: { _all: true },
    });
    const counts: InteractionCounts = { save: 0, support: 0, follow: 0, vote: 0 };
    for (const row of rows) {
      const interactionType = String(row.type);
      if (isInteractionType(interactionType)) counts[interactionType] = row._count._all;
    }

    if (entityType === "need") {
      await tx.need.updateMany({ where: { slug }, data: { wantsCount: counts.support, followerCount: counts.follow } });
    } else if (entityType === "product") {
      await tx.product.updateMany({ where: { slug }, data: { saveCount: counts.save, followCount: counts.follow } });
    }

    return { active: desiredState, type, counts, duplicate: false };
  });
}

/** @deprecated New callers should send desiredState and requestId. */
export async function toggleEntityInteraction(
  userId: string,
  entityType: EntityType,
  slug: string,
  type: InteractionType,
) {
  slug = decodeSlug(slug);
  const existing = await prisma.entityInteraction.findUnique({
    where: { userId_entityType_slug_type: { userId, entityType, slug, type } },
    select: { id: true },
  });
  return setEntityInteractionState(userId, entityType, slug, type, !existing);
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
    const interactionType = String(r.type);
    const rowSlug = String(r.slug);
    if (result[rowSlug] && isInteractionType(interactionType)) result[rowSlug][interactionType] = true;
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
    const interactionType = String(r.type);
    if (isInteractionType(interactionType)) counts[interactionType] = r._count._all;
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
    const interactionType = String(r.type);
    if (card && isInteractionType(interactionType)) grouped[interactionType].push(card);
  }
  return grouped;
}
