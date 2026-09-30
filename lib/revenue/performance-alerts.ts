import { Prisma, WorkspaceMemberRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { dbCreateNotification } from "@/lib/data/notifications";
import { performanceAlertMatches, type PerformanceAlertMetric, type PerformanceAlertOperator } from "@/lib/revenue/growth-policy";

type MetricRow = { validViews: bigint; outboundClicks: bigint; sessions: bigint };

const metricLabels: Record<PerformanceAlertMetric, string> = {
  valid_views: "بازدید معتبر",
  outbound_clicks: "کلیک خروجی",
  sessions: "نشست",
};

async function readMetric(productId: string, metric: PerformanceAlertMetric, from: Date, to: Date) {
  const rows = await prisma.$queryRaw<MetricRow[]>(Prisma.sql`
    SELECT
      COUNT(*) FILTER (WHERE "eventType"='view_product')::bigint AS "validViews",
      COUNT(*) FILTER (WHERE "eventType"='click_outbound_product')::bigint AS "outboundClicks",
      COUNT(DISTINCT "sessionId") FILTER (WHERE "eventType"='view_product' AND "sessionId" IS NOT NULL)::bigint AS sessions
    FROM "product_analytics_events"
    WHERE "productId"=${productId}
      AND "occurredAt">=${from}
      AND "occurredAt"<${to}
      AND "qualityStatus"='accepted'
  `);
  const row = rows[0];
  if (metric === "valid_views") return Number(row?.validViews ?? 0);
  if (metric === "outbound_clicks") return Number(row?.outboundClicks ?? 0);
  return Number(row?.sessions ?? 0);
}

function cooldownElapsed(lastTriggeredAt: Date | null, cooldownHours: number, now: Date) {
  return !lastTriggeredAt || now.getTime() - lastTriggeredAt.getTime() >= Math.max(1, cooldownHours) * 3_600_000;
}

export async function runGrowthToolsMaintenance(now = new Date(), options: { limit?: number; deadlineAt?: number } = {}) {
  let expiredOffers = 0;
  try {
    expiredOffers = (await prisma.productSpecialOffer.updateMany({
      where: { status: "active", endsAt: { lte: now } },
      data: { status: "expired" },
    })).count;
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
    if (code === "P2021" || code === "P2022") {
      return { schemaReady: false, expiredOffers: 0, evaluated: 0, triggered: 0, notifications: 0 };
    }
    throw error;
  }

  const rules = await prisma.performanceAlertRule.findMany({
    where: { status: "active" },
    include: { product: { select: { id: true, slug: true, title: true } } },
    orderBy: [{ lastEvaluatedAt: "asc" }, { createdAt: "asc" }],
    take: Math.max(1, Math.min(100, options.limit ?? 40)),
  });

  let evaluated = 0;
  let triggered = 0;
  let notifications = 0;

  for (const rule of rules) {
    if (options.deadlineAt && Date.now() >= options.deadlineAt - 500) break;
    const metric = rule.metric as PerformanceAlertMetric;
    const operator = rule.operator as PerformanceAlertOperator;
    if (!metricLabels[metric] || (operator !== "gte" && operator !== "lte")) continue;

    const from = new Date(now.getTime() - Math.max(1, rule.windowDays) * 86_400_000);
    const value = await readMetric(rule.productId, metric, from, now);
    const matches = performanceAlertMatches(operator, value, rule.threshold);
    const canTrigger = matches && cooldownElapsed(rule.lastTriggeredAt, rule.cooldownHours, now);

    await prisma.performanceAlertRule.update({
      where: { id: rule.id },
      data: { lastEvaluatedAt: now, lastValue: value, ...(canTrigger ? { lastTriggeredAt: now } : {}) },
    });
    evaluated += 1;
    if (!canTrigger) continue;
    triggered += 1;

    const recipients = await prisma.workspaceMember.findMany({
      where: {
        workspaceId: rule.workspaceId,
        status: "active",
        role: { in: [WorkspaceMemberRole.owner, WorkspaceMemberRole.admin, WorkspaceMemberRole.content] },
      },
      select: { userId: true },
      distinct: ["userId"],
    });
    const condition = operator === "gte" ? "رسیده یا بیشتر شده" : "رسیده یا کمتر شده";
    for (const recipient of recipients) {
      await dbCreateNotification({
        userId: recipient.userId,
        type: "performance_alert",
        title: `هشدار عملکرد «${rule.product.title}»`,
        body: `${metricLabels[metric]} در ${rule.windowDays.toLocaleString("fa-IR")} روز اخیر به ${value.toLocaleString("fa-IR")} ${condition} است (آستانه: ${rule.threshold.toLocaleString("fa-IR")}).`,
        entityType: "product",
        entitySlug: rule.product.slug,
        targetHref: `/me/products/${encodeURIComponent(rule.product.slug)}/growth`,
        dedupeKey: `performance-alert:${rule.id}:${Math.floor(now.getTime() / (Math.max(1, rule.cooldownHours) * 3_600_000))}`,
      });
      notifications += 1;
    }
    await prisma.analyticsEvent.create({
      data: {
        workspaceId: rule.workspaceId, eventType: "GROWTH_ALERT_TRIGGERED",
        entityType: "product", entityId: rule.product.id, entitySlug: rule.product.slug, source: "daily_maintenance",
        metadata: { ruleId: rule.id, metric, operator, threshold: rule.threshold, value, windowDays: rule.windowDays } as Prisma.InputJsonValue,
      },
    });
  }
  return { schemaReady: true, expiredOffers, evaluated, triggered, notifications };
}
