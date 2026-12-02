import { randomUUID } from "node:crypto";
import { kickNotificationDispatch, persistContentReviewDecision } from "@/lib/notifications/business-events";
import { enqueueMakerPublication } from "@/lib/notifications/maker-publication";
import { Prisma, ReviewStatus, RiskLevel } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { slugify as makeSlug, decodeSlug } from "@/lib/slugify";
import { saveMediaUpload } from "@/lib/admin/media-management";
import { appendAdminAudit, writeAdminAudit } from "@/lib/admin/audit-service";
import { markManagedMediaAttachedFromValue } from "@/lib/admin/media-management";
import { ensurePersonalWorkspaceForUser } from "@/lib/workspaces/service";
import { createProvisionalOwnerInTransaction, validateProvisionalOwner, type ProvisionalOwnerInput } from "@/lib/admin/provisional-owners";
import { readRequestedLaunchDate, type ProductLaunchDecision } from "@/lib/products/launch-review";
import { normalizeProductRejectionReason } from "@/lib/products/rejection-policy";
import { validateProductSubmission } from "@/lib/products/submission-validation";
import { PRODUCT_DRAFT_PUBLICATION_REQUESTED } from "@/lib/notifications/catalog";
import { persistNotificationEvent } from "@/lib/notifications/events";
import {
  draftPublicationEventKey, draftPublicationHref, draftPublicationKey, findDraftPublicationOwner,
  lockDraftVersion, readDraftPublicationRequest,
} from "@/lib/products/draft-publication";

export type ProductAdminContext = { actorEmail?: string; actorAdminId?: string; ipAddress?: string; userAgent?: string };

type JsonRecord = Record<string, unknown>;

const adminProductSelect = {
  id: true, slug: true, title: true, tagline: true, description: true, category: true, kind: true, stage: true, status: true, riskLevel: true,
  priceType: true, priceLabel: true, priceAmount: true, priceNote: true, website: true, demoUrl: true, videoUrl: true, coverImage: true, gallery: true, tags: true, contact: true,
  viewCount: true, reactionCount: true, saveCount: true, followCount: true, creatorId: true, creatorName: true, ownerWorkspaceId: true, metadata: true, publishedAt: true, createdAt: true, updatedAt: true,
  creator: { select: { id: true, name: true, username: true, phone: true, email: true, city: true, avatar: true } },
  _count: { select: { discussions: true, reactions: true } },
} satisfies Prisma.ProductSelect;

type AdminProductRow = Prisma.ProductGetPayload<{ select: typeof adminProductSelect }>;

type ProductSavePayload = {
  title?: unknown;
  name?: unknown;
  slug?: unknown;
  tagline?: unknown;
  shortDescription?: unknown;
  description?: unknown;
  category?: unknown;
  kind?: unknown;
  stage?: unknown;
  status?: unknown;
  riskLevel?: unknown;
  priceType?: unknown;
  priceLabel?: unknown;
  priceAmount?: unknown;
  priceNote?: unknown;
  website?: unknown;
  demoUrl?: unknown;
  videoUrl?: unknown;
  iconImage?: unknown;
  coverImage?: unknown;
  gallery?: unknown;
  tags?: unknown;
  badges?: unknown;
  relatedProducts?: unknown;
  updates?: unknown;
  faq?: unknown;
  problem?: unknown;
  solution?: unknown;
  competitiveAdvantage?: unknown;
  businessModel?: unknown;
  targetMarkets?: unknown;
  relatedLinks?: unknown;
  notes?: unknown;
  allowVotes?: unknown;
  allowDiscussions?: unknown;
  allowSupport?: unknown;
  features?: unknown;
  suitableFor?: unknown;
  contact?: unknown;
  email?: unknown;
  telegram?: unknown;
  socialNetwork?: unknown;
  socialUrl?: unknown;
  phone?: unknown;
  purchaseUrl?: unknown;
  contactMethods?: unknown;
  creatorId?: unknown;
  creatorName?: unknown;
  newOwner?: ProvisionalOwnerInput;
  requestKey?: unknown;
  platform?: unknown;
  language?: unknown;
  accessModel?: unknown;
  launchAt?: unknown;
  scheduledApprovalAt?: unknown;
  publishedAt?: unknown;
  documents?: unknown;
  reason?: unknown;
  publicReason?: unknown;
  resendCorrection?: unknown;
  correctionMode?: unknown;
};

const REVIEW_STATUSES = new Set<string>(Object.values(ReviewStatus));
const RISK_LEVELS = new Set<string>(Object.values(RiskLevel));

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

function nullable(value: unknown): string | null {
  const s = str(value);
  return s || null;
}

function bool(value: unknown, fallback = true): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  const normalized = str(value).toLowerCase();
  if (["true", "1", "yes", "on", "فعال"].includes(normalized)) return true;
  if (["false", "0", "no", "off", "غیرفعال"].includes(normalized)) return false;
  return fallback;
}

function stringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(str).filter(Boolean);
  return str(value)
    .split(/[،,\n]/g)
    .map((x) => x.trim())
    .filter(Boolean);
}

function normalizeComparableText(value: string): string {
  return value.replace(/[ي]/g, "ی").replace(/[ك]/g, "ک").replace(/‌/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}

function tagTitleSet(value: unknown): Set<string> {
  return new Set(stringArray(value).map(normalizeComparableText).filter(Boolean));
}

function isGenericBadgeType(value: string): boolean {
  const normalized = normalizeComparableText(value);
  return !normalized || ["نشان", "badge", "badges", "رتبه", "مجوز", "افتخار"].includes(normalized);
}

function shouldHideLegacyTagBadge(args: { title: string; type: string; description: string; imageUrl: string; link: string; productTags: Set<string> }): boolean {
  if (!args.productTags.has(normalizeComparableText(args.title))) return false;
  return !args.description && !args.imageUrl && !args.link && isGenericBadgeType(args.type);
}

function badgeArray(value: unknown, productTags: unknown = []): JsonRecord[] {
  if (!Array.isArray(value)) return [];
  const tagSet = tagTitleSet(productTags);
  return value
    .map((item): JsonRecord | null => {
      if (typeof item === "string") {
        const title = item.trim();
        if (!title || tagSet.has(normalizeComparableText(title))) return null;
        return { title };
      }

      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const record = item as JsonRecord;
      const title = str(record.title ?? record.name ?? record.label);
      if (!title) return null;

      const description = str(record.description ?? record.desc);
      const imageUrl = str(record.imageUrl ?? record.image ?? record.src ?? record.url);
      const link = str(record.link ?? record.href);
      const type = str(record.type);

      if (shouldHideLegacyTagBadge({ title, type, description, imageUrl, link, productTags: tagSet })) return null;

      return {
        title,
        description,
        imageUrl,
        link,
        type,
      };
    })
    .filter((item): item is JsonRecord => item !== null);
}

function updateArray(value: unknown): JsonRecord[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): JsonRecord | null => {
      if (!item || typeof item !== "object") return null;
      const record = item as JsonRecord;
      const title = str(record.title);
      const description = str(record.description ?? record.body);
      if (!title || !description) return null;
      return {
        id: str(record.id) || `upd-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        type: str(record.type) || "آپدیت",
        date: str(record.date) || fa(new Date()).split("،")[0],
        description,
      };
    })
    .filter((item): item is JsonRecord => item !== null);
}

function faqArray(value: unknown): JsonRecord[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): JsonRecord | null => {
      if (!item || typeof item !== "object") return null;
      const record = item as JsonRecord;
      const question = str(record.question ?? record.title ?? record.q);
      const answer = str(record.answer ?? record.description ?? record.body ?? record.a);
      if (!question || !answer) return null;
      return { question, answer };
    })
    .filter((item): item is JsonRecord => item !== null)
    .slice(0, 8);
}

function objectArray(value: unknown): JsonRecord[] {
  if (!Array.isArray(value)) return [];
  return value.filter((x): x is JsonRecord => typeof x === "object" && x !== null).map((x) => ({ ...x }));
}

function relatedProductsToSimilarProducts(value: unknown) {
  return stringArray(value).map((item) => ({
    name: item,
    tagline: "محصول مرتبط در رواج",
    rating: "—",
    accent: "from-violet-500 to-fuchsia-500",
  }));
}

function dateOrNull(value: unknown): Date | null {
  const s = str(value);
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function isoOrEmpty(value: unknown): string {
  const d = dateOrNull(value);
  return d ? d.toISOString() : "";
}

function asRecord(value: unknown): JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? { ...(value as JsonRecord) } : {};
}

function fa(date: Date | null | undefined): string {
  if (!date) return "—";
  try {
    return date.toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return date.toISOString();
  }
}

function statusFa(status: string): string {
  const map: Record<string, string> = {
    draft: "پیش‌نویس",
    pending_review: "در انتظار بررسی",
    needs_edit: "نیازمند اصلاح",
    approved: "تأیید شده",
    published: "منتشر شده",
    paused: "متوقف",
    rejected: "رد شده",
    removed: "حذف شده",
  };
  return map[status] ?? status;
}

async function uniqueSlug(base: string, currentProductId?: string) {
  const cleaned = makeSlug(base, "product");
  let slug = cleaned;
  let i = 1;
   
  while (await prisma.product.findFirst({ where: { slug, ...(currentProductId ? { NOT: { id: currentProductId } } : {}) }, select: { id: true } })) {
    slug = `${cleaned}-${i++}`;
  }
  return slug;
}

async function writeProductAudit(
  ctx: ProductAdminContext,
  a: { actionType: string; targetId: string; before?: unknown; after?: unknown; reason?: string | null },
) {
  return writeAdminAudit(ctx, {
    actionType: a.actionType,
    targetEntity: "products",
    targetId: a.targetId,
    before: a.before,
    after: a.after,
    reason: a.reason,
  });
}

export async function approveAdminProductDraft(idOrSlug: string, expectedVersion: string, ctx: ProductAdminContext) {
  const lookup = decodeSlug(idOrSlug);
  const result = await prisma.$transaction(async (tx) => {
    const current = await tx.product.findFirst({
      where: { OR: [{ id: lookup }, { slug: lookup }] },
      select: adminProductSelect,
    });
    if (!current) return { ok: false as const, status: 404, error: "محصول پیدا نشد." };
    if (current.status !== ReviewStatus.draft || current.updatedAt.toISOString() !== expectedVersion) {
      return { ok: false as const, status: 409, error: "پیش‌نویس تغییر کرده است. نسخهٔ تازه را دوباره بررسی کن." };
    }
    const product = toAdminProduct(current);
    const issues = validateProductSubmission({
      ...product,
      shortDescription: product.shortDescription || product.tagline,
      coverImageUrl: product.coverImage,
      galleryUrls: product.gallery.filter((item) => item.type === "image" && item.src !== product.coverImage).map((item) => item.src),
    }, { requirePublicationFields: true }).filter((issue) => issue.field !== "acceptedTerms");
    if (issues.length) return { ok: false as const, status: 400, error: issues[0].message };
    if (!await lockDraftVersion(tx, current)) {
      return { ok: false as const, status: 409, error: "پیش‌نویس هم‌زمان تغییر کرده است." };
    }
    const prior = await readDraftPublicationRequest(tx, current.id);
    if (prior?.version === expectedVersion && await findDraftPublicationOwner(tx, current, prior.ownerUserId)) {
      return { ok: true as const, id: current.id, queued: false };
    }
    const owner = await findDraftPublicationOwner(tx, current);
    if (!owner) return { ok: false as const, status: 409, error: "مالک فعال محصول برای دریافت درخواست پیدا نشد." };
    const requestId = randomUUID();
    const key = draftPublicationKey(current.id);
    const data = { version: expectedVersion, requestId, ownerUserId: owner.id, state: "pending" };
    await tx.adminRecord.upsert({ where: { entity_recordId: key }, create: { ...key, data }, update: { data } });
    if (prior) await tx.notificationEvent.updateMany({
      where: { eventKey: draftPublicationEventKey(prior.requestId), supersededAt: null },
      data: { supersededAt: new Date() },
    });
    await persistNotificationEvent(tx, {
      eventKey: draftPublicationEventKey(requestId),
      type: PRODUCT_DRAFT_PUBLICATION_REQUESTED,
      entityType: "product",
      entityId: current.id,
      entitySlug: current.slug,
      ownerUserId: owner.id,
      actorAdminId: ctx.actorAdminId,
      payload: { title: current.title, requestId, targetHref: draftPublicationHref(current.slug, requestId) },
      recipients: [{ id: owner.id, type: "USER" }],
    });
    await appendAdminAudit(tx, ctx, {
      actionType: "product_draft_approved",
      targetEntity: "products",
      targetId: current.id,
      after: { status: current.status, version: expectedVersion, requestId },
      reason: "تأیید پیش‌نویس و درخواست اجازهٔ انتشار از مالک",
    });
    return { ok: true as const, id: current.id, queued: true };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  if (!result.ok) return result;
  if (result.queued) await kickNotificationDispatch();
  return {
    ok: true as const,
    message: result.queued ? "پیش‌نویس تأیید و درخواست اجازه در صف اعلان مالک ثبت شد." : "درخواست اجازهٔ این نسخه قبلاً ثبت شده است.",
    data: await getAdminProduct(result.id),
  };
}

export async function decideAdminProductLaunch(
  idOrSlug: string,
  decision: ProductLaunchDecision,
  ctx: ProductAdminContext,
  expectedDraftVersion?: string,
) {
  const lookup = decodeSlug(idOrSlug);
  const result = await prisma.$transaction(async (tx) => {
    const current = await tx.product.findFirst({
      where: { OR: [{ id: lookup }, { slug: lookup }] },
      select: {
        id: true, slug: true, title: true, creatorId: true, ownerWorkspaceId: true,
        status: true, metadata: true, updatedAt: true,
      },
    });
    if (!current || current.status === ReviewStatus.removed) {
      return { ok: false as const, status: 404, error: "محصول پیدا نشد." };
    }
    const isDraft = current.status === ReviewStatus.draft;
    if (isDraft) {
      const consent = await readDraftPublicationRequest(tx, current.id);
      if (decision !== "immediate" || !expectedDraftVersion || consent?.state !== "allowed"
        || consent.version !== expectedDraftVersion || consent.version !== current.updatedAt.toISOString()
        || !await findDraftPublicationOwner(tx, current, consent.ownerUserId)) {
        return { ok: false as const, status: 409, error: "برای انتشار این نسخه، اجازهٔ مالک باید ثبت شده باشد." };
      }
    } else if (current.status !== ReviewStatus.pending_review || expectedDraftVersion !== undefined) {
      return { ok: false as const, status: 409, error: "فقط درخواست‌های در انتظار بررسی قابل تأیید هستند." };
    }
    const metadata = asRecord(current.metadata);
    const now = new Date();
    const requestedAt = readRequestedLaunchDate(metadata);
    if (decision === "scheduled" && (!requestedAt || requestedAt.getTime() <= now.getTime())) {
      return { ok: false as const, status: 400, error: "تاریخ درخواستی لانچ معتبر نیست یا گذشته است؛ انتشار فوری را انتخاب کن." };
    }
    const future = decision === "scheduled";
    const launchAt = future ? requestedAt!.toISOString() : now.toISOString();
    const updated = await tx.product.updateMany({
      where: { id: current.id, status: current.status, updatedAt: current.updatedAt },
      data: {
        status: future ? ReviewStatus.pending_review : ReviewStatus.approved,
        publishedAt: future ? null : now,
        metadata: {
          ...metadata,
          ...(isDraft ? { publishMode: "review" } : {}),
          requestedLaunchAt: str(metadata.requestedLaunchAt) || str(metadata.launchAt),
          launchAt,
          scheduledApprovalAt: future ? launchAt : "",
          launchDecision: decision,
          launchApprovedAt: now.toISOString(),
          launchApprovedByAdminId: ctx.actorAdminId ?? null,
          status: future ? "building" : "active",
        } as Prisma.InputJsonValue,
      },
    });
    if (!updated.count) {
      return { ok: false as const, status: 409, error: "محصول هم‌زمان تغییر کرده است؛ صفحه را تازه‌سازی کن." };
    }
    if (!future) {
      await persistContentReviewDecision(tx, {
        kind: "product",
        entityId: current.id,
        entitySlug: current.slug,
        title: current.title,
        ownerUserId: current.creatorId,
        ownerWorkspaceId: current.ownerWorkspaceId,
        actorAdminId: ctx.actorAdminId ?? null,
        beforeStatus: current.status,
        afterStatus: ReviewStatus.approved,
        publishedNow: isDraft,
        targetHref: isDraft ? `/products/${encodeURIComponent(current.slug)}` : `/me/products/${encodeURIComponent(current.slug)}`,
      });
    }
    return {
      ok: true as const,
      id: current.id,
      beforeStatus: current.status,
      launchAt,
      requestedLaunchAt: str(metadata.requestedLaunchAt) || str(metadata.launchAt),
      decision,
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  if (!result.ok) return result;
  await writeProductAudit(ctx, {
    actionType: result.decision === "scheduled" ? "product_approve_scheduled_launch" : "product_approve_immediate",
    targetId: result.id,
    before: { status: result.beforeStatus, requestedLaunchAt: result.requestedLaunchAt },
    after: {
      status: result.decision === "scheduled" ? ReviewStatus.pending_review : ReviewStatus.approved,
      launchDecision: result.decision,
      launchAt: result.launchAt,
    },
    reason: result.decision === "scheduled" ? "تأیید رونمایی در تاریخ درخواستی سازنده" : "تأیید انتشار فوری محصول",
  });
  if (result.decision === "immediate") await kickNotificationDispatch();
  return {
    ok: true as const,
    message: result.decision === "scheduled"
      ? "محصول تأیید شد و تا تاریخ انتشار فقط در لانچ‌های بعدی نمایش داده می‌شود."
      : "محصول تأیید و فوراً منتشر شد.",
    data: await getAdminProduct(result.id),
  };
}

export async function runDueProductSchedules(
  now = new Date(),
  options: {
    cursor?: string | null;
    batchSize?: number;
    maxScanned?: number;
    deadlineAt?: number;
  } = {},
) {
  const batchSize = Math.min(250, Math.max(10, Math.floor(options.batchSize ?? 100)));
  const maxScanned = Math.min(20_000, Math.max(batchSize, Math.floor(options.maxScanned ?? 5_000)));
  const deadlineAt = options.deadlineAt ?? Date.now() + 10_000;
  const nowIso = now.toISOString();
  let scanned = 0;
  let published = 0;
  let complete = false;

  // Due rows leave this predicate as soon as they are successfully published.
  // That makes the worker resumable without depending on list reads or a
  // fragile offset: after a timeout/retry, the next run starts with the oldest
  // still-due rows. The migration adds an expression index for this exact path.
  void options.cursor;

  while (scanned < maxScanned && Date.now() < deadlineAt - 250) {
    const take = Math.min(batchSize, maxScanned - scanned);
    const candidates = await prisma.$queryRaw<Array<{
      id: string;
      slug: string;
      title: string;
      creatorId: string | null;
      metadata: Prisma.JsonValue | null;
      status: ReviewStatus;
      updatedAt: Date;
    }>>(Prisma.sql`
      SELECT p."id", p."slug", p."title", p."creatorId", p."metadata", p."status", p."updatedAt"
      FROM "products" p
      WHERE p."status" = 'pending_review'
        AND p."metadata"->>'launchDecision' = 'scheduled'
        AND COALESCE(p."metadata"->>'scheduledApprovalAt', '') <> ''
        AND p."metadata"->>'scheduledApprovalAt' <= ${nowIso}
      ORDER BY p."metadata"->>'scheduledApprovalAt' ASC, p."id" ASC
      LIMIT ${take}
    `);

    if (!candidates.length) {
      complete = true;
      break;
    }

    for (const product of candidates) {
      scanned += 1;
      if (Date.now() >= deadlineAt - 250) break;

      const metadata = asRecord(product.metadata);
      const dueAt = dateOrNull(metadata.scheduledApprovalAt);
      if (!dueAt || dueAt > now || metadata.launchDecision !== "scheduled") continue;

      const approvedAt = new Date();
      const changed = await prisma.$transaction(async (tx) => {
        const updated = await tx.product.updateMany({
          where: {
            id: product.id,
            status: product.status,
            updatedAt: product.updatedAt,
          },
          data: {
            status: ReviewStatus.approved,
            publishedAt: dueAt,
            metadata: {
              ...metadata,
              scheduledApprovalAt: "",
              approvedByScheduleAt: approvedAt.toISOString(),
              previousScheduledStatus: product.status,
              status: "active",
              launchedAt: approvedAt.toISOString(),
            } as Prisma.InputJsonValue,
          },
        });
        if (!updated.count) return false;
        await persistContentReviewDecision(tx, {
          kind: "product",
          entityId: product.id,
          entitySlug: product.slug,
          title: product.title,
          ownerUserId: product.creatorId,
          beforeStatus: product.status,
          afterStatus: ReviewStatus.approved,
          targetHref: `/me/products/${encodeURIComponent(product.slug)}`,
        });
        return true;
      });
      if (!changed) continue;

      published += 1;
      await writeProductAudit(
        { actorEmail: "system:scheduled-products" },
        {
          actionType: "product_scheduled_publish",
          targetId: product.id,
          before: { status: product.status, scheduledApprovalAt: dueAt.toISOString() },
          after: { status: ReviewStatus.approved, publishedAt: dueAt.toISOString() },
          reason: "انتشار زمان‌بندی‌شده توسط worker نگهداری",
        },
      );
    }

    if (candidates.length < take) {
      complete = true;
      break;
    }
  }

  if (published > 0) await kickNotificationDispatch();

  return {
    scanned,
    published,
    complete,
    checkpoint: { cursor: null as string | null },
  };
}

function publicStatusFromReview(status: string): "active" | "building" | "stopped" {
  if (status === "approved" || status === "published") return "active";
  if (status === "paused" || status === "removed" || status === "rejected") return "stopped";
  return "building";
}

function buildGallery(payload: ProductSavePayload, existingMeta: JsonRecord, title: string) {
  const hasPayloadGallery = Array.isArray(payload.gallery);
  const fromPayload = objectArray(payload.gallery)
    .map((item, index) => ({
      src: str(item.src ?? item.url),
      alt: str(item.alt) || title,
      title: str(item.title) || `تصویر ${index + 1}`,
      type: str(item.type) || "image",
    }))
    .filter((x) => x.src);

  const existing = objectArray(existingMeta.gallery)
    .map((item, index) => ({
      src: str(item.src ?? item.url),
      alt: str(item.alt) || title,
      title: str(item.title) || `تصویر ${index + 1}`,
      type: str(item.type) || "image",
    }))
    .filter((x) => x.src);

  const gallery = hasPayloadGallery ? [...fromPayload] : [...existing];
  const hasExplicitCover = Object.prototype.hasOwnProperty.call(payload, "coverImage");
  const cover = hasExplicitCover ? str(payload.coverImage) : str(existingMeta.coverImage ?? existingMeta.cover ?? existingMeta.image);
  if (cover && !gallery.some((x) => x.src === cover)) gallery.unshift({ src: cover, alt: title, title: "کاور", type: "image" });
  return gallery;
}

function buildContact(payload: ProductSavePayload, current?: unknown) {
  const currentRecord = asRecord(current);
  const fromPayload = asRecord(payload.contact);
  return {
    methods: stringArray(payload.contactMethods ?? fromPayload.methods ?? currentRecord.methods),
    email: nullable(payload.email ?? fromPayload.email ?? currentRecord.email),
    telegram: nullable(payload.telegram ?? payload.socialUrl ?? fromPayload.telegram ?? fromPayload.socialUrl ?? currentRecord.telegram ?? currentRecord.socialUrl),
    socialNetwork: nullable(payload.socialNetwork ?? fromPayload.socialNetwork ?? currentRecord.socialNetwork),
    socialUrl: nullable(payload.socialUrl ?? payload.telegram ?? fromPayload.socialUrl ?? fromPayload.telegram ?? currentRecord.socialUrl ?? currentRecord.telegram),
    phone: nullable(payload.phone ?? fromPayload.phone ?? currentRecord.phone),
    purchaseUrl: nullable(payload.purchaseUrl ?? fromPayload.purchaseUrl ?? currentRecord.purchaseUrl),
  };
}

function buildMetadata(args: {
  payload: ProductSavePayload;
  existingMeta?: unknown;
  title: string;
  slug: string;
  status: string;
  category: string;
  kind: string;
  stage: string;
  creatorName: string;
  contact: ReturnType<typeof buildContact>;
  coverImage: string;
  gallery: JsonRecord[];
  iconImage: string;
}) {
  const meta = asRecord(args.existingMeta);
  const tags = stringArray(args.payload.tags ?? meta.tags);
  const badges = badgeArray(args.payload.badges ?? meta.badges, tags);
  const relatedProducts = stringArray(args.payload.relatedProducts ?? meta.relatedProducts);
  const updates = updateArray(args.payload.updates ?? meta.updates);
  const faq = faqArray(args.payload.faq ?? meta.faq);
  const problem = str(args.payload.problem ?? meta.problem);
  const solution = str(args.payload.solution ?? meta.solution);
  const competitiveAdvantage = str(args.payload.competitiveAdvantage ?? meta.competitiveAdvantage);
  const businessModel = str(args.payload.businessModel ?? meta.businessModel);
  const targetMarkets = str(args.payload.targetMarkets ?? meta.targetMarkets);
  const notes = str(args.payload.notes ?? meta.notes);
  const reviewNote = str(args.payload.reason ?? meta.needsEditNote ?? meta.editReason ?? meta.reviewNote);
  const allowVotes = bool(args.payload.allowVotes ?? meta.allowVotes, true);
  const allowDiscussions = bool(args.payload.allowDiscussions ?? meta.allowDiscussions, true);
  const allowSupport = bool(args.payload.allowSupport ?? meta.allowSupport, true);
  const features = stringArray(args.payload.features ?? meta.features);
  const suitableFor = stringArray(args.payload.suitableFor ?? meta.suitableFor);
  const videoUrl = str(args.payload.videoUrl ?? meta.videoUrl);
  const platform = str(args.payload.platform ?? meta.platform);
  const language = str(args.payload.language ?? meta.language);
  const accessModel = str(args.payload.accessModel ?? meta.accessModel);
  const launchAt = isoOrEmpty(args.payload.launchAt ?? meta.launchAt);
  const scheduledApprovalAt = isoOrEmpty(args.payload.scheduledApprovalAt ?? meta.scheduledApprovalAt);
  const documents = objectArray(args.payload.documents ?? meta.documents);
  const website = str(args.payload.website ?? meta.officialUrl);
  const demoUrl = str(args.payload.demoUrl ?? meta.demoUrl);
  const email = str(args.contact.email);
  const phone = str(args.contact.phone);
  const socialNetwork = str(args.contact.socialNetwork) || (str(args.contact.socialUrl) || str(args.contact.telegram) ? "تلگرام" : "");
  const socialUrl = str(args.contact.socialUrl) || str(args.contact.telegram);
  const iconImage = Object.prototype.hasOwnProperty.call(args.payload, "iconImage")
    ? str(args.payload.iconImage)
    : args.iconImage || str(meta.iconImage ?? meta.icon ?? meta.logo);

  return {
    ...meta,
    _userCreated: true,
    adminCreatorAttribution: { source: "admin", displayName: args.creatorName },
    name: args.title,
    slug: args.slug,
    tagline: str(args.payload.tagline ?? meta.tagline),
    shortDescription: str(args.payload.shortDescription ?? meta.shortDescription ?? meta.heroDescription ?? meta.summary),
    heroDescription: str(args.payload.shortDescription ?? meta.shortDescription ?? meta.heroDescription ?? meta.summary),
    description: str(args.payload.description ?? meta.description),
    kind: args.kind,
    status: publicStatusFromReview(args.status),
    category: args.category,
    subCategory: args.category,
    officialUrl: website,
    demoUrl,
    primaryCtaLabel: "مشاهده محصول",
    primaryCtaUrl: demoUrl || website || "",
    secondaryCtaLabel: "ذخیره در رواج",
    creator: {
      ...(asRecord(meta.creator)),
      name: args.creatorName,
      avatarText: args.creatorName.slice(0, 2) || "RV",
      bio: str(asRecord(meta.creator).bio) || "محصول توسط ادمین رواج به نام این کاربر ثبت/ویرایش شده است.",
      rating: str(asRecord(meta.creator).rating) || "—",
      followers: str(asRecord(meta.creator).followers) || "0",
      products: str(asRecord(meta.creator).products) || "1",
      responseRate: str(asRecord(meta.creator).responseRate) || "—",
      responseTime: str(asRecord(meta.creator).responseTime) || "—",
    },
    gallery: args.gallery,
    iconImage,
    icon: iconImage,
    logo: iconImage,
    videoUrl,
    badges,
    tags,
    relatedProducts,
    similarProducts: relatedProducts.length ? relatedProductsToSimilarProducts(relatedProducts) : meta.similarProducts ?? [],
    features,
    suitableFor,
    productInfo: [
      { label: "وضعیت", value: statusFa(args.status) },
      { label: "دسته‌بندی", value: args.category },
      { label: "مرحله", value: args.stage },
      ...(website ? [{ label: "لینک رسمی", value: website }] : []),
      ...(demoUrl ? [{ label: "لینک مشاهده محصول", value: demoUrl }] : []),
      ...(platform ? [{ label: "پلتفرم", value: platform }] : []),
      ...(language ? [{ label: "زبان", value: language }] : []),
      ...(accessModel ? [{ label: "مدل دسترسی", value: accessModel }] : []),
      ...(businessModel ? [{ label: "مدل کسب‌وکار", value: businessModel }] : []),
      ...(targetMarkets ? [{ label: "بازار هدف", value: targetMarkets }] : []),
      ...(email ? [{ label: "ایمیل", value: email }] : []),
      ...(phone ? [{ label: "تلفن", value: phone }] : []),
      ...(socialUrl ? [{ label: socialNetwork ? `شبکه اجتماعی (${socialNetwork})` : "شبکه اجتماعی", value: socialUrl }] : []),
    ],
    stats: meta.stats ?? { supporters: "0", followers: "0", discussions: "0", rank: "—" },
    reactions: meta.reactions ?? [
      { key: "interesting", label: "جالبه", count: "0", icon: "😍" },
      { key: "use", label: "استفاده می‌کنم", count: "0", icon: "👍" },
      { key: "want", label: "می‌خوامش", count: "0", icon: "🙌" },
      { key: "later", label: "بعداً بررسی می‌کنم", count: "0", icon: "⏱" },
      { key: "more", label: "اطلاعات بیشتری می‌خوام", count: "0", icon: "ℹ️" },
    ],
    updates,
    faq,
    problem,
    solution,
    competitiveAdvantage,
    businessModel,
    targetMarkets,
    notes,
    reviewNote,
    editReason: reviewNote,
    needsEditNote: reviewNote,
    allowVotes,
    allowDiscussions,
    allowSupport,
    email,
    phone,
    telegram: socialUrl,
    socialNetwork,
    socialUrl,
    discussions: meta.discussions ?? [],
    documents,
    platform,
    language,
    accessModel,
    launchAt,
    scheduledApprovalAt,
    coverImage: args.coverImage,
    cover: args.coverImage,
    image: args.coverImage,
    // Price is informational/external product metadata only. It never starts
    // an internal payment, but an unrelated admin edit must not erase it.
    priceLabel: str(args.payload.priceLabel ?? args.payload.priceAmount) || str(meta.priceLabel ?? meta.price),
    priceNote: str(args.payload.priceNote) || str(meta.priceNote),
  } as Prisma.InputJsonValue;
}

function normalizeStatus(input: unknown, scheduledApprovalAt: string) {
  const requested = str(input) || "pending_review";
  const clean = REVIEW_STATUSES.has(requested) ? requested : "pending_review";
  const dueAt = dateOrNull(scheduledApprovalAt);
  if (dueAt && dueAt.getTime() > Date.now() && ["approved", "published"].includes(clean)) {
    return "pending_review";
  }
  return clean;
}

function normalizeRisk(input: unknown) {
  const clean = str(input) || "low";
  return RISK_LEVELS.has(clean) ? clean : "low";
}

async function userLabel(userId: string, fallback = "") {
  if (!userId) return fallback || "سازنده رواج";
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, username: true, phone: true } });
  return user?.name || user?.username || user?.phone || fallback || "سازنده رواج";
}

export async function listProductOwners(q = "") {
  const query = q.trim();
  const users = await prisma.user.findMany({
    where: query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { username: { contains: query, mode: "insensitive" } },
            { phone: { contains: query, mode: "insensitive" } },
            { email: { contains: query, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, name: true, username: true, phone: true, email: true, city: true },
  });
  return users.map((u) => ({
    id: u.id,
    label: u.name || u.username || u.phone,
    name: u.name,
    username: u.username,
    phone: u.phone,
    email: u.email,
    city: u.city,
  }));
}

function toAdminProduct(p: AdminProductRow) {
  const meta = asRecord(p.metadata);
  const contact = buildContact({}, p.contact);
  const gallery = objectArray(p.gallery ?? meta.gallery)
    .map((item, index) => ({
      src: str(item.src ?? item.url),
      alt: str(item.alt) || p.title,
      title: str(item.title) || `تصویر ${index + 1}`,
      type: str(item.type) || "image",
    }))
    .filter((x) => x.src);
  const tags = stringArray(p.tags ?? meta.tags);
  const badges = badgeArray(meta.badges, tags);
  const relatedProducts = stringArray(meta.relatedProducts);
  const updates = updateArray(meta.updates);
  const faq = faqArray(meta.faq);
  const scheduledApprovalAt = str(meta.scheduledApprovalAt);
  const launchAt = str(meta.launchAt);
  return {
    id: p.id,
    title: p.title,
    name: p.title,
    slug: p.slug,
    tagline: p.tagline ?? "",
    shortDescription: str(meta.shortDescription ?? meta.heroDescription ?? meta.summary),
    description: p.description ?? "",
    category: p.category ?? "",
    kind: p.kind ?? "",
    stage: p.stage ?? "",
    status: p.status,
    statusLabel: statusFa(p.status),
    rejectionReason: str(meta.rejectionReason),
    riskLevel: p.riskLevel,
    priceType: p.priceType ?? "",
    priceLabel: p.priceLabel ?? "",
    priceAmount: p.priceAmount ?? "",
    priceNote: p.priceNote ?? "",
    website: p.website ?? "",
    demoUrl: p.demoUrl ?? "",
    videoUrl: p.videoUrl ?? str(meta.videoUrl),
    iconImage: str(meta.iconImage ?? meta.icon ?? meta.logo),
    coverImage: p.coverImage ?? str(meta.coverImage),
    gallery,
    tags,
    badges,
    relatedProducts,
    updates,
    faq,
    problem: str(meta.problem),
    solution: str(meta.solution),
    competitiveAdvantage: str(meta.competitiveAdvantage),
    businessModel: str(meta.businessModel),
    targetMarkets: str(meta.targetMarkets),
    relatedLinks: "",
    notes: str(meta.notes),
    allowVotes: bool(meta.allowVotes, true),
    allowDiscussions: bool(meta.allowDiscussions, true),
    allowSupport: bool(meta.allowSupport, true),
    features: stringArray(meta.features),
    suitableFor: stringArray(meta.suitableFor),
    contact,
    email: contact.email ?? "",
    telegram: contact.telegram ?? contact.socialUrl ?? "",
    socialNetwork: contact.socialNetwork ?? "",
    socialUrl: contact.socialUrl ?? contact.telegram ?? "",
    phone: contact.phone ?? "",
    purchaseUrl: contact.purchaseUrl ?? "",
    contactMethods: contact.methods,
    creatorId: p.creatorId ?? "",
    creatorName: p.creatorName ?? p.creator?.name ?? p.creator?.username ?? p.creator?.phone ?? "—",
    ownerName: p.creatorName ?? p.creator?.name ?? p.creator?.username ?? p.creator?.phone ?? "—",
    ownerPhone: p.creator?.phone ?? "",
    ownerEmail: p.creator?.email ?? "",
    ownerUsername: p.creator?.username ?? "",
    ownerCity: p.creator?.city ?? "",
    ownerAvatar: p.creator?.avatar ?? "",
    platform: str(meta.platform),
    language: str(meta.language),
    accessModel: str(meta.accessModel),
    launchAt,
    requestedLaunchAt: str(meta.requestedLaunchAt) || launchAt,
    launchDecision: str(meta.launchDecision),
    scheduledApprovalAt,
    documents: objectArray(meta.documents),
    publishedAt: p.publishedAt?.toISOString() ?? "",
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    createdAtFa: fa(p.createdAt),
    updatedAtFa: fa(p.updatedAt),
    publishedAtFa: fa(p.publishedAt),
    mediaCount: gallery.length + (p.videoUrl ? 1 : 0),
    viewCount: p.viewCount,
    reactionCount: p.reactionCount,
    saveCount: p.saveCount,
    followCount: p.followCount,
    discussionCount: p._count?.discussions ?? 0,
    metadata: meta,
  };
}

export const ADMIN_PRODUCT_SORTS = ["updated", "newest", "oldest", "title", "most_viewed", "popular", "saved", "followed"] as const;
export type AdminProductSort = (typeof ADMIN_PRODUCT_SORTS)[number];

function productOrderBy(sort: string): Prisma.ProductOrderByWithRelationInput[] {
  const value = ADMIN_PRODUCT_SORTS.includes(sort as AdminProductSort) ? sort as AdminProductSort : "updated";
  const primary: Prisma.ProductOrderByWithRelationInput = value === "newest"
    ? { createdAt: "desc" }
    : value === "oldest"
      ? { createdAt: "asc" }
      : value === "title"
        ? { title: "asc" }
        : value === "most_viewed"
          ? { viewCount: "desc" }
          : value === "popular"
            ? { reactionCount: "desc" }
            : value === "saved"
              ? { saveCount: "desc" }
              : value === "followed"
                ? { followCount: "desc" }
                : { updatedAt: "desc" };
  return [primary, { id: "desc" }];
}

export async function listAdminProducts(params?: { q?: string; status?: string; risk?: string; sort?: string; page?: number; pageSize?: number }) {
  const q = str(params?.q);
  const status = str(params?.status);
  const risk = str(params?.risk);
  const page = Math.max(1, Number(params?.page) || 1);
  const pageSize = Math.min(100, Math.max(10, Number(params?.pageSize) || 50));
  const where: Prisma.ProductWhereInput = { status: { not: ReviewStatus.removed } };
  if (q) {
    where.OR = ["title", "slug", "tagline", "description", "category", "creatorName"].map((field) => ({
      [field]: { contains: q, mode: "insensitive" },
    })) as Prisma.ProductWhereInput[];
  }
  if (Object.values(ReviewStatus).includes(status as ReviewStatus) && status !== ReviewStatus.removed) where.status = status as ReviewStatus;
  if (Object.values(RiskLevel).includes(risk as RiskLevel)) where.riskLevel = risk as RiskLevel;

  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: productOrderBy(str(params?.sort)),
      select: adminProductSelect,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.product.count({ where }),
  ]);

  return { data: rows.map(toAdminProduct), total, page, pageSize };
}

export async function getAdminProduct(idOrSlug: string) {
  const lookup = decodeSlug(idOrSlug);
  const p = await prisma.product.findFirst({
    where: { OR: [{ id: lookup }, { slug: lookup }] },
    select: adminProductSelect,
  });
  if (!p) return null;
  const product = toAdminProduct(p);
  if (p.status !== ReviewStatus.draft) return product;
  const request = await readDraftPublicationRequest(prisma, p.id);
  if (request?.version !== product.updatedAt || !await findDraftPublicationOwner(prisma, p, request.ownerUserId)) return product;

  const email = await prisma.notificationDelivery.findFirst({
    where: { channel: "email", userId: request.ownerUserId, event: { eventKey: draftPublicationEventKey(request.requestId) } },
    select: { status: true, skipReason: true },
  });
  return { ...product, draftConsentState: request.state, draftConsentEmail: email };
}

export async function createAdminProduct(payload: ProductSavePayload, ctx: ProductAdminContext) {
  const title = str(payload.title ?? payload.name);
  if (!title) return { ok: false as const, status: 400, error: "عنوان محصول الزامی است." };
  if (!str(payload.tagline)) return { ok: false as const, status: 400, error: "توضیح زیر عنوان محصول الزامی است." };
  if (!str(payload.shortDescription)) return { ok: false as const, status: 400, error: "توضیح کوتاه محصول الزامی است." };
  if (!str(payload.description)) return { ok: false as const, status: 400, error: "توضیحات محصول الزامی است." };
  if (!str(payload.category)) return { ok: false as const, status: 400, error: "دسته‌بندی محصول الزامی است." };
  const newOwner = payload.newOwner && typeof payload.newOwner === "object" && !Array.isArray(payload.newOwner)
    ? payload.newOwner : null;
  const requestedOwnerId = str(payload.creatorId);
  if (!newOwner && !requestedOwnerId) return { ok: false as const, status: 400, error: "مالک محصول را انتخاب کن." };
  const requestKey = str(payload.requestKey);
  if (requestKey && !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(requestKey)) {
    return { ok: false as const, status: 400, error: "شناسه درخواست نامعتبر است." };
  }
  try {
    if (newOwner) validateProvisionalOwner(newOwner);
    const previousProductId = async () => {
      if (!requestKey) return "";
      const saved = await prisma.adminRecord.findUnique({
        where: { entity_recordId: { entity: "adminProductSaveRequests", recordId: requestKey } },
        select: { data: true },
      });
      const d = saved?.data;
      return d && typeof d === "object" && !Array.isArray(d) ? str((d as JsonRecord).productId) : "";
    };
    const previousId = await previousProductId();
    if (previousId) return { ok: true as const, message: "محصول قبلاً ذخیره شده است.", data: await getAdminProduct(previousId) };
    const scheduledApprovalAt = isoOrEmpty(payload.scheduledApprovalAt);
    const status = normalizeStatus(payload.status, scheduledApprovalAt);
    const slug = await uniqueSlug(str(payload.slug) || title);
    const category = str(payload.category);
    const kind = str(payload.kind) || "website";
    const stage = str(payload.stage) || "ایده اولیه";
    const contact = buildContact(payload);
    const coverImage = str(payload.coverImage);
    const gallery = buildGallery(payload, {}, title);
    const iconImage = str(payload.iconImage);
    const publishedAt = dateOrNull(payload.publishedAt) ?? (["approved", "published"].includes(status) ? new Date() : null);
    const created = await prisma.$transaction(async (tx) => {
      const owner = newOwner
        ? await createProvisionalOwnerInTransaction(tx, newOwner, ctx)
        : null;
      const creatorId = owner?.userId ?? requestedOwnerId;
      const account = await tx.user.findUnique({
        where: { id: creatorId },
        select: { id: true, name: true, username: true, phone: true, email: true },
      });
      if (!account || account.id !== creatorId) throw new Error("کاربر مالک پیدا نشد.");
      const workspaceId = owner?.workspaceId ?? (await ensurePersonalWorkspaceForUser(creatorId, tx)).id;
      const creatorName = str(payload.creatorName) || account.name || account.username || account.phone || account.email || creatorId;
      const metadata = buildMetadata({ payload, title, slug, status, category, kind, stage, creatorName, contact, coverImage, gallery, iconImage });
      const product = await tx.product.create({
        data: {
          slug, title, tagline: nullable(payload.tagline), description: nullable(payload.description),
          category, kind, stage, status: status as ReviewStatus,
          riskLevel: normalizeRisk(payload.riskLevel) as RiskLevel,
          priceType: null, priceLabel: null, priceAmount: null, priceNote: null,
          website: nullable(payload.website), demoUrl: nullable(payload.demoUrl), videoUrl: nullable(payload.videoUrl),
          coverImage: coverImage || null, gallery: gallery as Prisma.InputJsonValue,
          tags: stringArray(payload.tags) as Prisma.InputJsonValue, contact: contact as Prisma.InputJsonValue,
          creatorId, ownerWorkspaceId: workspaceId, creatorName, metadata,
          publishedAt,
        },
        select: { id: true },
      });
      if (["approved", "published"].includes(status)) await enqueueMakerPublication(tx, "product", product.id);
      if (requestKey) await tx.adminRecord.create({
        data: {
          entity: "adminProductSaveRequests", recordId: requestKey, status: "completed",
          data: { productId: product.id, createdOwnerId: owner?.userId ?? null },
        },
      });
      return { productId: product.id, creatorId, workspaceId, createdOwnerId: owner?.userId ?? null };
    });
    await kickNotificationDispatch();
    await markManagedMediaAttachedFromValue({ coverImage, iconImage, gallery, videoUrl: payload.videoUrl, badges: payload.badges, ownerAvatar: newOwner?.avatarUrl }).catch((error) => console.error("[admin:product-media-attachment]", error));
    await writeProductAudit(ctx, {
      actionType: newOwner ? "product_create_with_provisional_owner" : "product_create_as_user",
      targetId: created.productId,
      after: { id: created.productId, slug, title, creatorId: created.creatorId, ownerWorkspaceId: created.workspaceId, createdOwnerId: created.createdOwnerId, status, scheduledApprovalAt },
      reason: str(payload.reason) || "ثبت محصول توسط ادمین برای صاحب واقعی",
    });
    return { ok: true as const, message: "محصول برای مالک انتخاب‌شده ثبت شد.", data: await getAdminProduct(created.productId) };
  } catch (error) {
    if (requestKey && error && typeof error === "object" && "code" in error && error.code === "P2002") {
      const saved = await prisma.adminRecord.findUnique({
        where: { entity_recordId: { entity: "adminProductSaveRequests", recordId: requestKey } },
        select: { data: true },
      });
      const data = saved?.data;
      const id = data && typeof data === "object" && !Array.isArray(data) ? str((data as JsonRecord).productId) : "";
      if (id) return { ok: true as const, message: "محصول قبلاً ذخیره شده است.", data: await getAdminProduct(id) };
    }
    const conflict = error && typeof error === "object" && "code" in error && error.code === "P2002";
    return { ok: false as const, status: conflict ? 409 : error instanceof Error && /پیدا نشد|نامعتبر|الزامی|معتبر نیست/.test(error.message) ? 400 : 500, error: conflict ? "شناسه محصول یا اطلاعات تماس صاحب آن تکراری است." : error instanceof Error ? error.message : "ذخیره محصول انجام نشد." };
  }
}

export async function updateAdminProduct(idOrSlug: string, payload: ProductSavePayload, ctx: ProductAdminContext) {
  const requestKey = str(payload.requestKey);
  if (requestKey && !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(requestKey)) {
    return { ok: false as const, status: 400, error: "شناسه درخواست نامعتبر است." };
  }
  if (requestKey) {
    const completed = await prisma.adminRecord.findUnique({
      where: { entity_recordId: { entity: "adminProductSaveRequests", recordId: requestKey } },
      select: { data: true },
    });
    const d = completed?.data;
    if (d && typeof d === "object" && !Array.isArray(d) && str((d as JsonRecord).productId) === decodeSlug(idOrSlug)) {
      await kickNotificationDispatch();
      return { ok: true as const, message: "تغییرات این درخواست قبلاً ذخیره شده است.", data: await getAdminProduct(idOrSlug) };
    }
  }
  const current = await prisma.product.findFirst({ where: { OR: [{ id: decodeSlug(idOrSlug) }, { slug: decodeSlug(idOrSlug) }] }, select: adminProductSelect });
  if (!current) return { ok: false as const, status: 404, error: "محصول پیدا نشد." };
  const correctionRequested = payload.resendCorrection === true;
  const correctionMode = str(payload.correctionMode) === "keep_published" ? "keep_published" : "pause_publication";
  if (correctionRequested && !str(payload.publicReason)) {
    return { ok: false as const, status: 400, error: "برای درخواست اصلاح، دلیل قابل نمایش را وارد کن." };
  }
  if (correctionRequested && correctionMode === "keep_published" && !["approved", "published"].includes(current.status)) {
    return { ok: false as const, status: 409, error: "حفظ انتشار فقط برای محصولی ممکن است که هم‌اکنون منتشر شده باشد." };
  }
  const currentMeta = asRecord(current.metadata);
  const requestedLaunch = readRequestedLaunchDate(currentMeta);
  if (
    current.status === ReviewStatus.pending_review
    && (payload.status === "approved" || payload.status === "published")
    && (currentMeta.launchDecision === "scheduled" || (requestedLaunch && requestedLaunch.getTime() > Date.now()))
  ) {
    return {
      ok: false as const,
      status: 409,
      error: "برای تأیید این محصول، نوع انتشار فوری یا در تاریخ درخواستی را از بخش بررسی انتخاب کن.",
    };
  }
  const title = str(payload.title ?? payload.name) || current.title;
  const requestedSlug = str(payload.slug) || current.slug;
  const slug = requestedSlug !== current.slug ? await uniqueSlug(requestedSlug, current.id) : current.slug;
  const scheduledApprovalAt = isoOrEmpty(payload.scheduledApprovalAt ?? currentMeta.scheduledApprovalAt);
  const status = correctionRequested
    ? correctionMode === "keep_published" ? current.status : ReviewStatus.needs_edit
    : normalizeStatus(payload.status ?? current.status, scheduledApprovalAt);
  if (current.status === ReviewStatus.draft && (["pending_review", "approved", "published", "paused"].includes(status)
    || payload.status === "approved" || payload.status === "published")) {
    return { ok: false as const, status: 409, error: "پیش‌نویس را پس از دریافت اجازهٔ مالک از صفحهٔ بررسی منتشر کن." };
  }
  const rejecting = status === "rejected" && current.status !== ReviewStatus.rejected;
  const rejectionReason = normalizeProductRejectionReason(payload.publicReason);
  if (rejecting && !rejectionReason) {
    return { ok: false as const, status: 400, error: "برای رد محصول، دلیل مشخصی با حداقل ۱۲ و حداکثر ۱۰۰۰ نویسه وارد کن." };
  }
  const newOwner = payload.newOwner && typeof payload.newOwner === "object" && !Array.isArray(payload.newOwner) ? payload.newOwner : null;
  if (newOwner) validateProvisionalOwner(newOwner);
  const creatorId = str(payload.creatorId) || current.creatorId || "";
  if (!newOwner && !creatorId) return { ok: false as const, status: 400, error: "مالک محصول را انتخاب کن." };
  const creatorName = newOwner ? (str(newOwner.name) || str(newOwner.displayName)) : (str(payload.creatorName) || (creatorId ? await userLabel(creatorId, current.creatorName ?? "") : current.creatorName ?? "سازنده رواج"));
  const category = str(payload.category) || current.category || "";
  const kind = str(payload.kind) || current.kind || "website";
  const stage = str(payload.stage) || current.stage || "";
  const contact = buildContact(payload, current.contact);
  const coverImage = Object.prototype.hasOwnProperty.call(payload, "coverImage")
    ? str(payload.coverImage)
    : current.coverImage || str(currentMeta.coverImage ?? currentMeta.cover ?? currentMeta.image);
  const gallery = buildGallery({ ...payload, coverImage }, currentMeta, title);
  const iconImage = Object.prototype.hasOwnProperty.call(payload, "iconImage")
    ? str(payload.iconImage)
    : str(currentMeta.iconImage ?? currentMeta.icon ?? currentMeta.logo);
  const meta = { ...(buildMetadata({ payload, existingMeta: current.metadata, title, slug, status, category, kind, stage, creatorName, contact, coverImage, gallery, iconImage }) as JsonRecord) };
  if (rejecting && rejectionReason) {
    // Retain the user-visible reason and cancel any prior scheduled release.
    meta.rejectionReason = rejectionReason;
    meta.rejectedAt = new Date().toISOString();
    meta.reviewNote = rejectionReason;
    meta.needsEditNote = rejectionReason;
    meta.editReason = rejectionReason;
    meta.launchDecision = "";
    meta.scheduledApprovalAt = "";
  }
  const publishAt = dateOrNull(payload.publishedAt) ?? (["approved", "published"].includes(status) ? current.publishedAt ?? new Date() : current.publishedAt);

  const ownership = await prisma.$transaction(async (tx) => {
    const owner = newOwner ? await createProvisionalOwnerInTransaction(tx, newOwner, ctx) : null;
    const resolvedCreatorId = owner?.userId ?? creatorId;
    const exists = await tx.user.findUnique({ where: { id: resolvedCreatorId }, select: { id: true } });
    if (!exists) throw new Error("کاربر مالک پیدا نشد.");
    const ownerWorkspaceId = owner?.workspaceId ?? (resolvedCreatorId !== current.creatorId || !current.ownerWorkspaceId
      ? (await ensurePersonalWorkspaceForUser(resolvedCreatorId, tx)).id
      : current.ownerWorkspaceId);
    await tx.product.update({
      where: { id: current.id },
      data: {
        slug,
        title,
        tagline: payload.tagline !== undefined ? nullable(payload.tagline) : current.tagline,
        description: payload.description !== undefined ? nullable(payload.description) : current.description,
        category,
        kind,
        stage,
        status: status as ReviewStatus,
        riskLevel: normalizeRisk(payload.riskLevel ?? current.riskLevel) as RiskLevel,
        website: payload.website !== undefined ? nullable(payload.website) : current.website,
        demoUrl: payload.demoUrl !== undefined ? nullable(payload.demoUrl) : current.demoUrl,
        videoUrl: payload.videoUrl !== undefined ? nullable(payload.videoUrl) : current.videoUrl,
        coverImage: coverImage || null,
        gallery: gallery as Prisma.InputJsonValue,
        tags: stringArray(payload.tags ?? current.tags) as Prisma.InputJsonValue,
        contact: contact as Prisma.InputJsonValue,
        creatorId: resolvedCreatorId,
        ownerWorkspaceId,
        creatorName,
        metadata: meta as Prisma.InputJsonValue,
        publishedAt: publishAt,
      },
      select: { id: true },
    });

    if (slug !== current.slug) {
      await tx.entityInteraction.updateMany({
        where: {
          entityType: "product",
          OR: [
            { productId: current.id },
            { productId: null, slug: current.slug },
          ],
        },
        data: { slug, productId: current.id },
      });
    }
    await persistContentReviewDecision(tx, {
      kind: "product",
      entityId: current.id,
      entitySlug: slug,
      title,
      ownerUserId: resolvedCreatorId,
      ownerWorkspaceId,
      actorAdminId: ctx.actorAdminId ?? null,
      beforeStatus: current.status,
      afterStatus: status,
      publicReason: rejecting ? rejectionReason : str(payload.publicReason) || null,
      force: payload.resendCorrection === true,
      eventStatus: correctionRequested && correctionMode === "keep_published" ? "needs_edit" : undefined,
      correctionMode: correctionRequested ? correctionMode : undefined,
      targetHref: rejecting ? `/me?view=products&product=${encodeURIComponent(slug)}` : `/me/products/${encodeURIComponent(slug)}`,
    });
    if (requestKey) await tx.adminRecord.create({
      data: {
        entity: "adminProductSaveRequests",
        recordId: requestKey,
        status: "completed",
        data: {
          productId: current.id,
          createdOwnerId: owner?.userId ?? null,
          correctionRequested,
          correctionMode: correctionRequested ? correctionMode : null,
          publicReason: correctionRequested ? str(payload.publicReason) : null,
        },
      },
    });
    return { creatorId: resolvedCreatorId, ownerWorkspaceId, createdOwnerId: owner?.userId ?? null };
  });
  await markManagedMediaAttachedFromValue({ coverImage, iconImage, gallery, videoUrl: payload.videoUrl ?? current.videoUrl, badges: payload.badges, ownerAvatar: newOwner?.avatarUrl }).catch((error) => console.error("[admin:product-media-attachment]", error));
  await kickNotificationDispatch();

  await writeProductAudit(ctx, {
    actionType: "product_update",
    targetId: current.id,
    before: { slug: current.slug, title: current.title, status: current.status, creatorId: current.creatorId, ownerWorkspaceId: current.ownerWorkspaceId },
    after: {
      slug, title, status, creatorId: ownership.creatorId, ownerWorkspaceId: ownership.ownerWorkspaceId,
      createdOwnerId: ownership.createdOwnerId, scheduledApprovalAt,
      ...(correctionRequested ? { correctionRequested: true, correctionMode, publicationPreserved: correctionMode === "keep_published" } : {}),
    },
    reason: correctionRequested
      ? `درخواست اصلاح ${correctionMode === "keep_published" ? "بدون توقف انتشار" : "با توقف انتشار"}: ${str(payload.publicReason)}`
      : str(payload.reason) || "ویرایش محصول از پنل ادمین",
  });

  const correctionResent = correctionRequested && current.status === ReviewStatus.needs_edit;
  return {
    ok: true as const,
    message: correctionResent
      ? "درخواست اصلاح مجدد برای سازنده ارسال شد."
      : correctionRequested && correctionMode === "keep_published"
        ? "درخواست اصلاح برای سازنده ارسال شد؛ محصول تا زمان اصلاح روی سایت باقی می‌ماند."
        : correctionRequested
          ? "درخواست اصلاح برای سازنده ارسال شد و محصول تا تأیید مجدد از انتشار خارج شد."
          : "محصول ذخیره شد.",
    data: await getAdminProduct(current.id),
  };
}

export async function deleteAdminProduct(idOrSlug: string, ctx: ProductAdminContext) {
  const lookup = decodeSlug(idOrSlug);
  const current = await prisma.product.findFirst({ where: { OR: [{ id: lookup }, { slug: lookup }] }, select: adminProductSelect });
  if (!current) return { ok: false as const, status: 404, error: "محصول پیدا نشد." };
  const before = { id: current.id, slug: current.slug, title: current.title, status: current.status };
  const mode = "soft" as const;
  await prisma.product.update({ where: { id: current.id }, data: { status: ReviewStatus.removed }, select: { id: true } });
  await writeProductAudit(ctx, {
    actionType: "product_soft_delete",
    targetId: current.id,
    before,
    after: { deleted: false, status: "removed" },
    reason: "حذف محصول از پنل ادمین",
  });
  return { ok: true as const, message: "محصول به حالت حذف‌شده منتقل شد و تاریخچه آن حفظ شد.", data: { mode } };
}

export async function saveAdminUpload(file: File, kindRaw: string, extra: Record<string, unknown> = {}) {
  const result = await saveMediaUpload(file, { ...extra, kind: kindRaw }, { uploadedByType: "admin" });
  if (!result.ok) return result;
  return { ok: true as const, data: { ...result.data, name: result.data.originalName ?? result.data.title, kind: result.data.assetType ?? result.data.kind } };
}
