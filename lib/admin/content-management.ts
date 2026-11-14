import { mutatePublicDiscovery } from "@/lib/cache/public-discovery";
import { kickNotificationDispatch, persistContentReviewDecision } from "@/lib/notifications/business-events";
import { PaymentStatus, Prisma, ReviewStatus, RiskLevel } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import { slugify as makeSlug, decodeSlug } from "@/lib/slugify";
import { getNeedRank } from "@/lib/data/ranking";
import { DEFAULT_NEED_TIMELINE_STEPS } from "@/lib/data/needs";
import { getNeedSignalCounts, getNeedSignalCountsForSlugs } from "@/lib/data/interactions";
import { normalizeContentCategory } from "@/lib/content-taxonomy";
import { readPublicNeedBadge, MAX_PUBLIC_NEED_BADGE_LENGTH } from "@/lib/needs/public-badge";
import { calculateEndAt } from "@/lib/campaign-finance";
import { campaignFundingPolicyText, validateCampaignFinancialTerms } from "@/lib/campaign-rules";
import { campaignPlatformFeePercent, normalizeCampaignFeePercent } from "@/lib/campaign-platform-settings";
import { campaignPaymentContributionAmount } from "@/lib/payments/reconciliation";
import { campaignDeliveryLeadDays, campaignInitialFundStatus } from "@/lib/campaign-publication";
import { syncCampaignRewards } from "@/lib/data/campaign-rewards";
import { syncCampaignMedia } from "@/lib/data/campaign-media";
import {
  isValidIranIban,
  normalizeCampaignCategory,
  normalizeCampaignDuration,
  normalizeCampaignStage,
  normalizeCampaignType,
  normalizeFundingModel,
  normalizeIranIban,
  parseCampaignAmount,
} from "@/lib/campaign-taxonomy";

export type ContentEntity = "needs" | "campaigns";
export type ContentAdminContext = { actorEmail?: string; actorAdminId?: string; ipAddress?: string; userAgent?: string };

type JsonRecord = Record<string, unknown>;

type NeedAdminRank = { rank: number; score: number };

const adminNeedSelect = {
  id: true, slug: true, title: true, description: true, category: true, audience: true, currentSolution: true, status: true, riskLevel: true, contentKind: true,
  stage: true, problem: true, solution: true, demoUrl: true, readinessScore: true, authorUserId: true, ownerWorkspaceId: true, wantsCount: true, testersCount: true, willingToPayCount: true,
  followerCount: true, commentCount: true, collectedAmount: true, metadata: true, publishedAt: true, createdAt: true, updatedAt: true,
  author: { select: { id: true, name: true, username: true, phone: true, avatar: true } },
  _count: { select: { discussions: true } },
} satisfies Prisma.NeedSelect;

type AdminNeedRow = Prisma.NeedGetPayload<{ select: typeof adminNeedSelect }> & {
  wantsCount?: number;
  testersCount?: number;
  willingToPayCount?: number;
  followerCount?: number;
};

const adminCampaignSelect = {
  id: true, slug: true, title: true, summary: true, description: true, type: true, status: true, riskLevel: true, creatorId: true, ownerWorkspaceId: true, productId: true, needId: true,
  lifecycleStatus: true, fundingModel: true, fundStatus: true, endAt: true, scheduledPublishAt: true, endedAt: true, failedAt: true, discussionsClosed: true,
  targetAmount: true, currentAmount: true, supporterCount: true, feePercent: true, platformFeeAmount: true, creatorNetAmount: true, paymentEnabled: true, refundPolicy: true,
  deliveryDate: true, rewards: true, milestones: true, metadata: true, publishedAt: true, createdAt: true, updatedAt: true,
  creator: { select: { id: true, name: true, username: true, phone: true, avatar: true } },
  rewardTiers: { orderBy: { sortOrder: "asc" as const } },
  mediaItems: { orderBy: { sortOrder: "asc" as const } },
  _count: { select: { discussions: true, payments: true, updates: true } },
} satisfies Prisma.CampaignSelect;

type AdminCampaignRow = Prisma.CampaignGetPayload<{ select: typeof adminCampaignSelect }>;
type AdminCampaignMedia = AdminCampaignRow["mediaItems"][number];
type AdminCampaignReward = AdminCampaignRow["rewardTiers"][number];
type AdminResult<T = unknown> =
  | { ok: true; message: string; data: T }
  | { ok: false; status: number; error: string };

type ContentSavePayload = {
  title?: unknown;
  name?: unknown;
  slug?: unknown;
  summary?: unknown;
  subtitle?: unknown;
  description?: unknown;
  category?: unknown;
  status?: unknown;
  riskLevel?: unknown;
  ownerId?: unknown;
  authorUserId?: unknown;
  creatorId?: unknown;
  ownerName?: unknown;
  creatorName?: unknown;
  authorName?: unknown;
  coverImage?: unknown;
  image?: unknown;
  gallery?: unknown;
  videoUrl?: unknown;
  tags?: unknown;
  badges?: unknown;
  scheduledApprovalAt?: unknown;
  publishedAt?: unknown;
  reason?: unknown;
  publicReason?: unknown;

  // Need fields
  audience?: unknown;
  targetAudience?: unknown;
  currentSolution?: unknown;
  problemContext?: unknown;
  solutionStatus?: unknown;
  publicNeedBadge?: unknown;
  expectedPrice?: unknown;
  urgency?: unknown;
  referenceUrl?: unknown;
  relatedProducts?: unknown;
  relatedProductSlugs?: unknown;
  similarNeeds?: unknown;
  similarNeedSlugs?: unknown;
  currentSolutions?: unknown;
  timelineSteps?: unknown;
  builderUpdateText?: unknown;
  builderUpdateAt?: unknown;
  allowPublic?: unknown;
  showTimeline?: unknown;
  stage?: unknown;
  problem?: unknown;
  solution?: unknown;
  demoUrl?: unknown;
  readinessScore?: unknown;
  wantsCount?: unknown;
  testersCount?: unknown;
  willingToPayCount?: unknown;
  followerCount?: unknown;
  commentCount?: unknown;
  collectedAmount?: unknown;
  contentKind?: unknown;
  sourceKind?: unknown;

  // Campaign fields
  type?: unknown;
  campaignType?: unknown;
  fundingModel?: unknown;
  gift?: unknown;
  makerRole?: unknown;
  productId?: unknown;
  needId?: unknown;
  targetAmount?: unknown;
  currentAmount?: unknown;
  supporterCount?: unknown;
  feePercent?: unknown;
  paymentEnabled?: unknown;
  enablePaymentsOnPublish?: unknown;
  refundPolicy?: unknown;
  deliveryDate?: unknown;
  durationDays?: unknown;
  minPledge?: unknown;
  allowOpenSupport?: unknown;
  openSupportMinAmount?: unknown;
  refundPolicyNote?: unknown;
  rewards?: unknown;
  milestones?: unknown;
  roadmap?: unknown;
  faq?: unknown;
  bankAccountIban?: unknown;
};

const REVIEW_STATUSES = new Set<string>(Object.values(ReviewStatus));
const ADMIN_REVIEW_QUEUE_STATUSES: ReviewStatus[] = [ReviewStatus.draft, ReviewStatus.pending_review, ReviewStatus.needs_edit, ReviewStatus.paused];
const RISK_LEVELS = new Set<string>(Object.values(RiskLevel));

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

function nullable(value: unknown): string | null {
  const s = str(value);
  return s || null;
}

function asRecord(value: unknown): JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? { ...(value as JsonRecord) } : {};
}

function stringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(str).filter(Boolean);
  return str(value)
    .split(/[،,\n]/g)
    .map((x) => x.trim())
    .filter(Boolean);
}

function objectArray(value: unknown): JsonRecord[] {
  if (!Array.isArray(value)) return [];
  return value.filter((x): x is JsonRecord => typeof x === "object" && x !== null).map((x) => ({ ...x }));
}

function intOrZero(value: unknown): number {
  const normalized = String(value ?? "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[^\d-]/g, "");
  if (!normalized) return 0;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

function intOrNull(value: unknown): number | null {
  const n = intOrZero(value);
  return n || null;
}

function floatOrZero(value: unknown): number {
  const normalized = String(value ?? "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[^\d.-]/g, "");
  if (!normalized) return 0;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

function dateOrNull(value: unknown): Date | null {
  const s = str(value);
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function utcCalendarDay(value: Date) {
  return Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
}

function deliveryDateIsAfterEnd(deliveryDate: Date, endAt: Date) {
  return utcCalendarDay(deliveryDate) > utcCalendarDay(endAt);
}

function isoOrEmpty(value: unknown): string {
  const d = dateOrNull(value);
  return d ? d.toISOString() : "";
}

function bool(value: unknown, fallback = false): boolean {
  if (typeof value === "boolean") return value;
  const s = str(value).toLowerCase();
  if (["true", "1", "yes", "on", "بله"].includes(s)) return true;
  if (["false", "0", "no", "off", "خیر"].includes(s)) return false;
  return fallback;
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

function publicStatusFromReview(status: string): "active" | "building" | "stopped" {
  if (status === "approved" || status === "published") return "active";
  if (["paused", "removed", "rejected"].includes(status)) return "stopped";
  return "building";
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

function normalizeNeedContentKind(input: unknown): "idea" | "need" {
  return str(input).toLowerCase() === "idea" ? "idea" : "need";
}

function galleryFrom(payload: ContentSavePayload, meta: JsonRecord, title: string) {
  const hasPayloadGallery = Array.isArray(payload.gallery);
  const fromPayload = objectArray(payload.gallery)
    .map((item, index) => ({
      src: str(item.src ?? item.url),
      alt: str(item.alt) || title,
      title: str(item.title) || `تصویر ${index + 1}`,
      type: str(item.type) || "image",
    }))
    .filter((x) => x.src);
  const existing = objectArray(meta.gallery)
    .map((item, index) => ({
      src: str(item.src ?? item.url),
      alt: str(item.alt) || title,
      title: str(item.title) || `تصویر ${index + 1}`,
      type: str(item.type) || "image",
    }))
    .filter((x) => x.src);
  const gallery = hasPayloadGallery ? [...fromPayload] : [...existing];
  const hasExplicitCover = Object.prototype.hasOwnProperty.call(payload, "coverImage") || Object.prototype.hasOwnProperty.call(payload, "image");
  const cover = hasExplicitCover ? str(payload.coverImage ?? payload.image) : str(meta.coverImage ?? meta.cover ?? meta.image);
  if (cover && !gallery.some((x) => x.src === cover)) gallery.unshift({ src: cover, alt: title, title: "کاور", type: "image" });
  return gallery;
}

function safeJson(value: unknown, fallback: unknown[] = []) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") return value;
  const text = str(value);
  if (!text) return fallback;
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === "object") return parsed;
  } catch {}
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function relationSlugs(value: unknown): string[] {
  const parsed = safeJson(value, []);
  const rows = Array.isArray(parsed) ? parsed : [];
  return [...new Set(rows.map((row) => {
    if (typeof row === "string") return row.split("|")[0]?.trim() ?? "";
    if (row && typeof row === "object" && !Array.isArray(row)) return str((row as JsonRecord).slug);
    return "";
  }).filter(Boolean))];
}

async function validateNeedReferenceSlugs(payload: ContentSavePayload, selfSlug?: string): Promise<string | null> {
  const productSlugs = [...new Set([
    ...relationSlugs(payload.relatedProducts),
    ...stringArray(payload.relatedProductSlugs),
  ])];
  const needSlugs = [...new Set([
    ...relationSlugs(payload.similarNeeds),
    ...stringArray(payload.similarNeedSlugs),
  ])];

  if (selfSlug && needSlugs.includes(selfSlug)) return "یک نیاز نمی‌تواند به خودش به‌عنوان نیاز مشابه متصل شود.";

  if (productSlugs.length) {
    const products = await prisma.product.findMany({
      where: { slug: { in: productSlugs }, status: { in: [ReviewStatus.approved, ReviewStatus.published] } },
      select: { slug: true },
    });
    const found = new Set(products.map((item) => item.slug));
    const invalid = productSlugs.filter((slug) => !found.has(slug));
    if (invalid.length) return `محصول مرتبط با slug «${invalid.join("، ")}» پیدا نشد یا هنوز عمومی نیست.`;
  }

  if (needSlugs.length) {
    const needs = await prisma.need.findMany({
      where: { slug: { in: needSlugs }, status: { in: [ReviewStatus.approved, ReviewStatus.published] } },
      select: { slug: true, metadata: true },
    });
    const found = new Set(needs.filter((item) => asRecord(item.metadata).allowPublic !== false).map((item) => item.slug));
    const invalid = needSlugs.filter((slug) => !found.has(slug));
    if (invalid.length) return `نیاز مشابه با slug «${invalid.join("، ")}» پیدا نشد، عمومی نیست یا هنوز منتشر نشده است.`;
  }
  return null;
}

async function userLabel(userId: string, fallback = "") {
  if (!userId) return fallback || "کاربر رواج";
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, username: true, phone: true } });
  return user?.name || user?.username || user?.phone || fallback || "کاربر رواج";
}

async function uniqueNeedSlug(base: string, currentId?: string) {
  const cleaned = makeSlug(base, "need");
  let slug = cleaned;
  let i = 1;
   
  while (await prisma.need.findFirst({ where: { slug, ...(currentId ? { NOT: { id: currentId } } : {}) }, select: { id: true } })) {
    slug = `${cleaned}-${i++}`;
  }
  return slug;
}

async function uniqueCampaignSlug(base: string, currentId?: string) {
  const cleaned = makeSlug(base, "campaign");
  let slug = cleaned;
  let i = 1;
   
  while (await prisma.campaign.findFirst({ where: { slug, ...(currentId ? { NOT: { id: currentId } } : {}) }, select: { id: true } })) {
    slug = `${cleaned}-${i++}`;
  }
  return slug;
}

async function writeContentAudit(
  ctx: ContentAdminContext,
  targetEntity: ContentEntity,
  a: { actionType: string; targetId: string; before?: unknown; after?: unknown; reason?: string | null },
) {
  return writeAdminAudit(ctx, {
    actionType: a.actionType,
    targetEntity,
    targetId: a.targetId,
    before: a.before,
    after: a.after,
    reason: a.reason,
  });
}

async function applyDueNeedSchedules() {
  const rows = await prisma.need.findMany({
    where: { status: { in: ADMIN_REVIEW_QUEUE_STATUSES } },
    select: { id: true, slug: true, title: true, authorUserId: true, metadata: true, status: true },
    take: 500,
  });
  const now = Date.now();
  const changed = await Promise.all(rows.map(async (row) => {
    const meta = asRecord(row.metadata);
    const dueAt = dateOrNull(meta.scheduledApprovalAt);
    if (!dueAt || dueAt.getTime() > now) return false;
    return prisma.$transaction(async (tx) => {
      const updated = await tx.need.updateMany({
        where: { id: row.id, status: row.status },
        data: {
          status: ReviewStatus.approved,
          publishedAt: dueAt,
          metadata: { ...meta, scheduledApprovalAt: "", approvedByScheduleAt: new Date().toISOString(), previousScheduledStatus: row.status } as Prisma.InputJsonValue,
        },
      });
      if (!updated.count) return false;
      await persistContentReviewDecision(tx, {
        kind: "need",
        entityId: row.id,
        entitySlug: row.slug,
        title: row.title,
        ownerUserId: row.authorUserId,
        beforeStatus: row.status,
        afterStatus: ReviewStatus.approved,
        targetHref: `/me/needs/${encodeURIComponent(row.slug)}`,
      });
      return true;
    });
  }));
  if (changed.some(Boolean)) await kickNotificationDispatch();
}

export async function listContentOwners(q = "") {
  const query = q.trim();
  const users = await prisma.user.findMany({
    where: query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { username: { contains: query, mode: "insensitive" } },
            { phone: { contains: query, mode: "insensitive" } },
            { email: { contains: query, mode: "insensitive" } },
            { city: { contains: query, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 150,
    select: { id: true, name: true, username: true, phone: true, email: true, city: true, avatar: true },
  });
  return users.map((u) => ({
    id: u.id,
    label: u.name || u.username || u.phone,
    name: u.name,
    username: u.username,
    phone: u.phone,
    email: u.email,
    city: u.city,
    avatar: u.avatar,
  }));
}

function buildNeedMeta(payload: ContentSavePayload, existingMeta: unknown, args: { title: string; slug: string; status: string; ownerName: string; coverImage: string; gallery: JsonRecord[] }) {
  const meta = asRecord(existingMeta);
  const tags = stringArray(payload.tags ?? meta.tags);
  const summary = str(payload.summary ?? payload.subtitle ?? meta.summary ?? meta.subtitle);
  const expectedPrice = intOrNull(payload.expectedPrice ?? meta.expectedPrice);
  const videoUrl = str(payload.videoUrl ?? meta.videoUrl);
  const scheduledApprovalAt = isoOrEmpty(payload.scheduledApprovalAt ?? meta.scheduledApprovalAt);
  const relatedProductSlugs = [...new Set([
    ...relationSlugs(payload.relatedProducts ?? meta.relatedProducts),
    ...stringArray(payload.relatedProductSlugs ?? meta.relatedProductSlugs ?? meta.relatedProductSlug),
  ])];
  const similarNeedSlugs = [...new Set([
    ...relationSlugs(payload.similarNeeds ?? meta.similarNeeds),
    ...stringArray(payload.similarNeedSlugs ?? meta.similarNeedSlugs ?? meta.similarNeedSlug),
  ])];
  const currentSolutions = safeJson(payload.currentSolutions ?? meta.currentSolutions, []);
  const hasTimelinePayload = Object.prototype.hasOwnProperty.call(payload, "timelineSteps");
  const hasStoredTimeline = Object.prototype.hasOwnProperty.call(meta, "timelineSteps") || Object.prototype.hasOwnProperty.call(meta, "customTimeline");
  const timelineSteps = hasTimelinePayload ? safeJson(payload.timelineSteps, []) : hasStoredTimeline ? safeJson(meta.timelineSteps ?? meta.customTimeline, []) : DEFAULT_NEED_TIMELINE_STEPS;
  const relatedProducts = relatedProductSlugs.map((slug) => ({ slug }));
  const similarNeeds = similarNeedSlugs.map((slug) => ({ slug }));
  const previousBuilderUpdateText = str(meta.builderUpdateText);
  const builderUpdateText = str(payload.builderUpdateText ?? meta.builderUpdateText);
  const builderTextChanged = Object.prototype.hasOwnProperty.call(payload, "builderUpdateText") && builderUpdateText !== previousBuilderUpdateText;
  const builderUpdateAt = builderUpdateText ? (builderTextChanged ? new Date().toISOString() : isoOrEmpty(meta.builderUpdateAt)) : "";
  return {
    ...meta,
    _kind: "need",
    contentKind: normalizeNeedContentKind(payload.contentKind ?? payload.sourceKind ?? meta.contentKind ?? meta.sourceKind),
    title: args.title,
    slug: args.slug,
    summary: summary || null,
    subtitle: summary || null,
    statusLabel: statusFa(args.status),
    publicStatus: publicStatusFromReview(args.status),
    expectedPrice,
    urgency: str(payload.urgency ?? meta.urgency) || null,
    tags,
    badges: stringArray(payload.badges ?? meta.badges ?? tags).slice(0, 4),
    referenceUrl: str(payload.referenceUrl ?? meta.referenceUrl) || null,
    relatedProducts,
    relatedProductSlugs,
    similarNeeds,
    similarNeedSlugs,
    currentSolutions,
    solutionStatus: str(payload.solutionStatus ?? meta.solutionStatus) || null,
    publicNeedBadge: payload.publicNeedBadge !== undefined
      ? str(payload.publicNeedBadge).slice(0, MAX_PUBLIC_NEED_BADGE_LENGTH)
      : readPublicNeedBadge(meta),
    stage: str(payload.stage ?? meta.stage) || null,
    currentSolution: str(payload.currentSolution ?? payload.problemContext ?? meta.currentSolution) || null,
    timelineSteps,
    customTimeline: timelineSteps,
    builderUpdateText: builderUpdateText || null,
    builderUpdateAt: builderUpdateText ? builderUpdateAt : null,
    allowPublic: bool(payload.allowPublic ?? meta.allowPublic, true),
    showTimeline: bool(payload.showTimeline ?? meta.showTimeline, true),
    cover: args.coverImage,
    coverImage: args.coverImage,
    image: args.coverImage,
    gallery: args.gallery,
    videoUrl,
    scheduledApprovalAt,
    ownerName: args.ownerName,
    authorName: args.ownerName,
    updatedByAdminAt: new Date().toISOString(),
  } as Prisma.InputJsonValue;
}

function toAdminNeed(n: AdminNeedRow, rankInfo?: NeedAdminRank | null) {
  const meta = asRecord(n.metadata);
  const gallery = galleryFrom({}, meta, n.title);
  const coverImage = str(meta.coverImage ?? meta.cover ?? meta.image) || gallery[0]?.src || "";
  const introVideo = gallery.find((item) => item.type === "video")?.src || str(meta.videoUrl);
  const tags = stringArray(meta.tags ?? meta.badges);
  const scheduledApprovalAt = str(meta.scheduledApprovalAt);
  const ownerName = n.author?.name || n.author?.username || n.author?.phone || str(meta.ownerName ?? meta.authorName) || "—";
  return {
    entity: "needs",
    id: n.id,
    title: n.title,
    name: n.title,
    slug: n.slug,
    summary: str(meta.summary ?? meta.subtitle) || (n.description?.slice(0, 96) ?? ""),
    subtitle: str(meta.summary ?? meta.subtitle) || (n.description?.slice(0, 96) ?? ""),
    description: n.description ?? "",
    category: normalizeContentCategory(n.category),
    status: n.status,
    statusLabel: statusFa(n.status),
    riskLevel: n.riskLevel,
    ownerId: n.authorUserId ?? "",
    ownerName,
    ownerPhone: n.author?.phone ?? "",
    ownerAvatar: n.author?.avatar ?? (str(meta.ownerAvatar ?? meta.authorAvatar) || null),
    rank: rankInfo ? `#${rankInfo.rank.toLocaleString("fa-IR")}` : "—",
    rankingScore: rankInfo?.score ?? 0,
    coverImage,
    gallery,
    videoUrl: introVideo,
    tags,
    badges: stringArray(meta.badges ?? tags),
    mediaCount: gallery.length,
    scheduledApprovalAt,
    publishedAt: n.publishedAt?.toISOString() ?? "",
    createdAt: n.createdAt.toISOString(),
    updatedAt: n.updatedAt.toISOString(),
    createdAtFa: fa(n.createdAt),
    updatedAtFa: fa(n.updatedAt),
    publishedAtFa: fa(n.publishedAt),
    audience: n.audience ?? "",
    expectedPrice: meta.expectedPrice ?? "",
    urgency: str(meta.urgency),
    referenceUrl: str(meta.referenceUrl),
    relatedProducts: safeJson(meta.relatedProducts, []),
    relatedProductSlugs: stringArray(meta.relatedProductSlugs ?? meta.relatedProductSlug),
    similarNeeds: safeJson(meta.similarNeeds, []),
    similarNeedSlugs: stringArray(meta.similarNeedSlugs ?? meta.similarNeedSlug),
    currentSolution: n.currentSolution ?? str(meta.currentSolution),
    currentSolutions: safeJson(meta.currentSolutions, []),
    solutionStatus: str(meta.solutionStatus),
    publicNeedBadge: readPublicNeedBadge(meta),
    stage: n.stage ?? str(meta.stage),
    timelineSteps: safeJson(meta.timelineSteps ?? meta.customTimeline, DEFAULT_NEED_TIMELINE_STEPS),
    builderUpdateText: str(meta.builderUpdateText ?? asRecord(meta.builderUpdate).text),
    builderUpdateAt: str(meta.builderUpdateAt ?? asRecord(meta.builderUpdate).date),
    allowPublic: meta.allowPublic ?? true,
    showTimeline: meta.showTimeline ?? true,
    problem: n.problem ?? "",
    solution: n.solution ?? "",
    demoUrl: n.demoUrl ?? "",
    readinessScore: n.readinessScore ?? "",
    wantsCount: n.wantsCount,
    testersCount: n.testersCount,
    willingToPayCount: n.willingToPayCount,
    followerCount: n.followerCount,
    commentCount: n.commentCount,
    collectedAmount: n.collectedAmount,
    contentKind: normalizeNeedContentKind(n.contentKind ?? meta.contentKind ?? meta.sourceKind),
    discussionCount: n._count?.discussions ?? 0,
    metadata: meta,
  };
}

function adminCampaignMediaRows(gallery: JsonRecord[], coverImage: string, videoUrl: string) {
  let coverAssigned = false;
  let videoAssigned = false;
  return gallery.flatMap((item, index) => {
    const src = str(item.src ?? item.url ?? item.publicUrl);
    if (!src) return [];
    const type: "image" | "video" = str(item.type) === "video" ? "video" : "image";
    let role: "cover" | "intro_video" | "gallery" = "gallery";
    if (type === "image" && !coverAssigned && (src === coverImage || (!coverImage && index === 0))) { role = "cover"; coverAssigned = true; }
    if (type === "video" && !videoAssigned && (src === videoUrl || !videoUrl)) { role = "intro_video"; videoAssigned = true; }
    return [{
      id: str(item.id) || undefined,
      type,
      role,
      url: src,
      posterUrl: nullable(item.poster ?? item.posterUrl),
      title: nullable(item.title),
      alt: nullable(item.alt ?? item.altText),
      sortOrder: index,
    }];
  });
}

function buildCampaignMeta(payload: ContentSavePayload, existingMeta: unknown, args: { title: string; slug: string; status: string; creatorName: string; coverImage: string; gallery: JsonRecord[]; goal: number }) {
  const meta = asRecord(existingMeta);
  // این مقادیر باید فقط از پرداخت‌های موفق محاسبه شوند، نه از metadata.
  delete meta.collected;
  delete meta.companions;
  delete meta.daysLeft;
  const subtitle = str(payload.subtitle ?? payload.summary ?? meta.subtitle);
  const description = str(payload.description ?? meta.description) || subtitle || args.title;
  const category = normalizeCampaignCategory(payload.category ?? meta.category);
  const stage = normalizeCampaignStage(payload.stage ?? meta.stage);
  const gift = str(payload.gift ?? meta.gift);
  const campaignType = normalizeCampaignType(payload.campaignType ?? meta.campaignType);
  const allowOpenSupport = payload.allowOpenSupport !== undefined
    ? bool(payload.allowOpenSupport)
    : meta.allowOpenSupport !== undefined
      ? bool(meta.allowOpenSupport)
      : parseCampaignAmount(payload.openSupportMinAmount ?? payload.minPledge ?? meta.openSupportMinAmount ?? meta.minPledge) > 0;
  const openSupportMinAmount = allowOpenSupport
    ? parseCampaignAmount(payload.openSupportMinAmount ?? payload.minPledge ?? meta.openSupportMinAmount ?? meta.minPledge)
    : 0;
  const refundPolicyNote = str(payload.refundPolicyNote ?? payload.refundPolicy ?? meta.refundPolicyNote);
  const badges = stringArray(payload.badges ?? payload.tags ?? meta.badges);
  const durationDays = normalizeCampaignDuration(payload.durationDays ?? meta.durationDays ?? 30);
  const scheduledApprovalAt = isoOrEmpty(payload.scheduledApprovalAt ?? meta.scheduledApprovalAt);
  const videoUrl = str(payload.videoUrl ?? meta.videoUrl);

  return {
    ...meta,
    _kind: "hamrahi",
    id: typeof meta.id === "number" ? meta.id : Date.now(),
    slug: args.slug,
    title: args.title,
    subtitle,
    summary: subtitle,
    description,
    category,
    stage,
    gift,
    badges,
    tags: stringArray(payload.tags ?? meta.tags ?? badges),
    image: args.coverImage,
    coverImage: args.coverImage,
    gallery: args.gallery,
    videoUrl,
    tone: str(meta.tone) || "shop",
    maker: args.creatorName,
    makerRole: str(payload.makerRole ?? meta.makerRole) || "سازنده همراهی",
    avatar: args.creatorName.slice(0, 1) || "ر",
    goal: args.goal,
    durationDays,
    enablePaymentsOnPublish: payload.enablePaymentsOnPublish !== undefined ? bool(payload.enablePaymentsOnPublish) : meta.enablePaymentsOnPublish !== false,
    publicStatus: publicStatusFromReview(args.status),
    campaignType,
    fundingModel: normalizeFundingModel(payload.fundingModel ?? meta.fundingModel),
    allowOpenSupport,
    openSupportMinAmount: allowOpenSupport ? openSupportMinAmount : null,
    minPledge: allowOpenSupport ? openSupportMinAmount : null,
    refundPolicyNote,
    roadmap: safeJson(payload.roadmap ?? meta.roadmap),
    faq: safeJson(payload.faq ?? meta.faq),
    scheduledApprovalAt,
    updatedByAdminAt: new Date().toISOString(),
  } as Prisma.InputJsonValue;
}

type CampaignAdminStats = { amount: number; supporters: number; paymentCount: number };
type CampaignAdminRefs = { productSlug?: string; needSlug?: string };

async function campaignAdminContext(rows: Array<{ id: string; productId: string | null; needId: string | null }>) {
  const campaignIds = rows.map((row) => row.id);
  const productIds = [...new Set(rows.map((row) => row.productId).filter((id): id is string => Boolean(id)))];
  const needIds = [...new Set(rows.map((row) => row.needId).filter((id): id is string => Boolean(id)))];
  const [paymentsResult, productsResult, needsResult] = await Promise.allSettled([
    campaignIds.length
      ? prisma.payment.findMany({
          where: { campaignId: { in: campaignIds }, status: PaymentStatus.success },
          select: { campaignId: true, userId: true, amount: true, metadata: true, campaignOrder: { select: { rewardShippingCost: true } } },
        })
      : Promise.resolve([]),
    productIds.length ? prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, slug: true } }) : Promise.resolve([]),
    needIds.length ? prisma.need.findMany({ where: { id: { in: needIds } }, select: { id: true, slug: true } }) : Promise.resolve([]),
  ]);
  if (paymentsResult.status === "rejected") console.error("[admin:campaigns] payment enrichment unavailable", paymentsResult.reason);
  if (productsResult.status === "rejected") console.error("[admin:campaigns] product link enrichment unavailable", productsResult.reason);
  if (needsResult.status === "rejected") console.error("[admin:campaigns] need link enrichment unavailable", needsResult.reason);
  const payments = paymentsResult.status === "fulfilled" ? paymentsResult.value : [];
  const products = productsResult.status === "fulfilled" ? productsResult.value : [];
  const needs = needsResult.status === "fulfilled" ? needsResult.value : [];
  const stats = new Map<string, CampaignAdminStats>();
  const userSets = new Map<string, Set<string>>();
  const guestCounts = new Map<string, number>();
  for (const payment of payments) {
    if (!payment.campaignId) continue;
    const current = stats.get(payment.campaignId) ?? { amount: 0, supporters: 0, paymentCount: 0 };
    current.amount += campaignPaymentContributionAmount(payment);
    current.paymentCount += 1;
    stats.set(payment.campaignId, current);
    if (payment.userId) {
      const set = userSets.get(payment.campaignId) ?? new Set<string>();
      set.add(payment.userId);
      userSets.set(payment.campaignId, set);
    } else {
      guestCounts.set(payment.campaignId, (guestCounts.get(payment.campaignId) ?? 0) + 1);
    }
  }
  if (paymentsResult.status === "fulfilled") {
    for (const id of campaignIds) {
      const current = stats.get(id) ?? { amount: 0, supporters: 0, paymentCount: 0 };
      current.supporters = (userSets.get(id)?.size ?? 0) + (guestCounts.get(id) ?? 0);
      stats.set(id, current);
    }
  }
  const productById = new Map(products.map((row) => [row.id, row.slug] as const));
  const needById = new Map(needs.map((row) => [row.id, row.slug] as const));
  const refs = new Map<string, CampaignAdminRefs>();
  for (const row of rows) refs.set(row.id, { productSlug: row.productId ? productById.get(row.productId) : undefined, needSlug: row.needId ? needById.get(row.needId) : undefined });
  return { stats, refs };
}


async function creatorSettlementForUser(userId: string) {
  const creator = await prisma.creator.findUnique({
    where: { userId },
    select: { metadata: true },
  });
  const metadata = asRecord(creator?.metadata);
  const iban = normalizeIranIban(metadata.settlementIban);
  const status = str(metadata.settlementIbanStatus) || (iban ? "pending" : "missing");
  return { iban, status, verified: status === "verified" && isValidIranIban(iban) };
}

async function resolveCampaignProduct(value: unknown) {
  const key = str(value);
  if (!key) return null;
  return prisma.product.findFirst({ where: { OR: [{ id: key }, { slug: decodeSlug(key) }] }, select: { id: true, slug: true } });
}

async function resolveCampaignNeed(value: unknown) {
  const key = str(value);
  if (!key) return null;
  return prisma.need.findFirst({ where: { OR: [{ id: key }, { slug: decodeSlug(key) }] }, select: { id: true, slug: true } });
}

function toAdminCampaign(c: AdminCampaignRow, stats?: CampaignAdminStats, refs?: CampaignAdminRefs) {
  const meta = asRecord(c.metadata);
  const gallery = Array.isArray(c.mediaItems)
    ? c.mediaItems.map((item: AdminCampaignMedia) => ({ id: item.id, type: item.type === "video" ? "video" : "image", role: item.role, src: item.url, poster: item.posterUrl ?? "", title: item.title ?? "", alt: item.alt ?? "", sortOrder: item.sortOrder }))
    : [];
  const coverImage = gallery.find((item) => item.role === "cover" && item.type === "image")?.src || gallery.find((item) => item.type === "image")?.src || "";
  const introVideo = gallery.find((item) => item.role === "intro_video" && item.type === "video")?.src || gallery.find((item) => item.type === "video")?.src || "";
  const tags = stringArray(meta.tags ?? meta.badges);
  const scheduledApprovalAt = c.scheduledPublishAt?.toISOString() ?? str(meta.scheduledApprovalAt);
  const ownerName = c.creator?.name || c.creator?.username || c.creator?.phone || str(meta.maker ?? meta.ownerName) || "—";
  return {
    entity: "campaigns",
    id: c.id,
    title: c.title,
    name: c.title,
    slug: c.slug,
    summary: c.summary ?? str(meta.subtitle) ?? "",
    subtitle: c.summary ?? str(meta.subtitle) ?? "",
    description: c.description ?? "",
    category: str(meta.category) || c.type || "همراهی",
    type: c.type ?? "hamrahi",
    campaignType: str(meta.campaignType),
    fundingModel: c.fundingModel || str(meta.fundingModel),
    lifecycleStatus: c.lifecycleStatus,
    fundStatus: c.fundStatus,
    endAt: c.endAt?.toISOString() ?? "",
    status: c.status,
    statusLabel: statusFa(c.status),
    riskLevel: c.riskLevel,
    ownerId: c.creatorId ?? "",
    creatorId: c.creatorId ?? "",
    ownerName,
    creatorName: ownerName,
    ownerPhone: c.creator?.phone ?? "",
    productId: refs?.productSlug ?? c.productId ?? "",
    needId: refs?.needSlug ?? c.needId ?? "",
    coverImage,
    image: coverImage,
    gallery,
    videoUrl: introVideo,
    tags,
    badges: stringArray(meta.badges ?? tags),
    mediaCount: gallery.length,
    stage: str(meta.stage),
    gift: str(meta.gift),
    makerRole: str(meta.makerRole),
    targetAmount: c.targetAmount ?? "",
    currentAmount: stats?.amount ?? c.currentAmount,
    supporterCount: stats?.supporters ?? c.supporterCount,
    feePercent: c.feePercent,
    paymentEnabled: c.paymentEnabled,
    enablePaymentsOnPublish: meta.enablePaymentsOnPublish !== false,
    refundPolicy: str(meta.refundPolicyNote) || c.refundPolicy || "",
    refundPolicyNote: str(meta.refundPolicyNote),
    deliveryDate: c.deliveryDate?.toISOString() ?? "",
    durationDays: meta.durationDays ?? meta.daysLeft ?? "",
    allowOpenSupport: meta.allowOpenSupport ?? (parseCampaignAmount(meta.minPledge) > 0),
    openSupportMinAmount: meta.openSupportMinAmount ?? meta.minPledge ?? "",
    minPledge: meta.openSupportMinAmount ?? meta.minPledge ?? "",
    rewards: Array.isArray(c.rewardTiers) && c.rewardTiers.length
      ? c.rewardTiers.map((reward: AdminCampaignReward) => ({ id: reward.legacyId || reward.id, databaseId: reward.id, title: reward.title, description: reward.description ?? "", kind: reward.kind, amount: reward.amount, minAmount: reward.amount, limit: reward.capacity ?? 0, delivery: reward.deliveryEstimate ?? "", deliveryEstimate: reward.deliveryEstimate ?? "", deliveryDaysAfterEnd: reward.deliveryDaysAfterEnd ?? 14, deliveryMethod: reward.kind === "physical" && !reward.requiresShipping ? "pickup" : reward.kind === "physical" ? "shipping" : "digital", requiresShipping: reward.requiresShipping, addressRequired: reward.addressRequired, perUserLimit: reward.perUserLimit ?? 0, shippingCost: reward.shippingCost ?? 0, pickupInstructions: reward.pickupInstructions ?? "", active: reward.active }))
      : Array.isArray(c.rewards) ? c.rewards : safeJson(c.rewards ?? meta.rewards),
    milestones: Array.isArray(c.milestones) ? c.milestones : safeJson(c.milestones ?? meta.milestones),
    roadmap: safeJson(meta.roadmap),
    faq: safeJson(meta.faq),
    scheduledApprovalAt,
    publishedAt: c.publishedAt?.toISOString() ?? "",
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    createdAtFa: fa(c.createdAt),
    updatedAtFa: fa(c.updatedAt),
    publishedAtFa: fa(c.publishedAt),
    paymentCount: stats?.paymentCount ?? c._count?.payments ?? 0,
    discussionCount: c._count?.discussions ?? 0,
    updateCount: c._count?.updates ?? 0,
    metadata: meta,
  };
}

export const ADMIN_CONTENT_SORTS = ["updated", "newest", "most_viewed", "popular", "most_discussed", "most_supported", "most_ready", "most_funded"] as const;
export type AdminContentSort = (typeof ADMIN_CONTENT_SORTS)[number];

function needOrderBy(sort: string): Prisma.NeedOrderByWithRelationInput[] {
  const value = ADMIN_CONTENT_SORTS.includes(sort as AdminContentSort) ? sort as AdminContentSort : "updated";
  const primary: Prisma.NeedOrderByWithRelationInput = value === "newest"
    ? { createdAt: "desc" }
    : value === "most_viewed"
      ? { wantsCount: "desc" }
      : value === "popular"
        ? { followerCount: "desc" }
        : value === "most_discussed"
          ? { commentCount: "desc" }
          : value === "most_supported"
            ? { willingToPayCount: "desc" }
            : value === "most_ready"
              ? { readinessScore: "desc" }
              : { updatedAt: "desc" };
  return [primary, { id: "desc" }];
}

function campaignOrderBy(sort: string): Prisma.CampaignOrderByWithRelationInput[] {
  const value = ADMIN_CONTENT_SORTS.includes(sort as AdminContentSort) ? sort as AdminContentSort : "updated";
  const primary: Prisma.CampaignOrderByWithRelationInput = value === "newest"
    ? { createdAt: "desc" }
    : value === "most_funded"
      ? { currentAmount: "desc" }
      : ["popular", "most_supported", "most_viewed"].includes(value)
        ? { supporterCount: "desc" }
        : value === "most_discussed"
          ? { discussions: { _count: "desc" } }
          : { updatedAt: "desc" };
  return [primary, { id: "desc" }];
}

export async function listAdminNeeds(params?: { q?: string; status?: string; risk?: string; sort?: string; contentKind?: "idea" | "need"; page?: number; pageSize?: number }) {
  await applyDueNeedSchedules();
  const q = str(params?.q);
  const status = str(params?.status);
  const risk = str(params?.risk);
  const page = Math.max(1, Number(params?.page) || 1);
  const pageSize = Math.min(100, Math.max(10, Number(params?.pageSize) || 50));
  const filters: Prisma.NeedWhereInput[] = [];
  if (q) {
    filters.push({ OR: ["title", "slug", "description", "category", "audience", "problem", "solution"].map((field) => ({
      [field]: { contains: q, mode: "insensitive" },
    })) as Prisma.NeedWhereInput[] });
  }
  if (params?.contentKind) filters.push({ contentKind: params.contentKind });
  const where: Prisma.NeedWhereInput = { ...(filters.length ? { AND: filters } : {}), status: { not: ReviewStatus.removed } };
  if (Object.values(ReviewStatus).includes(status as ReviewStatus) && status !== ReviewStatus.removed) where.status = status as ReviewStatus;
  if (Object.values(RiskLevel).includes(risk as RiskLevel)) where.riskLevel = risk as RiskLevel;

  const [rows, total] = await Promise.all([
    prisma.need.findMany({
      where,
      orderBy: needOrderBy(str(params?.sort)),
      select: adminNeedSelect,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.need.count({ where }),
  ]);
  // Keep the list endpoint bounded: interaction counters are loaded only for
  // the current page. Exact global ranking is intentionally reserved for the
  // detail view because calculating it scans every public need.
  const signals = await getNeedSignalCountsForSlugs(rows.map((row) => row.slug));
  const data = rows.map((row) => {
    const counts = signals.get(row.slug);
    const normalizedRow = counts ? { ...row, wantsCount: counts.support, testersCount: counts.tester, willingToPayCount: counts.willingToPay, followerCount: counts.follow } : row;
    return toAdminNeed(normalizedRow);
  });
  return { data, total, page, pageSize };
}

export async function getAdminNeed(idOrSlug: string) {
  await applyDueNeedSchedules();
  const lookup = decodeSlug(idOrSlug);
  const row = await prisma.need.findFirst({
    where: { OR: [{ id: lookup }, { slug: lookup }] },
    select: adminNeedSelect,
  });
  if (!row) return null;
  const [rank, counts] = await Promise.all([getNeedRank(row.slug).catch(() => null), getNeedSignalCounts(row.slug)]);
  const normalizedRow = { ...row, wantsCount: counts.support, testersCount: counts.tester, willingToPayCount: counts.willingToPay, followerCount: counts.follow };
  return toAdminNeed(normalizedRow, rank ? { rank: rank.rank, score: Number(rank.score.toFixed(2)) } : null);
}

export async function createAdminNeed(payload: ContentSavePayload, ctx: ContentAdminContext): Promise<AdminResult> {
  return mutatePublicDiscovery<AdminResult>(["product", "need", "campaign"], async () => {
    const title = str(payload.title ?? payload.name);
    const contentKind = normalizeNeedContentKind(payload.contentKind ?? payload.sourceKind);
    if (!title) return { ok: false, status: 400, error: "عنوان نیاز الزامی است." };
    if (!str(payload.description)) return { ok: false, status: 400, error: contentKind === "idea" ? "توضیح ایده الزامی است." : "زمینه و تجربه مسئله الزامی است." };
    if (!str(payload.category)) return { ok: false, status: 400, error: "دسته‌بندی نیاز الزامی است." };
    if (!str(payload.problem)) return { ok: false, status: 400, error: contentKind === "idea" ? "مسئله ایده الزامی است." : "صورت مسئله برای نیاز الزامی است." };
    if (contentKind === "idea" && !str(payload.solution)) return { ok: false, status: 400, error: "راه‌حل پیشنهادی برای ایده الزامی است." };
    const ownerId = str(payload.ownerId ?? payload.authorUserId);
    if (!ownerId) return { ok: false, status: 400, error: "برای ثبت نیاز به نام کاربر، کاربر مالک را انتخاب کن." };
    const owner = await prisma.user.findUnique({ where: { id: ownerId }, select: { id: true, name: true, username: true, phone: true, email: true } });
    if (!owner) return { ok: false, status: 404, error: "کاربر مالک پیدا نشد." };

    const scheduledApprovalAt = isoOrEmpty(payload.scheduledApprovalAt);
    const status = normalizeStatus(payload.status, scheduledApprovalAt);
    const requestedSlug = makeSlug(str(payload.slug) || title, "need");
    const referenceError = await validateNeedReferenceSlugs(payload, requestedSlug);
    if (referenceError) return { ok: false, status: 400, error: referenceError };
    const slug = await uniqueNeedSlug(requestedSlug);
    const ownerName = str(payload.ownerName ?? payload.authorName) || owner.name || owner.username || owner.phone || owner.email || "کاربر رواج";
    const gallery = galleryFrom(payload, {}, title);
    const coverImage = str(payload.coverImage ?? payload.image) || gallery[0]?.src || "";
    const meta = buildNeedMeta({ ...payload, contentKind }, {}, { title, slug, status, ownerName, coverImage, gallery });
    const publishAt = dateOrNull(payload.publishedAt) ?? (["approved", "published"].includes(status) ? new Date() : null);

    const row = await prisma.need.create({
      data: {
        slug,
        title,
        description: str(payload.description),
        category: normalizeContentCategory(payload.category),
        audience: nullable(payload.audience ?? payload.targetAudience),
        currentSolution: nullable(payload.currentSolution ?? payload.problemContext),
        status: status as ReviewStatus,
        riskLevel: normalizeRisk(payload.riskLevel) as RiskLevel,
        contentKind,
        stage: nullable(payload.stage),
        problem: nullable(payload.problem),
        solution: nullable(payload.solution),
        demoUrl: nullable(payload.demoUrl),
        readinessScore: intOrNull(payload.readinessScore),
        authorUserId: ownerId,
        wantsCount: 0,
        testersCount: 0,
        willingToPayCount: 0,
        followerCount: 0,
        commentCount: 0,
        collectedAmount: 0,
        metadata: meta,
        publishedAt: publishAt,
      },
      select: { id: true },
    });

    await writeContentAudit(ctx, "needs", {
      actionType: contentKind === "idea" ? "idea_create_as_user" : "need_create_as_user",
      targetId: row.id,
      after: { id: row.id, slug, title, ownerId, status, scheduledApprovalAt },
      reason: str(payload.reason) || (contentKind === "idea" ? "ثبت ایده توسط ادمین به نام کاربر" : "ثبت نیاز توسط ادمین به نام کاربر"),
    });
    return { ok: true, message: contentKind === "idea" ? "ایده به نام کاربر ثبت شد." : "نیاز به نام کاربر ثبت شد.", data: await getAdminNeed(row.id) };
  });
}

export async function updateAdminNeed(idOrSlug: string, payload: ContentSavePayload, ctx: ContentAdminContext): Promise<AdminResult> {
  return mutatePublicDiscovery<AdminResult>(["product", "need", "campaign"], async () => {
    const lookup = decodeSlug(idOrSlug);
    const current = await prisma.need.findFirst({ where: { OR: [{ id: lookup }, { slug: lookup }] }, select: adminNeedSelect });
    if (!current) return { ok: false, status: 404, error: "نیاز پیدا نشد." };
    const currentMeta = asRecord(current.metadata);
    const title = str(payload.title ?? payload.name) || current.title;
    const requestedSlug = str(payload.slug) || current.slug;
    const slug = requestedSlug !== current.slug ? await uniqueNeedSlug(requestedSlug, current.id) : current.slug;
    const hasReferencePayload = Object.prototype.hasOwnProperty.call(payload, "relatedProducts") || Object.prototype.hasOwnProperty.call(payload, "relatedProductSlugs") || Object.prototype.hasOwnProperty.call(payload, "similarNeeds") || Object.prototype.hasOwnProperty.call(payload, "similarNeedSlugs");
    if (hasReferencePayload) {
      const referenceError = await validateNeedReferenceSlugs(payload, slug);
      if (referenceError) return { ok: false, status: 400, error: referenceError };
    }
    const scheduledApprovalAt = isoOrEmpty(payload.scheduledApprovalAt ?? currentMeta.scheduledApprovalAt);
    const status = normalizeStatus(payload.status ?? current.status, scheduledApprovalAt);
    const ownerId = str(payload.ownerId ?? payload.authorUserId) || current.authorUserId || "";
    const ownerName = str(payload.ownerName ?? payload.authorName) || (ownerId ? await userLabel(ownerId, str(currentMeta.ownerName)) : str(currentMeta.ownerName));
    const gallery = galleryFrom(payload, currentMeta, title);
    const hasExplicitCover = Object.prototype.hasOwnProperty.call(payload, "coverImage") || Object.prototype.hasOwnProperty.call(payload, "image");
    const coverImage = hasExplicitCover
      ? str(payload.coverImage ?? payload.image)
      : str(currentMeta.coverImage ?? currentMeta.cover ?? currentMeta.image) || gallery[0]?.src || "";
    const contentKind = Object.prototype.hasOwnProperty.call(payload, "contentKind") || Object.prototype.hasOwnProperty.call(payload, "sourceKind")
      ? normalizeNeedContentKind(payload.contentKind ?? payload.sourceKind)
      : normalizeNeedContentKind(current.contentKind ?? currentMeta.contentKind ?? currentMeta.sourceKind);
    const nextProblem = payload.problem !== undefined ? str(payload.problem) : str(current.problem);
    const nextSolution = payload.solution !== undefined ? str(payload.solution) : str(current.solution);
    if (!nextProblem) return { ok: false, status: 400, error: contentKind === "idea" ? "مسئله ایده الزامی است." : "صورت مسئله برای نیاز الزامی است." };
    if (contentKind === "idea" && !nextSolution) return { ok: false, status: 400, error: "راه‌حل پیشنهادی برای ایده الزامی است." };
    const meta = buildNeedMeta({ ...payload, contentKind }, current.metadata, { title, slug, status, ownerName, coverImage, gallery });
    const publishAt = dateOrNull(payload.publishedAt) ?? (["approved", "published"].includes(status) ? current.publishedAt ?? new Date() : current.publishedAt);

    await prisma.$transaction(async (tx) => {
      await tx.need.update({
        where: { id: current.id },
      data: {
        slug,
        title,
        description: payload.description !== undefined ? str(payload.description) : current.description,
        category: payload.category !== undefined ? normalizeContentCategory(payload.category) : current.category,
        audience: payload.audience !== undefined || payload.targetAudience !== undefined ? nullable(payload.audience ?? payload.targetAudience) : current.audience,
        currentSolution: payload.currentSolution !== undefined || payload.problemContext !== undefined ? nullable(payload.currentSolution ?? payload.problemContext) : current.currentSolution,
        status: status as ReviewStatus,
        riskLevel: normalizeRisk(payload.riskLevel ?? current.riskLevel) as RiskLevel,
        contentKind,
        stage: payload.stage !== undefined ? nullable(payload.stage) : current.stage,
        problem: payload.problem !== undefined ? nullable(payload.problem) : current.problem,
        solution: payload.solution !== undefined ? nullable(payload.solution) : current.solution,
        demoUrl: payload.demoUrl !== undefined ? nullable(payload.demoUrl) : current.demoUrl,
        readinessScore: payload.readinessScore !== undefined ? intOrNull(payload.readinessScore) : current.readinessScore,
        authorUserId: ownerId || null,
        // شمارنده‌ها دادهٔ سیستمی‌اند و از فرم مدیریت قابل بازنویسی نیستند.
        wantsCount: current.wantsCount,
        testersCount: current.testersCount,
        willingToPayCount: current.willingToPayCount,
        followerCount: current.followerCount,
        commentCount: current.commentCount,
        collectedAmount: current.collectedAmount,
        metadata: meta,
        publishedAt: publishAt,
      },
        select: { id: true },
      });
      await persistContentReviewDecision(tx, {
        kind: "need",
        entityId: current.id,
        entitySlug: slug,
        title,
        ownerUserId: ownerId || null,
        ownerWorkspaceId: current.ownerWorkspaceId,
        actorAdminId: ctx.actorAdminId ?? null,
        beforeStatus: current.status,
        afterStatus: status,
        publicReason: str(payload.publicReason) || null,
        targetHref: `/me/needs/${encodeURIComponent(slug)}`,
      });
    });
    await kickNotificationDispatch();

    await writeContentAudit(ctx, "needs", {
      actionType: contentKind === "idea" ? "idea_update" : "need_update",
      targetId: current.id,
      before: { slug: current.slug, title: current.title, status: current.status, authorUserId: current.authorUserId },
      after: { slug, title, status, ownerId, scheduledApprovalAt },
      reason: str(payload.reason) || (contentKind === "idea" ? "ویرایش ایده از پنل ادمین" : "ویرایش نیاز از پنل ادمین"),
    });
    return { ok: true, message: contentKind === "idea" ? "ایده ذخیره شد." : "نیاز ذخیره شد.", data: await getAdminNeed(current.id) };
  });
}

export async function deleteAdminNeed(idOrSlug: string, ctx: ContentAdminContext): Promise<AdminResult> {
  return mutatePublicDiscovery<AdminResult>(["product", "need", "campaign"], async () => {
    const lookup = decodeSlug(idOrSlug);
    const current = await prisma.need.findFirst({ where: { OR: [{ id: lookup }, { slug: lookup }] }, select: adminNeedSelect });
    if (!current) return { ok: false, status: 404, error: "نیاز پیدا نشد." };
    const before = { id: current.id, slug: current.slug, title: current.title, status: current.status };
    const mode = "soft" as const;
    await prisma.need.update({ where: { id: current.id }, data: { status: ReviewStatus.removed }, select: { id: true } });
    await writeContentAudit(ctx, "needs", {
      actionType: "need_soft_delete",
      targetId: current.id,
      before,
      after: { deleted: false, status: "removed" },
      reason: "حذف نیاز از پنل ادمین",
    });
    return { ok: true, message: "نیاز به حالت حذف‌شده منتقل شد و تاریخچه آن حفظ شد.", data: { mode } };
  });
}

export async function listAdminCampaigns(params?: { q?: string; status?: string; risk?: string; sort?: string; page?: number; pageSize?: number }) {
  const q = str(params?.q);
  const status = str(params?.status);
  const risk = str(params?.risk);
  const page = Math.max(1, Number(params?.page) || 1);
  const pageSize = Math.min(100, Math.max(10, Number(params?.pageSize) || 50));
  const where: Prisma.CampaignWhereInput = { status: { not: ReviewStatus.removed } };
  if (q) {
    where.OR = ["title", "slug", "summary", "description", "type", "lifecycleStatus", "fundStatus"].map((field) => ({
      [field]: { contains: q, mode: "insensitive" },
    })) as Prisma.CampaignWhereInput[];
  }
  if (Object.values(ReviewStatus).includes(status as ReviewStatus) && status !== ReviewStatus.removed) where.status = status as ReviewStatus;
  if (Object.values(RiskLevel).includes(risk as RiskLevel)) where.riskLevel = risk as RiskLevel;

  const [rows, total] = await Promise.all([
    prisma.campaign.findMany({
      where,
      orderBy: campaignOrderBy(str(params?.sort)),
      select: adminCampaignSelect,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.campaign.count({ where }),
  ]);
  const context = await campaignAdminContext(rows);
  return { data: rows.map((row) => toAdminCampaign(row, context.stats.get(row.id), context.refs.get(row.id))), total, page, pageSize };
}

export async function getAdminCampaign(idOrSlug: string) {
  const lookup = decodeSlug(idOrSlug);
  const row = await prisma.campaign.findFirst({
    where: { OR: [{ id: lookup }, { slug: lookup }] },
    select: adminCampaignSelect,
  });
  if (!row) return null;
  const context = await campaignAdminContext([row]);
  return toAdminCampaign(row, context.stats.get(row.id), context.refs.get(row.id));
}

export async function createAdminCampaign(payload: ContentSavePayload, ctx: ContentAdminContext): Promise<AdminResult> {
  return mutatePublicDiscovery<AdminResult>(["product", "need", "campaign"], async () => {
    if (payload.bankAccountIban !== undefined) return { ok: false, status: 400, error: "شماره شبا فقط از مسیر اختصاصی حساب تسویه سازنده قابل تغییر است." };
    const title = str(payload.title ?? payload.name);
    if (!title) return { ok: false, status: 400, error: "عنوان همراهی الزامی است." };
    if (!str(payload.summary ?? payload.subtitle ?? payload.description)) return { ok: false, status: 400, error: "خلاصه/توضیح همراهی الزامی است." };
    const ownerId = str(payload.ownerId ?? payload.creatorId);
    if (!ownerId) return { ok: false, status: 400, error: "برای ثبت همراهی به نام کاربر، کاربر مالک را انتخاب کن." };
    const owner = await prisma.user.findUnique({ where: { id: ownerId }, select: { id: true, name: true, username: true, phone: true, email: true } });
    if (!owner) return { ok: false, status: 404, error: "کاربر مالک پیدا نشد." };

    const scheduledApprovalAt = isoOrEmpty(payload.scheduledApprovalAt);
    const status = normalizeStatus(payload.status, scheduledApprovalAt);
    const slug = await uniqueCampaignSlug(str(payload.slug) || title);
    const creatorName = str(payload.ownerName ?? payload.creatorName) || owner.name || owner.username || owner.phone || owner.email || "کاربر رواج";
    const gallery = galleryFrom(payload, {}, title);
    const coverImage = str(payload.coverImage ?? payload.image) || gallery[0]?.src || "";
    const goal = parseCampaignAmount(payload.targetAmount);
    const campaignType = normalizeCampaignType(payload.campaignType);
    const fundingModel = normalizeFundingModel(payload.fundingModel);
    const allowOpenSupport = payload.allowOpenSupport !== undefined
      ? bool(payload.allowOpenSupport)
      : parseCampaignAmount(payload.openSupportMinAmount ?? payload.minPledge) > 0;
    const openSupportMinAmount = allowOpenSupport ? parseCampaignAmount(payload.openSupportMinAmount ?? payload.minPledge) : 0;
    const paymentEnabled = bool(payload.paymentEnabled, false);
    const settlementAccount = await creatorSettlementForUser(ownerId);
    if (!coverImage) return { ok: false, status: 400, error: "کاور همراهی الزامی است." };
    if (paymentEnabled && !settlementAccount.verified) return { ok: false, status: 400, error: "برای فعال‌کردن پرداخت، حساب تسویه سازنده باید از تنظیمات حساب ثبت و توسط مدیریت تأیید شده باشد." };
    const [product, need] = await Promise.all([resolveCampaignProduct(payload.productId), resolveCampaignNeed(payload.needId)]);
    if (str(payload.productId) && !product) return { ok: false, status: 400, error: "محصول مرتبط پیدا نشد." };
    if (str(payload.needId) && !need) return { ok: false, status: 400, error: "نیاز مرتبط پیدا نشد." };
    const financial = validateCampaignFinancialTerms({
      campaignType, fundingModel, targetAmount: goal, allowOpenSupport, openSupportMinAmount, rewards: payload.rewards, hasProduct: Boolean(product),
    });
    if (!financial.ok) return { ok: false, status: 400, error: financial.errors[0] || "شرایط مالی همراهی معتبر نیست." };
    const refundPolicyNote = str(payload.refundPolicyNote ?? payload.refundPolicy);
    const normalizedPayload = { ...payload, campaignType, fundingModel, allowOpenSupport: financial.allowOpenSupport, openSupportMinAmount: financial.openSupportMinAmount, refundPolicyNote, rewards: financial.rewards };
    const metaBase = buildCampaignMeta(normalizedPayload, {}, { title, slug, status, creatorName, coverImage, gallery, goal });
    const scheduleAt = dateOrNull(scheduledApprovalAt);
    const publishAt = scheduleAt && scheduleAt > new Date() ? null : dateOrNull(payload.publishedAt) ?? (["approved", "published"].includes(status) ? new Date() : null);
    const wantsSchedule = Boolean(scheduleAt && scheduleAt > new Date() && ["approved", "published"].includes(str(payload.status)));
    const lifecycleStatus = wantsSchedule ? "scheduled" : ["approved", "published"].includes(status) ? "active" : status === "draft" ? "draft" : "pending_review";
    const durationDays = normalizeCampaignDuration(payload.durationDays);
    const endAt = lifecycleStatus === "active" || lifecycleStatus === "scheduled" ? calculateEndAt((wantsSchedule ? scheduleAt : publishAt) ?? new Date(), durationDays) : null;
    const deliveryDate = dateOrNull(payload.deliveryDate);
    if (campaignType === "pre-order" && !deliveryDate) return { ok: false, status: 400, error: "برای پیش‌خرید، زمان تقریبی تکمیل پروژه الزامی است." };
    const deliveryBoundary = endAt ?? calculateEndAt(new Date(), durationDays);
    if (deliveryDate && !deliveryDateIsAfterEnd(deliveryDate, deliveryBoundary)) return { ok: false, status: 400, error: "تاریخ تحویل باید حداقل از روز بعد از پایان همراهی باشد." };
    const meta = {
      ...(metaBase as unknown as Record<string, unknown>),
      deliveryLeadDays: campaignDeliveryLeadDays(deliveryDate, deliveryBoundary),
      enablePaymentsOnPublish: payload.enablePaymentsOnPublish !== undefined ? bool(payload.enablePaymentsOnPublish) : paymentEnabled,
    } as Prisma.InputJsonValue;
    const refundPolicy = [campaignFundingPolicyText(fundingModel), refundPolicyNote].filter(Boolean).join("\n\n");

    const row = await prisma.campaign.create({
      data: {
        slug,
        title,
        summary: nullable(payload.summary ?? payload.subtitle),
        description: nullable(payload.description ?? payload.summary ?? payload.subtitle),
        type: "hamrahi",
        status: status as ReviewStatus,
        lifecycleStatus,
        fundingModel,
        fundStatus: campaignInitialFundStatus(fundingModel),
        scheduledPublishAt: wantsSchedule ? scheduleAt : null,
        endAt,
        riskLevel: normalizeRisk(payload.riskLevel) as RiskLevel,
        creatorId: ownerId,
        productId: product?.id ?? null,
        needId: need?.id ?? null,
        targetAmount: goal,
        currentAmount: 0,
        supporterCount: 0,
        feePercent: payload.feePercent !== undefined ? normalizeCampaignFeePercent(payload.feePercent) : campaignPlatformFeePercent(),
        paymentEnabled: paymentEnabled && lifecycleStatus === "active",
        refundPolicy: nullable(refundPolicy),
        deliveryDate,
        rewards: safeJson(normalizedPayload.rewards) as Prisma.InputJsonValue,
        milestones: safeJson(normalizedPayload.milestones) as Prisma.InputJsonValue,
        metadata: meta,
        publishedAt: publishAt,
        rewardTiers: { create: financial.rewards.map((reward, index) => ({
          legacyId: reward.id,
          title: reward.title,
          description: reward.description || null,
          kind: reward.kind,
          amount: reward.amount,
          capacity: reward.limit,
          deliveryEstimate: reward.deliveryEstimate || null,
          deliveryDaysAfterEnd: reward.deliveryDaysAfterEnd,
          requiresShipping: reward.requiresShipping,
          addressRequired: reward.addressRequired,
          perUserLimit: reward.perUserLimit,
          shippingCost: reward.shippingCost,
          pickupInstructions: reward.pickupInstructions || null,
          sortOrder: index,
        })) },
        mediaItems: { create: adminCampaignMediaRows(gallery, coverImage, str(payload.videoUrl)).map((media) => ({
          type: media.type, role: media.role, url: media.url, posterUrl: media.posterUrl, title: media.title, alt: media.alt, sortOrder: media.sortOrder,
        })) },
      },
      select: { id: true },
    });

    await writeContentAudit(ctx, "campaigns", {
      actionType: "campaign_create_as_user",
      targetId: row.id,
      after: { id: row.id, slug, title, ownerId, status, scheduledApprovalAt },
      reason: str(payload.reason) || "ثبت همراهی توسط ادمین به نام کاربر",
    });
    return { ok: true, message: "همراهی به نام کاربر ثبت شد.", data: await getAdminCampaign(row.id) };
  });
}

export async function updateAdminCampaign(idOrSlug: string, payload: ContentSavePayload, ctx: ContentAdminContext): Promise<AdminResult> {
  return mutatePublicDiscovery<AdminResult>(["product", "need", "campaign"], async () => {
    if (payload.bankAccountIban !== undefined) return { ok: false, status: 400, error: "شماره شبا فقط از مسیر اختصاصی حساب تسویه سازنده قابل تغییر است." };
    const lookup = decodeSlug(idOrSlug);
    const current = await prisma.campaign.findFirst({ where: { OR: [{ id: lookup }, { slug: lookup }] }, select: adminCampaignSelect });
    if (!current) return { ok: false, status: 404, error: "همراهی پیدا نشد." };
    const currentMeta = asRecord(current.metadata);
    const title = str(payload.title ?? payload.name) || current.title;
    const requestedSlug = str(payload.slug) || current.slug;
    const slug = requestedSlug !== current.slug ? await uniqueCampaignSlug(requestedSlug, current.id) : current.slug;
    const scheduledApprovalAt = isoOrEmpty(payload.scheduledApprovalAt ?? currentMeta.scheduledApprovalAt);
    const status = normalizeStatus(payload.status ?? current.status, scheduledApprovalAt);
    const ownerId = str(payload.ownerId ?? payload.creatorId) || current.creatorId || "";
    if (ownerId) {
      const ownerExists = await prisma.user.findUnique({ where: { id: ownerId }, select: { id: true } });
      if (!ownerExists) return { ok: false, status: 404, error: "کاربر مالک پیدا نشد." };
    }
    const creatorName = str(payload.ownerName ?? payload.creatorName) || (ownerId ? await userLabel(ownerId, str(currentMeta.maker ?? currentMeta.ownerName)) : str(currentMeta.maker ?? currentMeta.ownerName));
    const gallery = galleryFrom(payload, currentMeta, title);
    const coverImage = str(payload.coverImage ?? payload.image ?? currentMeta.coverImage ?? currentMeta.image) || gallery[0]?.src || "";
    const goal = payload.targetAmount !== undefined ? parseCampaignAmount(payload.targetAmount) : current.targetAmount ?? parseCampaignAmount(currentMeta.goal);
    const campaignType = normalizeCampaignType(payload.campaignType ?? currentMeta.campaignType);
    const fundingModel = normalizeFundingModel(payload.fundingModel ?? current.fundingModel);
    const allowOpenSupport = payload.allowOpenSupport !== undefined
      ? bool(payload.allowOpenSupport)
      : currentMeta.allowOpenSupport !== undefined
        ? bool(currentMeta.allowOpenSupport)
        : parseCampaignAmount(payload.openSupportMinAmount ?? payload.minPledge ?? currentMeta.openSupportMinAmount ?? currentMeta.minPledge) > 0;
    const openSupportMinAmount = allowOpenSupport
      ? parseCampaignAmount(payload.openSupportMinAmount ?? payload.minPledge ?? currentMeta.openSupportMinAmount ?? currentMeta.minPledge)
      : 0;
    const paymentEnabled = payload.paymentEnabled !== undefined ? bool(payload.paymentEnabled) : current.paymentEnabled;
    const settlementAccount = ownerId ? await creatorSettlementForUser(ownerId) : { iban: "", status: "missing", verified: false };
    if (paymentEnabled && !settlementAccount.verified) return { ok: false, status: 400, error: "برای فعال‌کردن پرداخت، حساب تسویه سازنده باید از تنظیمات حساب ثبت و توسط مدیریت تأیید شده باشد." };
    const [product, need, context] = await Promise.all([
      payload.productId !== undefined ? resolveCampaignProduct(payload.productId) : Promise.resolve(undefined),
      payload.needId !== undefined ? resolveCampaignNeed(payload.needId) : Promise.resolve(undefined),
      campaignAdminContext([current]),
    ]);
    if (payload.productId !== undefined && str(payload.productId) && !product) return { ok: false, status: 400, error: "محصول مرتبط پیدا نشد." };
    if (payload.needId !== undefined && str(payload.needId) && !need) return { ok: false, status: 400, error: "نیاز مرتبط پیدا نشد." };
    const stats = context.stats.get(current.id) ?? { amount: 0, supporters: 0, paymentCount: 0 };
    const rewardInput = payload.rewards !== undefined ? payload.rewards : current.rewardTiers.map((reward) => ({
      id: reward.legacyId ?? reward.id, title: reward.title, description: reward.description ?? "", amount: reward.amount, limit: reward.capacity, kind: reward.kind, deliveryEstimate: reward.deliveryEstimate ?? "", deliveryDaysAfterEnd: reward.deliveryDaysAfterEnd ?? 14, requiresShipping: reward.requiresShipping, addressRequired: reward.addressRequired, perUserLimit: reward.perUserLimit, shippingCost: reward.shippingCost, pickupInstructions: reward.pickupInstructions ?? "", deliveryMethod: reward.kind === "physical" && !reward.requiresShipping ? "pickup" : reward.kind === "physical" ? "shipping" : "digital",
    }));
    const effectiveProductId = payload.productId !== undefined ? product?.id ?? null : current.productId;
    const financial = validateCampaignFinancialTerms({
      campaignType, fundingModel, targetAmount: goal, allowOpenSupport, openSupportMinAmount, rewards: rewardInput, hasProduct: Boolean(effectiveProductId),
    });
    if (!financial.ok) return { ok: false, status: 400, error: financial.errors[0] || "شرایط مالی همراهی معتبر نیست." };
    const refundPolicyNote = payload.refundPolicyNote !== undefined || payload.refundPolicy !== undefined
      ? str(payload.refundPolicyNote ?? payload.refundPolicy)
      : str(currentMeta.refundPolicyNote);
    const normalizedPayload = { ...payload, campaignType, fundingModel, allowOpenSupport: financial.allowOpenSupport, openSupportMinAmount: financial.openSupportMinAmount, refundPolicyNote, rewards: financial.rewards };
    const metaBase = buildCampaignMeta(normalizedPayload, current.metadata, { title, slug, status, creatorName, coverImage, gallery, goal });
    const scheduleAt = dateOrNull(scheduledApprovalAt);
    const publishAt = scheduleAt && scheduleAt > new Date() ? current.publishedAt : dateOrNull(payload.publishedAt) ?? (["approved", "published"].includes(status) ? current.publishedAt ?? new Date() : current.publishedAt);
    const wantsSchedule = Boolean(scheduleAt && scheduleAt > new Date() && (["approved", "published"].includes(str(payload.status)) || current.lifecycleStatus === "scheduled"));
    const lifecycleStatus = wantsSchedule ? "scheduled" : ["approved", "published"].includes(status) ? (current.lifecycleStatus === "paused" ? "paused" : "active") : status === "draft" ? "draft" : "pending_review";
    const durationDays = normalizeCampaignDuration(payload.durationDays ?? currentMeta.durationDays);
    const endAt = lifecycleStatus === "active" || lifecycleStatus === "scheduled" ? calculateEndAt((wantsSchedule ? scheduleAt : publishAt) ?? current.createdAt, durationDays) : null;
    const deliveryDate = payload.deliveryDate !== undefined ? dateOrNull(payload.deliveryDate) : current.deliveryDate;
    if (campaignType === "pre-order" && !deliveryDate) return { ok: false, status: 400, error: "برای پیش‌خرید، زمان تقریبی تکمیل پروژه الزامی است." };
    const deliveryBoundary = endAt ?? calculateEndAt(new Date(), durationDays);
    if (deliveryDate && !deliveryDateIsAfterEnd(deliveryDate, deliveryBoundary)) return { ok: false, status: 400, error: "تاریخ تحویل باید حداقل از روز بعد از پایان همراهی باشد." };
    const meta = {
      ...(metaBase as unknown as Record<string, unknown>),
      deliveryLeadDays: campaignDeliveryLeadDays(deliveryDate, deliveryBoundary),
      enablePaymentsOnPublish: payload.enablePaymentsOnPublish !== undefined
        ? bool(payload.enablePaymentsOnPublish)
        : currentMeta.enablePaymentsOnPublish !== false,
    } as Prisma.InputJsonValue;
    const rewards = payload.rewards !== undefined ? financial.rewards : undefined;
    const refundPolicy = [campaignFundingPolicyText(fundingModel), refundPolicyNote].filter(Boolean).join("\n\n");

    if (stats.paymentCount > 0) {
      const currentFinancial = validateCampaignFinancialTerms({
        campaignType: normalizeCampaignType(currentMeta.campaignType),
        fundingModel: normalizeFundingModel(current.fundingModel),
        targetAmount: current.targetAmount ?? 0,
        allowOpenSupport: currentMeta.allowOpenSupport !== undefined
          ? bool(currentMeta.allowOpenSupport)
          : parseCampaignAmount(currentMeta.openSupportMinAmount ?? currentMeta.minPledge) > 0,
        openSupportMinAmount: currentMeta.openSupportMinAmount ?? currentMeta.minPledge,
        rewards: current.rewardTiers.map((reward) => ({
          id: reward.legacyId ?? reward.id,
          title: reward.title,
          description: reward.description ?? "",
          amount: reward.amount,
          limit: reward.capacity,
          kind: reward.kind,
          deliveryEstimate: reward.deliveryEstimate ?? "",
          deliveryDaysAfterEnd: reward.deliveryDaysAfterEnd ?? 14,
          requiresShipping: reward.requiresShipping,
          addressRequired: reward.addressRequired,
          perUserLimit: reward.perUserLimit,
          shippingCost: reward.shippingCost,
          pickupInstructions: reward.pickupInstructions ?? "",
          deliveryMethod: reward.kind === "physical" && !reward.requiresShipping ? "pickup" : reward.kind === "physical" ? "shipping" : "digital",
        })),
        hasProduct: Boolean(current.productId),
      });
      const beforeFinancial = {
        targetAmount: current.targetAmount ?? 0,
        campaignType: normalizeCampaignType(currentMeta.campaignType),
        fundingModel: normalizeFundingModel(current.fundingModel),
        durationDays: normalizeCampaignDuration(currentMeta.durationDays),
        feePercent: current.feePercent,
        allowOpenSupport: currentFinancial.allowOpenSupport,
        openSupportMinAmount: currentFinancial.openSupportMinAmount,
        rewards: currentFinancial.rewards,
        refundPolicyNote: str(currentMeta.refundPolicyNote),
        deliveryDate: current.deliveryDate?.toISOString() ?? null,
      };
      const afterFinancial = {
        targetAmount: goal,
        campaignType,
        fundingModel,
        durationDays,
        feePercent: payload.feePercent !== undefined ? normalizeCampaignFeePercent(payload.feePercent, current.feePercent) : current.feePercent,
        allowOpenSupport: financial.allowOpenSupport,
        openSupportMinAmount: financial.openSupportMinAmount,
        rewards: financial.rewards,
        refundPolicyNote,
        deliveryDate: deliveryDate?.toISOString() ?? null,
      };
      if (JSON.stringify(beforeFinancial) !== JSON.stringify(afterFinancial)) {
        return { ok: false, status: 409, error: "پس از اولین پرداخت موفق، هدف، مدل مالی، کارمزد، مدت، سطح‌ها و شرایط تحویل حتی از پنل ادمین قابل تغییر نیستند. برای اصلاح استثنایی باید همراهی متوقف و پرونده مالی جداگانه ثبت شود." };
      }
    }

    const mediaChanged = payload.gallery !== undefined || payload.coverImage !== undefined || payload.image !== undefined || payload.videoUrl !== undefined;
    await prisma.$transaction(async (tx) => {
      await tx.campaign.update({
        where: { id: current.id },
        data: {
          slug,
          title,
          summary: payload.summary !== undefined || payload.subtitle !== undefined ? nullable(payload.summary ?? payload.subtitle) : current.summary,
          description: payload.description !== undefined ? nullable(payload.description) : current.description,
          type: "hamrahi",
          status: status as ReviewStatus,
          lifecycleStatus,
          fundingModel,
          fundStatus: stats.paymentCount === 0 ? campaignInitialFundStatus(fundingModel) : current.fundStatus,
          scheduledPublishAt: wantsSchedule ? scheduleAt : null,
          endAt,
          riskLevel: normalizeRisk(payload.riskLevel ?? current.riskLevel) as RiskLevel,
          creatorId: ownerId || null,
          productId: payload.productId !== undefined ? product?.id ?? null : current.productId,
          needId: payload.needId !== undefined ? need?.id ?? null : current.needId,
          targetAmount: goal,
          currentAmount: stats.amount,
          supporterCount: stats.supporters,
          feePercent: payload.feePercent !== undefined ? normalizeCampaignFeePercent(payload.feePercent, current.feePercent) : current.feePercent,
          paymentEnabled: paymentEnabled && lifecycleStatus === "active",
          refundPolicy: nullable(refundPolicy),
          deliveryDate,
          rewards: payload.rewards !== undefined ? (financial.rewards as Prisma.InputJsonValue) : undefined,
          milestones: payload.milestones !== undefined ? (safeJson(payload.milestones) as Prisma.InputJsonValue) : undefined,
          metadata: meta,
          publishedAt: publishAt,
        },
        select: { id: true },
      });
      if (rewards) {
        await syncCampaignRewards(tx, current.id, rewards.map((reward, index) => ({
          legacyId: reward.id,
          title: reward.title,
          description: reward.description || null,
          kind: reward.kind,
          amount: reward.amount,
          capacity: reward.limit,
          deliveryEstimate: reward.deliveryEstimate || null,
          deliveryDaysAfterEnd: reward.deliveryDaysAfterEnd,
          requiresShipping: reward.requiresShipping,
          addressRequired: reward.addressRequired,
          perUserLimit: reward.perUserLimit,
          shippingCost: reward.shippingCost,
          pickupInstructions: reward.pickupInstructions || null,
          sortOrder: index,
        })));
      }
      if (mediaChanged) {
        await syncCampaignMedia(tx, current.id, adminCampaignMediaRows(gallery, coverImage, str(payload.videoUrl ?? currentMeta.videoUrl)));
      }
      if (!wantsSchedule) {
        await persistContentReviewDecision(tx, {
          kind: "campaign",
          entityId: current.id,
          entitySlug: slug,
          title,
          ownerUserId: ownerId || null,
          ownerWorkspaceId: current.ownerWorkspaceId,
          actorAdminId: ctx.actorAdminId ?? null,
          beforeStatus: current.status,
          afterStatus: status,
          publicReason: str(payload.publicReason) || null,
          targetHref: `/me/campaigns/${encodeURIComponent(slug)}`,
        });
      }
    });
    await kickNotificationDispatch();

    await writeContentAudit(ctx, "campaigns", {
      actionType: "campaign_update",
      targetId: current.id,
      before: { slug: current.slug, title: current.title, status: current.status, creatorId: current.creatorId },
      after: { slug, title, status, ownerId, scheduledApprovalAt },
      reason: str(payload.reason) || "ویرایش همراهی از پنل ادمین",
    });
    return { ok: true, message: "همراهی ذخیره شد.", data: await getAdminCampaign(current.id) };
  });
}

export async function deleteAdminCampaign(idOrSlug: string, ctx: ContentAdminContext): Promise<AdminResult> {
  return mutatePublicDiscovery<AdminResult>(["product", "need", "campaign"], async () => {
    const lookup = decodeSlug(idOrSlug);
    const current = await prisma.campaign.findFirst({ where: { OR: [{ id: lookup }, { slug: lookup }] }, select: adminCampaignSelect });
    if (!current) return { ok: false, status: 404, error: "همراهی پیدا نشد." };
    const before = { id: current.id, slug: current.slug, title: current.title, status: current.status };
    const mode = "soft" as const;
    await prisma.campaign.update({ where: { id: current.id }, data: { status: ReviewStatus.removed, lifecycleStatus: "archived", paymentEnabled: false }, select: { id: true } });
    await writeContentAudit(ctx, "campaigns", {
      actionType: "campaign_soft_delete",
      targetId: current.id,
      before,
      after: { deleted: false, status: "removed" },
      reason: "حذف همراهی از پنل ادمین",
    });
    return { ok: true, message: "همراهی به حالت حذف‌شده منتقل شد و تاریخچه مالی آن حفظ شد.", data: { mode } };
  });
}
