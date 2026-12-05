import { Prisma } from "@prisma/client";
import { appendAdminAudit, type AdminAuditContext } from "@/lib/admin/audit-service";
import { INTERACTION_TYPES, isInteractionType } from "@/lib/data/interactions";
import { prisma } from "@/lib/db/prisma";

export const engagementLabels = {
  vote: "رأی",
  support: "حمایت",
  save: "ذخیره",
  follow: "دنبال‌کردن",
  reaction: "واکنش سریع",
  discussion_like: "لایک گفت‌وگو",
  discussion: "گفت‌وگو",
  discussion_reply: "پاسخ",
} as const;

export type EngagementKind = keyof typeof engagementLabels;
export function isEngagementKind(value: unknown): value is EngagementKind {
  return typeof value === "string" && Object.hasOwn(engagementLabels, value);
}

const USER = { select: { id: true, name: true, username: true, status: true } } as const;
const PAGE_SIZE = 25;
const discussionLike = { entityType: "discussion", type: "like" } as const;

type ProductScope = { id: string; slug: string };
type UserLabel = { id: string; name: string | null; username: string | null; status: string };
type Item = {
  id: string;
  user: UserLabel | null;
  createdAt: Date;
  detail?: string;
  discussionId?: string;
};

function productInteractionScope(product: ProductScope) {
  return {
    entityType: "product",
    OR: [{ productId: product.id }, { productId: null, slug: product.slug }],
  };
}

export async function readProductEngagement(product: ProductScope, kind: EngagementKind, page: number, userId?: string) {
  const pagination = { skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE + 1 };
  const orderBy = [{ createdAt: "desc" }, { id: "desc" }] satisfies Prisma.EntityInteractionOrderByWithRelationInput[];
  const base = { id: true, createdAt: true, user: USER } as const;
  let items: Item[];
  if (isInteractionType(kind)) {
    items = await prisma.entityInteraction.findMany({
      where: { ...productInteractionScope(product), type: kind, userId },
      select: base, orderBy, ...pagination,
    });
  } else if (kind === "reaction") {
    const rows = await prisma.reaction.findMany({
      where: { productId: product.id, userId },
      select: { ...base, reactionType: true }, orderBy, ...pagination,
    });
    items = rows.map((row) => ({ ...row, detail: row.reactionType }));
  } else if (kind === "discussion") {
    const rows = await prisma.discussion.findMany({
      where: { productId: product.id, deletedAt: null, userId },
      select: { ...base, question: true }, orderBy, ...pagination,
    });
    items = rows.map((row) => ({ ...row, detail: row.question, discussionId: row.id }));
  } else if (kind === "discussion_reply") {
    const rows = await prisma.discussionReply.findMany({
      where: { discussion: { productId: product.id }, userId },
      select: { ...base, text: true, discussionId: true }, orderBy, ...pagination,
    });
    items = rows.map((row) => ({ ...row, detail: row.text }));
  } else {
    const rows = await prisma.$queryRaw<Array<{
      id: string;
      createdAt: Date;
      userId: string;
      name: string | null;
      username: string | null;
      status: string;
      discussionId: string;
    }>>`
      SELECT i.id, i."createdAt", i."userId", u.name, u.username, u.status, d.id AS "discussionId"
      FROM "discussions" d
      JOIN "entity_interactions" i ON i.slug = d.id AND i."entityType" = 'discussion' AND i.type = 'like'
      JOIN "users" u ON u.id = i."userId"
      WHERE d."productId" = ${product.id} AND d."deletedAt" IS NULL
        ${userId ? Prisma.sql`AND i."userId" = ${userId}` : Prisma.empty}
      ORDER BY i."createdAt" DESC, i.id DESC LIMIT ${pagination.take} OFFSET ${pagination.skip}
    `;
    items = rows.map((row) => ({
      id: row.id, createdAt: row.createdAt, discussionId: row.discussionId,
      user: { id: row.userId, name: row.name, username: row.username, status: row.status },
    }));
  }
  return { items: items.slice(0, PAGE_SIZE), hasNextPage: items.length > PAGE_SIZE };
}

async function removeItem(tx: Prisma.TransactionClient, product: ProductScope, kind: EngagementKind, id: string) {
  if (isInteractionType(kind)) {
    const where = { ...productInteractionScope(product), type: kind, id };
    const item = await tx.entityInteraction.findFirst({ where, select: { userId: true, id: true } });
    if (!item) return null;
    // Match the lock used by the public add/remove path.
    const lockKey = `product-interaction:${product.id}:${item.userId}:${kind}`;
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${lockKey}))`;
    const deleted = await tx.entityInteraction.deleteMany({ where });
    if (!deleted.count) return null;
    if (kind === "save" || kind === "follow") {
      await tx.$queryRaw`SELECT id FROM "products" WHERE id = ${product.id} FOR NO KEY UPDATE`;
      const counts = await tx.entityInteraction.groupBy({
        by: ["type"], where: { ...productInteractionScope(product), type: { in: ["save", "follow"] } },
        _count: { _all: true },
      });
      const save = counts.find((row) => row.type === "save")?._count._all ?? 0;
      const follow = counts.find((row) => row.type === "follow")?._count._all ?? 0;
      await tx.$executeRaw`UPDATE "products" SET "saveCount" = ${save}, "followCount" = ${follow} WHERE id = ${product.id}`;
    }
    return item;
  }
  if (kind === "reaction") {
    const rows = await tx.$queryRaw<Array<{ userId: string; reactionType: string }>>`
      DELETE FROM "reactions" WHERE id = ${id} AND "productId" = ${product.id}
      RETURNING "userId", "reactionType"
    `;
    if (!rows.length) return null;
    await tx.$executeRaw`UPDATE "products" SET "reactionCount" = greatest("reactionCount" - 1, 0) WHERE id = ${product.id}`;
    return rows[0];
  }
  if (kind === "discussion_like") {
    const rows = await tx.$queryRaw<Array<{ userId: string; discussionId: string }>>`
      DELETE FROM "entity_interactions" i USING "discussions" d
      WHERE i.id = ${id} AND i."entityType" = 'discussion' AND i.type = 'like'
        AND i.slug = d.id AND d."productId" = ${product.id}
      RETURNING i."userId", d.id AS "discussionId"
    `;
    return rows[0] ?? null;
  }
  if (kind === "discussion_reply") {
    const rows = await tx.$queryRaw<Array<{ userId: string | null; discussionId: string }>>`
      DELETE FROM "discussion_replies" r USING "discussions" d
      WHERE r.id = ${id} AND r."discussionId" = d.id AND d."productId" = ${product.id}
      RETURNING r."userId", r."discussionId"
    `;
    return rows[0] ?? null;
  }
  const rows = await tx.$queryRaw<Array<{ userId: string | null; discussionId: string }>>`
    UPDATE "discussions"
    SET question = 'این گفت‌وگو توسط مدیر حذف شده است.', "moderationStatus" = 'removed', "deletedAt" = CURRENT_TIMESTAMP
    WHERE id = ${id} AND "productId" = ${product.id} AND "deletedAt" IS NULL
    RETURNING "userId", id AS "discussionId"
  `;
  if (!rows.length) return null;
  await tx.entityInteraction.deleteMany({ where: { ...discussionLike, slug: id } });
  return rows[0];
}

export async function moderateProductEngagement(
  productId: string,
  kind: EngagementKind,
  interactionId: string,
  reason: string,
  audit: AdminAuditContext,
) {
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id: productId },
      select: { id: true, slug: true },
    });
    if (!product) return false;
    const item = await removeItem(tx, product, kind, interactionId);
    if (!item) return false;
    await appendAdminAudit(tx, audit, {
      actionType: "product_engagement_removed",
      targetEntity: "products",
      targetId: productId,
      before: { ...item, interactionId, kind },
      after: { interactionId, kind, status: "removed" },
      reason,
    });
    return true;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export async function countProductEngagement(product: ProductScope) {
  const rows = await prisma.entityInteraction.groupBy({
    by: ["type"],
    where: { ...productInteractionScope(product), type: { in: [...INTERACTION_TYPES] } },
    _count: { _all: true },
  });
  return rows.reduce<Record<string, number>>((counts, row) => {
    counts[row.type] = row._count._all;
    return counts;
  }, {});
}
