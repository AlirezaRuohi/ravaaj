import { prisma } from "@/lib/db/prisma";

export async function discussionLikeInfo(ids: string[], userId?: string) {
  const result = new Map(ids.map((id) => [id, { likes: 0, likedByMe: false }]));
  if (!ids.length) return result;
  const where = { entityType: "discussion", type: "like", slug: { in: ids } };
  const [counts, mine] = await Promise.all([
    prisma.entityInteraction.groupBy({ by: ["slug"], where, _count: { _all: true } }),
    userId ? prisma.entityInteraction.findMany({ where: { ...where, userId }, select: { slug: true } }) : Promise.resolve([]),
  ]);
  for (const row of counts) { const item = result.get(row.slug); if (item) item.likes = row._count._all; }
  for (const row of mine) { const item = result.get(row.slug); if (item) item.likedByMe = true; }
  return result;
}
