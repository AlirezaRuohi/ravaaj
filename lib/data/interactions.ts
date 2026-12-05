import crypto from "node:crypto";
import { Prisma, ReviewStatus } from "@prisma/client";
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
  const visibility = (value as Record<string, unknown>).allowPublic;
  return visibility !== false && visibility !== "false";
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
    const product =
      entityType === "product"
        ? await tx.product.findUnique({ where: { slug }, select: { id: true } })
        : null;

    if (product) {
      const lockKey = `product-interaction:${product.id}:${userId}:${type}`;
      await tx.$queryRaw<Array<{ locked: number }>>(Prisma.sql`
        SELECT 1::int AS "locked"
        FROM pg_advisory_xact_lock(hashtext(${lockKey}))
      `);
    }

    const activeWhere = product
      ? {
          userId,
          entityType: "product",
          type,
          OR: [{ productId: product.id }, { productId: null, slug }],
        }
      : { userId, entityType, slug, type };

    const countWhere = product
      ? {
          entityType: "product",
          OR: [{ productId: product.id }, { productId: null, slug }],
        }
      : { entityType, slug };

    const readCounts = async () => {
      const rows = await tx.entityInteraction.groupBy({
        by: ["type"],
        where: countWhere,
        _count: { _all: true },
      });
      const counts: InteractionCounts = { save: 0, support: 0, follow: 0, vote: 0 };
      for (const row of rows) {
        const interactionType = String(row.type);
        if (isInteractionType(interactionType)) counts[interactionType] = row._count._all;
      }
      return counts;
    };

    if (requestId && product) {
      const previous = await tx.productInteractionEvent.findUnique({ where: { requestId } });
      if (previous) {
        const metadata =
          previous.metadata && typeof previous.metadata === "object" && !Array.isArray(previous.metadata)
            ? previous.metadata as Record<string, unknown>
            : {};
        const recordedDesiredState =
          typeof metadata.desiredState === "boolean"
            ? metadata.desiredState
            : previous.transition === "added"
              ? true
              : previous.transition === "removed"
                ? false
                : null;
        if (
          previous.productId !== product.id ||
          previous.userId !== userId ||
          previous.interactionType !== type ||
          recordedDesiredState !== desiredState
        ) {
          throw new Error("PRODUCT_INTERACTION_REQUEST_ID_CONFLICT");
        }
        const currentActive = Boolean(await tx.entityInteraction.findFirst({
          where: activeWhere,
          select: { id: true },
        }));
        return {
          productId: product.id,
          active: currentActive,
          type,
          counts: await readCounts(),
          duplicate: true,
          requestId: previous.requestId,
        };
      }
    }

    let existing = await tx.entityInteraction.findFirst({ where: activeWhere });
    if (existing && product && existing.productId !== product.id) {
      existing = await tx.entityInteraction.update({
        where: { id: existing.id },
        data: { productId: product.id, slug },
      });
    }

    let changed = false;
    if (desiredState && !existing) {
      if (product) {
        const result = await tx.entityInteraction.createMany({
          data: [{ userId, entityType: "product", slug, type, productId: product.id }],
          skipDuplicates: true,
        });
        changed = result.count > 0;
      } else {
        await tx.entityInteraction.create({
          data: { userId, entityType, slug, type },
        });
        changed = true;
      }
    } else if (!desiredState && existing) {
      if (product) {
        const result = await tx.entityInteraction.deleteMany({ where: activeWhere });
        changed = result.count > 0;
      } else {
        await tx.entityInteraction.delete({ where: { id: existing.id } });
        changed = true;
      }
    }

    if (product && (changed || requestId)) {
      await tx.productInteractionEvent.create({
        data: {
          eventId: crypto.randomUUID(),
          requestId: requestId || crypto.randomUUID(),
          productId: product.id,
          userId,
          interactionType: type,
          transition: changed ? (desiredState ? "added" : "removed") : "unchanged",
          sessionId: analyticsContext?.sessionId?.slice(0, 96) || null,
          anonymousId: analyticsContext?.anonymousId?.slice(0, 96) || null,
          acquisitionChannel: analyticsContext?.acquisitionChannel?.slice(0, 48) || null,
          discoveryPlacement: analyticsContext?.discoveryPlacement?.slice(0, 64) || null,
          metadata: {
            desiredState,
            stateAfter: desiredState,
            receiptOnly: !changed,
          },
        },
      });
    }

    // Serialize product snapshots across distinct users before reading their settled counts.
    if (product) {
      await tx.$queryRaw`SELECT id FROM "products" WHERE id = ${product.id} FOR NO KEY UPDATE`;
    }
    const counts = await readCounts();

    if (entityType === "need") {
      await tx.need.updateMany({
        where: { slug },
        data: { wantsCount: counts.support, followerCount: counts.follow },
      });
    } else if (product) {
      // Engagement counters are compatibility snapshots, not content edits.
      // Raw SQL deliberately avoids Prisma's @updatedAt mutation so analytics
      // activity cannot masquerade as "last content edit" in the admin list.
      await tx.$executeRaw(Prisma.sql`
        UPDATE "products"
        SET "saveCount"=${counts.save}, "followCount"=${counts.follow}
        WHERE "id"=${product.id}
      `);
    }

    const finalActive = Boolean(await tx.entityInteraction.findFirst({
      where: activeWhere,
      select: { id: true },
    }));

    return {
      productId: product?.id ?? null,
      active: finalActive,
      type,
      counts,
      duplicate: !changed && finalActive === desiredState,
      requestId: requestId ?? null,
    };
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

/** Bounded, public-only snapshots; session and viewer state stay request-scoped. */
export async function getPublicEntityInteractionBatch(entityType: EntityType, rawSlugs: string[], userId: string | null) {
  if (rawSlugs.length > 40) throw new Error("Interaction batch too large");
  const slugs = [...new Set(rawSlugs.map(decodeSlug).filter(Boolean))];
  let publicSlugs: string[];
  if (entityType === "product") {
    publicSlugs = (await prisma.product.findMany({ where: { slug: { in: slugs }, status: { in: PUBLIC_REVIEW_STATUSES } }, select: { slug: true } })).map((row) => row.slug);
  } else if (entityType === "need") {
    publicSlugs = (await prisma.need.findMany({ where: { slug: { in: slugs }, status: { in: PUBLIC_REVIEW_STATUSES } }, select: { slug: true, metadata: true } })).filter((row) => metadataIsPublic(row.metadata)).map((row) => row.slug);
  } else {
    publicSlugs = (await prisma.campaign.findMany({ where: { slug: { in: slugs }, status: { in: PUBLIC_REVIEW_STATUSES } }, select: { slug: true } })).map((row) => row.slug);
  }
  if (!publicSlugs.length) return {};
  const [counts, states] = await Promise.all([
    prisma.entityInteraction.groupBy({ by: ["slug", "type"], where: { entityType, slug: { in: publicSlugs } }, _count: { _all: true } }),
    userId ? getEntityStatesForSlugs(userId, entityType, publicSlugs) : Promise.resolve({} as Record<string, InteractionState>),
  ]);
  const result: Record<string, { state: InteractionState; counts: InteractionCounts }> = Object.create(null);
  for (const slug of publicSlugs) result[slug] = {
    state: states[slug] ?? { save: false, support: false, follow: false, vote: false },
    counts: { save: 0, support: 0, follow: 0, vote: 0 },
  };
  for (const row of counts) {
    if (result[row.slug] && isInteractionType(row.type)) result[row.slug].counts[row.type] = row._count._all;
  }
  // Preserve input spelling for encoded Persian slugs while querying normalized slugs.
  return Object.fromEntries(rawSlugs.flatMap((raw) => { const value = result[decodeSlug(raw)]; return value ? [[raw, value]] : []; }));
}
