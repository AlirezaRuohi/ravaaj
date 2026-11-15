import { Prisma, type BackgroundJob } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { PUBLIC_CAMPAIGN_LIFECYCLES } from "@/lib/campaign-access-policy";
import { getMakerFollowNotificationPreferences } from "@/lib/account/preferences";
import { canonicalNotificationEventType, notificationEventDefinition } from "./catalog";

export const MAKER_PUBLICATION_JOB = "notification.maker-fanout";
export const MAKER_FANOUT_PAGE_SIZE = 100;
export type MakerPublicationKind = "product" | "need" | "campaign" | "campaign-update";
type Source = { id: string; workspaceId: string; maker: string; slug: string; title: string; occurredAt: Date; kind: MakerPublicationKind };

/** Durable outbox entry belongs to the same transaction as the publication. */
export async function enqueueMakerPublication(tx: Prisma.TransactionClient, kind: MakerPublicationKind, id: string) {
  // Approval and actual campaign publication are separate transitions.
  if (!(await publicationSource(tx, kind, id))) return null;
  const job = await tx.backgroundJob.upsert({
    where: { dedupeKey: `maker-publication:${kind}:${id}` },
    create: { type: MAKER_PUBLICATION_JOB, dedupeKey: `maker-publication:${kind}:${id}`, payload: { kind, sourceId: id }, priority: 151, maxAttempts: 5 },
    update: {},
  });
  // A publication can be withdrawn while queued, then made public again.
  // Only an empty, skipped fanout may be restarted; delivered jobs stay done.
  await tx.backgroundJob.updateMany({ where: { id: job.id, status: "completed", result: { path: ["sourceUnavailable"], equals: true } },
    data: { status: "queued", attempts: 0, finishedAt: null, result: Prisma.JsonNull, runAt: new Date() } });
  return job;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

async function publicationSource(tx: Prisma.TransactionClient, kind: MakerPublicationKind, id: string): Promise<Source | null> {
  const select = { id: true, slug: true, title: true, status: true, publishedAt: true, ownerWorkspaceId: true,
    ownerWorkspace: { select: { displayName: true } } } as const;
  if (kind === "campaign-update") {
    const update = await tx.campaignUpdate.findUnique({ where: { id }, select: { id: true, title: true, publishedAt: true, campaignId: true } });
    if (!update) return null;
    const campaign = await publicationSource(tx, "campaign", update.campaignId);
    return campaign ? { ...campaign, id: update.id, title: update.title, occurredAt: update.publishedAt, kind } : null;
  }
  const row = kind === "product" ? await tx.product.findUnique({ where: { id }, select })
    : kind === "need" ? await tx.need.findUnique({ where: { id }, select: { ...select, metadata: true, contentKind: true } })
      : await tx.campaign.findUnique({ where: { id }, select: { ...select, lifecycleStatus: true } });
  if (!row || !["approved", "published"].includes(row.status) || !row.ownerWorkspaceId || !row.ownerWorkspace || !row.publishedAt) return null;
  if ("metadata" in row && (record(row.metadata).allowPublic === false || record(row.metadata).allowPublic === "false" || !("contentKind" in row) || row.contentKind !== "need")) return null;
  if ("lifecycleStatus" in row && (typeof row.lifecycleStatus !== "string" || !(PUBLIC_CAMPAIGN_LIFECYCLES as readonly string[]).includes(row.lifecycleStatus))) return null;
  return { id: row.id, workspaceId: row.ownerWorkspaceId, maker: row.ownerWorkspace.displayName, slug: row.slug, title: row.title, occurredAt: row.publishedAt, kind };
}

export function makerPublicationCopy(source: Source, userId: string, settings: unknown) {
  const preferences = getMakerFollowNotificationPreferences(settings, source.workspaceId);
  const enabled = source.kind === "product" ? preferences.newProducts : source.kind === "need" ? preferences.importantActivity
    : source.kind === "campaign" ? preferences.newCampaigns : preferences.updates;
  if (!enabled) return null;
  const entityType = source.kind === "campaign-update" ? "campaign" : source.kind;
  const legacyType = source.kind === "product" ? "maker_product_published" : source.kind === "need" ? "maker_important_activity"
    : source.kind === "campaign" ? "maker_campaign_started" : "maker_campaign_update";
  const title = `${source.kind === "product" ? "محصول جدید" : source.kind === "need" ? "فعالیت جدید" : source.kind === "campaign" ? "همراهی جدید" : "آپدیت جدید"} از ${source.maker}`;
  return {
    eventKey: `legacy:${userId}:maker-follow:${userId}:${source.workspaceId}:${source.kind}:${source.id}`,
    type: canonicalNotificationEventType(legacyType, entityType), entityType,
    entitySlug: source.slug, ownerUserId: userId, occurredAt: source.occurredAt,
    payload: { notificationTitle: title, notificationBody: `«${source.title}» منتشر شد.`,
      actorName: source.maker, legacyType, targetHref: `/${entityType === "product" ? "products" : entityType === "need" ? "needs" : "hamrahi"}/${encodeURIComponent(source.slug)}` },
  };
}

/** Bounded bulk fanout. Cursor and deliveries commit together; retry is idempotent. */
export async function processMakerPublicationJob(job: BackgroundJob, workerId: string) {
  const payload = record(job.payload);
  const kind = payload.kind as MakerPublicationKind;
  if (!["product", "need", "campaign", "campaign-update"].includes(kind) || typeof payload.sourceId !== "string") throw new Error("invalid-maker-publication-job");
  return prisma.$transaction(async (tx) => {
    const source = await publicationSource(tx, kind, payload.sourceId as string);
    if (source && source.occurredAt > new Date()) {
      const deferred = await tx.backgroundJob.updateMany({ where: { id: job.id, status: "running", lockedBy: workerId },
        data: { status: "queued", runAt: source.occurredAt, attempts: { decrement: 1 }, lockedAt: null, lockedBy: null } });
      if (deferred.count !== 1) throw new Error("maker-publication-job-lock-lost");
      return { requeued: true };
    }
    const rows = source ? await tx.workspaceFollower.findMany({
      where: { workspaceId: source.workspaceId, createdAt: { lte: source.occurredAt },
        ...(typeof payload.cursor === "string" ? { id: { gt: payload.cursor } } : {}) },
      orderBy: { id: "asc" }, take: MAKER_FANOUT_PAGE_SIZE + 1,
      select: { id: true, userId: true, user: { select: { notificationSettings: true } } },
    }) : [];
    const page = rows.slice(0, MAKER_FANOUT_PAGE_SIZE);
    const events = source ? page.flatMap((follow) => {
      const event = makerPublicationCopy(source, follow.userId, follow.user.notificationSettings);
      return event ? [{ ...event, payload: event.payload as Prisma.InputJsonValue,
        expiresAt: new Date(source.occurredAt.getTime() + notificationEventDefinition(event.type).ttlSeconds * 1000) }] : [];
    }) : [];
    if (events.length) {
      await tx.notificationEvent.createMany({ data: events, skipDuplicates: true });
      const stored = await tx.notificationEvent.findMany({ where: { eventKey: { in: events.map((event) => event.eventKey) } }, select: { id: true, ownerUserId: true, expiresAt: true } });
      await tx.notificationDelivery.createMany({ data: stored.flatMap((event) => ["in_app", "email", "push", "sms"].map((channel) => ({
        eventId: event.id, recipientKey: `USER:${event.ownerUserId}`, recipientType: "USER", userId: event.ownerUserId,
        channel, destinationKey: channel === "push" ? "unresolved" : "primary", status: channel === "sms" ? "skipped" : "queued",
        skipReason: channel === "sms" ? "channel_disabled" : null, ttlAt: event.expiresAt,
      }))), skipDuplicates: true });
      await tx.backgroundJob.createMany({ data: stored.map((event) => ({ type: "notification.dispatch", dedupeKey: `notification:event:${event.id}`,
        payload: { eventId: event.id }, priority: 150, maxAttempts: 5 })), skipDuplicates: true });
    }
    const more = rows.length > MAKER_FANOUT_PAGE_SIZE;
    const updated = await tx.backgroundJob.updateMany({ where: { id: job.id, status: "running", lockedBy: workerId }, data: more
      ? { status: "queued", payload: { ...payload, cursor: page.at(-1)!.id } as Prisma.InputJsonValue, attempts: { decrement: 1 }, lockedAt: null, lockedBy: null, runAt: new Date() }
      : { status: "completed", finishedAt: new Date(), lockedAt: null, lockedBy: null, result: { sourceUnavailable: !source, followers: page.length, events: events.length } } });
    if (updated.count !== 1) throw new Error("maker-publication-job-lock-lost");
    return { requeued: more };
  }, { timeout: 10_000 });
}
