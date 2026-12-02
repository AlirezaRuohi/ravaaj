import crypto from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { hasPermission, isSuperAdmin } from "@/lib/auth/admin-rbac";
import { ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED } from "@/lib/notifications/catalog";
import { persistNotificationEvent } from "@/lib/notifications/events";
import type { NotificationRecipient } from "@/lib/notifications/events";
import { enqueueMakerPublication } from "@/lib/notifications/maker-publication";

export type ReviewEntityKind = "product" | "need" | "campaign";

export const ADMIN_NOTIFICATION_PERMISSIONS: Record<string, string> = {
  "admin.user.registered": "users.view",
  "admin.content.product.submitted": "products.view",
  [ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED]: "products.approve",
  "admin.content.need.submitted": "needs.view",
  "admin.content.campaign.submitted": "campaigns.view",
  // The shared edit-review inbox currently requires products.edit_review for
  // decisions, regardless of the underlying product/need/campaign type.
  "admin.content.product.edited": "products.edit_review",
  "admin.content.need.edited": "products.edit_review",
  "admin.content.campaign.edited": "products.edit_review",
  "admin.support.needs_attention": "tickets.manage",
  "admin.finance.review_required": "payments.view",
  "admin.delivery.degraded": "system_status.view",
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function selectedAdminIds(value: unknown) {
  const settings = record(value);
  return Array.isArray(settings.adminRecipientIds)
    ? Array.from(new Set(settings.adminRecipientIds.filter((id): id is string => typeof id === "string" && Boolean(id.trim())).map((id) => id.trim())))
    : [];
}

export function adminCanReceiveNotification(
  admin: { role: string; permissions: string[] },
  eventType: string,
) {
  const permission = ADMIN_NOTIFICATION_PERMISSIONS[eventType];
  return !permission || hasPermission(admin, permission);
}

export async function resolveSelectedAdminRecipients(
  tx: Prisma.TransactionClient,
  eventType: string,
): Promise<NotificationRecipient[]> {
  const policy = await tx.notificationPolicy.findUnique({
    where: { key: `admin-recipients:${eventType}` },
    select: { settings: true },
  });
  const explicitIds = policy ? selectedAdminIds(policy.settings) : null;
  if (policy && explicitIds?.length === 0) return [];
  const admins = await tx.adminUser.findMany({
    where: {
      status: "active",
      ...(explicitIds ? { id: { in: explicitIds } } : {}),
    },
    select: { id: true, role: true, permissions: true },
  });
  return admins
    .filter((admin) => (policy ? true : isSuperAdmin(admin)))
    .filter((admin) => adminCanReceiveNotification(admin, eventType))
    .map((admin) => ({ type: "ADMIN" as const, id: admin.id }));
}

export async function resolveReviewRecipients(
  tx: Prisma.TransactionClient,
  input: { ownerUserId?: string | null; ownerWorkspaceId?: string | null },
): Promise<NotificationRecipient[]> {
  const ids = new Set<string>();
  if (input.ownerUserId) ids.add(input.ownerUserId);
  if (input.ownerWorkspaceId) {
    const [workspace, members] = await Promise.all([
      tx.workspace.findUnique({ where: { id: input.ownerWorkspaceId }, select: { createdByUserId: true } }),
      tx.workspaceMember.findMany({
        where: { workspaceId: input.ownerWorkspaceId, status: "active", role: { in: ["owner", "admin", "content"] } },
        select: { userId: true },
      }),
    ]);
    for (const member of members) ids.add(member.userId);
    if (members.length === 0 && workspace?.createdByUserId) ids.add(workspace.createdByUserId);
  }
  return Array.from(ids, (id) => ({ type: "USER" as const, id }));
}

function entityLabel(kind: ReviewEntityKind) {
  return kind === "product" ? "product" : kind === "need" ? "need" : "campaign";
}

function adminSubmittedType(kind: ReviewEntityKind) {
  return `admin.content.${entityLabel(kind)}.submitted`;
}

function userSubmittedType(kind: ReviewEntityKind, resubmitted: boolean) {
  return `content.${entityLabel(kind)}.${resubmitted ? "resubmitted" : "submitted"}`;
}

export async function persistContentSubmittedEvents(
  tx: Prisma.TransactionClient,
  input: {
    kind: ReviewEntityKind;
    entityId: string;
    entitySlug: string;
    title: string;
    ownerUserId: string | null;
    submittedByUserId: string | null;
    resubmitted?: boolean;
    reviewRound?: number;
    targetHref: string;
    adminTargetHref: string;
  },
) {
  const round = Math.max(1, input.reviewRound ?? 1);
  if (input.ownerUserId) {
    await persistNotificationEvent(tx, {
      eventKey: `content:${input.kind}:${input.entityId}:submitted:${round}:user`,
      type: userSubmittedType(input.kind, Boolean(input.resubmitted)),
      entityType: input.kind,
      entityId: input.entityId,
      entitySlug: input.entitySlug,
      ownerUserId: input.ownerUserId,
      actorUserId: input.submittedByUserId,
      payload: {
        title: input.title,
        reviewRound: round,
        targetHref: input.targetHref,
      },
      recipients: [{ type: "USER", id: input.ownerUserId }],
    });
  }

  const adminType = adminSubmittedType(input.kind);
  const adminRecipients = await resolveSelectedAdminRecipients(tx, adminType);
  await persistNotificationEvent(tx, {
    eventKey: `content:${input.kind}:${input.entityId}:submitted:${round}:admin`,
    type: adminType,
    entityType: input.kind,
    entityId: input.entityId,
    entitySlug: input.entitySlug,
    ownerUserId: input.ownerUserId,
    actorUserId: input.submittedByUserId,
    payload: {
      title: input.title,
      reviewRound: round,
      resubmitted: Boolean(input.resubmitted),
      targetHref: input.adminTargetHref,
    },
    recipients: adminRecipients,
  });
}

/**
 * Queue a durable, deduplicated-per-submission admin alert in the same
 * transaction as a newly submitted/updated content edit request.
 * Email delivery is delegated to the existing Resend notification worker.
 */
export async function persistContentEditSubmittedEvent(
  tx: Prisma.TransactionClient,
  input: {
    kind: ReviewEntityKind;
    entityId: string;
    entitySlug: string;
    title: string;
    ownerUserId: string;
    actorUserId: string;
    requestId: string;
    changedFields: string[];
  },
) {
  const eventType = `admin.content.${input.kind}.edited`;
  const recipients = await resolveSelectedAdminRecipients(tx, eventType);
  const requestTarget = `/admin/product-edits/${encodeURIComponent(input.requestId)}`;
  return persistNotificationEvent(tx, {
    eventKey: `content:${input.kind}:${input.entityId}:edit:${input.requestId}:${crypto.randomUUID()}`,
    type: eventType,
    entityType: input.kind,
    entityId: input.entityId,
    entitySlug: input.entitySlug,
    ownerUserId: input.ownerUserId,
    actorUserId: input.actorUserId,
    payload: {
      title: input.title,
      editRequestId: input.requestId,
      changedFieldCount: input.changedFields.length,
      targetHref: requestTarget,
    },
    recipients,
  });
}

export function reviewEventType(kind: ReviewEntityKind, status: string) {
  const prefix = `content.${entityLabel(kind)}`;
  if (status === "approved") return `${prefix}.review.approved`;
  if (status === "published") return `${prefix}.published`;
  if (status === "needs_changes" || status === "needs_edit") return `${prefix}.review.needs_changes`;
  if (status === "rejected") return `${prefix}.review.rejected`;
  return null;
}

export async function persistContentReviewDecision(
  tx: Prisma.TransactionClient,
  input: {
    kind: ReviewEntityKind;
    entityId: string;
    entitySlug: string;
    title: string;
    ownerUserId: string | null;
    ownerWorkspaceId?: string | null;
    actorAdminId?: string | null;
    beforeStatus: string;
    afterStatus: string;
    publicReason?: string | null;
    force?: boolean;
    publishedNow?: boolean;
    /** Emit a correction-request event without changing the publication status. */
    eventStatus?: "needs_edit";
    correctionMode?: "keep_published" | "pause_publication";
    targetHref: string;
  },
) {
  if (["approved", "published"].includes(input.afterStatus) && input.eventStatus !== "needs_edit") {
    await enqueueMakerPublication(tx, input.kind, input.entityId);
  }
  if (input.beforeStatus === input.afterStatus && !input.force) return null;
  const notificationStatus = input.publishedNow ? "published" : input.eventStatus ?? input.afterStatus;
  const type = reviewEventType(input.kind, notificationStatus);
  if (!type) return null;
  const recipients = await resolveReviewRecipients(tx, input);
  if (!recipients.length) return null;
  const priorCount = await tx.notificationEvent.count({
    where: {
      entityType: input.kind,
      entityId: input.entityId,
      type,
    },
  });
  return persistNotificationEvent(tx, {
    eventKey: `content:${input.kind}:${input.entityId}:${notificationStatus}:${priorCount + 1}`,
    type,
    entityType: input.kind,
    entityId: input.entityId,
    entitySlug: input.entitySlug,
    ownerUserId: input.ownerUserId,
    actorAdminId: input.actorAdminId ?? null,
    payload: {
      title: input.title,
      previousStatus: input.beforeStatus,
      status: input.afterStatus,
      reviewRound: priorCount + 1,
      publicReason: input.publicReason?.trim() || null,
      ...(input.correctionMode ? { correctionMode: input.correctionMode } : {}),
      targetHref: input.targetHref,
    },
    recipients,
  });
}

export async function persistSuccessfulRegistrationAdminEvent(input: {
  userId: string;
  displayName?: string | null;
  method: "email" | "phone";
  occurredAt?: Date;
}) {
  const eventType = "admin.user.registered";
  const result = await prisma.$transaction(async (tx) => {
    const recipients = await resolveSelectedAdminRecipients(tx, eventType);
    return persistNotificationEvent(tx, {
      eventKey: `user:${input.userId}:registered`,
      type: eventType,
      entityType: "user",
      entityId: input.userId,
      ownerUserId: input.userId,
      occurredAt: input.occurredAt,
      payload: {
        title: input.displayName?.trim() || "کاربر جدید",
        signupMethod: input.method,
        targetHref: `/admin/users/${encodeURIComponent(input.userId)}`,
      },
      recipients,
    });
  });
  await kickNotificationDispatch();
  return result;
}

export async function nextReviewRound(
  tx: Prisma.TransactionClient,
  kind: ReviewEntityKind,
  entityId: string,
) {
  const count = await tx.notificationEvent.count({
    where: {
      entityType: kind,
      entityId,
      type: { in: [`content.${kind}.submitted`, `content.${kind}.resubmitted`] },
    },
  });
  return count + 1;
}

export async function kickNotificationDispatch() {
  try {
    const { drainNotificationDispatch } = await import("@/lib/notifications/worker");
    await drainNotificationDispatch({ maxJobs: 8, runtimeMs: 8_000 });
  } catch (error) {
    console.error("Notification dispatch deferred to durable queue", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
