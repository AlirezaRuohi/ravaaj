import { prisma } from "@/lib/db/prisma";
import { normalizeAccountPreferences } from "@/lib/account/preferences";
import { dbCreateNotification } from "@/lib/data/notifications";

function startOfPersianWeek(now: Date) {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  // شنبه آغاز هفته است: Saturday=6 -> 0، Sunday=0 -> 1، ...
  const daysSinceSaturday = (start.getUTCDay() + 1) % 7;
  start.setUTCDate(start.getUTCDate() - daysSinceSaturday);
  return start;
}

export async function runWeeklyUserDigest(
  now = new Date(),
  options: { limit?: number; deadlineAt?: number } = {},
) {
  const limit = Math.min(300, Math.max(1, options.limit ?? 100));
  const deadlineAt = options.deadlineAt ?? Date.now() + 8_000;
  const weekStart = startOfPersianWeek(now);
  const weekKey = weekStart.toISOString().slice(0, 10);

  const users = await prisma.user.findMany({
    where: { status: "active", mergedIntoUserId: null },
    select: { id: true, notificationSettings: true },
    orderBy: { id: "asc" },
    take: limit,
  });

  let eligible = 0;
  let created = 0;
  for (const user of users) {
    if (Date.now() >= deadlineAt) break;
    const preferences = normalizeAccountPreferences(user.notificationSettings);
    if (!preferences.weeklyDigest) continue;
    eligible += 1;

    const [notificationCount, interactionCount] = await Promise.all([
      prisma.notification.count({
        where: {
          userId: user.id,
          createdAt: { gte: weekStart },
          type: { not: "weekly_digest" },
        },
      }),
      prisma.entityInteraction.count({
        where: { userId: user.id, createdAt: { gte: weekStart } },
      }),
    ]);

    if (notificationCount + interactionCount === 0) continue;
    await dbCreateNotification({
      userId: user.id,
      type: "weekly_digest",
      title: "خلاصه هفتگی رواج آماده است",
      body: `${notificationCount.toLocaleString("fa-IR")} اعلان و ${interactionCount.toLocaleString("fa-IR")} تعامل در این هفته داشتی.`,
      targetHref: "/me?view=for-me",
      dedupeKey: `weekly-digest:${weekKey}:${user.id}`,
    });
    created += 1;
  }

  return { scanned: users.length, eligible, created, weekKey };
}
