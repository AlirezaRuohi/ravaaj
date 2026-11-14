import { ReviewStatus } from "@prisma/client";
import { getMakerFollowNotificationPreferences } from "@/lib/account/preferences";
import { PUBLIC_CAMPAIGN_LIFECYCLES } from "@/lib/campaign-access-policy";
import { prisma } from "@/lib/db/prisma";
import { dbCreateNotification } from "@/lib/data/notifications";

const PUBLIC_REVIEW_STATUSES = [ReviewStatus.approved, ReviewStatus.published] as const;
const MAX_FOLLOWS_PER_SYNC = 200;
const MAX_EVENTS_PER_SOURCE = 250;
const MAX_NOTIFICATIONS_PER_SYNC = 200;

type FollowRow = {
  workspaceId: string;
  createdAt: Date;
  workspace: {
    displayName: string;
    slug: string;
  };
};

type FollowEvent = {
  workspaceId: string;
  occurredAt: Date;
  dedupeSuffix: string;
  type: string;
  actorName: string;
  title: string;
  body: string;
  entityType: "product" | "need" | "campaign";
  entitySlug: string;
  targetHref: string;
  enabled: boolean;
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function needIsPublic(metadata: unknown) {
  const value = record(metadata).allowPublic;
  return value !== false && value !== "false";
}

/**
 * Materializes public Maker activity into the existing Notification table.
 * Publication tables remain the source of truth, so scheduled/admin/user
 * publication paths all converge here and cannot silently miss followers.
 * Notification.dedupeKey makes repeated polling idempotent.
 */
export async function dbSyncMakerFollowNotifications(
  userId: string,
  options: { createNotification?: typeof dbCreateNotification } = {},
) {
  const createNotification = options.createNotification ?? dbCreateNotification;
  const [user, follows] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { notificationSettings: true },
    }),
    prisma.workspaceFollower.findMany({
      where: { userId },
      select: {
        workspaceId: true,
        createdAt: true,
        workspace: { select: { displayName: true, slug: true } },
      },
      orderBy: { createdAt: "desc" },
      take: MAX_FOLLOWS_PER_SYNC,
    }),
  ]);

  if (!user || follows.length === 0) return 0;

  const typedFollows = follows as FollowRow[];
  const followByWorkspace = new Map(typedFollows.map((follow) => [follow.workspaceId, follow]));
  const workspaceIds = typedFollows.map((follow) => follow.workspaceId);
  const oldestFollowAt = typedFollows.reduce(
    (oldest, follow) => follow.createdAt < oldest ? follow.createdAt : oldest,
    typedFollows[0].createdAt,
  );
  const syncCutoff = new Date();

  const [products, needs, campaigns, campaignUpdates] = await Promise.all([
    prisma.product.findMany({
      where: {
        ownerWorkspaceId: { in: workspaceIds },
        status: { in: [...PUBLIC_REVIEW_STATUSES] },
        publishedAt: { gte: oldestFollowAt, lte: syncCutoff },
      },
      select: { id: true, ownerWorkspaceId: true, slug: true, title: true, publishedAt: true },
      orderBy: { publishedAt: "desc" },
      take: MAX_EVENTS_PER_SOURCE,
    }),
    prisma.need.findMany({
      where: {
        ownerWorkspaceId: { in: workspaceIds },
        contentKind: "need",
        status: { in: [...PUBLIC_REVIEW_STATUSES] },
        publishedAt: { gte: oldestFollowAt, lte: syncCutoff },
      },
      select: { id: true, ownerWorkspaceId: true, slug: true, title: true, metadata: true, publishedAt: true },
      orderBy: { publishedAt: "desc" },
      take: MAX_EVENTS_PER_SOURCE,
    }),
    prisma.campaign.findMany({
      where: {
        ownerWorkspaceId: { in: workspaceIds },
        status: { in: [...PUBLIC_REVIEW_STATUSES] },
        lifecycleStatus: { in: [...PUBLIC_CAMPAIGN_LIFECYCLES] },
        publishedAt: { gte: oldestFollowAt, lte: syncCutoff },
      },
      select: { id: true, ownerWorkspaceId: true, slug: true, title: true, publishedAt: true },
      orderBy: { publishedAt: "desc" },
      take: MAX_EVENTS_PER_SOURCE,
    }),
    prisma.campaignUpdate.findMany({
      where: {
        publishedAt: { gte: oldestFollowAt, lte: syncCutoff },
        campaign: {
          ownerWorkspaceId: { in: workspaceIds },
          status: { in: [...PUBLIC_REVIEW_STATUSES] },
          lifecycleStatus: { in: [...PUBLIC_CAMPAIGN_LIFECYCLES] },
        },
      },
      select: {
        id: true,
        title: true,
        publishedAt: true,
        campaign: { select: { ownerWorkspaceId: true, slug: true, title: true } },
      },
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      take: MAX_EVENTS_PER_SOURCE,
    }),
  ]);

  const events: FollowEvent[] = [];

  for (const product of products) {
    if (!product.ownerWorkspaceId || !product.publishedAt) continue;
    const follow = followByWorkspace.get(product.ownerWorkspaceId);
    if (!follow || product.publishedAt < follow.createdAt) continue;
    const prefs = getMakerFollowNotificationPreferences(user.notificationSettings, product.ownerWorkspaceId);
    events.push({
      workspaceId: product.ownerWorkspaceId,
      occurredAt: product.publishedAt,
      dedupeSuffix: `product:${product.id}`,
      type: "maker_product_published",
      actorName: follow.workspace.displayName,
      title: `محصول جدید از ${follow.workspace.displayName}`,
      body: `«${product.title}» منتشر شد.`,
      entityType: "product",
      entitySlug: product.slug,
      targetHref: `/products/${encodeURIComponent(product.slug)}`,
      enabled: prefs.newProducts,
    });
  }

  for (const need of needs) {
    if (!need.ownerWorkspaceId || !need.publishedAt || !needIsPublic(need.metadata)) continue;
    const follow = followByWorkspace.get(need.ownerWorkspaceId);
    if (!follow || need.publishedAt < follow.createdAt) continue;
    const prefs = getMakerFollowNotificationPreferences(user.notificationSettings, need.ownerWorkspaceId);
    events.push({
      workspaceId: need.ownerWorkspaceId,
      occurredAt: need.publishedAt,
      dedupeSuffix: `need:${need.id}`,
      type: "maker_important_activity",
      actorName: follow.workspace.displayName,
      title: `فعالیت جدید از ${follow.workspace.displayName}`,
      body: `نیاز جدید «${need.title}» منتشر شد.`,
      entityType: "need",
      entitySlug: need.slug,
      targetHref: `/needs/${encodeURIComponent(need.slug)}`,
      enabled: prefs.importantActivity,
    });
  }

  for (const campaign of campaigns) {
    if (!campaign.ownerWorkspaceId || !campaign.publishedAt) continue;
    const follow = followByWorkspace.get(campaign.ownerWorkspaceId);
    if (!follow || campaign.publishedAt < follow.createdAt) continue;
    const prefs = getMakerFollowNotificationPreferences(user.notificationSettings, campaign.ownerWorkspaceId);
    events.push({
      workspaceId: campaign.ownerWorkspaceId,
      occurredAt: campaign.publishedAt,
      dedupeSuffix: `campaign:${campaign.id}`,
      type: "maker_campaign_started",
      actorName: follow.workspace.displayName,
      title: `همراهی جدید از ${follow.workspace.displayName}`,
      body: `«${campaign.title}» آغاز شد.`,
      entityType: "campaign",
      entitySlug: campaign.slug,
      targetHref: `/hamrahi/${encodeURIComponent(campaign.slug)}`,
      enabled: prefs.newCampaigns,
    });
  }

  for (const update of campaignUpdates) {
    const workspaceId = update.campaign.ownerWorkspaceId;
    if (!workspaceId) continue;
    const follow = followByWorkspace.get(workspaceId);
    if (!follow || update.publishedAt < follow.createdAt) continue;
    const prefs = getMakerFollowNotificationPreferences(user.notificationSettings, workspaceId);
    events.push({
      workspaceId,
      occurredAt: update.publishedAt,
      dedupeSuffix: `campaign-update:${update.id}`,
      type: "maker_campaign_update",
      actorName: follow.workspace.displayName,
      title: `آپدیت جدید از ${follow.workspace.displayName}`,
      body: `«${update.title}» برای همراهی «${update.campaign.title}» منتشر شد.`,
      entityType: "campaign",
      entitySlug: update.campaign.slug,
      targetHref: `/hamrahi/${encodeURIComponent(update.campaign.slug)}`,
      enabled: prefs.updates,
    });
  }

  const selected = events
    .filter((event) => event.enabled)
    .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime())
    .slice(-MAX_NOTIFICATIONS_PER_SYNC);

  // One indexed lookup replaces repeated event transactions/dispatch attempts
  // for every historical activity on every reconciliation.
  if (!selected.length) return 0;
  const dedupeKey = (event: FollowEvent) => `maker-follow:${userId}:${event.workspaceId}:${event.dedupeSuffix}`;
  const existing = await prisma.notificationEvent.findMany({
    where: { eventKey: { in: selected.map((event) => `legacy:${userId}:${dedupeKey(event)}`) } },
    select: { eventKey: true },
  });
  const known = new Set(existing.map((event) => event.eventKey));
  let created = 0;
  for (const event of selected) {
    if (known.has(`legacy:${userId}:${dedupeKey(event)}`)) continue;
    await createNotification({
      userId,
      type: event.type,
      actorName: event.actorName,
      title: event.title,
      body: event.body,
      entityType: event.entityType,
      entitySlug: event.entitySlug,
      targetHref: event.targetHref,
      dedupeKey: dedupeKey(event),
    });
    created++;
  }
  return created;
}
