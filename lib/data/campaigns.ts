import type { SubmissionReceipt } from "@/lib/http/submission-idempotency";
import { kickNotificationDispatch, nextReviewRound, persistContentSubmittedEvents } from "@/lib/notifications/business-events";
import { PublicRequestError } from "@/lib/http/public-request-error";
import { PaymentStatus, Prisma, ReviewStatus } from "@prisma/client";
import type { HamrahiAudienceItem, HamrahiMedia, HamrahiSummary, HamrahiSupportPackage } from "@/lib/ravaj-hamrahi";
import { prisma } from "@/lib/db/prisma";
import { publicReadCache } from "@/lib/cache/public-discovery";
import { retainPublicDiscovery } from "@/lib/data/discovery-visibility";
import { enqueueMakerPublication } from "@/lib/notifications/maker-publication";
import { PUBLIC_CAMPAIGN_LIFECYCLES } from "@/lib/campaign-access-policy";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { dbDiscussionLikeInfo, resolveUserDisplay } from "@/lib/data/products";
import { resolvePersonalUserPlusBadges } from "@/lib/public-profiles/plus-badge";
import { dbCreateNotification } from "@/lib/data/notifications";
import { dbGetCampaignAccess, resolveCampaignAccess } from "@/lib/data/campaign-access";
import { syncCampaignRewards } from "@/lib/data/campaign-rewards";
import { syncCampaignMedia } from "@/lib/data/campaign-media";
import { slugify as makeSlug, decodeSlug } from "@/lib/slugify";
import { calculateEndAt, campaignLifecycleLabel, isPublicCampaignLifecycle, normalizeRewardKind, rewardNeedsShipping } from "@/lib/campaign-finance";
import {
  campaignFundingLabel,
  campaignStageLabel,
  campaignTypeLabel,
  isValidIranIban,
  normalizeCampaignCategory,
  normalizeCampaignDuration,
  normalizeCampaignStage,
  normalizeCampaignType,
  normalizeFundingModel,
  normalizeIranIban,
  parseCampaignAmount,
} from "@/lib/campaign-taxonomy";
import { decodeDateIdCursor, descDateIdWhere, encodeDateIdCursor } from "@/lib/pagination/date-id-cursor";
import { isTrustedPersistedMediaUrl } from "@/lib/media/public-url";
import { queueContentEditRequest } from "@/lib/data/content-review";
import { campaignFundingPolicyText, normalizeCampaignRewards, validateCampaignFinancialTerms } from "@/lib/campaign-rules";
import { campaignFeePolicyVersion, campaignPlatformFeeBps, campaignPlatformFeePercent } from "@/lib/campaign-platform-settings";
import { campaignPaymentContributionAmount } from "@/lib/payments/reconciliation";
import { campaignDeliveryLeadDays, campaignInitialFundStatus } from "@/lib/campaign-publication";
import { userCanManageOwnedEntity } from "@/lib/workspaces/service";
import {
  legacyPublicPublisherSummary,
  resolvePublisherIdentities,
  resolvePublisherIdentity,
  toPublicPublisherSummary,
} from "@/lib/public-profiles/publisher-identity";
import type { PublicPublisherSummary } from "@/lib/public-profiles/publisher-types";
import { validateCampaignSubmission } from "@/lib/campaign-submission-validation";

export const PUBLIC_CAMPAIGN_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];
type JsonRecord = Record<string, unknown>;
type CampaignRow = Prisma.CampaignGetPayload<{ include: { creator: { select: { name: true; avatar: true; creator: { select: { verification: true; status: true } } } }; ownerWorkspace: { include: { organization: true; creatorProfile: true } }; rewardTiers: true; mediaItems: true } }>;
type PaymentSignal = { campaignId: string | null; userId: string | null; amount: number; createdAt: Date; metadata?: Prisma.JsonValue | null; campaignOrder?: { rewardShippingCost: number } | null; user?: { name: string | null } | null };
type CampaignLinkedItems = Pick<HamrahiSummary, "linkedNeed" | "linkedProduct">;
type LinkedNeedRow = {
  id: string;
  slug: string;
  title: string;
  description: string;
  status: ReviewStatus;
  metadata: Prisma.JsonValue | null;
};
type LinkedProductRow = {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  coverImage: string | null;
  status: ReviewStatus;
  metadata: Prisma.JsonValue | null;
};

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

function normalizeCampaignAudience(value: unknown): HamrahiAudienceItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((raw, index): HamrahiAudienceItem | null => {
      if (typeof raw === "string") {
        const title = cleanText(raw).slice(0, 100);
        return title ? { id: `audience-${index + 1}`, title } : null;
      }
      if (!raw || typeof raw !== "object") return null;
      const item = raw as JsonRecord;
      const title = cleanText(item.title ?? item.label ?? item.name).slice(0, 100);
      if (!title) return null;
      const description = cleanText(item.description ?? item.body ?? item.note).slice(0, 320);
      return {
        id: cleanText(item.id).slice(0, 120) || `audience-${index + 1}`,
        title,
        ...(description ? { description } : {}),
      };
    })
    .filter((item): item is HamrahiAudienceItem => item !== null)
    .slice(0, 8);
}

function publicCampaignMakerRole(value: unknown): string {
  const role = cleanText(value);
  if (!role) return "سازنده همراهی";
  const normalized = role.replace(/‌/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  if (
    normalized.includes("دعوت به همراهی") ||
    normalized.includes("دعوت همراهی") ||
    normalized === "سازنده کمپین" ||
    normalized === "سازندهٔ کمپین" ||
    normalized === "campaign creator"
  ) {
    return "سازنده همراهی";
  }
  return role;
}

function campaignDiscussionTargetHref(slug: string, discussionId?: string | null) {
  const base = `/hamrahi/${encodeURIComponent(slug)}`;
  return discussionId ? `${base}?discussion=${encodeURIComponent(discussionId)}#discussions` : base;
}

function isPublicCampaignStatus(status: ReviewStatus) {
  return PUBLIC_CAMPAIGN_STATUSES.includes(status);
}

function asJsonRecord(value: Prisma.JsonValue | null | undefined): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function validatedCampaignMediaUrl(value: unknown, label: string, strict: boolean): string {
  const url = cleanText(value);
  if (!url) return "";
  if (isTrustedPersistedMediaUrl(url)) return url;
  if (strict) throw new PublicRequestError(`آدرس ${label} برای محیط عمومی معتبر نیست؛ فایل را دوباره آپلود کن.`);
  return "";
}

function normalizeCampaignMedia(value: unknown, coverImage?: string | null, videoUrl?: string | null, videoPosterUrl?: string | null, strict = false): HamrahiMedia[] {
  const rows = Array.isArray(value) ? value : [];
  const items = rows
    .map((raw, index): HamrahiMedia | null => {
      if (!raw || typeof raw !== "object") return null;
      const item = raw as JsonRecord;
      const type = cleanText(item.type) === "video" ? "video" : "image";
      const src = validatedCampaignMediaUrl(item.src ?? item.url ?? item.publicUrl, type === "video" ? "ویدیو" : "تصویر گالری", strict);
      if (!src) return null;
      const title = cleanText(item.title) || (type === "video" ? "ویدیو معرفی" : `تصویر ${index + 1}`);
      return {
        id: cleanText(item.id) || `${type}-${index + 1}`,
        type,
        src,
        poster: validatedCampaignMediaUrl(item.poster ?? item.posterUrl, "پوستر ویدیو", strict) || undefined,
        title,
        alt: cleanText(item.alt ?? item.altText) || title,
        duration: cleanText(item.duration) || undefined,
      };
    })
    .filter((item): item is HamrahiMedia => item !== null);

  const cover = validatedCampaignMediaUrl(coverImage, "کاور", strict);
  if (cover && !items.some((item) => item.src === cover)) {
    items.unshift({ id: "cover", type: "image", src: cover, title: "تصویر کاور", alt: "تصویر کاور همراهی" });
  }
  const video = validatedCampaignMediaUrl(videoUrl, "ویدیو", strict);
  if (video && !items.some((item) => item.src === video)) {
    items.push({
      id: "intro-video",
      type: "video",
      src: video,
      poster: validatedCampaignMediaUrl(videoPosterUrl || cover, "پوستر ویدیو", strict) || undefined,
      title: "ویدیو معرفی",
      alt: "ویدیو معرفی همراهی",
    });
  }
  return items;
}

function campaignMediaRows(items: HamrahiMedia[], coverImage?: string | null, videoUrl?: string | null) {
  const cover = cleanText(coverImage);
  const intro = cleanText(videoUrl);
  let coverAssigned = false;
  let introAssigned = false;
  return items.map((item, index) => {
    let role: "cover" | "intro_video" | "gallery" = "gallery";
    if (item.type === "image" && !coverAssigned && (item.src === cover || (!cover && index === 0))) {
      role = "cover";
      coverAssigned = true;
    } else if (item.type === "video" && !introAssigned && (item.src === intro || !intro)) {
      role = "intro_video";
      introAssigned = true;
    }
    return {
      id: item.id,
      type: item.type,
      role,
      url: item.src,
      posterUrl: item.poster ?? null,
      title: item.title || null,
      alt: item.alt || null,
      sortOrder: index,
    };
  });
}

function rewardAmount(raw: JsonRecord): number {
  return parseCampaignAmount(raw.minAmount ?? raw.amount ?? raw.price);
}

function rewardReservationCounts(rows: PaymentSignal[]) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const metadata = row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
      ? row.metadata as JsonRecord
      : {};
    const rewardId = cleanText(metadata.rewardId);
    if (rewardId) counts.set(rewardId, (counts.get(rewardId) ?? 0) + 1);
  }
  return counts;
}

function normalizeCampaignPackages(value: unknown, reservations = new Map<string, number>()): HamrahiSupportPackage[] {
  const rows = Array.isArray(value) ? value : [];
  return rows
    .map((raw, index): HamrahiSupportPackage | null => {
      if (!raw || typeof raw !== "object") return null;
      const item = raw as JsonRecord;
      const id = cleanText(item.id) || `reward-${index + 1}`;
      const title = cleanText(item.title);
      const amount = rewardAmount(item);
      if (!title || amount <= 0) return null;
      const description = cleanText(item.description);
      const limit = parseCampaignAmount(item.limit);
      const claimed = reservations.get(id) ?? 0;
      const remaining = limit > 0 ? Math.max(0, limit - claimed) : undefined;
      return {
        id,
        title,
        price: `${amount.toLocaleString("fa-IR")} تومان`,
        description: description || undefined,
        delivery: cleanText(item.delivery) || undefined,
        perks: description ? [description] : undefined,
        category: index === 0 ? "starter" : index === 1 ? "popular" : "vip",
        limit: limit || undefined,
        claimed: limit > 0 ? claimed : undefined,
        remaining,
        soldOut: limit > 0 ? remaining === 0 : false,
        kind: normalizeRewardKind(item.kind),
        requiresShipping: item.requiresShipping === undefined ? rewardNeedsShipping(normalizeRewardKind(item.kind)) : Boolean(item.requiresShipping),
        perUserLimit: parseCampaignAmount(item.perUserLimit) || undefined,
        shippingCost: parseCampaignAmount(item.shippingCost) || undefined,
        pickupInstructions: cleanText(item.pickupInstructions) || undefined,
      };
    })
    .filter((item): item is HamrahiSupportPackage => item !== null);
}

function paymentAggregate(rows: PaymentSignal[]) {
  let collected = 0;
  let guests = 0;
  const users = new Set<string>();
  for (const row of rows) {
    collected += campaignPaymentContributionAmount({ amount: row.amount, campaignOrder: row.campaignOrder ?? null });
    if (row.userId) users.add(row.userId);
    else guests += 1;
  }
  return { collected, companions: users.size + guests };
}

function campaignDates(c: CampaignRow, meta: JsonRecord) {
  const durationDays = normalizeCampaignDuration(meta.durationDays ?? meta.daysLeft ?? 30);
  const start = c.publishedAt ?? c.createdAt;
  const endsAt = c.endAt ?? calculateEndAt(start, durationDays);
  const daysLeft = Math.max(0, Math.ceil((endsAt.getTime() - Date.now()) / 86_400_000));
  return { durationDays, endsAt, daysLeft };
}

async function linkedItemsForCampaign(c: CampaignRow) {
  const [need, product] = await Promise.all([
    c.needId
      ? prisma.need.findUnique({ where: { id: c.needId }, select: { slug: true, title: true, description: true, status: true, metadata: true } })
      : Promise.resolve(null),
    c.productId
      ? prisma.product.findUnique({ where: { id: c.productId }, select: { slug: true, title: true, tagline: true, coverImage: true, status: true, metadata: true } })
      : Promise.resolve(null),
  ]);
  const needMeta = asJsonRecord(need?.metadata);
  const productMeta = asJsonRecord(product?.metadata);
  return {
    linkedNeed: need && isPublicCampaignStatus(need.status) && needMeta.allowPublic !== false
      ? { slug: need.slug, title: need.title, subtitle: cleanText(needMeta.shortDescription) || need.description.slice(0, 120) }
      : undefined,
    linkedProduct: product && isPublicCampaignStatus(product.status) && productMeta.allowPublic !== false
      ? { slug: product.slug, title: product.title, subtitle: product.tagline || undefined, image: product.coverImage || undefined }
      : undefined,
  };
}

async function linkedItemsForCampaigns(rows: CampaignRow[]) {
  const needIds = [...new Set(rows.map((row) => row.needId).filter((id): id is string => Boolean(id)))];
  const productIds = [...new Set(rows.map((row) => row.productId).filter((id): id is string => Boolean(id)))];
  const [needs, products]: [LinkedNeedRow[], LinkedProductRow[]] = await Promise.all([
    needIds.length
      ? prisma.need.findMany({ where: { id: { in: needIds } }, select: { id: true, slug: true, title: true, description: true, status: true, metadata: true } })
      : Promise.resolve([] as LinkedNeedRow[]),
    productIds.length
      ? prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, slug: true, title: true, tagline: true, coverImage: true, status: true, metadata: true } })
      : Promise.resolve([] as LinkedProductRow[]),
  ]);
  const needById = new Map(needs.map((need) => [need.id, need] as const));
  const productById = new Map(products.map((product) => [product.id, product] as const));
  const result = new Map<string, CampaignLinkedItems>();
  for (const row of rows) {
    const need = row.needId ? needById.get(row.needId) : undefined;
    const product = row.productId ? productById.get(row.productId) : undefined;
    const needMeta = asJsonRecord(need?.metadata);
    const productMeta = asJsonRecord(product?.metadata);
    result.set(row.id, {
      linkedNeed: need && isPublicCampaignStatus(need.status) && needMeta.allowPublic !== false
        ? { slug: need.slug, title: need.title, subtitle: cleanText(needMeta.shortDescription) || need.description.slice(0, 120) }
        : undefined,
      linkedProduct: product && isPublicCampaignStatus(product.status) && productMeta.allowPublic !== false
        ? { slug: product.slug, title: product.title, subtitle: product.tagline || undefined, image: product.coverImage || undefined }
        : undefined,
    });
  }
  return result;
}

async function buildHamrahi(
  c: CampaignRow,
  successfulPayments?: PaymentSignal[],
  preloadedLinked?: CampaignLinkedItems,
  resolvedPublisher?: PublicPublisherSummary | null,
): Promise<HamrahiSummary> {
  const meta = asJsonRecord(c.metadata);
  const payments = successfulPayments ?? await prisma.payment.findMany({
    where: { campaignId: c.id, status: PaymentStatus.success },
    select: { campaignId: true, userId: true, amount: true, createdAt: true, metadata: true, campaignOrder: { select: { rewardShippingCost: true } } },
  });
  const aggregate = paymentAggregate(payments);
  const fallbackOwnerName = cleanText(c.ownerWorkspace?.displayName) || cleanText(c.creator?.name) || cleanText(meta.maker) || "تیم سازنده";
  const fallbackOwnerAvatar = cleanText(c.ownerWorkspace?.avatar) || cleanText(c.creator?.avatar);
  const publisher = resolvedPublisher ?? legacyPublicPublisherSummary({
    displayName: fallbackOwnerName,
    image: fallbackOwnerAvatar,
    displayType: c.ownerWorkspace ? "organization" : "person",
    organizationType: c.ownerWorkspace?.organization?.organizationType ?? null,
  });
  const ownerName = publisher.displayName;
  const ownerAvatar = publisher.image || fallbackOwnerAvatar;
  const coverMedia = c.mediaItems.find((media) => media.role === "cover" && media.type === "image") ?? c.mediaItems.find((media) => media.type === "image");
  const introVideo = c.mediaItems.find((media) => media.role === "intro_video" && media.type === "video") ?? c.mediaItems.find((media) => media.type === "video");
  const image = coverMedia?.url || "";
  const gallery = normalizeCampaignMedia(
    c.mediaItems.map((media) => ({ id: media.id, type: media.type, src: media.url, poster: media.posterUrl, title: media.title, alt: media.alt })),
  );
  const normalizedRewards = c.rewardTiers.length
    ? c.rewardTiers.map((reward) => ({ id: reward.id, title: reward.title, minAmount: reward.amount, amount: reward.amount, description: reward.description, delivery: reward.deliveryEstimate, deliveryEstimate: reward.deliveryEstimate, deliveryDaysAfterEnd: reward.deliveryDaysAfterEnd, limit: reward.capacity, kind: reward.kind, requiresShipping: reward.requiresShipping, addressRequired: reward.addressRequired, deliveryMethod: reward.kind === "physical" && reward.requiresShipping ? "shipping" : reward.kind === "physical" ? "pickup" : "digital", perUserLimit: reward.perUserLimit, shippingCost: reward.shippingCost, pickupInstructions: reward.pickupInstructions }))
    : (c.rewards ?? meta.rewards);
  const supportPackages = normalizeCampaignPackages(normalizedRewards, rewardReservationCounts(payments));
  const dates = campaignDates(c, meta);
  const linked = preloadedLinked ?? await linkedItemsForCampaign(c);
  const campaignType = normalizeCampaignType(meta.campaignType);
  const stage = normalizeCampaignStage(meta.stage);
  const allowOpenSupport = Boolean(meta.allowOpenSupport) || parseCampaignAmount(meta.minPledge) > 0;
  const minPledge = allowOpenSupport ? parseCampaignAmount(meta.openSupportMinAmount ?? meta.minPledge) : 0;

  return {
    id: Number(meta.id) || 0,
    slug: c.slug,
    title: c.title,
    subtitle: c.summary ?? cleanText(meta.subtitle),
    description: c.description ?? c.summary ?? c.title,
    category: normalizeCampaignCategory(meta.category),
    stage: campaignStageLabel(stage),
    gift: supportPackages[0]?.title || (allowOpenSupport ? "حمایت بدون هدیه" : ""),
    badges: [campaignLifecycleLabel(c.lifecycleStatus), ...(Array.isArray(meta.badges) ? meta.badges.map(cleanText).filter(Boolean) : [])].filter((badge, index, all) => badge && all.indexOf(badge) === index).slice(0, 5),
    image,
    tone: "shop",
    maker: ownerName,
    makerRole: c.ownerWorkspace?.organization ? ({ startup: "استارتاپ", company: "شرکت", brand: "برند", team: "تیم", other: "کسب‌وکار" } as const)[c.ownerWorkspace.organization.organizationType] : publicCampaignMakerRole(meta.makerRole),
    avatar: ownerName.slice(0, 1),
    ownerAvatar: ownerAvatar || undefined,
    publisher,
    collected: aggregate.collected,
    goal: Math.max(0, c.targetAmount ?? 0),
    companions: aggregate.companions,
    daysLeft: dates.daysLeft,
    createdAt: c.createdAt.toISOString(),
    verified: (c.ownerWorkspace?.creatorProfile?.verification === "verified" && ["approved", "active", "verified"].includes(c.ownerWorkspace.creatorProfile.status)) || (c.creator?.creator?.verification === "verified" && ["approved", "active"].includes(c.creator.creator.status)),
    gallery,
    videoUrl: introVideo?.url || undefined,
    videoPosterUrl: introVideo?.posterUrl || undefined,
    supportPackages,
    campaignType: campaignTypeLabel(campaignType),
    fundingModel: campaignFundingLabel(c.fundingModel || meta.fundingModel),
    minPledge: minPledge || undefined,
    paymentEnabled: c.paymentEnabled && c.lifecycleStatus === "active" && dates.endsAt.getTime() > Date.now(),
    refundPolicy: c.refundPolicy || undefined,
    suitableFor: normalizeCampaignAudience(meta.suitableFor),
    suitableForDescription: cleanText(meta.suitableForDescription).slice(0, 900) || undefined,
    risks: cleanText(meta.risks) || undefined,
    lifecycleStatus: c.lifecycleStatus,
    fundStatus: c.fundStatus,
    discussionsClosed: c.discussionsClosed,
    deliveryDate: c.deliveryDate?.toISOString(),
    endsAt: dates.endsAt.toISOString(),
    durationDays: dates.durationDays,
    ...linked,
  };
}

const campaignOwnerInclude = { creator: { select: { name: true, avatar: true, creator: { select: { verification: true, status: true } } } }, ownerWorkspace: { include: { organization: true, creatorProfile: true } }, rewardTiers: { where: { active: true }, orderBy: { sortOrder: "asc" } }, mediaItems: { orderBy: { sortOrder: "asc" } } } satisfies Prisma.CampaignInclude;

// Public Hamrahi pages must survive rolling deployments where the application
// is newer than the database migration. Keep a legacy projection that never
// asks PostgreSQL for Workspace/revenue columns introduced by the new schema.
const legacyPublicCampaignSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  description: true,
  type: true,
  status: true,
  riskLevel: true,
  creatorId: true,
  productId: true,
  needId: true,
  lifecycleStatus: true,
  fundingModel: true,
  fundStatus: true,
  endAt: true,
  scheduledPublishAt: true,
  endedAt: true,
  failedAt: true,
  discussionsClosed: true,
  targetAmount: true,
  currentAmount: true,
  supporterCount: true,
  feePercent: true,
  platformFeeAmount: true,
  creatorNetAmount: true,
  paymentEnabled: true,
  refundPolicy: true,
  deliveryDate: true,
  rewards: true,
  milestones: true,
  metadata: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  creator: { select: { name: true, avatar: true, creator: { select: { verification: true, status: true } } } },
  rewardTiers: { where: { active: true }, orderBy: { sortOrder: "asc" } },
  mediaItems: { orderBy: { sortOrder: "asc" } },
} satisfies Prisma.CampaignSelect;

function hydrateLegacyCampaignRow(row: Prisma.CampaignGetPayload<{ select: typeof legacyPublicCampaignSelect }>): CampaignRow {
  return {
    ...row,
    ownerWorkspaceId: null,
    ownerWorkspace: null,
    createdByUserId: null,
    platformFeeBps: Math.max(0, Math.round((row.feePercent || 0) * 100)),
    feePolicyVersion: null,
    feeAcceptedAt: null,
  } as CampaignRow;
}

async function findPublicCampaignBySlugCompat(slug: string): Promise<CampaignRow | null> {
  try {
    return await prisma.campaign.findUnique({ where: { slug }, include: campaignOwnerInclude });
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    console.warn("[hamrahi:detail] workspace schema unavailable; using legacy campaign projection");
    const legacy = await prisma.campaign.findUnique({ where: { slug }, select: legacyPublicCampaignSelect });
    return legacy ? hydrateLegacyCampaignRow(legacy) : null;
  }
}

export type CampaignListQuery = {
  page?: number;
  limit?: number;
  q?: string;
  category?: string;
  stage?: string;
  gift?: string;
  quick?: "all" | "active" | "closest" | "fresh" | "ending" | "demo" | "verified";
  sort?: "suggested" | "closest" | "funded" | "supporters" | "newest";
  includeTotal?: boolean;
};

async function loadPublicHamrahiPage(query: CampaignListQuery) {
  const page = Math.max(1, Math.trunc(query.page || 1));
  const limit = Math.min(48, Math.max(1, Math.trunc(query.limit || 12)));
  const offset = (page - 1) * limit;
  const conditions: Prisma.Sql[] = [
    Prisma.sql`c."status"::text IN ('approved', 'published')`,
    Prisma.sql`c."lifecycleStatus" IN ('active', 'stop_requested', 'paused', 'successful', 'failed', 'ended')`,
  ];
  const q = cleanText(query.q);
  if (q) {
    const needle = `%${q}%`;
    conditions.push(Prisma.sql`(c."title" ILIKE ${needle} OR COALESCE(c."summary", '') ILIKE ${needle} OR COALESCE(c."description", '') ILIKE ${needle})`);
  }
  if (query.category && query.category !== "همه دسته‌بندی‌ها") conditions.push(Prisma.sql`COALESCE(c."metadata"->>'category', '') = ${query.category}`);
  if (query.stage && query.stage !== "همه مرحله‌ها") {
    const normalizedStage = normalizeCampaignStage(query.stage);
    conditions.push(Prisma.sql`COALESCE(c."metadata"->>'stage', '') = ${normalizedStage}`);
  }
  if (query.gift && query.gift !== "همه هدیه‌ها") conditions.push(Prisma.sql`(COALESCE(c."metadata"->>'gift', '') = ${query.gift} OR EXISTS (SELECT 1 FROM "campaign_rewards" rw WHERE rw."campaignId" = c."id" AND rw."active" = true AND rw."title" = ${query.gift}))`);
  if (query.quick === "active") conditions.push(Prisma.sql`c."lifecycleStatus" = 'active' AND c."endAt" > NOW()`);
  if (query.quick === "closest") conditions.push(Prisma.sql`COALESCE(c."targetAmount", 0) > 0 AND COALESCE(pay."currentAmount", 0) * 100 >= c."targetAmount" * 75`);
  if (query.quick === "fresh") conditions.push(Prisma.sql`COALESCE(c."publishedAt", c."createdAt") >= NOW() - INTERVAL '14 days'`);
  if (query.quick === "ending") conditions.push(Prisma.sql`c."endAt" > NOW() AND c."endAt" <= NOW() + INTERVAL '4 days'`);
  if (query.quick === "demo") conditions.push(Prisma.sql`(EXISTS (SELECT 1 FROM "campaign_media" cm WHERE cm."campaignId" = c."id" AND cm."type" = 'video') OR COALESCE(c."metadata"->>'stage', '') IN ('demo', 'beta', 'mvp'))`);
  if (query.quick === "verified") conditions.push(Prisma.sql`cr."verification" = 'verified' AND cr."status" IN ('approved', 'active')`);
  const where = Prisma.join(conditions, " AND ");
  const order = query.sort === "closest"
    ? Prisma.sql`(COALESCE(pay."currentAmount", 0)::numeric / GREATEST(COALESCE(c."targetAmount", 0), 1)) DESC, c."updatedAt" DESC`
    : query.sort === "funded"
      ? Prisma.sql`COALESCE(pay."currentAmount", 0) DESC, c."updatedAt" DESC`
      : query.sort === "supporters"
        ? Prisma.sql`COALESCE(pay."supporterCount", 0) DESC, c."updatedAt" DESC`
        : query.sort === "newest"
          ? Prisma.sql`COALESCE(c."publishedAt", c."createdAt") DESC`
          : Prisma.sql`((COALESCE(pay."currentAmount", 0)::numeric / GREATEST(COALESCE(c."targetAmount", 0), 1)) * 8 + COALESCE(pay."supporterCount", 0) * 0.1) DESC, c."updatedAt" DESC`;

  const paymentJoin = Prisma.sql`
    LEFT JOIN (
      SELECT p."campaignId", SUM(GREATEST(p."amount" - COALESCE(co."rewardShippingCost", 0), 0))::bigint AS "currentAmount",
        COUNT(DISTINCT COALESCE(p."userId", p."id"))::bigint AS "supporterCount"
      FROM "payments" p
      LEFT JOIN "campaign_orders" co ON co."paymentId" = p."id"
      WHERE p."status"::text = 'success'
      GROUP BY p."campaignId"
    ) pay ON pay."campaignId" = c."id"
  `;

  async function queryIds(workspaceAware: boolean) {
    const creatorJoin = workspaceAware
      ? Prisma.sql`LEFT JOIN "creators" cr ON (cr."workspaceId" = c."ownerWorkspaceId" OR (c."ownerWorkspaceId" IS NULL AND cr."userId" = u."id"))`
      : Prisma.sql`LEFT JOIN "creators" cr ON cr."userId" = u."id"`;
    const idsQuery = prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT c."id" FROM "campaigns" c
      LEFT JOIN "users" u ON u."id" = c."creatorId"
      ${creatorJoin}
      ${paymentJoin}
      WHERE ${where}
      ORDER BY ${order}
      LIMIT ${limit} OFFSET ${offset}
    `);
    const countQuery = query.includeTotal === false
      ? Promise.resolve([] as Array<{ count: bigint }>)
      : prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
          SELECT COUNT(*)::bigint AS "count" FROM "campaigns" c
          LEFT JOIN "users" u ON u."id" = c."creatorId"
          ${creatorJoin}
          ${paymentJoin}
          WHERE ${where}
        `);
    return Promise.all([idsQuery, countQuery]);
  }

  let workspaceAware = true;
  let idRows: Array<{ id: string }>;
  let countRows: Array<{ count: bigint }>;
  try {
    [idRows, countRows] = await queryIds(true);
  } catch (error) {
    // During a rolling deploy the new app can briefly reach the old DB schema.
    // Public discovery should fall back to legacy ownership instead of becoming empty.
    console.warn("[hamrahi:list] workspace columns unavailable; using legacy public ownership query", error);
    workspaceAware = false;
    [idRows, countRows] = await queryIds(false);
  }

  const ids = idRows.map((row) => row.id);
  if (!ids.length) {
    const emptyTotal = countRows[0]?.count ? Number(countRows[0].count) : 0;
    return { items: [] as HamrahiSummary[], total: emptyTotal, page, limit, pages: Math.max(1, Math.ceil(emptyTotal / limit)) };
  }

  const rows: CampaignRow[] = workspaceAware
    ? await prisma.campaign.findMany({ where: { id: { in: ids }, status: { in: PUBLIC_CAMPAIGN_STATUSES }, lifecycleStatus: { in: [...PUBLIC_CAMPAIGN_LIFECYCLES] } }, include: campaignOwnerInclude })
    : (await prisma.campaign.findMany({ where: { id: { in: ids }, status: { in: PUBLIC_CAMPAIGN_STATUSES }, lifecycleStatus: { in: [...PUBLIC_CAMPAIGN_LIFECYCLES] } }, select: legacyPublicCampaignSelect })).map(hydrateLegacyCampaignRow);

  const rowById = new Map(rows.map((row) => [row.id, row] as const));
  const orderedRows = ids.flatMap((id) => rowById.get(id) ? [rowById.get(id)!] : []);
  const payments = await prisma.payment.findMany({ where: { campaignId: { in: ids }, status: PaymentStatus.success }, select: { campaignId: true, userId: true, amount: true, createdAt: true, metadata: true, campaignOrder: { select: { rewardShippingCost: true } } } });
  const paymentByCampaign = new Map<string, PaymentSignal[]>();
  for (const payment of payments) {
    if (!payment.campaignId) continue;
    const list = paymentByCampaign.get(payment.campaignId) ?? [];
    list.push(payment);
    paymentByCampaign.set(payment.campaignId, list);
  }
  const linked = await linkedItemsForCampaigns(orderedRows);
  let publisherIdentities = new Map<string, Awaited<ReturnType<typeof resolvePublisherIdentity>> extends infer T ? Exclude<T, null> : never>();
  if (workspaceAware) {
    try {
      publisherIdentities = await resolvePublisherIdentities(
        orderedRows.map((row) => row.ownerWorkspaceId).filter((id): id is string => Boolean(id)),
      );
    } catch (error) {
      console.error("[hamrahi:list] publisher identity enrichment failed closed", error);
    }
  }
  const items = await Promise.all(orderedRows.map((row) => {
    const identity = row.ownerWorkspaceId ? publisherIdentities.get(row.ownerWorkspaceId) : null;
    return buildHamrahi(
      row,
      paymentByCampaign.get(row.id) ?? [],
      linked.get(row.id),
      identity ? toPublicPublisherSummary(identity) : null,
    );
  }));
  const total = countRows[0]?.count ? Number(countRows[0].count) : 0;
  return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

const cachedPublicHamrahi = publicReadCache("campaign-list", loadPublicHamrahiPage);
export async function dbListHamrahiPage(query: CampaignListQuery) {
  query = { page: Number.isFinite(query.page) ? Math.max(1, Math.trunc(query.page!)) : 1,
    limit: Number.isFinite(query.limit) ? Math.min(48, Math.max(1, Math.trunc(query.limit!))) : 12,
    q: query.q?.trim() || "", category: query.category === "همه دسته‌بندی‌ها" ? "" : query.category?.trim() || "",
    stage: query.stage === "همه مرحله‌ها" ? "" : query.stage?.trim() || "", gift: query.gift === "همه هدیه‌ها" ? "" : query.gift?.trim() || "",
    quick: query.quick ?? "all", sort: query.sort ?? "suggested", includeTotal: query.includeTotal !== false };
  if (query.q?.trim() || (query.page ?? 1) > 10) return loadPublicHamrahiPage(query);
  const result = await cachedPublicHamrahi(query);
  const visible = await retainPublicDiscovery("campaign", result.items);
  return visible.length === result.items.length ? result : loadPublicHamrahiPage(query);
}

export async function dbGetHamrahiBySlug(rawSlug: string): Promise<HamrahiSummary | null> {
  const slug = decodeSlug(rawSlug);
  const campaign = await findPublicCampaignBySlugCompat(slug);
  if (!campaign || !isPublicCampaignStatus(campaign.status) || !isPublicCampaignLifecycle(campaign.lifecycleStatus)) return null;
  const identity = campaign.ownerWorkspaceId ? await resolvePublisherIdentity(campaign.ownerWorkspaceId) : null;
  return buildHamrahi(campaign, undefined, undefined, identity ? toPublicPublisherSummary(identity) : null);
}

export async function dbGetHamrahiBySlugForViewer(
  rawSlug: string,
  actor: { userId?: string | null; isAdmin?: boolean } = {},
): Promise<{ item: HamrahiSummary; isOwner: boolean; isAdmin: boolean; isPublic: boolean } | null> {
  const slug = decodeSlug(rawSlug);
  const campaign = await findPublicCampaignBySlugCompat(slug);
  if (!campaign) return null;
  const baseAccess = resolveCampaignAccess(campaign, actor);
  const teamCanManage = Boolean(actor.userId) && await userCanManageOwnedEntity({
    userId: actor.userId!,
    ownerWorkspaceId: campaign.ownerWorkspaceId,
    legacyOwnerUserId: campaign.creatorId,
  });
  const access = teamCanManage
    ? { ...baseAccess, isOwner: true, canManage: true, canView: true, canInteract: true }
    : baseAccess;
  if (!access.canView) return null;
  return {
    item: await buildHamrahi(
      campaign,
      undefined,
      undefined,
      campaign.ownerWorkspaceId
        ? await resolvePublisherIdentity(campaign.ownerWorkspaceId).then((identity) => identity ? toPublicPublisherSummary(identity) : null)
        : null,
    ),
    isOwner: access.isOwner,
    isAdmin: access.isAdmin,
    isPublic: access.isPublic,
  };
}

export async function dbCanViewCampaign(slug: string, userId?: string | null, isAdmin = false): Promise<boolean> {
  const access = await dbGetCampaignAccess(slug, { userId, isAdmin });
  return access.canView;
}

export async function dbCanInteractWithCampaign(slug: string, userId?: string | null, isAdmin = false): Promise<boolean> {
  const access = await dbGetCampaignAccess(slug, { userId, isAdmin });
  return access.canInteract;
}

export type CampaignSubmission = {
  title: string;
  slug?: string;
  subtitle?: string;
  summary?: string;
  description?: string;
  category?: string;
  stage?: string;
  image?: string;
  gallery?: HamrahiMedia[];
  videoUrl?: string;
  videoPosterUrl?: string;
  durationDays?: number;
  campaignType?: string;
  fundingModel?: string;
  suitableFor?: Array<{ id?: string; title?: string; description?: string } | string>;
  suitableForDescription?: string;
  risks?: string;
  type?: string;
  targetAmount?: number;
  allowOpenSupport?: boolean;
  openSupportMinAmount?: number;
  minPledge?: number; // legacy clients
  feePercent?: number;
  refundPolicy?: string;
  refundPolicyNote?: string;
  deliveryDate?: string;
  rewards?: unknown;
  milestones?: unknown;
  productId?: string;
  productSlug?: string;
  needId?: string;
  needSlug?: string;
  bankAccountIban?: string;
  acceptPlatformFee?: boolean;
  ownerWorkspaceId?: string;
};

function slugify(value: string): string {
  return makeSlug(value, "campaign");
}

async function uniqueSlug(base: string, exceptId?: string): Promise<string> {
  let slug = base;
  let index = 1;
  while (await prisma.campaign.findFirst({ where: { slug, ...(exceptId ? { NOT: { id: exceptId } } : {}) }, select: { id: true } })) {
    slug = `${base}-${index++}`;
  }
  return slug;
}

async function resolveCampaignConnections(input: Pick<CampaignSubmission, "needId" | "needSlug" | "productId" | "productSlug">, creatorId?: string, ownerWorkspaceId?: string | null) {
  let needId = cleanText(input.needId) || null;
  let productId = cleanText(input.productId) || null;
  const needSlug = cleanText(input.needSlug);
  const productSlug = cleanText(input.productSlug);

  if (needSlug) {
    const need = await prisma.need.findUnique({ where: { slug: decodeSlug(needSlug) }, select: { id: true, status: true, metadata: true } });
    const meta = asJsonRecord(need?.metadata);
    if (!need || !isPublicCampaignStatus(need.status) || meta.allowPublic === false) throw new PublicRequestError("نیاز انتخاب‌شده معتبر یا منتشرشده نیست.");
    needId = need.id;
  } else if (needId) {
    const need = await prisma.need.findUnique({ where: { id: needId }, select: { status: true, metadata: true } });
    const meta = asJsonRecord(need?.metadata);
    if (!need || !isPublicCampaignStatus(need.status) || meta.allowPublic === false) throw new PublicRequestError("نیاز انتخاب‌شده معتبر یا منتشرشده نیست.");
  }

  if (productSlug) {
    const product = await prisma.product.findUnique({ where: { slug: decodeSlug(productSlug) }, select: { id: true, creatorId: true, ownerWorkspaceId: true, status: true } });
    if (!product || product.status === ReviewStatus.removed || product.status === ReviewStatus.rejected) throw new PublicRequestError("محصول انتخاب‌شده معتبر نیست.");
    if (ownerWorkspaceId ? product.ownerWorkspaceId !== ownerWorkspaceId : creatorId && product.creatorId !== creatorId) throw new PublicRequestError("فقط محصولی که متعلق به حساب فعال است قابل اتصال است.");
    productId = product.id;
  } else if (productId) {
    const product = await prisma.product.findUnique({ where: { id: productId }, select: { creatorId: true, ownerWorkspaceId: true, status: true } });
    if (!product || product.status === ReviewStatus.removed || product.status === ReviewStatus.rejected) throw new PublicRequestError("محصول انتخاب‌شده معتبر نیست.");
    if (ownerWorkspaceId ? product.ownerWorkspaceId !== ownerWorkspaceId : creatorId && product.creatorId !== creatorId) throw new PublicRequestError("فقط محصولی که متعلق به حساب فعال است قابل اتصال است.");
  }

  return { needId, productId };
}

function validateCampaign(input: CampaignSubmission, requireIban = true, hasProduct = false) {
  const validationIssues = validateCampaignSubmission(input as unknown as Record<string, unknown>, { requireBase: true });
  if (validationIssues.length) throw new PublicRequestError(validationIssues[0].message);
  const title = cleanText(input.title);
  const description = cleanText(input.description ?? input.summary);
  const iban = normalizeIranIban(input.bankAccountIban);
  const financial = validateCampaignFinancialTerms({
    campaignType: input.campaignType,
    fundingModel: input.fundingModel,
    targetAmount: input.targetAmount,
    allowOpenSupport: input.allowOpenSupport ?? Boolean(input.minPledge),
    openSupportMinAmount: input.openSupportMinAmount ?? input.minPledge,
    rewards: input.rewards,
    hasProduct,
  });
  if (title.length < 4) throw new PublicRequestError("عنوان همراهی باید حداقل ۴ نویسه باشد.");
  if (description.length < 30) throw new PublicRequestError("شرح همراهی باید حداقل ۳۰ نویسه باشد.");
  if (!financial.ok) throw new PublicRequestError(financial.errors[0] || "شرایط مالی همراهی معتبر نیست.");
  if (requireIban && !isValidIranIban(iban)) throw new PublicRequestError("شماره شبای معتبر ۲۶ کاراکتری وارد کن.");
  return { title, description, iban, ...financial };
}

function campaignDateOrNull(value: unknown, requireFuture = false): Date | null {
  const raw = cleanText(value);
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) throw new PublicRequestError("تاریخ تحویل معتبر نیست.");
  if (requireFuture) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (date.getTime() < today.getTime()) throw new PublicRequestError("تاریخ تحویل نمی‌تواند در گذشته باشد.");
  }
  return date;
}

function utcCalendarDay(value: Date) {
  return Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
}

function deliveryDateIsAfterEnd(deliveryDate: Date, endAt: Date) {
  return utcCalendarDay(deliveryDate) > utcCalendarDay(endAt);
}

function normalizeRoadmapContent(value: unknown): RoadmapStage[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((raw, index): RoadmapStage | null => {
      if (!raw || typeof raw !== "object") return null;
      const item = raw as JsonRecord;
      const title = cleanText(item.title);
      if (!title) return null;
      const rawStatus = cleanText(item.status);
      const status: RoadmapStage["status"] = rawStatus === "done" ? "done" : rawStatus === "active" || rawStatus === "current" ? "active" : "planned";
      return { id: cleanText(item.id) || `roadmap-${index + 1}`, title, description: cleanText(item.description), status };
    })
    .filter((item): item is RoadmapStage => item !== null);
}

function normalizeFaqContent(value: unknown): CampaignFaqItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((raw, index): CampaignFaqItem | null => {
      if (!raw || typeof raw !== "object") return null;
      const item = raw as JsonRecord;
      const q = cleanText(item.q ?? item.question ?? item.title);
      const a = cleanText(item.a ?? item.answer ?? item.description);
      if (!q || !a) return null;
      return { id: cleanText(item.id) || `faq-${index + 1}`, q, a };
    })
    .filter((item): item is CampaignFaqItem => item !== null);
}
export async function dbCreateCampaign(input: CampaignSubmission, creator?: string | { id: string; name?: string | null; workspaceId?: string | null; workspaceName?: string | null }, receipt?: SubmissionReceipt) {
  const creatorId = typeof creator === "string" ? creator : creator?.id;
  const ownerWorkspaceId = typeof creator === "object" ? creator?.workspaceId ?? null : null;
  const creatorName = (typeof creator === "object" ? creator?.workspaceName?.trim() || creator?.name : null) || "سازنده رواج";
  const connections = await resolveCampaignConnections(input, creatorId, ownerWorkspaceId);
  const platformFeeBps = campaignPlatformFeeBps();
  if (!input.acceptPlatformFee) throw new PublicRequestError("برای ارسال همراهی، پذیرش کارمزد موفقیت و شرایط مالی الزامی است.");
  const valid = validateCampaign(input, false, Boolean(connections.productId));
  const slug = await uniqueSlug(slugify(cleanText(input.slug) || valid.title));
  const gallery = normalizeCampaignMedia(input.gallery, input.image, input.videoUrl, input.videoPosterUrl, true);
  if (!cleanText(input.category)) throw new PublicRequestError("دسته‌بندی همراهی را انتخاب کن.");
  if (!cleanText(input.image) || !gallery.some((item) => item.type === "image")) throw new PublicRequestError("کاور همراهی را بارگذاری کن.");
  const durationDays = normalizeCampaignDuration(input.durationDays);
  const category = normalizeCampaignCategory(input.category);
  const stage = normalizeCampaignStage(input.stage);
  const campaignType = valid.campaignType;
  const fundingModel = normalizeFundingModel(input.fundingModel);
  const deliveryDate = campaignDateOrNull(input.deliveryDate, true);
  if (campaignType === "pre-order" && !deliveryDate) throw new PublicRequestError("برای پیش‌خرید، زمان تقریبی تکمیل پروژه را وارد کن.");
  const earliestCampaignEnd = calculateEndAt(new Date(), durationDays);
  if (deliveryDate && !deliveryDateIsAfterEnd(deliveryDate, earliestCampaignEnd)) throw new PublicRequestError("زمان تکمیل پروژه باید حداقل از روز بعد از پایان همراهی باشد.");
  const refundPolicyNote = cleanText(input.refundPolicyNote ?? input.refundPolicy);
  const refundPolicy = [campaignFundingPolicyText(fundingModel), refundPolicyNote].filter(Boolean).join("\n\n");
  const rewards = valid.rewards.map((reward) => ({
    id: reward.id,
    title: reward.title,
    amount: reward.amount,
    minAmount: reward.amount,
    description: reward.description,
    deliveryEstimate: reward.deliveryEstimate,
    delivery: reward.deliveryEstimate,
    deliveryDaysAfterEnd: reward.deliveryDaysAfterEnd,
    deliveryMethod: reward.deliveryMethod,
    limit: reward.limit,
    kind: reward.kind,
    requiresShipping: reward.requiresShipping,
    addressRequired: reward.addressRequired,
    perUserLimit: reward.perUserLimit,
    shippingCost: reward.shippingCost,
    pickupInstructions: reward.pickupInstructions,
  }));

  const created = await prisma.$transaction(async (tx) => {
    const campaign = await tx.campaign.create({
    data: {
      ...receipt,
      slug,
      title: valid.title,
      summary: cleanText(input.subtitle ?? input.summary) || null,
      description: valid.description,
      type: "hamrahi",
      status: ReviewStatus.pending_review,
      lifecycleStatus: "pending_review",
      fundingModel,
      fundStatus: campaignInitialFundStatus(fundingModel),
      endAt: null,
      creatorId: creatorId ?? null,
      ownerWorkspaceId,
      createdByUserId: creatorId ?? null,
      productId: connections.productId,
      needId: connections.needId,
      targetAmount: valid.targetAmount,
      feePercent: campaignPlatformFeePercent(),
      platformFeeBps,
      feePolicyVersion: campaignFeePolicyVersion(),
      feeAcceptedAt: new Date(),
      paymentEnabled: false,
      refundPolicy,
      deliveryDate,
      rewards: rewards.length ? (rewards as Prisma.InputJsonValue) : Prisma.JsonNull,
      milestones: input.milestones ? (input.milestones as Prisma.InputJsonValue) : Prisma.JsonNull,
      metadata: {
        _kind: "hamrahi",
        category,
        stage,
        campaignType,
        fundingModel,
        image: cleanText(input.image),
        gallery,
        videoUrl: cleanText(input.videoUrl),
        videoPosterUrl: cleanText(input.videoPosterUrl),
        durationDays,
        deliveryLeadDays: campaignDeliveryLeadDays(deliveryDate, earliestCampaignEnd),
        enablePaymentsOnPublish: true,
        allowOpenSupport: valid.allowOpenSupport,
        openSupportMinAmount: valid.openSupportMinAmount,
        minPledge: valid.allowOpenSupport ? valid.openSupportMinAmount : 0,
        refundPolicyNote,
        suitableFor: normalizeCampaignAudience(input.suitableFor),
        suitableForDescription: cleanText(input.suitableForDescription).slice(0, 900),
        risks: cleanText(input.risks),
        maker: creatorName,
        makerRole: "سازنده همراهی",
      } as Prisma.InputJsonValue,
      rewardTiers: {
        create: rewards.map((reward, index) => ({
          legacyId: reward.id,
          title: reward.title,
          description: reward.description || null,
          kind: reward.kind,
          amount: reward.amount,
          capacity: reward.limit,
          sortOrder: index,
          deliveryEstimate: reward.deliveryEstimate || null,
          deliveryDaysAfterEnd: reward.deliveryDaysAfterEnd,
          requiresShipping: reward.requiresShipping,
          addressRequired: reward.addressRequired,
          perUserLimit: reward.perUserLimit,
          shippingCost: reward.shippingCost,
          pickupInstructions: reward.pickupInstructions || null,
        })),
      },
      mediaItems: {
        create: campaignMediaRows(gallery, input.image, input.videoUrl).map((media) => ({
          type: media.type,
          role: media.role,
          url: media.url,
          posterUrl: media.posterUrl,
          title: media.title,
          alt: media.alt,
          sortOrder: media.sortOrder,
        })),
      },
    },
    });
    await persistContentSubmittedEvents(tx, {
      kind: "campaign",
      entityId: campaign.id,
      entitySlug: campaign.slug,
      title: campaign.title,
      ownerUserId: creatorId ?? null,
      submittedByUserId: creatorId ?? null,
      reviewRound: 1,
      targetHref: `/me/campaigns/${encodeURIComponent(campaign.slug)}`,
      adminTargetHref: `/admin/campaigns/${encodeURIComponent(campaign.id)}`,
    });
    return campaign;
  });
  await kickNotificationDispatch();
  return created;
}

function normalizeRewardStorage(value: unknown, campaignType: unknown = "reward") {
  return normalizeCampaignRewards(value, campaignType).map((reward) => ({
    id: reward.id,
    title: reward.title,
    amount: reward.amount,
    minAmount: reward.amount,
    description: reward.description,
    deliveryEstimate: reward.deliveryEstimate,
    delivery: reward.deliveryEstimate,
    deliveryDaysAfterEnd: reward.deliveryDaysAfterEnd,
    deliveryMethod: reward.deliveryMethod,
    limit: reward.limit,
    kind: reward.kind,
    requiresShipping: reward.requiresShipping,
    addressRequired: reward.addressRequired,
    perUserLimit: reward.perUserLimit,
    shippingCost: reward.shippingCost,
    pickupInstructions: reward.pickupInstructions,
  }));
}

export async function dbGetCampaignForOwner(slug: string, userId: string) {
  const c = await prisma.campaign.findUnique({
    where: { slug: decodeSlug(slug) },
    include: { mediaItems: { orderBy: { sortOrder: "asc" } } },
  });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (!(await userCanManageOwnedEntity({ userId, ownerWorkspaceId: c.ownerWorkspaceId, legacyOwnerUserId: c.creatorId }))) return { ok: false as const, status: 403, error: "اجازه مدیریت این همراهی را نداری." };
  const meta = asJsonRecord(c.metadata);
  const [need, product, successfulPaymentCount, settlement, orderCount] = await Promise.all([
    c.needId ? prisma.need.findUnique({ where: { id: c.needId }, select: { slug: true, title: true } }) : null,
    c.productId ? prisma.product.findUnique({ where: { id: c.productId }, select: { slug: true, title: true } }) : null,
    prisma.payment.count({ where: { campaignId: c.id, status: PaymentStatus.success } }),
    prisma.campaignSettlement.findUnique({ where: { campaignId: c.id }, select: { status: true, grossAmount: true, feeAmount: true, netAmount: true, shippingAmount: true, payoutAmount: true, paidAmount: true, recoveryAmount: true, destinationIban: true, destinationAccountHolder: true, payoutReference: true, refundedAmount: true, refundedShippingAmount: true } }),
    prisma.campaignOrder.count({ where: { campaignId: c.id } }),
  ]);
  return {
    ok: true as const,
    campaign: {
      slug: c.slug,
      title: c.title,
      subtitle: c.summary ?? "",
      description: c.description ?? "",
      category: normalizeCampaignCategory(meta.category),
      stage: normalizeCampaignStage(meta.stage),
      image: c.mediaItems.find((media) => media.role === "cover" && media.type === "image")?.url || c.mediaItems.find((media) => media.type === "image")?.url || "",
      gallery: normalizeCampaignMedia(c.mediaItems.map((media) => ({ id: media.id, type: media.type, src: media.url, poster: media.posterUrl, title: media.title, alt: media.alt }))),
      videoUrl: c.mediaItems.find((media) => media.role === "intro_video" && media.type === "video")?.url || c.mediaItems.find((media) => media.type === "video")?.url || "",
      campaignType: normalizeCampaignType(meta.campaignType),
      fundingModel: normalizeFundingModel(c.fundingModel || meta.fundingModel),
      targetAmount: c.targetAmount ?? 0,
      allowOpenSupport: Boolean(meta.allowOpenSupport) || parseCampaignAmount(meta.minPledge) > 0,
      openSupportMinAmount: parseCampaignAmount(meta.openSupportMinAmount ?? meta.minPledge),
      minPledge: parseCampaignAmount(meta.openSupportMinAmount ?? meta.minPledge),
      durationDays: normalizeCampaignDuration(meta.durationDays),
      endAt: c.endAt?.toISOString() ?? "",
      suitableFor: normalizeCampaignAudience(meta.suitableFor),
      suitableForDescription: cleanText(meta.suitableForDescription).slice(0, 900),
      risks: cleanText(meta.risks),
      refundPolicy: cleanText(meta.refundPolicyNote),
      deliveryDate: c.deliveryDate?.toISOString() ?? "",
      rewards: normalizeRewardStorage(c.rewards, meta.campaignType),
      need: need ?? null,
      product: product ?? null,
      status: c.status,
      paymentEnabled: c.paymentEnabled,
      lifecycleStatus: c.lifecycleStatus,
      fundStatus: c.fundStatus,
      settlement,
      orderCount,
      financialTermsLocked: successfulPaymentCount > 0,
      successfulPaymentCount,
    },
  };
}

export async function dbUpdateCampaign(
  slug: string,
  userId: string,
  fields: Partial<CampaignSubmission>,
  options?: { bypassReview?: boolean },
) {
  const c = await prisma.campaign.findUnique({
    where: { slug: decodeSlug(slug) },
    include: { mediaItems: { orderBy: { sortOrder: "asc" } } },
  });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (!(await userCanManageOwnedEntity({ userId, ownerWorkspaceId: c.ownerWorkspaceId, legacyOwnerUserId: c.creatorId }))) return { ok: false as const, status: 403, error: "اجازه مدیریت این همراهی را نداری." };
  const meta = asJsonRecord(c.metadata);
  try {
    const submittedKeys = Object.entries(fields).filter(([, value]) => value !== undefined).map(([key]) => key);
    if (!submittedKeys.length) return { ok: false as const, status: 400, error: "تغییری برای ذخیره ارسال نشده است." };
    if (fields.bankAccountIban !== undefined) return { ok: false as const, status: 400, error: "شماره شبا فقط از تنظیمات حساب تسویه قابل تغییر است." };
    const validationIssues = validateCampaignSubmission(fields as unknown as Record<string, unknown>);
    if (validationIssues.length) throw new PublicRequestError(validationIssues[0].message);

    const connections = { needId: c.needId, productId: c.productId };
    if (fields.needId !== undefined || fields.needSlug !== undefined) {
      connections.needId = (await resolveCampaignConnections({ needId: fields.needId, needSlug: fields.needSlug }, userId, c.ownerWorkspaceId)).needId;
    }
    if (fields.productId !== undefined || fields.productSlug !== undefined) {
      connections.productId = (await resolveCampaignConnections({ productId: fields.productId, productSlug: fields.productSlug }, userId, c.ownerWorkspaceId)).productId;
    }

    const campaignType = fields.campaignType !== undefined ? normalizeCampaignType(fields.campaignType) : normalizeCampaignType(meta.campaignType);
    const fundingModel = fields.fundingModel !== undefined ? normalizeFundingModel(fields.fundingModel) : normalizeFundingModel(c.fundingModel || meta.fundingModel);
    const targetAmount = fields.targetAmount !== undefined ? parseCampaignAmount(fields.targetAmount) : c.targetAmount ?? 0;
    const allowOpenSupport = fields.allowOpenSupport !== undefined
      ? Boolean(fields.allowOpenSupport)
      : Boolean(meta.allowOpenSupport) || parseCampaignAmount(meta.minPledge) > 0;
    const openSupportMinAmount = fields.openSupportMinAmount !== undefined || fields.minPledge !== undefined
      ? parseCampaignAmount(fields.openSupportMinAmount ?? fields.minPledge)
      : parseCampaignAmount(meta.openSupportMinAmount ?? meta.minPledge);
    const rewardsSource = fields.rewards !== undefined ? fields.rewards : c.rewards;
    const financial = validateCampaignFinancialTerms({
      campaignType,
      fundingModel,
      targetAmount,
      allowOpenSupport,
      openSupportMinAmount,
      rewards: rewardsSource,
      hasProduct: Boolean(connections.productId),
    });
    if (!financial.ok) throw new PublicRequestError(financial.errors[0] || "شرایط مالی همراهی معتبر نیست.");
    const rewards = normalizeRewardStorage(financial.rewards, campaignType);

    const title = fields.title !== undefined ? cleanText(fields.title) : c.title;
    const description = fields.description !== undefined ? cleanText(fields.description) : c.description ?? "";
    if (title.length < 4) throw new PublicRequestError("عنوان همراهی باید حداقل ۴ نویسه باشد.");
    if (description.length < 30) throw new PublicRequestError("شرح همراهی باید حداقل ۳۰ نویسه باشد.");
    const durationDays = fields.durationDays !== undefined ? normalizeCampaignDuration(fields.durationDays) : normalizeCampaignDuration(meta.durationDays);
    const refundPolicyNote = fields.refundPolicyNote !== undefined || fields.refundPolicy !== undefined
      ? cleanText(fields.refundPolicyNote ?? fields.refundPolicy)
      : cleanText(meta.refundPolicyNote);
    const refundPolicy = [campaignFundingPolicyText(fundingModel), refundPolicyNote].filter(Boolean).join("\n\n");
    const currentDelivery = c.deliveryDate?.toISOString().slice(0, 10) ?? "";
    const requestedDelivery = fields.deliveryDate !== undefined ? cleanText(fields.deliveryDate).slice(0, 10) : currentDelivery;
    const deliveryDate = requestedDelivery
      ? (requestedDelivery === currentDelivery ? c.deliveryDate : campaignDateOrNull(requestedDelivery, true))
      : null;
    if (campaignType === "pre-order" && !deliveryDate) throw new PublicRequestError("برای پیش‌خرید، زمان تقریبی تکمیل پروژه را وارد کن.");
    const endAt = c.publishedAt ? calculateEndAt(c.publishedAt, durationDays) : null;
    const deliveryBoundary = endAt ?? calculateEndAt(new Date(), durationDays);
    if (deliveryDate && !deliveryDateIsAfterEnd(deliveryDate, deliveryBoundary)) throw new PublicRequestError("زمان تکمیل پروژه باید حداقل از روز بعد از پایان همراهی باشد.");

    const currentMedia = normalizeCampaignMedia(c.mediaItems.map((media) => ({ id: media.id, type: media.type, src: media.url, poster: media.posterUrl, title: media.title, alt: media.alt })));
    const currentCover = c.mediaItems.find((media) => media.role === "cover" && media.type === "image")?.url
      || c.mediaItems.find((media) => media.type === "image")?.url
      || "";
    const currentIntroVideo = c.mediaItems.find((media) => media.role === "intro_video" && media.type === "video")
      || c.mediaItems.find((media) => media.type === "video");
    const gallery = fields.gallery !== undefined || fields.image !== undefined || fields.videoUrl !== undefined || fields.videoPosterUrl !== undefined
      ? normalizeCampaignMedia(
          fields.gallery ?? currentMedia,
          fields.image !== undefined ? cleanText(fields.image) : currentCover,
          fields.videoUrl !== undefined ? cleanText(fields.videoUrl) : currentIntroVideo?.url,
          fields.videoPosterUrl !== undefined ? cleanText(fields.videoPosterUrl) : currentIntroVideo?.posterUrl,
          true,
        )
      : undefined;
    const nextCover = fields.image !== undefined ? cleanText(fields.image) : currentCover;
    if (!nextCover || !(gallery ?? currentMedia).some((item) => item.type === "image")) throw new PublicRequestError("کاور همراهی را بارگذاری کن.");

    const successfulPaymentCount = await prisma.payment.count({ where: { campaignId: c.id, status: PaymentStatus.success } });
    if (successfulPaymentCount > 0) {
      const currentFinancial = {
        targetAmount: c.targetAmount ?? 0,
        campaignType: normalizeCampaignType(meta.campaignType),
        fundingModel: normalizeFundingModel(c.fundingModel || meta.fundingModel),
        durationDays: normalizeCampaignDuration(meta.durationDays),
        allowOpenSupport: Boolean(meta.allowOpenSupport) || parseCampaignAmount(meta.minPledge) > 0,
        openSupportMinAmount: parseCampaignAmount(meta.openSupportMinAmount ?? meta.minPledge),
        rewards: normalizeRewardStorage(c.rewards, meta.campaignType),
        refundPolicyNote: cleanText(meta.refundPolicyNote),
        deliveryDate: currentDelivery,
      };
      const nextFinancial = { targetAmount, campaignType, fundingModel, durationDays, allowOpenSupport: financial.allowOpenSupport, openSupportMinAmount: financial.openSupportMinAmount, rewards, refundPolicyNote, deliveryDate: requestedDelivery };
      if (JSON.stringify(currentFinancial) !== JSON.stringify(nextFinancial)) {
        throw new PublicRequestError("پس از ثبت اولین پرداخت موفق، نوع همراهی، هدف، مدل تأمین مالی، حمایت آزاد، سطح‌ها و شرایط تحویل قابل تغییر نیستند.");
      }
    }

    const newSlug = fields.slug && cleanText(fields.slug) !== c.slug ? await uniqueSlug(slugify(cleanText(fields.slug)), c.id) : c.slug;
    const nextMeta: JsonRecord = {
      ...meta,
      category: fields.category !== undefined ? normalizeCampaignCategory(fields.category) : normalizeCampaignCategory(meta.category),
      stage: fields.stage !== undefined ? normalizeCampaignStage(fields.stage) : normalizeCampaignStage(meta.stage),
      campaignType,
      fundingModel,
      durationDays,
      deliveryLeadDays: campaignDeliveryLeadDays(deliveryDate, deliveryBoundary),
      enablePaymentsOnPublish: meta.enablePaymentsOnPublish !== false,
      allowOpenSupport: financial.allowOpenSupport,
      openSupportMinAmount: financial.openSupportMinAmount,
      minPledge: financial.allowOpenSupport ? financial.openSupportMinAmount : 0,
      refundPolicyNote,
    };
    delete nextMeta.gift;
    if (fields.image !== undefined) nextMeta.image = cleanText(fields.image);
    if (gallery) nextMeta.gallery = gallery;
    if (fields.videoUrl !== undefined) nextMeta.videoUrl = cleanText(fields.videoUrl);
    if (fields.videoPosterUrl !== undefined) nextMeta.videoPosterUrl = cleanText(fields.videoPosterUrl);
    if (fields.suitableFor !== undefined) nextMeta.suitableFor = normalizeCampaignAudience(fields.suitableFor);
    if (fields.suitableForDescription !== undefined) nextMeta.suitableForDescription = cleanText(fields.suitableForDescription).slice(0, 900);
    delete nextMeta.whyNow;
    if (fields.risks !== undefined) nextMeta.risks = cleanText(fields.risks);

    if (PUBLIC_CAMPAIGN_STATUSES.includes(c.status) && !options?.bypassReview) {
      const queued = await queueContentEditRequest({
        contentType: "campaign",
        contentId: c.id,
        contentSlug: c.slug,
        contentTitle: c.title,
        ownerUserId: userId,
        proposedFields: fields as Record<string, unknown>,
        currentSnapshot: {
          title: c.title, summary: c.summary, description: c.description, targetAmount: c.targetAmount,
          fundingModel: c.fundingModel, refundPolicy: c.refundPolicy, deliveryDate: c.deliveryDate?.toISOString() ?? null,
          rewards: c.rewards, milestones: c.milestones, metadata: c.metadata,
        },
        highRiskFields: ["image", "gallery", "videoUrl", "videoPosterUrl", "targetAmount", "allowOpenSupport", "openSupportMinAmount", "fundingModel", "campaignType", "rewards", "refundPolicyNote", "deliveryDate"],
      });
      return { ok: true as const, slug: c.slug, pendingReview: true as const, requestId: queued.requestId };
    }

    const resubmittingForReview = c.status === ReviewStatus.needs_edit && !options?.bypassReview;
    await prisma.$transaction(async (tx) => {
      await tx.campaign.update({
        where: { id: c.id },
        data: {
          slug: newSlug,
          ...(resubmittingForReview ? { status: ReviewStatus.pending_review, lifecycleStatus: "pending_review" } : {}),
          title,
          summary: fields.subtitle !== undefined || fields.summary !== undefined ? cleanText(fields.subtitle ?? fields.summary) || null : c.summary,
          description,
          productId: connections.productId,
          needId: connections.needId,
          targetAmount,
          fundingModel,
          fundStatus: successfulPaymentCount === 0 ? campaignInitialFundStatus(fundingModel) : undefined,
          endAt,
          refundPolicy,
          deliveryDate,
          rewards: rewards.length ? (rewards as Prisma.InputJsonValue) : Prisma.JsonNull,
          milestones: fields.milestones !== undefined ? (fields.milestones as Prisma.InputJsonValue) : undefined,
          metadata: nextMeta as Prisma.InputJsonValue,
        },
      });
      await syncCampaignRewards(tx, c.id, rewards.map((reward, index) => ({
        legacyId: reward.id,
        title: reward.title,
        description: reward.description || null,
        kind: reward.kind,
        amount: reward.amount,
        capacity: reward.limit,
        sortOrder: index,
        deliveryEstimate: reward.deliveryEstimate || null,
        deliveryDaysAfterEnd: reward.deliveryDaysAfterEnd,
        requiresShipping: reward.requiresShipping,
        addressRequired: reward.addressRequired,
        perUserLimit: reward.perUserLimit,
        shippingCost: reward.shippingCost,
        pickupInstructions: reward.pickupInstructions || null,
      })));
      if (gallery !== undefined) {
        await syncCampaignMedia(tx, c.id, campaignMediaRows(gallery, nextCover, fields.videoUrl ?? cleanText(nextMeta.videoUrl)));
      }
      if (resubmittingForReview) {
        await persistContentSubmittedEvents(tx, {
          kind: "campaign",
          entityId: c.id,
          entitySlug: newSlug,
          title,
          ownerUserId: c.creatorId,
          submittedByUserId: userId,
          resubmitted: true,
          reviewRound: await nextReviewRound(tx, "campaign", c.id),
          targetHref: `/me/campaigns/${encodeURIComponent(newSlug)}`,
          adminTargetHref: `/admin/campaigns/${encodeURIComponent(c.id)}`,
        });
      }
    });
    if (resubmittingForReview) await kickNotificationDispatch();
    return { ok: true as const, slug: newSlug, pendingReview: resubmittingForReview };
  } catch (error) {
    if (!(error instanceof PublicRequestError)) throw error;
    const message = error.message;
    return { ok: false as const, status: message.startsWith("پس از ثبت اولین پرداخت موفق") ? 409 : 400, error: message };
  }
}

export async function dbApplyApprovedCampaignEdit(input: { campaignSlug: string; ownerUserId: string; proposedFields: Record<string, unknown> }) {
  const subcontent = input.proposedFields.__campaignSubcontent;
  if (subcontent && typeof subcontent === "object" && !Array.isArray(subcontent)) {
    return executeCampaignSubcontentCommand(
      input.campaignSlug,
      input.ownerUserId,
      subcontent as CampaignSubcontentCommand,
    );
  }
  return dbUpdateCampaign(input.campaignSlug, input.ownerUserId, input.proposedFields as Partial<CampaignSubmission>, { bypassReview: true });
}

export async function dbDeleteCampaign(slug: string, userId: string) {
  const c = await prisma.campaign.findUnique({
    where: { slug: decodeSlug(slug) },
    select: {
      id: true, title: true, creatorId: true, ownerWorkspaceId: true,
      status: true, lifecycleStatus: true, paymentEnabled: true, metadata: true,
    },
  });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (!(await userCanManageOwnedEntity({ userId, ownerWorkspaceId: c.ownerWorkspaceId, legacyOwnerUserId: c.creatorId }))) {
    return { ok: false as const, status: 403, error: "اجازه حذف این همراهی را نداری." };
  }
  if (c.status === ReviewStatus.removed) {
    return { ok: false as const, status: 409, error: "این همراهی قبلاً بایگانی شده است." };
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const [payments, orders, settlement, stopRequests] = await Promise.all([
        tx.payment.count({ where: { campaignId: c.id } }),
        tx.campaignOrder.count({ where: { campaignId: c.id } }),
        tx.campaignSettlement.count({ where: { campaignId: c.id } }),
        tx.campaignStopRequest.count({ where: { campaignId: c.id } }),
      ]);
      if (payments || orders || settlement || stopRequests) {
        return {
          ok: false as const, status: 409,
          error: "این همراهی سابقه پرداخت، سفارش، تسویه یا درخواست توقف دارد. برای حفظ حقوق همراهان، از مسیر درخواست توقف و تعیین تکلیف مالی استفاده کن.",
        };
      }

      const archivedAt = new Date().toISOString();
      const metadata = asJsonRecord(c.metadata);
      const updated = await tx.campaign.updateMany({
        where: { id: c.id, status: c.status },
        data: {
          status: ReviewStatus.removed,
          lifecycleStatus: "archived",
          paymentEnabled: false,
          metadata: {
            ...metadata, removedAt: archivedAt, removedByUserId: userId,
            previousStatus: c.status, previousLifecycleStatus: c.lifecycleStatus,
          } as Prisma.InputJsonValue,
        },
      });
      if (updated.count !== 1) throw new Error("CAMPAIGN_ARCHIVE_CHANGED");
      await tx.adminRecord.create({
        data: {
          entity: "deletionArchive",
          recordId: "campaigns:" + c.id,
          status: "archived",
          data: {
            kind: "campaigns",
            id: c.id,
            title: c.title,
            status: c.status,
            lifecycleStatus: c.lifecycleStatus,
            paymentEnabled: c.paymentEnabled,
            reason: "حذف همراهی توسط سازنده",
            archivedAt,
            by: "user:" + userId,
            legacy: false,
          } as Prisma.InputJsonValue,
        },
      });
      return { ok: true as const, softDeleted: true as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 20000 });
  } catch (error) {
    if (error instanceof Error && error.message === "CAMPAIGN_ARCHIVE_CHANGED") {
      return { ok: false as const, status: 409, error: "وضعیت همراهی در زمان حذف تغییر کرده است؛ صفحه را تازه‌سازی کن." };
    }
    if (error && typeof error === "object" && "code" in error && ["P2002", "P2034"].includes(String(error.code))) {
      return { ok: false as const, status: 409, error: "همراهی هم‌زمان تغییر کرده یا قبلاً بایگانی شده است؛ صفحه را تازه‌سازی کن." };
    }
    throw error;
  }
}

export type CampaignSupporter = { name: string; initial: string; amount: number | null; timeAgo: string };

function relativeFa(date: Date): string {
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "همین حالا";
  if (minutes < 60) return `${minutes.toLocaleString("fa-IR")} دقیقه پیش`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours.toLocaleString("fa-IR")} ساعت پیش`;
  const days = Math.floor(hours / 24);
  return days < 30 ? `${days.toLocaleString("fa-IR")} روز پیش` : date.toLocaleDateString("fa-IR", { month: "long", day: "numeric" });
}

export async function dbGetCampaignSupporters(
  slug: string,
  options: number | { limit?: number; cursor?: string | null; userId?: string | null; isAdmin?: boolean } = 14,
): Promise<{ recent: CampaignSupporter[]; count: number; collected: number; nextCursor: string | null }> {
  const resolved = typeof options === "number" ? { limit: options } : options;
  const limit = Math.min(50, Math.max(1, Math.trunc(resolved.limit ?? 14)));
  const access = await dbGetCampaignAccess(slug, { userId: resolved.userId, isAdmin: resolved.isAdmin });
  if (!access.canView || !access.campaign) return { recent: [], count: 0, collected: 0, nextCursor: null };
  let supporterCursor = decodeDateIdCursor(resolved.cursor);
  if (!supporterCursor && resolved.cursor) {
    const legacy = await prisma.payment.findUnique({ where: { id: resolved.cursor }, select: { id: true, createdAt: true } });
    supporterCursor = legacy;
  }
  const [rows, amountAggregate, groupedUsers] = await Promise.all([
    prisma.payment.findMany({
      where: {
        campaignId: access.campaign.id,
        status: PaymentStatus.success,
        ...(supporterCursor ? descDateIdWhere(supporterCursor) : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      include: { user: { select: { name: true } }, campaignOrder: { select: { privacyMode: true, hideAmount: true, publicDisplayName: true, rewardShippingCost: true } } },
    }),
    prisma.payment.findMany({
      where: { campaignId: access.campaign.id, status: PaymentStatus.success },
      select: { amount: true, campaignOrder: { select: { rewardShippingCost: true } } },
    }),
    prisma.payment.groupBy({
      where: { campaignId: access.campaign.id, status: PaymentStatus.success },
      by: ["userId"],
      _count: { _all: true },
    }),
  ]);
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const guestCount = groupedUsers.find((row) => row.userId === null)?._count._all ?? 0;
  const aggregate = {
    collected: amountAggregate.reduce((sum, payment) => sum + campaignPaymentContributionAmount(payment), 0),
    companions: groupedUsers.filter((row) => row.userId !== null).length + guestCount,
  };
  const recent: CampaignSupporter[] = pageRows.map((payment) => {
    const privacy = payment.campaignOrder;
    const name = privacy?.privacyMode === "public"
      ? payment.user?.name?.trim() || "همراه رواج"
      : privacy?.privacyMode === "display_name"
        ? privacy.publicDisplayName?.trim() || "همراه رواج"
        : "همراه ناشناس";
    return {
      name,
      initial: privacy?.privacyMode === "anonymous" || !privacy ? "؟" : name.slice(0, 1),
      amount: privacy?.hideAmount || !privacy ? null : campaignPaymentContributionAmount(payment),
      timeAgo: relativeFa(payment.createdAt),
    };
  });
  return { recent, count: aggregate.companions, collected: aggregate.collected, nextCursor: hasMore && pageRows.at(-1) ? encodeDateIdCursor(pageRows.at(-1)!) : null };
}

export type CampaignDiscussion = {
  id: string;
  user: string;
  avatar?: string | null;
  plusBadge?: boolean;
  role: string;
  question: string;
  tags: string[];
  likes: number;
  likedByMe: boolean;
  isMine: boolean;
  time: string;
  replies: { id: string; user: string; avatar?: string | null; plusBadge?: boolean; role: string; text: string; time: string }[];
  replyCount: number;
  hasMoreReplies: boolean;
};

export async function dbCampaignDiscussionMatches(slug: string, discussionId: string): Promise<boolean> {
  const discussion = await prisma.discussion.findUnique({
    where: { id: discussionId },
    select: { campaign: { select: { slug: true } } },
  });
  return discussion?.campaign?.slug === decodeSlug(slug);
}

export async function dbGetCampaignDiscussions(
  slug: string,
  options: string | { userId?: string | null; isAdmin?: boolean; limit?: number; cursor?: string | null; replyLimit?: number } = {},
): Promise<{ discussions: CampaignDiscussion[]; nextCursor: string | null }> {
  const resolved = typeof options === "string" ? { userId: options } : options;
  const access = await dbGetCampaignAccess(slug, { userId: resolved.userId, isAdmin: resolved.isAdmin });
  if (!access.canView || !access.campaign) return { discussions: [], nextCursor: null };
  const limit = Math.min(50, Math.max(1, Math.trunc(resolved.limit ?? 20)));
  const replyLimit = Math.min(20, Math.max(1, Math.trunc(resolved.replyLimit ?? 5)));
  const campaignCreatorId = access.campaign.creatorId;
  let discussionCursor = decodeDateIdCursor(resolved.cursor);
  if (!discussionCursor && resolved.cursor) {
    const legacy = await prisma.discussion.findUnique({ where: { id: resolved.cursor }, select: { id: true, createdAt: true } });
    discussionCursor = legacy;
  }
  const rows = await prisma.discussion.findMany({
    where: {
      campaignId: access.campaign.id,
      moderationStatus: "published",
      deletedAt: null,
      ...(discussionCursor ? descDateIdWhere(discussionCursor) : {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    include: {
      user: { select: { avatar: true } },
      replies: {
        orderBy: { createdAt: "desc" },
        take: replyLimit,
        include: { user: { select: { avatar: true } } },
      },
      _count: { select: { replies: true } },
    },
  });
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const [likeInfo, personalPlusBadges] = await Promise.all([
    dbDiscussionLikeInfo(pageRows.map((row) => row.id), resolved.userId ?? undefined),
    resolvePersonalUserPlusBadges(
      pageRows.flatMap((discussion) => [
        ...(discussion.userId ? [discussion.userId] : []),
        ...discussion.replies.flatMap((reply) => reply.userId ? [reply.userId] : []),
      ]),
    ),
  ]);
  const discussions = pageRows.map((discussion) => {
    const info = likeInfo.get(discussion.id);
    const orderedReplies = [...discussion.replies].reverse();
    return {
      id: discussion.id,
      user: discussion.userName ?? "کاربر رواج",
      avatar: discussion.user?.avatar ?? null,
      plusBadge: Boolean(discussion.userId) && personalPlusBadges.get(discussion.userId ?? "") === true,
      role: discussion.userId === campaignCreatorId ? "سازنده" : "کاربر",
      question: discussion.question,
      tags: discussion.tag ? [discussion.tag] : ["سوال"],
      likes: info?.likes ?? 0,
      likedByMe: info?.likedByMe ?? false,
      isMine: Boolean(resolved.userId) && discussion.userId === resolved.userId,
      time: relativeFa(discussion.createdAt),
      replies: orderedReplies.map((reply) => ({
        id: reply.id,
        user: reply.userName ?? "کاربر رواج",
        avatar: reply.user?.avatar ?? null,
        plusBadge: Boolean(reply.userId) && personalPlusBadges.get(reply.userId ?? "") === true,
        role: reply.userId === campaignCreatorId ? "سازنده" : "کاربر",
        text: reply.text,
        time: relativeFa(reply.createdAt),
      })),
      replyCount: discussion._count.replies,
      hasMoreReplies: discussion._count.replies > orderedReplies.length,
    };
  });
  return { discussions, nextCursor: hasMore && pageRows.at(-1) ? encodeDateIdCursor(pageRows.at(-1)!) : null };
}

export async function dbAddCampaignDiscussion(slug: string, input: { question?: string; tag?: string; user?: string; role?: string; userId?: string; isAdmin?: boolean }) {
  if (!input.userId && !input.isAdmin) return { ok: false as const, error: "برای ثبت گفت‌وگو ابتدا وارد شو.", status: 401 };
  const access = await dbGetCampaignAccess(slug, { userId: input.userId, isAdmin: input.isAdmin });
  const campaign = access.campaign ? await prisma.campaign.findUnique({ where: { id: access.campaign.id }, select: { id: true, slug: true, title: true, creatorId: true, ownerWorkspaceId: true, status: true, lifecycleStatus: true, discussionsClosed: true } }) : null;
  if (!campaign || !access.canInteract) return { ok: false as const, error: "این همراهی در حال حاضر فقط قابل مشاهده است و گفت‌وگوی جدید نمی‌پذیرد.", status: 409 };
  const actorCanManage = input.userId ? await canManageCampaignEntity(campaign, input.userId) : false;
  if (campaign.discussionsClosed && !actorCanManage && !input.isAdmin) return { ok: false as const, error: "سازنده گفت‌وگوهای جدید را بسته است.", status: 409 };
  const question = cleanText(input.question);
  if (question.length < 3) return { ok: false as const, error: "متن گفت‌وگو را کامل‌تر بنویس.", status: 400 };
  if (question.length > 1000) return { ok: false as const, error: "متن گفت‌وگو حداکثر می‌تواند ۱۰۰۰ نویسه باشد.", status: 400 };
  const since = new Date(Date.now() - 10 * 60_000);
  const [recentCount, duplicate] = await Promise.all([
    prisma.discussion.count({ where: { campaignId: campaign.id, userId: input.userId, createdAt: { gte: since } } }),
    prisma.discussion.findFirst({ where: { campaignId: campaign.id, userId: input.userId, question, createdAt: { gte: new Date(Date.now() - 60 * 60_000) } }, select: { id: true } }),
  ]);
  if (recentCount >= 5) return { ok: false as const, error: "تعداد پیام‌های شما زیاد است؛ چند دقیقه دیگر دوباره تلاش کن.", status: 429 };
  if (duplicate) return { ok: false as const, error: "این پیام قبلاً ثبت شده است.", status: 409 };
  const userDisplay = await resolveUserDisplay(input.userId, input.user);
  const userName = userDisplay.name;
  const discussion = await prisma.discussion.create({ data: { campaignId: campaign.id, userId: input.userId, userName, userRole: input.isAdmin ? "ادمین" : actorCanManage ? "سازنده" : "کاربر", question, tag: cleanText(input.tag).slice(0, 40) || "سوال", moderationStatus: "published" } });
  if (!actorCanManage) {
    const recipients = campaign.ownerWorkspaceId
      ? (await prisma.workspaceMember.findMany({ where: { workspaceId: campaign.ownerWorkspaceId, status: "active", role: { in: ["owner", "admin", "content"] }, userId: { not: input.userId ?? undefined } }, select: { userId: true } })).map((item) => item.userId)
      : campaign.creatorId && campaign.creatorId !== input.userId ? [campaign.creatorId] : [];
    await Promise.all([...new Set(recipients)].map((recipientId) => dbCreateNotification({ userId: recipientId, type: "discussion", actorName: userName, title: "گفت‌وگوی جدید روی همراهی", body: campaign.title, entityType: "campaign", entitySlug: campaign.slug, discussionId: discussion.id, targetHref: campaignDiscussionTargetHref(campaign.slug, discussion.id) })));
  }
  const plusBadge = input.userId
    ? (await resolvePersonalUserPlusBadges([input.userId])).get(input.userId) === true
    : false;
  return {
    ok: true as const,
    data: {
      id: discussion.id,
      user: discussion.userName ?? "کاربر رواج",
      avatar: userDisplay.avatar,
      plusBadge,
      role: discussion.userRole ?? "کاربر",
      question: discussion.question,
      tags: [discussion.tag ?? "سوال"],
      likes: 0,
      likedByMe: false,
      isMine: true,
      time: "همین حالا",
      replies: [] as CampaignDiscussion["replies"],
      replyCount: 0,
      hasMoreReplies: false,
    },
  };
}

async function canManageCampaignEntity(campaign: { creatorId?: string | null; ownerWorkspaceId?: string | null }, userId: string) {
  return userCanManageOwnedEntity({ userId, ownerWorkspaceId: campaign.ownerWorkspaceId, legacyOwnerUserId: campaign.creatorId });
}

export type RoadmapStage = { id: string; title: string; description: string; status: "done" | "active" | "planned"; plannedAt?: string; actualAt?: string; sortOrder?: number };
export type CampaignFaqItem = { id: string; q: string; a: string };
export type CampaignMediaItem = { id: string; type: "image" | "video"; role?: "cover" | "intro_video" | "gallery" | "update"; src: string; poster?: string; title: string; alt: string; sortOrder?: number };
export type CampaignContentKind = "roadmap" | "faq" | "media";

export type CampaignSubcontentCommand = {
  operation:
    | "content.add"
    | "content.update"
    | "content.remove"
    | "content.reorder"
    | "update.add"
    | "update.update"
    | "update.remove"
    | "update.reorder"
    | "discussion-settings.update";
  kind?: CampaignContentKind;
  id?: string;
  item?: Record<string, unknown>;
  ids?: string[];
  closed?: boolean;
};

async function executeCampaignSubcontentCommand(slug: string, userId: string, command: CampaignSubcontentCommand) {
  if (command.operation === "content.add" && command.kind) return dbAddCampaignContent(slug, userId, command.kind, command.item as never);
  if (command.operation === "content.update" && command.kind && command.id) return dbUpdateCampaignContent(slug, userId, command.kind, command.id, command.item as never);
  if (command.operation === "content.remove" && command.kind && command.id) return dbRemoveCampaignContent(slug, userId, command.kind, command.id);
  if (command.operation === "content.reorder" && command.kind && Array.isArray(command.ids)) return dbReorderCampaignContent(slug, userId, command.kind, command.ids);
  if (command.operation === "update.add") return dbAddCampaignUpdate(slug, userId, command.item ?? {});
  if (command.operation === "update.update" && command.id) return dbUpdateCampaignUpdate(slug, userId, command.id, command.item ?? {});
  if (command.operation === "update.remove" && command.id) return dbDeleteCampaignUpdate(slug, userId, command.id);
  if (command.operation === "update.reorder" && Array.isArray(command.ids)) return dbReorderCampaignUpdates(slug, userId, command.ids);
  if (command.operation === "discussion-settings.update") {
    const owned = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true, ownerWorkspaceId: true } });
    if (!owned || !(await canManageCampaignEntity(owned, userId))) return { ok: false as const, status: 403, error: "همراهی پیدا نشد یا دسترسی نداری." };
    const updated = await prisma.campaign.updateMany({ where: { id: owned.id }, data: { discussionsClosed: Boolean(command.closed) } });
    return updated.count
      ? { ok: true as const, closed: Boolean(command.closed) }
      : { ok: false as const, status: 404, error: "همراهی پیدا نشد یا دسترسی نداری." };
  }
  return { ok: false as const, status: 400, error: "عملیات محتوایی همراهی معتبر نیست." };
}

export async function dbMutateCampaignSubcontent(slug: string, userId: string, command: CampaignSubcontentCommand) {
  const campaign = await prisma.campaign.findUnique({
    where: { slug: decodeSlug(slug) },
    select: {
      id: true,
      slug: true,
      title: true,
      creatorId: true,
      ownerWorkspaceId: true,
      status: true,
      discussionsClosed: true,
    },
  });
  if (!campaign) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (!(await canManageCampaignEntity(campaign, userId))) return { ok: false as const, status: 403, error: "اجازه مدیریت این همراهی را نداری." };
  if (!PUBLIC_CAMPAIGN_STATUSES.includes(campaign.status)) {
    const result = await executeCampaignSubcontentCommand(
      campaign.slug,
      userId,
      command,
    );
    return result.ok
      ? { ...result, pendingReview: false as const, requestId: undefined }
      : result;
  }

  const queued = await queueContentEditRequest({
    contentType: "campaign",
    contentId: campaign.id,
    contentSlug: campaign.slug,
    contentTitle: campaign.title,
    ownerUserId: userId,
    proposedFields: { __campaignSubcontent: command },
    currentSnapshot: {
      operation: command.operation,
      kind: command.kind,
      targetId: command.id,
      discussionsClosed: campaign.discussionsClosed,
    },
    highRiskFields: ["__campaignSubcontent"],
    requestScope: `campaign-subcontent:${command.operation}:${command.id ?? Date.now()}`,
    dedupePending: false,
  });
  return { ok: true as const, pendingReview: true as const, requestId: queued.requestId };
}

function campaignMediaInput(item: Partial<CampaignMediaItem>) {
  const src = cleanText(item.src);
  if (!src || !isTrustedPersistedMediaUrl(src)) throw new PublicRequestError("نشانی رسانه پایدار نیست؛ فایل را با آپلودر رواج بارگذاری کن.");
  const type: CampaignMediaItem["type"] = item.type === "video" ? "video" : "image";
  const title = cleanText(item.title) || (type === "video" ? "ویدیو معرفی" : "تصویر همراهی");
  const requestedRole = cleanText(item.role);
  const role: "cover" | "intro_video" | "gallery" | "update" =
    requestedRole === "cover" || requestedRole === "intro_video" || requestedRole === "update" ? requestedRole : "gallery";
  const poster = cleanText(item.poster);
  if (poster && !isTrustedPersistedMediaUrl(poster)) throw new PublicRequestError("نشانی پوستر پایدار نیست؛ فایل را با آپلودر رواج بارگذاری کن.");
  return { type, role, src, poster: poster || null, title, alt: cleanText(item.alt) || title };
}

export async function dbGetCampaignContent(slug: string, userId?: string | null, isAdmin = false): Promise<{ roadmap: RoadmapStage[]; faq: CampaignFaqItem[]; media: CampaignMediaItem[] }> {
  if (!(await dbCanViewCampaign(slug, userId, isAdmin))) return { roadmap: [], faq: [], media: [] };
  const c = await prisma.campaign.findUnique({
    where: { slug: decodeSlug(slug) },
    include: {
      roadmapItems: { orderBy: { sortOrder: "asc" } },
      faqItems: { orderBy: { sortOrder: "asc" } },
      mediaItems: { orderBy: { sortOrder: "asc" } },
    },
  });
  const meta = asJsonRecord(c?.metadata);
  const canManageFaq = Boolean(isAdmin || (userId && c && await canManageCampaignEntity(c, userId)));
  return {
    roadmap: c?.roadmapItems.length ? c.roadmapItems.map((item) => ({ id: item.id, title: item.title, description: item.description ?? "", status: item.isCurrent ? "active" : item.status === "done" ? "done" : "planned", plannedAt: item.plannedAt?.toISOString(), actualAt: item.actualAt?.toISOString(), sortOrder: item.sortOrder })) : normalizeRoadmapContent(meta.roadmap),
    faq: canManageFaq ? (c?.faqItems.length ? c.faqItems.map((item) => ({ id: item.id, q: item.question, a: item.answer })) : normalizeFaqContent(meta.faq)) : [],
    media: (c?.mediaItems ?? []).map((item) => ({ id: item.id, type: item.type === "video" ? "video" : "image", role: item.role === "cover" || item.role === "intro_video" || item.role === "update" ? item.role : "gallery", src: item.url, poster: item.posterUrl ?? undefined, title: item.title ?? (item.type === "video" ? "ویدیو معرفی" : "تصویر همراهی"), alt: item.alt ?? item.title ?? "رسانه همراهی", sortOrder: item.sortOrder })),
  };
}

export async function dbAddCampaignContent(slug: string, userId: string, kind: CampaignContentKind, item: Partial<RoadmapStage & CampaignFaqItem & CampaignMediaItem>) {
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true, ownerWorkspaceId: true } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (!(await canManageCampaignEntity(c, userId))) return { ok: false as const, status: 403, error: "فقط اعضای مجاز حساب سازنده می‌توانند محتوا ثبت کنند." };
  let newItem: RoadmapStage | CampaignFaqItem | CampaignMediaItem;
  if (kind === "roadmap") {
    const title = cleanText(item.title);
    if (!title) return { ok: false as const, status: 400, error: "عنوان مرحله لازم است." };
    const status = item.status === "done" || item.status === "active" ? item.status : "planned";
    const plannedAt = campaignDateOrNull(item.plannedAt);
    const actualAt = campaignDateOrNull(item.actualAt);
    const created = await prisma.$transaction(async (tx) => {
      if (status === "active") await tx.campaignRoadmapItem.updateMany({ where: { campaignId: c.id, isCurrent: true }, data: { isCurrent: false, status: "planned" } });
      const count = await tx.campaignRoadmapItem.count({ where: { campaignId: c.id } });
      return tx.campaignRoadmapItem.create({ data: { campaignId: c.id, title, description: cleanText(item.description) || null, status, isCurrent: status === "active", plannedAt, actualAt, sortOrder: count } });
    });
    newItem = { id: created.id, title: created.title, description: created.description ?? "", status: created.isCurrent ? "active" : created.status === "done" ? "done" : "planned", plannedAt: created.plannedAt?.toISOString(), actualAt: created.actualAt?.toISOString(), sortOrder: created.sortOrder };
  } else if (kind === "faq") {
    const q = cleanText(item.q);
    const a = cleanText(item.a);
    if (!q || !a) return { ok: false as const, status: 400, error: "پرسش و پاسخ لازم است." };
    const count = await prisma.campaignFaq.count({ where: { campaignId: c.id } });
    const created = await prisma.campaignFaq.create({ data: { campaignId: c.id, question: q, answer: a, sortOrder: count } });
    newItem = { id: created.id, q: created.question, a: created.answer };
  } else {
    try {
      const media = campaignMediaInput(item);
      const count = await prisma.campaignMedia.count({ where: { campaignId: c.id } });
      if (count >= 20) return { ok: false as const, status: 409, error: "حداکثر ۲۰ رسانه برای هر همراهی قابل ثبت است." };
      const created = await prisma.$transaction(async (tx) => {
        if (media.role === "cover" || media.role === "intro_video") {
          await tx.campaignMedia.updateMany({ where: { campaignId: c.id, role: media.role }, data: { role: "gallery" } });
        }
        return tx.campaignMedia.create({ data: { campaignId: c.id, type: media.type, role: media.role, url: media.src, posterUrl: media.poster, title: media.title, alt: media.alt, sortOrder: count } });
      });
      newItem = { id: created.id, type: created.type === "video" ? "video" : "image", role: created.role === "cover" || created.role === "intro_video" || created.role === "update" ? created.role : "gallery", src: created.url, poster: created.posterUrl ?? undefined, title: created.title ?? media.title, alt: created.alt ?? media.alt, sortOrder: created.sortOrder };
    } catch (error) {
      return { ok: false as const, status: 400, error: error instanceof Error ? error.message : "رسانه معتبر نیست." };
    }
  }
  return { ok: true as const, item: newItem };
}

export async function dbRemoveCampaignContent(slug: string, userId: string, kind: CampaignContentKind, id: string) {
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true, ownerWorkspaceId: true } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (!(await canManageCampaignEntity(c, userId))) return { ok: false as const, status: 403, error: "اجازه حذف نداری." };
  if (kind === "roadmap") await prisma.campaignRoadmapItem.deleteMany({ where: { id, campaignId: c.id } });
  else if (kind === "faq") await prisma.campaignFaq.deleteMany({ where: { id, campaignId: c.id } });
  else await prisma.campaignMedia.deleteMany({ where: { id, campaignId: c.id } });
  return { ok: true as const };
}

export async function dbUpdateCampaignContent(slug: string, userId: string, kind: CampaignContentKind, id: string, item: Partial<RoadmapStage & CampaignFaqItem & CampaignMediaItem>) {
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true, ownerWorkspaceId: true } });
  if (!campaign) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (!(await canManageCampaignEntity(campaign, userId))) return { ok: false as const, status: 403, error: "اجازه ویرایش نداری." };
  if (kind === "roadmap") {
    const existing = await prisma.campaignRoadmapItem.findFirst({ where: { id, campaignId: campaign.id }, select: { id: true } });
    if (!existing) return { ok: false as const, status: 404, error: "مرحله پیدا نشد." };
    const title = cleanText(item.title);
    if (!title) return { ok: false as const, status: 400, error: "عنوان مرحله لازم است." };
    const status = item.status === "done" || item.status === "active" ? item.status : "planned";
    const updated = await prisma.$transaction(async (tx) => {
      if (status === "active") await tx.campaignRoadmapItem.updateMany({ where: { campaignId: campaign.id, isCurrent: true, NOT: { id } }, data: { isCurrent: false, status: "planned" } });
      return tx.campaignRoadmapItem.update({ where: { id }, data: { title, description: cleanText(item.description) || null, status, isCurrent: status === "active", plannedAt: campaignDateOrNull(item.plannedAt), actualAt: campaignDateOrNull(item.actualAt), sortOrder: Number.isFinite(item.sortOrder) ? Number(item.sortOrder) : undefined } });
    });
    return { ok: true as const, item: { id: updated.id, title: updated.title, description: updated.description ?? "", status: updated.isCurrent ? "active" : updated.status === "done" ? "done" : "planned", plannedAt: updated.plannedAt?.toISOString(), actualAt: updated.actualAt?.toISOString(), sortOrder: updated.sortOrder } };
  }
  if (kind === "faq") {
    const q = cleanText(item.q);
    const a = cleanText(item.a);
    if (!q || !a) return { ok: false as const, status: 400, error: "پرسش و پاسخ لازم است." };
    const existing = await prisma.campaignFaq.findFirst({ where: { id, campaignId: campaign.id }, select: { id: true } });
    if (!existing) return { ok: false as const, status: 404, error: "پرسش پیدا نشد." };
    const updated = await prisma.campaignFaq.update({ where: { id }, data: { question: q, answer: a, sortOrder: Number.isFinite(item.sortOrder) ? Number(item.sortOrder) : undefined } });
    return { ok: true as const, item: { id: updated.id, q: updated.question, a: updated.answer } };
  }
  const existing = await prisma.campaignMedia.findFirst({ where: { id, campaignId: campaign.id }, select: { id: true } });
  if (!existing) return { ok: false as const, status: 404, error: "رسانه پیدا نشد." };
  try {
    const media = campaignMediaInput(item);
    const updated = await prisma.$transaction(async (tx) => {
      if (media.role === "cover" || media.role === "intro_video") {
        await tx.campaignMedia.updateMany({ where: { campaignId: campaign.id, role: media.role, NOT: { id } }, data: { role: "gallery" } });
      }
      return tx.campaignMedia.update({ where: { id }, data: { type: media.type, role: media.role, url: media.src, posterUrl: media.poster, title: media.title, alt: media.alt, sortOrder: Number.isFinite(item.sortOrder) ? Number(item.sortOrder) : undefined } });
    });
    return { ok: true as const, item: { id: updated.id, type: updated.type === "video" ? "video" : "image", role: updated.role === "cover" || updated.role === "intro_video" || updated.role === "update" ? updated.role : "gallery", src: updated.url, poster: updated.posterUrl ?? undefined, title: updated.title ?? media.title, alt: updated.alt ?? media.alt, sortOrder: updated.sortOrder } };
  } catch (error) {
    return { ok: false as const, status: 400, error: error instanceof Error ? error.message : "رسانه معتبر نیست." };
  }
}


export async function dbReorderCampaignContent(slug: string, userId: string, kind: CampaignContentKind, ids: string[]) {
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true, ownerWorkspaceId: true } });
  if (!campaign) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (!(await canManageCampaignEntity(campaign, userId))) return { ok: false as const, status: 403, error: "اجازه مرتب‌سازی نداری." };
  const uniqueIds = [...new Set(ids.map(cleanText).filter(Boolean))].slice(0, 100);
  const model = kind === "roadmap" ? "campaignRoadmapItem" : kind === "faq" ? "campaignFaq" : "campaignMedia";
  await prisma.$transaction(uniqueIds.map((id, index) => {
    if (model === "campaignRoadmapItem") return prisma.campaignRoadmapItem.updateMany({ where: { id, campaignId: campaign.id }, data: { sortOrder: index } });
    if (model === "campaignFaq") return prisma.campaignFaq.updateMany({ where: { id, campaignId: campaign.id }, data: { sortOrder: index } });
    return prisma.campaignMedia.updateMany({ where: { id, campaignId: campaign.id }, data: { sortOrder: index } });
  }));
  return { ok: true as const };
}

export type CampaignUpdateView = { id: string; title: string; body: string; timeAgo: string; createdAt: string; sortOrder: number };

export async function dbListCampaignUpdates(slug: string, userId?: string | null, isAdmin = false): Promise<CampaignUpdateView[]> {
  if (!(await dbCanViewCampaign(slug, userId, isAdmin))) return [];
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true } });
  if (!c) return [];
  const rows = await prisma.campaignUpdate.findMany({ where: { campaignId: c.id }, orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }], take: 30 });
  return rows.map((update) => ({ id: update.id, title: update.title, body: update.body, timeAgo: relativeFa(update.publishedAt), createdAt: update.publishedAt.toISOString(), sortOrder: update.sortOrder }));
}

export async function dbAddCampaignUpdate(slug: string, userId: string, input: { title?: string; body?: string }) {
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true, ownerWorkspaceId: true } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (!(await canManageCampaignEntity(c, userId))) return { ok: false as const, status: 403, error: "فقط اعضای مجاز حساب سازنده می‌توانند آپدیت ثبت کنند." };
  const title = cleanText(input.title);
  const body = cleanText(input.body);
  if (!title || !body) return { ok: false as const, status: 400, error: "عنوان و متن آپدیت لازم است." };
  const update = await prisma.$transaction(async (tx) => {
    await tx.campaignUpdate.updateMany({ where: { campaignId: c.id }, data: { sortOrder: { increment: 1 } } });
    const update = await tx.campaignUpdate.create({ data: { campaignId: c.id, title, body, sortOrder: 0 } });
    await enqueueMakerPublication(tx, "campaign-update", update.id);
    return update;
  });
  await kickNotificationDispatch();
  return { ok: true as const, update: { id: update.id, title: update.title, body: update.body, timeAgo: "همین حالا", createdAt: update.publishedAt.toISOString(), sortOrder: update.sortOrder } };
}

export async function dbUpdateCampaignUpdate(slug: string, userId: string, id: string, input: { title?: string; body?: string; sortOrder?: number }) {
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true, ownerWorkspaceId: true } });
  if (!campaign || !(await canManageCampaignEntity(campaign, userId))) return { ok: false as const, status: 404, error: "آپدیت پیدا نشد یا دسترسی نداری." };
  const update = await prisma.campaignUpdate.findFirst({ where: { id, campaignId: campaign.id } });
  if (!update) return { ok: false as const, status: 404, error: "آپدیت پیدا نشد یا دسترسی نداری." };
  const title = cleanText(input.title ?? update.title);
  const body = cleanText(input.body ?? update.body);
  if (!title || !body) return { ok: false as const, status: 400, error: "عنوان و متن آپدیت لازم است." };
  const saved = await prisma.campaignUpdate.update({ where: { id }, data: { title, body, sortOrder: Number.isFinite(input.sortOrder) ? Number(input.sortOrder) : update.sortOrder } });
  return { ok: true as const, update: saved };
}

export async function dbReorderCampaignUpdates(slug: string, userId: string, ids: string[]) {
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true, ownerWorkspaceId: true } });
  if (!campaign) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (!(await canManageCampaignEntity(campaign, userId))) return { ok: false as const, status: 403, error: "اجازه مرتب‌سازی آپدیت‌ها را نداری." };
  const uniqueIds = [...new Set(ids.map(cleanText).filter(Boolean))].slice(0, 100);
  await prisma.$transaction(
    uniqueIds.map((id, index) => prisma.campaignUpdate.updateMany({ where: { id, campaignId: campaign.id }, data: { sortOrder: index } })),
  );
  return { ok: true as const };
}

export async function dbDeleteCampaignUpdate(slug: string, userId: string, id: string) {
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true, ownerWorkspaceId: true } });
  if (!campaign || !(await canManageCampaignEntity(campaign, userId))) return { ok: false as const, status: 404, error: "آپدیت پیدا نشد یا دسترسی نداری." };
  const update = await prisma.campaignUpdate.findFirst({ where: { id, campaignId: campaign.id }, select: { id: true } });
  if (!update) return { ok: false as const, status: 404, error: "آپدیت پیدا نشد یا دسترسی نداری." };
  await prisma.campaignUpdate.delete({ where: { id } });
  return { ok: true as const };
}

export async function dbIsCampaignOwner(slug: string, userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { creatorId: true, ownerWorkspaceId: true } });
  return Boolean(campaign && await canManageCampaignEntity(campaign, userId));
}
