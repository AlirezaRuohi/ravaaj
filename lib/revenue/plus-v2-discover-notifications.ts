import { prisma } from "@/lib/db/prisma";
import { SubscriptionStatus } from "@prisma/client";
import { discoverV2Enabled, normalizeDiscoverCategories } from "@/lib/revenue/plus-v2-discover";

export function discoverNotificationNextCursor(lastProcessed: string | null, pageCount: number, pageSize: number, interrupted: boolean) {
  return interrupted || pageCount >= pageSize ? lastProcessed : null;
}

export async function runDiscoverMatchNotifications(input: {
  cursor?: string | null;
  now?: Date;
  maxUsers?: number;
  deadlineAt?: number;
}) {
  if (!discoverV2Enabled()) return { scanned: 0, created: 0, cursor: input.cursor ?? null, skipped: true };
  const now = input.now ?? new Date();
  const pageSize = Math.min(Math.max(input.maxUsers ?? 20, 1), 100);
  const preferences = await prisma.plusV2DiscoverPreference.findMany({
    where: { notificationsOptIn: true, ...(input.cursor ? { userId: { gt: input.cursor } } : {}) },
    orderBy: { userId: "asc" },
    take: pageSize,
    select: { userId: true, categories: true, budgetMin: true, budgetMax: true },
  });
  let created = 0, scanned = 0, cursor = input.cursor ?? null, interrupted = false;
  for (const pref of preferences) {
    if (input.deadlineAt && Date.now() >= input.deadlineAt - 700) {
      interrupted = true;
      break;
    }
    const [grants, channels] = await Promise.all([
      prisma.plusV2Subscription.count({
        where: { ownerUserId: pref.userId, planKey: { in: ["discover", "peak"] },
          status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
          currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now } },
      }),
      prisma.notificationPreference.findUnique({ where: { userId: pref.userId }, select: { settings: true } }),
    ]);
    cursor = pref.userId;
    scanned++;
    if (!grants) continue;
    const settings = channels?.settings && typeof channels.settings === "object" && !Array.isArray(channels.settings)
      ? channels.settings as Record<string, unknown> : null;
    const channelSettings = settings?.channels && typeof settings.channels === "object" && !Array.isArray(settings.channels)
      ? settings.channels as Record<string, unknown> : null;
    if (channelSettings?.in_app === false) continue;
    const categories = normalizeDiscoverCategories(pref.categories);
    if (!categories.length) continue;
    const recent = await prisma.product.findMany({
      where: { status: "published", category: { in: categories },
        publishedAt: { gte: new Date(now.getTime() - 3 * 86_400_000), lte: now },
        ...(pref.budgetMin !== null || pref.budgetMax !== null ? { priceAmount: {
          ...(pref.budgetMin !== null ? { gte: pref.budgetMin } : {}),
          ...(pref.budgetMax !== null ? { lte: pref.budgetMax } : {}),
        } } : {}) },
      select: { id: true, slug: true, title: true },
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }], take: 5,
    });
    if (recent.length) {
      const inserted = await prisma.notification.createMany({
        data: recent.map((product) => ({
          userId: pref.userId, type: "product",
          title: "محصول متناسب با علاقه تو منتشر شد",
          body: product.title.slice(0, 180), entityType: "product",
          entitySlug: product.slug,
          targetHref: `/products/${encodeURIComponent(product.slug)}`,
          dedupeKey: `plusv2:discover:${pref.userId}:${product.id}`,
        })),
        skipDuplicates: true,
      });
      created += inserted.count;
    }
  }
  return { scanned, created, cursor: discoverNotificationNextCursor(cursor, preferences.length, pageSize, interrupted) };
}
