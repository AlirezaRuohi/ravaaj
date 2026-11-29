import { Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { resolveSelectedAdminRecipients } from "@/lib/notifications/business-events";
import { ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED } from "@/lib/notifications/catalog";
import { persistNotificationEvent } from "@/lib/notifications/events";
import { decodeSlug } from "@/lib/slugify";

export type DraftPublicationChoice = "allowed" | "declined";
type ConsentRequest = {
  requestId: string;
  version: string;
  ownerUserId: string;
  state: "pending" | DraftPublicationChoice;
};
type Db = Pick<Prisma.TransactionClient, "adminRecord" | "user" | "workspaceMember">;
type DraftOwnership = { creatorId: string | null; ownerWorkspaceId: string | null };
const activeOwner = { status: "active", mergedIntoUserId: null } as const;

export function draftPublicationKey(productId: string) {
  return { entity: "productDraftApproval", recordId: productId };
}

export function draftPublicationEventKey(requestId: string) {
  return "product:draft-publication:" + requestId;
}

export function draftPublicationHref(slug: string, requestId: string) {
  return "/me/products/" + encodeURIComponent(slug) + "/publication-consent?request=" + encodeURIComponent(requestId);
}

export function isDraftPublicationRequestId(id: unknown): id is string {
  return typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

export async function readDraftPublicationRequest(db: Pick<Db, "adminRecord">, productId: string) {
  const row = await db.adminRecord.findUnique({
    where: { entity_recordId: draftPublicationKey(productId) },
    select: { data: true },
  });
  const data = row?.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const { requestId, version, ownerUserId, state } = data;
  if (!isDraftPublicationRequestId(requestId) || typeof version !== "string" || typeof ownerUserId !== "string"
    || (state !== "pending" && state !== "allowed" && state !== "declined")) return null;
  return { requestId, version, ownerUserId, state } satisfies ConsentRequest;
}

export async function findDraftPublicationOwner(db: Db, product: DraftOwnership, recipientId?: string) {
  if (!product.ownerWorkspaceId) {
    if (!product.creatorId || (recipientId !== undefined && recipientId !== product.creatorId)) return null;
    return db.user.findFirst({ where: { id: product.creatorId, ...activeOwner }, select: { id: true } });
  }

  const where: Prisma.WorkspaceMemberWhereInput = {
    workspaceId: product.ownerWorkspaceId, status: "active", role: "owner",
    workspace: { status: "active" }, user: activeOwner,
  };
  const preferredId = recipientId ?? product.creatorId;
  if (preferredId) {
    const preferred = await db.workspaceMember.findFirst({
      where: { ...where, userId: preferredId }, select: { userId: true },
    });
    if (preferred) return { id: preferred.userId };
    if (recipientId !== undefined) return null;
  }
  const member = await db.workspaceMember.findFirst({
    where, orderBy: { userId: "asc" }, select: { userId: true },
  });
  return member ? { id: member.userId } : null;
}

export async function lockDraftVersion(tx: Prisma.TransactionClient, product: { id: string; updatedAt: Date }) {
  // Prisma stores this timestamp without a time zone, using UTC wall time.
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM products
    WHERE id = ${product.id} AND status = 'draft'
      AND "updatedAt" = (${product.updatedAt.toISOString()}::timestamptz AT TIME ZONE 'UTC')
    FOR UPDATE
  `;
  return rows.length === 1;
}

const consentProductSelect = {
  id: true, slug: true, title: true, tagline: true, description: true, demoUrl: true,
  status: true, updatedAt: true, creatorId: true, ownerWorkspaceId: true,
} satisfies Prisma.ProductSelect;

async function consentProduct(db: Pick<Prisma.TransactionClient, "product">, slug: string) {
  return db.product.findUnique({ where: { slug: decodeSlug(slug) }, select: consentProductSelect });
}

function matchesRequest(request: ConsentRequest | null, requestId: string, userId: string): request is ConsentRequest {
  return request?.requestId === requestId && request.ownerUserId === userId;
}

export async function getDraftPublicationForOwner(slug: string, requestId: string, userId: string) {
  const product = await consentProduct(prisma, slug);
  if (!product || product.status !== ReviewStatus.draft) return null;
  const request = await readDraftPublicationRequest(prisma, product.id);
  if (!matchesRequest(request, requestId, userId) || request.version !== product.updatedAt.toISOString()
    || !await findDraftPublicationOwner(prisma, product, userId)) return null;
  return { title: product.title, tagline: product.tagline, description: product.description, demoUrl: product.demoUrl, state: request.state };
}

export async function respondToDraftPublication(slug: string, requestId: string, userId: string, choice: DraftPublicationChoice) {
  return prisma.$transaction(async (tx) => {
    const product = await consentProduct(tx, slug);
    if (!product || !await findDraftPublicationOwner(tx, product, userId)) {
      return { ok: false as const, status: 404, message: "درخواست اجازهٔ انتشار پیدا نشد." };
    }
    const original = await readDraftPublicationRequest(tx, product.id);
    if (!matchesRequest(original, requestId, userId)) {
      return { ok: false as const, status: 404, message: "درخواست اجازهٔ انتشار پیدا نشد." };
    }
    if (original.version !== product.updatedAt.toISOString() || !await lockDraftVersion(tx, product)) {
      return { ok: false as const, status: 409, message: "نسخهٔ پیش‌نویس تغییر کرده است. منتظر درخواست تازه بمان." };
    }
    const current = await readDraftPublicationRequest(tx, product.id);
    if (!matchesRequest(current, requestId, userId) || current.version !== original.version) {
      return { ok: false as const, status: 409, message: "درخواست تازه‌ای برای این پیش‌نویس ثبت شده است." };
    }
    if (current.state !== "pending" && current.state !== choice) {
      return { ok: false as const, status: 409, message: "پاسخ این درخواست قبلاً ثبت شده است." };
    }
    let adminNotificationQueued = false;
    if (current.state === "pending") {
      await tx.adminRecord.update({
        where: { entity_recordId: draftPublicationKey(product.id) },
        data: { data: { ...current, state: choice, respondedAt: new Date().toISOString() } },
      });
      await tx.notificationEvent.updateMany({
        where: { eventKey: draftPublicationEventKey(requestId), supersededAt: null },
        data: { supersededAt: new Date() },
      });
      if (choice === "allowed") {
        const recipients = await resolveSelectedAdminRecipients(tx, ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED);
        if (recipients.length) {
          const event = await persistNotificationEvent(tx, {
            eventKey: `${draftPublicationEventKey(requestId)}:allowed`,
            type: ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED,
            entityType: "product",
            entityId: product.id,
            entitySlug: product.slug,
            ownerUserId: userId,
            actorUserId: userId,
            payload: { title: product.title, targetHref: `/admin/products/${encodeURIComponent(product.id)}` },
            recipients,
          });
          adminNotificationQueued = event.created;
        }
      }
    }
    return { ok: true as const, state: choice, adminNotificationQueued };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}
