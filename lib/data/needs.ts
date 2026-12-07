import { kickNotificationDispatch, persistContentSubmittedEvents } from "@/lib/notifications/business-events";
import { PublicRequestError } from "@/lib/http/public-request-error";
import { PaymentStatus, Prisma, ReviewStatus, type Need } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { publicReadCache } from "@/lib/cache/public-discovery";
import { requestMemo } from "@/lib/cache/request-memo";
import { readBatches } from "@/lib/pagination/read-batches";
import { retainPublicDiscovery } from "@/lib/data/discovery-visibility";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { slugify as makeSlug, decodeSlug } from "@/lib/slugify";
import { getNeedRank } from "@/lib/data/ranking";
import { getNeedSignalCounts, getNeedSignalCountsForSlugs } from "@/lib/data/interactions";
import { readPublicNeedBadge } from "@/lib/needs/public-badge";
import { NEED_SOLUTION_STATUS, needUrgencyLabel, normalizeContentCategory, normalizeNeedTags, normalizeNeedUrgency, type NeedSolutionStatus } from "@/lib/content-taxonomy";
import { isTrustedPersistedMediaUrl } from "@/lib/media/public-url";
import { queueContentEditRequest } from "@/lib/data/content-review";
import { applyNeedConnectionCommand, type NeedConnectionCommand } from "@/lib/data/need-connections";
import { userCanManageOwnedEntity } from "@/lib/workspaces/service";
import { resolvePublisherIdentity } from "@/lib/public-profiles/publisher-identity";
import { validateNeedSubmission } from "@/lib/needs/submission-validation";

const PUBLIC_REVIEW_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];

type JsonRecord = Record<string, unknown>;
type ManagedProductRef = { title?: string; slug: string; subtitle?: string };
type ManagedNeedRef = { title?: string; slug: string };

export class NeedReferenceValidationError extends PublicRequestError {
  constructor(message: string) {
    super(message);
    this.name = "NeedReferenceValidationError";
  }
}

export class NeedValidationError extends PublicRequestError {
  constructor(message: string) {
    super(message);
    this.name = "NeedValidationError";
  }
}

export type NeedCurrentSolution = {
  title: string;
  description: string;
  badge?: string;
};

export type NeedTimelineStatus = "done" | "current" | "planned";
export type NeedTimelineStep = {
  title: string;
  date?: string;
  status: NeedTimelineStatus;
};

export type NeedSubmission = {
  title: string;
  slug?: string;
  category?: string;
  description: string;
  summary?: string;
  subtitle?: string;
  currentSolutions?: unknown;
  ideaMaturity?: string;
  contentKind?: "idea" | "need";
  targetAudience?: string;
  audience?: string;
  expectedPrice?: string | number;
  urgency?: string;
  tags?: string[];
  referenceUrl?: string;
  coverImageUrl?: string;
  allowPublic?: boolean;
  relatedProducts?: unknown;
  relatedProductSlugs?: unknown;
  similarNeeds?: unknown;
  similarNeedSlugs?: unknown;
  timelineSteps?: unknown;
  showTimeline?: boolean;
  builderUpdate?: unknown;
  builderUpdateText?: unknown;
  builderUpdateAt?: unknown;
  problem?: string;
  // در «نیاز» نتیجه/ویژگی مورد انتظار از راه‌حل است؛ در «ایده» همان راه‌حل پیشنهادی است.
  solution?: string;
  demoUrl?: string;
  ownerWorkspaceId?: string;
};

export type NeedDetailView = {
  slug: string;
  category: string;
  tag: string;
  title: string;
  summary: string;
  description: string;
  author: string;
  authorAvatar?: string | null;
  authorSlug?: string | null;
  authorOrganizationType?: string | null;
  authorProfileHref?: string | null;
  authorPlusBadge?: boolean;
  cover?: string | null;
  rank: string;
  supportCount: number;
  testers: number;
  payers: number;
  followers: number;
  expectedPrice: number;
  weeklyGrowth: number;
  collectedAmount: number;
  paymentDistribution: { label: string; percent: number }[];
  paymentCount: number;
  relatedProducts: { title: string; slug: string; subtitle: string; icon?: string | null }[];
  relatedCampaigns: { title: string; slug: string; subtitle: string; stage?: string | null; supporterCount: number }[];
  relatedCampaign?: { title: string; slug: string; subtitle: string; stage?: string | null; supporterCount: number } | null;
  similarNeeds: { title: string; slug: string; support: number }[];
  timelineSteps: NeedTimelineStep[];
  showTimeline: boolean;
  introducedAt: string;
  lastUpdate: string;
  builderUpdate?: { text: string; date?: string } | null;
  currentSolutions?: NeedCurrentSolution[];
  audience?: string | null;
  problem?: string | null;
  solution?: string | null;
  demoUrl?: string | null;
  urgency?: string | null;
  tags?: string[];
  referenceUrl?: string | null;
  reviewStatus?: ReviewStatus;
  ownerPreview?: boolean;
};

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

function positiveNumber(value: unknown): number | null {
  const normalized = str(value)
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[^\d.]/g, "");
  const number = Number(normalized);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function asRecord(value: unknown): JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? { ...(value as JsonRecord) } : {};
}

function parseJsonValue(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const text = value.trim();
  if (!text || !["[", "{"].includes(text[0] ?? "")) return value;
  try { return JSON.parse(text); } catch { return value; }
}

function objectArray(value: unknown): JsonRecord[] {
  const parsed = parseJsonValue(value);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((x): x is JsonRecord => typeof x === "object" && x !== null && !Array.isArray(x)).map((x) => ({ ...x }));
}

function stringArray(value: unknown): string[] {
  const parsed = parseJsonValue(value);
  if (Array.isArray(parsed)) return [...new Set(parsed.map(str).filter(Boolean))];
  return [...new Set(str(value).split(/[،,؛;\n\r]+/g).map((x) => x.trim()).filter(Boolean))];
}

function faNeedDate(d: Date): string {
  try { return d.toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }); }
  catch { return d.toISOString().slice(0, 10); }
}

function splitManagedLine(line: string) {
  return line.split("|").map((part) => part.trim());
}

export const DEFAULT_NEED_TIMELINE_STEPS: NeedTimelineStep[] = [
  { title: "ثبت نیاز", date: "شروع مسیر", status: "done" },
  { title: "اعتبارسنجی با کاربران", date: "در انتظار مشارکت", status: "current" },
  { title: "جمع‌آوری حمایت و تستر", date: "پس از اعتبارسنجی", status: "planned" },
  { title: "دعوت سازنده یا همراهی", date: "پس از رسیدن به شواهد کافی", status: "planned" },
  { title: "ساخت نسخه اولیه محصول", date: "پس از شروع همراهی", status: "planned" },
];

function defaultNeedTimelineSteps(): NeedTimelineStep[] {
  return DEFAULT_NEED_TIMELINE_STEPS.map((step) => ({ ...step }));
}

function normalizeTimelineStatus(value: unknown, legacyDone?: unknown): NeedTimelineStatus {
  const raw = str(value).toLowerCase();
  if (["done", "completed", "complete", "انجام‌شده", "انجام شده", "تکمیل‌شده", "تکمیل شده"].includes(raw)) return "done";
  if (["current", "active", "در حال انجام", "مرحله فعلی", "فعلی"].includes(raw)) return "current";
  if (["planned", "pending", "todo", "برنامه‌ریزی‌شده", "برنامه ریزی شده", "در انتظار"].includes(raw)) return "planned";
  if (typeof legacyDone === "boolean") return legacyDone ? "done" : "planned";
  return "planned";
}

function parseManagedProducts(value: unknown): ManagedProductRef[] {
  const rows = objectArray(value)
    .map((item): ManagedProductRef => ({ title: str(item.title) || undefined, slug: str(item.slug), subtitle: str(item.subtitle ?? item.tagline ?? item.description) || undefined }))
    .filter((item) => item.slug);
  if (rows.length) return rows;
  return stringArray(value).map((line) => {
    const [slug, title, subtitle] = splitManagedLine(line);
    return { slug: slug || line, title: title || undefined, subtitle: subtitle || undefined };
  });
}

function parseManagedNeeds(value: unknown): ManagedNeedRef[] {
  const rows = objectArray(value)
    .map((item): ManagedNeedRef => ({ title: str(item.title) || undefined, slug: str(item.slug) }))
    .filter((item) => item.slug);
  if (rows.length) return rows;
  return stringArray(value).map((line) => {
    const [slug, title] = splitManagedLine(line);
    return { slug: slug || line, title: title || undefined };
  });
}

function parseCurrentSolutions(value: unknown): NeedCurrentSolution[] {
  const rows = objectArray(value)
    .map((item) => ({ title: str(item.title), description: str(item.description ?? item.text ?? item.problem), badge: str(item.badge) || undefined }))
    .filter((item) => item.title || item.description)
    .map((item) => ({ title: item.title || "راه‌حل فعلی", description: item.description || item.title, badge: item.badge }));
  if (rows.length) return rows;
  return stringArray(value).map((line) => {
    const [title, description, badge] = splitManagedLine(line);
    return { title: title || "راه‌حل فعلی", description: description || title || line, badge: badge || undefined };
  });
}

function parseTimelineSteps(value: unknown): NeedTimelineStep[] {
  const rows = objectArray(value)
    .map((item) => ({
      title: str(item.title ?? item.name ?? item.label),
      date: str(item.date ?? item.time ?? item.dueAt) || undefined,
      status: normalizeTimelineStatus(item.status, item.done ?? item.completed ?? item.isDone),
    }))
    .filter((item) => item.title);
  if (rows.length) return rows;
  return stringArray(value).map((line) => {
    const [title, date, status] = splitManagedLine(line);
    return { title: title || line, date: date || undefined, status: normalizeTimelineStatus(status) };
  }).filter((item) => item.title);
}

function builderUpdateFrom(meta: JsonRecord): { text: string; date?: string } | null {
  const direct = asRecord(meta.builderUpdate ?? meta.creatorUpdate ?? meta.latestBuilderUpdate);
  const text = str(direct.text ?? direct.description ?? meta.builderUpdateText ?? meta.creatorUpdateText);
  if (!text) return null;
  return { text, date: str(direct.date ?? meta.builderUpdateAt ?? meta.creatorUpdateAt) || undefined };
}

function metadataIsPublic(meta: JsonRecord): boolean {
  return meta.allowPublic !== false;
}

function explicitRelatedProductSlugs(meta: JsonRecord): string[] {
  return [...new Set([
    ...parseManagedProducts(meta.relatedProducts).map((item) => item.slug),
    ...stringArray(meta.relatedProductSlugs ?? meta.relatedProductSlug),
  ].filter(Boolean))];
}

function productIconFromMetadata(value: unknown): string | null {
  const meta = asRecord(value);
  return str(
    meta.iconImage ??
      meta.iconImageUrl ??
      meta.icon ??
      meta.logo ??
      meta.logoUrl ??
      meta.appIcon ??
      meta.avatar,
  ) || null;
}

async function linkedProducts(needSlug: string, meta: JsonRecord) {
  const explicit = explicitRelatedProductSlugs(meta);
  return prisma.product.findMany({
    where: {
      status: { in: PUBLIC_REVIEW_STATUSES },
      OR: [
        ...(explicit.length ? [{ slug: { in: explicit } }] : []),
        { metadata: { path: ["needSlug"], equals: needSlug } },
      ],
    },
    orderBy: { updatedAt: "desc" },
    select: { title: true, slug: true, tagline: true, category: true, metadata: true },
  });
}

async function linkedCampaigns(needId: string, needSlug: string) {
  return prisma.campaign.findMany({
    where: {
      status: { in: PUBLIC_REVIEW_STATUSES },
      OR: [
        { needId },
        { metadata: { path: ["needSlug"], equals: needSlug } },
      ],
    },
    orderBy: { updatedAt: "desc" },
    take: 6,
    select: {
      title: true,
      slug: true,
      summary: true,
      description: true,
      type: true,
      supporterCount: true,
      metadata: true,
    },
  });
}

export async function deriveNeedSolutionStatuses(
  rows: Array<{ id: string; slug: string; metadata: unknown }>,
): Promise<Map<string, NeedSolutionStatus>> {
  const result = new Map<string, NeedSolutionStatus>(rows.map((row) => [row.slug, NEED_SOLUTION_STATUS.none]));
  if (!rows.length) return result;

  const needIds = rows.map((row) => row.id);
  const needSlugs = rows.map((row) => row.slug);
  const explicitByNeed = new Map<string, Set<string>>();
  const allExplicitProductSlugs = new Set<string>();
  for (const row of rows) {
    const explicit = new Set(explicitRelatedProductSlugs(asRecord(row.metadata)));
    explicitByNeed.set(row.slug, explicit);
    explicit.forEach((slug) => allExplicitProductSlugs.add(slug));
  }

  const productOr = [
    ...(allExplicitProductSlugs.size ? [{ slug: { in: [...allExplicitProductSlugs] } }] : []),
    ...needSlugs.map((slug) => ({ metadata: { path: ["needSlug"], equals: slug } })),
  ];
  const campaignOr = [
    { needId: { in: needIds } },
    ...needSlugs.map((slug) => ({ metadata: { path: ["needSlug"], equals: slug } })),
  ];

  const [products, campaigns] = await Promise.all([
    productOr.length
      ? prisma.product.findMany({
          where: { status: { in: PUBLIC_REVIEW_STATUSES }, OR: productOr },
          select: { slug: true, metadata: true },
        })
      : [],
    prisma.campaign.findMany({
      where: { status: { in: PUBLIC_REVIEW_STATUSES }, OR: campaignOr },
      select: { needId: true, metadata: true },
    }),
  ]);

  const slugById = new Map(rows.map((row) => [row.id, row.slug]));
  for (const campaign of campaigns) {
    const linkedSlug = campaign.needId ? slugById.get(campaign.needId) : str(asRecord(campaign.metadata).needSlug);
    if (linkedSlug && result.has(linkedSlug)) result.set(linkedSlug, NEED_SOLUTION_STATUS.building);
  }

  for (const product of products) {
    const metadataNeedSlug = str(asRecord(product.metadata).needSlug);
    if (metadataNeedSlug && result.has(metadataNeedSlug)) result.set(metadataNeedSlug, NEED_SOLUTION_STATUS.product);
    for (const row of rows) {
      if (explicitByNeed.get(row.slug)?.has(product.slug)) result.set(row.slug, NEED_SOLUTION_STATUS.product);
    }
  }

  return result;
}

async function resolveRelatedProducts(meta: JsonRecord, needSlug: string) {
  const managed = parseManagedProducts(meta.relatedProducts);
  const managedBySlug = new Map(managed.map((item) => [item.slug, item]));
  const products = await linkedProducts(needSlug, meta);
  return products.slice(0, 6).map((product) => ({
    title: product.title,
    slug: product.slug,
    subtitle: managedBySlug.get(product.slug)?.subtitle ?? product.tagline ?? product.category ?? "محصول مرتبط",
    icon: productIconFromMetadata(product.metadata),
  }));
}

function resolveRelatedCampaigns(
  campaigns: Awaited<ReturnType<typeof linkedCampaigns>>,
): NeedDetailView["relatedCampaigns"] {
  return campaigns.map((campaign) => {
    const meta = asRecord(campaign.metadata);
    return {
      title: campaign.title,
      slug: campaign.slug,
      subtitle:
        str(campaign.summary) ||
        str(meta.subtitle ?? meta.summary ?? campaign.description) ||
        "همراهی برای ساخت این نیاز",
      stage: str(meta.stage) || campaign.type || null,
      supporterCount: campaign.supporterCount,
    };
  });
}

async function resolveSimilarNeeds(meta: JsonRecord, category: string | null, excludeSlug: string) {
  const managed = parseManagedNeeds(meta.similarNeeds);
  const uniqueSlugs = [...new Set([
    ...managed.map((item) => item.slug),
    ...stringArray(meta.similarNeedSlugs ?? meta.similarNeedSlug),
  ].filter((slug) => slug && slug !== excludeSlug))];

  if (uniqueSlugs.length) {
    const rows = await prisma.need.findMany({
      where: { slug: { in: uniqueSlugs }, status: { in: PUBLIC_REVIEW_STATUSES } },
      select: { title: true, slug: true, metadata: true },
    });
    const publicRows = rows.filter((row) => metadataIsPublic(asRecord(row.metadata))).slice(0, 6);
    const signals = await getNeedSignalCountsForSlugs(publicRows.map((row) => row.slug));
    return publicRows.map((row) => ({ title: row.title, slug: row.slug, support: signals.get(row.slug)?.support ?? 0 }));
  }

  const rows = await prisma.need.findMany({
    where: { slug: { not: excludeSlug }, status: { in: PUBLIC_REVIEW_STATUSES }, ...(category ? { category } : {}) },
    orderBy: { wantsCount: "desc" },
    take: 8,
    select: { title: true, slug: true, metadata: true },
  });
  const publicRows = rows.filter((row) => metadataIsPublic(asRecord(row.metadata))).slice(0, 3);
  const signals = await getNeedSignalCountsForSlugs(publicRows.map((row) => row.slug));
  return publicRows.map((row) => ({ title: row.title, slug: row.slug, support: signals.get(row.slug)?.support ?? 0 }));
}

async function needPaymentDistribution(needId: string): Promise<{ rows: { label: string; percent: number }[]; count: number; supporters: number; total: number }> {
  const payments = await prisma.payment.findMany({
    where: { needId, purpose: "need_support", method: "manual_card_to_card", status: PaymentStatus.success, mock: false, verifiedAt: { not: null }, cardTransferTopup: { status: "approved" } },
    select: { amount: true, userId: true },
  });
  const count = payments.length;
  const supporters = new Set(payments.map((payment) => payment.userId).filter(Boolean)).size;
  const total = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const buckets = [
    { label: "بیش از ۳۰۰٬۰۰۰ تومان", test: (a: number) => a > 300_000, n: 0 },
    { label: "۱۰۰٬۰۰۰ تا ۳۰۰٬۰۰۰ تومان", test: (a: number) => a >= 100_000 && a <= 300_000, n: 0 },
    { label: "کمتر از ۱۰۰٬۰۰۰ تومان", test: (a: number) => a < 100_000, n: 0 },
  ];
  for (const payment of payments) for (const bucket of buckets) if (bucket.test(payment.amount)) { bucket.n += 1; break; }
  if (count === 0) return { rows: [], count: 0, supporters: 0, total: 0 };
  return { rows: buckets.map((bucket) => ({ label: bucket.label, percent: Math.round((bucket.n / count) * 100) })), count, supporters, total };
}

async function validateReferenceSlugs(input: Pick<NeedSubmission, "relatedProducts" | "relatedProductSlugs" | "similarNeeds" | "similarNeedSlugs">, selfSlug?: string) {
  const productSlugs = [...new Set([
    ...parseManagedProducts(input.relatedProducts).map((item) => item.slug),
    ...stringArray(input.relatedProductSlugs),
  ].filter(Boolean))].slice(0, 8);
  const rawNeedSlugs = [...new Set([
    ...parseManagedNeeds(input.similarNeeds).map((item) => item.slug),
    ...stringArray(input.similarNeedSlugs),
  ].filter(Boolean))];
  if (selfSlug && rawNeedSlugs.includes(selfSlug)) throw new NeedReferenceValidationError("یک نیاز نمی‌تواند به خودش به‌عنوان نیاز مشابه متصل شود.");
  const needSlugs = rawNeedSlugs.slice(0, 8);

  const [products, needs] = await Promise.all([
    productSlugs.length ? prisma.product.findMany({ where: { slug: { in: productSlugs }, status: { in: PUBLIC_REVIEW_STATUSES } }, select: { slug: true } }) : [],
    needSlugs.length ? prisma.need.findMany({ where: { slug: { in: needSlugs }, status: { in: PUBLIC_REVIEW_STATUSES } }, select: { slug: true, metadata: true } }) : [],
  ]);

  const validProducts = new Set(products.map((item) => item.slug));
  const validNeeds = new Set(needs.filter((item) => metadataIsPublic(asRecord(item.metadata))).map((item) => item.slug));
  const badProducts = productSlugs.filter((slug) => !validProducts.has(slug));
  const badNeeds = needSlugs.filter((slug) => !validNeeds.has(slug));
  if (badProducts.length) throw new NeedReferenceValidationError(`محصول منتشرشده‌ای با این slug پیدا نشد: ${badProducts.join("، ")}`);
  if (badNeeds.length) throw new NeedReferenceValidationError(`نیاز منتشرشده‌ای با این slug پیدا نشد: ${badNeeds.join("، ")}`);

  return { productSlugs, needSlugs };
}

const publicNeedDetailInclude = {
  author: { select: { name: true, username: true, phone: true, avatar: true } },
  ownerWorkspace: { include: { organization: { select: { organizationType: true } } } },
} satisfies Prisma.NeedInclude;

const legacyPublicNeedDetailSelect = {
  id: true, slug: true, title: true, description: true, category: true, audience: true, currentSolution: true, status: true, riskLevel: true,
  contentKind: true, stage: true, problem: true, solution: true, demoUrl: true, readinessScore: true, authorUserId: true, wantsCount: true, testersCount: true,
  willingToPayCount: true, followerCount: true, commentCount: true, collectedAmount: true, metadata: true, publishedAt: true, createdAt: true, updatedAt: true,
  author: { select: { name: true, username: true, phone: true, avatar: true } },
} satisfies Prisma.NeedSelect;

type PublicNeedDetailRow = Prisma.NeedGetPayload<{ include: typeof publicNeedDetailInclude }>;

async function findPublicNeedDetailRow(slug: string): Promise<PublicNeedDetailRow | null> {
  try {
    return await prisma.need.findFirst({ where: { slug, contentKind: "need" }, include: publicNeedDetailInclude });
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    console.warn("[needs:detail] workspace schema unavailable; using legacy need projection");
    const legacy = await prisma.need.findFirst({ where: { slug, contentKind: "need" }, select: legacyPublicNeedDetailSelect });
    if (!legacy) return null;
    return { ...legacy, ownerWorkspaceId: null, ownerWorkspace: null, createdByUserId: null } as PublicNeedDetailRow;
  }
}

async function loadNeedDetailBySlug(
  rawSlug: string,
  options?: { viewerUserId?: string | null },
): Promise<NeedDetailView | null> {
  const slug = decodeSlug(rawSlug);
  const n = await findPublicNeedDetailRow(slug);
  if (!n || n.status === ReviewStatus.removed) return null;
  const meta = asRecord(n.metadata);
  const isPublic = PUBLIC_REVIEW_STATUSES.includes(n.status) && metadataIsPublic(meta);
  const isOwner = Boolean(options?.viewerUserId) && await userCanManageOwnedEntity({
    userId: options!.viewerUserId!,
    ownerWorkspaceId: n.ownerWorkspaceId,
    legacyOwnerUserId: n.authorUserId,
  });
  if (!isPublic && !isOwner) return null;

  const introducedAt = faNeedDate(n.createdAt);
  const [dist, relatedProducts, campaignRows, similarNeeds, rank, signalCounts, publisherIdentity] = await Promise.all([
    needPaymentDistribution(n.id),
    resolveRelatedProducts(meta, slug),
    linkedCampaigns(n.id, n.slug),
    resolveSimilarNeeds(meta, n.category, slug),
    getNeedRank(slug),
    getNeedSignalCounts(slug),
    n.ownerWorkspaceId ? resolvePublisherIdentity(n.ownerWorkspaceId) : Promise.resolve(null),
  ]);
  const relatedCampaigns = resolveRelatedCampaigns(campaignRows);
  const relatedCampaign = relatedCampaigns[0] ?? null;
  const solutionStatus = relatedProducts.length > 0
    ? NEED_SOLUTION_STATUS.product
    : relatedCampaigns.length > 0
      ? NEED_SOLUTION_STATUS.building
      : NEED_SOLUTION_STATUS.none;

  const currentSolutions = parseCurrentSolutions(meta.currentSolutions);
  if (!currentSolutions.length && n.currentSolution) currentSolutions.push({ title: "راه‌حل فعلی", description: n.currentSolution });
  const hasStoredTimeline = Object.prototype.hasOwnProperty.call(meta, "timelineSteps") || Object.prototype.hasOwnProperty.call(meta, "customTimeline");
  const timelineSteps = hasStoredTimeline ? parseTimelineSteps(meta.timelineSteps ?? meta.customTimeline) : defaultNeedTimelineSteps();
  const summary = str(meta.summary ?? meta.subtitle) || n.problem || n.description.slice(0, 180);

  return {
    paymentDistribution: dist.rows,
    paymentCount: dist.count,
    relatedProducts,
    relatedCampaigns,
    relatedCampaign,
    similarNeeds,
    timelineSteps,
    showTimeline: meta.showTimeline !== false,
    slug: n.slug,
    category: normalizeContentCategory(n.category),
    tag: readPublicNeedBadge(meta),
    title: n.title,
    summary,
    description: n.description,
    author: publisherIdentity?.displayName || n.ownerWorkspace?.displayName || n.author?.name?.trim() || n.author?.username?.trim() || "کاربر رواج",
    authorAvatar: publisherIdentity?.image ?? n.ownerWorkspace?.avatar ?? n.author?.avatar ?? null,
    authorSlug: publisherIdentity?.profileHref?.split("/").filter(Boolean).at(-1) ?? n.ownerWorkspace?.slug ?? null,
    authorOrganizationType: publisherIdentity?.organizationType ?? n.ownerWorkspace?.organization?.organizationType ?? null,
    authorProfileHref: publisherIdentity?.profileHref ?? null,
    authorPlusBadge: publisherIdentity?.plusBadge === true,
    cover: [meta.coverImage, meta.cover, meta.image].map(str).find((url) => isTrustedPersistedMediaUrl(url)) || null,
    rank: rank ? `#${rank.rank.toLocaleString("fa-IR")}` : "—",
    supportCount: signalCounts.support,
    testers: signalCounts.tester,
    payers: dist.supporters,
    followers: signalCounts.follow,
    expectedPrice: Number(meta.expectedPrice) || 0,
    weeklyGrowth: 0,
    collectedAmount: dist.total,
    introducedAt,
    lastUpdate: faNeedDate(n.updatedAt),
    builderUpdate: builderUpdateFrom(meta),
    currentSolutions,
    audience: n.audience,
    problem: n.problem,
    solution: n.solution,
    demoUrl: n.demoUrl,
    urgency: needUrgencyLabel(meta.urgency),
    tags: normalizeNeedTags(meta.tags),
    referenceUrl: str(meta.referenceUrl) || null,
    reviewStatus: n.status,
    ownerPreview: !isPublic && isOwner,
  };
}

function validatedNeedMediaUrl(value: unknown, label = "رسانه"): string {
  const url = str(value);
  if (!url) return "";
  if (!isTrustedPersistedMediaUrl(url)) throw new NeedValidationError(`آدرس ${label} پایدار نیست؛ فایل را با آپلودر رواج بارگذاری کن.`);
  return url;
}

function slugify(value: string): string { return makeSlug(value, "need"); }

const memoNeedDetail = requestMemo((slug: string, viewerUserId?: string | null) => loadNeedDetailBySlug(slug, { viewerUserId }));
const cachedPublicNeedDetail = publicReadCache("need-detail", (slug: string) => loadNeedDetailBySlug(slug, { viewerUserId: null }), 30);
export async function dbGetNeedDetailBySlug(rawSlug: string, options?: { viewerUserId?: string | null }) {
  const slug = decodeSlug(rawSlug);
  const viewerUserId = options?.viewerUserId ?? null;
  return viewerUserId ? memoNeedDetail(slug, viewerUserId) : cachedPublicNeedDetail(slug);
}

async function uniqueSlug(base: string): Promise<string> {
  let slug = base;
  let i = 1;
  while (await prisma.need.findUnique({ where: { slug }, select: { id: true } })) slug = `${base}-${i++}`;
  return slug;
}

function normalizedCurrentSolutions(input: NeedSubmission): NeedCurrentSolution[] {
  return parseCurrentSolutions(input.currentSolutions).slice(0, 8);
}

function buildNeedMetadata(input: NeedSubmission, refs: { productSlugs: string[]; needSlugs: string[] }) {
  const summary = str(input.summary ?? input.subtitle) || null;
  const parsedTimeline = parseTimelineSteps(input.timelineSteps);
  const timelineSteps = input.timelineSteps === undefined ? defaultNeedTimelineSteps() : parsedTimeline.slice(0, 10);
  const builderUpdateText = str(input.builderUpdateText ?? asRecord(input.builderUpdate).text);
  return {
    summary,
    subtitle: summary,
    expectedPrice: positiveNumber(input.expectedPrice),
    urgency: normalizeNeedUrgency(input.urgency),
    tags: normalizeNeedTags(input.tags),
    referenceUrl: str(input.referenceUrl) || null,
    cover: validatedNeedMediaUrl(input.coverImageUrl, "کاور") || null,
    coverImage: validatedNeedMediaUrl(input.coverImageUrl, "کاور") || null,
    image: validatedNeedMediaUrl(input.coverImageUrl, "کاور") || null,
    allowPublic: input.allowPublic ?? true,
    relatedProducts: refs.productSlugs.map((slug) => ({ slug })),
    relatedProductSlugs: refs.productSlugs,
    similarNeeds: refs.needSlugs.map((slug) => ({ slug })),
    similarNeedSlugs: refs.needSlugs,
    currentSolutions: normalizedCurrentSolutions(input),
    ideaMaturity: str(input.ideaMaturity) || null,
    contentKind: input.contentKind === "idea" ? "idea" : "need",
    timelineSteps,
    showTimeline: input.showTimeline ?? true,
    builderUpdateText: builderUpdateText || null,
    builderUpdateAt: builderUpdateText ? new Date().toISOString() : null,
  } as Prisma.InputJsonValue;
}

export async function dbCreateNeed(
  input: NeedSubmission,
  author?: string | { userId: string; workspaceId?: string | null },
  options?: { idempotency?: { key: string; payloadHash: string } },
) {
  const validationIssues = validateNeedSubmission({ ...input, summary: input.summary ?? input.subtitle } as unknown as Record<string, unknown>, {
    requireBase: true,
    contentKind: input.contentKind === "idea" ? "idea" : "need",
  });
  if (validationIssues.length) throw new NeedValidationError(validationIssues[0].message);
  const authorUserId = typeof author === "string" ? author : author?.userId;
  const ownerWorkspaceId = typeof author === "object" ? author.workspaceId ?? null : null;
  const title = str(input.title);
  const summary = str(input.summary ?? input.subtitle);
  const category = str(input.category);
  const problem = str(input.problem);
  const description = str(input.description);
  const solution = str(input.solution);
  const isIdea = input.contentKind === "idea";
  if (!title || !summary || !category || !problem || !description || (isIdea && !solution)) {
    throw new NeedValidationError(isIdea
      ? "عنوان، دسته‌بندی، مسئله و راه‌حل پیشنهادی ایده الزامی است."
      : "عنوان، توضیح کوتاه، دسته‌بندی، صورت مسئله و زمینه و تجربه آن الزامی است.");
  }
  const refs = await validateReferenceSlugs(input);
  const slug = await uniqueSlug(slugify(input.slug?.trim() ? input.slug : title));
  const created = await prisma.$transaction(async (tx) => {
    const need = await tx.need.create({
    data: {
      slug,
      title,
      description,
      category: normalizeContentCategory(category),
      audience: str(input.targetAudience ?? input.audience) || null,
      currentSolution: null,
      status: ReviewStatus.pending_review,
      contentKind: input.contentKind === "idea" ? "idea" : "need",
      stage: null,
      problem,
      solution: solution || null,
      demoUrl: str(input.demoUrl) || null,
      authorUserId: authorUserId ?? null,
      ownerWorkspaceId,
      createdByUserId: authorUserId ?? null,
      submissionKey: options?.idempotency?.key ?? null,
      submissionPayloadHash: options?.idempotency?.payloadHash ?? null,
      metadata: buildNeedMetadata(input, refs),
    },
    });
    await persistContentSubmittedEvents(tx, {
      kind: "need",
      entityId: need.id,
      entitySlug: need.slug,
      title: need.title,
      ownerUserId: authorUserId ?? null,
      submittedByUserId: authorUserId ?? null,
      reviewRound: 1,
      targetHref: `/me/needs/${encodeURIComponent(need.slug)}`,
      adminTargetHref: `/admin/needs/${encodeURIComponent(need.id)}`,
    });
    return need;
  });
  await kickNotificationDispatch();
  return created;
}

type NeedSchemaCapabilities = {
  tableExists: boolean;
  columns: Set<string>;
};

const NEED_RUNTIME_COLUMNS = [
  "id",
  "slug",
  "title",
  "description",
  "category",
  "audience",
  "currentSolution",
  "status",
  "riskLevel",
  "contentKind",
  "stage",
  "problem",
  "solution",
  "demoUrl",
  "readinessScore",
  "authorUserId",
  "ownerWorkspaceId",
  "createdByUserId",
  "wantsCount",
  "testersCount",
  "willingToPayCount",
  "followerCount",
  "commentCount",
  "collectedAmount",
  "metadata",
  "publishedAt",
  "createdAt",
  "updatedAt",
] as const;

async function loadNeedSchemaCapabilities(): Promise<NeedSchemaCapabilities> {
  const rows = await prisma.$queryRaw<Array<{ columnName: string }>>(Prisma.sql`
    SELECT column_name AS "columnName"
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'needs'
  `);
  return {
    tableExists: rows.length > 0,
    columns: new Set(rows.map((row) => row.columnName)),
  };
}

const readNeedSchemaCapabilities = publicReadCache("need-schema-capabilities", loadNeedSchemaCapabilities, 60, ["need-schema-capabilities-v1"]);

function needColumn(capabilities: NeedSchemaCapabilities, name: (typeof NEED_RUNTIME_COLUMNS)[number]) {
  return capabilities.columns.has(name);
}

async function listLegacyNeedsFromAdminRecords(options: {
  viewerUserId: string;
  includeOwnerNonPublic: boolean;
  ownerOnly?: boolean;
  limit?: number;
  after?: { id: string; createdAt: Date };
}): Promise<Need[]> {
  const [table] = await prisma.$queryRaw<Array<{ exists: boolean }>>(Prisma.sql`
    SELECT to_regclass(current_schema() || '.admin_records') IS NOT NULL AS "exists"
  `);
  if (!table?.exists) return [];

  const ownerExpression = Prisma.sql`COALESCE(NULLIF("data"->>'authorUserId', ''), NULLIF("data"->>'ownerId', ''), NULLIF("data"->>'userId', ''))`;
  const statusExpression = Prisma.sql`COALESCE(NULLIF("data"->>'status', ''), NULLIF("status", ''), 'pending_review')`;
  const publicPredicate = Prisma.sql`(${statusExpression} IN ('approved', 'published') AND COALESCE("data"->'allowPublic', 'true'::jsonb) <> 'false'::jsonb)`;
  const ownerPredicate = options.includeOwnerNonPublic
    ? Prisma.sql`OR (${ownerExpression} = ${options.viewerUserId} AND ${statusExpression} <> 'removed')`
    : Prisma.empty;
  const visibilityPredicate = options.ownerOnly
    ? Prisma.sql`${ownerExpression} = ${options.viewerUserId} AND ${statusExpression} <> 'removed'`
    : Prisma.sql`(${publicPredicate} ${ownerPredicate})`;
  const rowLimit = options.ownerOnly
    ? 100
    : typeof options.limit === "number" && Number.isFinite(options.limit)
      ? Math.min(100, Math.max(1, Math.trunc(options.limit)))
      : 100;

  return prisma.$queryRaw<Need[]>(Prisma.sql`
    SELECT
      'legacy_need_' || md5("id") AS "id",
      COALESCE(NULLIF("data"->>'slug', ''), NULLIF("recordId", ''), 'legacy-need-' || substr(md5("id"), 1, 20)) AS "slug",
      COALESCE(NULLIF("data"->>'title', ''), NULLIF("data"->>'name', ''), NULLIF("data"->>'subject', ''), 'نیاز بدون عنوان') AS "title",
      COALESCE(NULLIF("data"->>'description', ''), NULLIF("data"->>'summary', ''), NULLIF("data"->>'problem', ''), 'توضیحی برای این نیاز ثبت نشده است.') AS "description",
      NULLIF("data"->>'category', '') AS "category",
      NULLIF(COALESCE("data"->>'audience', "data"->>'targetAudience'), '') AS "audience",
      NULLIF("data"->>'currentSolution', '') AS "currentSolution",
      ${statusExpression} AS "status",
      COALESCE(NULLIF("data"->>'riskLevel', ''), NULLIF("riskLevel", ''), 'low') AS "riskLevel",
      'need'::text AS "contentKind",
      NULLIF("data"->>'stage', '') AS "stage",
      NULLIF("data"->>'problem', '') AS "problem",
      NULLIF("data"->>'solution', '') AS "solution",
      NULLIF("data"->>'demoUrl', '') AS "demoUrl",
      CASE WHEN COALESCE("data"->>'readinessScore', '') ~ '^[0-9]+$' THEN ("data"->>'readinessScore')::integer ELSE NULL END AS "readinessScore",
      ${ownerExpression} AS "authorUserId",
      CASE WHEN COALESCE("data"->>'wantsCount', '') ~ '^[0-9]+$' THEN ("data"->>'wantsCount')::integer ELSE 0 END AS "wantsCount",
      CASE WHEN COALESCE("data"->>'testersCount', '') ~ '^[0-9]+$' THEN ("data"->>'testersCount')::integer ELSE 0 END AS "testersCount",
      CASE WHEN COALESCE("data"->>'willingToPayCount', '') ~ '^[0-9]+$' THEN ("data"->>'willingToPayCount')::integer ELSE 0 END AS "willingToPayCount",
      CASE WHEN COALESCE("data"->>'followerCount', '') ~ '^[0-9]+$' THEN ("data"->>'followerCount')::integer ELSE 0 END AS "followerCount",
      CASE WHEN COALESCE("data"->>'commentCount', '') ~ '^[0-9]+$' THEN ("data"->>'commentCount')::integer ELSE 0 END AS "commentCount",
      CASE WHEN COALESCE("data"->>'collectedAmount', '') ~ '^[0-9]+$' THEN ("data"->>'collectedAmount')::integer ELSE 0 END AS "collectedAmount",
      "data" AS "metadata",
      CASE WHEN ${statusExpression} IN ('approved', 'published') THEN COALESCE("updatedAt", "createdAt") ELSE NULL END AS "publishedAt",
      "createdAt",
      "updatedAt"
    FROM "admin_records"
    WHERE "entity" = 'needs'
      AND ${visibilityPredicate}
      ${options.after ? Prisma.sql`AND ("createdAt", 'legacy_need_' || md5("id")) < (${options.after.createdAt}, ${options.after.id})` : Prisma.empty}
    ORDER BY "createdAt" DESC, ('legacy_need_' || md5("id")) DESC
    LIMIT ${rowLimit}
  `);
}

/**
 * Read the needs index without asking Prisma to select every field from the
 * generated model. Every optional field has a safe SQL fallback, so a database
 * that is between two additive migrations still serves the public need list.
 * If the normalized table itself is absent, legacy admin_records are used until
 * the repair migration is deployed.
 */
async function listNeedsWithSchemaCompatibility(options: {
  viewerUserId: string;
  includeOwnerNonPublic: boolean;
  ownerOnly?: boolean;
  limit?: number;
  after?: { id: string; createdAt: Date };
}, refreshSchema = false): Promise<Need[]> {
  const capabilities = await (refreshSchema ? loadNeedSchemaCapabilities() : readNeedSchemaCapabilities());
  const essentialColumns = ["id", "slug", "title"];
  if (!capabilities.tableExists || essentialColumns.some((column) => !capabilities.columns.has(column))) {
    console.error("[needs:list] normalized needs table is missing essential columns; using legacy fallback", {
      tableExists: capabilities.tableExists,
      missingColumns: essentialColumns.filter((column) => !capabilities.columns.has(column)),
    });
    return listLegacyNeedsFromAdminRecords(options);
  }

  const has = (name: (typeof NEED_RUNTIME_COLUMNS)[number]) => needColumn(capabilities, name);
  const metadataExpression = has("metadata") ? Prisma.sql`"metadata"` : Prisma.sql`'{}'::jsonb`;
  const statusExpression = has("status") ? Prisma.sql`"status"::text` : Prisma.sql`'pending_review'::text`;
  const riskExpression = has("riskLevel") ? Prisma.sql`"riskLevel"::text` : Prisma.sql`'low'::text`;
  const authorExpression = has("authorUserId") ? Prisma.sql`"authorUserId"` : Prisma.sql`NULL::text`;
  const createdAtExpression = has("createdAt") ? Prisma.sql`"createdAt"` : Prisma.sql`CURRENT_TIMESTAMP`;
  const updatedAtExpression = has("updatedAt")
    ? Prisma.sql`"updatedAt"`
    : has("createdAt")
      ? Prisma.sql`"createdAt"`
      : Prisma.sql`CURRENT_TIMESTAMP`;
  const contentKindExpression = has("contentKind")
    ? Prisma.sql`"contentKind"`
    : has("metadata")
      ? Prisma.sql`COALESCE(NULLIF(lower("metadata"->>'contentKind'), ''), NULLIF(lower("metadata"->>'sourceKind'), ''), 'need')`
      : Prisma.sql`'need'::text`;
  const contentKindPredicate = has("contentKind")
    ? Prisma.sql`"contentKind" = 'need'`
    : has("metadata")
      ? Prisma.sql`COALESCE(NULLIF(lower("metadata"->>'contentKind'), ''), NULLIF(lower("metadata"->>'sourceKind'), ''), 'need') <> 'idea'`
      : Prisma.sql`TRUE`;
  const publicPredicate = has("status")
    ? Prisma.sql`${statusExpression} IN ('approved', 'published') AND COALESCE(${metadataExpression}->'allowPublic', 'true'::jsonb) <> 'false'::jsonb`
    : Prisma.sql`FALSE`;
  const ownerVisibilityPredicate = has("authorUserId")
    ? has("status")
      ? Prisma.sql`"authorUserId" = ${options.viewerUserId} AND ${statusExpression} <> 'removed'`
      : Prisma.sql`"authorUserId" = ${options.viewerUserId}`
    : Prisma.sql`FALSE`;
  const visibilityPredicate = options.ownerOnly
    ? ownerVisibilityPredicate
    : options.includeOwnerNonPublic
      ? Prisma.sql`(${publicPredicate} OR (${ownerVisibilityPredicate}))`
      : publicPredicate;
  const requestedLimit = typeof options.limit === "number" && Number.isFinite(options.limit)
    ? Math.min(100, Math.max(1, Math.trunc(options.limit)))
    : undefined;
  const limitClause = options.ownerOnly
    ? Prisma.sql`LIMIT 100`
    : requestedLimit
      ? Prisma.sql`LIMIT ${requestedLimit}`
      : Prisma.sql`LIMIT 100`;
  const orderExpression = has("createdAt") ? Prisma.sql`"createdAt"` : Prisma.sql`"id"`;

  return prisma.$queryRaw<Need[]>(Prisma.sql`
    SELECT
      "id",
      "slug",
      "title",
      ${has("description") ? Prisma.sql`"description"` : Prisma.sql`"title"`} AS "description",
      ${has("category") ? Prisma.sql`"category"` : Prisma.sql`NULL::text`} AS "category",
      ${has("audience") ? Prisma.sql`"audience"` : Prisma.sql`NULL::text`} AS "audience",
      ${has("currentSolution") ? Prisma.sql`"currentSolution"` : Prisma.sql`NULL::text`} AS "currentSolution",
      ${statusExpression} AS "status",
      ${riskExpression} AS "riskLevel",
      ${contentKindExpression} AS "contentKind",
      ${has("stage") ? Prisma.sql`"stage"` : Prisma.sql`NULL::text`} AS "stage",
      ${has("problem") ? Prisma.sql`"problem"` : Prisma.sql`NULL::text`} AS "problem",
      ${has("solution") ? Prisma.sql`"solution"` : Prisma.sql`NULL::text`} AS "solution",
      ${has("demoUrl") ? Prisma.sql`"demoUrl"` : Prisma.sql`NULL::text`} AS "demoUrl",
      ${has("readinessScore") ? Prisma.sql`"readinessScore"` : Prisma.sql`NULL::integer`} AS "readinessScore",
      ${authorExpression} AS "authorUserId",
      ${has("ownerWorkspaceId") ? Prisma.sql`"ownerWorkspaceId"` : Prisma.sql`NULL::text`} AS "ownerWorkspaceId",
      ${has("createdByUserId") ? Prisma.sql`"createdByUserId"` : Prisma.sql`NULL::text`} AS "createdByUserId",
      ${has("wantsCount") ? Prisma.sql`"wantsCount"` : Prisma.sql`0::integer`} AS "wantsCount",
      ${has("testersCount") ? Prisma.sql`"testersCount"` : Prisma.sql`0::integer`} AS "testersCount",
      ${has("willingToPayCount") ? Prisma.sql`"willingToPayCount"` : Prisma.sql`0::integer`} AS "willingToPayCount",
      ${has("followerCount") ? Prisma.sql`"followerCount"` : Prisma.sql`0::integer`} AS "followerCount",
      ${has("commentCount") ? Prisma.sql`"commentCount"` : Prisma.sql`0::integer`} AS "commentCount",
      ${has("collectedAmount") ? Prisma.sql`"collectedAmount"` : Prisma.sql`0::integer`} AS "collectedAmount",
      ${metadataExpression} AS "metadata",
      ${has("publishedAt") ? Prisma.sql`"publishedAt"` : Prisma.sql`NULL::timestamp`} AS "publishedAt",
      ${createdAtExpression} AS "createdAt",
      ${updatedAtExpression} AS "updatedAt"
    FROM "needs"
    WHERE ${contentKindPredicate}
      AND ${visibilityPredicate}
      ${options.after ? has("createdAt")
        ? Prisma.sql`AND ("createdAt", "id") < (${options.after.createdAt}, ${options.after.id})`
        : Prisma.sql`AND "id" < ${options.after.id}` : Prisma.empty}
    ORDER BY ${orderExpression} DESC, "id" DESC
    ${limitClause}
  `).catch((error: unknown) => {
    if (!refreshSchema && isDatabaseSchemaDriftError(error)) return listNeedsWithSchemaCompatibility(options, true);
    throw error;
  });
}

export async function dbListNeedsForOwner(userId: string) {
  const viewerUserId = str(userId);
  if (!viewerUserId) return [];

  return readBatches<Need>((after, limit) => listNeedsWithSchemaCompatibility({
    viewerUserId, includeOwnerNonPublic: true, ownerOnly: true, after, limit,
  }));
}

export async function dbListNeedsForWorkspace(workspaceId: string, legacyOwnerUserId?: string | null) {
  const cleanWorkspaceId = str(workspaceId);
  if (!cleanWorkspaceId) return [];
  try {
    const rows = await readBatches<Need>((after, limit) => prisma.need.findMany({
      where: {
        ...(after ? { OR: [{ createdAt: { lt: after.createdAt } }, { createdAt: after.createdAt, id: { lt: after.id } }] } : {}),
        AND: {
        contentKind: "need",
        OR: [
          { ownerWorkspaceId: cleanWorkspaceId },
          ...(legacyOwnerUserId ? [{ ownerWorkspaceId: null, authorUserId: legacyOwnerUserId }] : []),
        ],
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: limit,
    }));
    return rows.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    if (!legacyOwnerUserId) return [];
    console.warn("[needs:workspace] workspace ownership schema unavailable; using legacy user ownership");
    return dbListNeedsForOwner(legacyOwnerUserId);
  }
}

async function loadNeeds(options?: {
  viewerUserId?: string | null;
  includeOwnerNonPublic?: boolean;
  limit?: number;
}) {
  const viewerUserId = str(options?.viewerUserId);
  const includeOwnerNonPublic = Boolean(viewerUserId && options?.includeOwnerNonPublic);
  const rows = options?.limit
    ? await listNeedsWithSchemaCompatibility({ viewerUserId, includeOwnerNonPublic, limit: options.limit })
    : await readBatches<Need>((after, limit) => listNeedsWithSchemaCompatibility({ viewerUserId, includeOwnerNonPublic, after, limit }));
  const visibleRows = rows.filter((row) => {
    const isPublic = PUBLIC_REVIEW_STATUSES.includes(row.status) && metadataIsPublic(asRecord(row.metadata));
    const isOwner = includeOwnerNonPublic && row.authorUserId === viewerUserId;
    return isPublic || isOwner;
  });

  // Interaction counters are an enrichment. A missing/temporarily unavailable
  // interaction table must not take the authoritative need list down with it.
  try {
    const signals = await getNeedSignalCountsForSlugs(visibleRows.map((row) => row.slug));
    return visibleRows.map((row) => {
      const counts = signals.get(row.slug);
      return counts ? { ...row, wantsCount: counts.support, followerCount: counts.follow, testersCount: counts.tester, willingToPayCount: counts.willingToPay } : row;
    });
  } catch (error) {
    console.error("[needs:list] interaction enrichment failed; returning stored counters", error);
    return visibleRows;
  }
}

const cachedPublicNeeds = publicReadCache("need-list", (limit?: number) => loadNeeds({ limit }));
export async function dbListNeeds(options?: Parameters<typeof loadNeeds>[0]) {
  if (options?.includeOwnerNonPublic) return loadNeeds(options);
  const rows = await cachedPublicNeeds(options?.limit);
  try {
    const visible = await retainPublicDiscovery("need", rows);
    return visible.length === rows.length ? visible : loadNeeds(options);
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    return loadNeeds(options);
  }
}

export async function dbUpdateNeed(
  slug: string,
  userId: string,
  fields: Partial<NeedSubmission> & { coverUrl?: string },
  options?: { bypassReview?: boolean },
) {
  const n = await prisma.need.findUnique({
    where: { slug },
    select: { id: true, slug: true, authorUserId: true, ownerWorkspaceId: true, status: true, metadata: true, title: true, description: true, category: true, contentKind: true, problem: true, solution: true },
  });
  if (!n) return { ok: false as const, status: 404, error: "Need not found" };
  if (!(await userCanManageOwnedEntity({ userId, ownerWorkspaceId: n.ownerWorkspaceId, legacyOwnerUserId: n.authorUserId }))) return { ok: false as const, status: 403, error: "Not your need" };
  if (fields.contentKind !== undefined && fields.contentKind !== n.contentKind) {
    throw new NeedValidationError("نوع محتوای ثبت‌شده قابل تغییر نیست.");
  }
  const validationIssues = validateNeedSubmission(fields as unknown as Record<string, unknown>, {
    contentKind: n.contentKind === "idea" ? "idea" : "need",
  });
  if (validationIssues.length) throw new NeedValidationError(validationIssues[0].message);

  const meta = asRecord(n.metadata);
  const nextTitle = fields.title !== undefined ? str(fields.title) : n.title;
  const nextSummary = fields.summary !== undefined || fields.subtitle !== undefined
    ? str(fields.summary ?? fields.subtitle)
    : str(meta.summary ?? meta.subtitle);
  const nextCategory = fields.category !== undefined ? str(fields.category) : str(n.category);
  const nextProblem = fields.problem !== undefined ? str(fields.problem) : str(n.problem);
  const nextSolution = fields.solution !== undefined ? str(fields.solution) : str(n.solution);
  const nextDescription = fields.description !== undefined ? str(fields.description) : n.description;
  const summaryWasProvided = Object.prototype.hasOwnProperty.call(fields, "summary") || Object.prototype.hasOwnProperty.call(fields, "subtitle");
  const missingRequiredField =
    (Object.prototype.hasOwnProperty.call(fields, "title") && !nextTitle) ||
    (summaryWasProvided && !nextSummary) ||
    (Object.prototype.hasOwnProperty.call(fields, "category") && !nextCategory) ||
    (Object.prototype.hasOwnProperty.call(fields, "problem") && !nextProblem) ||
    (Object.prototype.hasOwnProperty.call(fields, "description") && !nextDescription) ||
    (n.contentKind === "idea" && !nextSolution);
  if (missingRequiredField) {
    throw new NeedValidationError(n.contentKind === "idea" && !nextSolution
      ? "راه‌حل پیشنهادی ایده نباید خالی باشد."
      : "فیلدهای ضروری نیاز نباید خالی باشند.");
  }

  const data: Prisma.NeedUpdateInput = {};
  let metaChanged = false;
  const markMeta = () => { metaChanged = true; };

  if (fields.title !== undefined) data.title = nextTitle;
  if (fields.description !== undefined) data.description = nextDescription;
  if (fields.category !== undefined) data.category = normalizeContentCategory(nextCategory);
  if (typeof fields.targetAudience === "string" || typeof fields.audience === "string") data.audience = str(fields.targetAudience ?? fields.audience) || null;
  if (fields.problem !== undefined) data.problem = nextProblem;
  if (typeof fields.solution === "string") data.solution = nextSolution || null;
  if (typeof fields.demoUrl === "string") data.demoUrl = fields.demoUrl.trim() || null;

  if (typeof fields.summary === "string" || typeof fields.subtitle === "string") {
    const summary = str(fields.summary ?? fields.subtitle);
    meta.summary = summary || null; meta.subtitle = summary || null; markMeta();
  }
  if (typeof fields.expectedPrice === "string" || typeof fields.expectedPrice === "number") {
    meta.expectedPrice = positiveNumber(fields.expectedPrice); markMeta();
  }
  if (typeof fields.urgency === "string") { meta.urgency = normalizeNeedUrgency(fields.urgency); markMeta(); }
  if (typeof fields.referenceUrl === "string") { meta.referenceUrl = fields.referenceUrl.trim() || null; markMeta(); }
  if (fields.tags !== undefined) { meta.tags = normalizeNeedTags(fields.tags); markMeta(); }
  if (typeof fields.allowPublic === "boolean") { meta.allowPublic = fields.allowPublic; markMeta(); }
  if (typeof fields.showTimeline === "boolean") { meta.showTimeline = fields.showTimeline; markMeta(); }
  if (fields.currentSolutions !== undefined) {
    meta.currentSolutions = normalizedCurrentSolutions(fields as NeedSubmission) as unknown as Prisma.InputJsonValue; markMeta();
  }
  if (typeof fields.ideaMaturity === "string") { meta.ideaMaturity = fields.ideaMaturity.trim() || null; markMeta(); }

  if (fields.relatedProducts !== undefined || fields.relatedProductSlugs !== undefined) {
    const refs = await validateReferenceSlugs({ relatedProducts: fields.relatedProducts, relatedProductSlugs: fields.relatedProductSlugs });
    meta.relatedProducts = refs.productSlugs.map((item) => ({ slug: item })) as unknown as Prisma.InputJsonValue;
    meta.relatedProductSlugs = refs.productSlugs; markMeta();
  }
  if (fields.similarNeeds !== undefined || fields.similarNeedSlugs !== undefined) {
    const refs = await validateReferenceSlugs({ similarNeeds: fields.similarNeeds, similarNeedSlugs: fields.similarNeedSlugs }, slug);
    meta.similarNeeds = refs.needSlugs.map((item) => ({ slug: item })) as unknown as Prisma.InputJsonValue;
    meta.similarNeedSlugs = refs.needSlugs; markMeta();
  }
  if (fields.timelineSteps !== undefined) { meta.timelineSteps = parseTimelineSteps(fields.timelineSteps).slice(0, 10) as unknown as Prisma.InputJsonValue; markMeta(); }

  if (fields.builderUpdateText !== undefined || fields.builderUpdate !== undefined) {
    const updateRecord = asRecord(fields.builderUpdate);
    const nextText = str(fields.builderUpdateText ?? updateRecord.text ?? updateRecord.description);
    const previousText = str(meta.builderUpdateText ?? asRecord(meta.builderUpdate).text);
    if (nextText !== previousText) {
      meta.builderUpdateText = nextText || null;
      meta.builderUpdateAt = nextText ? new Date().toISOString() : null;
      markMeta();
    }
  }

  if (typeof fields.coverUrl === "string" || typeof fields.coverImageUrl === "string") {
    const cover = validatedNeedMediaUrl(fields.coverUrl ?? fields.coverImageUrl, "کاور");
    meta.cover = cover || null; meta.coverImage = cover || null; meta.image = cover || null; markMeta();
  }

  if (metaChanged) data.metadata = meta as Prisma.InputJsonValue;
  if (PUBLIC_REVIEW_STATUSES.includes(n.status) && !options?.bypassReview) {
    const queued = await queueContentEditRequest({
      contentType: "need",
      contentId: n.id,
      contentSlug: n.slug,
      contentTitle: n.title,
      ownerUserId: userId,
      proposedFields: fields as Record<string, unknown>,
      currentSnapshot: { title: n.title, description: n.description, category: n.category, problem: n.problem, metadata: n.metadata },
      highRiskFields: ["coverUrl", "coverImageUrl", "demoUrl", "referenceUrl", "allowPublic", "relatedProducts", "similarNeeds"],
    });
    return { ok: true as const, pendingReview: true as const, requestId: queued.requestId };
  }
  if (Object.keys(data).length > 0) await prisma.need.update({ where: { slug }, data });
  return { ok: true as const, pendingReview: false as const };
}

export async function dbApplyApprovedNeedEdit(input: { needSlug: string; ownerUserId: string; proposedFields: Record<string, unknown> }) {
  const connection = input.proposedFields.__needConnection;
  if (connection && typeof connection === "object" && !Array.isArray(connection)) {
    return applyNeedConnectionCommand(input.needSlug, connection as NeedConnectionCommand, { isAdmin: true });
  }
  return dbUpdateNeed(input.needSlug, input.ownerUserId, input.proposedFields as Partial<NeedSubmission> & { coverUrl?: string }, { bypassReview: true });
}

export async function dbDeleteNeed(slug: string, userId: string) {
  const n = await prisma.need.findUnique({ where: { slug }, select: { authorUserId: true, ownerWorkspaceId: true, status: true, metadata: true } });
  if (!n) return { ok: false as const, status: 404, error: "Need not found" };
  if (!(await userCanManageOwnedEntity({ userId, ownerWorkspaceId: n.ownerWorkspaceId, legacyOwnerUserId: n.authorUserId }))) return { ok: false as const, status: 403, error: "Not your need" };
  if (PUBLIC_REVIEW_STATUSES.includes(n.status)) {
    const meta = asRecord(n.metadata);
    await prisma.need.update({
      where: { slug },
      data: {
        status: ReviewStatus.removed,
        metadata: { ...meta, removedAt: new Date().toISOString(), removedByUserId: userId, previousStatus: n.status } as Prisma.InputJsonValue,
      },
    });
    return { ok: true as const, softDeleted: true as const };
  }
  await prisma.need.delete({ where: { slug } });
  return { ok: true as const, softDeleted: false as const };
}
