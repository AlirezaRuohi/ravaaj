import crypto from "crypto";
import { Prisma, ReviewStatus, RiskLevel } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { slugify as makeSlug, decodeSlug } from "@/lib/slugify";
import { getNeedRank, listRankedNeeds } from "@/lib/data/ranking";
import { DEFAULT_NEED_TIMELINE_STEPS } from "@/lib/data/needs";
import { getNeedSignalCounts, getNeedSignalCountsForSlugs } from "@/lib/data/interactions";
import { normalizeContentCategory } from "@/lib/content-taxonomy";

export type ContentEntity = "needs" | "campaigns";
export type ContentAdminContext = { actorEmail?: string; actorAdminId?: string };

type JsonRecord = Record<string, unknown>;

type NeedAdminRank = { rank: number; score: number };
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

  // Need fields
  audience?: unknown;
  targetAudience?: unknown;
  currentSolution?: unknown;
  problemContext?: unknown;
  solutionStatus?: unknown;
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
  giftStatus?: unknown;
  makerRole?: unknown;
  productId?: unknown;
  needId?: unknown;
  targetAmount?: unknown;
  currentAmount?: unknown;
  supporterCount?: unknown;
  feePercent?: unknown;
  paymentEnabled?: unknown;
  refundPolicy?: unknown;
  deliveryDate?: unknown;
  durationDays?: unknown;
  minPledge?: unknown;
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
  // eslint-disable-next-line no-await-in-loop
  while (await prisma.need.findFirst({ where: { slug, ...(currentId ? { NOT: { id: currentId } } : {}) }, select: { id: true } })) {
    slug = `${cleaned}-${i++}`;
  }
  return slug;
}

async function uniqueCampaignSlug(base: string, currentId?: string) {
  const cleaned = makeSlug(base, "campaign");
  let slug = cleaned;
  let i = 1;
  // eslint-disable-next-line no-await-in-loop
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
  const last = await prisma.adminAuditLog.findFirst({ orderBy: { createdAt: "desc" }, select: { hash: true } });
  const previousHash = last?.hash ?? "GENESIS";
  const hash = crypto
    .createHash("sha256")
    .update(`${previousHash}|${targetEntity}|${a.targetId}|${a.actionType}|${Date.now()}`)
    .digest("hex");

  return prisma.adminAuditLog.create({
    data: {
      actorAdminId: ctx.actorAdminId ?? null,
      actorEmail: ctx.actorEmail ?? null,
      actionType: a.actionType,
      targetEntity,
      targetId: a.targetId,
      beforeValue: (a.before ?? {}) as Prisma.InputJsonValue,
      afterValue: (a.after ?? {}) as Prisma.InputJsonValue,
      reason: a.reason ?? null,
      ipAddress: "127.0.0.1",
      userAgent: "admin-panel/content-manager",
      previousHash,
      hash,
    },
  });
}

async function applyDueNeedSchedules() {
  const rows = await prisma.need.findMany({
    where: { status: { in: ADMIN_REVIEW_QUEUE_STATUSES } },
    select: { id: true, metadata: true, status: true },
    take: 500,
  });
  const now = Date.now();
  await Promise.all(rows.map(async (row) => {
    const meta = asRecord(row.metadata);
    const dueAt = dateOrNull(meta.scheduledApprovalAt);
    if (!dueAt || dueAt.getTime() > now) return;
    await prisma.need.update({
      where: { id: row.id },
      data: {
        status: ReviewStatus.approved,
        publishedAt: dueAt,
        metadata: { ...meta, scheduledApprovalAt: "", approvedByScheduleAt: new Date().toISOString(), previousScheduledStatus: row.status } as Prisma.InputJsonValue,
      },
    });
  }));
}

async function applyDueCampaignSchedules() {
  const rows = await prisma.campaign.findMany({
    where: { status: { in: ADMIN_REVIEW_QUEUE_STATUSES } },
    select: { id: true, metadata: true, status: true },
    take: 500,
  });
  const now = Date.now();
  await Promise.all(rows.map(async (row) => {
    const meta = asRecord(row.metadata);
    const dueAt = dateOrNull(meta.scheduledApprovalAt);
    if (!dueAt || dueAt.getTime() > now) return;
    await prisma.campaign.update({
      where: { id: row.id },
      data: {
        status: ReviewStatus.approved,
        publishedAt: dueAt,
        metadata: { ...meta, scheduledApprovalAt: "", approvedByScheduleAt: new Date().toISOString(), previousScheduledStatus: row.status } as Prisma.InputJsonValue,
      },
    });
  }));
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
    contentKind: str(payload.contentKind ?? payload.sourceKind ?? meta.contentKind ?? meta.sourceKind) || "need",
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

function toAdminNeed(n: any, rankInfo?: NeedAdminRank | null) {
  const meta = asRecord(n.metadata);
  const gallery = galleryFrom({}, meta, n.title);
  const coverImage = (n.coverImage ?? str(meta.coverImage ?? meta.cover ?? meta.image)) || gallery[0]?.src || "";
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
    videoUrl: str(meta.videoUrl),
    tags,
    badges: stringArray(meta.badges ?? tags),
    mediaCount: gallery.length + (str(meta.videoUrl) ? 1 : 0),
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
    currentSolutions: safeJson(meta.currentSolutions, []),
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
    contentKind: str(meta.contentKind ?? meta.sourceKind) || (String(n.stage ?? "").includes("ایده") ? "idea" : "need"),
    discussionCount: n._count?.discussions ?? 0,
    metadata: meta,
  };
}

function buildCampaignMeta(payload: ContentSavePayload, existingMeta: unknown, args: { title: string; slug: string; status: string; creatorName: string; coverImage: string; gallery: JsonRecord[]; goal: number; currentAmount: number; supporters: number }) {
  const meta = asRecord(existingMeta);
  const subtitle = str(payload.subtitle ?? payload.summary ?? meta.subtitle);
  const description = str(payload.description ?? meta.description) || subtitle || args.title;
  const category = str(payload.category ?? meta.category) || "همراهی";
  const stage = str(payload.stage ?? meta.stage) || "نمونه اولیه";
  const gift = str(payload.gift ?? meta.gift) || "هدیه همراهی";
  const badges = stringArray(payload.badges ?? payload.tags ?? meta.badges).length ? stringArray(payload.badges ?? payload.tags ?? meta.badges) : ["دعوت فعال"];
  const durationDays = intOrZero(payload.durationDays ?? meta.durationDays ?? meta.daysLeft) || 30;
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
    giftStatus: str(payload.giftStatus ?? meta.giftStatus) || "pending",
    badges,
    tags: stringArray(payload.tags ?? meta.tags ?? badges),
    image: args.coverImage,
    coverImage: args.coverImage,
    gallery: args.gallery,
    videoUrl,
    tone: str(meta.tone) || "shop",
    maker: args.creatorName,
    makerRole: str(payload.makerRole ?? meta.makerRole) || "سازنده دعوت به همراهی",
    avatar: args.creatorName.slice(0, 1) || "ر",
    collected: args.currentAmount,
    goal: args.goal,
    companions: args.supporters,
    daysLeft: durationDays,
    durationDays,
    verified: ["approved", "published"].includes(args.status),
    publicStatus: publicStatusFromReview(args.status),
    campaignType: str(payload.campaignType ?? meta.campaignType),
    fundingModel: str(payload.fundingModel ?? meta.fundingModel),
    minPledge: intOrNull(payload.minPledge ?? meta.minPledge),
    roadmap: safeJson(payload.roadmap ?? meta.roadmap),
    faq: safeJson(payload.faq ?? meta.faq),
    bankAccountIban: str(payload.bankAccountIban ?? meta.bankAccountIban),
    scheduledApprovalAt,
    updatedByAdminAt: new Date().toISOString(),
  } as Prisma.InputJsonValue;
}

function toAdminCampaign(c: any) {
  const meta = asRecord(c.metadata);
  const gallery = galleryFrom({}, meta, c.title);
  const coverImage = str(meta.coverImage ?? meta.image) || gallery[0]?.src || "";
  const tags = stringArray(meta.tags ?? meta.badges);
  const scheduledApprovalAt = str(meta.scheduledApprovalAt);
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
    fundingModel: str(meta.fundingModel),
    status: c.status,
    statusLabel: statusFa(c.status),
    riskLevel: c.riskLevel,
    ownerId: c.creatorId ?? "",
    creatorId: c.creatorId ?? "",
    ownerName,
    creatorName: ownerName,
    ownerPhone: c.creator?.phone ?? "",
    productId: c.productId ?? "",
    needId: c.needId ?? "",
    coverImage,
    image: coverImage,
    gallery,
    videoUrl: str(meta.videoUrl),
    tags,
    badges: stringArray(meta.badges ?? tags),
    mediaCount: gallery.length + (str(meta.videoUrl) ? 1 : 0),
    stage: str(meta.stage),
    gift: str(meta.gift),
    giftStatus: str(meta.giftStatus),
    makerRole: str(meta.makerRole),
    targetAmount: c.targetAmount ?? "",
    currentAmount: c.currentAmount,
    supporterCount: c.supporterCount,
    feePercent: c.feePercent,
    paymentEnabled: c.paymentEnabled,
    refundPolicy: c.refundPolicy ?? "",
    deliveryDate: c.deliveryDate?.toISOString() ?? "",
    durationDays: meta.durationDays ?? meta.daysLeft ?? "",
    minPledge: meta.minPledge ?? "",
    rewards: Array.isArray(c.rewards) ? c.rewards : safeJson(c.rewards ?? meta.rewards),
    milestones: Array.isArray(c.milestones) ? c.milestones : safeJson(c.milestones ?? meta.milestones),
    roadmap: safeJson(meta.roadmap),
    faq: safeJson(meta.faq),
    bankAccountIban: str(meta.bankAccountIban),
    scheduledApprovalAt,
    publishedAt: c.publishedAt?.toISOString() ?? "",
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    createdAtFa: fa(c.createdAt),
    updatedAtFa: fa(c.updatedAt),
    publishedAtFa: fa(c.publishedAt),
    paymentCount: c._count?.payments ?? 0,
    discussionCount: c._count?.discussions ?? 0,
    updateCount: c._count?.updates ?? 0,
    metadata: meta,
  };
}

export async function listAdminNeeds(params?: { q?: string; status?: string; risk?: string }) {
  await applyDueNeedSchedules();
  const rows = await prisma.need.findMany({
    orderBy: { updatedAt: "desc" },
    include: { author: { select: { id: true, name: true, username: true, phone: true, avatar: true } }, _count: { select: { discussions: true } } },
    take: 300,
  });
  const [ranked, signals] = await Promise.all([
    listRankedNeeds().catch(() => [] as Array<{ slug: string; rank: number; score: number }>),
    getNeedSignalCountsForSlugs(rows.map((row) => row.slug)),
  ]);
  const rankBySlug = new Map(ranked.map((item) => [item.slug, { rank: item.rank, score: item.score }] as const));
  let data = rows.map((row) => {
    const counts = signals.get(row.slug);
    const normalizedRow = counts ? { ...row, wantsCount: counts.support, testersCount: counts.tester, willingToPayCount: counts.willingToPay, followerCount: counts.follow } : row;
    return toAdminNeed(normalizedRow, rankBySlug.get(row.slug));
  });
  const q = str(params?.q).toLowerCase();
  if (q) data = data.filter((x: ReturnType<typeof toAdminNeed>) => JSON.stringify(x).toLowerCase().includes(q));
  const status = str(params?.status);
  if (status && status !== "all") data = data.filter((x: ReturnType<typeof toAdminNeed>) => x.status === status || String(x.status).includes(status));
  const risk = str(params?.risk);
  if (risk && risk !== "all") data = data.filter((x: ReturnType<typeof toAdminNeed>) => x.riskLevel === risk);
  return data;
}

export async function getAdminNeed(idOrSlug: string) {
  await applyDueNeedSchedules();
  const lookup = decodeSlug(idOrSlug);
  const row = await prisma.need.findFirst({
    where: { OR: [{ id: lookup }, { slug: lookup }] },
    include: { author: { select: { id: true, name: true, username: true, phone: true, avatar: true } }, _count: { select: { discussions: true } } },
  });
  if (!row) return null;
  const [rank, counts] = await Promise.all([getNeedRank(row.slug).catch(() => null), getNeedSignalCounts(row.slug)]);
  const normalizedRow = { ...row, wantsCount: counts.support, testersCount: counts.tester, willingToPayCount: counts.willingToPay, followerCount: counts.follow };
  return toAdminNeed(normalizedRow, rank ? { rank: rank.rank, score: Number(rank.score.toFixed(2)) } : null);
}

export async function createAdminNeed(payload: ContentSavePayload, ctx: ContentAdminContext): Promise<AdminResult> {
  const title = str(payload.title ?? payload.name);
  if (!title) return { ok: false, status: 400, error: "عنوان نیاز الزامی است." };
  if (!str(payload.description)) return { ok: false, status: 400, error: "توضیح نیاز الزامی است." };
  if (!str(payload.category)) return { ok: false, status: 400, error: "دسته‌بندی نیاز الزامی است." };
  const ownerId = str(payload.ownerId ?? payload.authorUserId);
  if (!ownerId) return { ok: false, status: 400, error: "برای ثبت نیاز به نام کاربر، کاربر مالک را انتخاب کن." };
  const owner = await prisma.user.findUnique({ where: { id: ownerId }, select: { id: true, name: true, username: true, phone: true } });
  if (!owner) return { ok: false, status: 404, error: "کاربر مالک پیدا نشد." };

  const scheduledApprovalAt = isoOrEmpty(payload.scheduledApprovalAt);
  const status = normalizeStatus(payload.status, scheduledApprovalAt);
  const requestedSlug = makeSlug(str(payload.slug) || title, "need");
  const referenceError = await validateNeedReferenceSlugs(payload, requestedSlug);
  if (referenceError) return { ok: false, status: 400, error: referenceError };
  const slug = await uniqueNeedSlug(requestedSlug);
  const ownerName = str(payload.ownerName ?? payload.authorName) || owner.name || owner.username || owner.phone;
  const gallery = galleryFrom(payload, {}, title);
  const coverImage = str(payload.coverImage ?? payload.image) || gallery[0]?.src || "";
  const meta = buildNeedMeta(payload, {}, { title, slug, status, ownerName, coverImage, gallery });
  const publishAt = dateOrNull(payload.publishedAt) ?? (["approved", "published"].includes(status) ? new Date() : null);

  const row = await prisma.need.create({
    data: {
      slug,
      title,
      description: str(payload.description),
      category: normalizeContentCategory(payload.category),
      audience: nullable(payload.audience ?? payload.targetAudience),
      currentSolution: null,
      status: status as ReviewStatus,
      riskLevel: normalizeRisk(payload.riskLevel) as RiskLevel,
      stage: null,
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
  });

  await writeContentAudit(ctx, "needs", {
    actionType: "need_create_as_user",
    targetId: row.id,
    after: { id: row.id, slug, title, ownerId, status, scheduledApprovalAt },
    reason: str(payload.reason) || "ثبت نیاز توسط ادمین به نام کاربر",
  });
  return { ok: true, message: "نیاز به نام کاربر ثبت شد.", data: await getAdminNeed(row.id) };
}

export async function updateAdminNeed(idOrSlug: string, payload: ContentSavePayload, ctx: ContentAdminContext): Promise<AdminResult> {
  const lookup = decodeSlug(idOrSlug);
  const current = await prisma.need.findFirst({ where: { OR: [{ id: lookup }, { slug: lookup }] } });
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
  const meta = buildNeedMeta(payload, current.metadata, { title, slug, status, ownerName, coverImage, gallery });
  const publishAt = dateOrNull(payload.publishedAt) ?? (["approved", "published"].includes(status) ? current.publishedAt ?? new Date() : current.publishedAt);

  await prisma.need.update({
    where: { id: current.id },
    data: {
      slug,
      title,
      description: payload.description !== undefined ? str(payload.description) : current.description,
      category: payload.category !== undefined ? normalizeContentCategory(payload.category) : current.category,
      audience: payload.audience !== undefined || payload.targetAudience !== undefined ? nullable(payload.audience ?? payload.targetAudience) : current.audience,
      currentSolution: null,
      status: status as ReviewStatus,
      riskLevel: normalizeRisk(payload.riskLevel ?? current.riskLevel) as RiskLevel,
      stage: null,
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
  });

  await writeContentAudit(ctx, "needs", {
    actionType: "need_update",
    targetId: current.id,
    before: { slug: current.slug, title: current.title, status: current.status, authorUserId: current.authorUserId },
    after: { slug, title, status, ownerId, scheduledApprovalAt },
    reason: str(payload.reason) || "ویرایش نیاز از پنل ادمین",
  });
  return { ok: true, message: "نیاز ذخیره شد.", data: await getAdminNeed(current.id) };
}

export async function deleteAdminNeed(idOrSlug: string, ctx: ContentAdminContext): Promise<AdminResult> {
  const lookup = decodeSlug(idOrSlug);
  const current = await prisma.need.findFirst({ where: { OR: [{ id: lookup }, { slug: lookup }] } });
  if (!current) return { ok: false, status: 404, error: "نیاز پیدا نشد." };
  const before = { id: current.id, slug: current.slug, title: current.title, status: current.status };
  let mode: "hard" | "soft" = "hard";
  try {
    await prisma.need.delete({ where: { id: current.id } });
  } catch {
    mode = "soft";
    await prisma.need.update({ where: { id: current.id }, data: { status: ReviewStatus.removed } });
  }
  await writeContentAudit(ctx, "needs", {
    actionType: mode === "hard" ? "need_delete" : "need_soft_delete",
    targetId: current.id,
    before,
    after: { deleted: mode === "hard", status: mode === "soft" ? "removed" : "deleted" },
    reason: "حذف نیاز از پنل ادمین",
  });
  return { ok: true, message: mode === "hard" ? "نیاز حذف شد." : "به‌خاطر وابستگی‌ها، نیاز به حالت حذف‌شده تغییر وضعیت داد.", data: { mode } };
}

export async function listAdminCampaigns(params?: { q?: string; status?: string; risk?: string }) {
  await applyDueCampaignSchedules();
  const rows = await prisma.campaign.findMany({
    orderBy: { updatedAt: "desc" },
    include: { creator: { select: { id: true, name: true, username: true, phone: true, avatar: true } }, _count: { select: { discussions: true, payments: true, updates: true } } },
    take: 300,
  });
  let data = rows.map(toAdminCampaign);
  const q = str(params?.q).toLowerCase();
  if (q) data = data.filter((x: ReturnType<typeof toAdminCampaign>) => JSON.stringify(x).toLowerCase().includes(q));
  const status = str(params?.status);
  if (status && status !== "all") data = data.filter((x: ReturnType<typeof toAdminCampaign>) => x.status === status || String(x.status).includes(status));
  const risk = str(params?.risk);
  if (risk && risk !== "all") data = data.filter((x: ReturnType<typeof toAdminCampaign>) => x.riskLevel === risk);
  return data;
}

export async function getAdminCampaign(idOrSlug: string) {
  await applyDueCampaignSchedules();
  const lookup = decodeSlug(idOrSlug);
  const row = await prisma.campaign.findFirst({
    where: { OR: [{ id: lookup }, { slug: lookup }] },
    include: { creator: { select: { id: true, name: true, username: true, phone: true, avatar: true } }, _count: { select: { discussions: true, payments: true, updates: true } } },
  });
  return row ? toAdminCampaign(row) : null;
}

export async function createAdminCampaign(payload: ContentSavePayload, ctx: ContentAdminContext): Promise<AdminResult> {
  const title = str(payload.title ?? payload.name);
  if (!title) return { ok: false, status: 400, error: "عنوان همراهی الزامی است." };
  if (!str(payload.summary ?? payload.subtitle ?? payload.description)) return { ok: false, status: 400, error: "خلاصه/توضیح همراهی الزامی است." };
  const ownerId = str(payload.ownerId ?? payload.creatorId);
  if (!ownerId) return { ok: false, status: 400, error: "برای ثبت همراهی به نام کاربر، کاربر مالک را انتخاب کن." };
  const owner = await prisma.user.findUnique({ where: { id: ownerId }, select: { id: true, name: true, username: true, phone: true } });
  if (!owner) return { ok: false, status: 404, error: "کاربر مالک پیدا نشد." };

  const scheduledApprovalAt = isoOrEmpty(payload.scheduledApprovalAt);
  const status = normalizeStatus(payload.status, scheduledApprovalAt);
  const slug = await uniqueCampaignSlug(str(payload.slug) || title);
  const creatorName = str(payload.ownerName ?? payload.creatorName) || owner.name || owner.username || owner.phone;
  const gallery = galleryFrom(payload, {}, title);
  const coverImage = str(payload.coverImage ?? payload.image) || gallery[0]?.src || "/images/hamrahi/cards/instagram-order-manager.webp";
  const goal = intOrZero(payload.targetAmount);
  const currentAmount = intOrZero(payload.currentAmount);
  const supporters = intOrZero(payload.supporterCount);
  const meta = buildCampaignMeta(payload, {}, { title, slug, status, creatorName, coverImage, gallery, goal, currentAmount, supporters });
  const publishAt = dateOrNull(payload.publishedAt) ?? (["approved", "published"].includes(status) ? new Date() : null);

  const row = await prisma.campaign.create({
    data: {
      slug,
      title,
      summary: nullable(payload.summary ?? payload.subtitle),
      description: nullable(payload.description ?? payload.summary ?? payload.subtitle),
      type: nullable(payload.type ?? payload.campaignType) ?? "hamrahi",
      status: status as ReviewStatus,
      riskLevel: normalizeRisk(payload.riskLevel) as RiskLevel,
      creatorId: ownerId,
      productId: nullable(payload.productId),
      needId: nullable(payload.needId),
      targetAmount: goal || null,
      currentAmount,
      supporterCount: supporters,
      feePercent: floatOrZero(payload.feePercent),
      paymentEnabled: bool(payload.paymentEnabled, false),
      refundPolicy: nullable(payload.refundPolicy),
      deliveryDate: dateOrNull(payload.deliveryDate),
      rewards: safeJson(payload.rewards) as Prisma.InputJsonValue,
      milestones: safeJson(payload.milestones) as Prisma.InputJsonValue,
      metadata: meta,
      publishedAt: publishAt,
    },
  });

  await writeContentAudit(ctx, "campaigns", {
    actionType: "campaign_create_as_user",
    targetId: row.id,
    after: { id: row.id, slug, title, ownerId, status, scheduledApprovalAt },
    reason: str(payload.reason) || "ثبت همراهی توسط ادمین به نام کاربر",
  });
  return { ok: true, message: "همراهی به نام کاربر ثبت شد.", data: await getAdminCampaign(row.id) };
}

export async function updateAdminCampaign(idOrSlug: string, payload: ContentSavePayload, ctx: ContentAdminContext): Promise<AdminResult> {
  const lookup = decodeSlug(idOrSlug);
  const current = await prisma.campaign.findFirst({ where: { OR: [{ id: lookup }, { slug: lookup }] } });
  if (!current) return { ok: false, status: 404, error: "همراهی پیدا نشد." };
  const currentMeta = asRecord(current.metadata);
  const title = str(payload.title ?? payload.name) || current.title;
  const requestedSlug = str(payload.slug) || current.slug;
  const slug = requestedSlug !== current.slug ? await uniqueCampaignSlug(requestedSlug, current.id) : current.slug;
  const scheduledApprovalAt = isoOrEmpty(payload.scheduledApprovalAt ?? currentMeta.scheduledApprovalAt);
  const status = normalizeStatus(payload.status ?? current.status, scheduledApprovalAt);
  const ownerId = str(payload.ownerId ?? payload.creatorId) || current.creatorId || "";
  const creatorName = str(payload.ownerName ?? payload.creatorName) || (ownerId ? await userLabel(ownerId, str(currentMeta.maker ?? currentMeta.ownerName)) : str(currentMeta.maker ?? currentMeta.ownerName));
  const gallery = galleryFrom(payload, currentMeta, title);
  const coverImage = str(payload.coverImage ?? payload.image ?? currentMeta.coverImage ?? currentMeta.image) || gallery[0]?.src || "/images/hamrahi/cards/instagram-order-manager.webp";
  const goal = payload.targetAmount !== undefined ? intOrZero(payload.targetAmount) : current.targetAmount ?? intOrZero(currentMeta.goal);
  const currentAmount = payload.currentAmount !== undefined ? intOrZero(payload.currentAmount) : current.currentAmount;
  const supporters = payload.supporterCount !== undefined ? intOrZero(payload.supporterCount) : current.supporterCount;
  const meta = buildCampaignMeta(payload, current.metadata, { title, slug, status, creatorName, coverImage, gallery, goal, currentAmount, supporters });
  const publishAt = dateOrNull(payload.publishedAt) ?? (["approved", "published"].includes(status) ? current.publishedAt ?? new Date() : current.publishedAt);

  await prisma.campaign.update({
    where: { id: current.id },
    data: {
      slug,
      title,
      summary: payload.summary !== undefined || payload.subtitle !== undefined ? nullable(payload.summary ?? payload.subtitle) : current.summary,
      description: payload.description !== undefined ? nullable(payload.description) : current.description,
      type: payload.type !== undefined || payload.campaignType !== undefined ? nullable(payload.type ?? payload.campaignType) ?? "hamrahi" : current.type,
      status: status as ReviewStatus,
      riskLevel: normalizeRisk(payload.riskLevel ?? current.riskLevel) as RiskLevel,
      creatorId: ownerId || null,
      productId: payload.productId !== undefined ? nullable(payload.productId) : current.productId,
      needId: payload.needId !== undefined ? nullable(payload.needId) : current.needId,
      targetAmount: payload.targetAmount !== undefined ? (goal || null) : current.targetAmount,
      currentAmount,
      supporterCount: supporters,
      feePercent: payload.feePercent !== undefined ? floatOrZero(payload.feePercent) : current.feePercent,
      paymentEnabled: payload.paymentEnabled !== undefined ? bool(payload.paymentEnabled) : current.paymentEnabled,
      refundPolicy: payload.refundPolicy !== undefined ? nullable(payload.refundPolicy) : current.refundPolicy,
      deliveryDate: payload.deliveryDate !== undefined ? dateOrNull(payload.deliveryDate) : current.deliveryDate,
      rewards: payload.rewards !== undefined ? (safeJson(payload.rewards) as Prisma.InputJsonValue) : undefined,
      milestones: payload.milestones !== undefined ? (safeJson(payload.milestones) as Prisma.InputJsonValue) : undefined,
      metadata: meta,
      publishedAt: publishAt,
    },
  });

  await writeContentAudit(ctx, "campaigns", {
    actionType: "campaign_update",
    targetId: current.id,
    before: { slug: current.slug, title: current.title, status: current.status, creatorId: current.creatorId },
    after: { slug, title, status, ownerId, scheduledApprovalAt },
    reason: str(payload.reason) || "ویرایش همراهی از پنل ادمین",
  });
  return { ok: true, message: "همراهی ذخیره شد.", data: await getAdminCampaign(current.id) };
}

export async function deleteAdminCampaign(idOrSlug: string, ctx: ContentAdminContext): Promise<AdminResult> {
  const lookup = decodeSlug(idOrSlug);
  const current = await prisma.campaign.findFirst({ where: { OR: [{ id: lookup }, { slug: lookup }] } });
  if (!current) return { ok: false, status: 404, error: "همراهی پیدا نشد." };
  const before = { id: current.id, slug: current.slug, title: current.title, status: current.status };
  let mode: "hard" | "soft" = "hard";
  try {
    await prisma.campaign.delete({ where: { id: current.id } });
  } catch {
    mode = "soft";
    await prisma.campaign.update({ where: { id: current.id }, data: { status: ReviewStatus.removed } });
  }
  await writeContentAudit(ctx, "campaigns", {
    actionType: mode === "hard" ? "campaign_delete" : "campaign_soft_delete",
    targetId: current.id,
    before,
    after: { deleted: mode === "hard", status: mode === "soft" ? "removed" : "deleted" },
    reason: "حذف همراهی از پنل ادمین",
  });
  return { ok: true, message: mode === "hard" ? "همراهی حذف شد." : "به‌خاطر وابستگی‌ها، همراهی به حالت حذف‌شده تغییر وضعیت داد.", data: { mode } };
}
